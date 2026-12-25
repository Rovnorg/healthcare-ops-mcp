import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { EXAMPLES_DIR, SYNTHETIC_NPI, exampleResponse } from '../scripts/build-examples.mjs';
import { COMPACTS_17, JURISDICTIONS_51, REVALIDATION_EDITION, REVALIDATION_TOTALS } from '../src/data.mjs';
import { STATE_MEDICAID_EXCLUSIONS } from '../src/checklists.mjs';
import { SUPPORTED_PROTOCOL_VERSIONS } from '../src/server.mjs';
import { TOOL_DEFINITIONS } from '../src/tools.mjs';
import { VERSION } from '../src/version.mjs';
import { validate } from './json-schema.mjs';
import { assertCleanText } from './support.mjs';

// No test may reach the network.
globalThis.fetch = async (url) => assert.fail(`live request to ${url}`);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HOSTED_URL = 'https://rovn.to/api/mcp';
const givesHostedUrl = (text) => (text.match(/https:\/\/[^\s"'`<>()[\]]+/g) ?? []).some((url) => url === HOSTED_URL);
const LOCAL_PATH = '/absolute/path/to/healthcare-ops-mcp/src/server.mjs';
const read = (path) => readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n');
const filesIn = (dir) => readdirSync(join(ROOT, dir)).map((name) => `${dir}/${name}`);
const PAGES = ['README.md', 'SECURITY.md', 'examples/README.md', 'examples/clients/chatgpt.md', ...filesIn('docs')];
const EXAMPLE_FILES = [...filesIn('examples/clients'), ...filesIn('examples/tools')].filter((path) => path.endsWith('.json'));
const TOOL_NAMES = TOOL_DEFINITIONS.map((tool) => tool.name).sort();

const jsonBlocks = (path) => [...read(path).matchAll(/```json\n([\s\S]*?)```/g)].map(([, block]) => JSON.parse(block));
/** The part of a page from one heading to the next heading of the same level. */
const section = (path, title) => {
  const part = read(path).split(/^## /m).find((text) => text.startsWith(`${title}\n`));
  assert.ok(part, `${path} has a section "${title}"`);
  return part;
};
const responseOf = (name) => JSON.parse(read(`examples/tools/${name}.response.json`));

test('every JSON block in the docs and every example file parses', () => {
  const blocks = PAGES.flatMap(jsonBlocks);
  assert.ok(blocks.length >= 10, `${blocks.length} JSON blocks found`);
  for (const path of EXAMPLE_FILES) assert.equal(typeof JSON.parse(read(path)), 'object', path);
});

test('each tool has one example request and one response, and the response equals a fresh run', async () => {
  const expected = TOOL_NAMES.flatMap((name) => [`${name}.request.json`, `${name}.response.json`]);
  assert.deepEqual(readdirSync(EXAMPLES_DIR).sort(), expected.sort());
  for (const { name, inputSchema, outputSchema } of TOOL_DEFINITIONS) {
    const request = JSON.parse(read(`examples/tools/${name}.request.json`));
    assert.equal(request.params.name, name);
    assert.deepEqual(validate(inputSchema, request.params.arguments), [], name);
    const response = responseOf(name);
    assert.deepEqual(response, JSON.parse(JSON.stringify(await exampleResponse(request))), `${name}: run npm run build-examples`);
    assert.equal(response.result.isError, undefined, name);
    assert.deepEqual(validate(outputSchema, response.result.structuredContent), [], name);
  }
});

test('example lookups use only a made up person and an NPI no one can hold', () => {
  assert.match(SYNTHETIC_NPI, /^0{9}\d$/, 'no real NPI starts with 0');
  for (const name of ['lookup_medicare_revalidation', 'lookup_nppes_provider']) {
    const result = responseOf(name).result.structuredContent;
    assert.equal(result.providerName ?? result.legalName, 'SYNTHETIC PERSON', name);
  }
  for (const path of [...EXAMPLE_FILES, ...PAGES]) {
    for (const [digits] of read(path).matchAll(/(?<![\d.])\d{10}(?!\d)/g)) assert.equal(digits, SYNTHETIC_NPI, `${path} shows another NPI`);
  }
});

/** Every value in the part must be in the whole. A shorter list must hold items of the longer one. */
function assertPartOf(part, whole, path) {
  if (Array.isArray(part)) {
    for (const item of part) assert.ok(whole.some((other) => JSON.stringify(other) === JSON.stringify(item)), `${path}: ${JSON.stringify(item)}`);
  } else if (part !== null && typeof part === 'object') {
    for (const [key, value] of Object.entries(part)) assertPartOf(value, whole?.[key], `${path}.${key}`);
  } else assert.equal(part, whole, path);
}

test('the README example is real output', () => {
  const name = 'check_nlc_compact_status';
  const [shown] = jsonBlocks('README.md');
  assert.ok(Object.keys(shown).length > 2);
  assertPartOf(shown, responseOf(name).result.structuredContent, 'README example');
  const args = read('README.md').match(/`(\{"home_state".*?\})`/)[1];
  assert.deepEqual(JSON.parse(args), JSON.parse(read(`examples/tools/${name}.request.json`)).params.arguments);
});

test('the docs name only tools that exist, and the README lists every tool with its arguments', () => {
  for (const path of PAGES) {
    for (const [name] of read(path).matchAll(/\b(lookup|get|check|estimate|ask|compare|discover|query)_[a-z_]+[a-z]\b/g)) assert.ok(TOOL_NAMES.includes(name), `${path} names ${name}`);
  }
  const rows = section('README.md', 'Tools').split('\n').filter((line) => line.startsWith('| `'));
  assert.deepEqual(rows.map((row) => row.match(/^\| `(\w+)`/)[1]).sort(), TOOL_NAMES);
  for (const row of rows) {
    const [, nameCell, , argumentCell] = row.split('|');
    const name = nameCell.replace(/[ `]/g, '');
    const { inputSchema } = TOOL_DEFINITIONS.find((tool) => tool.name === name);
    const shown = [...argumentCell.matchAll(/`(\w+)(\??)`/g)].filter(([, key]) => key !== 'ALL');
    assert.deepEqual(shown.map(([, key]) => key), Object.keys(inputSchema.properties), `${name}: arguments`);
    assert.deepEqual(shown.filter(([, , mark]) => !mark).map(([, key]) => key), inputSchema.required, `${name}: required arguments`);
    for (const kind of ['request', 'response']) assert.ok(row.includes(`(examples/tools/${name}.${kind}.json)`), `${name} links its ${kind}`);
  }
});

const LOCAL = { command: 'node', args: [LOCAL_PATH] };
const CLIENTS = {
  'claude-desktop.local.json': ['Claude Desktop', 'mcpServers', LOCAL],
  'claude-code.local.json': ['Claude Code', 'mcpServers', { type: 'stdio', ...LOCAL }],
  'claude-code.hosted.json': ['Claude Code', 'mcpServers', { type: 'http', url: HOSTED_URL }],
  'cursor.local.json': ['Cursor', 'mcpServers', { type: 'stdio', ...LOCAL }],
  'cursor.hosted.json': ['Cursor', 'mcpServers', { url: HOSTED_URL }],
  'antigravity.local.json': ['Antigravity', 'mcpServers', LOCAL],
  'antigravity.hosted.json': ['Antigravity', 'mcpServers', { serverUrl: HOSTED_URL }],
  'vscode.local.json': ['VS Code', 'servers', { type: 'stdio', ...LOCAL }],
  'vscode.hosted.json': ['VS Code', 'servers', { type: 'http', url: HOSTED_URL }],
};

test('each client file has the keys that client reads, and the guide shows the same settings', () => {
  assert.deepEqual(readdirSync(join(ROOT, 'examples/clients')).sort(), [...Object.keys(CLIENTS), 'chatgpt.md'].sort());
  for (const [file, [client, topKey, entry]] of Object.entries(CLIENTS)) {
    const config = JSON.parse(read(`examples/clients/${file}`));
    assert.deepEqual(config, { [topKey]: { 'rovn-healthcare-ops': entry } }, file);
    const blocks = [...section('docs/clients.md', client).matchAll(/```json\n([\s\S]*?)```/g)].map(([, block]) => JSON.parse(block));
    assert.ok(blocks.some((block) => JSON.stringify(block) === JSON.stringify(config)), `docs/clients.md shows ${file} under ${client}`);
    assert.ok(read('docs/clients.md').includes(`(../examples/clients/${file})`), `docs/clients.md links ${file}`);
  }
  assert.deepEqual(jsonBlocks('README.md')[1], JSON.parse(read('examples/clients/claude-desktop.local.json')), 'README settings');
});

test('ChatGPT is shown the hosted server only, never a local command', () => {
  for (const other of [`${HOSTED_URL}-old`, `https://example.com/?to=${HOSTED_URL}`]) assert.ok(!givesHostedUrl(other), other);
  for (const content of [section('docs/clients.md', 'ChatGPT'), read('examples/clients/chatgpt.md')]) {
    assert.ok(givesHostedUrl(content));
    assert.doesNotMatch(content, /server\.mjs|\bnode\b|"command"|localhost|127\.0\.0\.1/);
  }
});

test('the local settings start this server', { timeout: 20_000 }, async () => {
  const { command, args } = JSON.parse(read('examples/clients/claude-desktop.local.json')).mcpServers['rovn-healthcare-ops'];
  assert.equal(command, 'node');
  const child = spawn(process.execPath, args.map((arg) => arg.replace('/absolute/path/to/healthcare-ops-mcp', ROOT)), { stdio: ['pipe', 'pipe', 'inherit'] });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stdin.end('{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n');
  await new Promise((resolve) => child.on('close', resolve));
  assert.equal(JSON.parse(output).result.tools.length, TOOL_NAMES.length);
});

test('every page that gives the hosted address says it is a separate deployment', () => {
  for (const path of PAGES.filter((page) => givesHostedUrl(read(page)))) assert.match(read(path), /separate deployment/, path);
  assert.match(section('README.md', 'Connect'), /version and tool set may differ from this repository/);
});

const ROVN_PAGES = ['https://rovn.to', HOSTED_URL, 'https://rovn.to/.well-known/mcp.json', 'https://rovn.to/.well-known/agent-card.json', 'https://rovn.to/ai-info'];

test('relative links and their anchors resolve, and web links are https', () => {
  const anchorsOf = (path) => [...readFileSync(path, 'utf8').replaceAll('\r\n', '\n').matchAll(/^#+ (.+)$/gm)].map(([, title]) => title.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/ /g, '-'));
  for (const page of PAGES) {
    for (const [, target] of read(page).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^\w+:/.test(target)) {
        assert.match(target, /^https:\/\//, `${page}: ${target}`);
        if (new URL(target).hostname === 'rovn.to') assert.ok(ROVN_PAGES.includes(target), `${page}: ${target} is not a known rovn.to page`);
        continue;
      }
      const [file, anchor] = target.split('#');
      const path = file ? join(ROOT, dirname(page), file) : join(ROOT, page);
      assert.ok(existsSync(path) && !relative(ROOT, path).startsWith('..'), `${page}: ${target} does not exist`);
      if (anchor) assert.ok(anchorsOf(path).includes(anchor), `${page}: no heading for ${target}`);
    }
  }
  assert.ok(read('README.md').includes('[Rōvn](https://rovn.to)'));
});

test('copy rules hold in every page, example and the citation file', () => {
  for (const path of [...PAGES, ...EXAMPLE_FILES, 'CITATION.cff']) {
    assertCleanText(read(path), path);
    assert.doesNotMatch(read(path), /\bRovn\b/, `${path}: the name is written Rōvn`);
  }
});

test('counts and dates in the docs match the data', () => {
  const count = (list, test) => list.filter(test).length;
  const readme = read('README.md');
  const renewal = JURISDICTIONS_51.flatMap((j) => Object.values(j.renewal_rules).flatMap((rule) => Object.entries(rule.field_status)));
  const open = (field) => count(renewal, ([key, status]) => status === 'unverified' && (!field || key === field));
  const checks = JURISDICTIONS_51.flatMap((j) => j.prestart_checks);
  const medicaid = Object.entries(STATE_MEDICAID_EXCLUSIONS);
  const format = (value) => value.toLocaleString('en-US');
  const posted = (rows) => format(rows.reduce((sum, row) => sum + row.rows_with_posted_due_date, 0));
  for (const phrase of [
    `version ${VERSION}, the ${TOOL_NAMES.length} tools below`,
    `${open()} of ${format(renewal.length)} renewal values: ${open('ce_broker_mandated')} on whether CE Broker is required, ${open('estimated_fee_usd')} fees, ${open('required_hours')} hour counts and ${open('cycle_months')} renewal cycles. Also ${count(JURISDICTIONS_51, (j) => j.np_review_status === 'unverified')} of ${JURISDICTIONS_51.length} nurse practitioner tiers`,
    `${COMPACTS_17.length} compacts | ${count(COMPACTS_17, (c) => c.status_detail.confidence === 'secondary_or_conflicting')} of ${COMPACTS_17.length} rest on secondary or conflicting sources`,
    `${count(checks, (check) => check.confidence === 'secondary_source_only')} of ${checks.length} entries rest on a secondary source`,
    `${REVALIDATION_TOTALS.length} states, CMS edition ${REVALIDATION_EDITION} | Nothing is known here about the other ${50 - REVALIDATION_TOTALS.length} states and DC`,
    `${medicaid.length} states | Only the Texas and New York notes were reviewed`,
    'The pages were not opened live',
  ]) {
    assert.ok(readme.includes(phrase), `README.md should say: ${phrase}`);
  }
  assert.deepEqual(medicaid.filter(([, entry]) => entry.status === 'reviewed').map(([code]) => code).sort(), ['NY', 'TX']);
  const statuses = JURISDICTIONS_51.flatMap((j) => Object.values(j.boards.link_review).map((link) => link.status));
  assert.equal(statuses.includes('live_confirmed'), false, 'README.md says no page was opened live');
  assert.ok(read('docs/citing.md').includes(`${posted(REVALIDATION_TOTALS.filter((row) => row.state === 'TX'))} Texas providers`));
  assert.ok(read('docs/citing.md').includes(`${posted(REVALIDATION_TOTALS)} due dates nationwide`));
  for (const version of SUPPORTED_PROTOCOL_VERSIONS) assert.ok(section('docs/reference.md', 'Protocol').includes(`\`${version}\``), version);
});

test('citations quoted in the docs are what the tools return, and the citation file matches the package', () => {
  const given = TOOL_NAMES.map((name) => responseOf(name).result.structuredContent.citation.cite_as);
  const quoted = PAGES.flatMap((path) => [...read(path).matchAll(/^> (.*\(https:.*\).*)$/gm)].map(([, line]) => line));
  assert.ok(quoted.length >= 4);
  for (const line of quoted) assert.ok(given.includes(line), `no tool returns: ${line}`);
  const cff = read('CITATION.cff');
  assert.ok(cff.includes(`\nversion: "${VERSION}"\n`));
  assert.ok(cff.includes('\nurl: "https://rovn.to"\n'));
});

test('the reference page explains every status code a result can carry', () => {
  const page = read('docs/reference.md');
  const codes = new Set();
  const visit = (schema, key) => {
    if (['confidence', 'lookupStatus', 'link_status', 'npPracticeAuthority', 'field_status'].includes(key)) for (const code of schema.enum ?? schema.additionalProperties?.enum ?? []) if (code) codes.add(code);
    for (const [name, child] of Object.entries(schema.properties ?? {})) visit(child, name);
    if (schema.items) visit(schema.items);
    if (typeof schema.additionalProperties === 'object') visit(schema.additionalProperties);
  };
  for (const tool of TOOL_DEFINITIONS) visit(tool.outputSchema);
  assert.ok(codes.size >= 18, `${codes.size} codes`);
  for (const code of codes) assert.match(page, new RegExp(`\\|[^|\\n]*\`${code}\`[^|\\n]*\\| \\S`), `docs/reference.md explains ${code}`);
});

test('server.json is the registry entry of the hosted server only, and the README says so', () => {
  const entry = JSON.parse(read('server.json'));
  assert.deepEqual(entry.remotes, [{ type: 'streamable-http', url: HOSTED_URL }]);
  assert.equal(entry.packages, undefined);
  assert.ok(entry.description.length <= 100, 'the registry schema allows 100 characters');
  assert.match(read('README.md'), /\[server\.json\]\(server\.json\), describes the hosted server only, so its version is not the version of this repository/);
  assert.equal(JSON.parse(read('package.json')).files.includes('server.json'), false);
});
