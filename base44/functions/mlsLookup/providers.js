/**
 * Property-records provider adapters (mock + RESO Web API).
 *
 * Plain ESM: runs in the Base44 Deno function, in `node --test`, and (mock only)
 * in the Vite dev server. No secrets are read here; entry.ts passes an env getter.
 *
 * Provider presets follow each platform's public docs (checked 2026-12-05):
 *  - Trestle (Cotality, formerly CoreLogic): OAuth2 client_credentials, scope "api",
 *    POST https://api.cotality.com/trestle/oidc/connect/token, token ~8h, no refresh token.
 *    OData at https://api.cotality.com/trestle/odata. Supports contains/startswith/toupper,
 *    $expand=Media($select=...;$orderby=Order), $top up to 1000. 429 on quota.
 *  - Bridge Interactive: static Server Token as Bearer. OData at
 *    https://api.bridgedataoutput.com/api/v2/OData/{dataset}. $top max 200, default 10.
 *    5,000 req/h, burst 1/15 of that per minute. 429 on limit.
 *  - Spark (FBS): non-expiring access token as Bearer + Accept: application/json.
 *    OData at https://sparkapi.com/Reso/OData (replication keys must use
 *    https://replication.sparkapi.com/...). $top max 25 for non-replication keys.
 *  - MLS Grid: long-lived Bearer token. https://api.mlsgrid.com/v2. Replication only:
 *    every request needs OriginatingSystemName and only a few fields are searchable
 *    (ListingId yes, address no). 2 req/s, 7,200/h, 40,000/day; 429 suspends the token.
 */
import { MOCK_RESO_PROPERTIES } from './mockFixtures.js';
import {
  RESO_SELECT_FIELDS,
  buildAddressFilter,
  buildListingIdFilter,
  mapResoCollection,
  odataString,
  parseAddressQuery,
} from './resoMapping.js';

export const LOOKUP_STATUS = Object.freeze({
  OK: 'ok',
  NO_MATCH: 'no_match',
  INVALID_QUERY: 'invalid_query',
  NOT_CONFIGURED: 'not_configured',
  UNSUPPORTED: 'unsupported',
  AUTH_REQUIRED: 'auth_required',
  RATE_LIMITED: 'rate_limited',
  TIMEOUT: 'timeout',
  UNAVAILABLE: 'unavailable',
});

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_LIMIT = 5;
const TOKEN_SKEW_MS = 60_000;
const DEFAULT_RETRY_AFTER_MS = 60_000;

export const PROVIDER_PRESETS = Object.freeze({
  trestle: {
    label: 'Trestle',
    baseUrl: 'https://api.cotality.com/trestle/odata',
    auth: 'oauth2',
    tokenUrl: 'https://api.cotality.com/trestle/oidc/connect/token',
    scope: 'api',
    maxTop: 1000,
    media: 'expand-select',
    orderBy: true,
    addressSearch: true,
  },
  bridge: {
    label: 'Bridge',
    baseUrl: 'https://api.bridgedataoutput.com/api/v2/OData/{dataset}',
    auth: 'bearer',
    requires: ['MLS_DATASET_ID'],
    maxTop: 200,
    media: 'select',
    orderBy: true,
    addressSearch: true,
  },
  spark: {
    label: 'Spark',
    baseUrl: 'https://sparkapi.com/Reso/OData',
    auth: 'bearer',
    maxTop: 25,
    media: 'expand',
    orderBy: true,
    addressSearch: true,
  },
  mlsgrid: {
    label: 'MLS Grid',
    baseUrl: 'https://api.mlsgrid.com/v2',
    auth: 'bearer',
    requires: ['MLS_ORIGINATING_SYSTEM'],
    maxTop: 1000,
    media: 'expand',
    orderBy: false,
    addressSearch: false,
  },
  reso: {
    label: 'RESO Web API',
    baseUrl: '',
    auth: 'auto',
    maxTop: 200,
    media: 'expand',
    orderBy: true,
    addressSearch: true,
  },
});

function envText(getEnv, name) {
  const v = getEnv(name);
  return v == null ? '' : String(v).trim();
}

