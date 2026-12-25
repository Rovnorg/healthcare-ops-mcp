import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOOL_DEFINITIONS, callTool } from '../src/tools.mjs';
import { CMS, DATASETS, NULL_STATUS_LEGEND } from '../src/provenance.mjs';
import { validate } from './json-schema.mjs';

export const readData = (name) => readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8');

/** A stand-in for the CMS services. `cms` is the row list and `nppes` the NPPES reply; null means the service is down. */
export function mockUpstream({ cms = [], nppes = { results: [] } } = {}) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    const body = new URL(url).hostname === 'data.cms.gov' ? cms : nppes;
    if (body === null) throw new Error('connection refused');
    return { ok: true, status: 200, json: async () => body };
  };
  return { fetchImpl, calls };
}

// Synthetic records. No real provider is described.
export const SYNTHETIC_ROW = {
  'Enrollment ID': 'I00000000000001',
  'National Provider Identifier': '1234567893',
  'First Name': 'SYNTHETIC',
  'Last Name': 'PERSON',
  'Enrollment State Code': 'TX',
  'Provider Type Text': 'Non-DME Part B',
  'Enrollment Specialty': 'Family Practice',
  'Revalidation Due Date': '2027-03-31',
  'Adjusted Due Date': '',
  'Individual Total Reassign To': '1',
  'Receiving Benefits Reassignment': '0',
};
export const SYNTHETIC_NPPES = {
  results: [
    {
      number: '1234567893',
      enumeration_type: 'NPI-1',
      basic: { first_name: 'SYNTHETIC', last_name: 'PERSON', status: 'A' },
      addresses: [{ address_purpose: 'LOCATION', state: 'TX' }],
      taxonomies: [{ primary: true, desc: 'Family Medicine' }],
      other_names: [{ first_name: 'SYNTHETIC', last_name: 'FORMER' }],
    },
  ],
};

const embedded = ['jurisdictions_51.json', 'compacts_17.json'].map(readData).join('\n');
const ROVN_PAGES = new Set([...embedded.match(/https:\/\/rovn\.to\/[^"\s]+/g), 'https://rovn.to/research/medicare-revalidation']);
/** The date fields each kind of citation carries: exactly one of them. */
const CITATION_DATES = ['reviewed_on', 'dataset_edition', 'retrieved_at', 'calculated_at'];

/** Wording rules for anything a person or an assistant reads. */
export function assertCleanText(content, where) {
  const banned = [
    [/[\u2013\u2014]/, 'an en or em dash'],
    [/\b(free|forever)\b/i, 'a banned word'],
    [/verified by r[oō]vn|checked at the source/i, 'a claim of verification'],
    [/rovnorg\/(?!(healthcare-ops-mcp|us-healthcare-licensing-directory|cms-medicare-revalidation-us)\b)/i, 'a repository that is not public'],
    [/\/pull\/\d|\/issues\/\d|(^|[^\w/&])#\d{2,}|\bcrates\//i, 'an internal reference'],
  ];
  for (const [pattern, what] of banned) {
    const at = content.search(pattern);
    assert.equal(at, -1, `${where} contains ${what}: ${content.slice(Math.max(0, at - 40), at + 40)}`);
  }
}

function assertNullsExplained(node, legend, where) {
  if (Array.isArray(node)) return node.forEach((item, i) => assertNullsExplained(item, legend, `${where}[${i}]`));
  if (node === null || typeof node !== 'object') return undefined;
  const nullKeys = Object.keys(node).filter((key) => node[key] === null).sort();
  assert.deepEqual(Object.keys(node.null_status ?? {}).sort(), nullKeys, `${where}: null_status must cover the null fields exactly`);
  for (const code of Object.values(node.null_status ?? {})) assert.equal(legend[code], NULL_STATUS_LEGEND[code] ?? 'no such code', `${where}: ${code}`);
  return Object.entries(node).forEach(([key, child]) => assertNullsExplained(child, legend, `${where}.${key}`));
}

function assertProvenance(result, where) {
  const { citation, sources } = result;
  const dates = CITATION_DATES.filter((key) => citation[key]);
  assert.equal(dates.length, 1, `${where}: one date`);
  if (dates[0] === 'retrieved_at') {
    assert.equal(citation.publisher, CMS, `${where}: a live lookup is a CMS record`);
    assert.ok(sources.some((s) => s.url === citation.url && s.type === 'federal'), `${where}: a live lookup links CMS`);
  } else if (dates[0] === 'calculated_at') {
    assert.equal('publisher' in citation, false, `${where}: nobody published the caller's own figures`);
  } else {
    assert.equal(citation.publisher, 'Rōvn', where);
    assert.ok(Object.values(DATASETS).includes(citation.dataset_url), `${where}: names a public dataset`);
    assert.ok(citation.url === citation.dataset_url || ROVN_PAGES.has(citation.url), `${where}: ${citation.url} is neither the dataset nor a known page about it`);
    // With no entry recorded there is no rule to credit to anyone.
    assert.match(citation.cite_as, result.coverage_status === 'no_records' ? /no entry recorded, list not complete\.$/ : /; official authorit(y|ies): /, `${where}: cite_as names who carries the rule`);
  }
  assert.ok(citation.cite_as.includes(`(${citation.url})`), `${where}: cite_as links the page`);
  assert.match(citation.cite_as, /\(https:\/\/rovn\.to[/)]/, `${where}: cite_as links Rōvn`);
  assert.ok(citation.cite_as.includes(citation[dates[0]].slice(0, 10)), `${where}: cite_as gives the date`);
  assert.match(citation.cite_as, /^[^\n]+\.$/, `${where}: cite_as is one sentence`);
  assert.equal(new Set(sources.map((s) => s.url)).size, sources.length, `${where}: no source twice`);
  for (const { url } of sources) assert.notEqual(new URL(url).hostname, 'rovn.to', `${where}: sources are official pages`);
}

/** Calls a tool and checks the contract every result keeps: schema, provenance, explained nulls and wording. */
export async function callChecked(name, args, options = {}) {
  const where = `${name} ${JSON.stringify(args)}`;
  const response = await callTool(name, args, options);
  const result = response.structuredContent;
  const { outputSchema } = TOOL_DEFINITIONS.find((tool) => tool.name === name);
  assert.deepEqual(validate(outputSchema, result), [], where);
  assert.deepEqual(JSON.parse(response.content[0].text), result, `${where}: text and structured content agree`);
  assertCleanText(response.content[0].text, where);
  if (response.isError) {
    assert.deepEqual(Object.keys(result), ['error'], where);
    return response;
  }
  assertProvenance(result, where);
  assertNullsExplained(result, result.status_legend, where);
  return response;
}

export const resultOf = async (name, args, options) => (await callChecked(name, args, options)).structuredContent;
