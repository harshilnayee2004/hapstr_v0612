import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOOKUP_STATUS,
  buildPropertySearchUrl,
  createMockProvider,
  createRateLimiter,
  createResoProvider,
  createTokenSource,
  createTtlCache,
  handleLookupRequest,
  resolveProviderConfig,
  retryAfterFromHeaders,
} from './providers.js';
import { MOCK_RESO_PROPERTIES } from './mockFixtures.js';

const envOf = (vars) => (name) => vars[name];
const json = (status, body, headers = {}) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: new Headers(headers),
  json: async () => body,
});

test('no MLS env vars: mock in local dev, not_configured in production', () => {
  assert.equal(resolveProviderConfig(envOf({}), { localDev: true }).kind, 'mock');
  assert.equal(resolveProviderConfig(envOf({}), { localDev: false }).kind, 'not_configured');
  assert.equal(resolveProviderConfig(envOf({ MLS_ALLOW_MOCK: 'true' })).kind, 'mock');
  assert.equal(resolveProviderConfig(envOf({ MLS_PROVIDER: 'mock' })).kind, 'mock');
});

test('unknown provider and missing credentials are not_configured (names only)', () => {
  assert.equal(resolveProviderConfig(envOf({ MLS_PROVIDER: 'zillow' })).kind, 'not_configured');
  const t = resolveProviderConfig(envOf({ MLS_PROVIDER: 'trestle', MLS_CLIENT_ID: 'id' }));
  assert.equal(t.kind, 'not_configured');
  assert.deepEqual(t.missing, ['MLS_CLIENT_SECRET']);
  assert.deepEqual(resolveProviderConfig(envOf({ MLS_PROVIDER: 'bridge', MLS_ACCESS_TOKEN: 'x' })).missing, ['MLS_DATASET_ID']);
  assert.deepEqual(resolveProviderConfig(envOf({ MLS_PROVIDER: 'mlsgrid', MLS_ACCESS_TOKEN: 'x' })).missing, ['MLS_ORIGINATING_SYSTEM']);
  assert.deepEqual(resolveProviderConfig(envOf({ MLS_PROVIDER: 'reso', MLS_ACCESS_TOKEN: 'x' })).missing, ['MLS_API_BASE_URL']);
});

test('provider presets: switching provider is config only', () => {
  const trestle = resolveProviderConfig(envOf({ MLS_PROVIDER: 'trestle', MLS_CLIENT_ID: 'id', MLS_CLIENT_SECRET: 's' }));
  assert.equal(trestle.auth, 'oauth2');
  assert.equal(trestle.tokenUrl, 'https://api.cotality.com/trestle/oidc/connect/token');
  assert.equal(trestle.scope, 'api');
  assert.equal(trestle.baseUrl, 'https://api.cotality.com/trestle/odata');
  assert.equal(trestle.requireAuth, true);

  const bridge = resolveProviderConfig(envOf({ MLS_PROVIDER: 'bridge', MLS_ACCESS_TOKEN: 't', MLS_DATASET_ID: 'test' }));
  assert.equal(bridge.baseUrl, 'https://api.bridgedataoutput.com/api/v2/OData/test');
  assert.equal(bridge.auth, 'bearer');

  const spark = resolveProviderConfig(envOf({ MLS_PROVIDER: 'spark', MLS_ACCESS_TOKEN: 't', MLS_API_BASE_URL: 'https://replication.sparkapi.com/Version/3/Reso/OData/' }));
  assert.equal(spark.baseUrl, 'https://replication.sparkapi.com/Version/3/Reso/OData', 'override wins, trailing slash trimmed');

  const generic = resolveProviderConfig(envOf({ MLS_PROVIDER: 'reso', MLS_API_BASE_URL: 'https://x.test/odata', MLS_CLIENT_ID: 'a', MLS_CLIENT_SECRET: 'b', MLS_TOKEN_URL: 'https://x.test/token' }));
  assert.equal(generic.auth, 'oauth2');
});