/**
 * Decide which provider to run from server-side env vars only.
 * Never returns secret values to callers other than the adapter itself.
 * @param {(name: string) => string | undefined} getEnv
 * @param {{ localDev?: boolean }} [opts]
 */
export function resolveProviderConfig(getEnv, { localDev = false } = {}) {
  const provider = envText(getEnv, 'MLS_PROVIDER').toLowerCase();
  const allowMock = localDev || envText(getEnv, 'MLS_ALLOW_MOCK').toLowerCase() === 'true';

  if (!provider || provider === 'mock') {
    // Fake records must never reach real realtors on the live app by accident.
    if (provider === 'mock' || allowMock) return { kind: 'mock', provider: 'mock' };
    return { kind: 'not_configured', provider: null, missing: ['MLS_PROVIDER'] };
  }
  const preset = PROVIDER_PRESETS[provider];
  if (!preset) return { kind: 'not_configured', provider, missing: ['MLS_PROVIDER (unknown value)'] };

  const clientId = envText(getEnv, 'MLS_CLIENT_ID');
  const clientSecret = envText(getEnv, 'MLS_CLIENT_SECRET');
  const accessToken = envText(getEnv, 'MLS_ACCESS_TOKEN');
  let auth = preset.auth;
  if (auth === 'auto') {
    const mode = envText(getEnv, 'MLS_AUTH_MODE').toLowerCase();
    auth = mode === 'oauth2' || mode === 'bearer' ? mode : (clientId && clientSecret ? 'oauth2' : 'bearer');
  }

  const missing = [];
  if (auth === 'oauth2') {
    if (!clientId) missing.push('MLS_CLIENT_ID');
    if (!clientSecret) missing.push('MLS_CLIENT_SECRET');
  } else if (!accessToken) {
    missing.push('MLS_ACCESS_TOKEN');
  }
  for (const name of preset.requires || []) if (!envText(getEnv, name)) missing.push(name);

  const dataset = envText(getEnv, 'MLS_DATASET_ID');
  const baseUrl = (envText(getEnv, 'MLS_API_BASE_URL') || preset.baseUrl)
    .replace('{dataset}', encodeURIComponent(dataset))
    .replace(/\/+$/, '');
  if (!baseUrl) missing.push('MLS_API_BASE_URL');
  const tokenUrl = envText(getEnv, 'MLS_TOKEN_URL') || preset.tokenUrl || '';
  if (auth === 'oauth2' && !tokenUrl) missing.push('MLS_TOKEN_URL');
  if (missing.length) return { kind: 'not_configured', provider, missing };

  const timeoutMs = Number(envText(getEnv, 'MLS_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
  const statuses = envText(getEnv, 'MLS_STANDARD_STATUS')
    .split(',').map((s) => s.trim()).filter(Boolean);

  return {
    kind: 'reso',
    provider,
    label: preset.label,
    baseUrl,
    auth,
    tokenUrl,
    scope: envText(getEnv, 'MLS_OAUTH_SCOPE') || preset.scope || '',
    clientId,
    clientSecret,
    accessToken,
    originatingSystem: envText(getEnv, 'MLS_ORIGINATING_SYSTEM'),
    addressStrategy: envText(getEnv, 'MLS_ADDRESS_FILTER') === 'unparsed' ? 'unparsed' : 'parts',
    statuses,
    maxTop: preset.maxTop,
    media: preset.media,
    orderBy: preset.orderBy,
    addressSearch: preset.addressSearch,
    timeoutMs,
    requireAuth: envText(getEnv, 'MLS_REQUIRE_AUTH').toLowerCase() !== 'false',
  };
}

/** OData query string with %20 for spaces ('+' is not a space in OData $filter). */
export function encodeODataQuery(params) {
  return Object.entries(params)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');
}

/** Build the Property search URL for a resolved RESO config. */
export function buildPropertySearchUrl(config, { address, listingId, limit = DEFAULT_LIMIT }) {
  let filter = '';
  if (listingId) filter = buildListingIdFilter(listingId);
  else if (address) filter = buildAddressFilter(parseAddressQuery(address), { strategy: config.addressStrategy });
  if (!filter) return null;

  const clauses = [filter];
  if (config.statuses?.length) {
    clauses.push(`(${config.statuses.map((s) => `StandardStatus eq ${odataString(s)}`).join(' or ')})`);
  }
  if (config.provider === 'mlsgrid') {
    clauses.unshift(`OriginatingSystemName eq ${odataString(config.originatingSystem)}`);
    clauses.push('MlgCanView eq true');
  }

  const select = [...RESO_SELECT_FIELDS];
  let expand = '';
  if (config.media === 'select') select.push('Media');
  else if (config.media === 'expand-select') expand = 'Media($select=MediaURL,Order,MediaCategory;$orderby=Order;$top=25)';
  else if (config.media === 'expand') expand = 'Media';

  const top = Math.max(1, Math.min(Number(limit) || DEFAULT_LIMIT, config.maxTop || DEFAULT_LIMIT, 10));
  const query = encodeODataQuery({
    $filter: clauses.join(' and '),
    $select: select.join(','),
    $expand: expand,
    $top: top,
    $orderby: config.orderBy ? 'ModificationTimestamp desc' : '',
  });
  return `${config.baseUrl}/Property?${query}`;
}

/** Parse provider rate-limit hints (Retry-After, Trestle Hour-Quota-ResetTime, Bridge *-RateLimit-Reset). */
export function retryAfterFromHeaders(headers, now = Date.now()) {
  const get = (name) => (headers && typeof headers.get === 'function' ? headers.get(name) : null);
  const retryAfter = get('Retry-After');
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (Number.isFinite(secs)) return Math.max(1000, secs * 1000);
    const at = Date.parse(retryAfter);
    if (Number.isFinite(at)) return Math.max(1000, at - now);
  }
  for (const name of ['Burst-RateLimit-Reset', 'Application-RateLimit-Reset', 'Hour-Quota-ResetTime']) {
    const raw = get(name);
    if (!raw) continue;
    const n = Number(raw);
    let at = NaN;
    if (Number.isFinite(n)) at = n > 1e12 ? n : n > 1e9 ? n * 1000 : now + n * 1000;
    else at = Date.parse(raw);
    if (Number.isFinite(at) && at > now) return Math.min(at - now, 60 * 60 * 1000);
  }
  return DEFAULT_RETRY_AFTER_MS;
}

class ProviderError extends Error {
  constructor(status, message, retryAfterMs) {
    super(message);
    this.lookupStatus = status;
    this.retryAfterMs = retryAfterMs;
  }
}

async function fetchWithTimeout(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (controller.signal.aborted) throw new ProviderError(LOOKUP_STATUS.TIMEOUT, 'Provider timed out');
    throw new ProviderError(LOOKUP_STATUS.UNAVAILABLE, err instanceof Error ? err.message : 'Network error');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * OAuth2 client-credentials token cache (Trestle-style: form body, no refresh token).
 * Dedupes concurrent fetches and renews 60s before expiry.
 */
export function createTokenSource(config, { fetch: fetchImpl = fetch, now = () => Date.now() } = {}) {
  if (config.auth !== 'oauth2') {
    return { get: async () => config.accessToken, invalidate: () => {} };
  }
  let cached = null;
  let inflight = null;
  const request = async () => {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });
    if (config.scope) body.set('scope', config.scope);
    const res = await fetchWithTimeout(fetchImpl, config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
    }, config.timeoutMs || DEFAULT_TIMEOUT_MS);
    if (res.status === 429) throw new ProviderError(LOOKUP_STATUS.RATE_LIMITED, 'Token quota', retryAfterFromHeaders(res.headers, now()));
    if (!res.ok) throw new ProviderError(LOOKUP_STATUS.UNAVAILABLE, `Token request failed (${res.status})`);
    const json = await res.json();
    if (!json?.access_token) throw new ProviderError(LOOKUP_STATUS.UNAVAILABLE, 'Token response had no access_token');
    const ttlMs = (Number(json.expires_in) || 3600) * 1000;
    cached = { token: json.access_token, expiresAt: now() + ttlMs - TOKEN_SKEW_MS };
    return cached.token;
  };
  return {
    async get() {
      if (cached && now() < cached.expiresAt) return cached.token;
      if (!inflight) inflight = request().finally(() => { inflight = null; });
      return inflight;
    },
    invalidate() { cached = null; },
  };
}

