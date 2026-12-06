/** Client-side address lookup — Google Places when keyed; MLS is stub-only. */

export function googleMapsApiKey() {
  return (
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    || import.meta.env.VITE_GOOGLE_API_KEY
    || ''
  );
}

function normalizePlaceSuggestion(suggestion, index) {
  const prediction = suggestion?.placePrediction;
  if (!prediction) return null;
  const text = prediction.text?.text || prediction.structuredFormat?.mainText?.text || '';
  const secondary = prediction.structuredFormat?.secondaryText?.text || '';
  const address = secondary ? `${text}, ${secondary}` : text;
  return {
    id: prediction.placeId || `google-${index}`,
    label: text,
    address,
    placeId: prediction.placeId,
    provider: 'google',
  };
}

export async function searchGooglePlaces(query, { limit = 6 } = {}) {
  const key = googleMapsApiKey();
  const input = (query || '').trim();
  if (!key || input.length < 2) return [];

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat',
      },
      body: JSON.stringify({
        input,
        includedRegionCodes: ['us'],
      }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.suggestions || [])
      .map(normalizePlaceSuggestion)
      .filter(Boolean)
      .slice(0, limit);
  } catch {
    return [];
  }
}

function componentText(components, type, { preferShort = false } = {}) {
  const comp = components.find((c) => c.types?.includes(type));
  if (!comp) return '';
  if (preferShort && comp.shortText) return comp.shortText;
  return comp.longText || comp.shortText || '';
}

/** @param {object} place - Places API place resource */
export function placeResourceToResolved(place, id = place?.id) {
  const lat = place?.location?.latitude;
  const lng = place?.location?.longitude;
  if (lat == null || lng == null) return null;

  const components = place.addressComponents || [];
  const streetNumber = componentText(components, 'street_number');
  const route = componentText(components, 'route');
  const streetLine = [streetNumber, route].filter(Boolean).join(' ');
  const city = componentText(components, 'locality')
    || componentText(components, 'sublocality')
    || componentText(components, 'administrative_area_level_2');
  const state = componentText(components, 'administrative_area_level_1', { preferShort: true });
  const zip = componentText(components, 'postal_code');
  const formatted = place.formattedAddress || '';

  return {
    id: id || place.id,
    label: streetLine || formatted.split(',')[0] || formatted,
    address: streetLine || formatted.split(',')[0] || formatted,
    lat,
    lng,
    city,
    state,
    zip,
    provider: 'google',
  };
}

export async function resolveGooglePlace(placeId) {
  const key = googleMapsApiKey();
  if (!key || !placeId) return null;

  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      headers: {
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'formattedAddress,location,addressComponents',
      },
    });
    if (!res.ok) return null;
    const place = await res.json();
    return placeResourceToResolved(place, placeId);
  } catch {
    return null;
  }
}

/** Geocode free-text (paste + blur) via Google Places text search. */
export async function geocodeGoogleText(textQuery) {
  const key = googleMapsApiKey();
  const query = (textQuery || '').trim();
  if (!key || query.length < 4) return null;

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.id,places.formattedAddress,places.location,places.addressComponents',
      },
      body: JSON.stringify({ textQuery: query, maxResultCount: 1 }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const place = data.places?.[0];
    if (!place) return null;
    return placeResourceToResolved(place, place.id);
  } catch {
    return null;
  }
}

/** MLS address search — interface only until a sponsoring broker feed is connected. */
export async function searchMlsAddresses() {
  return {
    status: 'stub',
    results: [],
    message: 'MLS address lookup requires a sponsoring broker data feed (not configured).',
  };
}