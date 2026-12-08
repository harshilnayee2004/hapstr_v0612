/**
 * Whether the 3D map can start at all. Cesium needs either a Google Maps key (photorealistic tiles) or a
 * Cesium ion token (terrain and tiles). With neither, every request fails (HTTP 401), so we skip the 3D viewer
 * and show the simple pin map straight away. Callers pass the keys in; no token is stored or hard-coded here.
 */
export function can3DMapLoad({ googleKey = '', ionToken = '' } = {}) {
  return Boolean(String(googleKey || '').trim() || String(ionToken || '').trim());
}
