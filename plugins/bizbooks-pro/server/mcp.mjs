// Minimal Model Context Protocol server over stdio, with no dependencies.
//
// Why hand-rolled: Anthropic's directory lists local servers as plugins whose
// files must each be small, few and readable (no node_modules, nothing
// minified). This server needs only six methods (initialize, ping,
// tools/list, tools/call, prompts/list, prompts/get), so the protocol fits in
// this file. Argument
// validation is shared with the app's remote endpoint (schema.mjs). scripts/smoke.js
// drives it with the official SDK client, which is what proves conformance.
//
// Transport: newline-delimited JSON-RPC 2.0 on stdin/stdout. stdout carries
// protocol messages only; anything diagnostic goes to stderr.

import { validateArgs, toolListing } from './schema.mjs';
import { prompts, promptListing, getPrompt } from './prompts.mjs';

const SUPPORTED_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

/**
 * Start serving. `tools` is an array of
 *   { name, title, description, inputSchema, annotations, run(args) → result }
 * where run returns a JSON-serialisable value or throws an Error whose message
 * is safe to show the user.
 */
export function serveStdio({ name, title, version, instructions, tools }) {
  const byName = new Map(tools.map((t) => [t.name, t]));
  const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n');
  const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
  const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

  async function handle(msg) {
    const { id, method, params } = msg;
    const isRequest = id !== undefined && id !== null;
    if (!isRequest) return; // notifications (initialized, cancelled, …) need no answer

    switch (method) {
      case 'initialize': {
        const asked = params?.protocolVersion;
        reply(id, {
          protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
          capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } },
          serverInfo: { name, title, version },
          instructions
        });
        return;
      }
      case 'ping':
        reply(id, {});
        return;
      case 'tools/list':
        reply(id, { tools: tools.map(toolListing) });
        return;
      case 'prompts/list':
        reply(id, { prompts: prompts.map(promptListing) });
        return;
      case 'prompts/get':
        try {
          reply(id, getPrompt(params?.name, params?.arguments || {}));
        } catch (e) {
          fail(id, -32602, e.message);
        }
        return;
      case 'tools/call': {
        const tool = byName.get(params?.name);
        if (!tool) { fail(id, -32602, `Unknown tool: ${params?.name}`); return; }
        const args = params?.arguments ?? {};
        const invalid = validateArgs(tool.inputSchema, args);
        if (invalid) {
          reply(id, { isError: true, content: [{ type: 'text', text: invalid }] });
          return;
        }
        try {
          const result = await tool.run(args);
          reply(id, { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] });
        } catch (e) {
          reply(id, { isError: true, content: [{ type: 'text', text: e?.message || String(e) }] });
        }
        return;
      }
      default:
        fail(id, -32601, `Method not found: ${method}`);
    }
  }

  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buffer += chunk;
    let nl;
    while ((nl = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { fail(null, -32700, 'Parse error'); continue; }
      handle(msg).catch((e) => {
        process.stderr.write(`[bizbooks-mcp] ${e?.stack || e}\n`);
        if (msg?.id !== undefined) fail(msg.id, -32603, 'Internal error');
      });
    }
  });
  process.stdin.on('end', () => process.exit(0));
}
