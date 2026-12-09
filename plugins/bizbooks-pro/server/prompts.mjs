// Ready-made prompts for the BizBooks Pro MCP servers (local plugin and the
// app's remote /mcp). Assistants show them as one-click commands (in Claude,
// under the + menu or as slash commands). Each returns one user message that
// asks the assistant to answer from the books with the read-only tools.
// Shared like tools.mjs; dependency-free.

const MONTH = /^\d{4}-\d{2}$/;

function monthRange(ym) {
  // ym = 'YYYY-MM' or undefined → last full calendar month (local time)
  let y, m;
  if (ym && MONTH.test(ym)) {
    [y, m] = ym.split('-').map(Number);
  } else {
    const now = new Date();
    y = now.getFullYear();
    m = now.getMonth(); // 0-based current month = previous month 1-based
    if (m === 0) { y -= 1; m = 12; }
  }
  const pad = (n) => String(n).padStart(2, '0');
  const last = new Date(y, m, 0).getDate();
  return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(last)}`, label: `${y}-${pad(m)}` };
}

const text = (t) => [{ role: 'user', content: { type: 'text', text: t } }];

export const prompts = [
  {
    name: 'monthly_review',
    title: 'Monthly review',
    description: 'A short review of one month: profit and loss against the month before, cash and balance sheet position, who owes us, what we owe, and anything unusual.',
    arguments: [{ name: 'month', description: 'Month to review, YYYY-MM. Default: last full month.', required: false }],
    build(args) {
      const r = monthRange(args.month);
      return text(
        `Give me a monthly review of my books for ${r.label} (${r.from} to ${r.to}). ` +
        'Use the profit and loss for that month and for the month before it, the balance sheet at the end of the month, ' +
        'and the receivables and payables aging. Keep it to one screen: (1) headline results and the biggest changes from the prior month, ' +
        '(2) cash and working capital, (3) who owes us money and what is overdue, (4) bills we owe soon, ' +
        '(5) anything that looks unusual or worth checking, such as an account balance that doesn\'t tie out. Show amounts in a small table where it helps.'
      );
    }
  },
  {
    name: 'collections_list',
    title: 'Who owes us money',
    description: 'Overdue customer invoices, oldest first, with suggested follow-up order.',
    arguments: [],
    build() {
      return text(
        'Who owes us money? Use the accounts receivable aging as of today. List overdue invoices oldest first with customer, invoice, ' +
        'due date, days overdue and amount, total by aging bucket, and suggest which customers to contact first and why. ' +
        'If the A/R ledger balance differs from the open invoices, point that out.'
      );
    }
  },
  {
    name: 'bills_due',
    title: 'Bills to pay',
    description: 'Vendor bills due or overdue, grouped by when they fall due.',
    arguments: [{ name: 'days', description: 'Look-ahead window in days. Default 30.', required: false }],
    build(args) {
      const days = /^\d{1,3}$/.test(String(args.days || '')) ? Number(args.days) : 30;
      return text(
        `What bills do we need to pay in the next ${days} days, and what is already overdue? Use the accounts payable aging and the open bills. ` +
        'Group them as overdue, due this week, and due later, with vendor, bill, due date and amount, and totals for each group.'
      );
    }
  },
  {
    name: 'quarter_comparison',
    title: 'This quarter vs last',
    description: 'Compare profit and loss for the current quarter to date against the previous quarter.',
    arguments: [],
    build() {
      const now = new Date();
      const q = Math.floor(now.getMonth() / 3);
      const pad = (n) => String(n).padStart(2, '0');
      const thisStart = `${now.getFullYear()}-${pad(q * 3 + 1)}-01`;
      const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const prevY = q === 0 ? now.getFullYear() - 1 : now.getFullYear();
      const prevQ = q === 0 ? 3 : q - 1;
      const prevStart = `${prevY}-${pad(prevQ * 3 + 1)}-01`;
      const prevEnd = `${prevY}-${pad(prevQ * 3 + 3)}-${pad(new Date(prevY, prevQ * 3 + 3, 0).getDate())}`;
      return text(
        `Compare our profit and loss for this quarter to date (${thisStart} to ${today}) with last quarter (${prevStart} to ${prevEnd}). ` +
        'Show income, expenses and net income side by side with the change, call out the three biggest movements by account, ' +
        'and note that this quarter is partial if it is.'
      );
    }
  },
  {
    name: 'books_health_check',
    title: 'Books health check',
    description: 'A bookkeeper-style check of the books: trial balance in balance, A/R and A/P tie-outs, and anything that needs attention.',
    arguments: [],
    build() {
      return text(
        'Do a quick health check of my books as of today, the way a careful bookkeeper would. Use the trial balance, the balance sheet, ' +
        'and the receivables and payables aging. Check that debits equal credits, that the A/R and A/P ledger balances match the open ' +
        'invoices and bills, and look for anything odd (negative balances where they shouldn\'t be, large round-number entries, very old ' +
        'open items). List what you found, most important first, and say what to look at in the app to fix each one. Don\'t change anything.'
      );
    }
  }
];

/** prompts/list entry. */
export function promptListing(p) {
  return { name: p.name, title: p.title, description: p.description, arguments: p.arguments };
}

/** prompts/get result, or throws with a readable message. */
export function getPrompt(name, args = {}) {
  const p = prompts.find((x) => x.name === name);
  if (!p) throw new Error(`Unknown prompt: ${name}`);
  for (const a of p.arguments) {
    if (a.required && (args[a.name] === undefined || args[a.name] === '')) throw new Error(`"${a.name}" is required.`);
  }
  if (args.month && !MONTH.test(String(args.month))) throw new Error('"month" must be YYYY-MM.');
  return { description: p.description, messages: p.build(args || {}) };
}
