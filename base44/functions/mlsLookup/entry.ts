import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  createMockProvider,
  createRateLimiter,
  createResoProvider,
  createTtlCache,
  handleLookupRequest,
  resolveProviderConfig,
} from './providers.js';

/**
 * Property records lookup for Add Home (address → listing details).
 *
 * POST { action: 'search', address?: string, listingId?: string, limit?: number }
 * → 200 { status, provider, sample, matches: NormalizedRecord[], retryAfterMs? }
 *
 * Credentials come only from server-side env vars (Base44 Dashboard → Secrets):
 * MLS_PROVIDER, MLS_API_BASE_URL, MLS_TOKEN_URL, MLS_CLIENT_ID, MLS_CLIENT_SECRET,
 * MLS_ACCESS_TOKEN, MLS_DATASET_ID, MLS_ORIGINATING_SYSTEM, ... (see docs/mls-integration.md).
 * They are never returned to the browser. With no MLS_PROVIDER set, local dev (or
 * MLS_ALLOW_MOCK=true) uses the mock; production answers `not_configured`.
 */

const limiter = createRateLimiter({ limit: 20, windowMs: 60_000 });
const cache = createTtlCache({ max: 200, ttlMs: 5 * 60_000 });
let providerCache: { key: string; provider: any } | null = null;

function isLocalDev(req: Request): boolean {
  const apiUrl = req.headers.get('Base44-Api-Url') || '';
  if (/localhost|127\.0\.0\.1/i.test(apiUrl)) return true;
  try {
    const host = new URL(req.url).hostname;
    if (host === 'localhost' || host === '127.0.0.1') return true;
  } catch {
    // ignore
  }
  const denoEnv = Deno.env.get('DENO_ENV') || Deno.env.get('BASE44_ENV') || '';
  return /^(dev|development|local)$/i.test(denoEnv);
}

function providerFor(config: any) {
  if (config.kind === 'mock') return createMockProvider();
  // Reuse the adapter across requests in this isolate so the OAuth token stays cached.
  const key = [config.provider, config.baseUrl, config.auth, config.clientId, config.tokenUrl].join('|');
  if (!providerCache || providerCache.key !== key) {
    providerCache = { key, provider: createResoProvider(config) };
  }
  return providerCache.provider;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 });
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const config = resolveProviderConfig((name: string) => Deno.env.get(name), { localDev: isLocalDev(req) });
    if (config.kind === 'not_configured' && config.missing?.length && config.provider) {
      // Names only, never values.
      console.warn('[mlsLookup] provider not configured; missing:', config.missing.join(', '));
    }
    const user = await base44.auth.me().catch(() => null);
    const userKey = user?.id ? String(user.id) : (user?.email ? String(user.email).toLowerCase() : '');
    const provider = config.kind === 'not_configured' ? null : providerFor(config);

    const { httpStatus, payload } = await handleLookupRequest({ body, config, provider, userKey, limiter, cache });
    if ((payload as any).error) console.warn('[mlsLookup]', (payload as any).status, (payload as any).error);
    const { error: _omit, ...safePayload } = payload as Record<string, unknown>;
    return Response.json(safePayload, { status: httpStatus });
  } catch (error) {
    console.error('[mlsLookup] failed', error instanceof Error ? error.message : error);
    return Response.json({ status: 'unavailable', provider: null, sample: false, matches: [] }, { status: 200 });
  }
});
