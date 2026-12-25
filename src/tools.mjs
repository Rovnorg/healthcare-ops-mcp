import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', 'data');

const JURISDICTIONS_DOC = JSON.parse(readFileSync(join(DATA_DIR, 'jurisdictions_51.json'), 'utf8'));
const COMPACTS_DOC = JSON.parse(readFileSync(join(DATA_DIR, 'compacts_17.json'), 'utf8'));

export const JURISDICTIONS_51 = Object.freeze(JURISDICTIONS_DOC.jurisdictions);
export const COMPACTS_17 = Object.freeze(COMPACTS_DOC.compacts);

const JURISDICTION_BY_CODE = new Map(JURISDICTIONS_51.map((j) => [j.state_abbr.toUpperCase(), j]));
const JURISDICTION_BY_NAME = new Map(JURISDICTIONS_51.map((j) => [j.state_name.toUpperCase(), j]));
const JURISDICTION_BY_SLUG = new Map(JURISDICTIONS_51.map((j) => [j.slug.toLowerCase(), j]));

const COMPACT_BY_SLUG = new Map(COMPACTS_17.map((c) => [c.slug.toLowerCase(), c]));
const COMPACT_BY_CODE = new Map(COMPACTS_17.map((c) => [c.code.toLowerCase(), c]));

const CMS_REVALIDATION_DATASET_ID = '3746498e-874d-45d8-9c69-68603cafea60';
const CMS_REVALIDATION_EDITION = '2026-11-01';
const CMS_REVALIDATION_API = `https://data.cms.gov/data-api/v1/dataset/${CMS_REVALIDATION_DATASET_ID}/data`;
const NPPES_API = 'https://npiregistry.cms.hhs.gov/api/?version=2.1';
const ROVN_ORIGIN = 'https://rovn.to';
const ROVN_HOSTED_MCP = `${ROVN_ORIGIN}/api/mcp`;
const NPI_PATTERN = /^\d{10}$/;

const DISCLAIMER =
  'Informational statutory pointer only; confirm current board rules and active licensure directly with the official authority. Not affiliated with CMS, HHS, OIG, NCSBN, FSMB, or any state board.';

const STATE_MEDICAID_EXCLUSION_NOTES = Object.freeze({
  TX: 'Run monthly Texas HHSC OIG Medicaid exclusion checks alongside federal HHS OIG LEIE and SAM.gov.',
  NY: 'Run monthly New York OMIG Medicaid exclusion screening alongside HHS OIG LEIE and SAM.gov.',
  FL: 'Check Florida AHCA Medicaid sanctioned provider lists and Fla. Stat. 435.12 Clearinghouse alongside HHS OIG LEIE.',
  CA: 'Check California DHCS Medi-Cal Suspended and Ineligible Provider List alongside HHS OIG LEIE and SAM.gov.',
  PA: 'Check Pennsylvania DHS Medicheck list alongside HHS OIG LEIE and SAM.gov.',
  GA: 'Check Georgia DCH Medicaid exclusion notices alongside federal HHS OIG LEIE and SAM.gov.',
  OH: 'Check Ohio Department of Medicaid excluded provider listings alongside HHS OIG LEIE and SAM.gov.',
  IL: 'Check Illinois HFS OIG Sanctions List alongside HHS OIG LEIE and SAM.gov.',
  MI: 'Check Michigan MDHHS Sanctioned Provider List alongside HHS OIG LEIE and SAM.gov.',
  NJ: 'Check New Jersey Office of the State Comptroller Medicaid Fraud Division debarment list alongside HHS OIG LEIE.',
  MA: 'Check Massachusetts MassHealth suspended and excluded provider listings alongside HHS OIG LEIE.',
  NC: 'Check North Carolina DHHS Medicaid excluded provider listings alongside HHS OIG LEIE.',
  VA: 'Check Virginia DMAS excluded provider lists alongside HHS OIG LEIE.',
  TN: 'Check Tennessee TennCare terminated provider lists alongside HHS OIG LEIE.',
  AZ: 'Check Arizona AHCCCS excluded provider listings alongside HHS OIG LEIE.',
});

const STATE_MEDICAID_LINKS = Object.freeze({
  TX: {
    label: 'Texas HHSC OIG Exclusion Database',
    url: 'https://oig.hhs.texas.gov/about-us/news/oig-providers-exclusion-database-vital-tool-protecting-texans',
  },
  NY: {
    label: 'New York OMIG Medicaid Exclusions',
    url: 'https://omig.ny.gov/medicaid-fraud/medicaid-exclusions',
  },
});

