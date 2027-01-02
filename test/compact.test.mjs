import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import readline from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHttpServer, handleJsonRpc } from '../src/server.mjs';
import { CAPABILITY_CATALOG, PRIMARY_TWO_TOOLS, TOOL_DEFINITIONS, callTool } from '../src/tools.mjs';
import { validate } from './json-schema.mjs';
import { SYNTHETIC_NPPES, SYNTHETIC_ROW, assertCleanText, mockUpstream } from './support.mjs';

globalThis.fetch = async (url) => assert.fail(`live request to ${url}`);

const SERVER = fileURLToPath(new URL('../src/server.mjs', import.meta.url));
const VALID_NPI = '1234567893';

function sendHttp(port, { method = 'POST', path = '/mcp', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data ? JSON.parse(data) : null }));
      },
    );
    req.on('error', reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

test('compact mode exposes exactly 2 primary tools while full mode exposes all 14 tools', async () => {
  assert.equal(PRIMARY_TWO_TOOLS.length, 2);
  assert.equal(TOOL_DEFINITIONS.length, 14);
  assert.equal(CAPABILITY_CATALOG.length, 13);

  const fullList = await handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.equal(fullList.result.tools.length, 14);

  const compactList = await handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, { compact: true });
  assert.deepEqual(
    compactList.result.tools.map((tool) => tool.name),
    ['discover_healthcare_capabilities', 'query_healthcare_ops'],
  );
});

test('discover_healthcare_capabilities ranks capabilities accurately and covers all 13 capabilities', async () => {
  const board = await callTool('discover_healthcare_capabilities', { query: 'Texas nursing board license' });
  assert.equal(board.isError, undefined);
  assert.equal(board.structuredContent.capabilities[0].id, 'state_licensing_board');
  assert.equal(board.structuredContent.capabilities[0].provenance_class, 'public_analytics_enrichment');

  const imlc = await callTool('discover_healthcare_capabilities', { query: 'IMLC physician compact' });
  assert.equal(imlc.structuredContent.capabilities[0].id, 'imlc_compact_status');

  const prestart = await callTool('discover_healthcare_capabilities', { query: 'fingerprint background fair chance prestart' });
  assert.equal(prestart.structuredContent.capabilities[0].id, 'prestart_requirements');

  const hosp = await callTool('discover_healthcare_capabilities', { query: 'hospital pay PSLF HRSA shortage' });
  assert.equal(hosp.structuredContent.capabilities[0].id, 'hospital_reality_record');

  const all = await callTool('discover_healthcare_capabilities', { query: 'ALL', limit: 20 });
  assert.equal(all.structuredContent.capabilities.length, 13);
  assert.equal(all.structuredContent.fallbackApplied, false);

  const fallback = await callTool('discover_healthcare_capabilities', { query: 'zzzznonexistentterm', limit: 4 });
  assert.equal(fallback.structuredContent.fallbackApplied, true);
  assert.equal(fallback.structuredContent.capabilities.length, 4);
});

test('every offline discovery example runs unchanged and matches its direct tool', async (t) => {
  // The delayed-start citation includes the instant of calculation.
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-25T12:00:00Z') });
  const invoke = async (name, args, compact) => {
    const reply = await handleJsonRpc(
      { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } },
      { compact },
    );
    assert.equal(reply.error, undefined);
    assert.equal(reply.result.isError, undefined, `${name}: ${reply.result.structuredContent.error}`);
    return reply.result.structuredContent;
  };
  const discovery = await invoke('discover_healthcare_capabilities', { query: 'ALL', limit: 20 }, true);
  const offline = TOOL_DEFINITIONS.filter((tool) => !tool.annotations.openWorldHint && !PRIMARY_TWO_TOOLS.includes(tool));
  assert.equal(offline.length, 10);
  for (const { name } of offline) {
    const { id } = CAPABILITY_CATALOG.find((cap) => cap.directTool === name);
    const { tool, arguments: args } = discovery.capabilities.find((cap) => cap.id === id).call_example;
    assert.equal(tool, 'query_healthcare_ops');
    assert.equal(args.capability, id);
    const example = await invoke(tool, args, true);
    assert.equal(example.status, 'ok', id);
    const fixture = new URL(`../examples/tools/${name}.request.json`, import.meta.url);
    const params = JSON.parse(readFileSync(fixture, 'utf8')).params.arguments;
    assert.deepEqual(args.params, params, id);
    assert.deepEqual(example.result, await invoke(name, params, false), id);
  }
});