/**
 * RESO Web API adapter for Trestle, Bridge, Spark, MLS Grid or a generic RESO server.
 * @param {any} config - from resolveProviderConfig (kind 'reso')
 * @param {{ fetch?: typeof fetch, now?: () => number, tokenSource?: { get: () => Promise<string>, invalidate: () => void } }} [deps]
 */
export function createResoProvider(config, { fetch: fetchImpl = fetch, now = () => Date.now(), tokenSource = undefined } = {}) {
  const tokens = tokenSource || createTokenSource(config, { fetch: fetchImpl, now });

  async function get(url, retried = false) {
    const token = await tokens.get();
    const res = await fetchWithTimeout(fetchImpl, url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    }, config.timeoutMs || DEFAULT_TIMEOUT_MS);
    if (res.status === 401 && config.auth === 'oauth2' && !retried) {
      tokens.invalidate();
      return get(url, true);
    }
    if (res.status === 429) throw new ProviderError(LOOKUP_STATUS.RATE_LIMITED, 'Provider rate limit', retryAfterFromHeaders(res.headers, now()));
    if (res.status === 408 || res.status === 504) throw new ProviderError(LOOKUP_STATUS.TIMEOUT, `Provider timeout (${res.status})`);
    if (!res.ok) throw new ProviderError(LOOKUP_STATUS.UNAVAILABLE, `Provider error (${res.status})`);
    return res.json();
  }

  return {
    name: config.provider,
    sample: false,
    async search({ address, listingId, limit }) {
      if (!listingId && !config.addressSearch) return { status: LOOKUP_STATUS.UNSUPPORTED, matches: [] };
      const url = buildPropertySearchUrl(config, { address, listingId, limit });
      if (!url) return { status: LOOKUP_STATUS.INVALID_QUERY, matches: [] };
      try {
        const body = await get(url);
        const matches = mapResoCollection(body, { source: config.provider });
        return { status: matches.length ? LOOKUP_STATUS.OK : LOOKUP_STATUS.NO_MATCH, matches };
      } catch (err) {
        if (err instanceof ProviderError) {
          return { status: err.lookupStatus, matches: [], retryAfterMs: err.retryAfterMs, error: err.message };
        }
        return { status: LOOKUP_STATUS.UNAVAILABLE, matches: [], error: err instanceof Error ? err.message : 'Unknown error' };
      }
    },
  };
}

