import assert from 'node:assert/strict';
import test from 'node:test';
import { COMPACTS_REVIEWED_ON } from '../src/data.mjs';
import { COMPACTS_17, JURISDICTIONS_51, TOOL_DEFINITIONS, hasValidCheckDigit, normalizeNpi, resolveJurisdiction } from '../src/tools.mjs';
import { schemaProblems, validate } from './json-schema.mjs';
import { SYNTHETIC_NPPES, SYNTHETIC_ROW, assertCleanText, callChecked, mockUpstream, resultOf } from './support.mjs';

// No test may reach the network.
globalThis.fetch = async (url) => assert.fail(`live request to ${url}`);

const NPI = '1234567893';
const CODES = JURISDICTIONS_51.map((j) => j.state_abbr);

// What version 1.2.0 offered. Clients depend on these names, arguments and output keys.
const V1_2 = {
  lookup_medicare_revalidation: [['npi'], [['npi', 'providerName', 'entityType', 'datasetEdition', 'checkedAt', 'sourceUrl', 'enrollments', 'upstreamUnavailable', 'disclaimer'], { npi: NPI }]],
  lookup_nppes_provider: [['npi'], [['found', 'npi', 'entityType', 'legalName', 'otherNames', 'specialty', 'state', 'status', 'checkedAt', 'stateMedicaidNote', 'disclaimer'], { npi: NPI }]],
  get_state_licensing_board: [['state'], [['code', 'name', 'boards', 'cnaRegistryNote', 'compacts', 'renewalRules', 'guideUrls', 'disclaimer'], { state: 'GA' }], [['count', 'dedicatedCnaPortalsCount', 'jurisdictions', 'disclaimer'], { state: 'ALL' }]],
  get_np_practice_authority: [['state'], [['code', 'name', 'nlcStatus', 'imlcMember', 'npPracticeAuthority', 'npTransitionToPracticeHours', 'npCpaStatute', 'renewalSnapshot', 'guideUrls', 'disclaimer'], { state: 'GA' }], [['count', 'summary', 'jurisdictions', 'disclaimer'], { state: 'ALL' }]],
  get_interstate_compact_info: [['compact'], [['slug', 'code', 'name', 'short_name', 'roles', 'mechanism', 'status_summary', 'official_url', 'official_label', 'verify_url', 'verify_label', 'key_rule', 'employer_checks', 'rovn_guide_url', 'disclaimer'], { compact: 'nlc' }], [['count', 'compacts', 'disclaimer'], { compact: 'ALL' }]],
  check_nlc_compact_status: [['home_state', 'work_state'], [['homeState', 'workState', 'multistateNlcEligible', 'implementedStatesCount', 'enactedStatesCount', 'verificationSteps', 'disclaimer'], { home_state: 'GA', work_state: 'TX' }]],
  get_oig_exclusion_checklist: [['state'], [['federalSources', 'matchingDiscipline', 'state', 'stateMedicaidNote', 'disclaimer'], { state: 'NY' }]],
  get_snf_onboarding_checklist: [['role', 'state'], [['role', 'regulatoryReferences', 'tracks', 'statePointers', 'disclaimer'], { role: 'cna', state: 'NC' }]],
  estimate_delayed_start_cost: [['delayed_days', 'open_hires', 'agency_hourly_rate_usd', 'employed_loaded_hourly_rate_usd', 'hours_per_week', 'daily_unbilled_revenue_usd'], [['inputs', 'derived', 'note'], { delayed_days: 14 }]],
};
const V1_2_ROWS = {
  get_state_licensing_board: ['jurisdictions', ['code', 'name', 'nlcStatus', 'nursingBoardUrl', 'medicalBoardUrl', 'cnaRegistryUrl', 'cnaPortalDedicated', 'nursysParticipating']],
  get_np_practice_authority: ['jurisdictions', ['code', 'name', 'npPracticeAuthority', 'npTransitionToPracticeHours', 'npCpaStatute']],
  get_interstate_compact_info: ['compacts', ['slug', 'code', 'name', 'roles', 'statusSummary', 'officialUrl', 'verifyUrl']],
};
const NEW_TOOLS = [
  'check_imlc_compact_status',
  'discover_healthcare_capabilities',
  'get_medicare_revalidation_exposure',
  'get_prestart_requirements',
  'query_healthcare_ops',
];

const upstream = () => mockUpstream({ cms: [SYNTHETIC_ROW], nppes: SYNTHETIC_NPPES });
const keysPresent = (object, keys, where) => assert.deepEqual(keys.filter((key) => !(key in object)), [], where);

test('the JSON Schema checker rejects what it should', () => {
  const schema = { type: 'object', properties: { a: { type: ['integer', 'null'], minimum: 1 }, b: { type: 'string', pattern: '^x' } }, required: ['a'], additionalProperties: false };
  assert.deepEqual(validate(schema, { a: null, b: 'xy' }), []);
  for (const bad of [{}, { a: 0 }, { a: 1.5 }, { a: 1, b: 'y' }, { a: 1, c: 1 }, [], null]) assert.notDeepEqual(validate(schema, bad), [], JSON.stringify(bad));
  assert.notDeepEqual(validate({ anyOf: [{ required: ['a'] }, { required: ['b'] }] }, {}), []);
  assert.notDeepEqual(schemaProblems({ type: 'object', properties: {}, required: ['a'], additionalProperties: false }), []);
  assert.notDeepEqual(schemaProblems({ type: 'string', format: 'uri' }), []);
  assert.notDeepEqual(schemaProblems({ type: 'string', enum: ['a'], examples: ['b'] }), []);
});

