// Tool names, titles, descriptions, and input and output JSON Schemas.
import { COMPACTS_17 } from './data.mjs';
import { DATASETS, LINK_STATUSES, SOURCE_TYPES } from './provenance.mjs';

const REVIEW_STATUSES = ['two_readers', 'one_reader', 'unverified'];
const CE_BASES = ['fixed_hours', 'one_of_several_options', 'national_certification', 'no_general_requirement', 'unverified'];
export const PRESTART_KINDS = ['abuse_or_misconduct_registry', 'criminal_background', 'fair_chance_hiring'];
export const SNF_ROLES = ['cna', 'lpn', 'rn', 'md_app'];
export const RUN_ENVELOPE_STATUSES = ['ok', 'partial', 'error', 'needs_user'];
export const PROVENANCE_CLASSES = ['CheckedAtSource', 'public_analytics_enrichment'];
export const CAPABILITY_IDS = [
  'state_licensing_board',
  'np_practice_authority',
  'interstate_compact',
  'nlc_compact_status',
  'imlc_compact_status',
  'prestart_requirements',
  'medicare_revalidation_exposure',
  'medicare_revalidation',
  'nppes_provider',
  'oig_exclusion_checklist',
  'snf_onboarding_checklist',
  'delayed_start_cost',
  'hospital_reality_record',
];
export const IMLC_STATUSES = ['member_spl_and_issuing', 'member_issuing_not_spl', 'enacted_implementation_in_process', 'not_member'];
export const NLC_SITUATIONS = [
  'home_state_live',
  'both_states_live',
  'same_state',
  'work_state_enacted_not_implemented',
  'work_state_live_date_passed',
  'work_state_outside_compact',
  'home_state_enacted_not_implemented',
  'home_state_live_date_passed',
  'home_state_outside_compact',
];
export const IMLC_PATHWAYS = [
  'home_state_can_be_spl',
  'expedited_route_open',
  'same_state',
  'target_state_not_live',
  'target_state_live_date_passed',
  'target_state_not_member',
  'home_state_cannot_be_spl',
  'home_state_not_live',
  'home_state_live_date_passed',
  'home_state_not_member',
];

