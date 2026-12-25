import assert from 'node:assert/strict';
import test from 'node:test';
import { createHttpServer, handleJsonRpc } from '../src/server.mjs';
import { COMPACTS_17, JURISDICTIONS_51, PRIMARY_TWO_TOOLS, TOOL_DEFINITIONS, callTool, normalizeNpi } from '../src/tools.mjs';

test('embedded reference datasets contain 51 jurisdictions, 17 compacts, and 11 read-only tools (2 primary + 9 legacy)', () => {
  assert.equal(JURISDICTIONS_51.length, 51);
  assert.equal(COMPACTS_17.length, 17);
  assert.equal(PRIMARY_TWO_TOOLS.length, 2);
  assert.equal(TOOL_DEFINITIONS.length, 11);
  for (const tool of TOOL_DEFINITIONS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.idempotentHint, true);
  }
});

test('MCP initialize and tools/list support v1.3.0 full mode and 2-tool compact mode', async () => {
  const init = await handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.version, '1.3.0');
  assert.equal(init.result.protocolVersion, '2025-03-26');

  const fullList = await handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  assert.equal(fullList.result.tools.length, 11);

  const compactList = await handleJsonRpc({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} }, { compact: true });
  assert.deepEqual(
    compactList.result.tools.map((t) => t.name),
    ['discover_healthcare_capabilities', 'query_healthcare_ops'],
  );
});

test('discover_healthcare_capabilities routes queries to exact matching capabilities without prompt bloat', async () => {
  const board = await callTool('discover_healthcare_capabilities', { query: 'Texas nursing board license' });
  assert.equal(board.isError, undefined);
  assert.equal(board.structuredContent.capabilities[0].id, 'state_licensing_board');
  assert.equal(board.structuredContent.capabilities[0].provenance_class, 'public_analytics_enrichment');

  const hosp = await callTool('discover_healthcare_capabilities', { query: 'hospital pay PSLF HRSA shortage' });
  assert.equal(hosp.structuredContent.capabilities[0].id, 'hospital_reality_record');

  const all = await callTool('discover_healthcare_capabilities', { query: 'ALL', limit: 20 });
  assert.equal(all.structuredContent.capabilities.length, 10);
});

test('query_healthcare_ops returns strict 4-state RunEnvelope with provenance_class and SHA-256 receipt', async () => {
  const okBoard = await callTool('query_healthcare_ops', {
    capability: 'state_licensing_board',
    params: { state: 'GA' },
  });
  assert.equal(okBoard.isError, undefined);
  const env = okBoard.structuredContent;
  assert.equal(env.ok, true);
  assert.equal(env.status, 'ok');
  assert.equal(env.provenance_class, 'public_analytics_enrichment');
  assert.match(env.source_sha256, /^[0-9a-f]{64}$/);
  assert.equal(env.result.code, 'GA');
  assert.equal(env.result.openapiUrl, 'https://rovn.to/api/v1/boards/ga/openapi.json');

  // Unknown capability fails closed with status=error
  const badCap = await callTool('query_healthcare_ops', { capability: 'does_not_exist', params: {} });
  assert.equal(badCap.isError, true);
  assert.equal(badCap.structuredContent.status, 'error');

  // Missing hospital name returns needs_user cleanly
  const needsUser = await callTool('query_healthcare_ops', { capability: 'hospital_reality_record', params: {} });
  assert.equal(needsUser.isError, true);
  assert.equal(needsUser.structuredContent.status, 'needs_user');

  // Live NPPES lookup carries CheckedAtSource provenance_class
  const mockNppes = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      results: [
        {
          enumeration_type: 'NPI-1',
          basic: { first_name: 'JANE', last_name: 'DOE', status: 'A' },
          addresses: [{ address_purpose: 'LOCATION', state: 'TX' }],
          taxonomies: [{ primary: true, desc: 'Family Medicine' }],
          other_names: [],
        },
      ],
    }),
  });
  const nppesEnv = await callTool(
    'query_healthcare_ops',
    { capability: 'nppes_provider', params: { npi: '1234567890' } },
    { fetchImpl: mockNppes },
  );
  assert.equal(nppesEnv.structuredContent.status, 'ok');
  assert.equal(nppesEnv.structuredContent.provenance_class, 'CheckedAtSource');

  // Upstream outage on hospital_reality_record degrades gracefully to partial
  const failFetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const partialHosp = await callTool(
    'query_healthcare_ops',
    { capability: 'hospital_reality_record', params: { name: 'Emory University Hospital', state: 'GA' } },
    { fetchImpl: failFetch },
  );
  assert.equal(partialHosp.structuredContent.ok, true);
  assert.equal(partialHosp.structuredContent.status, 'partial');
  assert.ok(partialHosp.structuredContent.warnings.length > 0);

  // Regression (Finding #3): HTTP 200 with JSON-RPC result.isError MUST return error/needs_user (never ok: true partial)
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

  // Happy path for hospital_reality_record
  const okHospFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      jsonrpc: '2.0',
      id: 1,
      result: { structuredContent: { matched: 1, hospitals: [{ cms_number: '110010', name: 'Emory University Hospital' }] } },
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
});

