/**
 * Warm the Cesium JS/CSS chunks in the background so ListingUploadMap
 * mounts faster after listing parse on the frontpage.
 */
export function preloadCesium() {
  if (typeof window === 'undefined') return;

  const run = () => {
    window.CESIUM_BASE_URL =
      window.CESIUM_BASE_URL
      || 'https://cesium.com/downloads/cesiumjs/releases/1.140/Build/Cesium/';
    Promise.all([
      import('cesium'),
      import('cesium/Build/Cesium/Widgets/widgets.css'),
    ]).catch(() => {
      // Best-effort; map will load normally if this fails.
    });
  };

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 10000 });
  } else {
    window.setTimeout(run, 4000);
  }
}