// Small JSON Schema builders. Objects are closed, and every property is required unless listed as optional.
const described = (schema, description) => (description ? { ...schema, description } : schema);
const str = (description) => described({ type: 'string' }, description);
const num = (description) => described({ type: 'number' }, description);
const int = (description) => described({ type: 'integer', minimum: 0 }, description);
const bool = (description) => described({ type: 'boolean' }, description);
const oneOf = (values, description) => described({ type: 'string', enum: values }, description);
const url = (description) => described({ type: 'string', pattern: '^https://' }, description);
const date = (description) => described({ type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, description);
const dateTime = (description) => described({ type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}T[0-9:.]+Z$' }, description);
const code = (description) => described({ type: 'string', pattern: '^[A-Z]{2}$' }, description);
const list = (items, description) => described({ type: 'array', items }, description);
const orNull = (schema) => ({
  ...schema,
  type: [schema.type, 'null'],
  ...(schema.enum ? { enum: [...schema.enum, null] } : {}),
});
const map = (values, description) => described({ type: 'object', additionalProperties: values }, description);
// An object that can hold a null also declares null_status, which gives a status_legend code for each null field.
const canBeNull = (schema) => Array.isArray(schema.type) && schema.type.includes('null');
const withNullStatus = (properties) =>
  Object.values(properties).some(canBeNull) ? { ...properties, null_status: map({ type: 'string' }) } : properties;
const obj = (properties, { optional = [], description } = {}) =>
  described(
    {
      type: 'object',
      properties: withNullStatus(properties),
      required: Object.keys(properties).filter((key) => !optional.includes(key)),
      additionalProperties: false,
    },
    description,
  );

const PROVENANCE = {
  sources: list(
    obj({ title: str(), url: url(), type: oneOf(SOURCE_TYPES), link_status: oneOf(LINK_STATUSES, 'How the link was seen in the last review.') }),
    'Pages behind the answer, official or from a national association. The official ones carry the rule.',
  ),
  citation: obj(
    {
      publisher: str('Rōvn for data it compiled, CMS for a live lookup. Absent for a calculation on your own figures.'),
      title: str(),
      url: url('The page to link: the dataset or guide, the CMS page, or this software.'),
      dataset_url: oneOf(Object.values(DATASETS)),
      reviewed_on: date(),
      dataset_edition: date('The CMS edition the counts came from.'),
      retrieved_at: dateTime(),
      calculated_at: dateTime(),
      cite_as: str('One sentence to quote, with the date, the limits and the official authority.'),
    },
    {
      optional: ['publisher', 'dataset_url', 'reviewed_on', 'dataset_edition', 'retrieved_at', 'calculated_at'],
      description: 'Reference for the compiled dataset, the CMS record or the calculation.',
    },
  ),
  status_legend: map({ type: 'string' }, 'A null field has a code in null_status beside it. This gives the meaning of each code used.'),
};
const DISCLAIMER = { disclaimer: str() };

/**
 * An output schema with one closed property list and named variants, each with its own required keys.
 * The error variant is always there, so a failed call validates too.
 */
function output(properties, variants) {
  const provenance = Object.keys(PROVENANCE);
  return {
    type: 'object',
    properties: { ...withNullStatus(properties), ...PROVENANCE, error: str('Present only when the call failed.') },
    additionalProperties: false,
    anyOf: [...variants.map((keys) => ({ required: [...keys, ...provenance] })), { required: ['error'] }],
  };
}

const boards = obj({
  nursing_bon_url: url(),
  nursys_participating: bool(),
  cna_registry_url: url(),
  cna_portal_dedicated: bool(),
  medical_md_url: url(),
  osteopathic_do_url: url(),
  pa_board_url: url(),
  link_review: map(obj({ status: oneOf(LINK_STATUSES), reviewed_on: date() }), 'How each link was seen in the last review.'),
});
const nurseAideRegistry = obj({
  agency: str(),
  lookup_url: orNull(url()),
  guidance_urls: list(url()),
  related_lookups: list(obj({ credential: str(), agency: str(), url: url(), note: str() })),
});
const compactFlags = obj({
  nlc: bool('True only where a multistate license is live.'),
  nlc_status: str(),
  imlc: bool('True only where the state issues licenses through the compact.'),
  imlc_status: oneOf(IMLC_STATUSES),
  imlc_note: orNull(str()),
  pt_compact: bool(),
  pt_compact_status: oneOf(['issuing', 'enacted_not_issuing', 'not_member']),
});
const renewalRules = map(
  obj({
    cycle_months: orNull(num('How often the license renews.')),
    ce_period_months: orNull(num('The window required_hours applies to.')),
    required_hours: orNull(num()),
    ce_basis: oneOf(CE_BASES),
    ce_broker_mandated: orNull(bool()),
    estimated_fee_usd: orNull(num()),
    provenance_note: str(),
    source_url: orNull(url()),
    field_status: map({ type: 'string', enum: REVIEW_STATUSES }, 'Review status of each value. Treat unverified values as leads, not facts.'),
  }),
  'Keyed by license type: MD, DO, NP, PA, RN, CRNA.',
);
const renewalReview = obj(
  { two_readers: int(), one_reader: int(), unverified: int(), note: str() },
  { description: 'How many of the renewal values for this jurisdiction were confirmed against official text.' },
);
const guideUrls = obj({ buyer_hub: url(), cna_registry: url(), rn_verification: url(), physician_and_app: url() });
const npTier = orNull(oneOf(['full', 'reduced', 'restricted']));

const statusDetail = obj(
  {
    stage: oneOf(['operational', 'partly_operational', 'enacted_not_issuing', 'not_in_force']),
    enacted_count: int(),
    enacted_count_unit: oneOf(['states', 'jurisdictions']),
    operational_count: orNull(int()),
    operational_count_meaning: str(),
    as_of: date(),
    confidence: oneOf(['official_text_indexed', 'secondary_or_conflicting']),
    in_implementation: list(
      obj(
        {
          jurisdiction: code(),
          name: str(),
          note: str(),
          expected_live: { type: 'string', pattern: '^\\d{4}-\\d{2}(-\\d{2})?$', description: 'Announced or target date, a day or a month. It is not proof that the state went live.' },
          source_url: url(),
        },
        { optional: ['expected_live'] },
      ),
    ),
    enacted_states: list(code()),
    operational_states: list(code()),
    note: str(),
  },
  { optional: ['in_implementation', 'enacted_states', 'operational_states'] },
);

const nlcState = obj({ code: code(), name: str(), nlcMember: bool('True only where a multistate license is live.'), nlcStatus: str() });
const imlcState = obj({
  code: code(),
  name: str(),
  imlc_status: oneOf(IMLC_STATUSES),
  can_be_state_of_principal_license: bool(),
  issues_compact_licenses: bool(),
  note: orNull(str()),
});
const revalidationCounts = {
  rows_in_cms_list: orNull(int('Rows in the CMS list. Higher than the number of enrollments.')),
  rows_with_posted_due_date: orNull(int('Rows with a posted due date.')),
  rows_blank_or_tbd: orNull(int('Rows with a blank or TBD due date.')),
  posted_share_of_rows_pct: orNull(num('Rows with a posted due date as a percentage of rows.')),
};
const prestartKind = oneOf(PRESTART_KINDS, 'criminal_background covers fingerprint checks and name based record checks. The summary says which.');
const prestartConfidence = oneOf(['official_text_seen', 'secondary_source_only']);
const prestartCheck = obj({
  kind: prestartKind,
  title: str(),
  citation: str('Statute or rule.'),
  agency: str(),
  applies_to: str(),
  summary: str(),
  official_url: orNull(url()),
  confidence: prestartConfidence,
});
const tierDefinitions = obj({ full: str(), reduced: str(), restricted: str(), basis: str(), aanp_url: url() }, { description: 'What the three tiers mean and where they come from.' });

// Inputs.
const npiInput = {
  type: 'string',
  pattern: '^[0-9]{10}$',
  description: 'National Provider Identifier, 10 digits. A number with a wrong check digit is refused before any request.',
  examples: ['1234567893'],
};
const STATE_PATTERN = '^[A-Za-z][A-Za-z .,-]{1,31}$';
const stateInput = (description, examples) => ({ type: 'string', pattern: STATE_PATTERN, description, examples });
const stateOrAll = (description) => stateInput(`${description} Two letter code (50 states or DC), full state name, or ALL.`, ['GA', 'DC', 'ALL']);
const input = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });

