#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import http from 'node:http';
import { isIPv6 } from 'node:net';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { PRIMARY_TWO_TOOLS, TOOL_DEFINITIONS, callTool, isKnownTool } from './tools.mjs';
import { VERSION } from './version.mjs';

/** Oldest first. Revision 2026-07-28 replaced the initialize handshake and is not implemented here. */
export const SUPPORTED_PROTOCOL_VERSIONS = Object.freeze(['2025-03-26', '2025-06-18', '2025-11-25']);
export const MCP_PROTOCOL_VERSION = SUPPORTED_PROTOCOL_VERSIONS.at(-1);
const BATCHING_VERSION = '2025-03-26'; // The only supported revision with JSON-RPC batches.
const HEADERLESS_VERSION = '2025-03-26'; // What the specification says to assume when HTTP names no version.

export const SERVER_INFO = Object.freeze({
  name: 'to.rovn/healthcare-ops-mcp',
  title: 'Rōvn Healthcare Operations MCP',
  version: VERSION,
  websiteUrl: 'https://rovn.to',
});
const INSTRUCTIONS =
  'Read only reference data on US healthcare licensing, licensure compacts, checks for a new hire and Medicare revalidation, with live CMS lookups by NPI. Use discover_healthcare_capabilities and query_healthcare_ops in compact mode (--compact or ?mode=compact) for 2-tool routing with RunEnvelope provenance receipts, or call any direct tool. In each result, sources lists the pages behind the answer and citation says who to credit and the date. Values marked unverified, and null values explained by null_status, are open questions to settle with the official authority. No result decides whether a person may practice.';

const MAX_HTTP_BODY_BYTES = 16_384;
export const MAX_BATCH_MESSAGES = 10;
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

