import { useCallback, useEffect, useRef } from 'react';
import { pinStyleForComment } from '@/lib/workspaceComments';
import { getPropertyModelMatrix } from '@/lib/cesiumPlacement';
import { base44 } from '@/api/base44Client';
import { listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';

// Small "note" pin (rounded square with a fold) so it reads as a discussion marker,
// distinct from the pink location pin used for the property itself.
function createNotePinCanvas(color = '#1A1A2E') {
  const canvas = document.createElement('canvas');
  canvas.width = 34;
  canvas.height = 40;
  const ctx = canvas.getContext('2d');

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = color;
  const r = 6;
  ctx.beginPath();
  ctx.moveTo(4 + r, 4);
  ctx.lineTo(30 - r, 4);
  ctx.quadraticCurveTo(30, 4, 30, 4 + r);
  ctx.lineTo(30, 24 - r);
  ctx.quadraticCurveTo(30, 24, 30 - r, 24);
  ctx.lineTo(17 + 6, 24);
  ctx.lineTo(17, 34);
  ctx.lineTo(17 - 6, 24);
  ctx.lineTo(4 + r, 24);
  ctx.quadraticCurveTo(4, 24, 4, 24 - r);
  ctx.lineTo(4, 4 + r);
  ctx.quadraticCurveTo(4, 4, 4 + r, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(9, 10); ctx.lineTo(25, 10);
  ctx.moveTo(9, 15); ctx.lineTo(25, 15);
  ctx.moveTo(9, 19); ctx.lineTo(19, 19);
  ctx.stroke();

  return canvas;
}

// Renders every saved discussion pin (ClassicWorkspaceComment with pin_context) back onto the
// live Cesium scene — map pins at their lat/lng, model pins transformed by the property
// model's current matrix so they stick to the model wherever it's placed.
// `refreshKey` should be bumped by the parent right after a new pin is saved, so it shows
// up immediately instead of waiting for a remount.
export default function WorkspacePinMarkers({ viewerRef, showcase, refreshKey, canParticipate = true, canViewPins, activePinId, onPinClick, hideVisual = false, channelFilter }) {
  const viewAllowed = canViewPins ?? canParticipate;
  const entitiesRef = useRef([]);
  const cesiumRef = useRef(null);

  const getViewer = useCallback(() => viewerRef?.current || viewerRef, [viewerRef]);

  const clearEntities = useCallback((viewer) => {
    entitiesRef.current.forEach(e => viewer.entities.remove(e));
    entitiesRef.current = [];
  }, []);

  const findModelMatrix = useCallback((viewer, Cesium) => {
    return getPropertyModelMatrix(viewer, Cesium, 'property-model');
  }, []);

  const render = useCallback((pins) => {
    const viewer = getViewer();
    const Cesium = cesiumRef.current;
    if (!viewer || viewer.isDestroyed?.() || !viewer.scene || !Cesium) return;

    clearEntities(viewer);
    const modelMatrix = pins.some(p => p.pin_context === 'model') ? findModelMatrix(viewer, Cesium) : null;

    pins.forEach(pin => {
      let position = null;
      if (pin.pin_context === 'map' && pin.pin_lat != null && pin.pin_lng != null) {
        position = Cesium.Cartesian3.fromDegrees(pin.pin_lng, pin.pin_lat, 0);
      } else if (pin.pin_context === 'model' && modelMatrix && pin.pin_x != null && pin.pin_y != null) {
        const local = new Cesium.Cartesian3(pin.pin_x, pin.pin_y, pin.pin_z || 0);
        position = Cesium.Matrix4.multiplyByPoint(modelMatrix, local, new Cesium.Cartesian3());
      }
      if (!position) return;

      const preview = pin.content?.length > 28 ? `${pin.content.slice(0, 28)}…` : pin.content;
      const pinColor = pinStyleForComment(pin).pin;
      const isActive = activePinId === pin.id;
      const entity = viewer.entities.add({
        id: `workspace-pin-${pin.id}`,
        position,
        ...(hideVisual ? {} : {
          billboard: {
            image: createNotePinCanvas(pinColor),
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
            heightReference: pin.pin_context === 'map' ? Cesium.HeightReference.CLAMP_TO_GROUND : Cesium.HeightReference.NONE,
            scale: isActive ? 1.1 : 0.9,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
        }),
        label: {
          text: preview || '',
          font: '600 11px Inter, sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.TOP,
          pixelOffset: new Cesium.Cartesian2(0, 6),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          showBackground: true,
          show: !hideVisual && isActive,
          backgroundColor: Cesium.Color.fromCssColorString(pinColor).withAlpha(0.85),
          backgroundPadding: new Cesium.Cartesian2(6, 3),
        },
      });
      entity.pinId = pin.id;
      entitiesRef.current.push(entity);
    });
  }, [getViewer, clearEntities, findModelMatrix, activePinId, hideVisual]);

  const load = useCallback(async () => {
    if (!showcase?.id || !viewAllowed) return;
    const { comments: all } = await listClassicWorkspaceComments({ showcase_id: showcase.id, limit: 500 });
    let pins = all.filter(c => c.pin_context != null && !c.parent_id);
    if (channelFilter) pins = pins.filter(c => (c.channel || 'family') === channelFilter);
    render(pins);
  }, [showcase?.id, viewAllowed, channelFilter, render]);

  // Mount: wait for the Cesium viewer to actually exist (it initializes asynchronously),
  // then attach a listener so model pins re-render once the property model itself loads.
  useEffect(() => {
    if (!showcase?.id) return;
    let cancelled = false;
    let primitiveListener;
    let entityListener;
    let retryTimer;

    const attachAndLoad = (viewer, Cesium) => {
      primitiveListener = (primitive) => {
        if (primitive instanceof Cesium.Model && primitive.id === 'property-model') load();
      };
      // Only re-load when the property model entity is added — not when workspace pin
      // entities are added/removed (that would recurse forever via collectionChanged).
      entityListener = (_collection, added) => {
        if (added?.some((entity) => entity.id === 'property-model')) load();
      };
      viewer.scene.primitives.primitiveAdded.addEventListener(primitiveListener);
      viewer.entities.collectionChanged.addEventListener(entityListener);
      load();
    };

    const setup = async () => {
      cesiumRef.current = await import('cesium');
      if (cancelled) return;

      const tryAttach = () => {
        if (cancelled) return;
        const viewer = getViewer();
        if (viewer && !viewer.isDestroyed?.() && viewer.scene) {
          attachAndLoad(viewer, cesiumRef.current);
        } else {
          retryTimer = setTimeout(tryAttach, 300);
        }
      };
      tryAttach();
    };

    setup();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      const viewer = getViewer();
      if (viewer && !viewer.isDestroyed?.()) {
        if (primitiveListener) viewer.scene.primitives.primitiveAdded.removeEventListener(primitiveListener);
        if (entityListener) viewer.entities.collectionChanged.removeEventListener(entityListener);
        clearEntities(viewer);
      }
    };
  }, [showcase?.id, getViewer, load, clearEntities]);

  // Re-fetch / re-render pins when data or selection changes.
  useEffect(() => {
    load();
  }, [refreshKey, load, activePinId]);

  // Live updates: re-fetch when a new comment lands for this showcase so a
  // read-only viewer (realtor) sees buyer pins appear the moment they're dropped.
  useEffect(() => {
    if (!showcase?.id || showcase.id.startsWith('demo-showcase') || !viewAllowed) return;
    const unsubscribe = base44.entities.ClassicWorkspaceComment.subscribe((event) => {
      if (event?.data?.showcase_id !== showcase.id) return;
      load();
    });
    return unsubscribe;
  }, [showcase?.id, viewAllowed, load]);

  useEffect(() => {
    let cancelled = false;
    let clickHandler;

    const setupClick = async () => {
      const Cesium = await import('cesium');
      if (cancelled || !onPinClick) return;
      const viewer = getViewer();
      if (!viewer || viewer.isDestroyed?.() || !viewer.scene) return;

      clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      clickHandler.setInputAction((movement) => {
        const picked = viewer.scene.pick(movement.position);
        if (picked?.id?.pinId) onPinClick(picked.id.pinId);
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    };

    setupClick();

    return () => {
      cancelled = true;
      clickHandler?.destroy();
    };
  }, [getViewer, onPinClick]);

  return null;
}