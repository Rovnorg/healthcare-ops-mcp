import { createHash } from 'node:crypto';
import {
  FEDERAL_EXCLUSION_SOURCES,
  CHECKLISTS_REVIEWED_ON,
  GENERAL_STATE_MEDICAID_NOTE,
  MATCHING_DISCIPLINE,
  SNF_BASIS,
  SNF_REFERENCES,
  SNF_ROLE_CHECKS,
  SNF_SHARED_TRACKS,
  STATE_MEDICAID_EXCLUSIONS,
} from './checklists.mjs';
import { COMPACTS_17, COMPACTS_REVIEWED_ON, JURISDICTIONS_51, REVALIDATION_EDITION, REVALIDATION_TOTALS, resolveCompact, resolveJurisdiction } from './data.mjs';
import { PRESTART_KINDS, PRIMARY_TWO_TOOLS, SNF_ROLES, TOOL_DEFINITIONS } from './definitions.mjs';
import {
  DATASETS,
  FEDERAL_SOURCES,
  REVALIDATION_PAGE,
  ROVN_HOME,
  SERVER_REPO,
  calculationCitation,
  compactSource,
  compactSources,
  compactsCitation,
  compiledCitation,
  explainNulls,
  legendFor,
  licensingCitation,
  liveCitation,
  nameList,
  source,
  uniqueSources,
} from './provenance.mjs';
import { VERSION } from './version.mjs';

export { COMPACTS_17, JURISDICTIONS_51, PRIMARY_TWO_TOOLS, TOOL_DEFINITIONS, resolveJurisdiction };

const ROVN_HOSTED_MCP = `${ROVN_HOME}/api/mcp`;