const LOCAL = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const LIVE = { ...LOCAL, openWorldHint: true };

const envelopeLinks = obj(
  {
    llms_txt: url(),
    openapi: url(),
    hosted_mcp_compact: url(),
    markdown: url(),
    reality_page_url: url(),
    instant_booking_url: url(),
  },
  { optional: ['markdown', 'reality_page_url', 'instant_booking_url'] },
);

const statutoryNotices = obj(
  {
    cms_non_endorsement: str(),
    npdb_partitioning: str(),
    employee_health_isolation: str(),
  },
  { optional: ['cms_non_endorsement'] },
);

export const PRIMARY_TWO_TOOLS = Object.freeze([
  {
    name: 'discover_healthcare_capabilities',
    title: 'Discover healthcare operations capabilities',
    description:
      'Zero-bloat capability router: pass a plain-language healthcare operations, state licensing board, compact, NPI, prestart check, Medicare revalidation, compliance or hospital record query to discover matching capability IDs, parameter schemas, provenance classes and links.',
    annotations: LOCAL,
    inputSchema: input(
      {
        query: {
          type: 'string',
          pattern: '^.{0,240}$',
          description: 'Plain-language topic or keyword, or ALL to list every capability.',
          examples: ['Texas nursing board', 'ALL'],
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          default: 6,
          description: 'Maximum number of matching capabilities to return.',
          examples: [6],
        },
      },
      [],
    ),
    outputSchema: output(
      {
        query: str(),
        totalCapabilities: int(),
        matchedCount: int(),
        fallbackApplied: bool(),
        capabilities: list(
          obj({
            id: oneOf(CAPABILITY_IDS),
            provenance_class: oneOf(PROVENANCE_CLASSES),
            summary: str(),
            params_schema: map(str()),
            markdown_pattern: url(),
            openapi_pattern: url(),
            call_example: obj({
              tool: oneOf(['query_healthcare_ops']),
              arguments: obj({
                capability: oneOf(CAPABILITY_IDS),
                params: { type: 'object', additionalProperties: true },
              }),
            }),
          }),
        ),
        discovery: obj({
          llms_txt: url(),
          openapi: url(),
          hosted_mcp: url(),
          hosted_mcp_compact: url(),
        }),
      },
      [['query', 'totalCapabilities', 'matchedCount', 'fallbackApplied', 'capabilities', 'discovery']],
    ),
  },
  {
    name: 'query_healthcare_ops',
    title: 'Run a discovered healthcare operations capability',
    description:
      'Execute any capability from discover_healthcare_capabilities and return a 4-state RunEnvelope (ok, partial, error or needs_user) with provenance_class (CheckedAtSource or public_analytics_enrichment), checked sources, warnings, citations and a SHA-256 receipt hash.',
    annotations: LIVE,
    inputSchema: input(
      {
        capability: {
          type: 'string',
          enum: CAPABILITY_IDS,
          description: 'Capability ID from discover_healthcare_capabilities.',
          examples: ['state_licensing_board', 'nlc_compact_status'],
        },
        params: {
          type: 'object',
          additionalProperties: true,
          description: 'Typed parameter object matching the capability schema.',
          examples: [{ state: 'NC' }],
        },
      },
      ['capability'],
    ),
    outputSchema: output(
      {
        ok: bool(),
        status: oneOf(RUN_ENVELOPE_STATUSES),
        capability: str(),
        provenance_class: oneOf(PROVENANCE_CLASSES),
        result: { type: ['object', 'null'], additionalProperties: true },
        checked: list(str()),
        warnings: list(str()),
        source_sha256: { type: 'string', pattern: '^[0-9a-f]{64}$' },
        ms: int(),
        links: envelopeLinks,
        statutory_notices: statutoryNotices,
      },
      [['ok', 'status', 'capability', 'provenance_class', 'result', 'checked', 'warnings', 'source_sha256', 'ms', 'links', 'statutory_notices']],
    ),
  },
]);

