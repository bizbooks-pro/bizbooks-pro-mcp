// Argument validation and schema publishing shared by both MCP servers:
//   - the local stdio server (mcp-server/, shipped in the Claude plugin/.mcpb)
//   - the in-app remote endpoint (services/mcpRemote.js, cloud edition + demo)
// Canonical copy lives here so the cloud image (which ships services/ but not
// mcp-server/) has it; mcp-server's build copies it into the plugin.

/**
 * Validate tool arguments against the small JSON Schema subset our tools use:
 * type (string/integer/number/boolean/array of objects), enum, pattern,
 * minimum, maximum, required. Returns an error message, or null when valid.
 * Unknown properties are ignored, so a client adding fields can't break us,
 * unless the schema says additionalProperties: false. Tools that write say so:
 * a field silently dropped from an entry would be a wrong entry.
 */
export function validateArgs(schema, args) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return 'Arguments must be an object.';
  for (const key of schema.required || []) {
    if (args[key] === undefined || args[key] === null || args[key] === '') return `"${key}" is required.`;
  }
  if (schema.additionalProperties === false) {
    const extra = Object.keys(args).find((k) => !Object.prototype.hasOwnProperty.call(schema.properties || {}, k));
    if (extra !== undefined) return `There is no field "${extra}". Accepted: ${Object.keys(schema.properties || {}).join(', ')}.`;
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
      case 'array':
        if (!Array.isArray(v)) return `"${key}" must be a list.`;
        if (rule.minItems !== undefined && v.length < rule.minItems) return `"${key}" needs at least ${rule.minItems}.`;
        if (rule.maxItems !== undefined && v.length > rule.maxItems) return `"${key}" can have at most ${rule.maxItems}.`;
        for (let i = 0; i < v.length; i++) {
          const problem = validateArgs(rule.items, v[i]);
          if (problem) return `"${key}" item ${i + 1}: ${problem}`;
        }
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
    properties[k] = rest.type === 'array' ? { ...rest, items: publicSchema(rest.items) } : rest;
  }
  return {
    type: 'object',
    properties,
    ...(schema.required?.length ? { required: schema.required } : {}),
    ...(schema.additionalProperties === false ? { additionalProperties: false } : {})
  };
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
