#!/usr/bin/env node
// BizBooks Pro MCP server (stdio). No dependencies: Node 18+ only.
//
// An AI assistant (Claude Desktop, Claude Code, Cowork, any MCP client)
// launches this process on the customer's own PC. It translates the
// assistant's tool calls into requests to the BizBooks Pro app running
// locally, authenticated with a company-scoped API key. Nothing passes through
// BizBooks servers.
//
// Config (environment, set by the connector or plugin settings):
//   BIZBOOKS_API_KEY       required  read-only key from Company Settings → API Keys
//   BIZBOOKS_URL           optional  default http://localhost:3000; a cloud-edition
//                                    address (https://<slug>.cloud.bizbooks.pro) also works
//   BIZBOOKS_PRODUCT_NAME  optional  "BizBooks Pro" or "Kantivo", used in messages

import { createClient, PRODUCT } from './client.mjs';
import { tools } from './tools.mjs';
import { serveStdio } from './mcp.mjs';

// Keep in step with package.json; scripts/build-mcpb.js refuses a mismatch.
const VERSION = '0.2.0';

// Build the client lazily so a missing key surfaces as a readable tool error
// in the assistant instead of a process that exits before it can say why.
let api;
function getApi() {
  if (!api) api = createClient({ baseUrl: process.env.BIZBOOKS_URL, apiKey: process.env.BIZBOOKS_API_KEY });
  return api;
}

serveStdio({
  name: 'bizbooks-pro',
  title: PRODUCT,
  version: VERSION,
  instructions:
    `Read-only access to one company's books in ${PRODUCT} (GAAP double-entry). ` +
    'Prefer the report tools (profit_and_loss, balance_sheet, ar_aging, ap_aging, trial_balance) ' +
    'for questions about performance or position; use list/search tools for specific records. ' +
    "Amounts are in the company's home currency unless a record says otherwise. " +
    'This connector cannot create, change or delete anything.',
  tools: tools.map((t) => ({ ...t, run: (args) => t.run(getApi(), args) }))
});