const jsonRpcResult = (id, result) => ({ jsonrpc: '2.0', id, result });
/** Leaves id out when the request had none that can be read: the MCP schema refuses a null id. */
const jsonRpcError = (id, code, message) => ({ jsonrpc: '2.0', ...(id === undefined ? {} : { id }), error: { code, message } });
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Answers one JSON-RPC message. Returns null when the message expects no answer. */
export async function handleJsonRpc(message, options = {}) {
  if (!isObject(message) || message.jsonrpc !== '2.0') {
    return jsonRpcError(undefined, -32600, 'Invalid Request: expected a JSON-RPC 2.0 message');
  }
  const { id, method, params } = message;
  if (method === undefined && ('result' in message || 'error' in message)) return null; // A response to the server.
  const validId = typeof id === 'string' || Number.isInteger(id);
  if (typeof method !== 'string') return jsonRpcError(validId ? id : undefined, -32600, 'Invalid Request: missing method');
  if (id === undefined) return null; // A notification.
  if (!validId) return jsonRpcError(undefined, -32600, 'Invalid Request: id must be a string or an integer');

  const compact = Boolean(options.compact);

  switch (method) {
    case 'initialize': {
      const requested = params?.protocolVersion;
      return jsonRpcResult(id, {
        protocolVersion: SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : MCP_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return jsonRpcResult(id, {});
    case 'tools/list':
      return jsonRpcResult(id, { tools: compact ? PRIMARY_TWO_TOOLS : TOOL_DEFINITIONS });
    case 'tools/call': {
      const name = params?.name;
      if (typeof name !== 'string' || !isKnownTool(name)) {
        return jsonRpcError(id, -32602, `Unknown tool: ${typeof name === 'string' && name ? name.slice(0, 64) : 'no name given'}`);
      }
      try {
        return jsonRpcResult(id, await callTool(name, params.arguments ?? {}, options));
      } catch (error) {
        process.stderr.write(`${name} failed: ${error?.stack ?? error}\n`);
        return jsonRpcError(id, -32603, 'Internal error');
      }
    }
    default:
      return jsonRpcError(id, -32601, `Method not found: ${method.slice(0, 64)}`);
  }
}

/** Answers one transport payload: a single message, or a short batch, one message at a time, where the protocol revision has batches. */
async function handlePayload(payload, protocolVersion, options) {
  if (!Array.isArray(payload)) return handleJsonRpc(payload, options);
  if (protocolVersion !== BATCHING_VERSION || payload.length === 0) {
    return jsonRpcError(undefined, -32600, 'Invalid Request: send one JSON-RPC message at a time');
  }
  if (payload.length > MAX_BATCH_MESSAGES) {
    return jsonRpcError(undefined, -32600, `Invalid Request: a batch holds at most ${MAX_BATCH_MESSAGES} messages`);
  }
  const replies = [];
  for (const message of payload) {
    const answer = await handleJsonRpc(message, options);
    if (answer !== null) replies.push(answer);
  }
  return replies.length ? replies : null;
}

export function startStdioServer({ input = process.stdin, output = process.stdout, ...options } = {}) {
  let protocolVersion = MCP_PROTOCOL_VERSION;
  const send = (message) => output.write(`${JSON.stringify(message)}\n`);
  const lines = readline.createInterface({ input, crlfDelay: Infinity });
  lines.on('line', async (line) => {
    if (!line.trim()) return;
    let payload;
    try {
      payload = JSON.parse(line);
    } catch {
      send(jsonRpcError(undefined, -32700, 'Parse error'));
      return;
    }
    const answer = await handlePayload(payload, protocolVersion, options);
    if (payload?.method === 'initialize' && answer?.result) protocolVersion = answer.result.protocolVersion;
    if (answer !== null) send(answer);
  });
  return lines;
}

/** The host name of a Host header value or an origin, lower case and without the port. Null when it cannot be read. */
function hostnameOf(value, prefix = '') {
  try {
    return new URL(`${prefix}${value}`).hostname;
  } catch {
    return null;
  }
}

/** A configured host as it appears in a Host header, without the port. Throws when it is not a host name. */
function configuredHost(entry) {
  const address = entry.replace(/%.*$/, ''); // An IPv6 zone such as fe80::1%eth0 never reaches the Host header.
  const name = /[/@?#\s]/.test(entry) ? null : hostnameOf(isIPv6(address) ? `[${address}]` : address, 'http://');
  if (!name) throw new Error(`Allowed host "${entry}" is not a host name. Write it like mcp.example.com.`);
  return name;
}

/** A configured origin as a browser sends it. Throws when it is not an http or https origin. */
function configuredOrigin(entry) {
  const url = URL.canParse(entry) ? new URL(entry) : null;
  if (!url || !/^https?:$/.test(url.protocol) || url.href !== `${url.origin}/`) {
    throw new Error(`Allowed origin "${entry}" is not a web origin. Write it like https://app.example.com, without a path.`);
  }
  return url.origin;
}

/** Reads a request body up to the cap. Returns null when it is larger. */
async function readBody(req) {
  if (Number(req.headers['content-length']) > MAX_HTTP_BODY_BYTES) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_HTTP_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * A local Streamable HTTP server that answers each POST with one JSON body.
 * Host and Origin must be loopback names, so a web page cannot reach it through DNS rebinding.
 * `allowedHosts` adds host names, and `allowedOrigins` adds full origins such as https://app.example.com.
 * An allowed origin also gets CORS headers, because a browser asks for them before it sends JSON.
 */
export function createHttpServer({ allowedHosts = [], allowedOrigins = [], ...options } = {}) {
  const hosts = new Set([...LOOPBACK_HOSTS, ...allowedHosts.map(configuredHost)]);
  const origins = new Set(allowedOrigins.map(configuredOrigin));
  const originAllowed = (origin) =>
    origins.has(origin.toLowerCase()) || (/^https?:\/\//i.test(origin) && LOOPBACK_HOSTS.includes(hostnameOf(origin)));

  return http.createServer(async (req, res) => {
    const { origin } = req.headers;
    const corsHeaders = origin !== undefined && originAllowed(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
    const reply = (status, body, headers = {}) => {
      res.writeHead(status, {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        ...corsHeaders,
        ...headers,
      });
      res.end(body === undefined ? undefined : JSON.stringify(body));
    };
    const refuse = (status, message, headers) => reply(status, jsonRpcError(undefined, -32600, message), headers);

    try {
      if (!hosts.has(hostnameOf(req.headers.host ?? '', 'http://'))) return refuse(403, 'Forbidden: Host not allowed');
      if (origin !== undefined && !originAllowed(origin)) return refuse(403, 'Forbidden: Origin not allowed');

      let reqUrl;
      try {
        reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      } catch {
        return refuse(400, 'Invalid Request URL');
      }
      const compact = Boolean(options.compact) || reqUrl.searchParams.get('mode') === 'compact';
      const path = reqUrl.pathname;
      if (path === '/healthz' && req.method === 'GET') {
        return reply(200, {
          ok: true,
          server: SERVER_INFO,
          tools: compact ? PRIMARY_TWO_TOOLS.length : TOOL_DEFINITIONS.length,
          totalTools: TOOL_DEFINITIONS.length,
          compactTools: PRIMARY_TWO_TOOLS.length,
          mode: compact ? 'compact' : 'full',
        });
      }
      if (path !== '/mcp' && path !== '/') return reply(404, { error: 'Not found. Use POST /mcp (or POST /mcp?mode=compact) or GET /healthz.' });
      if (req.method === 'OPTIONS') {
        return reply(204, undefined, {
          Allow: 'POST, OPTIONS',
          ...(origin === undefined ? {} : { 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version' }),
        });
      }
      if (req.method !== 'POST') return refuse(405, 'Method not allowed: this server offers no event stream and keeps no session. Use POST.', { Allow: 'POST, OPTIONS' });

      const protocolVersion = req.headers['mcp-protocol-version'] ?? HEADERLESS_VERSION;
      if (!SUPPORTED_PROTOCOL_VERSIONS.includes(protocolVersion)) {
        return refuse(400, `Unsupported MCP-Protocol-Version. Supported: ${SUPPORTED_PROTOCOL_VERSIONS.join(', ')}`);
      }
      if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '')) return refuse(415, 'Content-Type must be application/json');

      const body = await readBody(req);
      if (body === null) return refuse(413, 'Request payload exceeds 16 KiB limit', { Connection: 'close' });
      let payload;
      try {
        payload = JSON.parse(body);
      } catch {
        return reply(400, jsonRpcError(undefined, -32700, 'Parse error'));
      }
      const answer = await handlePayload(payload, protocolVersion, { ...options, compact });
      if (answer === null) return reply(202);
      return reply(answer.error?.code === -32600 ? 400 : 200, answer);
    } catch (error) {
      process.stderr.write(`Request failed: ${error?.stack ?? error}\n`);
      if (!res.headersSent) reply(500, jsonRpcError(undefined, -32603, 'Internal error'));
      return undefined;
    }
  });
}

const listFrom = (value) => (value ?? '').split(',').map((item) => item.trim()).filter(Boolean);

function main(argv, env) {
  const compact = argv.includes('--compact');
  const flag = argv.indexOf('--http');
  if (flag === -1) {
    startStdioServer({ compact });
    return;
  }
  const nextArg = argv[flag + 1];
  const requestedPort = Number(nextArg && !nextArg.startsWith('-') ? nextArg : env.PORT ?? 8787);
  const port = Number.isInteger(requestedPort) && requestedPort >= 0 && requestedPort <= 65535 ? requestedPort : 8787;
  const host = env.HOST || '127.0.0.1';
  const urlHost = isIPv6(host) ? `[${host}]` : host;
  const allowedHosts = [...listFrom(env.MCP_ALLOWED_HOSTS), ...(['0.0.0.0', '::'].includes(host) ? [] : [host])];
  let server;
  try {
    server = createHttpServer({ allowedHosts, allowedOrigins: listFrom(env.MCP_ALLOWED_ORIGINS), compact });
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
    return;
  }
  server.on('error', (error) => {
    process.stderr.write(`Could not listen on ${urlHost}:${port}: ${error.message}\n`);
    process.exitCode = 1;
  });
  server.listen(port, host, () => {
    process.stderr.write(
      `Rōvn Healthcare Operations MCP listening on http://${urlHost}:${server.address().port}/mcp${compact ? '?mode=compact' : ''}\n`,
    );
  });
}

// npm starts the server through a symbolic link, so compare real paths.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv, process.env);
