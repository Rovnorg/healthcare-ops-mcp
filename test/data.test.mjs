import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MAX_BYTES, checkContent, download, rawUrl, sha256 } from '../scripts/sync-data.mjs';
import { COMPACTS_17, JURISDICTIONS_51, REVALIDATION_TOTALS } from '../src/data.mjs';
import { PRESTART_KINDS } from '../src/definitions.mjs';
import { assertCleanText, readData } from './support.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SOURCES = JSON.parse(readData('SOURCES.json'));
const compact = (slug) => COMPACTS_17.find((c) => c.slug === slug);
const codesWhere = (matches) => JURISDICTIONS_51.filter(matches).map((j) => j.state_abbr);

test('every embedded file matches the hash and size recorded for it, and names a public source', () => {
  assert.deepEqual(SOURCES.files.map((entry) => entry.file).sort(), ['compacts_17.json', 'jurisdictions_51.json', 'medicare-revalidation-state-totals-2026-11.csv']);
  for (const entry of SOURCES.files) {
    const bytes = readFileSync(join(ROOT, 'data', entry.file));
    assert.equal(sha256(bytes), entry.sha256, `${entry.file} differs from SOURCES.json. Run scripts/sync-data.mjs or record the new hash.`);
    assert.equal(bytes.length, entry.bytes);
    assert.match(entry.source_repo, /^https:\/\/github\.com\/Rovnorg\/(us-healthcare-licensing-directory|cms-medicare-revalidation-us|healthcare-ops-mcp)$/);
    assert.ok(entry.license);
    assertCleanText(bytes.toString('utf8'), entry.file);
  }
  assertCleanText(readData('SOURCES.json'), 'SOURCES.json');
});

test('the licensing data holds 51 reviewed jurisdictions and no old verification claims', () => {
  const doc = JSON.parse(readData('jurisdictions_51.json'));
  assert.equal(doc.schema_version.split('.')[0], '2');
  assert.equal(doc.jurisdiction_count, 51);
  assert.equal(new Set(codesWhere(() => true)).size, 51);
  assert.doesNotMatch(readData('jurisdictions_51.json'), /last_verified_utc|source_commits/);
  for (const j of JURISDICTIONS_51) {
    assert.deepEqual(Object.keys(j.renewal_rules).sort(), ['CRNA', 'DO', 'MD', 'NP', 'PA', 'RN'], j.state_abbr);
    for (const check of j.prestart_checks) assert.ok(PRESTART_KINDS.includes(check.kind), `${j.state_abbr} ${check.kind}`);
  }
});

test('compact flags in the licensing data agree with their status and with the compact file', () => {
  for (const { state_abbr, compacts } of JURISDICTIONS_51) {
    assert.equal(compacts.nlc, compacts.nlc_status === 'NLC Compact', state_abbr);
    assert.equal(compacts.imlc, ['member_spl_and_issuing', 'member_issuing_not_spl'].includes(compacts.imlc_status), state_abbr);
    assert.equal(compacts.pt_compact, compacts.pt_compact_status === 'issuing', state_abbr);
  }
  const implementing = (slug) => compact(slug).status_detail.in_implementation.map((entry) => entry.jurisdiction);

  assert.equal(compact('nlc').status_detail.operational_count, codesWhere((j) => j.compacts.nlc).length);
  assert.deepEqual(implementing('nlc').filter((code) => !['GU', 'VI'].includes(code)), codesWhere((j) => /^Enacted/.test(j.compacts.nlc_status)));

  const guam = 1; // Guam takes part in the IMLC and is not one of the 51.
  assert.equal(compact('imlc').status_detail.operational_count, codesWhere((j) => j.compacts.imlc).length + guam);
  assert.equal(compact('imlc').status_detail.enacted_count, codesWhere((j) => j.compacts.imlc_status !== 'not_member').length + guam);
  assert.deepEqual(implementing('imlc'), codesWhere((j) => j.compacts.imlc_status === 'enacted_implementation_in_process'));

  assert.equal(compact('pt-compact').status_detail.operational_count, codesWhere((j) => j.compacts.pt_compact).length);
  assert.deepEqual(implementing('pt-compact'), codesWhere((j) => j.compacts.pt_compact_status === 'enacted_not_issuing'));
});

