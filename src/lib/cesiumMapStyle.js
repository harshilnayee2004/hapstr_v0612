import { applyComfortScene } from '@/lib/cesiumComfort';

/**
 * Studio-style Cesium scene: flat #EEF1F5 backdrop, no sky/sun/moon/atmosphere,
 * soft fog and a fixed light (see cesiumComfort.js). The globe stays visible (tile-seam rule).
 */
export function applyHapstrCesiumSceneStyle(viewer, Cesium) {
  if (!viewer || viewer.isDestroyed?.()) return;
  applyComfortScene(viewer, Cesium);
  if (viewer.scene.shadowMap) {
    viewer.scene.shadowMap.enabled = false;
  }
  styleCesiumMapCredits(viewer);
}

export function styleCesiumMapCredits(viewer) {
  const container = viewer?.cesiumWidget?.credit?.container;
  if (!container) return;
  container.style.fontSize = '10px';
  container.style.color = '#6B7280';
  const links = container.querySelectorAll('a');
  links.forEach((link) => {
    link.style.color = '#6B7280';
  });
}