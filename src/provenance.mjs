// Citation, sources and null explanations shared by every tool result.
import { COMPACTS_17, COMPACTS_REVIEWED_ON, LICENSING_REVIEWED_ON } from './data.mjs';

export const PUBLISHER = 'Rōvn';
export const ROVN_HOME = 'https://rovn.to';
/** The public study behind the Medicare revalidation counts. */
export const REVALIDATION_PAGE = `${ROVN_HOME}/research/medicare-revalidation`;
export const CMS = 'Centers for Medicare & Medicaid Services (CMS)';
/** This repository: the software, the compact file and the checklists. */
export const SERVER_REPO = 'https://github.com/Rovnorg/healthcare-ops-mcp';
export const DATASETS = Object.freeze({
  licensing: 'https://github.com/Rovnorg/us-healthcare-licensing-directory',
  compacts: SERVER_REPO,
  revalidation: 'https://github.com/Rovnorg/cms-medicare-revalidation-us',
});

export const LINK_STATUSES = ['indexed_official', 'live_confirmed', 'waf_gated', 'unconfirmed'];
export const SOURCE_TYPES = ['federal', 'state', 'compact_commission', 'national_organization'];

/** Why a value is null. Every null in a result has one of these codes beside it, in null_status. */
export const NULL_STATUS_LEGEND = Object.freeze({
  not_recorded: 'The dataset holds no value. That does not mean no value exists.',
  unverified: 'No value was confirmed in this review. Ask the official authority.',
  no_general_requirement: 'The text reviewed sets no general hour requirement for this license.',
  set_by_national_certification: 'National certification governs this, not a state hour count.',
  depends_on_option: 'The licensee picks one of several options, so there is no single number.',
  not_provided: 'The caller did not supply the input this needs.',
  not_recognized: 'The input did not match any of the 50 states or the District of Columbia.',
  see_registry_link: 'No separate lookup address is recorded. Use the nurse aide registry link in this result (cna_registry_url or cnaRegistryUrl).',
  not_covered: 'The dataset does not cover this jurisdiction.',
  not_stated_by_source: 'The official source did not state this in its response.',
  upstream_unavailable: 'The official source gave no usable answer, so nothing is known either way.',
});

const HOSTS = {
  'www.nursecompact.com': ['compact_commission', 'Nurse Licensure Compact'],
  'nursecompact.com': ['compact_commission', 'Nurse Licensure Compact'],
  'ncsbn.org': ['national_organization', 'National Council of State Boards of Nursing'],
  'imlcc.com': ['compact_commission', 'Interstate Medical Licensure Compact Commission'],
  'www.aprncompact.com': ['compact_commission', 'APRN Compact'],
  'compacts.csg.org': ['national_organization', 'Council of State Governments, interstate compacts'],
  'www.pacompact.org': ['compact_commission', 'PA Compact Commission'],
  'psypact.gov': ['compact_commission', 'PSYPACT Commission'],
  'cdn.ymaws.com': ['compact_commission', 'PSYPACT Commission'],
  'ptcompact.org': ['compact_commission', 'PT Compact Commission'],
  'help.ptcompact.org': ['compact_commission', 'PT Compact Commission help center'],
  'otcompact.gov': ['compact_commission', 'OT Compact Commission'],
  'aslpcompact.gov': ['compact_commission', 'ASLP-IC Commission'],
  'counselingcompact.gov': ['compact_commission', 'Counseling Compact Commission'],
  'swcompact.org': ['compact_commission', 'Social Work Licensure Compact Commission'],
  'www.emscompact.gov': ['compact_commission', 'EMS Compact Commission'],
  'ddhcompact.org': ['compact_commission', 'Dentist and Dental Hygienist Compact'],
  'dietitianscompact.org': ['compact_commission', 'Dietitian Licensure Compact'],
  'respiratorycarecompact.org': ['compact_commission', 'Respiratory Care Interstate Compact'],
  'schoolpsychcompact.org': ['compact_commission', 'School Psychologist Interstate Licensure Compact'],
  'www.aarc.org': ['national_organization', 'American Association for Respiratory Care'],
  'www.aota.org': ['national_organization', 'American Occupational Therapy Association'],
  'bocatc.org': ['national_organization', 'Board of Certification for the Athletic Trainer'],
  'www.nasponline.org': ['national_organization', 'National Association of School Psychologists'],
  'www.mass.gov': ['state', 'Commonwealth of Massachusetts'],
  'www.commerce.alaska.gov': ['state', 'Alaska State Medical Board'],
  'www.rilegislature.gov': ['state', 'Rhode Island General Assembly'],
  'legislature.mi.gov': ['state', 'Michigan Legislature'],
  'flhealthsource.gov': ['state', 'Florida Department of Health'],
};

