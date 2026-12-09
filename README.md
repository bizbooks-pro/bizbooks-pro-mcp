# BizBooks Pro for Claude

Ask Claude about your BizBooks Pro books in plain English, with answers drawn from your actual ledger: "How did this quarter compare with last?", "Who is more than 60 days overdue?", "What did we spend with our top five vendors this year?"

BizBooks Pro is GAAP-compliant double-entry accounting software for small businesses, sold as a Windows desktop app and as a hosted cloud edition. This plugin connects Claude to one company's books. It is **read-only**: it can run reports and look up records, but it cannot create, change or delete anything.

## What it can do

| Tool | What it returns |
|---|---|
| `profit_and_loss` | Income statement for a date range (accrual or cash) |
| `balance_sheet` | Balance sheet as of a date |
| `trial_balance` | Every account's debit/credit balance as of a date |
| `ar_aging` | Accounts receivable aging: who owes you, and how overdue |
| `ap_aging` | Accounts payable aging: what you owe vendors, and how overdue |
| `list_customers`, `get_customer` | Customers with contact details and balances |
| `list_vendors`, `get_vendor` | Vendors with contact details and balances |
| `list_invoices`, `get_invoice` | Sales invoices, with lines and payments |
| `list_bills`, `get_bill` | Vendor bills, with lines and payments |
| `list_estimates` | Estimates and quotes |
| `list_accounts` | Chart of accounts with balances |
| `search_transactions` | Posted transactions by date, account, text, type or amount |

Every tool is annotated `readOnlyHint: true`.

## Requirements

- BizBooks Pro (or its Kantivo edition) **3.13.0 or later**, on any plan.
- Node.js 18 or later on the computer running Claude.
- On the desktop edition, BizBooks Pro must be open while you use the plugin.

## Setup

1. In BizBooks Pro open **Company Settings → API Keys** and click **Set up Claude**. A read-only key is created and shown once. Copy it.
2. Install this plugin from the Claude directory, or in Claude Code run:
   ```
   /plugin install bizbooks-pro --marketplace bizbooks-pro/bizbooks-pro-mcp
   ```
   When asked, paste the key into **BizBooks Pro API key**.
3. Desktop edition: leave **BizBooks Pro address** as `http://localhost:3000`. Cloud edition: enter your cloud address, for example `https://yourcompany.cloud.bizbooks.pro`. The Set up Claude button shows yours.

To disconnect, revoke the "Claude (AI assistant)" key in Company Settings → API Keys. Access stops immediately.

## How it works

The plugin starts one local process: `node server/index.mjs`. That process has **no dependencies** beyond Node.js itself, and its source is the four readable files in `server/`:

- `index.mjs`: starts the server and reads its configuration from the environment.
- `mcp.mjs`: the Model Context Protocol over stdio (initialize, ping, tools/list, tools/call) and argument validation.
- `tools.mjs`: the sixteen read-only tools and the BizBooks Pro endpoint each one calls.
- `client.mjs`: the HTTP client.

**Network activity, completely:** the server makes HTTP `GET` requests to the BizBooks Pro address you configure, and nowhere else. By default that is `http://localhost:3000`, the BizBooks Pro app on your own computer. For cloud-edition customers it is your own cloud address. To try the plugin on sample books, the address can be the public BizBooks Pro demo, `https://bizbooks-demo.onrender.com`. Each request carries your API key in an `Authorization: Bearer` header. The server sends no telemetry, writes no files, runs no other programs, and does not read anything from your environment except the three settings below.

| Setting | Environment variable | Purpose |
|---|---|---|
| BizBooks Pro API key (sensitive) | `BIZBOOKS_API_KEY` | Authenticates to your BizBooks Pro company |
| BizBooks Pro address | `BIZBOOKS_URL` | Where BizBooks Pro is running |
| (fixed) | `BIZBOOKS_PRODUCT_NAME` | Product name used in messages |

What the key can reach is decided by BizBooks Pro itself, not by this plugin: read-only keys may call only an explicit list of read endpoints.

## Privacy Policy

- **Data collection.** The plugin itself collects nothing. It reads accounting records from your own BizBooks Pro installation only when Claude calls one of its tools in your conversation.
- **Usage and storage.** Records the plugin reads are returned to Claude to answer your question. The plugin stores nothing: no cache, no logs, no files. Your API key is stored by Claude in its secure storage, because it is declared as a sensitive setting.
- **Third-party sharing.** On the desktop edition, nothing is sent to BizBooks LLC; the plugin talks only to BizBooks Pro on your computer. On the cloud edition, requests go to your own hosted BizBooks Pro account. What Claude reads becomes part of your conversation with Claude and is handled under Anthropic's terms and privacy policy, as anything else you share with Claude would be.
- **Retention.** The plugin retains nothing after a request completes.
- **Contact.** support@bizbooks.pro. Full policy: https://www.bizbooks.pro/legal/privacy.html

## Support

- Documentation: https://www.bizbooks.pro/docs/integrations.html#claude
- Contact: https://www.bizbooks.pro/contact.html or support@bizbooks.pro

## License

MIT. See `LICENSE`.