test('every tool has a title, a plain description, closed input and valid schemas', () => {
  assert.deepEqual(TOOL_DEFINITIONS.map((tool) => tool.name).sort(), [...Object.keys(V1_2), ...NEW_TOOLS].sort());
  for (const tool of TOOL_DEFINITIONS) {
    assert.match(tool.name, /^[a-z][a-z_]{1,63}$/);
    assert.ok(tool.title.length > 10 && tool.title.length <= 80, tool.name);
    assert.ok(tool.description.length > 100 && tool.description.length <= 800, tool.name);
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.equal(tool.annotations.idempotentHint, true);
    assert.deepEqual(schemaProblems(tool.inputSchema), [], tool.name);
    assert.deepEqual(schemaProblems(tool.outputSchema), [], tool.name);
    assert.equal(tool.inputSchema.type, 'object');
    assert.equal(tool.outputSchema.type, 'object');
    assert.equal(tool.inputSchema.additionalProperties, false);
    for (const [name, property] of Object.entries(tool.inputSchema.properties)) {
      assert.ok(property.description && property.examples?.length, `${tool.name}.${name} needs a description and examples`);
      if (property.type === 'string') assert.ok(property.pattern || property.enum, `${tool.name}.${name} needs a pattern or an enum`);
    }
    assertCleanText(JSON.stringify(tool), tool.name);
  }
});

test('the tools, arguments and output keys of version 1.2.0 are all still there', async () => {
  for (const [name, [args, ...outputs]] of Object.entries(V1_2)) {
    const tool = TOOL_DEFINITIONS.find((t) => t.name === name);
    keysPresent(tool.inputSchema.properties, args, name);
    for (const [keys, input] of outputs) keysPresent(await resultOf(name, input, upstream()), keys, name);
    if (V1_2_ROWS[name]) {
      const [list, keys] = V1_2_ROWS[name];
      const result = await resultOf(name, outputs[1][1]);
      result[list].forEach((row) => keysPresent(row, keys, name));
    }
  }
});

test('results for all 51 jurisdictions keep the contract and carry official sources', async () => {
  const perState = [
    ['get_state_licensing_board', (state) => ({ state })],
    ['get_np_practice_authority', (state) => ({ state })],
    ['get_prestart_requirements', (state) => ({ state })],
    ['get_prestart_requirements', (state) => ({ state, kind: 'criminal_background' })],
    ['get_medicare_revalidation_exposure', (state) => ({ state })],
    ['check_nlc_compact_status', (state) => ({ home_state: state })],
    ['check_imlc_compact_status', (state) => ({ home_state: state })],
    ['get_oig_exclusion_checklist', (state) => ({ state })],
    ['get_snf_onboarding_checklist', (state) => ({ role: 'cna', state })],
  ];
  assert.equal(new Set(CODES).size, 51);
  for (const [name, args] of perState) {
    for (const state of CODES) {
      const result = await resultOf(name, args(state));
      assert.ok(result.sources.length > 0, `${name} ${state} has sources`);
    }
  }
});

test('ALL results keep the contract and cover every row', async () => {
  const boards = await resultOf('get_state_licensing_board', { state: 'ALL' });
  assert.deepEqual(boards.jurisdictions.map((row) => row.code), CODES);
  assert.equal(boards.dedicatedCnaPortalsCount, JURISDICTIONS_51.filter((j) => j.boards.cna_portal_dedicated).length);

  const np = await resultOf('get_np_practice_authority', { state: 'all' });
  assert.deepEqual(np.jurisdictions.map((row) => row.code), CODES);
  for (const tier of ['full', 'reduced', 'restricted']) {
    assert.equal(np.summary[tier], JURISDICTIONS_51.filter((j) => j.np_practice_authority === tier).length);
  }

  const compacts = await resultOf('get_interstate_compact_info', { compact: 'ALL' });
  assert.deepEqual(compacts.compacts.map((row) => row.slug), COMPACTS_17.map((c) => c.slug));

  const prestart = await resultOf('get_prestart_requirements', { state: 'ALL' });
  assert.deepEqual(prestart.jurisdictions.map((row) => row.checks.length), JURISDICTIONS_51.map((j) => j.prestart_checks.length));

  for (const result of [boards, np, compacts, prestart]) assert.ok(result.sources.length > 0);
});

test('bad input is a tool error the caller can act on', async () => {
  const cases = [
    ['discover_healthcare_capabilities', { limit: 0 }, /1 to 20/],
    ['query_healthcare_ops', {}, /capability is required/],
    ['lookup_medicare_revalidation', {}, /10 digit/],
    ['lookup_medicare_revalidation', { npi: '12345' }, /10 digit/],
    ['lookup_nppes_provider', { npi: 'abc' }, /10 digit/],
    ['lookup_nppes_provider', { npi: '1234567890' }, /check digit/],
    ['get_state_licensing_board', {}, /required/],
    ['get_state_licensing_board', { state: 'Puerto Rico' }, /not one of the 50 states or DC/],
    ['get_np_practice_authority', { state: 'ZZ' }, /or ALL/],
    ['get_interstate_compact_info', {}, /required/],
    ['get_interstate_compact_info', { compact: 'veterinary' }, /nlc, imlc/],
    ['get_interstate_compact_info', { compact: 'compact' }, /does not match exactly one/],
    ['check_nlc_compact_status', { work_state: 'GA' }, /home_state is required/],
    ['check_nlc_compact_status', { home_state: 'GA', work_state: 'XX' }, /work_state/],
    ['check_nlc_compact_status', { home_state: 'ALL' }, /home_state/],
    ['check_imlc_compact_status', { home_state: 'XX' }, /home_state/],
    ['check_imlc_compact_status', { home_state: 'GA', target_state: 'XX' }, /target_state/],
    ['get_prestart_requirements', { state: 'XX' }, /state/],
    ['get_prestart_requirements', { state: 'GA', kind: 'drug_test' }, /criminal_background/],
    ['get_medicare_revalidation_exposure', { state: 'XX' }, /state/],
    ['get_oig_exclusion_checklist', { country: 'US' }, /Unknown argument: country/],
    ['get_snf_onboarding_checklist', { role: 'janitor' }, /cna, lpn, rn, md_app/],
    ['estimate_delayed_start_cost', {}, /delayed_days is required/],
    ['estimate_delayed_start_cost', { delayed_days: 0 }, /1 to 365/],
    ['estimate_delayed_start_cost', { delayed_days: 14, agency_hourly_rate_usd: '110' }, /agency_hourly_rate_usd must be a number/],
    ['estimate_delayed_start_cost', { delayed_days: 14, daily_unbilled_revenue_usd: -1 }, /0 or more/],
    ['estimate_delayed_start_cost', { delayed_days: 365, daily_unbilled_revenue_usd: 1e308 }, /too large to report in cents/],
  ];
  assert.deepEqual([...new Set(cases.map(([name]) => name))].sort(), TOOL_DEFINITIONS.map((tool) => tool.name).sort(), 'every tool has an error case');
  for (const [name, args, message] of cases) {
    const response = await callChecked(name, args);
    assert.equal(response.isError, true, `${name} ${JSON.stringify(args)}`);
    assert.match(response.structuredContent.error, message);
  }
});

