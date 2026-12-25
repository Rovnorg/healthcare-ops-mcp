import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import readline from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MAX_BATCH_MESSAGES, MCP_PROTOCOL_VERSION, SERVER_INFO, SUPPORTED_PROTOCOL_VERSIONS, createHttpServer, handleJsonRpc } from '../src/server.mjs';
import { TOOL_DEFINITIONS } from '../src/tools.mjs';
import { validate } from './json-schema.mjs';
import { SYNTHETIC_NPPES, assertCleanText, mockUpstream } from './support.mjs';

const SERVER = fileURLToPath(new URL('../src/server.mjs', import.meta.url));
const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });
const initialize = (protocolVersion) => request(1, 'initialize', { protocolVersion, capabilities: {}, clientInfo: { name: 'test', version: '1' } });
const nlcCall = request(3, 'tools/call', { name: 'check_nlc_compact_status', arguments: { home_state: 'GA', work_state: 'MA' } });

test('the server version matches package.json', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(SERVER_INFO.version, pkg.version);
  assert.equal(pkg.dependencies, undefined, 'no runtime dependencies');
});

test('initialize answers with the requested protocol version, or the newest supported one', async () => {
  assert.deepEqual(SUPPORTED_PROTOCOL_VERSIONS, ['2025-03-26', '2025-06-18', '2025-11-25']);
  for (const version of SUPPORTED_PROTOCOL_VERSIONS) {
    const { result } = await handleJsonRpc(initialize(version));
    assert.equal(result.protocolVersion, version);
    assert.deepEqual(result.capabilities, { tools: {} });
    assert.equal(result.serverInfo.name, 'to.rovn/healthcare-ops-mcp');
    assertCleanText(JSON.stringify(result), 'initialize');
  }
  for (const version of ['2024-11-05', '2026-07-28', '', undefined]) {
    assert.equal((await handleJsonRpc(initialize(version))).result.protocolVersion, '2025-11-25');
  }
});

