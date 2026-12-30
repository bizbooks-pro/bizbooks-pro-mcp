#!/usr/bin/env node
// BizBooks Pro MCP server (stdio). No dependencies: Node 18+ only.
//
// An AI assistant (Claude Desktop, Claude Code, Cowork, any MCP client)
// launches this process on the customer's own PC. It translates the
// assistant's tool calls into requests to the BizBooks Pro app running
// locally, authenticated with a company-scoped API key. Nothing passes through
// BizBooks servers.
//
// Config (environment, set from the plugin / extension settings). The names are
// the ones Anthropic's directory allows a plugin to pass (CLAUDE_PLUGIN_OPTION_
// + the userConfig key); the .mcpb manifest uses the same names so there is
// one code path.
//   CLAUDE_PLUGIN_OPTION_API_KEY   required  key from Company Settings → API Keys (read, or read + prepare drafts)
//   CLAUDE_PLUGIN_OPTION_BASE_URL  optional  default http://localhost:3000; a cloud-edition
//                                            address (https://<slug>.cloud.bizbooks.pro) also works
//   BIZBOOKS_PRODUCT_NAME          optional  "Kantivo" in the Kantivo .mcpb; default "BizBooks Pro"

import { createClient, PRODUCT } from './client.mjs';
import { tools, instructionsFor } from './tools.mjs';
import { serveStdio } from './mcp.mjs';

// Keep in step with package.json; scripts/build-mcpb.js refuses a mismatch.
const VERSION = '0.4.0';

// Build the client lazily so a missing key surfaces as a readable tool error
// in the assistant instead of a process that exits before it can say why.
let api;
function getApi() {
  if (!api) api = createClient({
    baseUrl: process.env.CLAUDE_PLUGIN_OPTION_BASE_URL,
    apiKey: process.env.CLAUDE_PLUGIN_OPTION_API_KEY
  });
  return api;
}

serveStdio({
  name: 'bizbooks-pro',
  title: PRODUCT,
  version: VERSION,
  // The app may not be open yet when Claude starts this process, so what the key
  // allows is not known here. Every tool is listed; the app refuses what the key
  // does not cover, with a message that says how to change it.
  instructions: instructionsFor(PRODUCT, null),
  tools: tools.map((t) => ({ ...t, run: (args) => t.run(getApi(), args) }))
});
