import assert from 'node:assert/strict';
import test from 'node:test';
import { createHttpServer, handleJsonRpc } from '../src/server.mjs';
import { COMPACTS_17, JURISDICTIONS_51, TOOL_DEFINITIONS, callTool, normalizeNpi } from '../src/tools.mjs';

test('embedded reference datasets contain 51 jurisdictions and 17 compacts', () => {
  assert.equal(JURISDICTIONS_51.length, 51);
  assert.equal(COMPACTS_17.length, 17);
  assert.equal(TOOL_DEFINITIONS.length, 9);
  for (const tool of TOOL_DEFINITIONS) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.idempotentHint, true);
  }
});

test('MCP initialize and tools/list return v1.2.0 metadata and 9 tools', async () => {
  const init = await handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.version, '1.2.0');
  assert.equal(init.result.protocolVersion, '2025-03-26');

  const list = await handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  assert.equal(list.result.tools.length, 9);
});

test('get_state_licensing_board returns Georgia boards and ALL 51 summary', async () => {
  const ga = await callTool('get_state_licensing_board', { state: 'GA' });
  assert.equal(ga.isError, undefined);
  assert.equal(ga.structuredContent.code, 'GA');
  assert.equal(ga.structuredContent.boards.nursys_participating, true);
  assert.match(ga.structuredContent.boards.nursing_bon_url, /^https:\/\//);

  const all = await callTool('get_state_licensing_board', { state: 'ALL' });
  assert.equal(all.structuredContent.count, 51);
  assert.equal(all.structuredContent.dedicatedCnaPortalsCount, 15);
});

test('get_np_practice_authority returns 28 full, 13 reduced, 10 restricted across 51 jurisdictions', async () => {
  const all = await callTool('get_np_practice_authority', { state: 'ALL' });
  assert.equal(all.structuredContent.count, 51);
  assert.deepEqual(all.structuredContent.summary, { full: 28, reduced: 13, restricted: 10 });

  const dc = await callTool('get_np_practice_authority', { state: 'DC' });
  assert.equal(dc.structuredContent.code, 'DC');
  assert.equal(dc.structuredContent.npPracticeAuthority, 'full');
});

test('get_interstate_compact_info resolves slugs, codes, and ALL', async () => {
  const all = await callTool('get_interstate_compact_info', { compact: 'ALL' });
  assert.equal(all.structuredContent.count, 17);

  const imlc = await callTool('get_interstate_compact_info', { compact: 'IMLC' });
  assert.equal(imlc.structuredContent.slug, 'imlc');
  assert.equal(imlc.structuredContent.official_url, 'https://www.imlcc.org/');
});

test('check_nlc_compact_status evaluates compact vs non-compact pairs accurately', async () => {
  const compactPair = await callTool('check_nlc_compact_status', { home_state: 'GA', work_state: 'TX' });
  assert.equal(compactPair.structuredContent.multistateNlcEligible, true);
  assert.equal(compactPair.structuredContent.implementedStatesCount, 40);

  const nonCompactPair = await callTool('check_nlc_compact_status', { home_state: 'GA', work_state: 'CA' });
  assert.equal(nonCompactPair.structuredContent.multistateNlcEligible, false);
});

test('estimate_delayed_start_cost computes exact caller-supplied arithmetic without invented defaults', async () => {
  const res = await callTool('estimate_delayed_start_cost', {
    delayed_days: 14,
    open_hires: 2,
    hours_per_week: 36,
    agency_hourly_rate_usd: 110,
    employed_loaded_hourly_rate_usd: 60,
    daily_unbilled_revenue_usd: 1000,
  });
  assert.equal(res.structuredContent.derived.delayed_hours_per_hire, 72);
  assert.equal(res.structuredContent.derived.agency_premium_usd, 7200);
  assert.equal(res.structuredContent.derived.delayed_billing_exposure_usd, 28000);
  assert.equal(res.structuredContent.derived.total_estimated_impact_usd, 35200);

  const bad = await callTool('estimate_delayed_start_cost', { delayed_days: 0 });
  assert.equal(bad.isError, true);
});

test('lookup_nppes_provider validates NPI and parses mocked CMS NPPES response', async () => {
  assert.equal(normalizeNpi('123-456-7890'), '1234567890');
  assert.equal(normalizeNpi('12345'), null);

  const bad = await callTool('lookup_nppes_provider', { npi: 'abc' });
  assert.equal(bad.isError, true);

  const mockFetch = async () => ({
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
  const ok = await callTool('lookup_nppes_provider', { npi: '1234567890' }, { fetchImpl: mockFetch });
  assert.equal(ok.structuredContent.found, true);
  assert.equal(ok.structuredContent.state, 'TX');
  assert.equal(ok.structuredContent.stateMedicaidNote.label, 'Texas HHSC OIG Exclusion Database');
});

test('local HTTP Streamable-HTTP server responds to /healthz and POST /mcp', async () => {
  const server = createHttpServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const health = await fetch(`http://127.0.0.1:${port}/healthz`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.tools, 9);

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