test('a state can be a code, a name or a slug, and an empty optional argument counts as left out', async () => {
  for (const query of ['ny', 'New York', ' new-york ', 'N.Y.']) assert.equal(resolveJurisdiction(query).state_abbr, 'NY');
  assert.equal(resolveJurisdiction('Washington').state_abbr, 'WA');
  const { pattern } = TOOL_DEFINITIONS.find((tool) => tool.name === 'get_state_licensing_board').inputSchema.properties.state;
  for (const query of ['DC', 'D.C.', 'Washington DC', 'Washington, D.C.', 'district of columbia']) {
    assert.equal((await resultOf('get_state_licensing_board', { state: query })).code, 'DC', query);
    assert.match(query, new RegExp(pattern));
  }
  const result = await resultOf('check_nlc_compact_status', { home_state: 'texas', work_state: '' });
  assert.equal(result.workState, null);
  assert.equal(result.null_status.workState, 'not_provided');
});

test('renewal values keep their review status and the count of unverified values', async () => {
  for (const j of JURISDICTIONS_51) {
    const { renewalRules, renewalReview, citation } = await resultOf('get_state_licensing_board', { state: j.state_abbr });
    const statuses = Object.values(j.renewal_rules).flatMap((rule) => Object.values(rule.field_status));
    const unverified = statuses.filter((s) => s === 'unverified').length;
    assert.equal(renewalReview.unverified, unverified, j.state_abbr);
    assert.equal(citation.cite_as.includes(`${unverified} of ${statuses.length} renewal values unverified`), unverified > 0, j.state_abbr);
    const np = await resultOf('get_np_practice_authority', { state: j.state_abbr });
    assert.equal(np.citation.cite_as.includes('tier unverified'), j.np_review_status === 'unverified', j.state_abbr);
    assert.equal(np.citation.cite_as.includes('tier rests on one reading'), j.np_review_status === 'one_reader', j.state_abbr);
    if (j.np_review_status !== 'unverified') assert.equal(np.citation.cite_as.includes('no link to the rule text recorded'), j.np_source_url === null, j.state_abbr);
    assert.equal(/not settled/.test(np.reviewNote), j.np_review_status === 'unverified', j.state_abbr);
    for (const [license, rule] of Object.entries(j.renewal_rules)) {
      for (const key of Object.keys(rule)) assert.deepEqual(renewalRules[license][key], rule[key], `${j.state_abbr} ${license} ${key}`);
    }
  }
});

test('a null renewal value says whether there is no rule or no answer', async () => {
  const { explainNulls } = await import('../src/provenance.mjs');
  const rule = (ce_basis, status) => ({ required_hours: null, ce_period_months: null, estimated_fee_usd: null, ce_basis, field_status: { required_hours: status, estimated_fee_usd: status } });
  const reasons = (...args) => explainNulls(rule(...args)).null_status;
  assert.deepEqual(reasons('no_general_requirement', 'two_readers'), { required_hours: 'no_general_requirement', ce_period_months: 'no_general_requirement', estimated_fee_usd: 'not_recorded' });
  assert.equal(reasons('national_certification', 'one_reader').required_hours, 'set_by_national_certification');
  assert.equal(reasons('one_of_several_options', 'one_reader').required_hours, 'depends_on_option');
  assert.deepEqual(reasons('unverified', 'unverified'), { required_hours: 'unverified', ce_period_months: 'unverified', estimated_fee_usd: 'unverified' });
  assert.deepEqual(reasons('national_certification', 'unverified'), { required_hours: 'unverified', ce_period_months: 'unverified', estimated_fee_usd: 'unverified' }, 'an open question is not explained as a settled rule');

  let open = 0;
  for (const j of JURISDICTIONS_51) {
    const { renewalRules } = await resultOf('get_state_licensing_board', { state: j.state_abbr });
    for (const [license, rule] of Object.entries(renewalRules)) {
      for (const [key, status] of Object.entries(rule.field_status)) {
        if (rule[key] !== null || status !== 'unverified') continue;
        assert.equal(rule.null_status[key], 'unverified', `${j.state_abbr} ${license} ${key}`);
        open += 1;
      }
    }
  }
  assert.ok(open > 0);
});

/** Runs with the clock set to a day, then puts it back. */
async function onDay(t, day, run) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(`${day}T12:00:00Z`) });
  try {
    return await run();
  } finally {
    t.mock.timers.reset();
  }
}

test('once an announced live date has come, the compact answers ask for a fresh check instead of repeating the old status', async (t) => {
  const imlc = (home_state, target_state) => resultOf('check_imlc_compact_status', { home_state, target_state });
  const nlc = (home_state, work_state) => resultOf('check_nlc_compact_status', { home_state, work_state });
  const expected = COMPACTS_17.flatMap((c) => (c.status_detail.in_implementation ?? []).filter((entry) => entry.expected_live).map((entry) => [c.slug, entry.jurisdiction, entry.expected_live]));
  assert.deepEqual(expected, [['nlc', 'MA', '2027-05'], ['imlc', 'NM', '2027-01-01']]);

  await onDay(t, '2026-12-31', async () => {
    const before = await imlc('GA', 'NM');
    assert.equal(before.pathway, 'target_state_not_live');
    assert.equal((await imlc('NM', 'GA')).pathway, 'home_state_not_live');
    assert.match(before.what_the_compact_allows, /As of the \d{4}-\d{2}-\d{2} review/);
    assert.match(before.what_the_compact_allows, /Check whether it has gone live since/);
    assert.doesNotMatch(before.citation.cite_as, /has passed since the review/);
  });
  await onDay(t, '2027-01-01', async () => {
    assert.equal((await imlc('GA', 'NM')).pathway, 'target_state_live_date_passed');
    assert.equal((await imlc('NM', 'GA')).pathway, 'home_state_live_date_passed');
  });
  await onDay(t, '2027-01-15', async () => {
    const target = await imlc('GA', 'NM');
    assert.equal(target.pathway, 'target_state_live_date_passed');
    assert.match(target.what_the_compact_allows, /The date given has now come, so confirm with the commission/);
    assert.match(target.citation.cite_as, /live or target date has passed since the review/);
    assert.equal((await imlc('NM', 'GA')).pathway, 'home_state_live_date_passed');
    assert.equal((await imlc('GA', 'AK')).pathway, 'target_state_not_live', 'no date was announced for Alaska');
    assert.equal((await nlc('GA', 'MA')).compactSituation, 'work_state_enacted_not_implemented');
  });
  await onDay(t, '2027-04-30', async () => assert.equal((await nlc('GA', 'MA')).compactSituation, 'work_state_enacted_not_implemented'));
  await onDay(t, '2027-05-01', async () => {
    const work = await nlc('GA', 'MA');
    assert.equal(work.compactSituation, 'work_state_live_date_passed');
    assert.equal(work.multistateNlcEligible, false);
    assert.match(work.whatTheCompactAllows, /ask the Massachusetts board of nursing whether the NLC is in effect/);
    assert.equal((await nlc('MA', 'TX')).compactSituation, 'home_state_live_date_passed');
  });
});