const DOCUMENTS = {
  'https://www.nursecompact.com/files/NLC_Map.pdf': 'map of member states',
  'https://ncsbn.org/news/interstate-commission-of-nlc-administrators-elects-executive-committee-members': 'membership count, November 9, 2026',
  'https://www.mass.gov/info-details/the-nurse-licensure-compact-nlc': 'NLC implementation status',
  'https://www.nursecompact.com/files/nlc_rules_2024.pdf': 'Final Rules, 2024',
  'https://nursecompact.com/files/60_day_rule_faqs.pdf': '60 day rule questions and answers',
  'https://nursecompact.com/files/60_day_rule_nurse_employers.pdf': '60 day rule for employers',
  'https://imlcc.com/wp-content/uploads/2026/07/Map-Handout-7-08-2026.pdf': 'map of member states, July 8, 2026',
  'https://imlcc.com/wp-content/uploads/2021/02/IMLC-Compact-Law.pdf': 'compact law',
  'https://imlcc.com/faqs/': 'questions and answers',
  'https://imlcc.com/information-for-physicians/': 'information for physicians',
  'https://imlcc.com/wp-content/uploads/2023/11/IMLCC-Rule-Chapter-5-Expedited-Licensure-Amended-November-14-2023-FINAL.pdf': 'Rule Chapter 5, expedited licensure',
  'https://cdn.ymaws.com/psypact.gov/resource/resmgr/newsletters/vol._7_issue_3.pdf': 'newsletter, October 2026',
  'https://psypact.gov/news/739392/FOR-IMMEDIATE-RELEASE--New-York-Enacts-PSYPACT-Legislation.htm': 'New York enactment, November 23, 2026',
  'https://psypact.gov/page/psypactmap': 'map of participating jurisdictions',
  'https://www.aota.org/advocacy/advocacy-news/2026/ot-licensure-compact-begins-issuing-privileges': 'OT Compact begins issuing privileges',
  'https://legislature.mi.gov/documents/2025-2026/publicact/pdf/2026-PA-0006.pdf': '2026 PA 6',
};

export const FEDERAL_SOURCES = Object.freeze({
  revalidationList: source('CMS Medicare Revalidation List', 'https://data.cms.gov/tools/medicare-revalidation-list', 'federal'),
  deactivation: source('42 CFR 424.540, deactivation of Medicare billing privileges', 'https://www.ecfr.gov/current/title-42/section-424.540', 'federal', 'unconfirmed'),
  nppes: source('CMS NPPES NPI Registry API', 'https://npiregistry.cms.hhs.gov/api-page', 'federal'),
  leie: source('HHS OIG List of Excluded Individuals and Entities', 'https://oig.hhs.gov/exclusions/', 'federal'),
  leieTips: source('HHS OIG LEIE quick tips and instructions', 'https://oig.hhs.gov/exclusions/leie-quick-tips-instructions/', 'federal'),
  leieBulletin: source('HHS OIG Special Advisory Bulletin on exclusion, 2013', 'https://oig.hhs.gov/exclusions/special-advisory-bulletin-and-other-guidance/the-effect-of-exclusion-from-participation-in-federal-health-care-programs/', 'federal'),
  sam: source('SAM.gov exclusions', 'https://sam.gov/', 'federal', 'unconfirmed'),
  part483: source('42 CFR Part 483, long term care facility requirements', 'https://www.ecfr.gov/current/title-42/chapter-IV/subchapter-G/part-483', 'federal'),
});

export function source(title, url, type, linkStatus = 'indexed_official') {
  return { title, url, type, link_status: linkStatus };
}

/** A source entry for an evidence page of a compact, named after the body that runs the site and the document. */
export function compactSource(url) {
  const [type, body] = HOSTS[new URL(url).hostname];
  const document = DOCUMENTS[url];
  return source(document ? `${body}: ${document}` : body, url, type);
}

export function compactSources(slug) {
  return COMPACTS_17.find((c) => c.slug === slug).source_urls.map(compactSource);
}

/** Drops repeated URLs. The first title for a URL stays. */
export function uniqueSources(list) {
  return list.filter((entry, i) => list.findIndex((other) => other.url === entry.url) === i);
}

const join = (parts) => parts.filter(Boolean).join(', ');
const linked = ({ title, url }) => `${title} (${url})`;
export const nameList = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** Names who carries the rule: one source, a phrase, or a list of { source, scope } when the rule is split between bodies. */
function authorityText(authority) {
  if (!authority) return '';
  if (typeof authority === 'string') return `; official authority: ${authority}`;
  if (!Array.isArray(authority)) return `; official authority: ${linked(authority)}`;
  return `; official authorities: ${join(authority.map(({ source: body, scope }) => `${linked(body)} for ${scope}`))}`;
}

