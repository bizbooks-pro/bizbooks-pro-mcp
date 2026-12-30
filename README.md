# BizBooks Pro for Claude

Ask Claude about your BizBooks Pro books in plain English, with answers drawn from your actual ledger: "How did this quarter compare with last?", "Who is more than 60 days overdue?", "What did we spend with our top five vendors this year?"

BizBooks Pro is GAAP-compliant double-entry accounting software for small businesses, sold as a Windows desktop app and as a hosted cloud edition. This plugin connects Claude to one company's books. It runs reports and looks up records. If you give it a "Read and prepare drafts" key, it can also prepare invoices, bills, checks, payments and journal entries. **It never posts them:** each draft waits in BizBooks Pro under **Tools → AI Staged** until a person clicks Approve.

**Separate from BizBuddy.** You chat in Claude, on your own Claude account and its limits. BizBuddy, the assistant inside BizBooks Pro, is a different assistant with its own allowance; a Claude plan does not power it.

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

| `list_drafts` | Drafts prepared for approval, and whether each was approved or declined |

These are annotated `readOnlyHint: true`. The following need a "Read and prepare drafts" key and are annotated `readOnlyHint: false`:

| Tool | What it does |
|---|---|
| `draft_invoice`, `draft_bill`, `draft_check` | Prepares the document for approval |
| `draft_customer_payment`, `draft_bill_payment` | Prepares the record of a payment for approval. It never sends money |
| `draft_journal_entry` | Prepares a balanced journal entry for approval |
| `discard_draft` | Withdraws a draft that is still waiting |
| `add_customer`, `add_vendor` | Adds a contact right away (no money moves). An existing name is returned, not duplicated |

There is no tool that posts, edits, voids or deletes a ledger entry, and no API key can approve a draft.

### Ready-made prompts

One-click commands in Claude (the + menu, or type `/`):

| Prompt | What it asks for |
|---|---|
| `monthly_review` | A one-screen review of a month (default: last month): results vs the month before, cash, who owes you, bills due, anything unusual |
| `collections_list` | Overdue customer invoices, oldest first, with who to contact first |
| `bills_due` | Bills overdue and due in the next 30 days (or any window) |
| `quarter_comparison` | This quarter to date vs last quarter |
| `books_health_check` | A bookkeeper-style check: trial balance, A/R and A/P tie-outs, odd balances |

## Requirements

- BizBooks Pro (or its Kantivo edition) **3.13.0 or later**, on any plan, for reading.
- **3.23.26 or later** on Professional or above, for preparing drafts.
- Node.js 18 or later on the computer running Claude.
- On the desktop edition, BizBooks Pro must be open while you use the plugin.

## Setup

1. In BizBooks Pro open **Company Settings → API Keys** and click **Set up Claude**. Choose **Read and prepare drafts** or **Read only**. The key is shown once. Copy it.
2. Install this plugin from the Claude directory, or in Claude Code run:
   ```
   /plugin install bizbooks-pro --marketplace bizbooks-pro/bizbooks-pro-mcp
   ```
   When asked, paste the key into **BizBooks Pro API key**.
3. Desktop edition: leave **BizBooks Pro address** as `http://localhost:3000`. Cloud edition: enter your cloud address, for example `https://yourcompany.cloud.bizbooks.pro`. The Set up Claude button shows yours.

To disconnect, revoke the "Claude (AI assistant)" key in Company Settings → API Keys. Access stops immediately.

## How it works

The plugin starts one local process: `node server/index.mjs`. That process has **no dependencies** beyond Node.js itself, and its source is the six readable files in `server/`:

- `index.mjs`: starts the server and reads its configuration from the environment.
- `mcp.mjs`: the Model Context Protocol over stdio (initialize, ping, tools/list, tools/call, prompts/list, prompts/get).
- `schema.mjs`: argument validation for every tool call.
- `prompts.mjs`: the five ready-made prompts (text only; they call nothing themselves).
- `tools.mjs`: the tools and the BizBooks Pro endpoint each one calls.
- `client.mjs`: the HTTP client.

**Network activity, completely:** the server makes HTTP requests to the BizBooks Pro address you configure, and nowhere else: `GET` to read, and `POST` to prepare a draft, withdraw one, or add a customer or vendor. By default that is `http://localhost:3000`, the BizBooks Pro app on your own computer. For cloud-edition customers it is your own cloud address. To try the plugin on sample books, the address can be the public BizBooks Pro demo, `https://bizbooks-demo.onrender.com`. Each request carries your API key in an `Authorization: Bearer` header. The server sends no telemetry, writes no files, runs no other programs, and reads only the two plugin settings below, which Claude passes to it.

| Setting | Environment variable | Purpose |
|---|---|---|
| BizBooks Pro API key (sensitive) | `CLAUDE_PLUGIN_OPTION_API_KEY` | Authenticates to your BizBooks Pro company |
| BizBooks Pro address | `CLAUDE_PLUGIN_OPTION_BASE_URL` | Where BizBooks Pro is running |

What the key can reach is decided by BizBooks Pro itself, not by this plugin: each kind of key may call only an explicit list of endpoints. A read-only key can only read; a drafting key can leave drafts and add contacts, but cannot post to the ledger or approve a draft.

## Privacy Policy

- **Data collection.** The plugin itself collects nothing. It reads accounting records from your own BizBooks Pro installation, and sends drafts to it, only when Claude calls one of its tools in your conversation.
- **Usage and storage.** Records the plugin reads are returned to Claude to answer your question. The plugin stores nothing: no cache, no logs, no files. Your API key is stored by Claude in its secure storage, because it is declared as a sensitive setting.
- **Third-party sharing.** On the desktop edition, nothing is sent to BizBooks LLC; the plugin talks only to BizBooks Pro on your computer. On the cloud edition, requests go to your own hosted BizBooks Pro account. What Claude reads becomes part of your conversation with Claude and is handled under Anthropic's terms and privacy policy, as anything else you share with Claude would be.
- **Retention.** The plugin retains nothing after a request completes.
- **Contact.** support@bizbooks.pro. Full policy: https://www.bizbooks.pro/legal/privacy.html

## Support

- Documentation: https://www.bizbooks.pro/docs/integrations.html#claude
- Contact: https://www.bizbooks.pro/contact.html or support@bizbooks.pro

## License

MIT. See `LICENSE`.
