// Tool definitions for the BizBooks Pro MCP servers: the local stdio server
// (mcp-server/, Claude plugin + .mcpb) and the in-app remote endpoint
// (services/mcpRemote.js). Canonical copy: mcp-server's builds copy this file.
// It must stay dependency-free and side-effect-free.
//
// READ-ONLY on purpose. An assistant that can read the books answers "who owes
// us money?" and "how did Q3 compare?" safely; one that can post entries can
// also post wrong ones into a GAAP ledger. Write tools, if ever, come behind a
// write-scoped key and explicit confirmation (INTEGRATIONS_PLAN §5m).
//
// Each tool maps to one endpoint on the server-side API-key allowlist
// (middleware/apiKeyAuth.js). Parameter names are snake_case for the assistant
// and translated to whatever the endpoint expects. Schemas are plain JSON
// Schema, validated by validateArgs() in schema.mjs.

const MAX_ROWS = 200;
const DATE = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', patternMessage: 'must be a date in YYYY-MM-DD form' };
const ID = { type: 'integer', minimum: 1 };
const METHOD = {
  type: 'string',
  enum: ['accrual', 'cash'],
  description: "Accounting basis. Defaults to the company's own setting (usually accrual)."
};

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

/** Pull the array out of whatever envelope an endpoint uses. */
function rowsOf(body, ...keys) {
  if (Array.isArray(body)) return body;
  for (const k of keys) if (Array.isArray(body?.[k])) return body[k];
  return null;
}

/** Cap long lists so one call can't flood the assistant's context. */
function capped(rows, extra = {}) {
  const total = rows.length;
  return {
    total,
    returned: Math.min(total, MAX_ROWS),
    ...(total > MAX_ROWS ? { note: `Showing the first ${MAX_ROWS} of ${total}. Narrow the request with filters.` } : {}),
    ...extra,
    rows: rows.slice(0, MAX_ROWS)
  };
}

function nameFilter(rows, search, ...fields) {
  if (!search) return rows;
  const needle = search.toLowerCase();
  return rows.filter((r) => fields.some((f) => String(r?.[f] ?? '').toLowerCase().includes(needle)));
}

const schema = (properties = {}, required = []) => ({ properties, required });