test('compact answers date every status and read as plain sentences', async () => {
  for (const j of JURISDICTIONS_51) {
    for (const [home, other] of [[j.state_abbr], [j.state_abbr, 'DC'], ['DC', j.state_abbr], ['GA', j.state_abbr], ['NM', j.state_abbr]]) {
      const nlc = await resultOf('check_nlc_compact_status', { home_state: home, work_state: other });
      const imlc = await resultOf('check_imlc_compact_status', { home_state: home, target_state: other });
      const sentences = [nlc.whatTheCompactAllows, nlc.changeOfResidence.for_these_states, ...nlc.verificationSteps, imlc.what_the_compact_allows, ...imlc.what_to_confirm];
      for (const status of [nlc.whatTheCompactAllows, imlc.what_the_compact_allows]) assert.match(status, /As of the \d{4}-\d{2}-\d{2} review, /, `${home} ${other}`);
      for (const sentence of sentences) {
        assert.doesNotMatch(sentence, /(?<!\b[Tt]he )District of Columbia/, sentence);
        assert.doesNotMatch(sentence, /\ba (Al|Ar|Id|Il|In|Io|Oh|Ok|Or|Ut)|undefined|null|\s{2}|[.] [a-z]/, sentence);
      }
    }
  }
});

test('NLC: states where it is live, enacted only, and outside are told apart', async () => {
  const check = (home_state, work_state) => resultOf('check_nlc_compact_status', { home_state, work_state });

  const live = await check('GA', 'TX');
  assert.equal(live.compactSituation, 'both_states_live');
  assert.equal(live.multistateNlcEligible, true);
  assert.match(live.whatTheCompactAllows, /active multistate license issued by Georgia/);
  assert.match(live.verificationSteps[0], /Multistate, not Single State/);
  assert.match(live.changeOfResidence.for_these_states, /within 60 days/);
  assert.equal(live.implementedStatesCount, JURISDICTIONS_51.filter((j) => j.compacts.nlc).length);
  assert.equal(live.enactedStatesCount, JURISDICTIONS_51.filter((j) => j.compacts.nlc_status !== 'Non-compact').length);

  const toMassachusetts = await check('GA', 'MA');
  assert.equal(toMassachusetts.compactSituation, 'work_state_enacted_not_implemented');
  assert.equal(toMassachusetts.multistateNlcEligible, false);
  assert.match(toMassachusetts.whatTheCompactAllows, /had not implemented it/);
  assert.match(toMassachusetts.whatTheCompactAllows, /needs a license issued by Massachusetts/);
  assert.match(toMassachusetts.changeOfResidence.for_these_states, /conversion rule/);
  assert.ok(toMassachusetts.sources.some((s) => s.url.startsWith('https://www.mass.gov/')));

  const fromMassachusetts = await check('MA', 'TX');
  assert.equal(fromMassachusetts.compactSituation, 'home_state_enacted_not_implemented');
  assert.equal(fromMassachusetts.multistateNlcEligible, false);
  assert.match(fromMassachusetts.whatTheCompactAllows, /needs a license issued by Texas/);

  const fromCalifornia = await check('CA', 'TX');
  assert.equal(fromCalifornia.compactSituation, 'home_state_outside_compact');
  assert.equal(fromCalifornia.multistateNlcEligible, false);
  assert.match(fromCalifornia.whatTheCompactAllows, /That Texas is in the NLC does not change this/);
  assert.match(fromCalifornia.changeOfResidence.for_these_states, /already hold a multistate license/);

  assert.equal((await check('GA', 'CA')).compactSituation, 'work_state_outside_compact');

  for (const [state, eligible] of [['GA', true], ['MA', false], ['CA', false]]) {
    const same = await check(state, state);
    assert.equal(same.compactSituation, 'same_state');
    assert.equal(same.multistateNlcEligible, eligible);
    assert.match(same.whatTheCompactAllows, /the compact is not needed/);
    assert.match(same.changeOfResidence.for_these_states, /no change of residence/);
  }
});