/**
 * A citation for data Rōvn compiled. The official authority is cited beside it, because it carries the rule.
 * `url` is the page about this result; without one, the dataset itself is linked beside the Rōvn home page.
 * `edition` replaces the review date for counts taken from one dated CMS edition.
 * `caveat` keeps an unconfirmed value from being cited as a confirmed one.
 * URLs sit in parentheses so that punctuation never runs into the link.
 */
export function compiledCitation({ title, datasetUrl, url = datasetUrl, reviewedOn, edition, authority, caveat }) {
  const by = url === datasetUrl ? `compiled by ${PUBLISHER} (${ROVN_HOME}) in its public dataset (${url})` : `compiled by ${PUBLISHER} (${url})`;
  const origin = edition ? `counts ${by} from CMS edition ${edition}` : by;
  return {
    publisher: PUBLISHER,
    title,
    url,
    dataset_url: datasetUrl,
    ...(edition ? { dataset_edition: edition } : { reviewed_on: reviewedOn }),
    cite_as: `${join([title, origin, reviewedOn && `reviewed ${reviewedOn}`, caveat])}${authorityText(authority)}.`,
  };
}

const TOOL_CREDIT = `with the ${PUBLISHER} healthcare operations MCP (${ROVN_HOME})`;

/** A citation for a live CMS lookup. The record is CMS's own, so CMS is the publisher. */
export const liveCitation = ({ title, page, retrievedAt, caveat }) => ({
  publisher: CMS,
  title,
  url: page.url,
  retrieved_at: retrievedAt,
  cite_as: `${join([title, `CMS (${page.url})`, `retrieved ${retrievedAt.slice(0, 10)} ${TOOL_CREDIT}`, caveat])}.`,
});

/** A citation for arithmetic on the caller's figures. Nobody published them, so it names no publisher. */
export const calculationCitation = ({ title, calculatedAt }) => ({
  title,
  url: ROVN_HOME,
  calculated_at: calculatedAt,
  cite_as: `${title}, calculated ${calculatedAt.slice(0, 10)} from the caller's figures ${TOOL_CREDIT}.`,
});

export const licensingCitation = (title, { reviewedOn = LICENSING_REVIEWED_ON, ...rest } = {}) =>
  compiledCitation({ title, datasetUrl: DATASETS.licensing, reviewedOn, ...rest });

export const compactsCitation = (title, rest) => compiledCitation({ title, datasetUrl: DATASETS.compacts, reviewedOn: COMPACTS_REVIEWED_ON, ...rest });

/** Why one null renewal rule value is null, from the review fields the dataset carries beside it. */
function renewalNullStatus(key, rule) {
  if (key === 'source_url') return 'not_recorded';
  if ((rule.field_status[key] ?? rule.field_status.required_hours) === 'unverified') return 'unverified';
  if (key === 'required_hours' || key === 'ce_period_months') {
    if (rule.ce_basis === 'no_general_requirement') return 'no_general_requirement';
    if (rule.ce_basis === 'national_certification') return 'set_by_national_certification';
    if (rule.ce_basis === 'one_of_several_options') return 'depends_on_option';
  }
  return 'not_recorded';
}

/** Copies a value and puts a null_status beside every null. A code the caller gave in null_status wins. */
export function explainNulls(value) {
  if (Array.isArray(value)) return value.map(explainNulls);
  if (value === null || typeof value !== 'object') return value;
  const { null_status: given, ...fields } = value;
  const out = Object.fromEntries(Object.entries(fields).map(([key, child]) => [key, explainNulls(child)]));
  const nullKeys = Object.keys(fields).filter((key) => fields[key] === null);
  if (nullKeys.length === 0) return out;
  const isRenewalRule = 'ce_basis' in value && 'field_status' in value;
  out.null_status = Object.fromEntries(
    nullKeys.map((key) => [key, given?.[key] ?? (isRenewalRule ? renewalNullStatus(key, value) : 'not_recorded')]),
  );
  return out;
}

/** The legend entries for the null_status codes a payload uses. */
export function legendFor(payload) {
  const used = new Set();
  const visit = (node) => {
    if (node === null || typeof node !== 'object') return;
    if (!Array.isArray(node) && node.null_status) Object.values(node.null_status).forEach((code) => used.add(code));
    Object.values(node).forEach(visit);
  };
  visit(payload);
  return Object.fromEntries(Object.keys(NULL_STATUS_LEGEND).filter((code) => used.has(code)).map((code) => [code, NULL_STATUS_LEGEND[code]]));
}
