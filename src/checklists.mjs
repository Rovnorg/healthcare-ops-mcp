// Reference text that is not in a dataset: exclusion screening and skilled nursing facility onboarding.
// The federal points were reviewed on CHECKLISTS_REVIEWED_ON against official pages in a search index.
import { source } from './provenance.mjs';

export const CHECKLISTS_REVIEWED_ON = '2026-12-25';

export const FEDERAL_EXCLUSION_SOURCES = [
  {
    source: 'HHS OIG LEIE',
    url: 'https://exclusions.oig.hhs.gov/',
    cadence:
      'Before hire, then monthly, for employees, contractors, ordering or referring clinicians and vendors. No federal rule sets a frequency. OIG updates the list monthly and says monthly screening best limits overpayment and penalty risk.',
  },
  {
    source: 'SAM.gov Exclusions',
    url: 'https://sam.gov/',
    cadence: 'Before hire, then monthly, for federal procurement and nonprocurement debarments.',
  },
];

export const MATCHING_DISCIPLINE = [
  'Screen the exact legal name and every prior, maiden or alternate name, including the other names in NPPES.',
  'Confirm a possible match in the OIG online search with the SSN or EIN. The downloadable OIG file holds neither, so it cannot confirm a match. Never send an SSN to this tool.',
  'Treat SAM.gov federal debarment and state Medicaid exclusion lists as independent checks. A clear SAM.gov check never clears or substitutes for a fresh state Medicaid check, and a state Medicaid sanction must not be conflated with SAM.gov.',
  'Keep a dated record of each search and of how each possible match was resolved.',
];

const besideFederal = 'alongside the HHS OIG LEIE and SAM.gov.';

export const STATE_MEDICAID_EXCLUSIONS = Object.freeze({
  TX: {
    status: 'reviewed',
    note: `Check the Texas HHSC OIG exclusion list monthly ${besideFederal}`,
    source: source('Texas HHSC OIG Exclusion Database', 'https://oig.hhs.texas.gov/exclusions', 'state'),
  },
  NY: {
    status: 'reviewed',
    note: `Check the New York OMIG Medicaid exclusion list ${besideFederal} OMIG recommends at least every 30 days.`,
    source: source('New York OMIG Medicaid Exclusions', 'https://omig.ny.gov/medicaid-fraud/medicaid-exclusions', 'state'),
  },
  FL: { status: 'not_reviewed', note: `Check the Florida AHCA Medicaid sanctioned provider list and the Care Provider Background Screening Clearinghouse (Fla. Stat. 435.12) ${besideFederal}` },
  CA: { status: 'not_reviewed', note: `Check the California DHCS Medi-Cal Suspended and Ineligible Provider List ${besideFederal}` },
  PA: { status: 'not_reviewed', note: `Check the Pennsylvania DHS Medicheck list ${besideFederal}` },
  GA: { status: 'not_reviewed', note: `Check Georgia DCH Medicaid exclusion notices ${besideFederal}` },
  OH: { status: 'not_reviewed', note: `Check the Ohio Department of Medicaid excluded provider list ${besideFederal}` },
  IL: { status: 'not_reviewed', note: `Check the Illinois HFS OIG Sanctions List ${besideFederal}` },
  MI: { status: 'not_reviewed', note: `Check the Michigan MDHHS Sanctioned Provider List ${besideFederal}` },
  NJ: { status: 'not_reviewed', note: `Check the New Jersey Office of the State Comptroller Medicaid Fraud Division debarment list ${besideFederal}` },
  MA: { status: 'not_reviewed', note: `Check the MassHealth suspended and excluded provider list ${besideFederal}` },
  NC: { status: 'not_reviewed', note: `Check the North Carolina DHHS Medicaid excluded provider list ${besideFederal}` },
  VA: { status: 'not_reviewed', note: `Check the Virginia DMAS excluded provider list ${besideFederal}` },
  TN: { status: 'not_reviewed', note: `Check the TennCare terminated provider list ${besideFederal}` },
  AZ: { status: 'not_reviewed', note: `Check the Arizona AHCCCS excluded provider list ${besideFederal}` },
});

export const GENERAL_STATE_MEDICAID_NOTE =
  'Also screen the excluded provider list of the Medicaid agency in every state where the organization bills Medicaid.';

export const SNF_REFERENCES = [
  '42 CFR 483.12 (Freedom from abuse, neglect, and exploitation)',
  '42 CFR 483.35 (Nursing services, including nurse aide registry checks)',
  '42 CFR 483.156 (Registry of nurse aides)',
];

const NURSE_CHECK = 'in Nursys or with the state board of nursing, and note whether it is multistate or single state.';

export const SNF_ROLE_CHECKS = {
  cna: 'Before the first shift, check the nurse aide registry of every state likely to hold information on the person. Confirm active certification and no finding of abuse, neglect, exploitation or misappropriation (42 CFR 483.12, 483.35 and 483.156).',
  lpn: `Check for an active LPN or VN license ${NURSE_CHECK}`,
  rn: `Check for an active RN license ${NURSE_CHECK}`,
  md_app:
    'Check the state medical, APRN or PA license, DEA registration, board certification, an NPDB query, any collaborative or supervision agreement, and Medicare and Medicaid enrollment.',
};

export const SNF_SHARED_TRACKS = {
  track2_federal_and_state_exclusions: [
    'Screen the HHS OIG LEIE and SAM.gov before the first shift and monthly after that.',
    'Screen the state Medicaid excluded provider list independently of SAM.gov and the HHS OIG LEIE.',
  ],
  track3_employer_fresh_checks: [
    'Run the state and FBI criminal background check the state requires. A check made for an earlier employer cannot be reused where state law prohibits it.',
    'Run a pre-employment drug screen where facility policy or state rule requires one.',
    'Check references and prior employers.',
  ],
  track4_occupational_health_and_orientation: [
    'Collect tuberculosis screening and the immunizations or titers the facility requires. Earlier records can count while they are still valid.',
    'Complete facility orientation on abuse prevention, infection control and the health record system.',
  ],
};

export const SNF_BASIS =
  'The registry and abuse finding checks come from the federal rules listed. The other items are common practice; state rule and facility policy decide what is required.';
