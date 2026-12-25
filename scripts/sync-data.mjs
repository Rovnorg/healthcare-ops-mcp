#!/usr/bin/env node
// Refreshes one embedded data file from the public repository it comes from, and records its hash in data/SOURCES.json.
//
//   node scripts/sync-data.mjs --from ../us-healthcare-licensing-directory
//   node scripts/sync-data.mjs --ref main
//   node scripts/sync-data.mjs --file medicare-revalidation-state-totals-2026-11.csv --from ../cms-medicare-revalidation-us
//   node scripts/sync-data.mjs --check
//
// --from <directory>  copy from a local checkout
// --ref <git ref>     download from raw.githubusercontent.com (default: main)
// --file <name>       which file (default: jurisdictions_51.json)
// --check             write nothing; compare every embedded file with its recorded hash
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
const RAW_HOST = 'raw.githubusercontent.com';
export const MAX_BYTES = 4 * 1024 * 1024;

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** The raw GitHub address of a file. Only public github.com repositories of the source list are used. */
export function rawUrl(sourceRepo, sourcePath, ref) {
  const { protocol, hostname, pathname } = new URL(sourceRepo);
  if (protocol !== 'https:' || hostname !== 'github.com') throw new Error(`Not an https GitHub repository: ${sourceRepo}`);
  if (!/^[\w][\w./-]*$/.test(ref) || ref.includes('..')) throw new Error(`Not a valid git ref: ${ref}`);
  const url = new URL(`https://${RAW_HOST}${pathname}/${ref}/${sourcePath}`);
  if (url.hostname !== RAW_HOST) throw new Error(`Refusing host ${url.hostname}`);
  return url;
}

export async function download(url, fetchImpl = fetch, maxBytes = MAX_BYTES) {
  if (url.protocol !== 'https:' || url.hostname !== RAW_HOST) throw new Error(`Refusing ${url.origin}: only https://${RAW_HOST} is allowed`);
  const res = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > maxBytes) throw new Error(`${url} is larger than ${maxBytes} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Refuses a file the server cannot read. `schemaVersion` is the version recorded for the embedded copy. */
export function checkContent(name, bytes, schemaVersion) {
  if (bytes.length > MAX_BYTES) throw new Error(`${name} is larger than ${MAX_BYTES} bytes`);
  if (name.endsWith('.csv')) {
    const header = bytes.toString('utf8').split(/\r?\n/, 1)[0];
    const expected = 'state,total_medicare_enrollments,posted_revalidation_due_dates,tbd_or_unassigned,posted_share_pct,cms_dataset_edition';
    if (header !== expected) throw new Error(`${name} has an unexpected header: ${header.slice(0, 200)}`);
    return;
  }
  const doc = JSON.parse(bytes.toString('utf8'));
  const major = (version) => String(version).split('.')[0];
  if (major(doc.schema_version) !== major(schemaVersion)) {
    throw new Error(`${name} has schema_version ${doc.schema_version}; this server reads ${major(schemaVersion)}.x`);
  }
  if (doc.jurisdictions?.length !== 51 || doc.jurisdiction_count !== 51) throw new Error(`${name} does not hold 51 jurisdictions`);
}

function writeAtomically(path, content) {
  writeFileSync(`${path}.tmp`, content);
  renameSync(`${path}.tmp`, path);
}

async function main() {
  const { values } = parseArgs({
    options: {
      from: { type: 'string' },
      ref: { type: 'string', default: 'main' },
      file: { type: 'string', default: 'jurisdictions_51.json' },
      check: { type: 'boolean', default: false },
    },
  });
  const sourcesPath = join(DATA_DIR, 'SOURCES.json');
  const sources = JSON.parse(readFileSync(sourcesPath, 'utf8'));

  if (values.check) {
    for (const entry of sources.files) {
      const actual = sha256(readFileSync(join(DATA_DIR, entry.file)));
      const same = actual === entry.sha256;
      console.log(`${same ? 'ok  ' : 'FAIL'} ${actual}  ${entry.file}`);
      if (!same) process.exitCode = 1;
    }
    return;
  }

  const entry = sources.files.find(({ file }) => file === values.file);
  if (!entry) throw new Error(`Unknown file ${values.file}. Known: ${sources.files.map(({ file }) => file).join(', ')}`);
  if (entry.maintained_here) throw new Error(`${entry.file} is maintained in this repository. Edit it, then update its sha256 in SOURCES.json.`);
  const bytes = values.from
    ? readFileSync(resolve(values.from, entry.source_path))
    : await download(rawUrl(entry.source_repo, entry.source_path, values.ref));
  checkContent(entry.file, bytes, entry.schema_version);

  const hash = sha256(bytes);
  const changed = hash !== entry.sha256;
  writeAtomically(join(DATA_DIR, entry.file), bytes);
  entry.sha256 = hash;
  entry.bytes = bytes.length;
  if (changed) entry.synced_on = new Date().toISOString().slice(0, 10);
  if (entry.file.endsWith('.json')) entry.schema_version = JSON.parse(bytes.toString('utf8')).schema_version;
  writeAtomically(sourcesPath, `${JSON.stringify(sources, null, 2)}\n`);
  console.log(`${hash}  data/${entry.file} (${changed ? 'updated' : 'unchanged'})`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
