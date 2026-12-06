/** Approximate lat/lng for admin geo map bubbles (city-level GeoIP, not street). */

const CITY_COORDS = {
  'san jose|united states': [37.3382, -121.8863],
  'santa clara|united states': [37.3541, -121.9552],
  'berkeley|united states': [37.8715, -122.273],
  'dulles|united states': [38.9551, -77.4477],
  'singapore|singapore': [1.3521, 103.8198],
  'taipei|taiwan': [25.033, 121.5654],
  'san francisco|united states': [37.7749, -122.4194],
  'des moines|united states': [41.5868, -93.625],
  'new york|united states': [40.7128, -74.006],
  'boardman|united states': [45.8399, -119.7006],
  'los angeles|united states': [34.0522, -118.2437],
  'chicago|united states': [41.8781, -87.6298],
  'osaka|japan': [34.6937, 135.5023],
  'burnaby|canada': [49.2488, -122.9805],
  'ahmedabad|india': [23.0225, 72.5714],
  'bucharest|romania': [44.4268, 26.1025],
  'kaohsiung|taiwan': [22.6273, 120.3014],
  'marietta|united states': [33.9526, -84.5499],
  'apple valley|united states': [34.5008, -117.1859],
  'vilnius|lithuania': [54.6872, 25.2797],
  'lisbon|portugal': [38.7223, -9.1393],
  'manchester|united states': [42.9956, -71.4548],
  'vélizy-villacoublay|france': [48.7804, 2.1903],
  'velizy-villacoublay|france': [48.7804, 2.1903],
  'san leandro|united states': [37.7249, -122.1561],
  'oakland|united states': [37.8044, -122.2712],
  'seattle|united states': [47.6062, -122.3321],
  'calgary|canada': [51.0447, -114.0719],
  'bangkok|thailand': [13.7563, 100.5018],
  'honolulu|united states': [21.3069, -157.8583],
  'adachi|japan': [35.775, 139.8045],
  'paris|france': [48.8566, 2.3522],
  'amsterdam|the netherlands': [52.3676, 4.9041],
  'amsterdam|netherlands': [52.3676, 4.9041],
  'salt lake city|united states': [40.7608, -111.891],
  'denver|united states': [39.7392, -104.9903],
  'warsaw|poland': [52.2297, 21.0122],
  'tokyo|japan': [35.6762, 139.6503],
  'london|united kingdom': [51.5074, -0.1278],
  'santa rosa|united states': [38.4404, -122.7141],
  'austin|united states': [30.2672, -97.7431],
  'miami|united states': [25.7617, -80.1918],
  'boston|united states': [42.3601, -71.0589],
  'phoenix|united states': [33.4484, -112.074],
  'toronto|canada': [43.6532, -79.3832],
  'vancouver|canada': [49.2827, -123.1207],
  'sydney|australia': [-33.8688, 151.2093],
  'melbourne|australia': [-37.8136, 144.9631],
  'berlin|germany': [52.52, 13.405],
  'munich|germany': [48.1351, 11.582],
  'madrid|spain': [40.4168, -3.7038],
  'barcelona|spain': [41.3874, 2.1686],
  'dublin|ireland': [53.3498, -6.2603],
  'dubai|united arab emirates': [25.2048, 55.2708],
  'hong kong|hong kong': [22.3193, 114.1694],
  'seoul|south korea': [37.5665, 126.978],
  'mexico city|mexico': [19.4326, -99.1332],
};

const REGION_COORDS = {
  'california|united states': [36.7783, -119.4179],
  'ontario|canada': [51.2538, -85.3232],
  'british columbia|canada': [53.7267, -127.6476],
  'alberta|canada': [53.9333, -116.5765],
  'île-de-france|france': [48.8499, 2.637],
  'ile-de-france|france': [48.8499, 2.637],
  'taipei city|taiwan': [25.033, 121.5654],
  'gujarat|india': [22.2587, 71.1924],
  'tokyo|japan': [35.6762, 139.6503],
  'osaka|japan': [34.6937, 135.5023],
  'virginia|united states': [37.4316, -78.6569],
  'new york|united states': [43.2994, -74.2179],
  'hawaii|united states': [19.8968, -155.5828],
};

