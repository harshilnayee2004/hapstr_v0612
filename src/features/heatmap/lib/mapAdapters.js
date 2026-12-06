/**
 * Map provider adapters for the Heat Map Engine.
 * Leaflet is the default renderer today; Cesium / Mapbox / Google Maps
 * can plug in by implementing the same heat-layer contract.
 */

/** @typedef {{ id: string, lat: number, lng: number, weight: number, intensity?: number, intent_score?: number|null, city?: string, count?: number }} HeatPoint */

export const MAP_PROVIDERS = {
  leaflet: 'leaflet',
  cesium: 'cesium',
  mapbox: 'mapbox',
  google: 'google',
};

/**
 * Normalize engine points into a provider-agnostic heat layer payload.
 * @param {HeatPoint[]} points
 * @param {'activity'|'intent'} mode
 */
export function toHeatLayer(points = [], mode = 'activity') {
  return {
    type: 'heatmap',
    mode,
    provider: MAP_PROVIDERS.leaflet,
    features: points.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: {
        id: p.id,
        weight: p.weight,
        intensity: p.intensity,
        intent_score: p.intent_score,
        city: p.city,
        count: p.count,
      },
    })),
  };
}

/** Placeholder hooks for future GIS providers — keep API stable. */
export function createMapAdapter(provider = MAP_PROVIDERS.leaflet) {
  return {
    provider,
    supportsClustering: true,
    supportsHeatGradient: true,
    toLayer: (points, mode) => toHeatLayer(points, mode),
  };
}