test('the compact delayed-start example runs unchanged and matches the direct calculator', async () => {
  const spread = await callTool('discover_healthcare_capabilities', { query: 'hourly spread', limit: 1 });
  assert.equal(spread.structuredContent.fallbackApplied, false);
  assert.equal(spread.structuredContent.capabilities[0].id, 'delayed_start_cost');
  const search = await callTool('discover_healthcare_capabilities', { query: 'delayed start cost', limit: 1 });
  const { tool, arguments: args } = search.structuredContent.capabilities[0].call_example;
  assert.equal(tool, 'query_healthcare_ops');
  assert.equal(args.capability, 'delayed_start_cost');
  const fixture = new URL('../examples/tools/estimate_delayed_start_cost.request.json', import.meta.url);
  assert.deepEqual(args.params, JSON.parse(readFileSync(fixture, 'utf8')).params.arguments);
  const example = await callTool(tool, args);
  assert.equal(example.structuredContent.status, 'ok');
  assert.equal(example.structuredContent.result.derived.total_estimated_impact_usd, 35200);

  const params = {
    delayed_days: 1, hours_per_week: 7, agency_hourly_rate_usd: 61.005,
    employed_loaded_hourly_rate_usd: 60, daily_unbilled_revenue_usd: 1.005,
  };
  const answer = await callTool(tool, { ...args, params });
  const { result, checked } = answer.structuredContent;
  assert.deepEqual(checked, ['caller_supplied_inputs']);
  assert.equal(result.derived.total_estimated_impact_usd, 2.02);
  assert.deepEqual(JSON.parse(answer.content[0].text).result.derived, result.derived);
  const direct = await callTool('estimate_delayed_start_cost', params);
  assert.deepEqual(result.derived, direct.structuredContent.derived);
  assert.equal(result.note, direct.structuredContent.note);
});

