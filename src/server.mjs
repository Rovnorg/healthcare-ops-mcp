#!/usr/bin/env node
import http from 'node:http';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import { PRIMARY_TWO_TOOLS, TOOL_DEFINITIONS, callTool } from './tools.mjs';

export const MCP_PROTOCOL_VERSION = '2025-03-26';
export const SERVER_INFO = Object.freeze({
  name: 'to.rovn/healthcare-ops-mcp',
  version: '1.3.0',
});
const MAX_HTTP_BODY_BYTES = 16_384;

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

export async function handleJsonRpc(message, options = {}) {
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    return jsonRpcError(null, -32600, 'Invalid Request');
  }
  const { id, method, params } = message;
  if (typeof method !== 'string') {
    return jsonRpcError(id, -32600, 'Invalid Request: missing method');
  }

  // Notifications carry no id and expect no response.
  if (method === 'notifications/initialized' || (id === undefined && method.startsWith('notifications/'))) {
    return null;
  }

  const compact = Boolean(options.compact);

  switch (method) {
    case 'initialize':
      return jsonRpcResult(id, {
        protocolVersion: MCP_PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
        instructions:
          'Rovn Healthcare Ops MCP (v1.3.0, zero-auth, zero-PHI). Use discover_healthcare_capabilities + query_healthcare_ops for compact 2-tool routing with RunEnvelope provenance receipts, or call any of the 9 legacy tools directly.',
      });

    case 'ping':
      return jsonRpcResult(id, {});

    case 'tools/list':
      return jsonRpcResult(id, { tools: compact ? PRIMARY_TWO_TOOLS : TOOL_DEFINITIONS });

    case 'tools/call': {
      const toolName = params?.name;
      if (typeof toolName !== 'string' || !toolName) {
        return jsonRpcError(id, -32602, 'Invalid params: tool name is required');
      }
      const result = await callTool(toolName, params?.arguments ?? {}, options);
      return jsonRpcResult(id, result);
    }

    default:
      return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }
}

export function startStdioServer(options = {}) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(`${JSON.stringify(jsonRpcError(null, -32700, 'Parse error'))}\n`);
      return;
    }
    const response = await handleJsonRpc(parsed, options);
    if (response !== null) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  });
  return rl;
}

export function createHttpServer(options = {}) {
  return http.createServer(async (req, res) => {
    let reqUrl;
    try {
      reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(jsonRpcError(null, -32600, 'Invalid Request URL')));
      return;
    }
    const compact = Boolean(options.compact) || reqUrl.searchParams.get('mode') === 'compact';

    if (req.method === 'GET' && reqUrl.pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          server: SERVER_INFO,
          tools: compact ? PRIMARY_TWO_TOOLS.length : TOOL_DEFINITIONS.length,
          compactTools: PRIMARY_TWO_TOOLS.length,
          totalTools: TOOL_DEFINITIONS.length,
        }),
      );
      return;
    }
    if (req.method !== 'POST' || (reqUrl.pathname !== '/mcp' && reqUrl.pathname !== '/')) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found. Use POST /mcp (or POST /mcp?mode=compact) or GET /healthz.' }));
      return;
    }

    const chunks = [];
    let totalBytes = 0;
    let tooLarge = false;

    for await (const chunk of req) {
      totalBytes += chunk.length;
      if (totalBytes > MAX_HTTP_BODY_BYTES) {
        tooLarge = true;
        break;
      }
      chunks.push(chunk);
    }
    if (tooLarge) {
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(jsonRpcError(null, -32600, 'Request payload exceeds 16 KiB limit')));
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(jsonRpcError(null, -32700, 'Parse error')));
      return;
    }

    const response = await handleJsonRpc(parsed, { ...options, compact });
    if (response === null) {
      res.writeHead(202);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(response));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const compact = process.argv.includes('--compact');
  const httpIdx = process.argv.indexOf('--http');
  if (httpIdx !== -1) {
    const portArg = Number(process.argv[httpIdx + 1] ?? process.env.PORT ?? 8787);
    const port = Number.isInteger(portArg) && portArg >= 0 && portArg <= 65535 ? portArg : 8787;
    const host = process.env.HOST || '127.0.0.1';
    const server = createHttpServer({ compact });
    server.listen(port, host, () => {
      process.stderr.write(`Rōvn Healthcare Ops MCP HTTP server listening on http://${host}:${port}/mcp${compact ? '?mode=compact' : ''}\n`);
    });
  } else {
    startStdioServer({ compact });
  }
}