test('search URLs follow each platform\'s limits and quirks', () => {
  const trestle = resolveProviderConfig(envOf({ MLS_PROVIDER: 'trestle', MLS_CLIENT_ID: 'id', MLS_CLIENT_SECRET: 's', MLS_STANDARD_STATUS: 'Active,Coming Soon' }));
  const u = new URL(buildPropertySearchUrl(trestle, { address: '101 QA Test Lane, SF, CA 94116', limit: 5 }));
  assert.equal(u.origin + u.pathname, 'https://api.cotality.com/trestle/odata/Property');
  assert.equal(u.searchParams.get('$filter'), "StreetNumber eq '101' and startswith(toupper(StreetName),'QA') and PostalCode eq '94116' and (StandardStatus eq 'Active' or StandardStatus eq 'Coming Soon')");
  assert.match(u.searchParams.get('$expand'), /^Media\(\$select=MediaURL/);
  assert.equal(u.searchParams.get('$top'), '5');
  assert.ok(!u.search.includes('+'), 'spaces encoded as %20, not +');

  const spark = resolveProviderConfig(envOf({ MLS_PROVIDER: 'spark', MLS_ACCESS_TOKEN: 't' }));
  const s = new URL(buildPropertySearchUrl(spark, { address: '101 QA Test Lane', limit: 50 }));
  assert.equal(s.searchParams.get('$top'), '10', 'capped at 10 (Spark allows 25)');
  assert.equal(s.searchParams.get('$expand'), 'Media');

  const bridge = resolveProviderConfig(envOf({ MLS_PROVIDER: 'bridge', MLS_ACCESS_TOKEN: 't', MLS_DATASET_ID: 'test' }));
  const b = new URL(buildPropertySearchUrl(bridge, { address: '101 QA Test Lane' }));
  assert.ok(b.searchParams.get('$select').split(',').includes('Media'));
  assert.equal(b.searchParams.get('$expand'), null);

  const grid = resolveProviderConfig(envOf({ MLS_PROVIDER: 'mlsgrid', MLS_ACCESS_TOKEN: 't', MLS_ORIGINATING_SYSTEM: 'actris' }));
  const g = new URL(buildPropertySearchUrl(grid, { listingId: 'ACT123' }));
  assert.equal(g.searchParams.get('$filter'), "OriginatingSystemName eq 'actris' and ListingId eq 'ACT123' and MlgCanView eq true");
  assert.equal(g.searchParams.get('$orderby'), null);

  assert.equal(buildPropertySearchUrl(trestle, { address: 'Main' }), null);
});

test('OAuth2 client-credentials token is cached, deduped and renewed', async () => {
  let t = 0;
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: init.body });
    return json(200, { access_token: `tok${calls.length}`, expires_in: 28800, token_type: 'Bearer' });
  };
  const config = { auth: 'oauth2', tokenUrl: 'https://api.cotality.com/trestle/oidc/connect/token', clientId: 'id', clientSecret: 'sec', scope: 'api', timeoutMs: 1000 };
  const src = createTokenSource(config, { fetch: fetchImpl, now: () => t });
  const [a, b] = await Promise.all([src.get(), src.get()]);
  assert.equal(a, 'tok1');
  assert.equal(b, 'tok1');
  assert.equal(calls.length, 1, 'concurrent calls share one token request');
  const body = new URLSearchParams(calls[0].body);
  assert.equal(body.get('grant_type'), 'client_credentials');
  assert.equal(body.get('scope'), 'api');
  t = 28800 * 1000 - 30_000; // inside the 60s renewal window
  assert.equal(await src.get(), 'tok2');
  src.invalidate();
  assert.equal(await src.get(), 'tok3');
});

test('RESO adapter: 401 refreshes the token once, then succeeds', async () => {
  const config = resolveProviderConfig(envOf({ MLS_PROVIDER: 'trestle', MLS_CLIENT_ID: 'id', MLS_CLIENT_SECRET: 's' }));
  let tokenCalls = 0;
  let dataCalls = 0;
  const fetchImpl = async (url) => {
    if (url.includes('/connect/token')) { tokenCalls += 1; return json(200, { access_token: `t${tokenCalls}`, expires_in: 3600 }); }
    dataCalls += 1;
    if (dataCalls === 1) return json(401, {});
    return json(200, { value: [MOCK_RESO_PROPERTIES[0]] });
  };
  const provider = createResoProvider(config, { fetch: fetchImpl });
  const res = await provider.search({ address: '101 QA Test Lane' });
  assert.equal(res.status, LOOKUP_STATUS.OK);
  assert.equal(res.matches[0].source, 'trestle');
  assert.equal(tokenCalls, 2);
});

test('RESO adapter maps 429, 504, 500, network errors and timeouts', async () => {
  const config = resolveProviderConfig(envOf({ MLS_PROVIDER: 'bridge', MLS_ACCESS_TOKEN: 't', MLS_DATASET_ID: 'test', MLS_TIMEOUT_MS: '50' }));
  const run = (fetchImpl) => createResoProvider(config, { fetch: fetchImpl, now: () => 0 }).search({ address: '101 QA Test Lane' });
  const limited = await run(async () => json(429, {}, { 'Retry-After': '12' }));
  assert.equal(limited.status, LOOKUP_STATUS.RATE_LIMITED);
  assert.equal(limited.retryAfterMs, 12_000);
  assert.equal((await run(async () => json(504, {}))).status, LOOKUP_STATUS.TIMEOUT);
  assert.equal((await run(async () => json(500, {}))).status, LOOKUP_STATUS.UNAVAILABLE);
  assert.equal((await run(async () => { throw new TypeError('fetch failed'); })).status, LOOKUP_STATUS.UNAVAILABLE);
  const hang = (url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))));
  assert.equal((await run(hang)).status, LOOKUP_STATUS.TIMEOUT);
  assert.equal((await run(async () => json(200, { value: [] }))).status, LOOKUP_STATUS.NO_MATCH);
});

