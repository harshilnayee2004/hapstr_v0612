import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

/**
 * PostHog GeoIP for HapSTR Admin → Analytics.
 *
 * Secrets (Base44 app env):
 *   POSTHOG_PERSONAL_API_KEY  — personal API key with endpoint:read + query:read
 *   POSTHOG_PROJECT_ID        — optional, defaults to HapSTR-prod 526357
 *   POSTHOG_HOST              — optional, defaults to https://us.posthog.com
 *
 * Create key: https://us.posthog.com/settings/user-api-keys
 * Scopes: endpoint:read, query:read
 */

const PLATFORM_ADMIN_EMAILS = [
  'hapstrca@gmail.com',
  'harshilnayee2004@gmail.com',
].map((e) => e.toLowerCase());

const DEFAULT_PROJECT_ID = '526357';
const DEFAULT_HOST = 'https://us.posthog.com';
const GEO_ENDPOINT = 'hapstr-admin-geo-30d';

const POSTHOG_LINKS = {
  dashboard: 'https://us.posthog.com/project/526357/dashboard/2391814',
  webGeo: 'https://us.posthog.com/project/526357/web?tab=geography',
  worldMap: 'https://us.posthog.com/project/526357/insights/iBa0xvTK',
  cityTable: 'https://us.posthog.com/project/526357/insights/rv74CgzJ',
  endpoint: 'https://us.posthog.com/project/526357/endpoints/hapstr-admin-geo-30d',
};

function normalizeEmail(email?: string | null): string {
  return String(email || '').trim().toLowerCase();
}

function isPlatformAdmin(user: { role?: string; email?: string } | null | undefined) {
  if (!user) return false;
  if (PLATFORM_ADMIN_EMAILS.includes(normalizeEmail(user.email))) return true;
  return user.role === 'admin';
}

function parseDays(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 30;
  return Math.min(90, Math.max(1, Math.round(n)));
}

function rowsFromEndpointPayload(payload: Record<string, unknown>) {
  const results = payload?.results ?? payload?.result ?? payload?.rows;
  if (Array.isArray(results)) {
    // HogQL endpoint: { results: [[country, region, city, events, users], ...] }
    if (results.length && Array.isArray(results[0])) {
      return (results as unknown[][]).map((row) => ({
        country: String(row[0] ?? 'Unknown'),
        region: String(row[1] ?? 'Unknown'),
        city: String(row[2] ?? 'Unknown'),
        events: Number(row[3] || 0),
        users: Number(row[4] || 0),
      }));
    }
    // Object rows
    return (results as Record<string, unknown>[]).map((row) => ({
      country: String(row.country ?? 'Unknown'),
      region: String(row.region ?? 'Unknown'),
      city: String(row.city ?? 'Unknown'),
      events: Number(row.events || 0),
      users: Number(row.users || 0),
    }));
  }
  return [];
}

function aggregate(locations: { country: string; region: string; city: string; events: number; users: number }[]) {
  const byCountry = new Map<string, { users: number; events: number }>();
  const byRegion = new Map<string, { users: number; events: number; country: string }>();
  const byCity = new Map<string, { users: number; events: number; region: string; country: string }>();

  for (const row of locations) {
    const c = row.country || 'Unknown';
    const r = row.region || 'Unknown';
    const city = row.city || 'Unknown';
    const users = Number(row.users) || 0;
    const events = Number(row.events) || 0;

    const cPrev = byCountry.get(c) || { users: 0, events: 0 };
    byCountry.set(c, { users: cPrev.users + users, events: cPrev.events + events });

    const regionKey = `${c} · ${r}`;
    const rPrev = byRegion.get(regionKey) || { users: 0, events: 0, country: c };
    byRegion.set(regionKey, { users: rPrev.users + users, events: rPrev.events + events, country: c });

    const cityKey = `${city}, ${r}, ${c}`;
    const cityPrev = byCity.get(cityKey) || { users: 0, events: 0, region: r, country: c };
    byCity.set(cityKey, {
      users: cityPrev.users + users,
      events: cityPrev.events + events,
      region: r,
      country: c,
    });
  }

  const toShare = (entries: [string, { users: number; events: number }][]) => {
    const total = entries.reduce((s, [, v]) => s + v.users, 0) || 1;
    return entries
      .map(([name, v]) => ({
        name,
        users: v.users,
        events: v.events,
        value: Math.round((v.users / total) * 100),
        count: v.users,
      }))
      .sort((a, b) => b.users - a.users);
  };

  return {
    countries: toShare([...byCountry.entries()]),
    regions: [...byRegion.entries()]
      .map(([name, v]) => ({
        name,
        users: v.users,
        events: v.events,
        country: v.country,
        count: v.users,
        value: 0,
      }))
      .sort((a, b) => b.users - a.users)
      .slice(0, 40),
    cities: [...byCity.entries()]
      .map(([name, v]) => ({
        name,
        users: v.users,
        events: v.events,
        region: v.region,
        country: v.country,
        count: v.users,
        value: 0,
      }))
      .sort((a, b) => b.users - a.users)
      .slice(0, 50),
  };
}