export const CAPABILITY_CATALOG = Object.freeze([
  {
    id: 'state_licensing_board',
    legacyTool: 'get_state_licensing_board',
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['state', 'board', 'bon', 'rn', 'lpn', 'cna', 'license', 'nursing', 'medical', 'jurisdiction', '51', 'registry'],
    summary: 'Official RN/LPN/MD/DO/PA licensing boards, CNA registries, NLC status, and renewal cycles across all 51 US jurisdictions.',
    paramsSchema: { state: 'Two-letter US code (e.g. TX, GA, CA, DC), full name, or "ALL"' },
    markdownPattern: `${ROVN_ORIGIN}/md/coverage/{state_lower}`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/boards/{state_lower}/openapi.json`,
  },
  {
    id: 'np_practice_authority',
    legacyTool: 'get_np_practice_authority',
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['np', 'nurse practitioner', 'pa', 'cpa', 'collaborative', 'practice', 'authority', 'transition', 'statute', 'full', 'reduced', 'restricted'],
    summary: 'NP practice authority tier (full, reduced, restricted), transition hours, and statutory citations across all 51 jurisdictions.',
    paramsSchema: { state: 'Two-letter US code, full name, or "ALL"' },
    markdownPattern: `${ROVN_ORIGIN}/md/tools/np-cpa-matrix`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/boards/{state_lower}/openapi.json`,
  },
  {
    id: 'interstate_compact',
    legacyTool: 'get_interstate_compact_info',
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['compact', 'interstate', 'nlc', 'imlc', 'psypact', 'aprn', 'pt', 'ot', 'ems', 'counseling', '17', 'multistate'],
    summary: 'Covered roles, license mechanism, status, compliance rule, and official verification links across all 17 US healthcare compacts.',
    paramsSchema: { compact: 'Compact slug or code (e.g. nlc, imlc, psypact) or "ALL"' },
    markdownPattern: `${ROVN_ORIGIN}/md/compacts`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/openapi.json`,
  },
  {
    id: 'nlc_compact_status',
    legacyTool: 'check_nlc_compact_status',
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['nlc', 'enlc', 'multistate', 'endorsement', 'travel', 'home', 'work', 'nurse', 'compact', 'eligibility'],
    summary: 'Evaluate Nurse Licensure Compact (NLC) multistate eligibility between a primary state of residence and optional target work state.',
    paramsSchema: { home_state: 'Two-letter US code (required)', work_state: 'Optional target two-letter US code' },
    markdownPattern: `${ROVN_ORIGIN}/md/tools/compact-nursing-states`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/openapi.json`,
  },
  {
    id: 'medicare_revalidation',
    legacyTool: 'lookup_medicare_revalidation',
    provenanceClass: 'CheckedAtSource',
    keywords: ['medicare', 'revalidation', 'cms', 'pecos', 'npi', 'enrollment', 'due', 'billing', 'reassignment'],
    summary: 'Live CMS Medicare revalidation due dates, enrollment IDs, specialties, and group reassignments queried directly from data.cms.gov by 10-digit NPI.',
    paramsSchema: { npi: '10-digit National Provider Identifier (required)' },
    markdownPattern: `${ROVN_ORIGIN}/md/medicare-revalidation-lookup`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/openapi.json`,
  },
  {
    id: 'nppes_provider',
    legacyTool: 'lookup_nppes_provider',
    provenanceClass: 'CheckedAtSource',
    keywords: ['nppes', 'npi', 'provider', 'taxonomy', 'legal name', 'identity', 'medicaid', 'cms'],
    summary: 'Live CMS NPPES v2.1 legal name, alternate names, primary taxonomy, practice state, and Medicaid exclusion pointers by 10-digit NPI.',
    paramsSchema: { npi: '10-digit National Provider Identifier (required)' },
    markdownPattern: `${ROVN_ORIGIN}/md/medicare-revalidation-lookup`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/openapi.json`,
  },
  {
    id: 'oig_exclusion_checklist',
    legacyTool: 'get_oig_exclusion_checklist',
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['oig', 'leie', 'sam', 'exclusion', 'sanction', 'medicaid', 'debarment', 'compliance', 'screening'],
    summary: 'Federal HHS OIG LEIE, SAM.gov, and state Medicaid exclusion screening steps and verification boundaries.',
    paramsSchema: { state: 'Optional two-letter US code' },
    markdownPattern: `${ROVN_ORIGIN}/md/oig-exclusion-check`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/openapi.json`,
  },
  {
    id: 'snf_onboarding_checklist',
    legacyTool: 'get_snf_onboarding_checklist',
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['snf', 'nursing home', 'skilled nursing', 'cna', '42 cfr', '483.12', '483.156', 'onboarding', 'abuse'],
    summary: '4-track parallel SNF onboarding checklist separating portable clinician records from employer-fresh checks under 42 CFR 483.12 and 483.156.',
    paramsSchema: { role: 'cna | lpn | rn | md_app (required)', state: 'Optional two-letter US code' },
    markdownPattern: `${ROVN_ORIGIN}/md/credentialing-for-nursing-homes`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/openapi.json`,
  },
  {
    id: 'delayed_start_cost',
    legacyTool: 'estimate_delayed_start_cost',
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['cost', 'roi', 'delay', 'delayed', 'agency', 'billing', 'unbilled', 'revenue', 'calculator', 'start'],
    summary: 'Deterministic delayed-start agency spread and delayed-billing exposure math strictly from caller-supplied inputs.',
    paramsSchema: {
      delayed_days: 'Number 1-365 (required)',
      open_hires: 'Optional 1-500',
      agency_hourly_rate_usd: 'Optional USD/hr',
      employed_loaded_hourly_rate_usd: 'Optional USD/hr',
      hours_per_week: 'Optional 1-80',
      daily_unbilled_revenue_usd: 'Optional USD/day',
    },
    markdownPattern: `${ROVN_ORIGIN}/md/tools/delayed-start-calculator`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/openapi.json`,
  },
  {
    id: 'hospital_reality_record',
    legacyTool: null,
    provenanceClass: 'public_analytics_enrichment',
    keywords: ['hospital', 'health system', 'pay', 'wage', 'pslf', '501c3', 'hrsa', 'hpsa', 'shortage', 'beds', 'hcris', 'agency', 'reality'],
    summary: 'Look up a US hospital or health system via Rovn hosted public federal files (CMS HCRIS hourly wages, IRS 501(c)(3) PSLF, HRSA HPSA, beds, contract staff share, and open jobs).',
    paramsSchema: { name: 'Hospital or health system name (required)', state: 'Two-letter US code (recommended)', city: 'Optional city' },
    markdownPattern: `${ROVN_ORIGIN}/md/hospitals/{slug}`,
    openapiPattern: `${ROVN_ORIGIN}/api/v1/hospitals/{slug}/openapi.json`,
  },
]);

const CAPABILITY_BY_ID = new Map(CAPABILITY_CATALOG.map((c) => [c.id, c]));

export const PRIMARY_TWO_TOOLS = Object.freeze([
  {
    name: 'discover_healthcare_capabilities',
    description:
      'Zero-bloat capability router: pass a plain-language healthcare ops, state board, compact, NPI, compliance, or hospital pay query to discover exact matching capability IDs, schemas, provenance classes, and Rovn Markdown/OpenAPI links.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Plain-language topic or keyword (e.g. "Texas nursing board", "IMLC compact", "hospital pay PSLF", "Medicare revalidation", or "ALL").',
        },
        limit: {
          type: 'number',
          description: 'Optional max capabilities to return (1 to 20, default 6).',
        },
      },
    },
  },
  {
    name: 'query_healthcare_ops',
    description:
      'Execute any discovered Rovn healthcare capability and return a strict 4-state RunEnvelope (ok | partial | error | needs_user) with provenance_class (CheckedAtSource vs public_analytics_enrichment), checked sources, warnings, and SHA-256 receipt hash.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        capability: {
          type: 'string',
          description: 'Capability ID from discover_healthcare_capabilities (e.g. state_licensing_board, np_practice_authority, interstate_compact, nlc_compact_status, medicare_revalidation, nppes_provider, oig_exclusion_checklist, snf_onboarding_checklist, delayed_start_cost, hospital_reality_record).',
        },
        params: {
          type: 'object',
          description: 'Typed parameter object matching the capability schema.',
        },
      },
      required: ['capability'],
    },
  },
]);

export const LEGACY_TOOL_DEFINITIONS = Object.freeze([
  {
    name: 'lookup_medicare_revalidation',
    description:
      'Look up live CMS Medicare revalidation due dates, enrollment IDs, specialties, and group reassignment status by 10-digit NPI (public federal dataset, zero PHI).',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        npi: { type: 'string', description: '10-digit National Provider Identifier (digits only).' },
      },
      required: ['npi'],
    },
  },
  {
    name: 'lookup_nppes_provider',
    description:
      'Look up public CMS NPPES v2.1 legal name, alternate names, primary taxonomy, practice state, and matching state Medicaid exclusion links by 10-digit NPI.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        npi: { type: 'string', description: '10-digit National Provider Identifier (digits only).' },
      },
      required: ['npi'],
    },
  },
  {
    name: 'get_state_licensing_board',
    description:
      'Return official RN/LPN licensing board, medical/DO/PA boards, CNA nurse aide registry pointer, Nurse Licensure Compact (NLC) status, and verification guides across all 51 US jurisdictions (50 states + DC).',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        state: {
          type: 'string',
          description: 'Two-letter US state code (e.g. TX, GA, CA, DC), full state name, or "ALL".',
        },
      },
      required: ['state'],
    },
  },
  {
    name: 'get_np_practice_authority',
    description:
      'Return Nurse Practitioner (NP) practice authority tier, transition-to-practice hours, statutory citation, and MD/DO/NP/PA/RN/CRNA renewal rules across all 51 US jurisdictions (or "ALL").',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        state: {
          type: 'string',
          description: 'Two-letter US code (e.g. GA, CA, TX, DC), full name, or "ALL".',
        },
      },
      required: ['state'],
    },
  },
  {
    name: 'get_interstate_compact_info',
    description:
      'Return covered roles, license mechanism, status summary, key compliance rule, and official commission verification links across all 17 US healthcare occupational licensure interstate compacts (e.g. nlc, imlc, psypact, pt-compact, or "ALL").',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        compact: {
          type: 'string',
          description: 'Compact slug or code (e.g. nlc, imlc, aprn-compact, psypact) or "ALL".',
        },
      },
      required: ['compact'],
    },
  },
  {
    name: 'check_nlc_compact_status',
    description:
      'Check Nurse Licensure Compact (NLC) multistate eligibility between a nurse primary state of residence and optional target work state across all 51 US jurisdictions.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        home_state: { type: 'string', description: 'Two-letter US state code for primary state of residence (e.g. TX, GA, CA).' },
        work_state: { type: 'string', description: 'Optional target two-letter US work state code (e.g. FL, NY).' },
      },
      required: ['home_state'],
    },
  },
  {
    name: 'get_oig_exclusion_checklist',
    description:
      'Return structured federal HHS OIG LEIE, SAM.gov, and state Medicaid exclusion screening steps and verification boundaries for healthcare employers.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        state: { type: 'string', description: 'Optional two-letter US state code (e.g. TX, NY, FL) for state Medicaid exclusion notes.' },
      },
    },
  },
  {
    name: 'get_snf_onboarding_checklist',
    description:
      'Return the 4-track parallel skilled nursing facility (SNF) onboarding checklist separating portable clinician-owned items from employer-fresh checks under 42 CFR 483.12 and 483.156.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        role: { type: 'string', description: 'Role track: cna, lpn, rn, or md_app.' },
        state: { type: 'string', description: 'Optional two-letter US state code for state board and CNA registry links.' },
      },
      required: ['role'],
    },
  },
  {
    name: 'estimate_delayed_start_cost',
    description:
      'Calculate delayed-start agency premium and delayed-billing exposure strictly from caller-supplied hiring counts, delayed days, and rate inputs (pure transparent math, zero invented defaults).',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        delayed_days: { type: 'number', description: 'Delayed days between signed offer and first shift (1 to 365).' },
        open_hires: { type: 'number', description: 'Number of hires affected (1 to 500, default 1).' },
        agency_hourly_rate_usd: { type: 'number', description: 'Optional temporary agency hourly bill rate in USD.' },
        employed_loaded_hourly_rate_usd: { type: 'number', description: 'Optional fully loaded direct-hire hourly rate in USD.' },
        hours_per_week: { type: 'number', description: 'Optional clinical hours per week (1 to 80, default 36).' },
        daily_unbilled_revenue_usd: { type: 'number', description: 'Optional delayed daily net clinical revenue per delayed hire in USD.' },
      },
      required: ['delayed_days'],
    },
  },
]);

export const TOOL_DEFINITIONS = Object.freeze([...PRIMARY_TWO_TOOLS, ...LEGACY_TOOL_DEFINITIONS]);

export function sha256Canonical(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function normalizeNpi(raw) {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const digits = String(raw).replace(/\D/g, '');
  return NPI_PATTERN.test(digits) ? digits : null;
}

export function resolveJurisdiction(query) {
  if (typeof query !== 'string') return null;
  const trimmed = query.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  return (
    JURISDICTION_BY_CODE.get(upper) ??
    JURISDICTION_BY_NAME.get(upper) ??
    JURISDICTION_BY_SLUG.get(trimmed.toLowerCase()) ??
    null
  );
}

async function fetchJsonWithTimeout(url, fetchImpl = globalThis.fetch, timeoutMs = 7000, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'rovn-healthcare-ops-mcp/1.3.0 (+https://rovn.to)',
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch {
    return { ok: false, status: 502, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function toolOk(payload) {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
  };
}

function toolErr(message) {
  return {
    isError: true,
    content: [{ type: 'text', text: JSON.stringify({ error: message }) }],
  };
}

function asFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function buildRunEnvelope({ status, capability, provenanceClass, result, checked, warnings, ms, links }) {
  const ok = status === 'ok' || status === 'partial';
  const payloadForHash = { capability, status, provenance_class: provenanceClass, result, checked };
  return {
    ok,
    status,
    capability,
    provenance_class: provenanceClass,
    result,
    checked,
    warnings,
    source_sha256: sha256Canonical(payloadForHash),
    ms,
    links: {
      llms_txt: `${ROVN_ORIGIN}/llms.txt`,
      openapi: `${ROVN_ORIGIN}/api/v1/openapi.json`,
      hosted_mcp_compact: `${ROVN_HOSTED_MCP}?mode=compact`,
      ...(links ?? {}),
    },
  };
}

function discoverCapabilities(rawQuery, rawLimit) {
  const query = typeof rawQuery === 'string' ? rawQuery.trim().slice(0, 240) : '';
  const limitNum = asFiniteNumber(rawLimit);
  const limit = limitNum !== null ? Math.min(20, Math.max(1, Math.round(limitNum))) : 6;
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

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
  return {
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
      call_example: { tool: 'query_healthcare_ops', arguments: { capability: cap.id, params: {} } },
    })),
    discovery: {
      llms_txt: `${ROVN_ORIGIN}/llms.txt`,
      openapi: `${ROVN_ORIGIN}/api/v1/openapi.json`,
      hosted_mcp: ROVN_HOSTED_MCP,
      hosted_mcp_compact: `${ROVN_HOSTED_MCP}?mode=compact`,
    },
  };
}

export async function callTool(name, args = {}, { fetchImpl = globalThis.fetch } = {}) {
  const safeArgs = args && typeof args === 'object' && !Array.isArray(args) ? args : {};

  if (name === 'discover_healthcare_capabilities') {
    return toolOk(discoverCapabilities(safeArgs.query, safeArgs.limit));
  }

  if (name === 'query_healthcare_ops') {
    const started = Date.now();
    const capability = typeof safeArgs.capability === 'string' ? safeArgs.capability.trim().toLowerCase() : '';
    const cap = CAPABILITY_BY_ID.get(capability);
    if (!cap) {
      const env = buildRunEnvelope({
        status: 'error',
        capability: capability.slice(0, 64) || 'unknown',
        provenanceClass: 'public_analytics_enrichment',
        result: null,
        checked: ['capability_catalog'],
        warnings: [`Unknown capability "${capability.slice(0, 64)}". Call discover_healthcare_capabilities first.`],
        ms: Date.now() - started,
      });
      return { isError: true, content: [{ type: 'text', text: JSON.stringify(env, null, 2) }], structuredContent: env };
    }

    const params =
      safeArgs.params && typeof safeArgs.params === 'object' && !Array.isArray(safeArgs.params) ? safeArgs.params : {};

    if (cap.id === 'hospital_reality_record') {
      const hospName = typeof params.name === 'string' ? params.name.trim().slice(0, 140) : '';
      if (!hospName) {
        const env = buildRunEnvelope({
          status: 'needs_user',
          capability: cap.id,
          provenanceClass: cap.provenanceClass,
          result: null,
          checked: ['input_validation'],
          warnings: ['Provide params.name (hospital or health system name) and optional params.state / params.city.'],
          ms: Date.now() - started,
        });
        return { isError: true, content: [{ type: 'text', text: JSON.stringify(env, null, 2) }], structuredContent: env };
      }
      const rpcRes = await fetchJsonWithTimeout(ROVN_HOSTED_MCP, fetchImpl, 7000, {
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
        const errText =
          rpcErr?.message ??
          rpcResult?.content?.[0]?.text ??
          'Hosted Rovn hospital reality endpoint rejected the request.';
        const status = /^(?:provide|enter)\b/i.test(String(errText).trim()) ? 'needs_user' : 'error';
        const env = buildRunEnvelope({
          status,
          capability: cap.id,
          provenanceClass: cap.provenanceClass,
          result: null,
          checked: [ROVN_HOSTED_MCP],
          warnings: [String(errText).slice(0, 240)],
          ms: Date.now() - started,
        });
        return { isError: true, content: [{ type: 'text', text: JSON.stringify(env, null, 2) }], structuredContent: env };
      }
      const structured = rpcResult?.structuredContent ?? null;
      if (!rpcRes.ok || !structured) {
        const env = buildRunEnvelope({
          status: 'partial',
          capability: cap.id,
          provenanceClass: cap.provenanceClass,
          result: {
            requested: { name: hospName, state: params.state ?? null, city: params.city ?? null },
            upstreamStatus: rpcRes.status,
            indexMarkdown: `${ROVN_ORIGIN}/md/jobs/hospitals`,
          },
          checked: [ROVN_HOSTED_MCP],
          warnings: ['Hosted Rovn hospital reality endpoint did not answer; inspect /md/jobs/hospitals or retry.'],
          ms: Date.now() - started,
        });
        return toolOk(env);
      }
      const env = buildRunEnvelope({
        status: 'ok',
        capability: cap.id,
        provenanceClass: cap.provenanceClass,
        result: structured,
        checked: [ROVN_HOSTED_MCP, 'CMS HCRIS', 'IRS 501(c)(3)', 'HRSA HPSA'],
        warnings: structured.matched === 0 ? ['No exact hospital name match found; include state and city to disambiguate.'] : [],
        ms: Date.now() - started,
      });
      return toolOk(env);
    }

    const inner = await callTool(cap.legacyTool, params, { fetchImpl });
    const ms = Date.now() - started;
    if (inner.isError) {
      let msg = 'Capability execution failed.';
      try {
        msg = JSON.parse(inner.content?.[0]?.text ?? '{}').error ?? msg;
      } catch {
        msg = inner.content?.[0]?.text ?? msg;
      }
      const env = buildRunEnvelope({
        status: 'error',
        capability: cap.id,
        provenanceClass: cap.provenanceClass,
        result: null,
        checked: [cap.legacyTool],
        warnings: [msg],
        ms,
      });
      return { isError: true, content: [{ type: 'text', text: JSON.stringify(env, null, 2) }], structuredContent: env };
    }

    const sc = inner.structuredContent;
    const warnings = [];
    let status = 'ok';
    if (sc?.upstreamUnavailable || sc?.upstreamError) {
      status = sc?.providerName ? 'partial' : 'error';
      warnings.push(sc.upstreamError ?? 'Upstream CMS dataset temporarily unavailable.');
    }

    const checked =
      cap.id === 'medicare_revalidation'
        ? ['data.cms.gov', 'npiregistry.cms.hhs.gov']
        : cap.id === 'nppes_provider'
          ? ['npiregistry.cms.hhs.gov']
          : ['data/jurisdictions_51.json', 'data/compacts_17.json'];

    const env = buildRunEnvelope({
      status,
      capability: cap.id,
      provenanceClass: cap.provenanceClass,
      result: sc,
      checked,
      warnings,
      ms,
    });
    return status === 'error'
      ? { isError: true, content: [{ type: 'text', text: JSON.stringify(env, null, 2) }], structuredContent: env }
      : toolOk(env);
  }

  switch (name) {
    case 'lookup_medicare_revalidation': {
      const npi = normalizeNpi(safeArgs.npi);
      if (!npi) return toolErr('Invalid NPI. Provide a 10-digit National Provider Identifier.');
      const [cmsRes, nppesRes] = await Promise.all([
        fetchJsonWithTimeout(`${CMS_REVALIDATION_API}?filter[National%20Provider%20Identifier]=${npi}&size=25`, fetchImpl),
        fetchJsonWithTimeout(`${NPPES_API}&number=${npi}`, fetchImpl),
      ]);
      const cmsRows = cmsRes.ok && Array.isArray(cmsRes.data) ? cmsRes.data : [];
      const nppesHit = nppesRes.ok && Array.isArray(nppesRes.data?.results) ? nppesRes.data.results[0] : null;
      const basic = nppesHit?.basic ?? {};
      const providerName =
        basic.organization_name ||
        [basic.first_name, basic.last_name].filter(Boolean).join(' ') ||
        cmsRows[0]?.['Organization Name'] ||
        [cmsRows[0]?.['First Name'], cmsRows[0]?.['Last Name']].filter(Boolean).join(' ') ||
        null;

      return toolOk({
        npi,
        providerName,
        entityType:
          nppesHit?.enumeration_type === 'NPI-2'
            ? 'Organization (NPI-2)'
            : nppesHit?.enumeration_type === 'NPI-1'
              ? 'Individual (NPI-1)'
              : null,
        datasetEdition: CMS_REVALIDATION_EDITION,
        checkedAt: new Date().toISOString(),
        sourceUrl: 'https://data.cms.gov/tools/medicare-revalidation-list',
        enrollments: cmsRows.map((row) => ({
          enrollmentId: row['Enrollment ID'] ?? '',
          state: row['Enrollment State Code'] ?? '',
          providerType: row['Provider Type Text'] ?? '',
          specialty: row['Enrollment Specialty'] ?? '',
          dueDate: String(row['Revalidation Due Date'] ?? '').trim() || 'TBD',
          adjustedDueDate: String(row['Adjusted Due Date'] ?? '').trim(),
          receivingReassignments: String(row['Receiving Benefits Reassignment'] ?? '').trim(),
          reassignedToCount: String(row['Individual Total Reassign To'] ?? '').trim(),
        })),
        upstreamUnavailable: !cmsRes.ok || !Array.isArray(cmsRes.data),
        disclaimer: DISCLAIMER,
      });
    }

    case 'lookup_nppes_provider': {
      const npi = normalizeNpi(safeArgs.npi);
      if (!npi) return toolErr('Invalid NPI. Provide a 10-digit National Provider Identifier.');
      const res = await fetchJsonWithTimeout(`${NPPES_API}&number=${npi}`, fetchImpl);
      if (!res.ok) {
        return toolOk({
          found: false,
          npi,
          checkedAt: new Date().toISOString(),
          upstreamError: 'CMS NPPES registry is temporarily unreachable. Try again or query npiregistry.cms.hhs.gov directly.',
          upstreamStatus: res.status,
        });
      }
      const hit = Array.isArray(res.data?.results) ? res.data.results[0] : null;
      if (!hit) {
        return toolOk({ found: false, npi, checkedAt: new Date().toISOString(), disclaimer: DISCLAIMER });
      }
      const basic = hit.basic ?? {};
      const addresses = Array.isArray(hit.addresses) ? hit.addresses : [];
      const practiceAddr = addresses.find((a) => a.address_purpose === 'LOCATION') ?? addresses[0] ?? {};
      const taxonomies = Array.isArray(hit.taxonomies) ? hit.taxonomies : [];
      const primaryTax = taxonomies.find((t) => t.primary) ?? taxonomies[0] ?? {};
      const otherNames = (Array.isArray(hit.other_names) ? hit.other_names : [])
        .map((n) => n.organization_name || [n.first_name, n.last_name].filter(Boolean).join(' '))
        .filter(Boolean);
      const state = practiceAddr.state ?? '';
      return toolOk({
        found: true,
        npi,
        entityType: hit.enumeration_type === 'NPI-2' ? 'Organization (NPI-2)' : 'Individual (NPI-1)',
        legalName: basic.organization_name || [basic.first_name, basic.last_name].filter(Boolean).join(' ') || '',
        otherNames,
        specialty: primaryTax.desc ?? '',
        state,
        status: basic.status ?? '',
        checkedAt: new Date().toISOString(),
        stateMedicaidNote: Object.prototype.hasOwnProperty.call(STATE_MEDICAID_LINKS, state) ? STATE_MEDICAID_LINKS[state] : null,
        disclaimer: DISCLAIMER,
      });
    }

    case 'get_state_licensing_board': {
      const raw = typeof safeArgs.state === 'string' ? safeArgs.state.trim() : '';
      if (!raw) return toolErr('Provide a two-letter US state code (e.g. GA, TX, CA, DC), full name, or "ALL".');
      if (raw.toUpperCase() === 'ALL') {
        return toolOk({
          count: JURISDICTIONS_51.length,
          dedicatedCnaPortalsCount: JURISDICTIONS_51.filter((j) => j.boards.cna_portal_dedicated).length,
          jurisdictions: JURISDICTIONS_51.map((j) => ({
            code: j.state_abbr,
            name: j.state_name,
            nlcStatus: j.compacts.nlc_status,
            nursingBoardUrl: j.boards.nursing_bon_url,
            medicalBoardUrl: j.boards.medical_md_url,
            cnaRegistryUrl: j.boards.cna_registry_url,
            cnaPortalDedicated: j.boards.cna_portal_dedicated,
            nursysParticipating: j.boards.nursys_participating,
          })),
          disclaimer: DISCLAIMER,
        });
      }
      const hit = resolveJurisdiction(raw);
      if (!hit) return toolErr(`Unknown US jurisdiction: "${raw.slice(0, 64)}". Use a 2-letter US code (50 states + DC) or "ALL".`);
      return toolOk({
        code: hit.state_abbr,
        name: hit.state_name,
        lastVerifiedUtc: hit.last_verified_utc,
        boards: hit.boards,
        cnaRegistryNote: hit.boards.cna_portal_dedicated
          ? 'Dedicated state nurse aide registry URL.'
          : 'Fallback state nursing board or health-department portal; verify the direct nurse aide registry lookup link on the state portal.',
        compacts: hit.compacts,
        renewalRules: hit.renewal_rules,
        guideUrls: hit.rovn_guide_urls,
        markdownUrl: `${ROVN_ORIGIN}/md/coverage/${hit.state_abbr.toLowerCase()}`,
        openapiUrl: `${ROVN_ORIGIN}/api/v1/boards/${hit.state_abbr.toLowerCase()}/openapi.json`,
        disclaimer: DISCLAIMER,
      });
    }

    case 'get_np_practice_authority': {
      const raw = typeof safeArgs.state === 'string' ? safeArgs.state.trim() : '';
      if (!raw) return toolErr('Provide a two-letter US state code (e.g. GA, CA, TX, DC), full name, or "ALL".');
      if (raw.toUpperCase() === 'ALL') {
        return toolOk({
          count: JURISDICTIONS_51.length,
          summary: {
            full: JURISDICTIONS_51.filter((j) => j.np_practice_authority === 'full').length,
            reduced: JURISDICTIONS_51.filter((j) => j.np_practice_authority === 'reduced').length,
            restricted: JURISDICTIONS_51.filter((j) => j.np_practice_authority === 'restricted').length,
          },
          jurisdictions: JURISDICTIONS_51.map((j) => ({
            code: j.state_abbr,
            name: j.state_name,
            npPracticeAuthority: j.np_practice_authority,
            npTransitionToPracticeHours: j.np_transition_to_practice_hours,
            npCpaStatute: j.np_cpa_statute,
          })),
          disclaimer: DISCLAIMER,
        });
      }
      const hit = resolveJurisdiction(raw);
      if (!hit) return toolErr(`Unknown US jurisdiction: "${raw.slice(0, 64)}". Use a 2-letter US code (50 states + DC) or "ALL".`);
      return toolOk({
        code: hit.state_abbr,
        name: hit.state_name,
        nlcStatus: hit.compacts.nlc_status,
        imlcMember: hit.compacts.imlc,
        npPracticeAuthority: hit.np_practice_authority,
        npTransitionToPracticeHours: hit.np_transition_to_practice_hours,
        npCpaStatute: hit.np_cpa_statute,
        renewalSnapshot: hit.renewal_rules,
        guideUrls: hit.rovn_guide_urls,
        disclaimer: DISCLAIMER,
      });
    }

    case 'get_interstate_compact_info': {
      const raw = typeof safeArgs.compact === 'string' ? safeArgs.compact.trim() : '';
      if (!raw) return toolErr('Provide a compact slug/code (e.g. nlc, imlc, psypact) or "ALL".');
      if (raw.toUpperCase() === 'ALL') {
        return toolOk({
          count: COMPACTS_17.length,
          compacts: COMPACTS_17.map((c) => ({
            slug: c.slug,
            code: c.code,
            name: c.name,
            roles: c.roles,
            statusSummary: c.status_summary,
            officialUrl: c.official_url,
            verifyUrl: c.verify_url,
          })),
          disclaimer: DISCLAIMER,
        });
      }
      const key = raw.toLowerCase();
      const hit =
        COMPACT_BY_SLUG.get(key) ??
        COMPACT_BY_CODE.get(key) ??
        COMPACTS_17.find((c) => c.short_name.toLowerCase() === key || c.name.toLowerCase().includes(key));
      if (!hit) {
        return toolErr(
          `Unknown interstate compact: "${raw.slice(0, 64)}". Valid slugs: ${COMPACTS_17.map((c) => c.slug).join(', ')}.`,
        );
      }
      return toolOk({ ...hit, disclaimer: DISCLAIMER });
    }

    case 'check_nlc_compact_status': {
      const home = resolveJurisdiction(typeof safeArgs.home_state === 'string' ? safeArgs.home_state : '');
      if (!home) return toolErr('Provide a valid two-letter US state code for home_state (50 states + DC).');
      const workRaw = typeof safeArgs.work_state === 'string' ? safeArgs.work_state.trim() : '';
      const work = workRaw ? resolveJurisdiction(workRaw) : null;
      if (workRaw && !work) return toolErr(`Unknown work_state: "${workRaw.slice(0, 64)}".`);

      const implementedCount = JURISDICTIONS_51.filter((j) => j.compacts.nlc).length;
      const homeCompact = Boolean(home.compacts.nlc);
      const workCompact = work ? Boolean(work.compacts.nlc) : null;
      const eligible = work ? homeCompact && workCompact : homeCompact;

      return toolOk({
        homeState: { code: home.state_abbr, name: home.state_name, nlcMember: homeCompact, nlcStatus: home.compacts.nlc_status },
        workState: work
          ? { code: work.state_abbr, name: work.state_name, nlcMember: workCompact, nlcStatus: work.compacts.nlc_status }
          : null,
        multistateNlcEligible: eligible,
        implementedStatesCount: implementedCount,
        enactedStatesCount: 41,
        verificationSteps: [
          'Confirm the license reads Multistate (not Single State) in Nursys QuickConfirm (https://www.nursys.com/LQC/LQCSearch.aspx).',
          'Confirm the nurse primary state of residence matches the issuing compact state.',
          eligible
            ? 'Active multistate NLC license can be used across participating states; single-state licenses and APRN/CNA credentials still require state-specific authorization.'
            : 'Non-compact jurisdiction involved: obtain direct licensure by endorsement in the target state before scheduling clinical shifts.',
        ],
        disclaimer: DISCLAIMER,
      });
    }

    case 'get_oig_exclusion_checklist': {
      const stateRaw = typeof safeArgs.state === 'string' ? safeArgs.state.trim() : '';
      const stateHit = stateRaw ? resolveJurisdiction(stateRaw) : null;
      if (stateRaw && !stateHit) return toolErr(`Unknown US jurisdiction: "${stateRaw.slice(0, 64)}".`);
      const stateNote =
        stateHit && Object.prototype.hasOwnProperty.call(STATE_MEDICAID_EXCLUSION_NOTES, stateHit.state_abbr)
          ? STATE_MEDICAID_EXCLUSION_NOTES[stateHit.state_abbr]
          : null;
      return toolOk({
        federalSources: [
          {
            source: 'HHS OIG LEIE',
            url: 'https://exclusions.oig.hhs.gov/',
            cadence: 'Pre-hire and monthly ongoing monitoring (all employees, contractors, ordering/referring clinicians, and vendors).',
          },
          {
            source: 'SAM.gov Exclusions',
            url: 'https://sam.gov/',
            cadence: 'Pre-hire and monthly check for federal procurement and non-procurement debarments.',
          },
        ],
        matchingDiscipline: [
          'Screen exact legal name AND every prior/maiden/alternate name (including NPPES other_names).',
          'Confirm any potential name match using date of birth, NPI, or last four SSN digits directly inside the official OIG verification workflow.',
          'Retain dated timestamped verification receipts for audit and Medicare/Medicaid cost-report defense.',
        ],
        state: stateHit ? { code: stateHit.state_abbr, name: stateHit.state_name } : null,
        stateMedicaidNote:
          stateNote ??
          'Also screen the state Medicaid agency excluded-provider list in every state where the organization bills Medicaid.',
        disclaimer: DISCLAIMER,
      });
    }

    case 'get_snf_onboarding_checklist': {
      const role = typeof safeArgs.role === 'string' ? safeArgs.role.trim().toLowerCase() : '';
      if (!['cna', 'lpn', 'rn', 'md_app'].includes(role)) {
        return toolErr('Invalid role. Expected one of: cna, lpn, rn, md_app.');
      }
      const stateRaw = typeof safeArgs.state === 'string' ? safeArgs.state.trim() : '';
      const stateHit = stateRaw ? resolveJurisdiction(stateRaw) : null;
      if (stateRaw && !stateHit) return toolErr(`Unknown US jurisdiction: "${stateRaw.slice(0, 64)}".`);
      const roleVerification = {
        cna: 'Verify active certification and zero substantiated findings of abuse, neglect, or misappropriation on the state Nurse Aide Registry under 42 CFR 483.12 and 483.156.',
        lpn: 'Verify active LPN/VN license (and Multistate indicator if NLC) in Nursys or the state Board of Nursing.',
        rn: 'Verify active RN license (and Multistate indicator if NLC) in Nursys or the state Board of Nursing.',
        md_app: 'Verify state medical/APRN/PA license, DEA registration, board certification, NPDB query, collaborative/supervision agreement, and Medicare/Medicaid payer enrollment.',
      }[role];

      return toolOk({
        role,
        regulatoryReferences: ['42 CFR 483.12 (Freedom from abuse, neglect, and exploitation)', '42 CFR 483.156 (Registry of nurse aides)'],
        tracks: {
          track1_identity_and_licensure: [roleVerification, 'Verify unexpired BLS/ACLS or role-required life-support certification.'],
          track2_federal_and_state_exclusions: [
            'Screen HHS OIG LEIE and SAM.gov exclusions prior to first shift and monthly thereafter.',
            'Screen state Medicaid excluded provider list.',
          ],
          track3_employer_fresh_checks: [
            'Entity-specific state/FBI criminal background check (cannot be reused across employers where prohibited by state law).',
            'Pre-employment drug screen where required by facility policy or state rule.',
            'Reference and prior-employer verification.',
          ],
          track4_occupational_health_and_orientation: [
            'Two-step TB / IGRA clearance and required immunizations/titers (portable while inside validity window).',
            'Facility-specific abuse-prevention, infection-control, and EHR orientation sign-off.',
          ],
        },
        statePointers: stateHit
          ? {
              code: stateHit.state_abbr,
              name: stateHit.state_name,
              nursingBoardUrl: stateHit.boards.nursing_bon_url,
              cnaRegistryUrl: stateHit.boards.cna_registry_url,
              cnaPortalDedicated: stateHit.boards.cna_portal_dedicated,
            }
          : null,
        disclaimer: DISCLAIMER,
      });
    }

    case 'estimate_delayed_start_cost': {
      const delayedDays = asFiniteNumber(safeArgs.delayed_days);
      if (delayedDays === null || delayedDays < 1 || delayedDays > 365) {
        return toolErr('delayed_days must be a finite number between 1 and 365.');
      }
      const openHires = safeArgs.open_hires === undefined ? 1 : asFiniteNumber(safeArgs.open_hires);
      if (openHires === null || openHires < 1 || openHires > 500) {
        return toolErr('open_hires must be a finite number between 1 and 500.');
      }
      const hoursPerWeek = safeArgs.hours_per_week === undefined ? 36 : asFiniteNumber(safeArgs.hours_per_week);
      if (hoursPerWeek === null || hoursPerWeek < 1 || hoursPerWeek > 80) {
        return toolErr('hours_per_week must be a finite number between 1 and 80.');
      }

      const agencyRate = safeArgs.agency_hourly_rate_usd === undefined ? null : asFiniteNumber(safeArgs.agency_hourly_rate_usd);
      const employedRate =
        safeArgs.employed_loaded_hourly_rate_usd === undefined ? null : asFiniteNumber(safeArgs.employed_loaded_hourly_rate_usd);
      const dailyRevenue =
        safeArgs.daily_unbilled_revenue_usd === undefined ? null : asFiniteNumber(safeArgs.daily_unbilled_revenue_usd);

      if ((agencyRate !== null && agencyRate < 0) || (employedRate !== null && employedRate < 0) || (dailyRevenue !== null && dailyRevenue < 0)) {
        return toolErr('Rate and revenue inputs must be non-negative numbers.');
      }

      const delayedWeeks = delayedDays / 7;
      const delayedHoursPerHire = delayedWeeks * hoursPerWeek;
      const agencySpreadPerHour = agencyRate !== null && employedRate !== null ? Math.max(0, agencyRate - employedRate) : null;
      const agencyPremiumUsd =
        agencySpreadPerHour !== null ? Number((agencySpreadPerHour * delayedHoursPerHire * openHires).toFixed(2)) : null;
      const delayedBillingExposureUsd =
        dailyRevenue !== null ? Number((dailyRevenue * delayedDays * openHires).toFixed(2)) : null;
      const totalEstimatedImpactUsd =
        agencyPremiumUsd !== null || delayedBillingExposureUsd !== null
          ? Number(((agencyPremiumUsd ?? 0) + (delayedBillingExposureUsd ?? 0)).toFixed(2))
          : null;

      return toolOk({
        inputs: {
          delayed_days: delayedDays,
          open_hires: openHires,
          hours_per_week: hoursPerWeek,
          agency_hourly_rate_usd: agencyRate,
          employed_loaded_hourly_rate_usd: employedRate,
          daily_unbilled_revenue_usd: dailyRevenue,
        },
        derived: {
          delayed_hours_per_hire: Number(delayedHoursPerHire.toFixed(2)),
          agency_spread_per_hour_usd: agencySpreadPerHour !== null ? Number(agencySpreadPerHour.toFixed(2)) : null,
          agency_premium_usd: agencyPremiumUsd,
          delayed_billing_exposure_usd: delayedBillingExposureUsd,
          total_estimated_impact_usd: totalEstimatedImpactUsd,
        },
        note: 'Pure caller-supplied arithmetic with zero invented rate defaults. Provide agency_hourly_rate_usd + employed_loaded_hourly_rate_usd and/or daily_unbilled_revenue_usd to compute dollar totals.',
      });
    }

    default:
      return toolErr(`Unknown tool: "${String(name).slice(0, 64)}".`);
  }
}
