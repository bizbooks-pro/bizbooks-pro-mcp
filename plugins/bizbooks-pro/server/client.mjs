// Thin HTTP client for the BizBooks Pro public API.
//
// Every call goes through the SAME endpoints the app itself uses, authenticated
// with a company-scoped API key (bb_live_… / bb_test_…). What a key may reach is
// decided server-side by middleware/apiKeyAuth.js API_ALLOWLIST, never here: this
// file holds no permission logic, so it cannot widen access by mistake.

const DEFAULT_URL = 'http://localhost:3000';
const TIMEOUT_MS = 30000;
// Same product, two brands: the Kantivo bundle sets this in its manifest.
export const PRODUCT = process.env.BIZBOOKS_PRODUCT_NAME || 'BizBooks Pro';

export class BizBooksError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export function createClient({ baseUrl, apiKey } = {}) {
  if (!apiKey) {
    throw new BizBooksError(
      `No API key is set. In ${PRODUCT} open Company Settings → API Keys and click ` +
        '"Set up Claude" (or create a read-only key), then paste it into this connector\'s settings.'
    );
  }
  const root = String(baseUrl || DEFAULT_URL).trim().replace(/\/+$/, '');

  async function get(path, params = {}) {
    const url = new URL(root + path);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }

    let res;
    try {
      res = await fetch(url, {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
    } catch (e) {
      const code = e?.cause?.code || e?.code;
      if (code === 'ECONNREFUSED' || code === 'ENOTFOUND') {
        throw new BizBooksError(
          `Could not reach ${PRODUCT} at ${root}. The desktop app must be open ` +
            '(it serves your books locally). Open it and try again.'
        );
      }
      if (e?.name === 'TimeoutError') {
        throw new BizBooksError(`${PRODUCT} did not answer within ${TIMEOUT_MS / 1000}s.`);
      }
      throw new BizBooksError(`Request to ${PRODUCT} failed: ${e.message}`);
    }

    let body = null;
    const text = await res.text();
    try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }

    if (!res.ok) {
      const serverMsg = body?.error || body?.message || `HTTP ${res.status}`;
      if (res.status === 401) {
        throw new BizBooksError(`${PRODUCT} rejected the API key: ${serverMsg}`, 401);
      }
      // Both 403s below come from installs older than the 2026-12 build that
      // added the reports to the allowlist and opened read keys to every plan.
      if (res.status === 403 && /not available to API keys/i.test(serverMsg) && path.startsWith('/api/reports/')) {
        throw new BizBooksError(
          `This installation of ${PRODUCT} is too old to serve reports to AI assistants. ` +
            `Install the latest version of ${PRODUCT} and try again.`,
          403
        );
      }
      if (res.status === 403 && body?.upgradeRequired && body?.feature === 'api_access') {
        throw new BizBooksError(
          `This installation of ${PRODUCT} predates read-only access on every plan. ` +
            `Install the latest version of ${PRODUCT} and try again.`,
          403
        );
      }
      throw new BizBooksError(serverMsg, res.status);
    }
    return body;
  }

  return { get, baseUrl: root };
}