export const tools = [
  // ---------- Contacts ----------
  {
    name: 'list_customers',
    title: 'List customers',
    description: 'List customers with their contact details and open balances. Optionally filter by name.',
    inputSchema: schema({
      search: { type: 'string', description: 'Case-insensitive match on customer or company name, or email.' },
      include_inactive: { type: 'boolean' }
    }),
    async run(api, a) {
      const body = await api.get('/api/customers', { includeInactive: a.include_inactive ? 'true' : undefined });
      const rows = rowsOf(body, 'customers', 'data') || [];
      return capped(nameFilter(rows, a.search, 'customer_name', 'company_name', 'display_name', 'email'));
    }
  },
  {
    name: 'get_customer',
    title: 'Get customer',
    description: 'Full record for one customer by id.',
    inputSchema: schema({ customer_id: ID }, ['customer_id']),
    run: (api, a) => api.get(`/api/customers/${a.customer_id}`)
  },
  {
    name: 'list_vendors',
    title: 'List vendors',
    description: 'List vendors (suppliers) with contact details and balances. Optionally filter by name.',
    inputSchema: schema({
      search: { type: 'string', description: 'Case-insensitive match on vendor name.' },
      include_inactive: { type: 'boolean' }
    }),
    async run(api, a) {
      const body = await api.get('/api/vendors', {
        search: a.search,
        includeInactive: a.include_inactive ? 'true' : undefined
      });
      return capped(rowsOf(body, 'vendors', 'data') || []);
    }
  },
  {
    name: 'get_vendor',
    title: 'Get vendor',
    description: 'Full record for one vendor by id.',
    inputSchema: schema({ vendor_id: ID }, ['vendor_id']),
    run: (api, a) => api.get(`/api/vendors/${a.vendor_id}`)
  },

  // ---------- Sales & purchases ----------
  {
    name: 'list_invoices',
    title: 'List invoices',
    description: 'List sales invoices, newest first. Filter by status (e.g. draft, sent, paid, overdue, partial) or customer.',
    inputSchema: schema({ status: { type: 'string' }, customer_id: ID }),
    async run(api, a) {
      const body = await api.get('/api/invoices', { status: a.status, customer_id: a.customer_id });
      return capped(rowsOf(body, 'invoices', 'data') || []);
    }
  },
  {
    name: 'get_invoice',
    title: 'Get invoice',
    description: 'One invoice with its line items and payments.',
    inputSchema: schema({ invoice_id: ID }, ['invoice_id']),
    run: (api, a) => api.get(`/api/invoices/${a.invoice_id}`)
  },
  {
    name: 'list_bills',
    title: 'List bills',
    description: 'List vendor bills (accounts payable). Filter by status, vendor or bill date range.',
    inputSchema: schema({ status: { type: 'string' }, vendor_id: ID, from_date: DATE, to_date: DATE }),
    async run(api, a) {
      const body = await api.get('/api/bills', {
        status: a.status, vendor_id: a.vendor_id, from_date: a.from_date, to_date: a.to_date
      });
      return capped(rowsOf(body, 'bills', 'data') || []);
    }
  },
  {
    name: 'get_bill',
    title: 'Get bill',
    description: 'One vendor bill with its lines and payments.',
    inputSchema: schema({ bill_id: ID }, ['bill_id']),
    run: (api, a) => api.get(`/api/bills/${a.bill_id}`)
  },
  {
    name: 'list_estimates',
    title: 'List estimates',
    description: 'List estimates / quotes. Filter by status or customer.',
    inputSchema: schema({ status: { type: 'string' }, customer_id: ID }),
    async run(api, a) {
      const body = await api.get('/api/estimates', { status: a.status, customer_id: a.customer_id });
      return capped(rowsOf(body, 'estimates', 'data') || []);
    }
  },

  // ---------- Ledger ----------
  {
    name: 'list_accounts',
    title: 'Chart of accounts',
    description: 'The chart of accounts with account types and current balances.',
    inputSchema: schema({ include_inactive: { type: 'boolean' } }),
    async run(api, a) {
      const body = await api.get('/api/accounts', { includeInactive: a.include_inactive ? 'true' : undefined });
      return capped(rowsOf(body, 'accounts', 'data') || []);
    }
  },
  {
    name: 'search_transactions',
    title: 'Search transactions',
    description:
      'Search posted transactions (journal activity). Filter by date range, account, text, type or amount. ' +
      'Use list_accounts first to find an account id.',
    inputSchema: schema({
      date_from: DATE,
      date_to: DATE,
      account_id: ID,
      search: { type: 'string', description: 'Matches description, memo, payee and reference.' },
      transaction_type: { type: 'string' },
      amount_from: { type: 'number' },
      amount_to: { type: 'number' },
      limit: { type: 'integer', minimum: 1, maximum: MAX_ROWS, description: `Default 100, max ${MAX_ROWS}.` },
      offset: { type: 'integer', minimum: 0 }
    }),
    async run(api, a) {
      const body = await api.get('/api/transactions', {
        dateFrom: a.date_from,
        dateTo: a.date_to,
        accountId: a.account_id,
        search: a.search,
        transactionType: a.transaction_type,
        amountFrom: a.amount_from,
        amountTo: a.amount_to,
        limit: a.limit,
        offset: a.offset
      });
      const rows = rowsOf(body, 'transactions', 'data');
      return rows ? capped(rows, body?.total !== undefined ? { total_matching: body.total } : {}) : body;
    }
  },

  // ---------- Reports ----------
  {
    name: 'profit_and_loss',
    title: 'Profit & loss',
    description: 'Income statement (profit and loss) for a date range. Defaults to year to date.',
    inputSchema: schema({ date_from: DATE, date_to: DATE, accounting_method: METHOD }),
    run: (api, a) => api.get('/api/reports/income-statement', {
      dateFrom: a.date_from, dateTo: a.date_to, accountingMethod: a.accounting_method
    })
  },
  {
    name: 'balance_sheet',
    title: 'Balance sheet',
    description: 'Balance sheet as of a date. Defaults to today.',
    inputSchema: schema({ as_of_date: DATE, accounting_method: METHOD }),
    run: (api, a) => api.get('/api/reports/balance-sheet', {
      asOfDate: a.as_of_date, accountingMethod: a.accounting_method
    })
  },
  {
    name: 'trial_balance',
    title: 'Trial balance',
    description: "Trial balance (every account's debit/credit balance) as of a date.",
    inputSchema: schema({ as_of_date: DATE }, ['as_of_date']),
    run: (api, a) => api.get('/api/reports/trial-balance', { asOfDate: a.as_of_date })
  },
  {
    name: 'ar_aging',
    title: 'Accounts receivable aging',
    description: 'Who owes the business money and how overdue, in aging buckets, as of a date (default today).',
    inputSchema: schema({ as_of_date: DATE }),
    run: (api, a) => api.get('/api/reports/ar-aging', { asOfDate: a.as_of_date })
  },
  {
    name: 'ap_aging',
    title: 'Accounts payable aging',
    description: 'What the business owes vendors and how overdue, in aging buckets, as of a date (default today).',
    inputSchema: schema({ as_of_date: DATE }),
    run: (api, a) => api.get('/api/reports/ap-aging', { asOfDate: a.as_of_date })
  }
].map((t) => ({ ...t, annotations: { title: t.title, ...READ_ONLY } }));
