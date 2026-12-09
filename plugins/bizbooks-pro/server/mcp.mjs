// Minimal Model Context Protocol server over stdio, with no dependencies.
//
// Why hand-rolled: Anthropic's directory lists local servers as plugins whose
// files must each be small, few and readable (no node_modules, nothing
// minified). This server needs only four methods (initialize, ping,
// tools/list, tools/call), so the protocol fits in this file. scripts/smoke.js
// drives it with the official SDK client, which is what proves conformance.
//
// Transport: newline-delimited JSON-RPC 2.0 on stdin/stdout. stdout carries
// protocol messages only; anything diagnostic goes to stderr.

const SUPPORTED_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

/**
 * Validate tool arguments against the small JSON Schema subset our tools use:
 * type (string/integer/number/boolean), enum, pattern, minimum, maximum,
 * required. Returns an error message, or null when valid. Unknown properties
 * are ignored rather than rejected, so a client adding fields can't break us.
 */
export function validateArgs(schema, args) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return 'Arguments must be an object.';
  for (const key of schema.required || []) {
    if (args[key] === undefined || args[key] === null || args[key] === '') return `"${key}" is required.`;
  }
  for (const [key, rule] of Object.entries(schema.properties || {})) {
    const v = args[key];
    if (v === undefined || v === null) continue;
    switch (rule.type) {
      case 'string':
        if (typeof v !== 'string') return `"${key}" must be text.`;
        if (rule.pattern && !new RegExp(rule.pattern).test(v)) return `"${key}" ${rule.patternMessage || 'has the wrong format'}.`;
        if (rule.enum && !rule.enum.includes(v)) return `"${key}" must be one of: ${rule.enum.join(', ')}.`;
        break;
      case 'integer':
        if (!Number.isInteger(v)) return `"${key}" must be a whole number.`;
        // fall through to range checks
      case 'number':
        if (typeof v !== 'number' || !Number.isFinite(v)) return `"${key}" must be a number.`;
        if (rule.minimum !== undefined && v < rule.minimum) return `"${key}" must be at least ${rule.minimum}.`;
        if (rule.maximum !== undefined && v > rule.maximum) return `"${key}" must be at most ${rule.maximum}.`;
        break;
      case 'boolean':
        if (typeof v !== 'boolean') return `"${key}" must be true or false.`;
        break;
    }
  }
  return null;
}

/** The schema as sent to clients: our private hints (patternMessage) removed. */
function publicSchema(schema) {
  const properties = {};
  for (const [k, rule] of Object.entries(schema.properties || {})) {
    const { patternMessage, ...rest } = rule;
    properties[k] = rest;
  }
  return { type: 'object', properties, ...(schema.required?.length ? { required: schema.required } : {}) };
}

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
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name, title, version },
          instructions
        });
        return;
      }
      case 'ping':
        reply(id, {});
        return;
      case 'tools/list':
        reply(id, {
          tools: tools.map((t) => ({
            name: t.name,
            title: t.title,
            description: t.description,
            inputSchema: publicSchema(t.inputSchema),
            annotations: t.annotations
          }))
        });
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