test('query_healthcare_ops returns 4-state RunEnvelope, SHA-256 receipt, citations, and fixed NC link', async () => {
  const { outputSchema } = PRIMARY_TWO_TOOLS.find((tool) => tool.name === 'query_healthcare_ops');

  // NC board through compact router carries the fixed official ncdhhs.gov nurse aide registry link (never hijacked ncnar.org)
  const ncBoard = await callTool('query_healthcare_ops', {
    capability: 'state_licensing_board',
    params: { state: 'NC' },
  });
  assert.equal(ncBoard.isError, undefined);
  const env = ncBoard.structuredContent;
  assert.deepEqual(validate(outputSchema, env), []);
  assertCleanText(ncBoard.content[0].text, 'query_healthcare_ops NC');
  assert.equal(env.ok, true);
  assert.equal(env.status, 'ok');
  assert.equal(env.provenance_class, 'public_analytics_enrichment');
  assert.match(env.source_sha256, /^[0-9a-f]{64}$/);
  assert.equal(env.result.code, 'NC');
  assert.equal(env.result.boards.cna_registry_url, 'https://ncnarforms.ncdhhs.gov/verify_listings1.jsp');
  assert.equal(new URL(env.result.boards.cna_registry_url).hostname, 'ncnarforms.ncdhhs.gov');
  for (const s of env.sources) assert.notEqual(new URL(s.url).hostname, 'ncnar.org');
  assert.equal(env.links.openapi, 'https://rovn.to/api/v1/boards/nc/openapi.json');
  assert.ok(env.sources.length > 0);
  assert.equal(new URL(env.citation.url).hostname, 'rovn.to');
  assert.equal(env.citation.publisher, 'Rōvn');

  // All 3 newly added PR #5 capabilities work via query_healthcare_ops
  const imlcRes = await callTool('query_healthcare_ops', {
    capability: 'imlc_compact_status',
    params: { home_state: 'HI', target_state: 'TX' },
  });
  assert.equal(imlcRes.structuredContent.status, 'ok');
  assert.equal(imlcRes.structuredContent.result.home_state.code, 'HI');

  const prestartRes = await callTool('query_healthcare_ops', {
    capability: 'prestart_requirements',
    params: { state: 'CO' },
  });
  assert.equal(prestartRes.structuredContent.status, 'ok');
  assert.equal(prestartRes.structuredContent.result.code, 'CO');

  const expRes = await callTool('query_healthcare_ops', {
    capability: 'medicare_revalidation_exposure',
    params: { state: 'TX' },
  });
  assert.equal(expRes.structuredContent.status, 'ok');
  assert.equal(expRes.structuredContent.result.code, 'TX');

  // Unknown capability fails closed with status=error
  const badCap = await callTool('query_healthcare_ops', { capability: 'does_not_exist', params: {} });
  assert.equal(badCap.isError, true);
  assert.equal(badCap.structuredContent.ok, false);
  assert.equal(badCap.structuredContent.status, 'error');
  assert.deepEqual(validate(outputSchema, badCap.structuredContent), []);

  // Missing hospital name returns needs_user cleanly
  const needsUser = await callTool('query_healthcare_ops', { capability: 'hospital_reality_record', params: {} });
  assert.equal(needsUser.isError, true);
  assert.equal(needsUser.structuredContent.ok, false);
  assert.equal(needsUser.structuredContent.status, 'needs_user');
  assert.deepEqual(validate(outputSchema, needsUser.structuredContent), []);

  // Live CMS NPPES & Medicare lookups carry CheckedAtSource provenance_class
  const { fetchImpl } = mockUpstream({ cms: [SYNTHETIC_ROW], nppes: SYNTHETIC_NPPES });
  const nppesEnv = await callTool(
    'query_healthcare_ops',
    { capability: 'nppes_provider', params: { npi: VALID_NPI } },
    { fetchImpl },
  );
  assert.equal(nppesEnv.isError, undefined);
  assert.equal(nppesEnv.structuredContent.status, 'ok');
  assert.equal(nppesEnv.structuredContent.provenance_class, 'CheckedAtSource');
  assert.deepEqual(validate(outputSchema, nppesEnv.structuredContent), []);

  const revalEnv = await callTool(
    'query_healthcare_ops',
    { capability: 'medicare_revalidation', params: { npi: VALID_NPI } },
    { fetchImpl },
  );
  assert.equal(revalEnv.isError, undefined);
  assert.equal(revalEnv.structuredContent.status, 'ok');
  assert.equal(revalEnv.structuredContent.provenance_class, 'CheckedAtSource');

  // Upstream outage on hospital_reality_record degrades gracefully to partial
  const failFetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const partialHosp = await callTool(
    'query_healthcare_ops',
    { capability: 'hospital_reality_record', params: { name: 'Emory University Hospital', state: 'GA' } },
    { fetchImpl: failFetch },
  );
  assert.equal(partialHosp.isError, undefined);
  assert.equal(partialHosp.structuredContent.ok, true);
  assert.equal(partialHosp.structuredContent.status, 'partial');
  assert.ok(partialHosp.structuredContent.warnings.length > 0);
  assert.deepEqual(validate(outputSchema, partialHosp.structuredContent), []);

  // HTTP 200 with JSON-RPC result.isError MUST return error/needs_user (never ok: true partial)
  const rpcErrFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      jsonrpc: '2.0',
      id: 1,
      result: { isError: true, content: [{ type: 'text', text: 'Provide a valid U.S. two-letter state code.' }] },
    }),
  });
  const badStateHosp = await callTool(
    'query_healthcare_ops',
    { capability: 'hospital_reality_record', params: { name: 'Emory University Hospital', state: 'ZZ' } },
    { fetchImpl: rpcErrFetch },
  );
  assert.equal(badStateHosp.isError, true);
  assert.equal(badStateHosp.structuredContent.ok, false);
  assert.equal(badStateHosp.structuredContent.status, 'needs_user');

  // Happy path for hospital_reality_record with native Reality Page -> /contact funnel links & statutory notices
  const okHospFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      jsonrpc: '2.0',
      id: 1,
      result: {
        structuredContent: {
          matched: 1,
          hospitals: [
            {
              cms_number: '110010',
              name: 'Emory University Hospital',
              page: 'https://rovn.to/hospitals/emory-university-hospital-atlanta-ga',
            },
          ],
        },
      },
    }),
  });
  const okHosp = await callTool(
    'query_healthcare_ops',
    { capability: 'hospital_reality_record', params: { name: 'Emory University Hospital', state: 'GA' } },
    { fetchImpl: okHospFetch },
  );
  assert.equal(okHosp.isError, undefined);
  assert.equal(okHosp.structuredContent.status, 'ok');
  assert.equal(okHosp.structuredContent.result.matched, 1);
  assert.equal(okHosp.structuredContent.links.reality_page_url, 'https://rovn.to/hospitals/emory-university-hospital-atlanta-ga');
  const bookingUrl = new URL(okHosp.structuredContent.links.instant_booking_url);
  assert.equal(bookingUrl.origin, 'https://rovn.to');
  assert.equal(bookingUrl.pathname, '/contact');
  assert.equal(bookingUrl.searchParams.get('topic'), 'openings');
  assert.equal(bookingUrl.searchParams.get('ccn'), '110010');
  assert.equal(bookingUrl.searchParams.get('slug'), 'emory-university-hospital-atlanta-ga');
  assert.equal(bookingUrl.searchParams.get('utm_campaign'), 'ccn-110010');
  assert.ok((bookingUrl.searchParams.get('utm_campaign').match(/\d/g) ?? []).length < 7, 'SQL 051 requires < 7 digits per campaign tag');
  assert.match(okHosp.structuredContent.statutory_notices.cms_non_endorsement, /42 U\.S\.C\. 1320b-10/);
  assert.match(okHosp.structuredContent.statutory_notices.npdb_partitioning, /42 U\.S\.C\. 11131\(c\)/);
  assert.match(okHosp.structuredContent.statutory_notices.employee_health_isolation, /45 CFR 160\.103/);
  assertCleanText(okHosp.content[0].text, 'query_healthcare_ops hospital_reality_record');
  assert.deepEqual(validate(outputSchema, okHosp.structuredContent), []);
});