test('IMLC: principal license limits, states still implementing, and separate licenses at review', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(`${COMPACTS_REVIEWED_ON}T12:00:00Z`) });
  const check = (home_state, target_state) => resultOf('check_imlc_compact_status', { home_state, target_state });

  const open = await check('GA', 'TX');
  assert.equal(open.pathway, 'expedited_route_open');
  assert.match(open.what_the_compact_allows, /separate license from Texas/);
  assert.match(open.how_the_compact_works.join(' '), /no multistate medical license/);

  for (const state of ['HI', 'VT']) {
    const home = await check(state, 'GA');
    assert.equal(home.pathway, 'home_state_cannot_be_spl');
    assert.equal(home.home_state.can_be_state_of_principal_license, false);
    assert.equal(home.home_state.issues_compact_licenses, true);
    const target = await check('GA', state);
    assert.equal(target.pathway, 'expedited_route_open');
    assert.match(target.what_the_compact_allows, /cannot itself be the State of Principal License/);
  }

  const implementing = JURISDICTIONS_51.filter((j) => j.compacts.imlc_status === 'enacted_implementation_in_process').map((j) => j.state_abbr);
  assert.ok(implementing.length > 0);
  assert.deepEqual(open.states_still_implementing.map((s) => s.code), implementing);
  for (const state of implementing) {
    assert.equal((await check(state, 'GA')).pathway, 'home_state_not_live');
    const target = await check('GA', state);
    assert.equal(target.pathway, 'target_state_not_live');
    assert.match(target.what_the_compact_allows, /did not issue licenses through the compact then/);
  }

  assert.equal((await check('CA', 'GA')).pathway, 'home_state_not_member');
  assert.equal((await check('GA', 'CA')).pathway, 'target_state_not_member');
  assert.equal((await check('GA', 'GA')).pathway, 'same_state');
  assert.equal((await check('GA')).pathway, 'home_state_can_be_spl');
});

test('compact checks agree with the data for all 51 home states and never clear a person to practice', async () => {
  const clearance = /\b(is|are|be) (now )?(authorized|allowed|cleared|permitted|eligible) to (practice|work)|\byou (may|can)\b/i;
  const sample = ['GA', 'MA', 'CA', 'HI', 'NM'];
  for (const home of JURISDICTIONS_51) {
    for (const other of sample.map(resolveJurisdiction)) {
      const nlc = await resultOf('check_nlc_compact_status', { home_state: home.state_abbr, work_state: other.state_abbr });
      assert.equal(nlc.multistateNlcEligible, home.compacts.nlc && other.compacts.nlc);
      const imlc = await resultOf('check_imlc_compact_status', { home_state: home.state_abbr, target_state: other.state_abbr });
      assert.equal(imlc.pathway === 'expedited_route_open', home !== other && home.compacts.imlc_status === 'member_spl_and_issuing' && other.compacts.imlc);
      for (const result of [nlc, imlc]) assert.doesNotMatch(JSON.stringify(result), clearance);
    }
  }
});

test('compact lookup takes a slug, code, short name, credential or whole words of the name', async () => {
  const known = {
    nlc: ['nlc', 'RN', 'rn compact', 'LPN', 'registered nurse', 'nurse', 'Nurse Licensure Compact'],
    imlc: ['IMLC', 'MD', 'physician'],
    'aprn-compact': ['APRN', 'NP', 'nurse practitioner'],
    'pa-compact': ['PA', 'physician assistant'],
    'pt-compact': ['PT', 'PT Compact'],
    psypact: ['psychologist'],
    'school-psychology-compact': ['school psychologist'],
    'ems-compact': ['EMT', 'REPLICA'],
    'podiatric-compact': ['podiatric'],
  };
  for (const [slug, queries] of Object.entries(known)) {
    for (const query of queries) assert.equal((await resultOf('get_interstate_compact_info', { compact: query })).slug, slug, query);
  }
  // A fragment inside another word, a word shared by several compacts, and a worker with no compact.
  for (const query of ['ph', 'im', 'urse', 'licensure', 'medical', 'cna']) {
    assert.equal((await callChecked('get_interstate_compact_info', { compact: query })).isError, true, query);
  }
  for (const c of COMPACTS_17) {
    const result = await resultOf('get_interstate_compact_info', { compact: c.slug });
    assert.deepEqual(result.sources.map((s) => s.url), c.source_urls);
    assert.equal(result.citation.url, c.rovn_guide_url);
    assert.equal(result.citation.cite_as.includes('counts from secondary or conflicting sources'), c.status_detail.confidence === 'secondary_or_conflicting', c.slug);
  }
  const all = await resultOf('get_interstate_compact_info', { compact: 'ALL' });
  const secondary = COMPACTS_17.filter((c) => c.status_detail.confidence === 'secondary_or_conflicting').length;
  assert.ok(all.citation.cite_as.includes(`${secondary} of 17 from secondary or conflicting sources`));
});