export const CAPABILITY_CATALOG = Object.freeze([
  {
    id: 'state_licensing_board',
    directTool: 'get_state_licensing_board',
    exampleParams: { state: 'NC' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['state', 'board', 'bon', 'rn', 'lpn', 'cna', 'license', 'nursing', 'medical', 'jurisdiction', '51', 'registry'],
    summary: 'Official RN, LPN, MD, DO and PA licensing boards, CNA registries, NLC status and renewal rules across all 51 US jurisdictions.',
    paramsSchema: { state: 'Two letter US code (GA, TX, CA, DC), full state name, or ALL' },
    markdownPattern: `${ROVN_HOME}/md/coverage/{state_lower}`,
    openapiPattern: `${ROVN_HOME}/api/v1/boards/{state_lower}/openapi.json`,
  },
  {
    id: 'np_practice_authority',
    directTool: 'get_np_practice_authority',
    exampleParams: { state: 'NY' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['np', 'nurse practitioner', 'pa', 'cpa', 'collaborative', 'practice', 'authority', 'transition', 'statute', 'full', 'reduced', 'restricted'],
    summary: 'Nurse practitioner practice authority tier (full, reduced or restricted), transition hours and statutory citations across 51 jurisdictions.',
    paramsSchema: { state: 'Two letter US code, full state name, or ALL' },
    markdownPattern: `${ROVN_HOME}/md/tools/np-cpa-matrix`,
    openapiPattern: `${ROVN_HOME}/api/v1/boards/{state_lower}/openapi.json`,
  },
  {
    id: 'interstate_compact',
    directTool: 'get_interstate_compact_info',
    exampleParams: { compact: 'pa-compact' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['compact', 'interstate', 'nlc', 'imlc', 'psypact', 'aprn', 'pt', 'ot', 'ems', 'counseling', '17', 'multistate'],
    summary: 'Covered roles, license mechanism, status, compliance rule and official verification links across all 17 US healthcare compacts.',
    paramsSchema: { compact: 'Compact slug, code or credential (nlc, imlc, psypact, RN) or ALL' },
    markdownPattern: `${ROVN_HOME}/md/compacts`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'nlc_compact_status',
    directTool: 'check_nlc_compact_status',
    exampleParams: { home_state: 'GA', work_state: 'MA' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['nlc', 'enlc', 'multistate', 'endorsement', 'travel', 'home', 'work', 'nurse', 'compact', 'eligibility'],
    summary: 'Evaluate Nurse Licensure Compact (NLC) multistate eligibility between a home state and an optional work state.',
    paramsSchema: { home_state: 'Two letter US code or state name (required)', work_state: 'Optional target state' },
    markdownPattern: `${ROVN_HOME}/md/tools/compact-nursing-states`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'imlc_compact_status',
    directTool: 'check_imlc_compact_status',
    exampleParams: { home_state: 'HI', target_state: 'TX' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['imlc', 'imlcc', 'physician', 'md', 'do', 'medical', 'spl', 'principal', 'compact', 'expedited'],
    summary: 'Check whether a physician can use the Interstate Medical Licensure Compact from a home state to a target state.',
    paramsSchema: { home_state: 'Two letter US code or state name (required)', target_state: 'Optional target state' },
    markdownPattern: `${ROVN_HOME}/md/compacts/imlc`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'prestart_requirements',
    directTool: 'get_prestart_requirements',
    exampleParams: { state: 'CO' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['prestart', 'background', 'fingerprint', 'abuse', 'registry', 'fair chance', 'ban the box', 'onboarding', 'hire'],
    summary: 'State abuse registries, criminal background and fingerprint rules, and fair chance hiring limits for healthcare hires.',
    paramsSchema: { state: 'Two letter US code, state name, or ALL', kind: 'Optional: abuse_or_misconduct_registry | criminal_background | fair_chance_hiring' },
    markdownPattern: `${ROVN_HOME}/md/coverage/{state_lower}`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'medicare_revalidation_exposure',
    directTool: 'get_medicare_revalidation_exposure',
    exampleParams: { state: 'TX' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['revalidation', 'exposure', 'rows', 'counts', 'medicare', 'state', 'totals', 'cms'],
    summary: 'Posted and blank Medicare revalidation row counts by state from the published CMS revalidation dataset (15 states covered).',
    paramsSchema: { state: 'Two letter US code, state name, or ALL' },
    markdownPattern: `${ROVN_HOME}/research/medicare-revalidation`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'medicare_revalidation',
    directTool: 'lookup_medicare_revalidation',
    provenanceClass: 'CheckedAtSource',
    keywords: ['medicare', 'revalidation', 'cms', 'pecos', 'npi', 'enrollment', 'due', 'billing', 'reassignment'],
    summary: 'Live CMS Medicare revalidation due dates, enrollment IDs, specialties and group reassignments queried directly from data.cms.gov by 10 digit NPI.',
    paramsSchema: { npi: '10 digit National Provider Identifier with valid check digit (required)' },
    markdownPattern: `${ROVN_HOME}/md/medicare-revalidation-lookup`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'nppes_provider',
    directTool: 'lookup_nppes_provider',
    provenanceClass: 'CheckedAtSource',
    keywords: ['nppes', 'npi', 'provider', 'taxonomy', 'legal name', 'identity', 'medicaid', 'cms'],
    summary: 'Live CMS NPPES v2.1 legal name, alternate names, primary taxonomy, practice state and Medicaid exclusion pointers by 10 digit NPI.',
    paramsSchema: { npi: '10 digit National Provider Identifier with valid check digit (required)' },
    markdownPattern: `${ROVN_HOME}/md/medicare-revalidation-lookup`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'oig_exclusion_checklist',
    directTool: 'get_oig_exclusion_checklist',
    exampleParams: { state: 'TX' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['oig', 'leie', 'sam', 'exclusion', 'sanction', 'medicaid', 'debarment', 'compliance', 'screening'],
    summary: 'Federal HHS OIG LEIE, SAM.gov and state Medicaid exclusion screening steps and verification boundaries.',
    paramsSchema: { state: 'Optional two letter US code or state name' },
    markdownPattern: `${ROVN_HOME}/md/oig-exclusion-check`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'snf_onboarding_checklist',
    directTool: 'get_snf_onboarding_checklist',
    exampleParams: { role: 'cna', state: 'NC' },
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['snf', 'nursing home', 'skilled nursing', 'cna', '42 cfr', '483.12', '483.156', 'onboarding', 'abuse'],
    summary: 'Four track parallel SNF onboarding checklist separating portable clinician records from employer fresh checks under 42 CFR 483.12 and 483.156.',
    paramsSchema: { role: 'cna | lpn | rn | md_app (required)', state: 'Optional two letter US code or state name' },
    markdownPattern: `${ROVN_HOME}/md/credentialing-for-nursing-homes`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'delayed_start_cost',
    directTool: 'estimate_delayed_start_cost',
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['cost', 'roi', 'delay', 'delayed', 'agency', 'spread', 'billing', 'unbilled', 'revenue', 'calculator', 'start'],
    summary: 'Estimate agency premium and delayed billing from your own rates. Replace the example figures with your own.',
    exampleParams: {
      delayed_days: 14, open_hires: 2, agency_hourly_rate_usd: 110,
      employed_loaded_hourly_rate_usd: 60, daily_unbilled_revenue_usd: 1000,
    },
    paramsSchema: {
      delayed_days: 'Number 1 to 365 (required)',
      open_hires: 'Optional 1 to 500',
      agency_hourly_rate_usd: 'Optional USD per hour',
      employed_loaded_hourly_rate_usd: 'Optional USD per hour',
      hours_per_week: 'Optional 1 to 80',
      daily_unbilled_revenue_usd: 'Optional USD per day',
    },
    markdownPattern: `${ROVN_HOME}/md/tools/delayed-start-calculator`,
    openapiPattern: `${ROVN_HOME}/api/v1/openapi.json`,
  },
  {
    id: 'hospital_reality_record',
    directTool: null,
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['hospital', 'health system', 'pay', 'wage', 'pslf', '501c3', 'hrsa', 'hpsa', 'shortage', 'beds', 'hcris', 'agency', 'reality'],
    summary: 'Look up a US hospital or health system through the Rōvn hosted public federal record endpoint (CMS HCRIS, IRS 501(c)(3) PSLF, HRSA HPSA and open jobs).',
    paramsSchema: { name: 'Hospital or health system name (required)', state: 'Optional two letter US code', city: 'Optional city' },
    markdownPattern: `${ROVN_HOME}/md/hospitals/{slug}`,
    openapiPattern: `${ROVN_HOME}/api/v1/hospitals/{slug}/openapi.json`,
  },
]);

const CAPABILITY_BY_ID = new Map(CAPABILITY_CATALOG.map((cap) => [cap.id, cap]));

export function sha256Canonical(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

const CMS_REVALIDATION_API = 'https://data.cms.gov/data-api/v1/dataset/3746498e-874d-45d8-9c69-68603cafea60/data';
const CMS_ROW_LIMIT = 25;
const NPPES_API = 'https://npiregistry.cms.hhs.gov/api/?version=2.1';
const UPSTREAM_TIMEOUT_MS = 7000;
const ENTITY_TYPES = new Map([['NPI-1', 'Individual (NPI-1)'], ['NPI-2', 'Organization (NPI-2)']]);
const NURSYS_URL = 'https://www.nursys.com/LQC/LQCSearch.aspx';

const DISCLAIMER =
  'Informational only. Not legal advice, and not primary source verification of any person. Confirm the current rule and the live license with the official authority. Not affiliated with CMS, HHS, OIG, NCSBN, FSMB, any compact commission or any state board.';

export function normalizeNpi(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const digits = String(raw).replace(/\D/g, '');
  return /^\d{10}$/.test(digits) ? digits : null;
}

/** The last digit of an NPI is a Luhn check digit, worked out with 80840 in front of the number. */
export function hasValidCheckDigit(npi) {
  const sum = [...`80840${npi}`].reverse().reduce((total, char, i) => {
    const value = Number(char) * (i % 2 ? 2 : 1);
    return total + (value > 9 ? value - 9 : value);
  }, 0);
  return sum % 10 === 0;
}

async function fetchJson(url, fetchImpl, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      redirect: 'error',
      ...init,
      headers: {
        Accept: 'application/json',
        'User-Agent': `rovn-healthcare-ops-mcp/${VERSION} (+https://rovn.to)`,
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
    // Strict HTTP 200 only: never treat 202 Accepted or 206 Partial Content as confirmed live data.
    if (!res.ok || res.status !== 200) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch {
    return { ok: false, status: 502, data: null };
  } finally {
    clearTimeout(timer);
  }
}

/** A bad input the caller can correct. Reported as a tool result with isError, not as a protocol error. */
class InputError extends Error {}

function ok(payload) {
  const explained = explainNulls(payload);
  const structuredContent = { ...explained, status_legend: legendFor(explained) };
  return { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
}

function fail(message) {
  const structuredContent = { error: message };
  return { isError: true, content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent };
}

// Input helpers. Null and empty string mean the argument was left out.
const text = (value) => String(value ?? '').trim();
const isAll = (value) => value.toUpperCase() === 'ALL';

function requireState(value, argument, { allowAll = false } = {}) {
  const options = `a two letter code (50 states or DC) or a full state name${allowAll ? ', or ALL' : ''}`;
  const raw = text(value);
  if (!raw) throw new InputError(`${argument} is required. Give ${options}.`);
  const hit = resolveJurisdiction(raw);
  if (!hit) throw new InputError(`${argument} "${raw.slice(0, 64)}" is not one of the 50 states or DC. Give ${options}.`);
  return hit;
}

/** For checklists that still help without a state: an unknown state is reported, not refused. */
function optionalState(value) {
  const raw = text(value);
  const hit = raw ? resolveJurisdiction(raw) : null;
  return { hit, missing: hit ? undefined : raw ? 'not_recognized' : 'not_provided' };
}

function requireNpi(value) {
  const npi = normalizeNpi(value);
  if (!npi) throw new InputError('npi must be a 10 digit National Provider Identifier.');
  if (!hasValidCheckDigit(npi)) throw new InputError('npi has a wrong check digit, so at least one of its 10 digits is mistyped. Check the number.');
  return npi;
}

function numberBetween(args, key, { min = 0, max = Infinity, fallback = null, required = false } = {}) {
  const value = args[key];
  if (value === undefined || value === null) {
    if (required) throw new InputError(`${key} is required.`);
    return fallback;
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new InputError(max === Infinity ? `${key} must be a number of ${min} or more.` : `${key} must be a number from ${min} to ${max}.`);
  }
  return value;
}

const roundTo = (value, places) => (value === null ? null : Number(value.toFixed(places)));
const stateName = (abbr) => resolveJurisdiction(abbr).state_name;
/** The state name as it reads inside a sentence. */
const placeName = (j) => (j.state_abbr === 'DC' ? 'the District of Columbia' : j.state_name);
const capitalize = (sentence) => sentence[0].toUpperCase() + sentence.slice(1);
const uncapitalize = (sentence) => sentence[0].toLowerCase() + sentence.slice(1);

// Shared pieces of licensing results.
const reviewedOn = (j) => j.last_reviewed_utc.slice(0, 10);
const boardSource = (j, key, label) => source(`${j.state_name} ${label}`, j.boards[key], 'state', j.boards.link_review[key]?.status ?? 'unconfirmed');
const nursingBoard = (j) => boardSource(j, 'nursing_bon_url', 'board of nursing');
const medicalBoard = (j) => boardSource(j, 'medical_md_url', 'medical board');

/** Board links and renewal references, one entry per page. Each renewal page names every license it covers. */
function boardAndRenewalSources(j, boards) {
  const licensesByUrl = new Map();
  for (const [license, { source_url: url }] of Object.entries(j.renewal_rules)) {
    if (url) licensesByUrl.set(url, [...(licensesByUrl.get(url) ?? []), license]);
  }
  const pages = uniqueSources(boards);
  const renewal = ([url, licenses]) => source(`${j.state_name} ${nameList(licenses)} renewal reference`, url, 'state');
  return [
    ...pages.map((page) => (licensesByUrl.has(page.url) ? { ...page, title: `${page.title}, with the ${nameList(licensesByUrl.get(page.url))} renewal reference` } : page)),
    ...[...licensesByUrl].filter(([url]) => !pages.some((page) => page.url === url)).map(renewal),
  ];
}

/** The boards that set the renewal rules, each with the licenses it covers. */
function licensingAuthorities(j) {
  const groups = [];
  for (const [body, people] of [
    [nursingBoard(j), 'nurses and nurse practitioners'],
    [medicalBoard(j), 'MDs'],
    [boardSource(j, 'osteopathic_do_url', 'osteopathic board'), 'DOs'],
    [boardSource(j, 'pa_board_url', 'PA board'), 'PAs'],
  ]) {
    const known = groups.find((group) => group.source.url === body.url);
    if (known) known.people.push(people);
    else groups.push({ source: body, people: [people] });
  }
  return groups.map(({ source: body, people }) => ({ source: body, scope: nameList(people) }));
}

function renewalReview(j) {
  const statuses = Object.values(j.renewal_rules).flatMap((rule) => Object.values(rule.field_status));
  const counts = Object.fromEntries(['two_readers', 'one_reader', 'unverified'].map((s) => [s, statuses.filter((x) => x === s).length]));
  return {
    ...counts,
    note:
      counts.unverified === 0
        ? 'Every renewal value here was matched to official text in the last review.'
        : `${counts.unverified} of ${statuses.length} renewal values here are unverified: no official text was matched to them in the last review. Confirm those with the board before relying on them.`,
  };
}

const npAuthoritySource = (j) =>
  j.np_source_url ? source(`${j.state_name} nurse practitioner practice rule`, j.np_source_url, 'state') : nursingBoard(j);

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const recordsIn = (value) => (Array.isArray(value) ? value.filter(isRecord) : []);
/** A value from an upstream reply as text. Anything that is not text or a number counts as blank. */
const cell = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const upstreamName = (n) => cell(n?.organization_name) || [n?.first_name, n?.last_name].map(cell).filter(Boolean).join(' ');

/** Asks NPPES for one NPI. Only a record that carries that NPI counts as found. */
async function fetchNppes(npi, fetchImpl) {
  const res = await fetchJson(`${NPPES_API}&number=${npi}`, fetchImpl);
  const answer = (status, record) => ({ status, record, httpStatus: res.status });
  if (!res.ok) return answer('upstream_unavailable');
  if (recordsIn(res.data?.Errors).length) return answer('rejected_by_source');
  if (!Array.isArray(res.data?.results)) return answer('unexpected_response');
  if (res.data.results.length === 0) return answer('no_match');
  const record = recordsIn(res.data.results).find((entry) => cell(entry.number) === npi);
  return record ? answer('found', record) : answer('unexpected_response');
}

/** Asks CMS for the revalidation rows of one NPI. Rows that carry another NPI are dropped. */
async function fetchRevalidationRows(npi, fetchImpl) {
  const res = await fetchJson(`${CMS_REVALIDATION_API}?filter[National%20Provider%20Identifier]=${npi}&size=${CMS_ROW_LIMIT}`, fetchImpl);
  if (!res.ok) return { status: 'upstream_unavailable', rows: [], full: false };
  const rows = recordsIn(res.data).filter((row) => cell(row['National Provider Identifier']) === npi);
  const empty = Array.isArray(res.data) && res.data.length === 0;
  return {
    status: rows.length ? 'enrollments_returned' : empty ? 'no_rows_returned' : 'unexpected_response',
    rows,
    full: rows.length > 0 && res.data.length >= CMS_ROW_LIMIT,
  };
}

async function lookupMedicareRevalidation({ npi: rawNpi }, fetchImpl) {
  const npi = requireNpi(rawNpi);
  const [{ status, rows, full }, nppes] = await Promise.all([fetchRevalidationRows(npi, fetchImpl), fetchNppes(npi, fetchImpl)]);
  const noAnswer = {
    upstream_unavailable: 'CMS did not answer, so this result says nothing about the provider. Try again or use the CMS lookup tool.',
    unexpected_response: 'CMS answered, but not with rows for this NPI, so nothing from the answer is shown and this result says nothing about the provider. Use the CMS lookup tool.',
  }[status];
  const providerName =
    upstreamName(nppes.record?.basic) || cell(rows[0]?.['Organization Name']) || [rows[0]?.['First Name'], rows[0]?.['Last Name']].map(cell).filter(Boolean).join(' ') || null;
  const entityType = ENTITY_TYPES.get(nppes.record?.enumeration_type) ?? null;
  const nppesNull = ['found', 'no_match'].includes(nppes.status) ? 'not_stated_by_source' : 'upstream_unavailable';
  const dateStatus = (value) => (value === '' ? 'blank' : /^tbd$/i.test(value) ? 'tbd' : 'posted');
  const checkedAt = new Date().toISOString();

  return ok({
    npi,
    lookupStatus: status,
    providerName,
    entityType,
    datasetEdition: null,
    null_status: {
      datasetEdition: noAnswer ? 'upstream_unavailable' : 'not_stated_by_source',
      ...(providerName ? {} : { providerName: nppesNull }),
      ...(entityType ? {} : { entityType: nppesNull }),
    },
    checkedAt,
    sourceUrl: FEDERAL_SOURCES.revalidationList.url,
    enrollments: rows.map((row) => {
      const dueDate = cell(row['Revalidation Due Date']);
      const adjustedDueDate = cell(row['Adjusted Due Date']);
      return {
        enrollmentId: cell(row['Enrollment ID']),
        state: cell(row['Enrollment State Code']),
        providerType: cell(row['Provider Type Text']),
        specialty: cell(row['Enrollment Specialty']),
        dueDate,
        dueDateStatus: dateStatus(dueDate),
        adjustedDueDate,
        adjustedDueDateStatus: dateStatus(adjustedDueDate),
        receivingReassignments: cell(row['Receiving Benefits Reassignment']),
        reassignedToCount: cell(row['Individual Total Reassign To']),
      };
    }),
    enrollmentsMayBeIncomplete: full,
    upstreamUnavailable: Boolean(noAnswer),
    howToRead: [
      'A posted date that has passed does not show that a provider is late. Most dates in the CMS list are in the past, and CMS describes that column as the previously assigned due date.',
      'CMS posts new dates in dueDate too, so a dueDate still ahead is the one now posted. CMS describes adjustedDueDate as the next due date, but left it blank on every row of the November and December 2026 editions. A blank there says nothing about this provider.',
      'receivingReassignments counts the organization enrollments that this enrollment reassigns Medicare benefits to or works for. reassignedToCount counts the individual enrollments that reassign benefits to this enrollment or work for it. Neither counts organizations or people, because one organization or person can hold several enrollments.',
      'A blank or TBD date does not show that a provider is exempt, compliant or not due. CMS says TBD means it has not set the date yet.',
      noAnswer ?? 'No row for an NPI does not show that the provider has no Medicare enrollment or nothing to do.',
      'This reads the edition CMS serves at the time of the lookup. The response does not state which edition that is.',
      'The notice from the Medicare contractor governs one enrollment. Check it and the CMS lookup tool before acting.',
    ],
    sources: [FEDERAL_SOURCES.revalidationList, FEDERAL_SOURCES.deactivation, FEDERAL_SOURCES.nppes],
    citation: liveCitation({
      title: 'Medicare revalidation record by NPI',
      page: FEDERAL_SOURCES.revalidationList,
      retrievedAt: checkedAt,
      caveat: noAnswer && 'no usable answer received',
    }),
    disclaimer: DISCLAIMER,
  });
}

const NPPES_FAILURES = {
  upstream_unavailable: 'NPPES did not answer, so this result says nothing about the NPI. Try again or search npiregistry.cms.hhs.gov.',
  rejected_by_source: 'NPPES refused this number as invalid, so this result says nothing about the NPI. Check the number. The same number will be refused again.',
  unexpected_response: 'NPPES answered, but not with a record for this NPI, so nothing from the answer is shown and this result says nothing about the NPI. Search npiregistry.cms.hhs.gov.',
};

async function lookupNppesProvider({ npi: rawNpi }, fetchImpl) {
  const npi = requireNpi(rawNpi);
  const { status: lookupStatus, record, httpStatus } = await fetchNppes(npi, fetchImpl);
  const upstreamError = NPPES_FAILURES[lookupStatus];
  const checkedAt = new Date().toISOString();
  const provenance = {
    sources: [FEDERAL_SOURCES.nppes],
    citation: liveCitation({
      title: 'NPPES provider record by NPI',
      page: FEDERAL_SOURCES.nppes,
      retrievedAt: checkedAt,
      caveat: upstreamError && 'no usable answer received',
    }),
    disclaimer: DISCLAIMER,
  };
  if (!record) {
    return ok({ found: false, lookupStatus, npi, checkedAt, ...(upstreamError ? { upstreamError, upstreamStatus: httpStatus } : {}), ...provenance });
  }

  const addresses = recordsIn(record.addresses);
  const taxonomies = recordsIn(record.taxonomies);
  const state = cell((addresses.find((a) => a.address_purpose === 'LOCATION') ?? addresses[0])?.state);
  const stateList = STATE_MEDICAID_EXCLUSIONS[state]?.source;
  return ok({
    found: true,
    lookupStatus,
    npi,
    entityType: ENTITY_TYPES.get(record.enumeration_type) ?? 'Not stated',
    legalName: upstreamName(record.basic),
    otherNames: recordsIn(record.other_names).map(upstreamName).filter(Boolean),
    specialty: cell((taxonomies.find((t) => t.primary) ?? taxonomies[0])?.desc),
    state,
    status: cell(record.basic?.status),
    checkedAt,
    stateMedicaidNote: stateList ? { label: stateList.title, url: stateList.url } : null,
    ...provenance,
  });
}

/** Where no separate lookup address is recorded and the board link is the registry page, says to use that link. */
const nurseAideRegistry = (j) =>
  j.nurse_aide_registry.lookup_url === null && j.boards.cna_portal_dedicated
    ? { ...j.nurse_aide_registry, null_status: { lookup_url: 'see_registry_link' } }
    : j.nurse_aide_registry;

function getStateLicensingBoard({ state }) {
  if (isAll(text(state))) {
    return ok({
      count: JURISDICTIONS_51.length,
      dedicatedCnaPortalsCount: JURISDICTIONS_51.filter((j) => j.boards.cna_portal_dedicated).length,
      jurisdictions: JURISDICTIONS_51.map((j) => ({
        code: j.state_abbr,
        name: j.state_name,
        nlcStatus: j.compacts.nlc_status,
        imlcStatus: j.compacts.imlc_status,
        nursingBoardUrl: j.boards.nursing_bon_url,
        medicalBoardUrl: j.boards.medical_md_url,
        cnaRegistryUrl: j.boards.cna_registry_url,
        cnaPortalDedicated: j.boards.cna_portal_dedicated,
        nursysParticipating: j.boards.nursys_participating,
      })),
      sources: uniqueSources(JURISDICTIONS_51.map(nursingBoard)),
      citation: licensingCitation('US healthcare licensing boards, 50 states and DC', { authority: 'the state boards listed for each entry' }),
      disclaimer: DISCLAIMER,
    });
  }
  const j = requireState(state, 'state', { allowAll: true });
  const review = renewalReview(j);
  return ok({
    code: j.state_abbr,
    name: j.state_name,
    lastReviewedUtc: j.last_reviewed_utc,
    boards: j.boards,
    cnaRegistryNote: j.boards.cna_portal_dedicated
      ? 'cna_registry_url goes to the state page for nurse aides: the registry, its lookup or the program page that leads to it.'
      : 'cna_registry_url goes to a general state page, not to a registry lookup. Find the nurse aide registry from there.',
    nurseAideRegistry: nurseAideRegistry(j),
    compacts: j.compacts,
    renewalRules: j.renewal_rules,
    renewalReview: review,
    guideUrls: j.rovn_guide_urls,
    sources: boardAndRenewalSources(j, [
      nursingBoard(j),
      medicalBoard(j),
      boardSource(j, 'osteopathic_do_url', 'osteopathic board'),
      boardSource(j, 'pa_board_url', 'PA board'),
      boardSource(j, 'cna_registry_url', 'nurse aide registry'),
    ]),
    citation: licensingCitation(`${j.state_name} healthcare licensing boards and renewal rules`, {
      url: j.rovn_guide_urls.buyer_hub,
      reviewedOn: reviewedOn(j),
      authority: licensingAuthorities(j),
      caveat: review.unverified ? `${review.unverified} of ${review.two_readers + review.one_reader + review.unverified} renewal values unverified` : undefined,
    }),
    disclaimer: DISCLAIMER,
  });
}

/** AANP's three categories. The dataset uses the same names and assigns them from the rule it cites. */
const TIER_DEFINITIONS = {
  full: 'The rule lets nurse practitioners evaluate, diagnose, order and interpret tests, and start and manage treatment, including prescribing, under the board of nursing alone. Some of these states ask for a transition period first.',
  reduced: 'The rule limits at least one part of practice, for example through a career long collaborative agreement with another provider.',
  restricted: 'The rule restricts at least one part of practice and calls for career long supervision, delegation or team management by another provider.',
  basis:
    'These names and categories come from the American Association of Nurse Practitioners (AANP). They are not terms of state law. Rōvn assigned each label from the state rule it cites, so a label here can differ from the AANP label for the same state.',
  aanp_url: 'https://www.aanp.org/advocacy/state/state-practice-environment',
};

const READERS = { two_readers: 'two separate readings', one_reader: 'one reading only' };

/** What a citation must say about the tier, so that it is not quoted as settled law. */
const tierCaveat = (j) =>
  j.np_review_status === 'unverified'
    ? 'tier unverified'
    : [j.np_review_status === 'one_reader' && 'tier rests on one reading', !j.np_source_url && 'no link to the rule text recorded'].filter(Boolean).join(', ');

function tierReviewNote(j) {
  if (j.np_review_status === 'unverified') {
    return 'The practice authority tier is not settled. npTransitionNote says what was and was not found. Confirm it with the board of nursing.';
  }
  const link = j.np_source_url ? '' : ' No link to that text is recorded, so the source given is the board of nursing.';
  return `The rule behind this tier was found in official text, in ${READERS[j.np_review_status]}.${link} Read npTransitionNote for any open point.`;
}

function getNpPracticeAuthority({ state }) {
  const npStatus = (j) => (j.np_transition_to_practice_hours === null && j.np_review_status === 'unverified' ? { npTransitionToPracticeHours: 'unverified' } : {});
  if (isAll(text(state))) {
    const count = (tier) => JURISDICTIONS_51.filter((j) => j.np_practice_authority === tier).length;
    const reviewed = (status) => JURISDICTIONS_51.filter((j) => j.np_review_status === status).length;
    const share = (status) => `${reviewed(status)} of ${JURISDICTIONS_51.length}`;
    return ok({
      count: JURISDICTIONS_51.length,
      summary: { full: count('full'), reduced: count('reduced'), restricted: count('restricted') },
      tierDefinitions: TIER_DEFINITIONS,
      reviewNote: `${share('unverified')} tiers are unverified and ${share('one_reader')} rest on one reading of official text. Ask for one state to see what is still open, and confirm those with the board of nursing.`,
      jurisdictions: JURISDICTIONS_51.map((j) => ({
        code: j.state_abbr,
        name: j.state_name,
        npPracticeAuthority: j.np_practice_authority,
        npTransitionToPracticeHours: j.np_transition_to_practice_hours,
        npCpaStatute: j.np_cpa_statute,
        npReviewStatus: j.np_review_status,
        null_status: npStatus(j),
      })),
      sources: uniqueSources(JURISDICTIONS_51.map(npAuthoritySource)),
      citation: licensingCitation('Nurse practitioner practice authority, 50 states and DC', {
        caveat: `${share('unverified')} tiers unverified and ${share('one_reader')} resting on one reading`,
        authority: 'the state rule or board of nursing listed for each entry',
      }),
      disclaimer: DISCLAIMER,
    });
  }
  const j = requireState(state, 'state', { allowAll: true });
  return ok({
    code: j.state_abbr,
    name: j.state_name,
    nlcStatus: j.compacts.nlc_status,
    imlcMember: j.compacts.imlc_status !== 'not_member',
    imlcStatus: j.compacts.imlc_status,
    npPracticeAuthority: j.np_practice_authority,
    tierDefinitions: TIER_DEFINITIONS,
    npTransitionToPracticeHours: j.np_transition_to_practice_hours,
    npTransitionNote: j.np_transition_note,
    npCpaStatute: j.np_cpa_statute,
    npSourceUrl: j.np_source_url,
    npReviewStatus: j.np_review_status,
    reviewNote: tierReviewNote(j),
    null_status: npStatus(j),
    renewalSnapshot: j.renewal_rules,
    renewalReview: renewalReview(j),
    guideUrls: j.rovn_guide_urls,
    sources: boardAndRenewalSources(j, [npAuthoritySource(j), nursingBoard(j)]),
    citation: licensingCitation(`${j.state_name} nurse practitioner practice authority`, {
      url: j.rovn_guide_urls.physician_and_app,
      reviewedOn: reviewedOn(j),
      authority: npAuthoritySource(j),
      caveat: tierCaveat(j),
    }),
    disclaimer: DISCLAIMER,
  });
}

const isSecondary = (c) => c.status_detail.confidence === 'secondary_or_conflicting';

function getInterstateCompactInfo({ compact }) {
  const raw = text(compact);
  const slugs = COMPACTS_17.map((c) => c.slug).join(', ');
  if (!raw) throw new InputError(`compact is required. Give ALL or one of: ${slugs}.`);
  if (isAll(raw)) {
    return ok({
      count: COMPACTS_17.length,
      compacts: COMPACTS_17.map((c) => ({
        slug: c.slug,
        code: c.code,
        name: c.name,
        roles: c.roles,
        statusSummary: c.status_summary,
        stage: c.status_detail.stage,
        confidence: c.status_detail.confidence,
        officialUrl: c.official_url,
        verifyUrl: c.verify_url,
      })),
      sources: uniqueSources(COMPACTS_17.map((c) => compactSource(c.source_urls[0]))),
      citation: compactsCitation(`Status of ${COMPACTS_17.length} US healthcare licensure compacts`, {
        caveat: `${COMPACTS_17.filter(isSecondary).length} of ${COMPACTS_17.length} from secondary or conflicting sources`,
        authority: 'the commission or official page listed for each entry',
      }),
      disclaimer: DISCLAIMER,
    });
  }
  const c = resolveCompact(raw);
  if (!c) throw new InputError(`compact "${raw.slice(0, 64)}" does not match exactly one compact. Give ALL or one of: ${slugs}.`);
  return ok({
    ...c,
    sources: compactSources(c.slug),
    citation: compactsCitation(`${c.name} status`, {
      url: c.rovn_guide_url,
      caveat: isSecondary(c) && 'counts from secondary or conflicting sources',
      authority: { title: c.official_label, url: c.official_url },
    }),
    disclaimer: DISCLAIMER,
  });
}

/** live: a multistate license works there. enacted: law passed, not in effect. outside: no law. */
const nlcStanding = (j) => (j.compacts.nlc ? 'live' : /^enacted/i.test(j.compacts.nlc_status) ? 'enacted' : 'outside');

const implementation = (slug, j) =>
  COMPACTS_17.find((c) => c.slug === slug).status_detail.in_implementation.find((entry) => entry.jurisdiction === j.state_abbr);
const implementationNote = (slug, j) => implementation(slug, j)?.note ?? '';
/** True when the live or target date recorded for a state has come since the review, so its status needs a fresh check. */
function liveDatePassed(slug, j) {
  const expected = implementation(slug, j)?.expected_live; // A day, or a month such as 2027-05.
  return Boolean(expected) && new Date().toISOString().slice(0, expected.length) >= expected;
}
const DATE_PASSED_CAVEAT = 'an announced live or target date has passed since the review';
const AS_OF_REVIEW = `As of the ${COMPACTS_REVIEWED_ON} review,`;

/** The commission pages for a compact, plus pages about the implementation in the states asked about. */
const compactAnswerSources = (slug, states) => [
  ...compactSources(slug).filter((entry) => entry.type !== 'state'),
  ...states.map((j) => implementation(slug, j)).filter(Boolean).map((entry) => compactSource(entry.source_url)),
];

function nlcSituation(home, work) {
  const homeStanding = nlcStanding(home);
  if (home === work) return 'same_state';
  if (homeStanding === 'enacted') return liveDatePassed('nlc', home) ? 'home_state_live_date_passed' : 'home_state_enacted_not_implemented';
  if (homeStanding === 'outside') return 'home_state_outside_compact';
  if (!work) return 'home_state_live';
  if (liveDatePassed('nlc', work)) return 'work_state_live_date_passed';
  return { live: 'both_states_live', enacted: 'work_state_enacted_not_implemented', outside: 'work_state_outside_compact' }[nlcStanding(work)];
}

function nlcExplanation(situation, home, work, liveCount) {
  const h = placeName(home);
  const w = work && placeName(work);
  const residence = 'A multistate license comes from the primary state of residence';
  const enacted = (j) => `${AS_OF_REVIEW} ${placeName(j)} had enacted the NLC but had not implemented it.`;
  const recheck = (j) =>
    liveDatePassed('nlc', j)
      ? `The date given has now come, so ask the ${j.state_name} board of nursing whether the NLC is in effect there before choosing a route.`
      : 'Check whether it has gone live since.';
  const standing = {
    live: `${AS_OF_REVIEW} ${h} has implemented the NLC, so it can also issue a multistate license to a resident who qualifies.`,
    enacted: `${enacted(home)} ${implementationNote('nlc', home)} ${recheck(home)}`,
    outside: `${AS_OF_REVIEW} ${h} is outside the NLC.`,
  }[nlcStanding(home)];
  const fromEnactedHome = `${standing} ${residence}, so until the NLC is in effect there a nurse who lives in ${h} cannot get one on that basis and needs a license issued by ${w ?? 'each state of work'}.`;
  const toEnactedWork = work && `${enacted(work)} ${implementationNote('nlc', work)} ${recheck(work)} Until the NLC is in effect there, a multistate license from ${h} does not reach ${w}, and the nurse needs a license issued by ${w}.`;
  return {
    home_state_live: `${AS_OF_REVIEW} ${h} has implemented the NLC. The compact lets a nurse who lives in ${h} and holds an active multistate license issued by ${h} practice in the other ${liveCount - 1} states where the NLC is live. A single state license from ${h} does not reach another state.`,
    both_states_live: `${AS_OF_REVIEW} the NLC is live in both states. The compact lets a nurse who lives in ${h} and holds an active multistate license issued by ${h} practice in ${w} on that license, under the nursing practice laws of ${w}. A single state license from ${h} does not reach ${w}.`,
    same_state: `The home state and the work state are both ${h}, so the compact is not needed: what counts is a license issued by ${h}. ${standing}`,
    work_state_enacted_not_implemented: toEnactedWork,
    work_state_live_date_passed: toEnactedWork,
    work_state_outside_compact: `${AS_OF_REVIEW} ${w} is outside the NLC, so a multistate license from ${h} does not reach ${w}. The nurse needs a license issued by ${w}.`,
    home_state_enacted_not_implemented: fromEnactedHome,
    home_state_live_date_passed: fromEnactedHome,
    home_state_outside_compact: `${standing} ${residence}, so a nurse who lives in ${h} cannot get one on that basis and needs a license issued by ${w ?? 'each state of work'}.${work && nlcStanding(work) === 'live' ? ` That ${w} is in the NLC does not change this.` : ''}`,
  }[situation];
}

function changeOfResidenceText(home, work) {
  const h = placeName(home);
  const homeLive = nlcStanding(home) === 'live';
  if (!work) {
    return homeLive
      ? `If the nurse moves from ${h} to another state where the NLC is live, the 60 day rule applies. If the nurse moves to any other state, the conversion rule applies.`
      : `The 60 day rule covers nurses who already hold a multistate license. A nurse who moves from ${h} to a state where the NLC is live should ask that board how to apply as a resident.`;
  }
  const w = placeName(work);
  if (home === work) return 'The two states are the same, so no change of residence is involved.';
  const workLive = nlcStanding(work) === 'live';
  if (homeLive && workLive) return `If ${w} becomes the primary state of residence, the nurse applies there for a multistate license within 60 days. Working in ${w} while still living in ${h} does not start the clock.`;
  if (homeLive) return `If the nurse moves to ${w}, the conversion rule applies, because the NLC was not live there at the review. The nurse then needs a license issued by ${w}.`;
  if (workLive) return `The 60 day rule covers nurses who already hold a multistate license. A nurse who moves from ${h} to ${w} should ask the ${work.state_name} board how to apply for a multistate license as a resident.`;
  return `The NLC was live in neither ${h} nor ${w} at the review, so the 60 day rule does not apply to a move between them.`;
}

function checkNlcCompactStatus({ home_state: homeState, work_state: workState }) {
  const home = requireState(homeState, 'home_state');
  const work = text(workState) ? requireState(workState, 'work_state') : null;
  const states = work ? [home, work] : [home];
  const place = work ?? home;
  const live = JURISDICTIONS_51.filter((j) => nlcStanding(j) === 'live').length;
  const enacted = JURISDICTIONS_51.filter((j) => nlcStanding(j) !== 'outside').length;
  const situation = nlcSituation(home, work);
  const eligible = nlcStanding(home) === 'live' && (!work || nlcStanding(work) === 'live');
  const view = (j) => ({ code: j.state_abbr, name: j.state_name, nlcMember: j.compacts.nlc, nlcStatus: j.compacts.nlc_status });

  return ok({
    homeState: view(home),
    workState: work ? view(work) : null,
    ...(work ? {} : { null_status: { workState: 'not_provided' } }),
    multistateNlcEligible: eligible,
    compactSituation: situation,
    whatTheCompactAllows: nlcExplanation(situation, home, work, live),
    implementedStatesCount: live,
    enactedStatesCount: enacted,
    verificationSteps: [
      eligible && situation !== 'same_state'
        ? `Confirm in Nursys QuickConfirm (${NURSYS_URL}) that the license is active and reads Multistate, not Single State.`
        : `Confirm with the ${place.state_name} board of nursing that the nurse holds an active license issued by ${placeName(place)} before any shift there.`,
      `Confirm that ${placeName(home)} is the legal primary state of residence of the nurse, and that no move is under way.`,
      'Confirm current NLC status with the state board. Implementation dates move, and a target date is not a start date.',
      'Check APRN and nurse aide credentials separately. The NLC covers RN and LPN or LVN licenses only.',
    ],
    changeOfResidence: {
      rule: 'A nurse with a multistate license who changes primary state of residence to another state where the NLC is live must apply for a multistate license there within 60 days. The deadline is for applying, not for the new license being issued.',
      clock: 'The 60 days start when the nurse arrives in the new state intending it to be the new primary state of residence. A temporary travel assignment does not start the clock unless the nurse changes legal residence.',
      while_pending: 'The rules let the nurse keep using the existing multistate license while the new application is processed.',
      missed_deadline: 'A nurse who does not apply within 60 days is in violation of the rule and may face action by the board of nursing.',
      move_to_state_outside_compact: 'When a nurse moves to a state where the NLC is not live, the former state converts the multistate license to a single state license within 15 calendar days after it verifies the move.',
      citation: 'NLC Commission Final Rules, Sections 402(2), 403(1) and 403(3), in the text effective January 2, 2024.',
      for_these_states: changeOfResidenceText(home, work),
    },
    sources: uniqueSources([...compactAnswerSources('nlc', states), ...states.map(nursingBoard)]),
    citation: compactsCitation(
      `Nurse Licensure Compact status, ${work && work !== home ? `${home.state_name} and ${work.state_name}` : home.state_name}`,
      {
        url: 'https://rovn.to/compacts/nlc',
        caveat: states.some((j) => liveDatePassed('nlc', j)) && DATE_PASSED_CAVEAT,
        authority: { title: 'Nurse Licensure Compact', url: 'https://www.nursecompact.com/' },
      },
    ),
    disclaimer: DISCLAIMER,
  });
}

function checkImlcCompactStatus({ home_state: homeState, target_state: targetState }) {
  const home = requireState(homeState, 'home_state');
  const target = text(targetState) ? requireState(targetState, 'target_state') : null;
  const states = target ? [home, target] : [home];
  const h = placeName(home);
  const t = target && placeName(target);
  const withStatus = (status) => JURISDICTIONS_51.filter((j) => j.compacts.imlc_status === status);
  const view = (j) => ({
    code: j.state_abbr,
    name: j.state_name,
    imlc_status: j.compacts.imlc_status,
    can_be_state_of_principal_license: j.compacts.imlc_status === 'member_spl_and_issuing',
    issues_compact_licenses: j.compacts.imlc,
    note: j.compacts.imlc_note,
  });
  const noteOf = (j) => (j.compacts.imlc_note ? ` ${j.compacts.imlc_note}` : '');
  const otherSpl = `The route is open only if another full member state qualifies as the State of Principal License, for example because at least 25 percent of practice occurs there or the employer is located there.`;

  const implementing = (j) => `${j === home ? AS_OF_REVIEW : 'At the review,'} ${placeName(j)} had joined the compact but was still implementing it.${noteOf(j)}`;
  // A state whose announced live date has come since the review is neither clearly live nor clearly not.
  const standing = (j) => (liveDatePassed('imlc', j) ? 'live_date_passed' : j.compacts.imlc_status);

  const homePart = {
    member_spl_and_issuing: ['home_state_can_be_spl', `${AS_OF_REVIEW} ${h} can serve as the State of Principal License if the physician holds a full, unrestricted license from ${h} and meets one of the tests listed.`],
    member_issuing_not_spl: ['home_state_cannot_be_spl', `${AS_OF_REVIEW} ${h} issues compact licenses to physicians from other states but cannot serve as the State of Principal License. ${otherSpl}`],
    enacted_implementation_in_process: ['home_state_not_live', `${implementing(home)} It could not serve as the State of Principal License then. Check whether it has gone live since. ${otherSpl}`],
    live_date_passed: ['home_state_live_date_passed', `${implementing(home)} The date given has now come, so confirm with the commission whether it can serve as the State of Principal License. Until then, ${uncapitalize(otherSpl)}`],
    not_member: ['home_state_not_member', `${AS_OF_REVIEW} ${h} is not a member, so it cannot serve as the State of Principal License. ${otherSpl}`],
  }[standing(home)];
  const standardRoute = target && `a standard application to the ${target.state_name} medical board`;
  const targetPart = target && {
    member_spl_and_issuing: ['expedited_route_open', `${t} issues licenses through the compact, so a physician with a Letter of Qualification can request a separate license from ${t} by the expedited route.`],
    member_issuing_not_spl: ['expedited_route_open', `${t} issues licenses through the compact, so a physician with a Letter of Qualification can request a separate license from ${t} by the expedited route. ${t} cannot itself be the State of Principal License.`],
    enacted_implementation_in_process: ['target_state_not_live', `${implementing(target)} It did not issue licenses through the compact then. Check whether it has gone live since. Until it has, the route to a license from ${t} is ${standardRoute}.`],
    live_date_passed: ['target_state_live_date_passed', `${implementing(target)} The date given has now come, so confirm with the commission whether it issues licenses through the compact before choosing a route. Until that is confirmed, the route to a license from ${t} is ${standardRoute}.`],
    not_member: ['target_state_not_member', `${t} is not a member. The route to a license from ${t} is ${standardRoute}.`],
  }[standing(target)];
  const same = home === target;
  const homeOpen = homePart[0] === 'home_state_can_be_spl';
  const pathway = same ? 'same_state' : homeOpen && targetPart ? targetPart[0] : homePart[0];
  const allows = same
    ? `The two states are the same. The compact adds licenses in other states; a license from ${h} comes from the ${home.state_name} medical board. ${homePart[1]}`
    : [homePart[1], targetPart && capitalize(targetPart[1])].filter(Boolean).join(' ');

  return ok({
    home_state: view(home),
    target_state: target ? view(target) : null,
    ...(target ? {} : { null_status: { target_state: 'not_provided' } }),
    pathway,
    what_the_compact_allows: allows,
    what_to_confirm: [
      'Confirm the current status of each state with the commission (https://imlcc.com/). Go live dates move.',
      `Confirm that the physician holds a full, unrestricted license in the State of Principal License, and which test makes it the principal state.`,
      'Confirm eligibility with the commission or the medical board. The compact has eligibility rules this tool does not cover.',
      `Before any patient care in ${t ?? 'another state'}, confirm the license number and status with the medical board there.`,
      'Handle controlled substance registration, DEA registration, payer enrollment and privileging separately.',
    ],
    how_the_compact_works: [
      'There is no multistate medical license. Each state the physician selects issues its own separate, full and unrestricted license, and the commission issues none.',
      'The State of Principal License issues a Letter of Qualification. It can be used for 365 days to request licenses in member states.',
      'Each license runs on the term, renewal and continuing education rules of the state that issued it.',
      'A license in one state gives no right to practice in another.',
      'The commission tells physicians to keep State of Principal License status at all times to stay active in the compact. It can be moved to another state.',
    ],
    state_of_principal_license_tests: [
      'Required: a full, unrestricted medical license in that state.',
      'And one of these: it is the primary residence, at least 25 percent of practice occurs there, or the employer is located there.',
      'If none of the three applies: the state of residence for federal income tax.',
    ],
    issue_only_states: withStatus('member_issuing_not_spl').map((j) => j.state_abbr),
    states_still_implementing: withStatus('enacted_implementation_in_process').map((j) => ({ code: j.state_abbr, name: j.state_name, note: j.compacts.imlc_note })),
    states_not_members: withStatus('not_member').map((j) => j.state_abbr),
    jurisdictions_issuing: JURISDICTIONS_51.filter((j) => j.compacts.imlc).length,
    sources: uniqueSources([...compactAnswerSources('imlc', states), ...states.map(medicalBoard)]),
    citation: compactsCitation(
      `Interstate Medical Licensure Compact status, ${target && !same ? `${home.state_name} and ${target.state_name}` : home.state_name}`,
      {
        url: 'https://rovn.to/compacts/imlc',
        caveat: states.some((j) => liveDatePassed('imlc', j)) && DATE_PASSED_CAVEAT,
        authority: { title: 'Interstate Medical Licensure Compact Commission', url: 'https://imlcc.com/' },
      },
    ),
    disclaimer: DISCLAIMER,
  });
}

function getPrestartRequirements({ state, kind }) {
  const filter = text(kind).toLowerCase() || null;
  if (filter && !PRESTART_KINDS.includes(filter)) throw new InputError(`kind must be one of: ${PRESTART_KINDS.join(', ')}.`);
  const matching = (j) => j.prestart_checks.filter((check) => !filter || check.kind === filter);
  const checkSource = (check) => source(check.title, check.official_url, 'state', check.confidence === 'official_text_seen' ? 'indexed_official' : 'unconfirmed');
  const noFilter = filter ? {} : { null_status: { kind_filter: 'not_provided' } };
  const incomplete =
    'This list is not complete. A kind with no entry has not been shown to have no requirement: ask the state agency. criminal_background covers fingerprint checks and name based record checks, and some checks are due within days after hire rather than before: read each summary.';
  // The weakest entries set how sure a citation may sound.
  const caveatFor = (list) => {
    if (list.length === 0) return 'no entry recorded, list not complete';
    const secondary = list.filter((check) => check.confidence === 'secondary_source_only').length;
    return `list not complete${secondary ? `, ${secondary} of ${list.length} ${list.length === 1 ? 'entry' : 'entries'} from a secondary source` : ''}`;
  };

  if (isAll(text(state))) {
    const all = JURISDICTIONS_51.flatMap(matching);
    return ok({
      kind_filter: filter,
      ...noFilter,
      coverage_status: all.length ? 'records_found' : 'no_records',
      count: all.length,
      jurisdictions: JURISDICTIONS_51.map((j) => ({
        code: j.state_abbr,
        name: j.state_name,
        // Every summary at once is more text than some clients accept, so they come with a kind.
        checks: matching(j).map(({ kind: k, title, summary, confidence }) => ({ kind: k, title, confidence, ...(filter ? { summary } : {}) })),
      })),
      coverage_note: `${incomplete} Ask for ALL with a kind to get summaries, or for one state to get the statute, the agency and who is covered.`,
      sources: uniqueSources(all.filter((check) => check.official_url).map(checkSource)),
      citation: licensingCitation('State checks for a new healthcare hire, 50 states and DC', { caveat: caveatFor(all), authority: 'the state agency listed for each entry' }),
      disclaimer: DISCLAIMER,
    });
  }

  const j = requireState(state, 'state', { allowAll: true });
  const checks = matching(j);
  const secondary = checks.filter((check) => check.confidence === 'secondary_source_only').length;
  const official = (list) => uniqueSources(list.filter((check) => check.official_url).map(checkSource));
  const linkedChecks = checks.filter((check) => check.official_url);
  const lead = linkedChecks.find((check) => check.confidence === 'official_text_seen') ?? linkedChecks[0];
  return ok({
    code: j.state_abbr,
    name: j.state_name,
    kind_filter: filter,
    ...noFilter,
    coverage_status: checks.length ? 'records_found' : 'no_records',
    count: checks.length,
    checks,
    kinds_without_records: PRESTART_KINDS.filter((k) => (!filter || k === filter) && !checks.some((check) => check.kind === k)),
    coverage_note: `${incomplete}${secondary ? ` ${secondary} of ${checks.length} entries here rest on a secondary source only.` : ''}`,
    // With no entry of the kind asked for, the agencies behind the other entries are the ones to ask.
    sources: [official(checks), official(j.prestart_checks), [nursingBoard(j)]].find((list) => list.length > 0),
    citation: licensingCitation(`${j.state_name} checks for a new healthcare hire`, {
      url: j.rovn_guide_urls.buyer_hub,
      reviewedOn: reviewedOn(j),
      authority: lead && { title: lead.agency, url: lead.official_url },
      caveat: caveatFor(checks),
    }),
    disclaimer: DISCLAIMER,
  });
}

function sumRevalidation(rows) {
  const total = (key) => rows.reduce((sum, row) => sum + row[key], 0);
  const listed = total('rows_in_cms_list');
  const posted = total('rows_with_posted_due_date');
  return {
    rows_in_cms_list: listed,
    rows_with_posted_due_date: posted,
    rows_blank_or_tbd: total('rows_blank_or_tbd'),
    posted_share_of_rows_pct: roundTo((posted / listed) * 100, 1),
  };
}

function getMedicareRevalidationExposure({ state }) {
  const all = isAll(text(state));
  const j = all ? null : requireState(state, 'state', { allowAll: true });
  const covered = REVALIDATION_TOTALS.map((row) => row.state).sort();
  const notCovered = JURISDICTIONS_51.map((x) => x.state_abbr).filter((abbr) => !covered.includes(abbr)).sort();
  const counts = ({ rows_in_cms_list, rows_with_posted_due_date, rows_blank_or_tbd, posted_share_of_rows_pct }) => ({
    rows_in_cms_list,
    rows_with_posted_due_date,
    rows_blank_or_tbd,
    posted_share_of_rows_pct,
  });
  const row = REVALIDATION_TOTALS.find((r) => r.state === j?.state_abbr);
  const none = { rows_in_cms_list: null, rows_with_posted_due_date: null, rows_blank_or_tbd: null, posted_share_of_rows_pct: null };
  const scope = `The file covers ${covered.length} states: ${nameList(covered.map(stateName))}.`;
  const single = j && {
    code: j.state_abbr,
    name: j.state_name,
    coverage_status: row ? 'covered' : 'not_covered',
    coverage_note: row ? scope : `There are no figures for ${placeName(j)} in this file. That says nothing about enrollments or due dates there. ${scope}`,
    ...(row ? counts(row) : { ...none, null_status: Object.fromEntries(Object.keys(none).map((key) => [key, 'not_covered'])) }),
  };
  return ok({
    ...(single ?? {
      coverage_status: 'all_covered_states',
      coverage_note: `${scope} It has no figures for the other ${notCovered.length} jurisdictions (states and DC), so its totals are not national totals.`,
      states: REVALIDATION_TOTALS.map((r) => ({ code: r.state, name: stateName(r.state), ...counts(r) })),
    }),
    cms_dataset_edition: REVALIDATION_EDITION,
    covered_states_total: sumRevalidation(REVALIDATION_TOTALS),
    states_covered: covered,
    states_not_covered: notCovered,
    how_to_read: [
      'A posted date does not mean a provider is late. CMS posts dates months ahead, and most dates in the list have already passed.',
      'A blank or TBD date does not show that a provider is exempt, compliant or not due. CMS says TBD means it has not set the date yet. rows_blank_or_tbd counts blank and TBD together. In this edition every row without a date is blank and none says TBD.',
      'Counts are rows of the CMS list, not enrollments or providers. CMS lists an enrollment once for every NPI attached to it, so rows_in_cms_list is higher than the number of enrollments.',
      'Do not rank states by posted_share_of_rows_pct. One Texas enrollment alone fills more than 9,000 rows. With each enrollment in the same CMS edition counted once, Texas is at 9.6% and the 15 states together are at 8.0%. Do not compare those two figures with the shares by row in this result.',
      'The counts use the Revalidation Due Date column only. The Adjusted Due Date column is empty on every row of this edition, so leaving it out changes nothing.',
      `CMS edition ${REVALIDATION_EDITION} is a snapshot. CMS publishes newer editions, so check one provider in the CMS lookup tool.`,
      'CMS may deactivate Medicare billing privileges when a provider does not revalidate (42 CFR 424.540).',
    ],
    sources: [FEDERAL_SOURCES.revalidationList, FEDERAL_SOURCES.deactivation],
    citation: compiledCitation({
      title: 'Medicare revalidation due dates by state',
      datasetUrl: DATASETS.revalidation,
      url: REVALIDATION_PAGE,
      edition: REVALIDATION_EDITION,
      authority: FEDERAL_SOURCES.revalidationList,
      caveat: j && !row ? `no figures for ${placeName(j)}` : `${covered.length} states only, counts are rows of the CMS list and not enrollments`,
    }),
    disclaimer: DISCLAIMER,
  });
}

function getOigExclusionChecklist({ state }) {
  const { hit, missing } = optionalState(state);
  const entry = hit && STATE_MEDICAID_EXCLUSIONS[hit.state_abbr];
  return ok({
    federalSources: FEDERAL_EXCLUSION_SOURCES,
    matchingDiscipline: MATCHING_DISCIPLINE,
    state: hit ? { code: hit.state_abbr, name: hit.state_name } : null,
    ...(hit ? {} : { null_status: { state: missing } }),
    stateMedicaidNote: entry?.note ?? GENERAL_STATE_MEDICAID_NOTE,
    stateMedicaidNoteStatus: entry?.status ?? 'general_guidance',
    sources: [FEDERAL_SOURCES.leie, FEDERAL_SOURCES.leieTips, FEDERAL_SOURCES.leieBulletin, FEDERAL_SOURCES.sam, ...(entry?.source ? [entry.source] : [])],
    citation: compiledCitation({
      title: 'Healthcare exclusion screening checklist',
      datasetUrl: SERVER_REPO,
      url: hit?.rovn_guide_urls.buyer_hub,
      reviewedOn: CHECKLISTS_REVIEWED_ON,
      authority: FEDERAL_SOURCES.leie,
    }),
    disclaimer: DISCLAIMER,
  });
}

function getSnfOnboardingChecklist({ role: rawRole, state }) {
  const role = text(rawRole).toLowerCase();
  if (!SNF_ROLES.includes(role)) throw new InputError(`role must be one of: ${SNF_ROLES.join(', ')}.`);
  const { hit, missing } = optionalState(state);
  return ok({
    role,
    regulatoryReferences: SNF_REFERENCES,
    tracks: {
      track1_identity_and_licensure: [SNF_ROLE_CHECKS[role], 'Check that BLS, ACLS or another life support certification the role requires has not expired.'],
      ...SNF_SHARED_TRACKS,
    },
    basis: SNF_BASIS,
    statePointers: hit
      ? {
          code: hit.state_abbr,
          name: hit.state_name,
          nursingBoardUrl: hit.boards.nursing_bon_url,
          cnaRegistryUrl: hit.boards.cna_registry_url,
          cnaPortalDedicated: hit.boards.cna_portal_dedicated,
          nurseAideRegistry: nurseAideRegistry(hit),
        }
      : null,
    ...(hit ? {} : { null_status: { statePointers: missing } }),
    sources: uniqueSources([
      FEDERAL_SOURCES.part483,
      FEDERAL_SOURCES.leie,
      FEDERAL_SOURCES.sam,
      ...(hit ? [nursingBoard(hit), boardSource(hit, 'cna_registry_url', 'nurse aide registry')] : []),
    ]),
    citation: compiledCitation({
      title: 'Skilled nursing facility onboarding checklist',
      datasetUrl: SERVER_REPO,
      url: hit?.rovn_guide_urls.buyer_hub,
      reviewedOn: CHECKLISTS_REVIEWED_ON,
      authority: FEDERAL_SOURCES.part483,
    }),
    disclaimer: DISCLAIMER,
  });
}

// Use the decimal value exposed by JSON.parse. Keep the weekly divisor and
// fractional rates exact until each component is expressed in cents.
function decimal(value) {
  const [mantissa, exponent = '0'] = String(value).split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const places = fraction.length - Number(exponent);
  return {
    units: BigInt(whole + fraction) * 10n ** BigInt(Math.max(0, -places)),
    scale: 10n ** BigInt(Math.max(0, places)),
  };
}

function hundredths(factors, divisor = 1n) {
  let numerator = 100n;
  let denominator = divisor;
  for (const { units, scale } of factors) {
    numerator *= units;
    denominator *= scale;
  }
  return (numerator + denominator / 2n) / denominator;
}

function dollars(amount) {
  if (amount === null) return null;
  const value = Number(amount) / 100;
  if (amount > BigInt(Number.MAX_SAFE_INTEGER) || hundredths([decimal(value)]) !== amount) {
    throw new InputError('The supplied figures produce an amount too large to report in cents.');
  }
  return value;
}

function estimateDelayedStartCost(args) {
  const defaults = { open_hires: 1, hours_per_week: 36 };
  const days = numberBetween(args, 'delayed_days', { min: 1, max: 365, required: true });
  const hires = numberBetween(args, 'open_hires', { min: 1, max: 500, fallback: defaults.open_hires });
  const hoursPerWeek = numberBetween(args, 'hours_per_week', { min: 1, max: 80, fallback: defaults.hours_per_week });
  const defaulted = Object.keys(defaults).filter((key) => (args[key] ?? null) === null);
  const agencyRate = numberBetween(args, 'agency_hourly_rate_usd');
  const employedRate = numberBetween(args, 'employed_loaded_hourly_rate_usd');
  const dailyRevenue = numberBetween(args, 'daily_unbilled_revenue_usd');

  const duration = [decimal(days), decimal(hoursPerWeek)];
  const headcount = decimal(hires);
  let spread = null;
  if (agencyRate !== null && employedRate !== null) {
    const a = decimal(agencyRate);
    const b = decimal(employedRate);
    const difference = a.units * b.scale - b.units * a.scale;
    spread = { units: difference > 0n ? difference : 0n, scale: a.scale * b.scale };
  }
  const premium = spread === null ? null : hundredths([spread, ...duration, headcount], 7n);
  const billing = dailyRevenue === null ? null : hundredths([decimal(dailyRevenue), decimal(days), headcount]);
  const total = premium === null && billing === null ? null : (premium ?? 0n) + (billing ?? 0n);
  const notProvided = (entries) => Object.fromEntries(Object.entries(entries).filter(([, value]) => value === null).map(([key]) => [key, 'not_provided']));
  const inputs = {
    delayed_days: days,
    open_hires: hires,
    hours_per_week: hoursPerWeek,
    agency_hourly_rate_usd: agencyRate,
    employed_loaded_hourly_rate_usd: employedRate,
    daily_unbilled_revenue_usd: dailyRevenue,
  };
  const derived = {
    delayed_hours_per_hire: Number(hundredths(duration, 7n)) / 100,
    agency_spread_per_hour_usd: spread === null ? null : dollars(hundredths([spread])),
    agency_premium_usd: dollars(premium),
    delayed_billing_exposure_usd: dollars(billing),
    total_estimated_impact_usd: dollars(total),
  };
  const notes = ['The estimate uses only the rates you supplied.'];
  if (defaulted.length) {
    notes.push(`The calculation used the default for ${nameList(defaulted.map((key) => `${key} (${defaults[key]})`))}.`);
  }
  if (premium !== null) notes.push('An agency rate below the employed rate counts as zero premium.');
  if (total === null) {
    notes.push('To get a total, supply both hourly rates or the daily unbilled revenue per hire.');
  } else {
    if (premium === null) notes.push('The total includes only delayed billing. Supply both hourly rates to include the agency premium.');
    else if (billing === null) notes.push('The total includes only the agency premium. Supply daily unbilled revenue per hire to include delayed billing.');
    else notes.push('The total adds agency premium and delayed billing. If agency cover lets you keep billing, use the premium alone.');
    notes.push('Each cost is rounded to cents before addition, with half cents rounded up.');
  }
  return ok({
    inputs: { ...inputs, null_status: notProvided(inputs) },
    derived: { ...derived, null_status: notProvided(derived) },
    defaulted_inputs: defaulted,
    note: notes.join(' '),
    sources: [],
    citation: calculationCitation({ title: 'Delayed start cost estimate', calculatedAt: new Date().toISOString() }),
  });
}

const CMS_NON_ENDORSEMENT_NOTICE =
  'Rōvn is not affiliated with, endorsed by, or sponsored by CMS, HHS, or Medicare (42 U.S.C. 1320b-10).';
const NPDB_PARTITIONING_NOTICE =
  'Per-site NPDB querying and reporting remain strictly partitioned by facility (42 U.S.C. 11131(c)).';
const EMPLOYEE_HEALTH_ISOLATION_NOTICE =
  '45 CFR 160.103 employee-health records are excluded from this public operations tool.';

const CMS_RELATED_CAPABILITIES = new Set([
  'medicare_revalidation',
  'medicare_revalidation_exposure',
  'nppes_provider',
  'snf_onboarding_checklist',
  'hospital_reality_record',
]);

function buildFunnelLinks(capability, result, extraLinks) {
  let realityPageUrl = `${ROVN_HOME}/coverage`;
  const qs = new URLSearchParams({
    topic: 'openings',
    utm_source: 'healthcare_ops_mcp',
    utm_medium: 'mcp_tool',
  });
  let campaign = 'healthcare_ops';

  if (capability === 'hospital_reality_record') {
    const firstHospital = Array.isArray(result?.hospitals) && result.hospitals.length > 0 ? result.hospitals[0] : null;
    const rawPage = typeof result?.page === 'string' ? result.page : typeof firstHospital?.page === 'string' ? firstHospital.page : '';
    const page = rawPage.startsWith(`${ROVN_HOME}/hospitals/`) ? rawPage : null;
    const rawCcn =
      typeof result?.cms_number === 'string'
        ? result.cms_number.trim().toUpperCase()
        : typeof firstHospital?.cms_number === 'string'
          ? firstHospital.cms_number.trim().toUpperCase()
          : '';
    const validCcn = /^[0-9A-Z]{6}$/.test(rawCcn) ? rawCcn : '';
    if (page) {
      realityPageUrl = page;
      const slug = page.slice(`${ROVN_HOME}/hospitals/`.length).replace(/\/+$/, '');
      if (validCcn) qs.set('ccn', validCcn);
      if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) qs.set('slug', slug);
    } else {
      realityPageUrl = `${ROVN_HOME}/hospitals`;
      if (validCcn) qs.set('ccn', validCcn);
    }
    campaign = validCcn ? `ccn-${validCcn.toLowerCase()}` : 'hosp_record';
  } else if (capability === 'medicare_revalidation' || capability === 'medicare_revalidation_exposure') {
    realityPageUrl = `${ROVN_HOME}/research/medicare-revalidation`;
    campaign = 'medicare_reval';
  } else {
    const rawState =
      typeof result?.code === 'string'
        ? result.code
        : typeof result?.homeState?.code === 'string'
          ? result.homeState.code
          : typeof result?.home_state?.code === 'string'
            ? result.home_state.code
            : typeof result?.state?.code === 'string'
              ? result.state.code
              : typeof result?.statePointers?.code === 'string'
                ? result.statePointers.code
                : typeof result?.state === 'string'
                  ? result.state
                  : '';
    const st = rawState.trim().toLowerCase();
    if (/^[a-z]{2}$/.test(st)) {
      realityPageUrl = `${ROVN_HOME}/coverage/${st}`;
      qs.set('state', st.toUpperCase());
      campaign = `state_${st}`;
    }
  }
  qs.set('utm_campaign', campaign);

  return {
    llms_txt: `${ROVN_HOME}/llms.txt`,
    openapi: `${ROVN_HOME}/api/v1/openapi.json`,
    hosted_mcp_compact: `${ROVN_HOSTED_MCP}?mode=compact`,
    reality_page_url: realityPageUrl,
    instant_booking_url: `${ROVN_HOME}/contact?${qs.toString()}`,
    ...(extraLinks ?? {}),
  };
}

function buildStatutoryNotices(capability) {
  return {
    ...(CMS_RELATED_CAPABILITIES.has(capability) ? { cms_non_endorsement: CMS_NON_ENDORSEMENT_NOTICE } : {}),
    npdb_partitioning: NPDB_PARTITIONING_NOTICE,
    employee_health_isolation: EMPLOYEE_HEALTH_ISOLATION_NOTICE,
  };
}

function buildRunEnvelope({ status, capability, provenanceClass, result, checked, warnings, ms, links, sources, citation, nullStatus, error }) {
  const isOk = status === 'ok' || status === 'partial';
  const payloadForHash = { capability, status, provenance_class: provenanceClass, result, checked };
  const envelope = {
    ok: isOk,
    status,
    capability,
    provenance_class: provenanceClass,
    result,
    ...(nullStatus ? { null_status: nullStatus } : {}),
    checked,
    warnings,
    source_sha256: sha256Canonical(payloadForHash),
    ms,
    links: buildFunnelLinks(capability, result, links),
    statutory_notices: buildStatutoryNotices(capability),
    sources,
    citation,
    ...(error ? { error } : {}),
  };
  const explained = explainNulls(envelope);
  const structuredContent = { ...explained, status_legend: legendFor(explained) };
  return {
    ...(isOk ? {} : { isError: true }),
    content: [{ type: 'text', text: JSON.stringify(structuredContent) }],
    structuredContent,
  };
}

function catalogCitation(title) {
  return compiledCitation({
    title,
    datasetUrl: SERVER_REPO,
    reviewedOn: COMPACTS_REVIEWED_ON,
    authority: 'each official board, compact commission or federal agency named by the selected capability',
  });
}

function discoverHealthcareCapabilities(args) {
  const rawQuery = args.query;
  if (rawQuery !== undefined && rawQuery !== null && typeof rawQuery !== 'string') {
    throw new InputError('query must be a string.');
  }
  const limit = numberBetween(args, 'limit', { min: 1, max: 20, fallback: 6 });
  if (!Number.isInteger(limit)) throw new InputError('limit must be an integer from 1 to 20.');
  const query = typeof rawQuery === 'string' ? rawQuery.trim().slice(0, 240) : '';
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);

  let ranked;
  if (!query || query.toUpperCase() === 'ALL' || tokens.length === 0) {
    ranked = CAPABILITY_CATALOG.map((cap) => ({ cap, score: 1 }));
  } else {
    ranked = CAPABILITY_CATALOG.map((cap) => {
      const hay = `${cap.id} ${cap.summary} ${cap.keywords.join(' ')}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (cap.id.toLowerCase() === tok) score += 8;
        else if (cap.keywords.includes(tok)) score += 4;
        else if (hay.includes(tok)) score += 2;
      }
      return { cap, score };
    })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.cap.id.localeCompare(b.cap.id));
  }

  const matched = (ranked.length ? ranked : CAPABILITY_CATALOG.map((cap) => ({ cap, score: 0 }))).slice(0, limit);
  return ok({
    query: query || 'ALL',
    totalCapabilities: CAPABILITY_CATALOG.length,
    matchedCount: ranked.length,
    fallbackApplied: ranked.length === 0,
    capabilities: matched.map(({ cap }) => ({
      id: cap.id,
      provenance_class: cap.provenanceClass,
      summary: cap.summary,
      params_schema: cap.paramsSchema,
      markdown_pattern: cap.markdownPattern,
      openapi_pattern: cap.openapiPattern,
      call_example: { tool: 'query_healthcare_ops', arguments: { capability: cap.id, params: { ...cap.exampleParams } } },
    })),
    discovery: {
      llms_txt: `${ROVN_HOME}/llms.txt`,
      openapi: `${ROVN_HOME}/api/v1/openapi.json`,
      hosted_mcp: ROVN_HOSTED_MCP,
      hosted_mcp_compact: `${ROVN_HOSTED_MCP}?mode=compact`,
    },
    sources: [],
    citation: catalogCitation('Healthcare operations capability catalog'),
  });
}

async function queryHealthcareOps(args, fetchImpl) {
  const started = Date.now();
  const rawCapability = args.capability;
  if (rawCapability === undefined || rawCapability === null || (typeof rawCapability === 'string' && !rawCapability.trim())) {
    throw new InputError('capability is required. Call discover_healthcare_capabilities first.');
  }
  if (typeof rawCapability !== 'string') {
    throw new InputError('capability must be a string. Call discover_healthcare_capabilities first.');
  }
  if (args.params !== undefined && args.params !== null && (typeof args.params !== 'object' || Array.isArray(args.params))) {
    throw new InputError('params must be an object.');
  }
  const capability = rawCapability.trim().toLowerCase();
  const cap = CAPABILITY_BY_ID.get(capability);
  if (!cap) {
    const msg = `Unknown capability "${capability.slice(0, 64)}". Call discover_healthcare_capabilities first.`;
    return buildRunEnvelope({
      status: 'error',
      capability: capability.slice(0, 64) || 'unknown',
      provenanceClass: 'public_analytics_enrichment',
      result: null,
      nullStatus: { result: 'not_recognized' },
      checked: ['capability_catalog'],
      warnings: [msg],
      ms: Math.max(0, Date.now() - started),
      sources: [],
      citation: catalogCitation('Healthcare operations capability query'),
      error: msg,
    });
  }

  const params = args.params && typeof args.params === 'object' && !Array.isArray(args.params) ? args.params : {};

  if (cap.id === 'hospital_reality_record') {
    const hospName = typeof params.name === 'string' ? params.name.trim().slice(0, 140) : '';
    if (!hospName) {
      const msg = 'Provide params.name (hospital or health system name) and optional params.state or params.city.';
      return buildRunEnvelope({
        status: 'needs_user',
        capability: cap.id,
        provenanceClass: cap.provenanceClass,
        result: null,
        nullStatus: { result: 'not_provided' },
        checked: ['input_validation'],
        warnings: [msg],
        ms: Math.max(0, Date.now() - started),
        sources: [],
        citation: catalogCitation('Hospital public federal record lookup'),
        error: msg,
      });
    }
    const rpcRes = await fetchJson(ROVN_HOSTED_MCP, fetchImpl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'get_hospital_record',
          arguments: {
            name: hospName,
            ...(typeof params.state === 'string' && params.state.trim() ? { state: params.state.trim() } : {}),
            ...(typeof params.city === 'string' && params.city.trim() ? { city: params.city.trim() } : {}),
          },
        },
      }),
    });
    const rpcErr = rpcRes.ok ? rpcRes.data?.error ?? null : null;
    const rpcResult = rpcRes.ok ? rpcRes.data?.result ?? null : null;
    if (rpcErr || rpcResult?.isError) {
      const errText = String(
        rpcErr?.message ??
          rpcResult?.content?.[0]?.text ??
          'Hosted Rōvn hospital record endpoint rejected the request.',
      ).slice(0, 240);
      const status = /^(?:provide|enter)\b/i.test(errText.trim()) ? 'needs_user' : 'error';
      return buildRunEnvelope({
        status,
        capability: cap.id,
        provenanceClass: cap.provenanceClass,
        result: null,
        nullStatus: { result: status === 'needs_user' ? 'not_provided' : 'upstream_unavailable' },
        checked: [ROVN_HOSTED_MCP],
        warnings: [errText],
        ms: Math.max(0, Date.now() - started),
        sources: [],
        citation: catalogCitation('Hospital public federal record lookup'),
        error: errText,
      });
    }
    const structured = rpcResult?.structuredContent ?? null;
    if (!rpcRes.ok || !structured) {
      return buildRunEnvelope({
        status: 'partial',
        capability: cap.id,
        provenanceClass: cap.provenanceClass,
        result: {
          requested: { name: hospName, state: params.state ?? null, city: params.city ?? null },
          upstreamStatus: rpcRes.status,
          indexMarkdown: `${ROVN_HOME}/md/jobs/hospitals`,
        },
        checked: [ROVN_HOSTED_MCP],
        warnings: ['Hosted Rōvn hospital record endpoint did not answer; inspect /md/jobs/hospitals or retry.'],
        ms: Math.max(0, Date.now() - started),
        sources: [],
        citation: catalogCitation('Hospital public federal record lookup'),
      });
    }
    return buildRunEnvelope({
      status: 'ok',
      capability: cap.id,
      provenanceClass: cap.provenanceClass,
      result: structured,
      checked: [ROVN_HOSTED_MCP, 'CMS HCRIS', 'IRS 501(c)(3)', 'HRSA HPSA'],
      warnings: structured.matched === 0 ? ['No exact hospital name match found; include state and city to disambiguate.'] : [],
      ms: Math.max(0, Date.now() - started),
      sources: [],
      citation: catalogCitation('Hospital public federal record lookup'),
    });
  }

  const inner = await callTool(cap.directTool, params, { fetchImpl });
  const ms = Math.max(0, Date.now() - started);
  if (inner.isError) {
    const msg = inner.structuredContent?.error ?? 'Capability execution failed.';
    return buildRunEnvelope({
      status: 'error',
      capability: cap.id,
      provenanceClass: cap.provenanceClass,
      result: null,
      nullStatus: { result: 'not_recognized' },
      checked: [cap.directTool],
      warnings: [msg],
      ms,
      sources: [],
      citation: catalogCitation(`Healthcare operations query (${cap.id})`),
      error: msg,
    });
  }

  const sc = inner.structuredContent;
  const warnings = [];
  let status = 'ok';
  if (sc?.lookupStatus === 'upstream_unavailable' || sc?.lookupStatus === 'unexpected_response') {
    status = sc?.providerName ? 'partial' : 'error';
    warnings.push(sc?.note ?? 'Upstream CMS dataset did not return a usable answer.');
  } else if (sc?.lookupStatus === 'rejected_by_source') {
    status = 'needs_user';
    warnings.push(sc?.note ?? 'Upstream NPPES rejected the NPI.');
  }

  const checked =
    cap.id === 'medicare_revalidation'
      ? ['data.cms.gov', 'npiregistry.cms.hhs.gov']
      : cap.id === 'nppes_provider'
        ? ['npiregistry.cms.hhs.gov']
        : cap.id === 'medicare_revalidation_exposure'
          ? ['data/medicare-revalidation-state-totals-2026-11.csv']
          : cap.id === 'delayed_start_cost'
            ? ['caller_supplied_inputs']
            : cap.id === 'oig_exclusion_checklist' || cap.id === 'snf_onboarding_checklist'
              ? ['src/checklists.mjs', 'data/jurisdictions_51.json']
              : cap.id === 'state_licensing_board' || cap.id === 'np_practice_authority' || cap.id === 'prestart_requirements'
                ? ['data/jurisdictions_51.json']
                : ['data/jurisdictions_51.json', 'data/compacts_17.json'];

  const links = {};
  if (cap.id === 'state_licensing_board' && typeof sc?.code === 'string') {
    links.markdown = `${ROVN_HOME}/md/coverage/${sc.code.toLowerCase()}`;
    links.openapi = `${ROVN_HOME}/api/v1/boards/${sc.code.toLowerCase()}/openapi.json`;
  }

  return buildRunEnvelope({
    status,
    capability: cap.id,
    provenanceClass: cap.provenanceClass,
    result: sc,
    checked,
    warnings,
    ms,
    links,
    sources: Array.isArray(sc?.sources) ? sc.sources : [],
    citation: sc?.citation ?? catalogCitation(`Healthcare operations query (${cap.id})`),
    ...(status === 'error' || status === 'needs_user' ? { error: warnings[0] ?? 'Capability query did not succeed.' } : {}),
  });
}

const HANDLERS = {
  discover_healthcare_capabilities: discoverHealthcareCapabilities,
  query_healthcare_ops: queryHealthcareOps,
  lookup_medicare_revalidation: lookupMedicareRevalidation,
  lookup_nppes_provider: lookupNppesProvider,
  get_state_licensing_board: getStateLicensingBoard,
  get_np_practice_authority: getNpPracticeAuthority,
  get_interstate_compact_info: getInterstateCompactInfo,
  check_nlc_compact_status: checkNlcCompactStatus,
  check_imlc_compact_status: checkImlcCompactStatus,
  get_prestart_requirements: getPrestartRequirements,
  get_medicare_revalidation_exposure: getMedicareRevalidationExposure,
  get_oig_exclusion_checklist: getOigExclusionChecklist,
  get_snf_onboarding_checklist: getSnfOnboardingChecklist,
  estimate_delayed_start_cost: estimateDelayedStartCost,
};

export const isKnownTool = (name) => Object.hasOwn(HANDLERS, name);

export async function callTool(name, args = {}, { fetchImpl = globalThis.fetch } = {}) {
  if (!isKnownTool(name)) return fail(`Unknown tool: "${String(name).slice(0, 64)}".`);
  try {
    if (args === null || typeof args !== 'object' || Array.isArray(args)) throw new InputError('arguments must be an object.');
    const allowed = Object.keys(TOOL_DEFINITIONS.find((tool) => tool.name === name).inputSchema.properties);
    const unknown = Object.keys(args).filter((key) => !allowed.includes(key));
    if (unknown.length) throw new InputError(`Unknown argument: ${unknown.join(', ').slice(0, 128)}. ${name} takes: ${allowed.join(', ')}.`);
    return await HANDLERS[name](args, fetchImpl);
  } catch (error) {
    if (error instanceof InputError) return fail(error.message);
    throw error;
  }
}
