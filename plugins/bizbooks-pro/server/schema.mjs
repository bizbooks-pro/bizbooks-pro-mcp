// Argument validation and schema publishing shared by both MCP servers:
//   - the local stdio server (mcp-server/, shipped in the Claude plugin/.mcpb)
//   - the in-app remote endpoint (services/mcpRemote.js, cloud edition + demo)
// Canonical copy lives here so the cloud image (which ships services/ but not
// mcp-server/) has it; mcp-server's build copies it into the plugin.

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
export function publicSchema(schema) {
  const properties = {};
  for (const [k, rule] of Object.entries(schema.properties || {})) {
    const { patternMessage, ...rest } = rule;
    properties[k] = rest;
  }
  return { type: 'object', properties, ...(schema.required?.length ? { required: schema.required } : {}) };
}

/** tools/list entry for a tool definition. */
export function toolListing(t) {
  return {
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: publicSchema(t.inputSchema),
    annotations: t.annotations
  };
}