test('nurse practitioner results define the tiers, credit their origin and tell joined states from issuing ones', async () => {
  for (const j of JURISDICTIONS_51) {
    const np = await resultOf('get_np_practice_authority', { state: j.state_abbr });
    assert.equal(np.imlcStatus, j.compacts.imlc_status);
    assert.equal(np.imlcMember, j.compacts.imlc_status !== 'not_member', j.state_abbr);
    assert.ok(np.tierDefinitions[j.np_practice_authority]);
    assert.match(np.tierDefinitions.basis, /American Association of Nurse Practitioners.*not terms of state law/);
  }
  assert.match((await resultOf('get_np_practice_authority', { state: 'ALL' })).tierDefinitions.aanp_url, /^https:\/\/www\.aanp\.org\//);
});

test('the state licensing citation names each board for the licenses it covers, and sources name every license on a page', async () => {
  for (const j of JURISDICTIONS_51) {
    const { citation, sources, nurseAideRegistry, boards } = await resultOf('get_state_licensing_board', { state: j.state_abbr });
    for (const key of ['nursing_bon_url', 'medical_md_url', 'osteopathic_do_url', 'pa_board_url']) assert.ok(citation.cite_as.includes(`(${j.boards[key]}) for `), `${j.state_abbr} ${key}`);
    for (const [license, rule] of Object.entries(j.renewal_rules)) {
      if (rule.source_url) assert.match(sources.find((s) => s.url === rule.source_url).title, new RegExp(`\\b${license}\\b.* renewal reference$`), `${j.state_abbr} ${license}`);
    }
    if (nurseAideRegistry.lookup_url === null) {
      assert.equal(nurseAideRegistry.null_status.lookup_url, boards.cna_portal_dedicated ? 'see_registry_link' : 'not_recorded', j.state_abbr);
    }
  }
});

test('prestart checks match the data, and no entry is not reported as no requirement', async () => {
  for (const j of JURISDICTIONS_51) {
    const all = await resultOf('get_prestart_requirements', { state: j.state_abbr });
    assert.equal(all.count, j.prestart_checks.length);
    for (const kind of ['abuse_or_misconduct_registry', 'criminal_background', 'fair_chance_hiring']) {
      const expected = j.prestart_checks.filter((check) => check.kind === kind);
      const one = await resultOf('get_prestart_requirements', { state: j.state_abbr, kind });
      assert.deepEqual(one.checks.map((check) => check.title), expected.map((check) => check.title));
      assert.equal(one.coverage_status, expected.length ? 'records_found' : 'no_records');
      assert.deepEqual(one.kinds_without_records, expected.length ? [] : [kind]);
      assert.equal(all.kinds_without_records.includes(kind), expected.length === 0);
      assert.match(one.coverage_note, /has not been shown to have no requirement/);
    }
    const secondary = j.prestart_checks.filter((check) => check.confidence === 'secondary_source_only').length;
    assert.equal(all.citation.cite_as.includes(`${secondary} of ${all.count} `), secondary > 0, j.state_abbr);
  }
});

test('criminal background checks are not presented as fingerprint checks, or as always due before the start', async () => {
  const tool = TOOL_DEFINITIONS.find(({ name }) => name === 'get_prestart_requirements');
  assert.match(tool.description, /fingerprint or name based/);
  assert.match(tool.description, /after hire/);
  const index = await resultOf('get_prestart_requirements', { state: 'ALL', kind: 'criminal_background' });
  assert.match(index.coverage_note, /name based record checks/);
  assert.match(index.coverage_note, /days after hire/);
  const summaryOf = (code) => index.jurisdictions.find((row) => row.code === code).checks.map((check) => check.summary).join(' ');
  assert.match(summaryOf('MA'), /rather than a fingerprint check/);
  assert.match(summaryOf('IN'), /not a bar on the first shift/);
  for (const row of index.jurisdictions) for (const check of row.checks) assert.ok(check.summary, row.code);
  assert.doesNotMatch(JSON.stringify([tool, index]), /fingerprint_background/);
});

test('revalidation counts cover 15 states and say which ones are missing', async () => {
  const all = await resultOf('get_medicare_revalidation_exposure', { state: 'ALL' });
  assert.equal(all.states.length, 15);
  assert.equal(all.states_not_covered.length, 36);
  assert.deepEqual([...all.states_covered, ...all.states_not_covered].sort(), [...CODES].sort());
  const sum = (key) => all.states.reduce((total, row) => total + row[key], 0);
  assert.equal(all.covered_states_total.rows_in_cms_list, sum('rows_in_cms_list'));
  assert.equal(all.covered_states_total.rows_with_posted_due_date + all.covered_states_total.rows_blank_or_tbd, sum('rows_in_cms_list'));
  assert.match(all.coverage_note, /not national totals/);

  const texas = await resultOf('get_medicare_revalidation_exposure', { state: 'TX' });
  assert.equal(texas.coverage_status, 'covered');
  assert.deepEqual(
    [texas.rows_in_cms_list, texas.rows_with_posted_due_date, texas.rows_blank_or_tbd, texas.posted_share_of_rows_pct, texas.cms_dataset_edition],
    [222775, 34795, 187980, 15.6, '2026-11-01'],
  );

  const colorado = await resultOf('get_medicare_revalidation_exposure', { state: 'CO' });
  assert.equal(colorado.coverage_status, 'not_covered');
  assert.equal(colorado.rows_in_cms_list, null);
  assert.equal(colorado.null_status.rows_in_cms_list, 'not_covered');
  assert.match(colorado.coverage_note, /no figures for Colorado/);
  for (const result of [all, texas, colorado]) {
    const notes = result.how_to_read.join(' ');
    assert.match(notes, /blank or TBD date does not show that a provider is exempt, compliant or not due/);
    assert.match(notes, /Counts are rows of the CMS list, not enrollments or providers/);
    assert.match(notes, /Do not rank states by posted_share_of_rows_pct/);
    assert.match(notes, /none says TBD/);
    // No figure may be named as a count of enrollments, because CMS lists one enrollment on many rows.
    assert.doesNotMatch(JSON.stringify(result), /"[a-z_]*enrollments":/);
  }
  for (const result of [all, texas]) assert.match(result.citation.cite_as, /15 states only, counts are rows of the CMS list and not enrollments/);
  assert.match(colorado.citation.cite_as, /no figures for Colorado/);
});

test('revalidation lookup reports what CMS returned and claims no edition', async () => {
  const cms = [SYNTHETIC_ROW, { ...SYNTHETIC_ROW, 'Revalidation Due Date': 'TBD' }, { ...SYNTHETIC_ROW, 'Revalidation Due Date': '' }];
  const { fetchImpl, calls } = mockUpstream({ cms, nppes: SYNTHETIC_NPPES });
  const found = await resultOf('lookup_medicare_revalidation', { npi: '123-456-7893' }, { fetchImpl });
  assert.equal(found.lookupStatus, 'enrollments_returned');
  assert.equal(found.providerName, 'SYNTHETIC PERSON');
  assert.deepEqual(found.enrollments.map((e) => [e.dueDate, e.dueDateStatus]), [['2027-03-31', 'posted'], ['TBD', 'tbd'], ['', 'blank']]);
  assert.equal(found.datasetEdition, null);
  assert.equal(found.null_status.datasetEdition, 'not_stated_by_source');
  assert.doesNotMatch(JSON.stringify(found), /2026-11-01/);
  assert.equal(found.enrollmentsMayBeIncomplete, false);
  assert.deepEqual(calls.map((url) => new URL(url).hostname).sort(), ['data.cms.gov', 'npiregistry.cms.hhs.gov']);
  assert.ok(calls.every((url) => url.includes(NPI)));

  assert.equal(found.citation.publisher, 'Centers for Medicare & Medicaid Services (CMS)');
  assert.match(found.howToRead.join(' '), /posted date that has passed does not show that a provider is late/);
  assert.match(found.howToRead.join(' '), /blank there says nothing about this provider/);
  assert.match(found.howToRead.join(' '), /Neither counts organizations or people/);
  // CMS fills the first column for a person and the second for an organization.
  assert.deepEqual([found.enrollments[0].receivingReassignments, found.enrollments[0].reassignedToCount], ['1', '']);

  const full = await resultOf('lookup_medicare_revalidation', { npi: NPI }, mockUpstream({ cms: Array(25).fill(SYNTHETIC_ROW) }));
  assert.equal(full.enrollmentsMayBeIncomplete, true);

  const none = await resultOf('lookup_medicare_revalidation', { npi: NPI }, mockUpstream());
  assert.equal(none.lookupStatus, 'no_rows_returned');
  assert.equal(none.null_status.providerName, 'not_stated_by_source');
  assert.match(none.howToRead.join(' '), /does not show that the provider has no Medicare enrollment/);

  const down = await resultOf('lookup_medicare_revalidation', { npi: NPI }, mockUpstream({ cms: null, nppes: null }));
  assert.equal(down.lookupStatus, 'upstream_unavailable');
  assert.equal(down.upstreamUnavailable, true);
  assert.equal(down.null_status.entityType, 'upstream_unavailable');
});

test('NPPES lookup separates found, no match and no answer', async () => {
  assert.equal(normalizeNpi('123-456-7890'), '1234567890');
  assert.equal(normalizeNpi('12345'), null);
  const found = await resultOf('lookup_nppes_provider', { npi: NPI }, mockUpstream({ nppes: SYNTHETIC_NPPES }));
  assert.equal(found.lookupStatus, 'found');
  assert.equal(found.legalName, 'SYNTHETIC PERSON');
  assert.deepEqual(found.otherNames, ['SYNTHETIC FORMER']);
  assert.equal(found.stateMedicaidNote.label, 'Texas HHSC OIG Exclusion Database');
  const none = await resultOf('lookup_nppes_provider', { npi: NPI }, mockUpstream());
  assert.deepEqual([none.found, none.lookupStatus], [false, 'no_match']);
  const down = await resultOf('lookup_nppes_provider', { npi: NPI }, mockUpstream({ nppes: null }));
  assert.deepEqual([down.found, down.lookupStatus], [false, 'upstream_unavailable']);
});

test('a record for another NPI is never shown as the answer', async () => {
  const other = '1999999992';
  const otherRow = { ...SYNTHETIC_ROW, 'National Provider Identifier': other, 'First Name': 'OTHER' };
  const otherNppes = { results: [{ ...SYNTHETIC_NPPES.results[0], number: other, basic: { first_name: 'OTHER', last_name: 'PERSON' } }] };

  const ignored = await resultOf('lookup_medicare_revalidation', { npi: NPI }, mockUpstream({ cms: Array(25).fill(otherRow), nppes: otherNppes }));
  assert.deepEqual([ignored.lookupStatus, ignored.providerName, ignored.enrollments, ignored.upstreamUnavailable], ['unexpected_response', null, [], true]);
  assert.match(ignored.howToRead.join(' '), /not with rows for this NPI/);
  assert.match(ignored.citation.cite_as, /no usable answer received/);
  assert.doesNotMatch(JSON.stringify(ignored), /OTHER|1999999992|does not show that the provider has no Medicare enrollment/);

  const mixed = await resultOf('lookup_medicare_revalidation', { npi: NPI }, mockUpstream({ cms: [otherRow, SYNTHETIC_ROW] }));
  assert.deepEqual([mixed.lookupStatus, mixed.enrollments.length, mixed.providerName], ['enrollments_returned', 1, 'SYNTHETIC PERSON']);

  const stranger = await resultOf('lookup_nppes_provider', { npi: NPI }, mockUpstream({ nppes: otherNppes }));
  assert.deepEqual([stranger.found, stranger.lookupStatus], [false, 'unexpected_response']);
  assert.doesNotMatch(JSON.stringify(stranger), /OTHER/);
});

test('odd upstream replies are reported as what they are, not as an internal error or silence', async () => {
  const cms = (body) => resultOf('lookup_medicare_revalidation', { npi: NPI }, mockUpstream({ cms: body }));
  assert.equal((await cms([null])).lookupStatus, 'unexpected_response');
  assert.equal((await cms({ message: 'moved' })).lookupStatus, 'unexpected_response');
  assert.equal((await cms([null, SYNTHETIC_ROW])).enrollments.length, 1);
  assert.equal((await cms([{ ...SYNTHETIC_ROW, 'Organization Name': 7, 'Enrollment ID': { a: 1 } }])).providerName, '7');

  const nppes = (body) => resultOf('lookup_nppes_provider', { npi: NPI }, mockUpstream({ nppes: body }));
  const refused = await nppes({ Errors: [{ description: 'CheckDigit validation failed', field: 'number' }] });
  assert.deepEqual([refused.lookupStatus, refused.upstreamStatus], ['rejected_by_source', 200]);
  assert.doesNotMatch(refused.upstreamError, /did not answer|Try again/);
  assert.equal((await nppes([])).lookupStatus, 'unexpected_response');
  assert.equal((await nppes({ results: [null] })).lookupStatus, 'unexpected_response');

  const [record] = SYNTHETIC_NPPES.results;
  const holes = await nppes({ results: [{ ...record, number: Number(NPI), basic: { organization_name: 42 }, addresses: [null], other_names: [null], taxonomies: [null] }] });
  assert.deepEqual([holes.lookupStatus, holes.legalName, holes.otherNames, holes.specialty, holes.state], ['found', '42', [], '', '']);
  assert.equal((await nppes({ results: [{ ...record, basic: null }] })).legalName, '');
});

test('the NPI check digit is tested before any request goes out', async () => {
  for (const good of [NPI, '0000000006']) assert.equal(hasValidCheckDigit(good), true, good);
  for (let last = 0; last <= 9; last += 1) assert.equal(hasValidCheckDigit(`123456789${last}`), last === 3);
  const { fetchImpl, calls } = mockUpstream();
  for (const name of ['lookup_medicare_revalidation', 'lookup_nppes_provider']) assert.equal((await callChecked(name, { npi: '1234567839' }, { fetchImpl })).isError, true, name);
  assert.deepEqual(calls, []);
});

test('checklists say whether the state note was reviewed and whether the state was understood', async () => {
  const ny = await resultOf('get_oig_exclusion_checklist', { state: 'NY' });
  assert.match(ny.stateMedicaidNote, /OMIG/);
  assert.equal(ny.stateMedicaidNoteStatus, 'reviewed');
  assert.equal((await resultOf('get_oig_exclusion_checklist', { state: 'FL' })).stateMedicaidNoteStatus, 'not_reviewed');
  const none = await resultOf('get_oig_exclusion_checklist', {});
  assert.deepEqual([none.state, none.null_status.state, none.stateMedicaidNoteStatus], [null, 'not_provided', 'general_guidance']);
  assert.equal((await resultOf('get_oig_exclusion_checklist', { state: 'XX' })).null_status.state, 'not_recognized');
  for (const role of ['cna', 'lpn', 'rn', 'md_app']) {
    const snf = await resultOf('get_snf_onboarding_checklist', { role });
    assert.equal(Object.keys(snf.tracks).length, 4);
    assert.equal(snf.null_status.statePointers, 'not_provided');
  }
});

test('delayed start rounds decimal half cents once per component before adding', async () => {
  const cost = (params) => resultOf('estimate_delayed_start_cost', {
    delayed_days: 1, hours_per_week: 7, ...params,
  });
  const full = await cost({
    agency_hourly_rate_usd: 61.005, employed_loaded_hourly_rate_usd: 60,
    daily_unbilled_revenue_usd: 1.005,
  });
  assert.equal(full.derived.agency_spread_per_hour_usd, 1.01);
  assert.equal(full.derived.agency_premium_usd, 1.01);
  assert.equal(full.derived.delayed_billing_exposure_usd, 1.01);
  assert.equal(full.derived.total_estimated_impact_usd, 2.02);
  const fractional = await cost({
    hours_per_week: 1, agency_hourly_rate_usd: 7.035, employed_loaded_hourly_rate_usd: 0,
  });
  assert.equal(fractional.derived.agency_premium_usd, 1.01);
  const tiny = await cost({ daily_unbilled_revenue_usd: 1e-7 });
  assert.equal(tiny.derived.total_estimated_impact_usd, 0);
  const below = await cost({ daily_unbilled_revenue_usd: 1.0049999999999997 });
  assert.equal(below.derived.total_estimated_impact_usd, 1);
  const larger = await cost({ daily_unbilled_revenue_usd: 1.004, open_hires: 2 });
  assert.equal(larger.derived.total_estimated_impact_usd, 2.01);
});

test('delayed start identifies which costs are included even when a component is zero', async () => {
  const cost = (params) => resultOf('estimate_delayed_start_cost', { delayed_days: 1, ...params });
  const revenue = await cost({ daily_unbilled_revenue_usd: 0, agency_hourly_rate_usd: 50 });
  assert.equal(revenue.derived.total_estimated_impact_usd, 0);
  assert.equal(revenue.derived.agency_premium_usd, null);
  assert.match(revenue.note, /only delayed billing/i);
  const premium = await cost({ agency_hourly_rate_usd: 50, employed_loaded_hourly_rate_usd: 60 });
  assert.equal(premium.derived.total_estimated_impact_usd, 0);
  assert.equal(premium.derived.delayed_billing_exposure_usd, null);
  assert.match(premium.note, /only the agency premium/i);
  const noCosts = await cost({ agency_hourly_rate_usd: 50 });
  assert.equal(noCosts.derived.total_estimated_impact_usd, null);
  assert.match(noCosts.note, /both hourly rates or the daily unbilled revenue/i);
});

test('delayed start cost is arithmetic on the figures supplied', async () => {
  const full = await resultOf('estimate_delayed_start_cost', {
    delayed_days: 14,
    open_hires: 2,
    hours_per_week: 36,
    agency_hourly_rate_usd: 110,
    employed_loaded_hourly_rate_usd: 60,
    daily_unbilled_revenue_usd: 1000,
  });
  assert.deepEqual(full.derived, {
    delayed_hours_per_hire: 72,
    agency_spread_per_hour_usd: 50,
    agency_premium_usd: 7200,
    delayed_billing_exposure_usd: 28000,
    total_estimated_impact_usd: 35200,
  });
  const bare = await resultOf('estimate_delayed_start_cost', { delayed_days: 7, open_hires: null });
  assert.deepEqual([bare.inputs.open_hires, bare.inputs.hours_per_week], [1, 36]);
  assert.deepEqual([full.defaulted_inputs, bare.defaulted_inputs], [[], ['open_hires', 'hours_per_week']]);
  assert.match(bare.note, /default for open_hires \(1\) and hours_per_week \(36\)/);
  assert.doesNotMatch(full.note, /default/);
  assert.equal(bare.derived.total_estimated_impact_usd, null);
  assert.equal(bare.derived.null_status.total_estimated_impact_usd, 'not_provided');
  assert.deepEqual(bare.sources, []);
});

test('non-200 2xx responses (202/206) fail closed as upstream_unavailable and exclusion checklists enforce SAM-vs-Medicaid independence', async () => {
  for (const status of [202, 206]) {
    const fetch2xx = async () => ({
      ok: true,
      status,
      json: async () => SYNTHETIC_NPPES,
    });
    const nppes = await resultOf('lookup_nppes_provider', { npi: NPI }, { fetchImpl: fetch2xx });
    assert.deepEqual([nppes.found, nppes.lookupStatus, nppes.upstreamStatus], [false, 'upstream_unavailable', status]);

    const fetchCms2xx = async () => ({
      ok: true,
      status,
      json: async () => [SYNTHETIC_ROW],
    });
    const reval = await resultOf('lookup_medicare_revalidation', { npi: NPI }, { fetchImpl: fetchCms2xx });
    assert.deepEqual([reval.lookupStatus, reval.enrollments.length, reval.upstreamUnavailable], ['upstream_unavailable', 0, true]);
  }

  const txOig = await resultOf('get_oig_exclusion_checklist', { state: 'TX' });
  assert.ok(
    txOig.matchingDiscipline.some((line) => /SAM\.gov.*independent/i.test(line) && /state Medicaid/i.test(line)),
    'get_oig_exclusion_checklist must state SAM.gov vs state Medicaid independence',
  );
  const snf = await resultOf('get_snf_onboarding_checklist', { role: 'rn', state: 'TX' });
  assert.ok(
    snf.tracks.track2_federal_and_state_exclusions.some((line) => /independently of SAM\.gov/i.test(line)),
    'SNF track 2 must state state Medicaid independence from SAM.gov',
  );
});