test('stdio --compact and HTTP ?mode=compact serve the 2-tool surface while preserving Host/Origin guards', { timeout: 20_000 }, async () => {
  const child = spawn(process.execPath, [SERVER, '--compact'], { stdio: ['pipe', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (chunk) => (stderr += chunk));
  const lines = readline.createInterface({ input: child.stdout });
  const listPromise = new Promise((resolve, reject) => {
    lines.once('line', (line) => {
      child.stdin.end();
      resolve(JSON.parse(line));
    });
    child.on('error', reject);
  });
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })}\n`);
  const stdioList = await listPromise;
  await new Promise((resolve) => child.on('exit', resolve));
  assert.equal(stderr, '');
  assert.deepEqual(
    stdioList.result.tools.map((tool) => tool.name),
    ['discover_healthcare_capabilities', 'query_healthcare_ops'],
  );

  const server = createHttpServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const compactHealth = await sendHttp(port, { method: 'GET', path: '/healthz?mode=compact' });
    assert.deepEqual([compactHealth.status, compactHealth.body.tools, compactHealth.body.totalTools, compactHealth.body.mode], [200, 2, 14, 'compact']);

    const compactList = await sendHttp(port, {
      path: '/mcp?mode=compact',
      body: { jsonrpc: '2.0', id: 5, method: 'tools/list', params: {} },
    });
    assert.equal(compactList.status, 200);
    assert.deepEqual(
      compactList.body.result.tools.map((tool) => tool.name),
      ['discover_healthcare_capabilities', 'query_healthcare_ops'],
    );

    const hostileCompact = await sendHttp(port, {
      path: '/mcp?mode=compact',
      headers: { Origin: 'https://evil.example' },
      body: { jsonrpc: '2.0', id: 6, method: 'tools/list', params: {} },
    });
    assert.equal(hostileCompact.status, 403);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('query_healthcare_ops routes state funnel links for camelCase/nested results, sets exact checked sources, and refuses 202/206 hosted proxy answers', async () => {
  const { outputSchema } = PRIMARY_TWO_TOOLS.find((tool) => tool.name === 'query_healthcare_ops');

  const nlc = await callTool('query_healthcare_ops', {
    capability: 'nlc_compact_status',
    params: { home_state: 'TX', work_state: 'GA' },
  });
  assert.equal(nlc.structuredContent.links.reality_page_url, 'https://rovn.to/coverage/tx');
  assert.equal(new URL(nlc.structuredContent.links.instant_booking_url).searchParams.get('state'), 'TX');
  assert.deepEqual(validate(outputSchema, nlc.structuredContent), []);

  const oig = await callTool('query_healthcare_ops', {
    capability: 'oig_exclusion_checklist',
    params: { state: 'NY' },
  });
  assert.equal(oig.structuredContent.links.reality_page_url, 'https://rovn.to/coverage/ny');
  assert.deepEqual(oig.structuredContent.checked, ['src/checklists.mjs', 'data/jurisdictions_51.json']);
  assert.deepEqual(validate(outputSchema, oig.structuredContent), []);

  const snf = await callTool('query_healthcare_ops', {
    capability: 'snf_onboarding_checklist',
    params: { role: 'rn', state: 'TX' },
  });
  assert.equal(snf.structuredContent.links.reality_page_url, 'https://rovn.to/coverage/tx');
  assert.deepEqual(snf.structuredContent.checked, ['src/checklists.mjs', 'data/jurisdictions_51.json']);
  assert.deepEqual(validate(outputSchema, snf.structuredContent), []);

  const cost = await callTool('query_healthcare_ops', {
    capability: 'delayed_start_cost',
    params: { delayed_days: 10, agency_hourly_rate_usd: 110, employed_loaded_hourly_rate_usd: 60 },
  });
  assert.deepEqual(cost.structuredContent.checked, ['caller_supplied_inputs']);
  assert.deepEqual(validate(outputSchema, cost.structuredContent), []);

  for (const status of [202, 206]) {
    const partialFetch = async () => ({
      ok: true,
      status,
      json: async () => ({
        jsonrpc: '2.0',
        id: 1,
        result: { structuredContent: { matched: 1, hospitals: [] } },
      }),
    });
    const res = await callTool(
      'query_healthcare_ops',
      { capability: 'hospital_reality_record', params: { name: 'Emory University Hospital', state: 'GA' } },
      { fetchImpl: partialFetch },
    );
    assert.equal(res.structuredContent.status, 'partial');
    assert.equal(res.structuredContent.result.upstreamStatus, status);
    assert.deepEqual(validate(outputSchema, res.structuredContent), []);
  }
});
