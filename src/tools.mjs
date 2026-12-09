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

export const TOOL_DEFINITIONS = Object.freeze([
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

async function fetchJsonWithTimeout(url, fetchImpl = globalThis.fetch, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'rovn-healthcare-ops-mcp/1.2.0 (+https://rovn.to)' },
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

export async function callTool(name, args = {}, { fetchImpl = globalThis.fetch } = {}) {
  const safeArgs = args && typeof args === 'object' ? args : {};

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
        stateMedicaidNote: STATE_MEDICAID_LINKS[state] ?? null,
        disclaimer: DISCLAIMER,
      });
    }

    case 'get_state_licensing_board': {
      const raw = String(safeArgs.state ?? '').trim();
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
        disclaimer: DISCLAIMER,
      });
    }

    case 'get_np_practice_authority': {
      const raw = String(safeArgs.state ?? '').trim();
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
      const raw = String(safeArgs.compact ?? '').trim();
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
      const home = resolveJurisdiction(String(safeArgs.home_state ?? ''));
      if (!home) return toolErr('Provide a valid two-letter US state code for home_state (50 states + DC).');
      const workRaw = safeArgs.work_state ? String(safeArgs.work_state).trim() : '';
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
      const stateRaw = safeArgs.state ? String(safeArgs.state).trim() : '';
      const stateHit = stateRaw ? resolveJurisdiction(stateRaw) : null;
      const stateNote = stateHit ? STATE_MEDICAID_EXCLUSION_NOTES[stateHit.state_abbr] ?? null : null;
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
      const role = String(safeArgs.role ?? '').trim().toLowerCase();
      if (!['cna', 'lpn', 'rn', 'md_app'].includes(role)) {
        return toolErr('Invalid role. Expected one of: cna, lpn, rn, md_app.');
      }
      const stateHit = safeArgs.state ? resolveJurisdiction(String(safeArgs.state)) : null;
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
