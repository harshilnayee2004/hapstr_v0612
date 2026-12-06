import { useCallback, useEffect, useState } from 'react';
import { resolveCesiumPinDrop } from '@/lib/workspacePins';

/** Cesium map pin mode: click → pending pin → callback opens workspace modal. */
export function useCesiumPinMode(viewerRef, onPinDrop) {
  const [pinMode, setPinMode] = useState(false);

  const togglePinMode = useCallback(() => {
    setPinMode(on => !on);
  }, []);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed?.() || !pinMode) return;

    let handler;
    let cancelled = false;

    (async () => {
      const Cesium = await import('cesium');
      if (cancelled || viewer.isDestroyed?.()) return;

      viewer.canvas.style.cursor = 'crosshair';
      handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      handler.setInputAction((click) => {
        const result = resolveCesiumPinDrop(viewer, click, Cesium);
        if (!result) return;
        setPinMode(false);
        try { viewer.canvas.blur(); } catch { /* ok */ }
        onPinDrop(result);
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    })();

    return () => {
      cancelled = true;
      if (viewer && !viewer.isDestroyed?.()) viewer.canvas.style.cursor = '';
      if (handler && !handler.isDestroyed()) handler.destroy();
    };
  }, [pinMode, viewerRef, onPinDrop]);

  return { pinMode, setPinMode, togglePinMode };
}
