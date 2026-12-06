/** Apply surrounding-building opacity on Cesium 3D tilesets (0–100). */
export async function applyBuildingFade(viewer, opacityPercent) {
  if (!viewer || viewer.isDestroyed?.()) return;
  const Cesium = await import('cesium');
  const alpha = Math.max(0.05, Math.min(1, opacityPercent / 100));
  const primitives = viewer.scene.primitives;
  for (let i = 0; i < primitives.length; i++) {
    const p = primitives.get(i);
    if (p instanceof Cesium.Cesium3DTileset) {
      p.style = new Cesium.Cesium3DTileStyle({ color: `color("white", ${alpha})` });
    }
  }
}

/** Map camera height (m) to building opacity percent — closer zoom = more fade. */
export function cameraHeightToFadePercent(heightMeters) {
  const minH = 45;
  const maxH = 380;
  const t = Math.max(0, Math.min(1, (heightMeters - minH) / (maxH - minH)));
  return Math.round(8 + t * 92);
}

export async function readCameraFadePercent(viewer) {
  if (!viewer || viewer.isDestroyed?.()) return 100;
  const Cesium = await import('cesium');
  const height = Cesium.Cartographic.fromCartesian(viewer.camera.position).height || 300;
  return cameraHeightToFadePercent(height);
}

export function stepFadePercent(current, zoomIn, step = 12) {
  if (zoomIn) return Math.max(5, current - step);
  return Math.min(100, current + step);
}
