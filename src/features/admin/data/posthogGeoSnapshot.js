/**
 * Last-known PostHog GeoIP snapshot (HapSTR-prod project 526357).
 * Used when admin/posthogGeo is not deployed yet or the API key is missing.
 * Refresh by re-running the hapstr-admin-geo-30d endpoint.
 */
export const POSTHOG_GEO_SNAPSHOT_AT = '2026-11-21T08:28:25.982Z';

/** @type {{ country: string, region: string, city: string, events: number, users: number }[]} */
export const POSTHOG_GEO_SNAPSHOT_ROWS = [
  { country: 'United States', region: 'Unknown', city: 'Unknown', events: 199, users: 111 },
  { country: 'United States', region: 'California', city: 'San Jose', events: 15, users: 12 },
  { country: 'United States', region: 'California', city: 'Santa Clara', events: 12, users: 11 },
  { country: 'United States', region: 'California', city: 'Berkeley', events: 1763, users: 7 },
  { country: 'United States', region: 'Virginia', city: 'Dulles', events: 11, users: 6 },
  { country: 'Japan', region: 'Unknown', city: 'Unknown', events: 8, users: 6 },
  { country: 'United Kingdom', region: 'Unknown', city: 'Unknown', events: 6, users: 4 },
  { country: 'Singapore', region: 'Unknown', city: 'Singapore', events: 4, users: 4 },
  { country: 'Taiwan', region: 'Taipei City', city: 'Taipei', events: 26, users: 4 },
  { country: 'United States', region: 'California', city: 'San Francisco', events: 6, users: 3 },
  { country: 'United States', region: 'Iowa', city: 'Des Moines', events: 5, users: 3 },
  { country: 'United States', region: 'New York', city: 'New York', events: 5, users: 3 },
  { country: 'United States', region: 'Oregon', city: 'Boardman', events: 4, users: 3 },
  { country: 'United States', region: 'California', city: 'Los Angeles', events: 24, users: 3 },
  { country: 'United States', region: 'Illinois', city: 'Chicago', events: 4, users: 3 },
  { country: 'Japan', region: 'Osaka', city: 'Osaka', events: 4, users: 3 },
  { country: 'Canada', region: 'British Columbia', city: 'Burnaby', events: 197, users: 3 },
  { country: 'India', region: 'Gujarat', city: 'Ahmedabad', events: 121, users: 2 },
  { country: 'Romania', region: 'Bucharest', city: 'Bucharest', events: 9, users: 2 },
  { country: 'Taiwan', region: 'Kaohsiung', city: 'Kaohsiung', events: 3, users: 2 },
  { country: 'United States', region: 'Georgia', city: 'Marietta', events: 7, users: 2 },
  { country: 'United States', region: 'California', city: 'Apple Valley', events: 9, users: 2 },
  { country: 'Lithuania', region: 'Vilnius', city: 'Vilnius', events: 8, users: 2 },
  { country: 'Portugal', region: 'Lisbon', city: 'Lisbon', events: 12, users: 2 },
  { country: 'United States', region: 'New Hampshire', city: 'Manchester', events: 6, users: 2 },
  { country: 'United States', region: 'California', city: 'Unknown', events: 13, users: 2 },
  { country: 'Canada', region: 'Ontario', city: 'Unknown', events: 3, users: 2 },
  { country: 'France', region: 'Île-de-France', city: 'Vélizy-Villacoublay', events: 9, users: 2 },
  { country: 'United States', region: 'California', city: 'San Leandro', events: 14, users: 2 },
  { country: 'United States', region: 'California', city: 'Oakland', events: 3, users: 1 },
  { country: 'United States', region: 'Washington', city: 'Seattle', events: 3, users: 1 },
  { country: 'Canada', region: 'Alberta', city: 'Calgary', events: 1, users: 1 },
  { country: 'Thailand', region: 'Bangkok', city: 'Bangkok', events: 1, users: 1 },
  { country: 'United States', region: 'Hawaii', city: 'Honolulu', events: 10, users: 1 },
  { country: 'Japan', region: 'Tokyo', city: 'Adachi', events: 6, users: 1 },
  { country: 'France', region: 'Île-de-France', city: 'Paris', events: 1, users: 1 },
  { country: 'The Netherlands', region: 'North Holland', city: 'Amsterdam', events: 1, users: 1 },
  { country: 'United States', region: 'Utah', city: 'Salt Lake City', events: 1, users: 1 },
  { country: 'United States', region: 'Colorado', city: 'Denver', events: 1, users: 1 },
  { country: 'Poland', region: 'Mazovia', city: 'Warsaw', events: 1, users: 1 },
];

