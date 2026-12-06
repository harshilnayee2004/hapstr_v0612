/**
 * Browser client for the `mlsLookup` Base44 function, with a dev-only mock fallback.
 *
 * Modes (VITE_PROPERTY_RECORDS_MODE, a build-time flag, not a credential):
 *  - 'remote' (production default): call the deployed function only. Any failure
 *    resolves to { status: 'unavailable' } so Add Home silently stays manual.
 *  - 'auto'   (dev default): call the function; if it is not deployed/reachable
 *    (404, network error) or answers not_configured, switch to the in-browser mock
 *    for the rest of the session.
 *  - 'mock'   (dev only): never touch the network; use the mock directly.
 *  - 'off':   lookups disabled.
 * Production builds force 'remote' or 'off', and the mock module is only loaded
 * through a dev-only dynamic import, so fixtures never ship to real users.
 *
 * No '@/' imports here so the module runs under `node --test`.
 */

export const CLIENT_MODES = Object.freeze(['remote', 'auto', 'mock', 'off']);
const DEFAULT_TIMEOUT_MS = 9000;
const UNREACHABLE_HTTP = new Set([404, 405, 501, 502]);

/** @param {{ DEV?: boolean, VITE_PROPERTY_RECORDS_MODE?: string } | undefined} env */
export function resolveClientMode(env) {
  const dev = Boolean(env?.DEV);
  const requested = String(env?.VITE_PROPERTY_RECORDS_MODE || '').trim().toLowerCase();
  const mode = CLIENT_MODES.includes(requested) ? requested : dev ? 'auto' : 'remote';
  if (!dev && (mode === 'auto' || mode === 'mock')) return 'remote';
  return mode;
}

function bodyOf(res) {
  const body = res?.data ?? res;
  return body && typeof body === 'object' ? body : {};
}

/** Normalize any function / mock answer into the client contract. */
export function normalizeLookupResponse(raw, { provider = null, sample = false } = {}) {
  const status = typeof raw?.status === 'string' ? raw.status : 'unavailable';
  return {
    status,
    provider: raw?.provider ?? provider,
    sample: Boolean(raw?.sample ?? sample),
    matches: Array.isArray(raw?.matches) ? raw.matches : [],
    ...(Number.isFinite(raw?.retryAfterMs) ? { retryAfterMs: raw.retryAfterMs } : {}),
  };
}

function isUnreachable(err) {
  const status = err?.status ?? err?.response?.status;
  if (UNREACHABLE_HTTP.has(Number(status))) return true;
  // Network failures (no response at all).
  return status == null && !err?.timedOut;
}

function withTimeout(promise, timeoutMs) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const e = new Error('Property records lookup timed out');
      // @ts-ignore
      e.timedOut = true;
      reject(e);
    }, timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * @param {{
 *   invoke?: (name: string, data: object) => Promise<any>,
 *   loadMock?: (() => Promise<{ search: Function }>) | null,
 *   mode?: string,
 *   timeoutMs?: number,
 *   functionName?: string,
 * }} deps
 */
export function createPropertyRecordsClient({
  invoke,
  loadMock = null,
  mode = 'remote',
  timeoutMs = DEFAULT_TIMEOUT_MS,
  functionName = 'mlsLookup',
} = {}) {
  let activeMode = mode;
  let mockPromise = null;
  const getMock = () => {
    if (!loadMock) return null;
    if (!mockPromise) mockPromise = loadMock();
    return mockPromise;
  };

  async function searchMock(request) {
    const mock = await getMock();
    if (!mock) return normalizeLookupResponse({ status: 'unavailable' });
    const result = await mock.search(request);
    return normalizeLookupResponse(result, { provider: 'mock', sample: true });
  }

  async function searchRemote(request) {
    const res = await withTimeout(invoke(functionName, { action: 'search', ...request }), timeoutMs);
    return normalizeLookupResponse(bodyOf(res));
  }

  return {
    get mode() { return activeMode; },
    /**
     * @param {{ address?: string, listingId?: string, limit?: number }} request
     */
    async search(request) {
      if (activeMode === 'off') return normalizeLookupResponse({ status: 'not_configured' });
      if (activeMode === 'mock') return searchMock(request);
      if (!invoke) return normalizeLookupResponse({ status: 'unavailable' });
      try {
        const result = await searchRemote(request);
        if (activeMode === 'auto' && result.status === 'not_configured' && loadMock) {
          activeMode = 'mock';
          return searchMock(request);
        }
        return result;
      } catch (err) {
        if (activeMode === 'auto' && loadMock && isUnreachable(err)) {
          activeMode = 'mock';
          return searchMock(request);
        }
        if (err?.timedOut) return normalizeLookupResponse({ status: 'timeout' });
        if (Number(err?.status ?? err?.response?.status) === 429) {
          return normalizeLookupResponse({ status: 'rate_limited' });
        }
        return normalizeLookupResponse({ status: 'unavailable' });
      }
    },
  };
}