test('JSON-RPC envelopes: notifications and responses get no answer, bad ones get the right error', async () => {
  const code = async (message) => (await handleJsonRpc(message)).error.code;
  assert.equal(await handleJsonRpc({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  assert.equal(await handleJsonRpc({ jsonrpc: '2.0', method: 'tools/list' }), null);
  assert.equal(await handleJsonRpc({ jsonrpc: '2.0', id: 9, result: {} }), null);
  assert.equal(await code({ id: 1, method: 'ping' }), -32600);
  assert.equal(await code({ jsonrpc: '2.0', id: 1 }), -32600);
  assert.equal(await code({ jsonrpc: '2.0', id: null, method: 'ping' }), -32600);
  assert.equal(await code(null), -32600);
  // The MCP schema allows only a string or a number as an id, so an error without a readable id has none.
  for (const message of [null, { jsonrpc: '2.0', id: null, method: 'ping' }, { jsonrpc: '2.0', id: 1.5 }]) assert.equal('id' in (await handleJsonRpc(message)), false);
  assert.equal((await handleJsonRpc({ jsonrpc: '2.0', id: 1 })).id, 1);
  // Clients of the 2026-07-28 revision probe with server/discover and fall back to initialize on this error.
  assert.equal(await code(request(1, 'server/discover')), -32601);
  assert.equal(await code(request(1, 'tools/call', { name: 'no_such_tool' })), -32602);
  assert.equal(await code(request(1, 'tools/call', { name: 'constructor' })), -32602);
  assert.equal(await code(request(1, 'tools/call')), -32602);
});

test('a bad argument is a tool result with isError, and an unexpected failure hides its details', async () => {
  const bad = await handleJsonRpc(request(1, 'tools/call', { name: 'lookup_nppes_provider', arguments: { npi: 'x' } }));
  assert.equal(bad.result.isError, true);
  const write = process.stderr.write;
  process.stderr.write = () => true;
  try {
    const broken = async () => ({ ok: true, status: 200, json: async () => ({ results: [{ number: '1234567893', basic: null, addresses: [{ get state() { throw new Error('secret detail'); } }] }] }) });
    const failed = await handleJsonRpc(request(2, 'tools/call', { name: 'lookup_nppes_provider', arguments: { npi: '1234567893' } }), { fetchImpl: broken });
    assert.deepEqual(failed.error, { code: -32603, message: 'Internal error' });
  } finally {
    process.stderr.write = write;
  }
});

/** Starts the real server and talks to it over stdio. */
async function overStdio(path, messages, answersExpected) {
  const child = spawn(process.execPath, [path], { stdio: ['pipe', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (chunk) => (stderr += chunk));
  const answers = [];
  const lines = readline.createInterface({ input: child.stdout });
  const done = new Promise((resolve, reject) => {
    lines.on('line', (line) => {
      answers.push(JSON.parse(line));
      const next = messages[answers.length];
      if (next !== undefined) child.stdin.write(`${typeof next === 'string' ? next : JSON.stringify(next)}\n`);
      if (answers.length === answersExpected) child.stdin.end();
    });
    child.on('error', reject);
    child.on('exit', resolve);
  });
  child.stdin.write(`${JSON.stringify(messages[0])}\n`);
  const exitCode = await done;
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
  return answers;
}

test('stdio end to end: initialize, list, call, parse error, clean exit', { timeout: 20_000 }, async () => {
  const notifyThenList = `${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n${JSON.stringify(request(2, 'tools/list'))}`;
  const [init, list, call, parseError] = await overStdio(SERVER, [initialize('2025-06-18'), notifyThenList, nlcCall, '{not json'], 4);
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.deepEqual(list.result.tools, JSON.parse(JSON.stringify(TOOL_DEFINITIONS)));
  const { outputSchema } = list.result.tools.find((tool) => tool.name === 'check_nlc_compact_status');
  assert.deepEqual(validate(outputSchema, call.result.structuredContent), []);
  assert.equal(call.result.structuredContent.compactSituation, 'work_state_enacted_not_implemented');
  assert.deepEqual(['id' in parseError, parseError.error.code], [false, -32700]);
});

test('stdio takes a batch only under the 2025-03-26 revision', { timeout: 20_000 }, async () => {
  const batch = [request(4, 'ping'), { jsonrpc: '2.0', method: 'notifications/initialized' }, request(5, 'ping')];
  const [, accepted] = await overStdio(SERVER, [initialize('2025-03-26'), batch], 2);
  assert.deepEqual(accepted.map((answer) => answer.id), [4, 5]);
  const [, refused] = await overStdio(SERVER, [initialize('2025-11-25'), batch], 2);
  assert.equal(refused.error.code, -32600);
});

test('the server starts through a symbolic link, as npm runs it', { skip: process.platform === 'win32', timeout: 20_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-'));
  try {
    symlinkSync(SERVER, join(dir, 'rovn-healthcare-ops-mcp'));
    const [answer] = await overStdio(join(dir, 'rovn-healthcare-ops-mcp'), [request(1, 'ping')], 1);
    assert.deepEqual(answer, { jsonrpc: '2.0', id: 1, result: {} });
  } finally {
    rmSync(dir, { recursive: true });
  }
});

/** One HTTP request with full control of the headers, Host included. */
function send(port, { method = 'POST', path = '/mcp', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers } }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data ? JSON.parse(data) : null }));
    });
    req.on('error', reject);
    req.end(body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body));
  });
}

