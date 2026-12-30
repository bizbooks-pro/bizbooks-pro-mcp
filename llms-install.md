# Installing the BizBooks Pro MCP server (instructions for AI agents)

This server lets an MCP client work with one company's books in BizBooks Pro
(GAAP double-entry accounting for small businesses). It has tools
for reports (profit and loss, balance sheet, trial balance, A/R and
A/P aging) and records (customers, vendors, invoices, bills, estimates,
accounts, transactions). With a drafting key it can also add contacts and
prepare invoices, bills, checks, payments and journal entries. **It never posts**:
a person approves each draft in BizBooks Pro under Tools → AI Staged.

## Requirements

- Node.js 18 or later. No `npm install` is needed: the server has no dependencies.
- A BizBooks Pro **API key** (read only, or read and prepare drafts). Ask the user for it. They create it in
  BizBooks Pro under **Company Settings → API Keys → Set up Claude** (or
  "Create API Key" with Read, and Prepare drafts if wanted). Keys start with `bb_live_`.
- The **BizBooks Pro address**:
  - Desktop edition: `http://localhost:3000` (the default). BizBooks Pro must be open.
  - Cloud edition: the user's own address, e.g. `https://yourcompany.cloud.bizbooks.pro`.
  - To try it without an account: the public demo, `https://bizbooks-demo.onrender.com`
    (the user signs in there as `demo@bizbooks.pro` / `Demo123!` and creates a read key).

## Steps

1. Clone this repository (or download it) to a stable folder, e.g.
   `~/mcp/bizbooks-pro-mcp`.
2. Add this server to the MCP client's configuration, using the absolute path
   to `plugins/bizbooks-pro/server/index.mjs`:

```json
{
  "mcpServers": {
    "bizbooks-pro": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/bizbooks-pro-mcp/plugins/bizbooks-pro/server/index.mjs"],
      "env": {
        "CLAUDE_PLUGIN_OPTION_API_KEY": "bb_live_...",
        "CLAUDE_PLUGIN_OPTION_BASE_URL": "http://localhost:3000"
      }
    }
  }
}
```

   On Windows, write the path with forward slashes or escaped backslashes,
   e.g. `C:/Users/me/mcp/bizbooks-pro-mcp/plugins/bizbooks-pro/server/index.mjs`.
   (The environment variable names are the ones the Claude plugin format uses;
   they work the same in any MCP client.)
3. Restart or reload the client and confirm the server lists 26 tools.
4. Test with a read: call `ar_aging` (no arguments) or `profit_and_loss`.

## Troubleshooting

- "No API key is set": the `CLAUDE_PLUGIN_OPTION_API_KEY` env value is missing.
- "Could not reach BizBooks Pro": the desktop app isn't open, or the address is wrong.
- "rejected the API key": the key was revoked or mistyped; create a new one.
- "too old to serve reports": update BizBooks Pro to 3.13.0 or later.

## Remote alternative (no install)

Cloud-edition customers can instead add the remote connector at
`https://<their-address>/mcp` in any client that supports remote MCP servers
with OAuth; they sign in and choose what the assistant may do in the browser. (The demo's
address is `https://bizbooks-demo.onrender.com/mcp`.)
