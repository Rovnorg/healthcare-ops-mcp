import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
const readJson = (name) => JSON.parse(readFileSync(join(DATA_DIR, name), 'utf8'));

const JURISDICTIONS_DOC = readJson('jurisdictions_51.json');
const COMPACTS_DOC = readJson('compacts_17.json');

export const JURISDICTIONS_51 = Object.freeze(JURISDICTIONS_DOC.jurisdictions);
export const COMPACTS_17 = Object.freeze(COMPACTS_DOC.compacts);
export const LICENSING_REVIEWED_ON = JURISDICTIONS_DOC.last_exported_utc.slice(0, 10);
export const COMPACTS_REVIEWED_ON = COMPACTS_DOC.last_reviewed_utc.slice(0, 10);

const jurisdictionKey = (value) => value.toUpperCase().replace(/[\s.,-]/g, '');
const JURISDICTION_INDEX = new Map(
  JURISDICTIONS_51.flatMap((j) => [j.state_abbr, j.state_name, j.slug].map((name) => [jurisdictionKey(name), j])),
);
JURISDICTION_INDEX.set('WASHINGTONDC', JURISDICTION_INDEX.get('DC'));

/** Finds a jurisdiction by two letter code, full name or slug. Spaces, hyphens, commas and full stops do not matter. */
export function resolveJurisdiction(query) {
  return typeof query === 'string' ? (JURISDICTION_INDEX.get(jurisdictionKey(query)) ?? null) : null;
}

/** Everyday names for the people a compact covers, where the name of the compact does not hold them. */
const COMPACT_ALIASES = {
  nlc: ['rn', 'lpn', 'lvn', 'registered nurse', 'practical nurse', 'licensed practical nurse', 'vocational nurse', 'licensed vocational nurse', 'nursing'],
  imlc: ['md', 'do', 'physician', 'doctor'],
  'aprn-compact': ['np', 'crna', 'cnm', 'cns', 'nurse practitioner', 'nurse anesthetist', 'nurse midwife', 'clinical nurse specialist', 'advanced practice registered nurse'],
  'pa-compact': ['pa c', 'physician assistant', 'physician associate'],
  psypact: ['psychologist'],
  'pt-compact': ['pta', 'physical therapist', 'physical therapist assistant'],
  'ot-compact': ['ota', 'occupational therapist', 'occupational therapy assistant'],
  'aslp-ic': ['slp', 'audiologist', 'speech language pathologist'],
  'counseling-compact': ['lpc', 'counselor', 'professional counselor'],
  'social-work-compact': ['lcsw', 'lmsw', 'social worker'],
  'ems-compact': ['emt', 'aemt', 'paramedic'],
  'respiratory-care-compact': ['rrt', 'respiratory therapist'],
  'podiatric-compact': ['dpm', 'podiatrist'],
};

/** Lower case words separated by single spaces, without a closing "compact". */
const compactKey = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/ compact$/, '');
const COMPACT_INDEX = new Map(
  COMPACTS_17.flatMap((c) => [c.slug, c.code, c.short_name, ...(COMPACT_ALIASES[c.slug] ?? [])].map((name) => [compactKey(name), c])),
);

/** Finds a compact by slug, code, short name or credential, or by whole words of its full name that fit only one compact. */
export function resolveCompact(query) {
  const key = compactKey(query);
  const known = COMPACT_INDEX.get(key);
  if (known) return known;
  if (key.length < 4) return null; // Short fragments sit inside other names: "rn" is in "aprn".
  const partial = COMPACTS_17.filter((c) => ` ${compactKey(c.name)} `.includes(` ${key} `));
  return partial.length === 1 ? partial[0] : null;
}

function readRevalidationTotals(name) {
  const [header, ...lines] = readFileSync(join(DATA_DIR, name), 'utf8').trim().split(/\r?\n/);
  const columns = header.split(',');
  return lines.map((line) => {
    const row = Object.fromEntries(line.split(',').map((value, i) => [columns[i], value]));
    return Object.freeze({
      state: row.state,
      total_medicare_enrollments: Number(row.total_medicare_enrollments),
      posted_revalidation_due_dates: Number(row.posted_revalidation_due_dates),
      tbd_or_unassigned: Number(row.tbd_or_unassigned),
      posted_share_pct: Number(row.posted_share_pct),
      cms_dataset_edition: row.cms_dataset_edition,
    });
  });
}

/** Rows of the CMS revalidation list by state, from one dated edition. CMS lists an enrollment once for every NPI attached to it. */
export const REVALIDATION_TOTALS = Object.freeze(readRevalidationTotals('medicare-revalidation-state-totals-2026-11.csv'));
export const REVALIDATION_EDITION = REVALIDATION_TOTALS[0].cms_dataset_edition;