function aggregate(locations) {
  const byCountry = new Map();
  const byRegion = new Map();
  const byCity = new Map();

  for (const row of locations) {
    const c = row.country || 'Unknown';
    const r = row.region || 'Unknown';
    const city = row.city || 'Unknown';
    const users = Number(row.users) || 0;
    const events = Number(row.events) || 0;

    const cPrev = byCountry.get(c) || { users: 0, events: 0 };
    byCountry.set(c, { users: cPrev.users + users, events: cPrev.events + events });

    const regionKey = r === 'Unknown' ? c : `${c} · ${r}`;
    const rPrev = byRegion.get(regionKey) || { users: 0, events: 0 };
    byRegion.set(regionKey, { users: rPrev.users + users, events: rPrev.events + events, country: c });

    const cityLabel =
      city === 'Unknown'
        ? r === 'Unknown'
          ? c
          : `${r}, ${c}`
        : r === 'Unknown'
          ? `${city}, ${c}`
          : `${city}, ${r}`;
    const cityPrev = byCity.get(cityLabel) || { users: 0, events: 0 };
    byCity.set(cityLabel, { users: cityPrev.users + users, events: cityPrev.events + events, country: c });
  }

  const toShare = (entries) => {
    const total = entries.reduce((s, [, v]) => s + v.users, 0) || 1;
    return entries
      .map(([name, v]) => ({
        name,
        // Needed so clicking a country can filter its regions and cities.
        ...(v.country ? { country: v.country } : {}),
        users: v.users,
        events: v.events,
        count: v.users,
        value: Math.round((v.users / total) * 100),
      }))
      .sort((a, b) => b.users - a.users);
  };

  const countries = toShare([...byCountry.entries()]);
  const regions = toShare([...byRegion.entries()]);
  const cities = toShare([...byCity.entries()]);

  return {
    countries,
    regions: regions.slice(0, 40),
    cities: cities.slice(0, 50),
  };
}

export function buildPosthogGeoFromRows(locations, { days = 30, source = 'snapshot', snapshotAt = null } = {}) {
  const agg = aggregate(locations);
  const totalUsers = locations.reduce((s, r) => s + (Number(r.users) || 0), 0);
  const totalEvents = locations.reduce((s, r) => s + (Number(r.events) || 0), 0);
  return {
    configured: true,
    source,
    days,
    snapshotAt,
    locations,
    countries: agg.countries,
    regions: agg.regions,
    cities: agg.cities,
    recent: [],
    totals: {
      locations: locations.length,
      users: totalUsers,
      events: totalEvents,
    },
    note:
      source === 'snapshot'
        ? 'Showing a recent PostHog snapshot. Live refresh needs the admin/posthogGeo function deployed with POSTHOG_PERSONAL_API_KEY.'
        : 'Live PostHog GeoIP — country, state/region, and city from IP (not street address).',
  };
}

export function getPosthogGeoSnapshot(days = 30) {
  return buildPosthogGeoFromRows(POSTHOG_GEO_SNAPSHOT_ROWS, {
    days,
    source: 'snapshot',
    snapshotAt: POSTHOG_GEO_SNAPSHOT_AT,
  });
}
