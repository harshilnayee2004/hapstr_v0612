import { useCallback, useEffect, useRef } from 'react';
import { getPropertyModelMatrix } from '@/lib/cesiumPlacement';

// Builds the canvas for a pulsing "pending" pin so the dropped spot is visible
// before the note is submitted. Distinct pink with a dashed white ring.
function createPendingPinCanvas() {
  const W = 36;
  const H = 44;
  const cx = W / 2;
  const r = 13;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.save();
  ctx.shadowColor = 'rgba(255, 61, 139, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(cx, r, r, Math.PI, 0);
  ctx.lineTo(cx + r * 0.55, r + r * 0.65);
  ctx.lineTo(cx, H);
  ctx.lineTo(cx - r * 0.55, r + r * 0.65);
  ctx.closePath();
  ctx.fillStyle = '#1A1A2E';
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 2.5]);
  ctx.beginPath();
  ctx.arc(cx, r, r - 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(cx, r, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  return canvas;
}

/**
 * Shows a temporary marker on the Cesium scene at the location of a pending
 * (just-dropped, not-yet-saved) workspace pin, so the user sees the spot
 * immediately. Removes itself when the pending pin is cleared.
 */
export default function PendingPinMarker({ viewerRef, pendingPin }) {
  const entityRef = useRef(null);
  const cesiumRef = useRef(null);

  const getViewer = useCallback(() => viewerRef?.current || viewerRef, [viewerRef]);

  const clear = useCallback(() => {
    const viewer = getViewer();
    if (entityRef.current && viewer && !viewer.isDestroyed?.()) {
      viewer.entities.remove(entityRef.current);
    }
    entityRef.current = null;
  }, [getViewer]);

  useEffect(() => {
    let cancelled = false;

    const setup = async () => {
      const Cesium = await import('cesium');
      if (cancelled) return;
      cesiumRef.current = Cesium;

      const viewer = getViewer();
      if (!viewer || viewer.isDestroyed?.() || !viewer.scene) return;

      // Clear any previous pending marker before placing the new one.
      if (entityRef.current) {
        viewer.entities.remove(entityRef.current);
        entityRef.current = null;
      }

      if (!pendingPin) return;

      let position = null;
      if (pendingPin.context === 'map' && pendingPin.lat != null && pendingPin.lng != null) {
        position = Cesium.Cartesian3.fromDegrees(pendingPin.lng, pendingPin.lat, 0);
      } else if (pendingPin.context === 'model' && pendingPin.x != null && pendingPin.y != null) {
        const modelMatrix = getPropertyModelMatrix(viewer, Cesium, 'property-model');
        if (modelMatrix) {
          const local = new Cesium.Cartesian3(pendingPin.x, pendingPin.y, pendingPin.z || 0);
          position = Cesium.Matrix4.multiplyByPoint(modelMatrix, local, new Cesium.Cartesian3());
        }
      }

      if (!position) return;

      const isMap = pendingPin.context === 'map';
      entityRef.current = viewer.entities.add({
        id: `pending-pin-${Date.now()}`,
        position,
        billboard: {
          image: createPendingPinCanvas(),
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
          heightReference: isMap ? Cesium.HeightReference.CLAMP_TO_GROUND : Cesium.HeightReference.NONE,
          scale: 1.0,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
    };

    setup().catch(() => {});
    return () => { cancelled = true; };
  }, [pendingPin, getViewer]);

  // Cleanup on unmount.
  useEffect(() => () => {
    clear();
  }, [clear]);

  return null;
}