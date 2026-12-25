#!/usr/bin/env node
// Writes one request and one response for each tool to examples/tools/.
// Run it again after any change to src/ or data/: npm run build-examples
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleJsonRpc } from '../src/server.mjs';
import { SYNTHETIC_NPPES, SYNTHETIC_ROW, mockUpstream } from '../test/support.mjs';

export const EXAMPLES_DIR = fileURLToPath(new URL('../examples/tools/', import.meta.url));

// No real NPI starts with 0, so this one cannot belong to anyone. Its check digit is right, so the tools accept it.
export const SYNTHETIC_NPI = '0000000006';
const EXAMPLE_TIME = '2026-12-25T12:00:00.000Z';

const EXAMPLE_ARGUMENTS = {
  discover_healthcare_capabilities: { query: 'Texas nursing board license', limit: 3 },
  query_healthcare_ops: { capability: 'state_licensing_board', params: { state: 'NC' } },
  check_nlc_compact_status: { home_state: 'GA', work_state: 'MA' },
  check_imlc_compact_status: { home_state: 'HI', target_state: 'TX' },
  get_interstate_compact_info: { compact: 'pa-compact' },
  get_state_licensing_board: { state: 'NC' },
  get_np_practice_authority: { state: 'NY' },
  get_prestart_requirements: { state: 'CO' },
  get_medicare_revalidation_exposure: { state: 'TX' },
  lookup_medicare_revalidation: { npi: SYNTHETIC_NPI },
  lookup_nppes_provider: { npi: SYNTHETIC_NPI },
  get_oig_exclusion_checklist: { state: 'TX' },
  get_snf_onboarding_checklist: { role: 'cna', state: 'NC' },
  estimate_delayed_start_cost: {
    delayed_days: 14,
    open_hires: 2,
    agency_hourly_rate_usd: 110,
    employed_loaded_hourly_rate_usd: 60,
    daily_unbilled_revenue_usd: 1000,
  },
};

/** Answers a request as the server does, with made up CMS records and a fixed clock, so every run gives the same result. */
export async function exampleResponse(request) {
  const { fetchImpl } = mockUpstream({
    cms: [{ ...SYNTHETIC_ROW, 'National Provider Identifier': SYNTHETIC_NPI }],
    nppes: { results: SYNTHETIC_NPPES.results.map((record) => ({ ...record, number: SYNTHETIC_NPI })) },
  });
  const RealDate = globalThis.Date;
  const fixedMs = RealDate.parse(EXAMPLE_TIME);
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [EXAMPLE_TIME]));
    }
    static now() {
      return fixedMs;
    }
  };
  try {
    return await handleJsonRpc(request, { fetchImpl });
  } finally {
    globalThis.Date = RealDate;
  }
}

async function main() {
  mkdirSync(EXAMPLES_DIR, { recursive: true });
  const write = (name, value) => writeFileSync(join(EXAMPLES_DIR, name), `${JSON.stringify(value, null, 2)}\n`);
  for (const [name, args] of Object.entries(EXAMPLE_ARGUMENTS)) {
    const request = { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } };
    write(`${name}.request.json`, request);
    write(`${name}.response.json`, await exampleResponse(request));
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