async function withServer(options, run) {
  const server = createHttpServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await run(server.address().port);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

test('HTTP end to end: the started process answers and refuses hostile callers', { timeout: 20_000 }, async () => {
  const child = spawn(process.execPath, [SERVER, '--http', '0'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const port = await new Promise((resolve, reject) => {
      child.stderr.on('data', (chunk) => {
        const match = /http:\/\/127\.0\.0\.1:(\d+)\/mcp/.exec(chunk);
        if (match) resolve(Number(match[1]));
      });
      child.on('exit', () => reject(new Error('server exited')));
    });
    const health = await send(port, { method: 'GET', path: '/healthz' });
    assert.deepEqual([health.status, health.body.ok, health.body.tools, health.body.compactTools], [200, true, TOOL_DEFINITIONS.length, 2]);

    const init = await send(port, { body: initialize('2025-11-25') });
    assert.deepEqual([init.status, init.body.result.protocolVersion], [200, '2025-11-25']);
    const headers = { 'MCP-Protocol-Version': '2025-11-25', Accept: 'application/json, text/event-stream' };
    const ready = await send(port, { headers, body: { jsonrpc: '2.0', method: 'notifications/initialized' } });
    assert.deepEqual([ready.status, ready.body], [202, null]);
    const call = await send(port, { headers, body: nlcCall });
    assert.equal(call.status, 200);
    assert.match(call.headers['content-type'], /^application\/json/);
    assert.equal(call.body.result.structuredContent.workState.code, 'MA');

    // A page on another site, and a page whose name was rebound to 127.0.0.1.
    for (const hostile of [{ Origin: 'https://evil.example' }, { Origin: 'null' }, { Origin: 'http://localhost.evil.example' }, { Host: `evil.example:${port}` }, { Host: `evil.example:${port}`, Origin: `http://evil.example:${port}` }]) {
      const refused = await send(port, { headers: { ...headers, ...hostile }, body: nlcCall });
      assert.equal(refused.status, 403, JSON.stringify(hostile));
      assert.equal(refused.body.result, undefined);
    }
  } finally {
    child.kill();
  }
});

test('HTTP accepts loopback origins and the hosts and origins it is configured with', async () => {
  const options = { allowedHosts: ['mcp.internal.example'], allowedOrigins: ['https://app.example.com'] };
  await withServer(options, async (port) => {
    const good = [{}, { Origin: 'http://localhost:6274' }, { Origin: 'http://127.0.0.1:3000' }, { Origin: 'http://[::1]:3000' }, { Host: `localhost:${port}` }, { Host: '[::1]:9' }, { Host: 'MCP.internal.example' }, { Origin: 'https://app.example.com' }];
    for (const headers of good) assert.equal((await send(port, { headers, body: request(1, 'ping') })).status, 200, JSON.stringify(headers));
    for (const headers of [{ Origin: 'https://app.example.com.evil.example' }, { Origin: 'https://mcp.internal.example' }]) {
      assert.equal((await send(port, { headers, body: request(1, 'ping') })).status, 403, JSON.stringify(headers));
    }
  });
});

test('HTTP lets a browser page on an allowed origin call the server, and no other page', async () => {
  await withServer({ allowedOrigins: ['https://app.example.com'] }, async (port) => {
    const preflight = (origin) => send(port, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,mcp-protocol-version' } });
    for (const origin of ['https://app.example.com', 'http://localhost:6274']) {
      const { status, headers, body } = await preflight(origin);
      assert.deepEqual([status, body, headers['access-control-allow-origin'], headers['access-control-allow-methods'], headers.vary], [204, null, origin, 'POST', 'Origin']);
      for (const name of ['content-type', 'accept', 'mcp-protocol-version']) assert.ok(headers['access-control-allow-headers'].toLowerCase().split(', ').includes(name), name);
      // The page must be able to read errors too, such as the 405 a client expects when it asks for an event stream.
      for (const reply of [await send(port, { headers: { Origin: origin }, body: request(1, 'ping') }), await send(port, { method: 'GET', headers: { Origin: origin } })]) {
        assert.equal(reply.headers['access-control-allow-origin'], origin);
      }
    }
    const refused = await preflight('https://evil.example');
    assert.deepEqual([refused.status, refused.headers['access-control-allow-origin']], [403, undefined]);
    assert.equal((await send(port, { body: request(1, 'ping') })).headers['access-control-allow-origin'], undefined, 'no CORS header without an origin');
  });
});

test('configured hosts and origins match however they are spelled, and a bad entry stops the start', { timeout: 20_000 }, async () => {
  const options = { allowedHosts: ['With.Port:8080', 'fe80::1', '[fe80::2]:80'], allowedOrigins: ['https://Trailing.example.com/', 'https://app.example.com:443'] };
  await withServer(options, async (port) => {
    const good = [{ Host: 'with.port:8080' }, { Host: 'with.port' }, { Host: '[fe80::1]:8787' }, { Host: '[fe80::2]' }, { Origin: 'https://trailing.example.com' }, { Origin: 'https://app.example.com' }];
    for (const headers of good) assert.equal((await send(port, { headers, body: request(1, 'ping') })).status, 200, JSON.stringify(headers));
  });
  for (const host of ['https://mcp.example.com', 'a b', 'user@host', '']) assert.throws(() => createHttpServer({ allowedHosts: [host] }), /is not a host name/, host);
  for (const origin of ['app.example.com', 'https://app.example.com/path', 'ftp://app.example.com', 'null', '*']) assert.throws(() => createHttpServer({ allowedOrigins: [origin] }), /is not a web origin/, origin);

  const child = spawn(process.execPath, [SERVER, '--http', '0'], { env: { ...process.env, MCP_ALLOWED_ORIGINS: 'app.example.com' }, stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (chunk) => (stderr += chunk));
  assert.equal(await new Promise((resolve) => child.on('close', resolve)), 1);
  assert.equal(stderr, 'Allowed origin "app.example.com" is not a web origin. Write it like https://app.example.com, without a path.\n');
});

test('a batch is short and its calls run one at a time, so one request cannot fan out', async () => {
  let running = 0;
  let most = 0;
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    running += 1;
    most = Math.max(most, running);
    await new Promise((resolve) => setTimeout(resolve, 5));
    running -= 1;
    return { ok: true, status: 200, json: async () => ({ results: [] }) };
  };
  const lookups = (count) => Array.from({ length: count }, (_, id) => request(id, 'tools/call', { name: 'lookup_nppes_provider', arguments: { npi: '1234567893' } }));
  await withServer({ fetchImpl }, async (port) => {
    const refused = await send(port, { body: lookups(MAX_BATCH_MESSAGES + 1) });
    assert.deepEqual([refused.status, refused.body.error.code, calls], [400, -32600, 0]);
    assert.match(refused.body.error.message, /at most 10 messages/);
    const accepted = await send(port, { body: lookups(MAX_BATCH_MESSAGES) });
    assert.deepEqual(accepted.body.map((answer) => answer.id), lookups(MAX_BATCH_MESSAGES).map(({ id }) => id));
    assert.deepEqual([calls, most], [MAX_BATCH_MESSAGES, 1]);
  });
});

test('HTTP protocol rules: version header, methods, content type, batches and errors', async () => {
  await withServer({}, async (port) => {
    const ping = request(1, 'ping');
    for (const version of SUPPORTED_PROTOCOL_VERSIONS) {
      assert.equal((await send(port, { headers: { 'MCP-Protocol-Version': version }, body: ping })).status, 200);
    }
    const unsupported = await send(port, { headers: { 'MCP-Protocol-Version': '2026-07-28' }, body: ping });
    assert.equal(unsupported.status, 400);
    assert.match(unsupported.body.error.message, /2025-11-25/);
    // -32022 would tell a newer client that this server speaks the newer revision, and stop its fallback.
    assert.notEqual(unsupported.body.error.code, -32022);

    for (const method of ['GET', 'DELETE', 'PUT']) {
      const refused = await send(port, { method, headers: { Accept: 'text/event-stream' } });
      assert.deepEqual([refused.status, refused.headers.allow], [405, 'POST, OPTIONS'], method);
    }
    assert.equal((await send(port, { path: '/other', body: ping })).status, 404);
    assert.equal((await send(port, { headers: { 'Content-Type': 'text/plain' }, body: ping })).status, 415);
    assert.deepEqual(await send(port, { body: '{oops' }).then((r) => [r.status, r.body.error.code]), [400, -32700]);
    assert.deepEqual(await send(port, { body: { id: 1 } }).then((r) => [r.status, r.body.error.code]), [400, -32600]);

    const batch = [ping, request(2, 'ping')];
    const accepted = await send(port, { body: batch }); // No version header means 2025-03-26.
    assert.deepEqual(accepted.body.map((answer) => answer.id), [1, 2]);
    assert.equal((await send(port, { headers: { 'MCP-Protocol-Version': MCP_PROTOCOL_VERSION }, body: batch })).status, 400);
  });
});

test('HTTP refuses a body over 16 KiB, with or without a Content-Length', async () => {
  await withServer({}, async (port) => {
    const padded = (size) => JSON.stringify({ ...request(1, 'ping'), pad: '' }).replace('"pad":""', `"pad":"${'a'.repeat(size - 49)}"`);
    const fits = padded(16_384);
    assert.equal(fits.length, 16_384);
    const over = `${fits} `;
    for (const headers of [{ 'Transfer-Encoding': 'chunked' }, { 'Content-Length': over.length }]) {
      assert.equal((await send(port, { headers, body: over })).status, 413, JSON.stringify(headers));
    }
    assert.equal((await send(port, { body: fits })).status, 200);
  });
});

test('HTTP passes tool calls to the upstream mock only', async () => {
  const { fetchImpl, calls } = mockUpstream({ nppes: SYNTHETIC_NPPES });
  await withServer({ fetchImpl }, async (port) => {
    const { body } = await send(port, { body: request(7, 'tools/call', { name: 'lookup_nppes_provider', arguments: { npi: '1234567893' } }) });
    assert.equal(body.result.structuredContent.legalName, 'SYNTHETIC PERSON');
    assert.equal(calls.length, 1);
  });
});
