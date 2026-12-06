function mapboxToken() {
  return import.meta.env.VITE_MAPBOX_TOKEN || '';
}

/** ~5 km/h — typical walking pace for commute estimates. */
const WALK_METERS_PER_MINUTE = 5000 / 60;
/** ~15 km/h — typical urban cycling pace. */
const BIKE_METERS_PER_MINUTE = 15000 / 60;

function minutesFromSeconds(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return null;
  return Math.max(1, Math.ceil(seconds / 60));
}

function minutesFromDistance(distanceM, metersPerMinute) {
  if (distanceM == null || !Number.isFinite(distanceM)) return null;
  return Math.max(1, Math.ceil(distanceM / metersPerMinute));
}

async function fetchOsrmRoute(from, to, profile) {
  const url = `https://router.project-osrm.org/route/v1/${profile}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const route = data.routes?.[0];
  if (!route?.geometry?.coordinates?.length) return null;
  return {
    source: 'osrm',
    profile,
    coordinates: route.geometry.coordinates,
    durationMin: minutesFromSeconds(route.duration),
    distanceM: Math.round(route.distance),
    durationSeconds: route.duration,
  };
}

async function fetchMapboxRoute(from, to, profile = 'driving') {
  const token = mapboxToken();
  if (!token) return null;
  const url = `https://api.mapbox.com/directions/v5/mapbox/${profile}/${from.lng},${from.lat};${to.lng},${to.lat}?geometries=geojson&overview=full&access_token=${token}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const route = data.routes?.[0];
  if (!route?.geometry?.coordinates?.length) return null;
  return {
    source: 'mapbox',
    profile,
    coordinates: route.geometry.coordinates,
    durationMin: minutesFromSeconds(route.duration),
    distanceM: Math.round(route.distance),
    durationSeconds: route.duration,
  };
}

async function fetchRoute(from, to, { osrmProfile, mapboxProfile }) {
  const mapbox = await fetchMapboxRoute(from, to, mapboxProfile);
  if (mapbox) return mapbox;
  return fetchOsrmRoute(from, to, osrmProfile);
}

/**
 * OSRM's public foot/bike profiles often return driving speeds. Recompute from
 * distance unless we got a Mapbox profile with mode-specific timing.
 */
function resolveWalkMinutes(driving, walking) {
  const distanceM = walking?.distanceM ?? driving?.distanceM ?? null;
  if (walking?.source === 'mapbox' && walking.durationMin != null) {
    return walking.durationMin;
  }
  return minutesFromDistance(distanceM, WALK_METERS_PER_MINUTE);
}

function resolveBikeMinutes(driving, cycling) {
  const distanceM = cycling?.distanceM ?? driving?.distanceM ?? null;
  if (cycling?.source === 'mapbox' && cycling.durationMin != null) {
    return cycling.durationMin;
  }
  return minutesFromDistance(distanceM, BIKE_METERS_PER_MINUTE);
}

function resolveTransitMinutes(driveMin) {
  if (driveMin == null) return null;
  return Math.max(driveMin + 8, Math.round(driveMin * 1.35));
}

export async function planCommuteRoutes(from, to) {
  const [driving, walking, cycling] = await Promise.all([
    fetchRoute(from, to, { osrmProfile: 'driving', mapboxProfile: 'driving' }),
    fetchRoute(from, to, { osrmProfile: 'foot', mapboxProfile: 'walking' }),
    fetchRoute(from, to, { osrmProfile: 'bike', mapboxProfile: 'cycling' }),
  ]);

  const driveMin = driving?.durationMin ?? null;
  const walkMin = resolveWalkMinutes(driving, walking);
  const bikeMin = resolveBikeMinutes(driving, cycling);
  const transitMin = resolveTransitMinutes(driveMin);

  const geometries = {
    car: driving?.coordinates || null,
    walk: walking?.coordinates || driving?.coordinates || null,
    bike: cycling?.coordinates || driving?.coordinates || null,
    transit: driving?.coordinates || null,
  };

  return {
    geometry: geometries.car,
    geometries,
    distances: {
      car: driving?.distanceM ?? null,
      walk: walking?.distanceM ?? driving?.distanceM ?? null,
      bike: cycling?.distanceM ?? driving?.distanceM ?? null,
      transit: driving?.distanceM ?? null,
    },
    commute: {
      car: driveMin,
      walk: walkMin,
      bike: bikeMin,
      transit: transitMin,
    },
    routingSource: {
      car: driving?.source ?? null,
      walk: walking?.source ?? driving?.source ?? null,
      bike: cycling?.source ?? driving?.source ?? null,
    },
  };
}

export function formatDistance(meters) {
  if (meters == null) return '—';
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}
