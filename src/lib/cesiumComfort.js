/**
 * 3D comfort layer (presentation only) shared by the Add Home step-3 map (ListingUploadMap),
 * the listing / share 3D map (PublicCesiumScene) and the buyer workspace map
 * (BuyerPropertiesCesiumMap). No tokens, credits or attribution are touched here.
 */

export const COMFORT = {
  background: '#EEF1F5',
  fogDensity: 2.0e-4,
  flyDuration: 2.4,
  approachHeightM: 1200,
  approachPitchDeg: -45,
  minimumZoomDistance: 60,
  sse: { still: 8, moving: 16, mobileStill: 24, mobileMoving: 32 },
  /** Final framing: pin vertically centred, a touch below centre so the head clears the toolbar. */
  frame: { pitchDeg: -38, rangeMeters: 170, headingDeg: 0, centerLatOffsetDeg: 0.00006 },
};

export function prefersReducedMotion() {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
}

export function isCompactDevice() {
  try {
    return window.innerWidth < 768 || (window.devicePixelRatio || 1) > 2;
  } catch {
    return false;
  }
}

/** Calm, studio-like scene: no sky/sun/moon/atmosphere, pale backdrop, soft fog, fixed light. */
export function applyComfortScene(viewer, Cesium) {
  if (!viewer || viewer.isDestroyed?.()) return;
  const { scene } = viewer;
  if (scene.skyBox) scene.skyBox.show = false;
  if (scene.sun) scene.sun.show = false;
  if (scene.moon) scene.moon.show = false;
  if (scene.skyAtmosphere) scene.skyAtmosphere.show = false;
  scene.backgroundColor = Cesium.Color.fromCssColorString(COMFORT.background);
  if (scene.globe) {
    scene.globe.showGroundAtmosphere = false;
    scene.globe.enableLighting = false;
    scene.globe.baseColor = Cesium.Color.fromCssColorString(COMFORT.background);
  }
  // Soft horizon melt instead of a hard planet edge.
  scene.fog.enabled = true;
  scene.fog.density = COMFORT.fogDensity;
  // Fixed light so brightness never flips when credits / tiles arrive.
  try {
    scene.light = new Cesium.DirectionalLight({
      direction: Cesium.Cartesian3.normalize(new Cesium.Cartesian3(0.35, -0.45, -0.82), new Cesium.Cartesian3()),
      intensity: 2.0,
    });
  } catch {
    /* older Cesium — keep default sun light */
  }
  scene.preloadFlightDestinations = true;
  scene.screenSpaceCameraController.minimumZoomDistance = COMFORT.minimumZoomDistance;
  const dpr = window.devicePixelRatio || 1;
  viewer.resolutionScale = Math.min(dpr, 1.5) / dpr;
  try {
    // Google's recommended concurrency for photorealistic tiles.
    Cesium.RequestScheduler.requestsByServer['tile.googleapis.com:443'] = 18;
  } catch {
    /* ignore */
  }
}

/**
 * Crisp when still, lighter while moving. Mobile uses 24/32.
 * Returns a disposer.
 */
export function attachAdaptiveTileQuality(viewer, tileset) {
  if (!viewer || viewer.isDestroyed?.() || !tileset) return () => {};
  const compact = isCompactDevice();
  const still = compact ? COMFORT.sse.mobileStill : COMFORT.sse.still;
  const moving = compact ? COMFORT.sse.mobileMoving : COMFORT.sse.moving;
  tileset.maximumScreenSpaceError = still;
  if ('dynamicScreenSpaceError' in tileset) tileset.dynamicScreenSpaceError = true;
  if ('foveatedScreenSpaceError' in tileset) tileset.foveatedScreenSpaceError = true;
  if (compact && 'cacheBytes' in tileset) tileset.cacheBytes = 256 * 1024 * 1024;
  const onStart = () => { if (!tileset.isDestroyed?.()) tileset.maximumScreenSpaceError = moving; };
  const onEnd = () => { if (!tileset.isDestroyed?.()) tileset.maximumScreenSpaceError = still; };
  viewer.camera.moveStart.addEventListener(onStart);
  viewer.camera.moveEnd.addEventListener(onEnd);
  return () => {
    if (viewer.isDestroyed?.()) return;
    viewer.camera.moveStart.removeEventListener(onStart);
    viewer.camera.moveEnd.removeEventListener(onEnd);
  };
}

/**
 * Put the camera near the address (≈1.2 km up, pitch −45°, looking at it) so there is never a
 * whole-planet dive. Hidden behind the poster until the short fly-in.
 */
export function setApproachView(Cesium, viewer, lng, lat, groundHeight = 0) {
  if (!viewer || viewer.isDestroyed?.()) return;
  const h = COMFORT.approachHeightM;
  const back = h / Math.tan(Math.abs(Cesium.Math.toRadians(COMFORT.approachPitchDeg)));
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(lng, lat - back / 111320, groundHeight + h),
    orientation: {
      heading: 0,
      pitch: Cesium.Math.toRadians(COMFORT.approachPitchDeg),
      roll: 0,
    },
  });
}

/**
 * Track tile loading as 0..1 for the thin progress line.
 * Returns a disposer.
 */
export function trackTileProgress(tileset, onProgress) {
  if (!tileset?.loadProgress?.addEventListener || typeof onProgress !== 'function') return () => {};
  let peak = 0;
  const handler = (pending, processing) => {
    const left = (pending || 0) + (processing || 0);
    peak = Math.max(peak, left);
    onProgress(peak ? Math.max(0, Math.min(1, 1 - left / peak)) : 1);
  };
  tileset.loadProgress.addEventListener(handler);
  return () => tileset.loadProgress.removeEventListener(handler);
}
