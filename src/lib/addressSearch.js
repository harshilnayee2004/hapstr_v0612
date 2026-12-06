import {
  geocodeGoogleText,
  googleMapsApiKey,
  resolveGooglePlace,
  searchGooglePlaces,
} from '@/lib/addressLookup';

const NOMINATIM_HEADERS = { 'User-Agent': 'Hapstr/1.0 (neighborhood-explorer)' };

function mapboxToken() {
  return import.meta.env.VITE_MAPBOX_TOKEN || '';
}

/** Great-circle distance in meters between two lat/lng points. */
export function distanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Format a distance using the Neighborhood Explorer unit preference (km includes sub-km as meters). */
export function formatDistanceForUnit(meters, unit = 'km') {
  if (!Number.isFinite(meters)) return '';
  if (unit === 'mi') {
    const miles = meters / 1609.34;
    return miles < 10 ? `${miles.toFixed(1)} mi` : `${Math.round(miles)} mi`;
  }
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

function withDistanceSort(results, proximity) {
  if (proximity?.lat == null || proximity?.lng == null) return results;
  return [...results]
    .map((item) => ({
      ...item,
      distanceMeters: distanceMeters(proximity.lat, proximity.lng, item.lat, item.lng),
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

export async function searchAddresses(query, { proximity, limit = 6 } = {}) {
  const q = (query || '').trim();
  if (q.length < 2) return [];

  const google = await searchGooglePlaces(q, { limit });
  if (google.length > 0) {
    return withDistanceSort(
      google.map((item) => ({
        ...item,
        lat: item.lat,
        lng: item.lng,
      })),
      proximity,
    ).slice(0, limit);
  }

  const token = mapboxToken();
  if (token) {
    try {
      const params = new URLSearchParams({
        access_token: token,
        autocomplete: 'true',
        country: 'US',
        types: 'address,poi,place',
        limit: String(limit),
      });
      if (proximity?.lng != null && proximity?.lat != null) {
        params.set('proximity', `${proximity.lng},${proximity.lat}`);
      }
      const res = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?${params}`,
      );
      if (res.ok) {
        const data = await res.json();
        return withDistanceSort((data.features || []).map((feature) => ({
          id: feature.id,
          label: feature.text,
          address: feature.place_name,
          lat: feature.center[1],
          lng: feature.center[0],
        })), proximity).slice(0, limit);
      }
    } catch {
      // fall through to Nominatim
    }
  }

  try {
    const params = new URLSearchParams({
      format: 'json',
      addressdetails: '1',
      limit: String(limit),
      countrycodes: 'us',
      q,
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      headers: NOMINATIM_HEADERS,
    });
    if (!res.ok) return [];
    const rows = await res.json();
    return withDistanceSort(rows.map((row) => ({
      id: String(row.place_id),
      label: row.display_name.split(',')[0],
      address: row.display_name,
      lat: Number(row.lat),
      lng: Number(row.lon),
    })).filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng)), proximity).slice(0, limit);
  } catch {
    return [];
  }
}

/** Resolve a picked suggestion (Google place id) or free-text query to coordinates. */
export async function resolveAddressSelection(selectionOrQuery) {
  if (selectionOrQuery && typeof selectionOrQuery === 'object') {
    if (selectionOrQuery.placeId) {
      const resolved = await resolveGooglePlace(selectionOrQuery.placeId);
      if (resolved) return resolved;
    }
    if (Number.isFinite(selectionOrQuery.lat) && Number.isFinite(selectionOrQuery.lng)) {
      return selectionOrQuery;
    }
    if (selectionOrQuery.address) {
      return geocodeAddress(selectionOrQuery.address);
    }
  }
  const text = typeof selectionOrQuery === 'string' ? selectionOrQuery : '';
  return geocodeAddress(text);
}

export async function geocodeAddress(query) {
  const q = (query || '').trim();
  if (!q) return null;

  const googleHits = await searchGooglePlaces(q, { limit: 1 });
  if (googleHits[0]?.placeId) {
    const resolved = await resolveGooglePlace(googleHits[0].placeId);
    if (resolved) return resolved;
  }

  const results = await searchAddresses(q, { limit: 1 });
  const hit = results[0];
  if (!hit) return null;
  if (hit.placeId && (hit.lat == null || hit.lng == null)) {
    const resolved = await resolveGooglePlace(hit.placeId);
    if (resolved) return resolved;
  }
  return hit;
}

/** Listing setup — Google Places autocomplete only (no Nominatim/Mapbox). */
export async function searchListingAddresses(query, opts) {
  if (!googleMapsApiKey()) return [];
  return searchGooglePlaces(query, opts);
}

/** Listing setup — resolve pick or pasted address via Google only. */
export async function geocodeListingAddress(query) {
  if (!googleMapsApiKey()) return null;
  const q = (query || '').trim();
  if (!q) return null;
  const fromText = await geocodeGoogleText(q);
  if (fromText) return fromText;
  const hits = await searchGooglePlaces(q, { limit: 1 });
  if (hits[0]?.placeId) return resolveGooglePlace(hits[0].placeId);
  return null;
}

export async function resolveListingAddressSelection(selectionOrQuery) {
  if (selectionOrQuery && typeof selectionOrQuery === 'object') {
    if (selectionOrQuery.placeId) {
      return resolveGooglePlace(selectionOrQuery.placeId);
    }
    if (Number.isFinite(selectionOrQuery.lat) && Number.isFinite(selectionOrQuery.lng)) {
      return selectionOrQuery;
    }
    if (selectionOrQuery.address) {
      return geocodeListingAddress(selectionOrQuery.address);
    }
  }
  const text = typeof selectionOrQuery === 'string' ? selectionOrQuery : '';
  return geocodeListingAddress(text);
}
