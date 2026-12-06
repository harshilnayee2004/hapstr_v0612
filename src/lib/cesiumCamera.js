/**
 * Canonical camera framing for a property in the buyer/public Cesium view.
 * Shared by PublicCesiumScene, BingControls Center, and ListingUploadMap.
 */
export const PROPERTY_VIEW = {
  headingDeg: 0,
  pitchDeg: -30,
  rangeMeters: 300,
  sphereRadius: 5,
  /**
   * Small northward target shift so the pin sits a touch below centre — its head never slides
   * under the top toolbar (the old −0.00045 southward shift pushed the pin to the top edge).
   */
  centerLatOffsetDeg: 0.00006,
  /** Flattest allowed camera pitch (degrees). -20 ≈ 20° down from horizon. */
  maxPitchDeg: -20,
  minPitchDeg: -89,
};

export function propertySphere(Cesium, lng, lat, height = 0, centerLatOffsetDeg) {
  const latOffset = centerLatOffsetDeg ?? PROPERTY_VIEW.centerLatOffsetDeg;
  const frameLat = lat + (latOffset || 0);
  return new Cesium.BoundingSphere(
    Cesium.Cartesian3.fromDegrees(lng, frameLat, height),
    PROPERTY_VIEW.sphereRadius,
  );
}

export function propertyViewOffset(
  Cesium,
  {
    headingDeg = PROPERTY_VIEW.headingDeg,
    pitchDeg = PROPERTY_VIEW.pitchDeg,
    rangeMeters = PROPERTY_VIEW.rangeMeters,
  } = {},
) {
  return new Cesium.HeadingPitchRange(
    Cesium.Math.toRadians(headingDeg),
    Cesium.Math.toRadians(pitchDeg),
    rangeMeters,
  );
}

/**
 * Pan vs angle/tilt via Cesium's lookAt transform only (leave event types alone):
 * - pan: free camera — left-drag pans, Ctrl/middle-drag tilts
 * - tilt: lookAt property — left-drag orbits (heading + pitch)
 */
export function applyCameraDragMode(Cesium, viewer, { tiltMode = false, lng, lat } = {}) {
  if (!viewer || viewer.isDestroyed?.()) return;

  if (!tiltMode) {
    // viewBoundingSphere / lookAt leave a target lock; clear it for free-camera pan.
    viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
    return;
  }

  if (lng == null || lat == null) return;
  const center = propertySphere(Cesium, lng, lat).center;
  const range = Math.max(
    Cesium.Cartesian3.distance(viewer.camera.positionWC, center),
    50,
  );
  viewer.camera.lookAt(
    center,
    new Cesium.HeadingPitchRange(viewer.camera.heading, viewer.camera.pitch, range),
  );
}

/** Frame the camera on a property, then restore the active drag mode. */
export function framePropertyCamera(Cesium, viewer, lng, lat, {
  instant = false,
  duration = 2,
  tiltMode = false,
  pitchDeg,
  rangeMeters,
  headingDeg,
  /** Ellipsoid/terrain height (m) at the property — keeps framing above ground. */
  height = 0,
  /**
   * Keep current camera height (scroll zoom), pitch, and heading — only re-aim
   * so the property sits in visual center. Used for map-click pin recenter.
   */
  preserveZoom = false,
  /** Override southward framing shift (0 = pin tip on address). */
  centerLatOffsetDeg,
  easingFunction,
} = {}) {
  if (!viewer || viewer.isDestroyed?.()) return;
  const sphere = propertySphere(Cesium, lng, lat, height, centerLatOffsetDeg);

  let resolvedHeading = headingDeg;
  let resolvedPitch = pitchDeg;
  let resolvedRange = rangeMeters;

  if (preserveZoom) {
    resolvedHeading = Cesium.Math.toDegrees(viewer.camera.heading);
    resolvedPitch = Cesium.Math.toDegrees(viewer.camera.pitch);
    const camHeight = Cesium.Cartographic.fromCartesian(viewer.camera.positionWC).height;
    const heightAgl = Math.max(camHeight - height, 50);
    const pitchAbs = Math.max(Math.abs(viewer.camera.pitch), Cesium.Math.toRadians(5));
    resolvedRange = heightAgl / Math.sin(pitchAbs);
  }

  const offset = propertyViewOffset(Cesium, {
    headingDeg: resolvedHeading,
    pitchDeg: resolvedPitch,
    rangeMeters: resolvedRange,
  });
  viewer.camera.cancelFlight();

  if (instant) {
    viewer.camera.viewBoundingSphere(sphere, offset);
    applyCameraDragMode(Cesium, viewer, { tiltMode, lng, lat });
    return;
  }

  viewer.camera.flyToBoundingSphere(sphere, {
    offset,
    duration,
    easingFunction,
    endTransform: Cesium.Matrix4.IDENTITY,
    complete: () => {
      if (viewer.isDestroyed?.()) return;
      applyCameraDragMode(Cesium, viewer, { tiltMode, lng, lat });
    },
  });
}

/**
 * Clamp pitch each frame. Cesium's maximumTiltAngle is unreliable at street level.
 * Returns a disposer.
 */
export function installPitchClamp(Cesium, viewer, {
  minPitchDeg = PROPERTY_VIEW.minPitchDeg,
  maxPitchDeg = PROPERTY_VIEW.maxPitchDeg,
} = {}) {
  if (!viewer || viewer.isDestroyed?.()) return () => {};

  const minPitch = Cesium.Math.toRadians(minPitchDeg);
  const maxPitch = Cesium.Math.toRadians(maxPitchDeg);

  const clampPitch = () => {
    if (viewer.isDestroyed?.()) return;
    const pitch = viewer.camera.pitch;
    if (pitch > maxPitch) viewer.camera.rotateUp(maxPitch - pitch);
    else if (pitch < minPitch) viewer.camera.rotateUp(minPitch - pitch);
  };

  viewer.scene.preRender.addEventListener(clampPitch);
  return () => {
    if (!viewer.isDestroyed?.()) {
      viewer.scene.preRender.removeEventListener(clampPitch);
    }
  };
}
