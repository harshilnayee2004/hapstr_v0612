/**
 * Cesium Ion access token resolution.
 *
 * The build-time VITE_CESIUM_TOKEN always wins. Callers that hold a baked-in
 * fallback token pass it in as `fallback`, so a map never gets an empty token
 * when the env var is missing from the build.
 */
export function resolveCesiumIonAccessToken(fallback = '') {
  const envToken = String(import.meta.env.VITE_CESIUM_TOKEN || '').trim();
  return envToken || String(fallback || '').trim();
}