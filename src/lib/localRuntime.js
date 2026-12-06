/**
 * Local-run detection. Telemetry (Base44 analytics/track/batch, recordTraffic,
 * PostHog, Amplitude) must never fire from a developer machine, so local runs
 * don't pollute production visitor numbers. Production hosts are unaffected.
 */

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]']);

export function isLocalHostname(hostname) {
  const host = String(hostname || '').trim().toLowerCase();
  if (!host) return false;
  return LOCAL_HOSTNAMES.has(host) || host.endsWith('.localhost');
}

/** True when this page is served from the developer's own machine. */
export function isLocalRuntime(locationLike = typeof window !== 'undefined' ? window.location : undefined) {
  return isLocalHostname(locationLike?.hostname);
}

/** Single switch for every analytics sink. */
export function isTelemetryAllowed(locationLike) {
  return !isLocalRuntime(locationLike);
}