test('MLS Grid has no live address search: unsupported, but ListingId works', async () => {
  const config = resolveProviderConfig(envOf({ MLS_PROVIDER: 'mlsgrid', MLS_ACCESS_TOKEN: 't', MLS_ORIGINATING_SYSTEM: 'actris' }));
  const provider = createResoProvider(config, { fetch: async () => json(200, { value: [MOCK_RESO_PROPERTIES[0]] }) });
  assert.equal((await provider.search({ address: '101 QA Test Lane' })).status, LOOKUP_STATUS.UNSUPPORTED);
  assert.equal((await provider.search({ listingId: 'QAHEP0001' })).status, LOOKUP_STATUS.OK);
});

test('rate-limit hints from Trestle and Bridge headers', () => {
  const now = Date.UTC(2026, 11, 5, 13, 0, 0); // Trestle sends a Unix timestamp in ms
  assert.equal(retryAfterFromHeaders(new Headers({ 'Hour-Quota-ResetTime': String(now + 90_000) }), now), 90_000);
  assert.equal(retryAfterFromHeaders(new Headers({ 'Burst-RateLimit-Reset': '1970-01-01T00:01:00Z' }), 0), 60_000);
  assert.equal(retryAfterFromHeaders(new Headers({}), 0), 60_000);
});

test('mock provider matches fixtures and exposes QA failure hooks', async () => {
  const mock = createMockProvider();
  const both = await mock.search({ address: '101 QA Test Lane' });
  assert.equal(both.status, LOOKUP_STATUS.OK);
  assert.equal(both.matches.length, 2);
  assert.ok(both.matches.every((m) => m.source === 'mock'));
  assert.equal((await mock.search({ address: '2200 Sample Ct, SF, CA 94122' })).matches[0].id, 'qa-hep-0003');
  assert.equal((await mock.search({ address: '101 QA Test Lane, 94999' })).status, LOOKUP_STATUS.NO_MATCH);
  assert.equal((await mock.search({ address: '429 QA Test Lane' })).status, LOOKUP_STATUS.RATE_LIMITED);
  assert.equal((await mock.search({ address: '408 QA Test Lane' })).status, LOOKUP_STATUS.TIMEOUT);
  assert.equal((await mock.search({ address: '503 QA Test Lane' })).status, LOOKUP_STATUS.UNAVAILABLE);
  assert.equal((await mock.search({ address: 'QA' })).status, LOOKUP_STATUS.INVALID_QUERY);
});

test('handleLookupRequest: auth, validation, per-user limit and cache', async () => {
  let searches = 0;
  const provider = { search: async () => { searches += 1; return { status: 'ok', matches: [{ id: 'x' }] }; } };
  const reso = resolveProviderConfig(envOf({ MLS_PROVIDER: 'spark', MLS_ACCESS_TOKEN: 't' }));
  const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: () => 0 });
  const cache = createTtlCache();
  const body = { action: 'search', address: '101 QA Test Lane' };

  assert.equal((await handleLookupRequest({ body, config: { kind: 'not_configured' }, provider: null })).payload.status, 'not_configured');
  assert.equal((await handleLookupRequest({ body, config: reso, provider })).payload.status, 'auth_required');
  assert.equal((await handleLookupRequest({ body: { address: 'x' }, config: reso, provider, userKey: 'u1' })).payload.status, 'invalid_query');
  assert.equal((await handleLookupRequest({ body: { action: 'delete' }, config: reso, provider, userKey: 'u1' })).httpStatus, 400);

  const first = await handleLookupRequest({ body, config: reso, provider, userKey: 'u1', limiter, cache });
  assert.equal(first.payload.status, 'ok');
  assert.equal(first.payload.provider, 'spark');
  assert.equal(first.payload.sample, false);
  const second = await handleLookupRequest({ body, config: reso, provider, userKey: 'u1', limiter, cache });
  assert.equal(second.payload.cached, true);
  assert.equal(searches, 1);
  const third = await handleLookupRequest({ body, config: reso, provider, userKey: 'u1', limiter, cache });
  assert.equal(third.payload.status, 'rate_limited');
  assert.equal(third.httpStatus, 200);

  const mock = await handleLookupRequest({ body, config: { kind: 'mock' }, provider: createMockProvider() });
  assert.equal(mock.payload.sample, true, 'mock needs no sign-in and is flagged as sample data');
  assert.equal(mock.payload.status, 'ok');
});