/**
 * Mock provider over RESO-shaped fixtures, using the same mapping as real feeds.
 * QA hooks: street number 429 → rate_limited, 408 → timeout, 503 → unavailable.
 */
export function createMockProvider({ fixtures = MOCK_RESO_PROPERTIES, latencyMs = 0 } = {}) {
  const wait = () => (latencyMs > 0 ? new Promise((r) => setTimeout(r, latencyMs)) : Promise.resolve());
  return {
    name: 'mock',
    sample: true,
    async search({ address, listingId, limit = DEFAULT_LIMIT }) {
      await wait();
      let rows;
      if (listingId) {
        rows = fixtures.filter((r) => r.ListingId === String(listingId).trim());
      } else {
        const parsed = parseAddressQuery(address);
        if (!parsed) return { status: LOOKUP_STATUS.INVALID_QUERY, matches: [] };
        if (parsed.streetNumber === '429') return { status: LOOKUP_STATUS.RATE_LIMITED, matches: [], retryAfterMs: 30_000 };
        if (parsed.streetNumber === '408') return { status: LOOKUP_STATUS.TIMEOUT, matches: [] };
        if (parsed.streetNumber === '503') return { status: LOOKUP_STATUS.UNAVAILABLE, matches: [] };
        rows = fixtures.filter((r) => String(r.StreetNumber) === parsed.streetNumber
          && String(r.StreetName || '').toUpperCase().replace(/[^A-Z0-9]/g, '').startsWith(parsed.streetNameToken)
          && (!parsed.postalCode || r.PostalCode === parsed.postalCode));
      }
      const matches = mapResoCollection(rows.slice(0, Math.min(Number(limit) || DEFAULT_LIMIT, 10)), { source: 'mock' });
      return { status: matches.length ? LOOKUP_STATUS.OK : LOOKUP_STATUS.NO_MATCH, matches };
    },
  };
}