async function runEndpoint(host: string, projectId: string, apiKey: string) {
  const paths = [
    `${host}/api/environments/${projectId}/endpoints/${GEO_ENDPOINT}/run`,
    `${host}/api/projects/${projectId}/endpoints/${GEO_ENDPOINT}/run`,
  ];
  let lastError = '';
  for (const url of paths) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh: 'cache', limit: 100 }),
    });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { raw: text };
    }
    if (res.ok) return { ok: true as const, data: json };
    lastError = `HTTP ${res.status}: ${typeof json.detail === 'string' ? json.detail : text.slice(0, 200)}`;
  }
  return { ok: false as const, error: lastError || 'Endpoint request failed' };
}

async function runHogQL(host: string, projectId: string, apiKey: string, days: number) {
  const query = `
SELECT
  coalesce(nullIf(properties.$geoip_country_name, ''), 'Unknown') AS country,
  coalesce(nullIf(properties.$geoip_country_code, ''), '') AS country_code,
  coalesce(nullIf(properties.$geoip_subdivision_1_name, ''), 'Unknown') AS region,
  coalesce(nullIf(properties.$geoip_city_name, ''), 'Unknown') AS city,
  count() AS events,
  uniq(person_id) AS users
FROM events
WHERE timestamp >= now() - INTERVAL ${days} DAY
  AND event = '$pageview'
GROUP BY country, country_code, region, city
ORDER BY users DESC
LIMIT 100
`.trim();

  const res = await fetch(`${host}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: { kind: 'HogQLQuery', query },
    }),
  });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const detail = typeof json.detail === 'string' ? json.detail : text.slice(0, 200);
    return { ok: false as const, error: `HTTP ${res.status}: ${detail}` };
  }

  const columns = (json.columns as string[]) || [];
  const results = (json.results as unknown[][]) || [];
  const idx = (name: string) => columns.indexOf(name);

  const locations = results.map((row) => ({
    country: String(row[idx('country')] ?? row[0] ?? 'Unknown'),
    country_code: String(row[idx('country_code')] ?? row[1] ?? ''),
    region: String(row[idx('region')] ?? row[2] ?? 'Unknown'),
    city: String(row[idx('city')] ?? row[3] ?? 'Unknown'),
    events: Number(row[idx('events')] ?? row[4] ?? 0),
    users: Number(row[idx('users')] ?? row[5] ?? 0),
  }));

  return { ok: true as const, locations };
}

async function runRecentVisitors(host: string, projectId: string, apiKey: string, days: number) {
  const query = `
SELECT
  timestamp,
  distinct_id,
  properties.$geoip_country_name AS country,
  properties.$geoip_subdivision_1_name AS region,
  properties.$geoip_city_name AS city,
  properties.$geoip_latitude AS lat,
  properties.$geoip_longitude AS lng,
  properties.$pathname AS pathname,
  properties.$current_url AS url,
  properties.$browser AS browser,
  properties.$os AS os,
  properties.$device_type AS device
FROM events
WHERE timestamp >= now() - INTERVAL ${days} DAY
  AND event = '$pageview'
  AND properties.$geoip_country_name IS NOT NULL
ORDER BY timestamp DESC
LIMIT 200
`.trim();

  const res = await fetch(`${host}/api/projects/${projectId}/query/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: { kind: 'HogQLQuery', query },
    }),
  });
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  if (!json) return [];
  const columns = (json.columns as string[]) || [];
  const results = (json.results as unknown[][]) || [];
  const i = (name: string) => columns.indexOf(name);

  return results.map((row) => ({
    timestamp: String(row[i('timestamp')] ?? ''),
    distinct_id: String(row[i('distinct_id')] ?? ''),
    country: String(row[i('country')] ?? '') || null,
    region: String(row[i('region')] ?? '') || null,
    city: String(row[i('city')] ?? '') || null,
    lat: row[i('lat')] != null ? Number(row[i('lat')]) : null,
    lng: row[i('lng')] != null ? Number(row[i('lng')]) : null,
    pathname: String(row[i('pathname')] ?? '') || null,
    url: String(row[i('url')] ?? '') || null,
    browser: String(row[i('browser')] ?? '') || null,
    os: String(row[i('os')] ?? '') || null,
    device: String(row[i('device')] ?? '') || null,
  }));
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isPlatformAdmin(user)) {
      return Response.json({ error: 'Admin access required' }, { status: 403 });
    }

    let days = 30;
    try {
      const body = await req.json();
      days = parseDays(body?.days);
    } catch {
      /* GET / empty body */
    }

    const apiKey = Deno.env.get('POSTHOG_PERSONAL_API_KEY') || Deno.env.get('POSTHOG_API_KEY') || '';
    const projectId = Deno.env.get('POSTHOG_PROJECT_ID') || DEFAULT_PROJECT_ID;
    const host = (Deno.env.get('POSTHOG_HOST') || DEFAULT_HOST).replace(/\/$/, '');

    if (!apiKey) {
      return Response.json({
        configured: false,
        days,
        locations: [],
        countries: [],
        regions: [],
        cities: [],
        recent: [],
        totals: { locations: 0, users: 0, events: 0 },
        links: POSTHOG_LINKS,
        setup: {
          message:
            'Add POSTHOG_PERSONAL_API_KEY in Base44 app secrets (scopes: endpoint:read, query:read). Project id defaults to 526357.',
          keyUrl: 'https://us.posthog.com/settings/user-api-keys',
        },
        note: 'PostHog GeoIP is city/region level — not street address.',
      });
    }

    // Prefer HogQL so `days` is honored; fall back to the fixed 30d endpoint.
    let locations: {
      country: string;
      country_code?: string;
      region: string;
      city: string;
      events: number;
      users: number;
    }[] = [];
    let source: 'query' | 'endpoint' = 'query';
    let queryError = '';

    const hog = await runHogQL(host, projectId, apiKey, days);
    if (hog.ok) {
      locations = hog.locations;
    } else {
      queryError = hog.error;
      const ep = await runEndpoint(host, projectId, apiKey);
      if (ep.ok) {
        source = 'endpoint';
        locations = rowsFromEndpointPayload(ep.data);
      } else {
        return Response.json(
          {
            configured: true,
            error: queryError || ep.error,
            days,
            locations: [],
            countries: [],
            regions: [],
            cities: [],
            recent: [],
            links: POSTHOG_LINKS,
            note: 'PostHog GeoIP is city/region level — not street address.',
          },
          { status: 502 },
        );
      }
    }

    const recent = await runRecentVisitors(host, projectId, apiKey, Math.min(days, 14)).catch(() => []);
    const agg = aggregate(locations);
    const totalUsers = locations.reduce((s, r) => s + (Number(r.users) || 0), 0);
    const totalEvents = locations.reduce((s, r) => s + (Number(r.events) || 0), 0);

    // Fill share % on regions/cities
    const regionTotal = agg.regions.reduce((s, r) => s + r.users, 0) || 1;
    const cityTotal = agg.cities.reduce((s, r) => s + r.users, 0) || 1;
    agg.regions = agg.regions.map((r) => ({
      ...r,
      value: Math.round((r.users / regionTotal) * 100),
    }));
    agg.cities = agg.cities.map((r) => ({
      ...r,
      value: Math.round((r.users / cityTotal) * 100),
    }));

    return Response.json({
      configured: true,
      source,
      days,
      locations,
      countries: agg.countries,
      regions: agg.regions,
      cities: agg.cities,
      recent,
      totals: {
        locations: locations.length,
        users: totalUsers,
        events: totalEvents,
      },
      links: POSTHOG_LINKS,
      note: 'PostHog GeoIP resolves country, state/region, and city from IP — not exact street address.',
      queryError: queryError || undefined,
    });
  } catch (error) {
    const message = error?.message || 'Failed to load PostHog geography';
    const status =
      message === 'Unauthorized' || message.includes('Admin access')
        ? message === 'Unauthorized'
          ? 401
          : 403
        : 500;
    return Response.json({ error: message }, { status });
  }
});