const COUNTRY_COORDS = {
  'united states': [39.8283, -98.5795],
  japan: [36.2048, 138.2529],
  'united kingdom': [55.3781, -3.436],
  singapore: [1.3521, 103.8198],
  taiwan: [23.6978, 120.9605],
  canada: [56.1304, -106.3468],
  india: [20.5937, 78.9629],
  romania: [45.9432, 24.9668],
  lithuania: [55.1694, 23.8813],
  portugal: [39.3999, -8.2245],
  france: [46.2276, 2.2137],
  thailand: [15.87, 100.9925],
  'the netherlands': [52.1326, 5.2913],
  netherlands: [52.1326, 5.2913],
  poland: [51.9194, 19.1451],
  brazil: [-14.235, -51.9253],
  morocco: [31.7917, -7.0926],
  venezuela: [6.4238, -66.5897],
  australia: [-25.2744, 133.7751],
  germany: [51.1657, 10.4515],
  spain: [40.4637, -3.7492],
  ireland: [53.1424, -7.6921],
  mexico: [23.6345, -102.5528],
  'south korea': [35.9078, 127.7669],
  'united arab emirates': [23.4241, 53.8478],
  'hong kong': [22.3193, 114.1694],
  china: [35.8617, 104.1954],
  italy: [41.8719, 12.5674],
  sweden: [60.1282, 18.6435],
  norway: [60.472, 8.4689],
  switzerland: [46.8182, 8.2275],
  belgium: [50.5039, 4.4699],
  austria: [47.5162, 14.5501],
  'new zealand': [-40.9006, 174.886],
  'south africa': [-30.5595, 22.9375],
  argentina: [-38.4161, -63.6167],
  chile: [-35.6751, -71.543],
  colombia: [4.5709, -74.2973],
  israel: [31.0461, 34.8516],
  'saudi arabia': [23.8859, 45.0792],
  philippines: [12.8797, 121.774],
  indonesia: [-0.7893, 113.9213],
  vietnam: [14.0583, 108.2772],
  malaysia: [4.2105, 101.9758],
};

function norm(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Resolve approximate coordinates for a PostHog geo row.
 * Prefers explicit lat/lng, then city, region, then country centroid.
 */
export function resolveGeoCoords(row) {
  if (row?.lat != null && row?.lng != null && Number.isFinite(Number(row.lat)) && Number.isFinite(Number(row.lng))) {
    return { lat: Number(row.lat), lng: Number(row.lng), precision: 'exact' };
  }

  const city = norm(row?.city);
  const region = norm(row?.region);
  const country = norm(row?.country);
  if (!country || country === 'unknown') return null;

  if (city && city !== 'unknown') {
    const hit = CITY_COORDS[`${city}|${country}`];
    if (hit) return { lat: hit[0], lng: hit[1], precision: 'city' };
  }
  if (region && region !== 'unknown') {
    const hit = REGION_COORDS[`${region}|${country}`];
    if (hit) return { lat: hit[0], lng: hit[1], precision: 'region' };
  }
  const countryHit = COUNTRY_COORDS[country];
  if (countryHit) return { lat: countryHit[0], lng: countryHit[1], precision: 'country' };
  return null;
}

/** Build map bubbles from location rows (city/region/country aggregates). */
export function buildGeoMapPoints(locations = []) {
  const points = [];
  for (const row of locations) {
    const coords = resolveGeoCoords(row);
    if (!coords) continue;
    const city = row.city && row.city !== 'Unknown' ? row.city : null;
    const region = row.region && row.region !== 'Unknown' ? row.region : null;
    const label = [city, region, row.country].filter(Boolean).join(', ');
    // Skip pure country-unknown blobs if we already have city points in same country — still include country-level for map coverage
    points.push({
      id: `${row.country}|${row.region}|${row.city}`,
      label: label || row.country,
      country: row.country,
      users: Number(row.users) || 0,
      events: Number(row.events) || 0,
      lat: coords.lat,
      lng: coords.lng,
      precision: coords.precision,
    });
  }

  // Prefer city/region pins; keep country-only when no finer pin exists for that country.
  const hasFiner = new Set(
    points.filter((p) => p.precision === 'city' || p.precision === 'region').map((p) => p.country),
  );
  return points
    .filter((p) => p.precision !== 'country' || !hasFiner.has(p.country))
    .filter((p) => p.users > 0)
    .sort((a, b) => b.users - a.users);
}