export const DIRECT_TOOL_DEFINITIONS = Object.freeze([
  {
    name: 'lookup_medicare_revalidation',
    title: 'Look up a Medicare revalidation due date by NPI',
    description:
      'Look up one NPI in the current CMS Medicare Revalidation List: due date, adjusted due date, enrollment ID, specialty and reassignment counts, read live from data.cms.gov. A date that has passed does not show that a provider is late. A blank or TBD date, or no row at all, does not show that a provider is exempt, compliant or not due.',
    annotations: LIVE,
    inputSchema: input({ npi: npiInput }, ['npi']),
    outputSchema: output(
      {
        npi: str(),
        lookupStatus: oneOf(['enrollments_returned', 'no_rows_returned', 'unexpected_response', 'upstream_unavailable'], 'unexpected_response means CMS answered, but not with rows for this NPI.'),
        providerName: orNull(str()),
        entityType: orNull(str()),
        datasetEdition: orNull(str('The CMS response does not state its edition, so this is null.')),
        checkedAt: dateTime(),
        sourceUrl: url(),
        enrollments: list(
          obj({
            enrollmentId: str(),
            state: str(),
            providerType: str(),
            specialty: str(),
            dueDate: str('The CMS column Revalidation Due Date, as CMS returned it. CMS calls it the previously assigned date and posts new dates here too. Empty when CMS left it blank.'),
            dueDateStatus: oneOf(['posted', 'tbd', 'blank']),
            adjustedDueDate: str('The CMS column Adjusted Due Date, as CMS returned it. CMS calls it the next due date, but left it blank on every row of the November and December 2026 editions.'),
            adjustedDueDateStatus: oneOf(['posted', 'tbd', 'blank']),
            receivingReassignments: str('How many organization enrollments this enrollment reassigns Medicare benefits to or works for. Not a count of organizations: one can hold several enrollments. Empty when CMS left it blank.'),
            reassignedToCount: str('How many individual enrollments reassign Medicare benefits to this enrollment or work for it. Not a count of people: one can hold several enrollments. Empty when CMS left it blank.'),
          }),
        ),
        enrollmentsMayBeIncomplete: bool('True when the row limit of 25 was reached.'),
        upstreamUnavailable: bool('True when CMS gave no usable answer. Read lookupStatus for the reason.'),
        howToRead: list(str()),
        ...DISCLAIMER,
      },
      [['npi', 'lookupStatus', 'providerName', 'entityType', 'datasetEdition', 'checkedAt', 'sourceUrl', 'enrollments', 'enrollmentsMayBeIncomplete', 'upstreamUnavailable', 'howToRead', 'disclaimer']],
    ),
  },
  {
    name: 'lookup_nppes_provider',
    title: 'Look up a provider in NPPES by NPI',
    description:
      'Look up one NPI in the CMS NPPES registry (API version 2.1), read live: legal name, other names, primary taxonomy, practice state and NPI status. An NPI is an identifier. It does not show that a license is active or that a person may practice.',
    annotations: LIVE,
    inputSchema: input({ npi: npiInput }, ['npi']),
    outputSchema: output(
      {
        found: bool('False when there was no match and also when NPPES gave no usable answer. Read lookupStatus.'),
        lookupStatus: oneOf(['found', 'no_match', 'rejected_by_source', 'unexpected_response', 'upstream_unavailable'], 'Only no_match means NPPES holds no record for the NPI.'),
        npi: str(),
        entityType: str(),
        legalName: str(),
        otherNames: list(str()),
        specialty: str(),
        state: str(),
        status: str('NPI status from NPPES. A means active NPI, not active license.'),
        checkedAt: dateTime(),
        stateMedicaidNote: orNull(obj({ label: str(), url: url() })),
        upstreamError: str(),
        upstreamStatus: int(),
        ...DISCLAIMER,
      },
      [
        ['found', 'lookupStatus', 'npi', 'entityType', 'legalName', 'otherNames', 'specialty', 'state', 'status', 'checkedAt', 'stateMedicaidNote', 'disclaimer'],
        ['found', 'lookupStatus', 'npi', 'checkedAt', 'disclaimer'],
      ],
    ),
  },
  {
    name: 'get_state_licensing_board',
    title: 'Get state licensing boards and renewal rules',
    description:
      'Official nursing, medical, osteopathic and PA board links, nurse aide registry, compact status and MD, DO, NP, PA, RN and CRNA renewal rules for one of 51 US jurisdictions, or a board index for ALL. Each renewal value has a review status; treat unverified values as leads to confirm with the board.',
    annotations: LOCAL,
    inputSchema: input({ state: stateOrAll('Jurisdiction to look up.') }, ['state']),
    outputSchema: output(
      {
        code: code(),
        name: str(),
        lastReviewedUtc: dateTime(),
        boards,
        cnaRegistryNote: str(),
        nurseAideRegistry,
        compacts: compactFlags,
        renewalRules,
        renewalReview,
        guideUrls,
        count: int(),
        dedicatedCnaPortalsCount: int(),
        jurisdictions: list(
          obj({
            code: code(),
            name: str(),
            nlcStatus: str(),
            imlcStatus: oneOf(IMLC_STATUSES),
            nursingBoardUrl: url(),
            medicalBoardUrl: url(),
            cnaRegistryUrl: url(),
            cnaPortalDedicated: bool(),
            nursysParticipating: bool(),
          }),
        ),
        ...DISCLAIMER,
      },
      [
        ['code', 'name', 'lastReviewedUtc', 'boards', 'cnaRegistryNote', 'nurseAideRegistry', 'compacts', 'renewalRules', 'renewalReview', 'guideUrls', 'disclaimer'],
        ['count', 'dedicatedCnaPortalsCount', 'jurisdictions', 'disclaimer'],
      ],
    ),
  },
  {
    name: 'get_np_practice_authority',
    title: 'Get nurse practitioner practice authority',
    description:
      'Nurse practitioner practice authority tier (full, reduced or restricted), transition to practice hours, statute reference and renewal rules for one of 51 US jurisdictions, or all tiers for ALL. The tiers are AANP categories, not terms of state law, and Rōvn assigned them from the state rule. npReviewStatus says how far that rule was confirmed in official text.',
    annotations: LOCAL,
    inputSchema: input({ state: stateOrAll('Jurisdiction to look up.') }, ['state']),
    outputSchema: output(
      {
        code: code(),
        name: str(),
        nlcStatus: str(),
        imlcMember: bool('True where the state has joined the IMLC. imlcStatus says whether it issues licenses through it yet.'),
        imlcStatus: oneOf(IMLC_STATUSES),
        npPracticeAuthority: npTier,
        tierDefinitions,
        npTransitionToPracticeHours: orNull(num()),
        npTransitionNote: str(),
        npCpaStatute: str(),
        npSourceUrl: orNull(url()),
        npReviewStatus: str(),
        renewalSnapshot: renewalRules,
        renewalReview,
        guideUrls,
        count: int(),
        summary: obj({ full: int(), reduced: int(), restricted: int() }),
        reviewNote: str(),
        jurisdictions: list(
          obj({
            code: code(),
            name: str(),
            npPracticeAuthority: npTier,
            npTransitionToPracticeHours: orNull(num()),
            npCpaStatute: str(),
            npReviewStatus: str(),
          }),
        ),
        ...DISCLAIMER,
      },
      [
        ['code', 'name', 'nlcStatus', 'imlcMember', 'imlcStatus', 'npPracticeAuthority', 'tierDefinitions', 'npTransitionToPracticeHours', 'npTransitionNote', 'npCpaStatute', 'npSourceUrl', 'npReviewStatus', 'reviewNote', 'renewalSnapshot', 'renewalReview', 'guideUrls', 'disclaimer'],
        ['count', 'summary', 'tierDefinitions', 'reviewNote', 'jurisdictions', 'disclaimer'],
      ],
    ),
  },
  {
    name: 'get_interstate_compact_info',
    title: 'Get interstate licensure compact status',
    description: `Status, member counts, roles covered, license mechanism, key rule and official links for one of ${COMPACTS_17.length} US healthcare licensure compacts, or ALL. status_detail separates states that enacted a compact from states where it can be used, and says where sources conflict. Slugs: ${COMPACTS_17.map((c) => c.slug).join(', ')}.`,
    annotations: LOCAL,
    inputSchema: input(
      {
        compact: {
          type: 'string',
          minLength: 2,
          maxLength: 80,
          pattern: '^[A-Za-z][A-Za-z0-9 ()-]+$',
          description: 'Compact slug, code, short name or credential (RN, MD, PA, EMT), or ALL.',
          examples: ['nlc', 'imlc', 'psypact', 'pt-compact', 'RN', 'ALL'],
        },
      },
      ['compact'],
    ),
    outputSchema: output(
      {
        slug: str(),
        code: str(),
        name: str(),
        short_name: str(),
        roles: str(),
        mechanism: str(),
        status_summary: str(),
        reviewed_on: date(),
        status_detail: statusDetail,
        official_url: url(),
        official_label: str(),
        verify_url: url('Where to check one license, certification or privilege.'),
        verify_label: str(),
        key_rule: str(),
        employer_checks: list(str()),
        source_urls: list(url()),
        rovn_guide_url: url(),
        count: int(),
        compacts: list(
          obj({
            slug: str(),
            code: str(),
            name: str(),
            roles: str(),
            statusSummary: str(),
            stage: statusDetail.properties.stage,
            confidence: statusDetail.properties.confidence,
            officialUrl: url(),
            verifyUrl: url(),
          }),
        ),
        ...DISCLAIMER,
      },
      [
        ['slug', 'code', 'name', 'short_name', 'roles', 'mechanism', 'status_summary', 'reviewed_on', 'status_detail', 'official_url', 'official_label', 'verify_url', 'verify_label', 'key_rule', 'employer_checks', 'source_urls', 'rovn_guide_url', 'disclaimer'],
        ['count', 'compacts', 'disclaimer'],
      ],
    ),
  },
  {
    name: 'check_nlc_compact_status',
    title: 'Check the Nurse Licensure Compact between two states',
    description:
      'What the Nurse Licensure Compact (NLC) allows for an RN or LPN between a primary state of residence and an optional work state, what to confirm, and the 60 day application rule after a change of residence. Separates states that enacted the NLC from states where it is live. Describes the compact only; it does not decide whether a person may practice.',
    annotations: LOCAL,
    inputSchema: input(
      {
        home_state: stateInput('Primary state of residence of the nurse. Two letter code or full name.', ['TX', 'MA']),
        work_state: stateInput('Optional state where the nurse would work. Two letter code or full name.', ['FL', 'CA']),
      },
      ['home_state'],
    ),
    outputSchema: output(
      {
        homeState: nlcState,
        workState: orNull(nlcState),
        multistateNlcEligible: bool('True when the NLC is live in every state given, so a multistate license issued by the home state would reach the work state. It says nothing about the license any nurse holds.'),
        compactSituation: oneOf(NLC_SITUATIONS),
        whatTheCompactAllows: str(),
        implementedStatesCount: int(),
        enactedStatesCount: int(),
        verificationSteps: list(str(), 'What to confirm before relying on the compact.'),
        changeOfResidence: obj({
          rule: str(),
          clock: str(),
          while_pending: str(),
          missed_deadline: str(),
          move_to_state_outside_compact: str(),
          citation: str(),
          for_these_states: str(),
        }),
        ...DISCLAIMER,
      },
      [['homeState', 'workState', 'multistateNlcEligible', 'compactSituation', 'whatTheCompactAllows', 'implementedStatesCount', 'enactedStatesCount', 'verificationSteps', 'changeOfResidence', 'disclaimer']],
    ),
  },
  {
    name: 'check_imlc_compact_status',
    title: 'Check the Interstate Medical Licensure Compact between two states',
    description:
      'What the Interstate Medical Licensure Compact (IMLC) offers a physician between a home state, taken as the State of Principal License, and an optional target state. The IMLC is an expedited route to a separate full license in each state, not a multistate license. Covers the limits in Hawaii and Vermont and states still implementing. Describes the compact only; it does not decide whether a physician qualifies.',
    annotations: LOCAL,
    inputSchema: input(
      {
        home_state: stateInput('State the physician would name as State of Principal License. Two letter code or full name.', ['GA', 'HI']),
        target_state: stateInput('Optional state where the physician wants a license. Two letter code or full name.', ['TX', 'NM']),
      },
      ['home_state'],
    ),
    outputSchema: output(
      {
        home_state: imlcState,
        target_state: orNull(imlcState),
        pathway: oneOf(IMLC_PATHWAYS),
        what_the_compact_allows: str(),
        what_to_confirm: list(str()),
        how_the_compact_works: list(str()),
        state_of_principal_license_tests: list(str()),
        issue_only_states: list(code(), 'Issue compact licenses but cannot be a State of Principal License.'),
        states_still_implementing: list(obj({ code: code(), name: str(), note: orNull(str()) })),
        states_not_members: list(code()),
        jurisdictions_issuing: int('Of the 50 states and DC. Guam also takes part and is not covered here.'),
        ...DISCLAIMER,
      },
      [['home_state', 'target_state', 'pathway', 'what_the_compact_allows', 'what_to_confirm', 'how_the_compact_works', 'state_of_principal_license_tests', 'issue_only_states', 'states_still_implementing', 'states_not_members', 'jurisdictions_issuing', 'disclaimer']],
    ),
  },
  {
    name: 'get_prestart_requirements',
    title: 'Get state checks for a new healthcare hire',
    description:
      'State abuse or misconduct registry checks, criminal background checks (fingerprint or name based) and fair chance hiring limits for a new healthcare worker, with statute, agency, who is covered and an official link, for one of 51 US jurisdictions, or an index for ALL. Most apply before work starts and some are due within days after hire: read the summary. The list is not complete: no entry does not mean no requirement.',
    annotations: LOCAL,
    inputSchema: input(
      {
        state: stateOrAll('Jurisdiction to look up.'),
        kind: { type: 'string', enum: PRESTART_KINDS, description: 'Optional. Return only this kind of check. criminal_background covers fingerprint and name based checks.', examples: ['criminal_background'] },
      },
      ['state'],
    ),
    outputSchema: output(
      {
        code: code(),
        name: str(),
        kind_filter: orNull(oneOf(PRESTART_KINDS)),
        coverage_status: oneOf(['records_found', 'no_records']),
        count: int(),
        checks: list(prestartCheck),
        kinds_without_records: list(oneOf(PRESTART_KINDS)),
        jurisdictions: list(
          obj({
            code: code(),
            name: str(),
            checks: list(
              obj(
                { kind: prestartKind, title: str('The source with the same title has the official link.'), confidence: prestartConfidence, summary: str('Given when a kind was asked for.') },
                { optional: ['summary'] },
              ),
            ),
          }),
        ),
        coverage_note: str(),
        ...DISCLAIMER,
      },
      [
        ['code', 'name', 'kind_filter', 'coverage_status', 'count', 'checks', 'kinds_without_records', 'coverage_note', 'disclaimer'],
        ['kind_filter', 'coverage_status', 'count', 'jurisdictions', 'coverage_note', 'disclaimer'],
      ],
    ),
  },
  {
    name: 'get_medicare_revalidation_exposure',
    title: 'Get Medicare revalidation due date counts by state',
    description:
      'How many rows for a state in one dated edition of the CMS Revalidation Due Date List have a posted due date and how many are blank or TBD. A row is one NPI on one Medicare enrollment, so these are not counts of enrollments or providers. Covers 15 states only and names the states it does not cover. No provider names. A posted date does not mean late, and a blank or TBD date does not mean exempt or compliant.',
    annotations: LOCAL,
    inputSchema: input({ state: stateOrAll('Jurisdiction to look up.') }, ['state']),
    outputSchema: output(
      {
        code: code(),
        name: str(),
        coverage_status: oneOf(['covered', 'not_covered', 'all_covered_states']),
        coverage_note: str(),
        ...revalidationCounts,
        cms_dataset_edition: date('The CMS edition the counts came from.'),
        states: list(obj({ code: code(), name: str(), ...revalidationCounts })),
        covered_states_total: obj(revalidationCounts),
        states_covered: list(code()),
        states_not_covered: list(code()),
        how_to_read: list(str()),
        ...DISCLAIMER,
      },
      [
        ['code', 'name', 'coverage_status', 'coverage_note', ...Object.keys(revalidationCounts), 'cms_dataset_edition', 'covered_states_total', 'states_covered', 'states_not_covered', 'how_to_read', 'disclaimer'],
        ['coverage_status', 'coverage_note', 'cms_dataset_edition', 'states', 'covered_states_total', 'states_covered', 'states_not_covered', 'how_to_read', 'disclaimer'],
      ],
    ),
  },
  {
    name: 'get_oig_exclusion_checklist',
    title: 'Get the exclusion screening checklist',
    description:
      'Steps for screening healthcare workers and vendors against the HHS OIG exclusion list (LEIE), SAM.gov and state Medicaid exclusion lists, with how often to screen and how to confirm a name match. Optional state adds the state list to check.',
    annotations: LOCAL,
    inputSchema: input({ state: stateInput('Optional state, for its Medicaid exclusion list. Two letter code or full name.', ['TX', 'NY']) }, []),
    outputSchema: output(
      {
        federalSources: list(obj({ source: str(), url: url(), cadence: str() })),
        matchingDiscipline: list(str()),
        state: orNull(obj({ code: code(), name: str() })),
        stateMedicaidNote: str(),
        stateMedicaidNoteStatus: oneOf(['reviewed', 'not_reviewed', 'general_guidance']),
        ...DISCLAIMER,
      },
      [['federalSources', 'matchingDiscipline', 'state', 'stateMedicaidNote', 'stateMedicaidNoteStatus', 'disclaimer']],
    ),
  },
  {
    name: 'get_snf_onboarding_checklist',
    title: 'Get the skilled nursing facility onboarding checklist',
    description:
      'Onboarding checklist for a CNA, LPN, RN, or physician or advanced practice provider at a skilled nursing facility, in four tracks that can run in parallel, with the federal rules on nurse aide registries and abuse findings. Optional state adds board and registry links.',
    annotations: LOCAL,
    inputSchema: input(
      {
        role: { type: 'string', enum: SNF_ROLES, description: 'Role track. md_app covers physicians, NPs and PAs.', examples: ['cna'] },
        state: stateInput('Optional state, for board and registry links. Two letter code or full name.', ['NC']),
      },
      ['role'],
    ),
    outputSchema: output(
      {
        role: oneOf(SNF_ROLES),
        regulatoryReferences: list(str()),
        tracks: obj({
          track1_identity_and_licensure: list(str()),
          track2_federal_and_state_exclusions: list(str()),
          track3_employer_fresh_checks: list(str()),
          track4_occupational_health_and_orientation: list(str()),
        }),
        basis: str(),
        statePointers: orNull(obj({ code: code(), name: str(), nursingBoardUrl: url(), cnaRegistryUrl: url(), cnaPortalDedicated: bool(), nurseAideRegistry })),
        ...DISCLAIMER,
      },
      [['role', 'regulatoryReferences', 'tracks', 'basis', 'statePointers', 'disclaimer']],
    ),
  },
  {
    name: 'estimate_delayed_start_cost',
    title: 'Estimate the cost of a delayed start',
    description:
      'Work out agency premium and delayed billing for hires who start late, from rates the caller supplies. No rates are assumed. Two inputs have a default when left out, and the result names each one used: 1 hire and 36 hours a week.',
    annotations: LOCAL,
    inputSchema: input(
      {
        delayed_days: { type: 'number', minimum: 1, maximum: 365, description: 'Calendar days between the planned and the actual first shift.', examples: [14] },
        open_hires: { type: 'number', minimum: 1, maximum: 500, default: 1, description: 'Number of hires affected.', examples: [2] },
        agency_hourly_rate_usd: { type: 'number', minimum: 0, description: 'Agency bill rate per hour in USD.', examples: [110] },
        employed_loaded_hourly_rate_usd: { type: 'number', minimum: 0, description: 'Fully loaded cost per hour of an employed hire in USD.', examples: [60] },
        hours_per_week: { type: 'number', minimum: 1, maximum: 80, default: 36, description: 'Clinical hours per week per hire.', examples: [36] },
        daily_unbilled_revenue_usd: { type: 'number', minimum: 0, description: 'Net clinical revenue delayed per calendar day per hire in USD.', examples: [1000] },
      },
      ['delayed_days'],
    ),
    outputSchema: output(
      {
        inputs: obj({
          delayed_days: num(),
          open_hires: num(),
          hours_per_week: num(),
          agency_hourly_rate_usd: orNull(num()),
          employed_loaded_hourly_rate_usd: orNull(num()),
          daily_unbilled_revenue_usd: orNull(num()),
        }),
        derived: obj({
          delayed_hours_per_hire: num(),
          agency_spread_per_hour_usd: orNull(num()),
          agency_premium_usd: orNull(num()),
          delayed_billing_exposure_usd: orNull(num()),
          total_estimated_impact_usd: orNull(num()),
        }),
        defaulted_inputs: list(oneOf(['open_hires', 'hours_per_week']), 'Inputs the caller left out, so the default was used.'),
        note: str(),
      },
      [['inputs', 'derived', 'defaulted_inputs', 'note']],
    ),
  },
]);

export const TOOL_DEFINITIONS = Object.freeze([...PRIMARY_TWO_TOOLS, ...DIRECT_TOOL_DEFINITIONS]);