test('backwards compatibility: all legacy v1.2.0 tools remain intact', async () => {
  const ga = await callTool('get_state_licensing_board', { state: 'GA' });
  assert.equal(ga.isError, undefined);
  assert.equal(ga.structuredContent.code, 'GA');
  assert.equal(ga.structuredContent.boards.nursys_participating, true);
  assert.match(ga.structuredContent.boards.nursing_bon_url, /^https:\/\//);

  const allBoards = await callTool('get_state_licensing_board', { state: 'ALL' });
  assert.equal(allBoards.structuredContent.count, 51);
  assert.equal(allBoards.structuredContent.dedicatedCnaPortalsCount, 15);

  const allNp = await callTool('get_np_practice_authority', { state: 'ALL' });
  assert.equal(allNp.structuredContent.count, 51);
  assert.deepEqual(allNp.structuredContent.summary, { full: 28, reduced: 13, restricted: 10 });

  const imlc = await callTool('get_interstate_compact_info', { compact: 'IMLC' });
  assert.equal(imlc.structuredContent.slug, 'imlc');
  assert.equal(imlc.structuredContent.official_url, 'https://www.imlcc.org/');

  const compactPair = await callTool('check_nlc_compact_status', { home_state: 'GA', work_state: 'TX' });
  assert.equal(compactPair.structuredContent.multistateNlcEligible, true);
  const nonCompactPair = await callTool('check_nlc_compact_status', { home_state: 'GA', work_state: 'CA' });
  assert.equal(nonCompactPair.structuredContent.multistateNlcEligible, false);

  const cost = await callTool('estimate_delayed_start_cost', {
    delayed_days: 14,
    open_hires: 2,
    hours_per_week: 36,
    agency_hourly_rate_usd: 110,
    employed_loaded_hourly_rate_usd: 60,
    daily_unbilled_revenue_usd: 1000,
  });
  assert.equal(cost.structuredContent.derived.total_estimated_impact_usd, 35200);
  assert.equal((await callTool('estimate_delayed_start_cost', { delayed_days: 0 })).isError, true);

  assert.equal(normalizeNpi('123-456-7890'), '1234567890');
  assert.equal(normalizeNpi('12345'), null);
  assert.equal((await callTool('lookup_nppes_provider', { npi: 'abc' })).isError, true);
});

test('local HTTP Streamable-HTTP server supports /healthz, POST /mcp, and POST /mcp?mode=compact', async () => {
  const server = createHttpServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const health = await fetch(`http://127.0.0.1:${port}/healthz`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.tools, 11);
    assert.equal(health.compactTools, 2);

    const compactList = await fetch(`http://127.0.0.1:${port}/mcp?mode=compact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'tools/list', params: {} }),
    }).then((r) => r.json());
    assert.equal(compactList.result.tools.length, 2);

    const rpc = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'get_oig_exclusion_checklist', arguments: { state: 'NY' } } }),
    }).then((r) => r.json());
    assert.equal(rpc.id, 7);
    assert.equal(rpc.result.structuredContent.state.code, 'NY');
    assert.match(rpc.result.structuredContent.stateMedicaidNote, /OMIG/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