/** Fixed-window limiter per caller key (best effort: Base44 isolates are short-lived). */
export function createRateLimiter({ limit = 20, windowMs = 60_000, now = () => Date.now() } = {}) {
  const hits = new Map();
  return {
    take(key) {
      const t = now();
      const entry = hits.get(key);
      if (!entry || t - entry.start >= windowMs) {
        hits.set(key, { start: t, count: 1 });
        if (hits.size > 5000) hits.delete(hits.keys().next().value);
        return { ok: true };
      }
      if (entry.count >= limit) return { ok: false, retryAfterMs: windowMs - (t - entry.start) };
      entry.count += 1;
      return { ok: true };
    },
  };
}

/** Small TTL cache to save provider quota on repeated lookups. */
export function createTtlCache({ max = 200, ttlMs = 5 * 60_000, now = () => Date.now() } = {}) {
  const map = new Map();
  return {
    get(key) {
      const hit = map.get(key);
      if (!hit) return undefined;
      if (now() > hit.expiresAt) { map.delete(key); return undefined; }
      return hit.value;
    },
    set(key, value) {
      map.delete(key);
      map.set(key, { value, expiresAt: now() + ttlMs });
      if (map.size > max) map.delete(map.keys().next().value);
    },
  };
}

/**
 * Transport-free request handler used by entry.ts (and unit tests).
 * @returns {Promise<{ httpStatus: number, payload: object }>}
 */
export async function handleLookupRequest({ body, config, provider, userKey, limiter, cache }) {
  const base = { provider: config.kind === 'reso' ? config.provider : config.kind === 'mock' ? 'mock' : null, sample: config.kind === 'mock' };
  const reply = (httpStatus, status, extra = {}) => ({ httpStatus, payload: { ...base, status, matches: [], ...extra } });

  if (config.kind === 'not_configured') return reply(200, LOOKUP_STATUS.NOT_CONFIGURED);

  const action = body?.action || 'search';
  if (action !== 'search') return reply(400, LOOKUP_STATUS.INVALID_QUERY, { error: 'Unknown action' });
  const address = typeof body?.address === 'string' ? body.address.trim().slice(0, 200) : '';
  const listingId = typeof body?.listingId === 'string' ? body.listingId.trim().slice(0, 40) : '';
  const limit = Math.min(Math.max(Number(body?.limit) || DEFAULT_LIMIT, 1), 10);
  if (!listingId && !parseAddressQuery(address)) return reply(200, LOOKUP_STATUS.INVALID_QUERY);

  // Lookup outcomes are always HTTP 200 with a `status` field, so the browser SDK
  // never throws for an expected state; only malformed requests get a 4xx.
  if (config.kind === 'reso' && config.requireAuth && !userKey) return reply(200, LOOKUP_STATUS.AUTH_REQUIRED);

  const gate = limiter?.take(userKey || 'anonymous');
  if (gate && !gate.ok) return reply(200, LOOKUP_STATUS.RATE_LIMITED, { retryAfterMs: gate.retryAfterMs });

  const cacheKey = `${base.provider}|${listingId ? `id:${listingId}` : `addr:${address.toUpperCase()}`}|${limit}`;
  const cached = cache?.get(cacheKey);
  if (cached) return { httpStatus: 200, payload: { ...base, ...cached, cached: true } };

  const result = await provider.search({ address, listingId, limit });
  const payload = {
    status: result.status,
    matches: result.matches || [],
    ...(result.retryAfterMs ? { retryAfterMs: result.retryAfterMs } : {}),
  };
  if (result.status === LOOKUP_STATUS.OK || result.status === LOOKUP_STATUS.NO_MATCH) cache?.set(cacheKey, payload);
  // `error` is for server logs only; entry.ts strips it before responding.
  return { httpStatus: 200, payload: { ...base, ...payload, ...(result.error ? { error: result.error } : {}) } };
}
