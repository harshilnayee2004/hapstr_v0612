/**
 * Local-only Vite middleware: PostHog geo for Admin Analytics.
 * Reads POSTHOG_PERSONAL_API_KEY from env (never sent to the browser).
 */
import { buildPosthogGeoFromRows } from '../src/features/admin/data/posthogGeoSnapshot.js';

function parseDays(url) {
  try {
    const days = Number(new URL(url, 'http://local').searchParams.get('days') || 30);
    if (!Number.isFinite(days)) return 30;
    return Math.min(90, Math.max(1, Math.round(days)));
  } catch {
    return 30;
  }
}

async function runHogQL({ host, projectId, apiKey, days }) {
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
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const detail = typeof json.detail === 'string' ? json.detail : text.slice(0, 240);
    throw new Error(`PostHog query failed (${res.status}): ${detail}`);
  }

  const columns = json.columns || [];
  const results = json.results || [];
  const idx = (name) => columns.indexOf(name);

  return results.map((row) => ({
    country: String(row[idx('country')] ?? row[0] ?? 'Unknown'),
    country_code: String(row[idx('country_code')] ?? row[1] ?? ''),
    region: String(row[idx('region')] ?? row[2] ?? 'Unknown'),
    city: String(row[idx('city')] ?? row[3] ?? 'Unknown'),
    events: Number(row[idx('events')] ?? row[4] ?? 0),
    users: Number(row[idx('users')] ?? row[5] ?? 0),
  }));
}

async function runRecent({ host, projectId, apiKey, days }) {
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
  properties.$browser AS browser,
  properties.$os AS os,
  properties.$device_type AS device
FROM events
WHERE timestamp >= now() - INTERVAL ${Math.min(days, 14)} DAY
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
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
  });
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  if (!json) return [];
  const columns = json.columns || [];
  const results = json.results || [];
  const i = (name) => columns.indexOf(name);
  return results.map((row) => ({
    timestamp: String(row[i('timestamp')] ?? ''),
    distinct_id: String(row[i('distinct_id')] ?? ''),
    country: String(row[i('country')] ?? '') || null,
    region: String(row[i('region')] ?? '') || null,
    city: String(row[i('city')] ?? '') || null,
    lat: row[i('lat')] != null ? Number(row[i('lat')]) : null,
    lng: row[i('lng')] != null ? Number(row[i('lng')]) : null,
    pathname: String(row[i('pathname')] ?? '') || null,
    browser: String(row[i('browser')] ?? '') || null,
    os: String(row[i('os')] ?? '') || null,
    device: String(row[i('device')] ?? '') || null,
  }));
}

export function posthogGeoDevPlugin(env = {}) {
  return {
    name: 'hapstr-posthog-geo-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/__admin/posthog-geo')) return next();

        const apiKey = env.POSTHOG_PERSONAL_API_KEY || env.POSTHOG_API_KEY || '';
        const projectId = env.POSTHOG_PROJECT_ID || '526357';
        const host = (env.POSTHOG_HOST || 'https://us.posthog.com').replace(/\/$/, '');
        const days = parseDays(req.url);

        res.setHeader('Content-Type', 'application/json');

        if (!apiKey) {
          res.statusCode = 200;
          res.end(
            JSON.stringify({
              configured: false,
              liveStatus: 'needs_api_key',
              days,
              error: 'POSTHOG_PERSONAL_API_KEY missing in .env.local',
            }),
          );
          return;
        }

        try {
          const [locations, recent] = await Promise.all([
            runHogQL({ host, projectId, apiKey, days }),
            runRecent({ host, projectId, apiKey, days }),
          ]);
          const payload = buildPosthogGeoFromRows(locations, {
            days,
            source: 'query',
          });
          payload.recent = recent;
          payload.liveStatus = 'live';
          payload.configured = true;
          payload.note =
            'Live PostHog GeoIP via local Vite middleware (dev). Country / region / city from IP.';
          res.statusCode = 200;
          res.end(JSON.stringify(payload));
        } catch (err) {
          res.statusCode = 502;
          res.end(
            JSON.stringify({
              configured: true,
              liveStatus: 'error',
              days,
              error: err?.message || 'PostHog geo request failed',
            }),
          );
        }
      });
    },
  };
}