test('each compact has a review date, official sources and counts that add up', () => {
  assert.equal(COMPACTS_17.length, 17);
  assert.doesNotMatch(readData('compacts_17.json'), /last_verified/);
  for (const c of COMPACTS_17) {
    const { status_detail: detail } = c;
    assert.match(c.reviewed_on, /^\d{4}-\d{2}-\d{2}$/, c.slug);
    assert.ok(c.source_urls.length > 0 && c.source_urls.every((url) => url.startsWith('https://')), c.slug);
    assert.ok(detail.note, c.slug);
    if (detail.operational_count === null) assert.ok(detail.null_status.operational_count, c.slug);
    else assert.ok(detail.operational_count <= detail.enacted_count, c.slug);
    if (detail.operational_states) assert.equal(detail.operational_states.length, detail.operational_count, c.slug);
    if (detail.enacted_states) assert.equal(detail.enacted_states.length, detail.enacted_count, c.slug);
    const issuing = ['operational', 'partly_operational'].includes(detail.stage);
    assert.equal(issuing, detail.operational_count > 0, `${c.slug}: stage fits the count`);
  }
});

test('revalidation rows add up', () => {
  for (const row of REVALIDATION_TOTALS) {
    assert.equal(row.posted_revalidation_due_dates + row.tbd_or_unassigned, row.total_medicare_enrollments, row.state);
    assert.ok(Math.abs((row.posted_revalidation_due_dates / row.total_medicare_enrollments) * 100 - row.posted_share_pct) <= 0.051, row.state);
  }
  assert.equal(new Set(REVALIDATION_TOTALS.map((row) => row.cms_dataset_edition)).size, 1);
});

test('the sync script only downloads from raw.githubusercontent.com over https, under a size cap', async () => {
  const repo = 'https://github.com/Rovnorg/us-healthcare-licensing-directory';
  const url = rawUrl(repo, 'data/jurisdictions_51.json', 'main');
  assert.equal(url.href, 'https://raw.githubusercontent.com/Rovnorg/us-healthcare-licensing-directory/main/data/jurisdictions_51.json');
  assert.throws(() => rawUrl('https://example.com/a/b', 'x', 'main'), /Not an https GitHub repository/);
  assert.throws(() => rawUrl('http://github.com/a/b', 'x', 'main'), /Not an https GitHub repository/);
  assert.throws(() => rawUrl(repo, 'x', '../../evil'), /Not a valid git ref/);

  const answer = (chunks, ok = true) => async () => ({ ok, status: ok ? 200 : 404, body: (async function* body() { yield* chunks; })() });
  assert.equal((await download(url, answer([Buffer.from('ab'), Buffer.from('c')]))).toString(), 'abc');
  await assert.rejects(download(url, answer([Buffer.alloc(6), Buffer.alloc(6)]), 10), /larger than 10 bytes/);
  await assert.rejects(download(url, answer([], false)), /answered 404/);
  await assert.rejects(download(new URL('https://example.com/x'), answer([])), /Refusing/);
  await assert.rejects(download(new URL('http://raw.githubusercontent.com/x'), answer([])), /Refusing/);
});

test('the sync script refuses content the server cannot read', () => {
  const doc = JSON.parse(readData('jurisdictions_51.json'));
  const check = (value) => checkContent('jurisdictions_51.json', Buffer.from(JSON.stringify(value)), '2.0.0');
  assert.doesNotThrow(() => check({ ...doc, schema_version: '2.4.0' }));
  assert.throws(() => check({ ...doc, schema_version: '1.0.0' }), /schema_version 1.0.0/);
  assert.throws(() => check({ ...doc, jurisdictions: doc.jurisdictions.slice(1) }), /51 jurisdictions/);
  assert.throws(() => checkContent('a.csv', Buffer.from('npi,name\n'), undefined), /unexpected header/);
  assert.throws(() => checkContent('a.csv', Buffer.alloc(MAX_BYTES + 1), undefined), /larger than/);
});

test('the sync script copies from a checkout, records the hash and detects later edits', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-sync-'));
  const run = (...args) => spawnSync(process.execPath, [join(dir, 'scripts', 'sync-data.mjs'), ...args], { encoding: 'utf8' });
  try {
    cpSync(join(ROOT, 'data'), join(dir, 'data'), { recursive: true });
    cpSync(join(ROOT, 'scripts'), join(dir, 'scripts'), { recursive: true });
    mkdirSync(join(dir, 'checkout', 'data'), { recursive: true });
    const changed = JSON.stringify({ ...JSON.parse(readData('jurisdictions_51.json')), notice: 'changed' });
    writeFileSync(join(dir, 'checkout', 'data', 'jurisdictions_51.json'), changed);

    const synced = run('--from', join(dir, 'checkout'));
    assert.equal(synced.status, 0, synced.stderr);
    assert.ok(synced.stdout.startsWith(sha256(changed)), 'prints the hash');
    assert.equal(readFileSync(join(dir, 'data', 'jurisdictions_51.json'), 'utf8'), changed);
    assert.equal(run('--check').status, 0);

    writeFileSync(join(dir, 'data', 'jurisdictions_51.json'), `${changed} `);
    const check = run('--check');
    assert.equal(check.status, 1);
    assert.match(check.stdout, /FAIL \w+ {2}jurisdictions_51\.json/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
