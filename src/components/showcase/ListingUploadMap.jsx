import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Move, RotateCw, ArrowUpDown, RotateCcw, RefreshCw, ChevronUp, ChevronDown,
  Maximize2, Box, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Eye, MapPin, Check,
} from 'lucide-react';
import { resolveMapPinCartesian } from '@/lib/workspacePins';
import { framePropertyCamera } from '@/lib/cesiumCamera';
import { loadPhotorealisticTiles, placePropertyModelEntity, sampleGroundAltitude } from '@/lib/cesiumPlacement';
import { applyHapstrCesiumSceneStyle } from '@/lib/cesiumMapStyle';
import {
  COMFORT,
  attachAdaptiveTileQuality,
  prefersReducedMotion,
  setApproachView,
  trackTileProgress,
} from '@/lib/cesiumComfort';
import MapPosterLoader from '@/components/maps/MapPosterLoader';
import {
  attachPropertyPinHeightReloader,
  setPropertyPinCartesian,
  syncPropertyPinEntity,
} from '@/lib/cesiumPropertyPin';

const UPLOAD_PIN_ENTITY_ID = 'alignment_pin';
import { buyerViewPath } from '@/lib/buyerViewNavigation';

/** Pin placement framing: pin vertically centred (slightly below, clear of the toolbar). */
const UPLOAD_FRAME = {
  pitchDeg: COMFORT.frame.pitchDeg,
  rangeMeters: COMFORT.frame.rangeMeters,
  headingDeg: COMFORT.frame.headingDeg,
  centerLatOffsetDeg: COMFORT.frame.centerLatOffsetDeg,
  duration: COMFORT.flyDuration,
};

async function frameUploadCamera(Cesium, viewer, lng, lat, opts = {}) {
  if (!viewer || viewer.isDestroyed?.()) return;
  const height = await sampleGroundAltitude(Cesium, viewer, lng, lat);
  if (viewer.isDestroyed?.()) return;
  const duration = opts.duration ?? UPLOAD_FRAME.duration;
  framePropertyCamera(Cesium, viewer, lng, lat, {
    ...UPLOAD_FRAME,
    height,
    easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
    duration,
    ...opts,
    // Reduced motion: no fly-in, jump straight to the final framing.
    instant: opts.instant || prefersReducedMotion(),
  });
}

window.CESIUM_BASE_URL = 'https://cesium.com/downloads/cesiumjs/releases/1.140/Build/Cesium/';

export const ALIGN_TOOLS = [
  { id: 'move', label: 'Move', icon: Move },
  { id: 'rotate', label: 'Rotate', icon: RotateCw },
  { id: 'scale', label: 'Scale', icon: Maximize2 },
  { id: 'elevation', label: 'Elevation', icon: ArrowUpDown },
];

/** Resolve after `ms` so a stalled tile provider can never block the map from becoming usable. */
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((resolve) => {
      setTimeout(() => resolve(null), ms);
    }),
  ]);
}

function metersToLatDeg(m) { return m / 111320; }
function metersToLngDeg(m, lat) { return m / (111320 * Math.cos((lat * Math.PI) / 180)); }

function resolveModelUri(modelFile, zipModelEntry, showcase) {
  if (modelFile) {
    if (zipModelEntry?.blobUrl) return zipModelEntry.blobUrl;
    const ext = modelFile.name.split('.').pop().toLowerCase();
    if (!['dwg', 'dxf', 'rvt', 'skp', '3ds', 'max'].includes(ext)) {
      return URL.createObjectURL(modelFile);
    }
  }
  return showcase?.model_url || null;
}

function resolveModelType(modelFile, zipModelEntry, showcase) {
  if (zipModelEntry) return zipModelEntry.ext;
  if (modelFile) return modelFile.name.split('.').pop().toLowerCase();
  return showcase?.model_type || 'glb';
}

export function isPreviewableModelType(modelType) {
  return ['glb', 'gltf', 'obj', 'fbx'].includes(modelType);
}

/**
 * Persistent Cesium panel for listing upload: pin picking + optional 3D model alignment.
 */
export default function ListingUploadMap({
  position,
  onPositionChange,
  modelFile = null,
  zipModelEntry = null,
  showcase = null,
  activeTool = null,
  onActiveToolChange,
  tileOpacity = 1,
  onTileOpacityChange,
  moveStep = 1,
  onMoveStepChange,
  instantCamera = false,
  className = '',
  showMapOverlays = true,
  /** Floating Buyer View CTA on the map (hide when the parent already has one). */
  showBuyerViewButton = true,
  /** When set, render move/rotate/… tools in the map chrome (frontpage). */
  alignControls = null,
}) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const tilesRef = useRef(null);
  const isDraggingRef = useRef(false);
  const dragHandlerRef = useRef(null);
  const pinClickHandlerRef = useRef(null);
  const placeModelInFlightRef = useRef(false);
  const placeModelQueuedRef = useRef(false);
  const positionRef = useRef(position);
  /** Last transform we actually applied to the Cesium entity (change detection). */
  const lastPlacedRef = useRef(null);
  const activeToolRef = useRef(activeTool);
  const onPositionChangeRef = useRef(onPositionChange);
  const modelKeyRef = useRef('');
  const [isReady, setIsReady] = useState(false);
  const [tileProgress, setTileProgress] = useState(null);
  const [pinJustPlaced, setPinJustPlaced] = useState(false);
  const pinPlacedTimerRef = useRef(null);

  const cesiumToken = import.meta.env.VITE_CESIUM_TOKEN || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJjODRhYjUzOS1kOTUwLTQwZGYtOWM0MC02Y2EwNzEwMjBmYzAiLCJpZCI6NDQxMjE2LCJpc3MiOiJodHRwczovL2FwaS5jZXNpdW0uY29tIiwiYXVkIjoidW5kZWZpbmVkX2RlZmF1bHQiLCJpYXQiOjE3ODA4MDMxODl9.oZ8tKomTaB2hy1OaPri7_YG4W7vj25XFhg2EMhHsWH8';

  positionRef.current = position;
  activeToolRef.current = activeTool;
  onPositionChangeRef.current = onPositionChange;

  const modelUri = resolveModelUri(modelFile, zipModelEntry, showcase);
  const modelType = resolveModelType(modelFile, zipModelEntry, showcase);
  const hasModel = Boolean(modelUri && isPreviewableModelType(modelType));
  const modelKey = `${modelUri || ''}|${modelType}|${modelFile?.name || showcase?.model_url || ''}`;

  const placeModel = useCallback(async (Cesium, viewer, pos, uri, type) => {
    if (placeModelInFlightRef.current) {
      placeModelQueuedRef.current = true;
      return;
    }
    placeModelInFlightRef.current = true;
    try {
      viewer.entities.removeById('alignment_model');
      const lat = Number(pos.lat);
      const lng = Number(pos.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      if (!uri || !isPreviewableModelType(type)) {
        await syncPropertyPinEntity(Cesium, viewer, {
          entityId: UPLOAD_PIN_ENTITY_ID,
          lng,
          lat,
        });
        if (viewer.isDestroyed?.()) return;
        lastPlacedRef.current = [
          lat.toFixed(8),
          lng.toFixed(8),
          Number(pos.rotation) || 0,
          Number(pos.scale) || 1,
          Number(pos.elevationOffset) || 0,
        ].join('|');
        return;
      }

      await placePropertyModelEntity(
        Cesium,
        viewer,
        {
          lat,
          lng,
          rotation: pos.rotation,
          scale: pos.scale,
          elevation_offset: pos.elevationOffset,
        },
        uri,
        {
          entityId: 'alignment_model',
          resolvedType: type,
          silhouetteColor: '#1A1A2E',
          silhouetteSize: 2,
        },
      );

      if (!viewer.isDestroyed?.()) {
        await syncPropertyPinEntity(Cesium, viewer, {
          entityId: UPLOAD_PIN_ENTITY_ID,
          lng,
          lat,
        });
      }
      lastPlacedRef.current = [
        lat.toFixed(8),
        lng.toFixed(8),
        Number(pos.rotation) || 0,
        Number(pos.scale) || 1,
        Number(pos.elevationOffset) || 0,
      ].join('|');
    } finally {
      placeModelInFlightRef.current = false;
      if (placeModelQueuedRef.current) {
        placeModelQueuedRef.current = false;
        const next = positionRef.current;
        await placeModel(
          Cesium,
          viewer,
          next,
          resolveModelUri(modelFile, zipModelEntry, showcase),
          resolveModelType(modelFile, zipModelEntry, showcase),
        );
      }
    }
  }, [modelFile, zipModelEntry, showcase]);

  const refreshModel = useCallback(async () => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    const Cesium = await import('cesium');
    await placeModel(
      Cesium,
      viewer,
      positionRef.current,
      resolveModelUri(modelFile, zipModelEntry, showcase),
      resolveModelType(modelFile, zipModelEntry, showcase),
    );
  }, [placeModel, modelFile, zipModelEntry, showcase]);

  const emitPosition = useCallback((next, { refresh = true } = {}) => {
    positionRef.current = next;
    onPositionChangeRef.current?.(next);
    if (refresh) refreshModel();
  }, [refreshModel]);

  const resyncListingPin = useCallback(async () => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed?.()) return;
    const pos = positionRef.current;
    const lat = Number(pos.lat);
    const lng = Number(pos.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const Cesium = await import('cesium');
    await syncPropertyPinEntity(Cesium, viewer, {
      entityId: UPLOAD_PIN_ENTITY_ID,
      lng,
      lat,
    });
  }, []);

  // Init viewer once
  useEffect(() => {
    if (!containerRef.current) return undefined;
    let viewer;
    let cancelled = false;

    const init = async () => {
      const Cesium = await import('cesium');
      await import('cesium/Build/Cesium/Widgets/widgets.css');
      if (cancelled || !containerRef.current) return;

      Cesium.Ion.defaultAccessToken = cesiumToken;

      viewer = new Cesium.Viewer(containerRef.current, {
        terrainProvider: await Cesium.createWorldTerrainAsync(),
        baseLayerPicker: false,
        navigationHelpButton: false,
        sceneModePicker: false,
        geocoder: false,
        homeButton: false,
        fullscreenButton: false,
        animation: false,
        timeline: false,
        shadows: false,
        scene3DOnly: false,
        skyBox: false,
        skyAtmosphere: false,
      });

      applyHapstrCesiumSceneStyle(viewer, Cesium);
      viewer.scene.globe.depthTestAgainstTerrain = false;

      // Start near the address (behind the poster) — never a whole-planet dive.
      {
        const p0 = positionRef.current || {};
        const lat0 = Number(p0.lat);
        const lng0 = Number(p0.lng);
        if (Number.isFinite(lat0) && Number.isFinite(lng0)) setApproachView(Cesium, viewer, lng0, lat0);
        else setApproachView(Cesium, viewer, -122.4194, 37.7749);
      }

      // Keep the globe visible so it backs translucent 3D tiles during building fade
      // (hiding it exposes tile-seam grid lines through the faded buildings).
      // Start coarse (fewer tile downloads), then refine after framing — same idea as PublicCesiumScene.
      const tileOptions = {
        maximumScreenSpaceError: 64,
        hideGlobe: false,
        ionToken: cesiumToken,
        memoryOptions: {
          maximumMemoryUsage: 512,
          loadSiblings: false,
          skipLevelOfDetail: true,
          skipScreenSpaceErrorFactor: 16,
          dynamicScreenSpaceError: true,
          foveatedScreenSpaceError: true,
          foveatedTimeDelay: 0.2,
        },
      };

      // Attempt 3D tiles first, but bounded: a stalled provider must not hold the
      // map at "Loading 3D map…" forever.
      let googleTiles = null;
      try {
        googleTiles = await withTimeout(loadPhotorealisticTiles(Cesium, viewer, tileOptions), 15000);
      } catch (error) {
        console.warn('[ListingUploadMap] 3D tiles unavailable', error);
      }
      if (cancelled) {
        viewer.destroy();
        return;
      }
      tilesRef.current = googleTiles;
      viewerRef.current = viewer;
      if (googleTiles) viewer.__hapstrTileProgress = trackTileProgress(googleTiles, setTileProgress);

      const ctrl = viewer.scene.screenSpaceCameraController;
      ctrl.minimumZoomDistance = COMFORT.minimumZoomDistance;
      ctrl.maximumZoomDistance = 5000;

      const pos = positionRef.current;
      const lat = Number(pos.lat);
      const lng = Number(pos.lng);
      const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

      // One short 2.4s CUBIC_IN_OUT fly-in from the approach view (instant under reduced motion).
      if (hasCoords) {
        await frameUploadCamera(Cesium, viewer, lng, lat, {
          instant: instantCamera,
          duration: COMFORT.flyDuration,
        });
      } else {
        // San Francisco default when no listing coordinates are available
        await frameUploadCamera(Cesium, viewer, -122.4194, 37.7749, { duration: COMFORT.flyDuration });
      }

      if (googleTiles && !viewer.isDestroyed?.()) {
        viewer.__hapstrTileQuality = attachAdaptiveTileQuality(viewer, googleTiles);
      } else if (!viewer.isDestroyed?.()) {
        // First attempt timed out — retry now that the camera sits on the property.
        loadPhotorealisticTiles(Cesium, viewer, tileOptions)
          .then((tiles) => {
            if (tiles && !viewer.isDestroyed?.()) {
              tilesRef.current = tiles;
              viewer.__hapstrTileQuality = attachAdaptiveTileQuality(viewer, tiles);
            }
          })
          .catch(() => {});
      }

      // Containers often layout after mount (flex/split view) — resize once we have pixels.
      const resizeViewer = () => {
        if (!viewerRef.current || viewerRef.current.isDestroyed()) return;
        const el = containerRef.current;
        if (!el || el.clientWidth < 2 || el.clientHeight < 2) return;
        viewerRef.current.resize();
      };
      resizeViewer();
      requestAnimationFrame(resizeViewer);

      let ro;
      if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
        ro = new ResizeObserver(() => resizeViewer());
        ro.observe(containerRef.current);
      }

      await placeModel(
        Cesium,
        viewer,
        positionRef.current,
        resolveModelUri(modelFile, zipModelEntry, showcase),
        resolveModelType(modelFile, zipModelEntry, showcase),
      );
      modelKeyRef.current = modelKey;
      resizeViewer();
      if (!cancelled) setIsReady(true);

      // Stash observer on viewer for cleanup
      viewer.__hapstrResizeObserver = ro;
    };

    init()
      .catch((error) => console.error('[ListingUploadMap] init failed', error))
      .finally(() => {
        if (cancelled) return;
        const v = viewerRef.current;
        if (v && !v.isDestroyed?.()) setIsReady(true);
      });
    return () => {
      cancelled = true;
      if (pinClickHandlerRef.current) {
        pinClickHandlerRef.current.destroy();
        pinClickHandlerRef.current = null;
      }
      if (dragHandlerRef.current) {
        dragHandlerRef.current.destroy();
        dragHandlerRef.current = null;
      }
      const v = viewerRef.current || viewer;
      if (pinPlacedTimerRef.current) window.clearTimeout(pinPlacedTimerRef.current);
      v?.__hapstrTileQuality?.();
      v?.__hapstrTileProgress?.();
      if (v?.__hapstrResizeObserver) {
        v.__hapstrResizeObserver.disconnect();
        v.__hapstrResizeObserver = null;
      }
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
    // Intentionally mount Cesium once for this panel's lifetime
  }, []);

  // Re-clamp pin height when photorealistic tiles finish loading / refine.
  useEffect(() => {
    const viewer = viewerRef.current;
    const tileset = tilesRef.current;
    if (!viewer || viewer.isDestroyed?.() || !tileset || !isReady) return undefined;
    return attachPropertyPinHeightReloader(viewer, tileset, () => {
      resyncListingPin();
    });
  }, [isReady, resyncListingPin]);

  // Building fade
  useEffect(() => {
    if (!tilesRef.current || !isReady) return undefined;
    let cancelled = false;
    import('cesium').then((Cesium) => {
      if (cancelled || !tilesRef.current) return;
      const alpha = Math.max(0.05, Math.min(1, tileOpacity));
      tilesRef.current.style = new Cesium.Cesium3DTileStyle({
        color: `color("white", ${alpha})`,
      });
    });
    return () => { cancelled = true; };
  }, [tileOpacity, isReady]);

  // Click-to-pin when Move tool is not active
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !isReady) return undefined;

    let cancelled = false;
    import('cesium').then((Cesium) => {
      if (cancelled || !viewerRef.current || viewerRef.current.isDestroyed()) return;
      if (pinClickHandlerRef.current) {
        pinClickHandlerRef.current.destroy();
        pinClickHandlerRef.current = null;
      }

      const handler = new Cesium.ScreenSpaceEventHandler(viewer.canvas);
      handler.setInputAction((click) => {
        if (activeToolRef.current === 'move' || isDraggingRef.current) return;
        const cartesian = resolveMapPinCartesian(viewer, click.position, Cesium, {
          excludeEntityIds: ['alignment_model'],
        });
        if (!cartesian) return;
        const carto = Cesium.Cartographic.fromCartesian(cartesian);
        const newLat = Cesium.Math.toDegrees(carto.latitude);
        const newLng = Cesium.Math.toDegrees(carto.longitude);
        const next = { ...positionRef.current, lat: newLat, lng: newLng };
        emitPosition(next);
        // A tap only moves the pin — the camera stays put (no re-fly, no motion sickness).
        setPinJustPlaced(true);
        if (pinPlacedTimerRef.current) window.clearTimeout(pinPlacedTimerRef.current);
        pinPlacedTimerRef.current = window.setTimeout(() => setPinJustPlaced(false), 2000);
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
      pinClickHandlerRef.current = handler;
    });

    return () => {
      cancelled = true;
      if (pinClickHandlerRef.current) {
        pinClickHandlerRef.current.destroy();
        pinClickHandlerRef.current = null;
      }
    };
  }, [isReady, emitPosition]);

  // Move drag handler
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !isReady) return undefined;

    const ctrl = viewer.scene.screenSpaceCameraController;
    ctrl.enableRotate = true;
    ctrl.enableTranslate = true;
    ctrl.enableZoom = true;
    ctrl.enableTilt = true;
    isDraggingRef.current = false;

    if (dragHandlerRef.current) {
      dragHandlerRef.current.destroy();
      dragHandlerRef.current = null;
    }

    if (activeTool !== 'move') return undefined;

    let cancelled = false;
    import('cesium').then((Cesium) => {
      if (cancelled || !viewerRef.current || viewerRef.current.isDestroyed()) return;
      const handler = new Cesium.ScreenSpaceEventHandler(viewer.canvas);

      handler.setInputAction(() => {
        if (activeToolRef.current === 'move') isDraggingRef.current = true;
      }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

      handler.setInputAction((movement) => {
        if (!isDraggingRef.current || activeToolRef.current !== 'move') return;
        ctrl.enableRotate = false;
        ctrl.enableTranslate = false;

        const cartesian = resolveMapPinCartesian(viewer, movement.endPosition, Cesium, {
          excludeEntityIds: ['alignment_model'],
        });
        if (!cartesian) return;

        const carto = Cesium.Cartographic.fromCartesian(cartesian);
        const newLat = Cesium.Math.toDegrees(carto.latitude);
        const newLng = Cesium.Math.toDegrees(carto.longitude);
        const next = { ...positionRef.current, lat: newLat, lng: newLng };
        positionRef.current = next;
        onPositionChangeRef.current?.(next);

        const entity = viewer.entities.getById('alignment_model');
        // Use mesh/terrain height from the pick — height 0 (ellipsoid) makes the pin
        // slide across buildings whenever the camera pans or orbits.
        const alt = (carto.height || 0) + (positionRef.current.elevationOffset || 0);
        const unitPosition = Cesium.Cartesian3.fromDegrees(newLng, newLat, alt);
        if (entity) {
          entity.position = new Cesium.ConstantPositionProperty(unitPosition);
          const hpr = new Cesium.HeadingPitchRoll(
            Cesium.Math.toRadians(positionRef.current.rotation || 0),
            0,
            0,
          );
          entity.orientation = new Cesium.ConstantProperty(
            Cesium.Transforms.headingPitchRollQuaternion(unitPosition, hpr),
          );
        }
        // Pin tip = picked surface point only. `unitPosition` includes the model's elevation offset,
        // which would float the pin during a drag and then snap it back on the next sync.
        setPropertyPinCartesian(
          Cesium,
          viewer,
          UPLOAD_PIN_ENTITY_ID,
          Cesium.Cartesian3.fromDegrees(newLng, newLat, carto.height || 0),
        );
      }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

      handler.setInputAction(async () => {
        isDraggingRef.current = false;
        ctrl.enableRotate = true;
        ctrl.enableTranslate = true;
        if (activeToolRef.current === 'move') await refreshModel();
      }, Cesium.ScreenSpaceEventType.LEFT_UP);

      dragHandlerRef.current = handler;
    });

    return () => {
      cancelled = true;
      isDraggingRef.current = false;
      if (dragHandlerRef.current) {
        dragHandlerRef.current.destroy();
        dragHandlerRef.current = null;
      }
    };
  }, [activeTool, isReady, refreshModel]);

  // Re-place when model file changes
  useEffect(() => {
    if (!isReady || modelKey === modelKeyRef.current) return;
    modelKeyRef.current = modelKey;
    refreshModel();
  }, [modelKey, isReady, refreshModel]);

  // Sync pin/model when alignment controls / lat-lng inputs change (not while dragging).
  // Must NOT compare against positionRef — that is updated every render to match `position`,
  // which made rotate/scale/elevation/Nudge buttons look like no-ops.
  useEffect(() => {
    if (!isReady || isDraggingRef.current) return;
    const lat = Number(position.lat);
    const lng = Number(position.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const fingerprint = [
      lat.toFixed(8),
      lng.toFixed(8),
      Number(position.rotation) || 0,
      Number(position.scale) || 1,
      Number(position.elevationOffset) || 0,
    ].join('|');
    if (fingerprint === lastPlacedRef.current) return;

    positionRef.current = position;
    refreshModel();
  }, [
    position.lat,
    position.lng,
    position.rotation,
    position.scale,
    position.elevationOffset,
    isReady,
    refreshModel,
    position,
  ]);

  return (
    <div className={`relative h-full w-full min-h-[inherit] bg-[#EEF1F5] ${className}`}>
      <div ref={containerRef} className="absolute inset-0 h-full w-full" style={{ touchAction: 'none' }} />

      <MapPosterLoader ready={isReady} progress={tileProgress} />

      {showMapOverlays && isReady && (
        <div className="ds-enter pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-col items-center gap-2">
          <style>{`
            .listing-fade-slider {
              -webkit-appearance: none;
              appearance: none;
              height: 6px;
              border-radius: 999px;
              background: linear-gradient(
                to right,
                #0f172a 0%,
                #0f172a var(--fade-pct, 100%),
                #e2e8f0 var(--fade-pct, 100%),
                #e2e8f0 100%
              );
              outline: none;
            }
            .listing-fade-slider::-webkit-slider-thumb {
              -webkit-appearance: none;
              appearance: none;
              width: 16px;
              height: 16px;
              border-radius: 999px;
              background: #f8fafc;
              border: 2px solid #cbd5e1;
              box-shadow: 0 1px 4px rgba(0,0,0,0.4);
              cursor: pointer;
            }
            .listing-fade-slider::-moz-range-thumb {
              width: 16px;
              height: 16px;
              border-radius: 999px;
              background: #f8fafc;
              border: 2px solid #cbd5e1;
              box-shadow: 0 1px 4px rgba(0,0,0,0.4);
              cursor: pointer;
            }
            .listing-fade-slider::-moz-range-track {
              height: 6px;
              border-radius: 999px;
              background: transparent;
            }
          `}</style>
          <div className="pointer-events-auto flex max-w-full flex-col gap-2 rounded-[20px] border border-black/[0.06] bg-white/[0.92] px-3 py-2 text-slate-800 shadow-[0_4px_16px_rgba(15,23,42,0.12)] backdrop-blur-[8px] sm:min-h-10 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:py-1.5">
            {/* The ONE instruction on this screen. */}
            <span className="inline-flex max-w-full items-center gap-2 whitespace-nowrap px-1 text-[13px] font-medium text-slate-800" aria-live="polite">
              {pinJustPlaced ? (
                <>
                  <Check className="h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={2.25} />
                  <span className="truncate">Pin placed · tap again to adjust</span>
                </>
              ) : hasModel ? (
                <>
                  <Box className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={1.75} />
                  <span className="truncate">Tap the map to move the pin · Move drags the model</span>
                </>
              ) : Number.isFinite(Number(position?.lat)) && Number.isFinite(Number(position?.lng)) && position?.lat !== '' && position?.lng !== '' && position?.lat != null && position?.lng != null ? (
                <>
                  <MapPin className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={1.75} />
                  <span className="truncate">Tap the map to move the pin</span>
                </>
              ) : (
                <>
                  <MapPin className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={1.75} />
                  <span className="truncate">Tap the map to place your pin</span>
                </>
              )}
            </span>
            {onTileOpacityChange && (
              <div className="flex min-w-0 w-full items-center gap-2 sm:max-w-[280px] sm:flex-1 sm:gap-2.5">
                <div className="hidden h-5 w-px shrink-0 bg-slate-200 sm:block" />
                <span className="shrink-0 text-[12px] font-medium text-slate-500">
                  Fade
                </span>
                <input
                  type="range"
                  min="0.05"
                  max="1"
                  step="0.05"
                  value={tileOpacity}
                  onChange={(e) => onTileOpacityChange(parseFloat(e.target.value))}
                  className="listing-fade-slider min-w-0 flex-1"
                  style={{ '--fade-pct': `${Math.round(tileOpacity * 100)}%` }}
                  aria-label="Building fade"
                />
                <span className="w-9 shrink-0 text-right text-[12px] font-semibold tabular-nums text-slate-700 sm:w-10">
                  {Math.round(tileOpacity * 100)}%
                </span>
              </div>
            )}
            {alignControls && hasModel && (
              <div className="flex w-full items-center gap-2 overflow-x-auto sm:w-auto">
                <div className="hidden h-5 w-px shrink-0 bg-slate-200 sm:block" />
                <ListingUploadAlignToolButtons
                  activeTool={activeTool}
                  onActiveToolChange={onActiveToolChange}
                  onReset={alignControls.onReset}
                  variant="overlay"
                />
              </div>
            )}
          </div>

          {alignControls && hasModel && activeTool && (
            <div className="pointer-events-auto self-start max-w-[min(100%,20rem)]">
              <ListingUploadAlignToolPanel
                activeTool={activeTool}
                position={position}
                moveStep={moveStep}
                onMoveStepChange={onMoveStepChange}
                onMove={alignControls.onMove}
                onRotate={alignControls.onRotate}
                onScale={alignControls.onScale}
                onElevation={alignControls.onElevation}
                variant="overlay"
              />
            </div>
          )}
        </div>
      )}

      {showMapOverlays && showBuyerViewButton && isReady && showcase?.share_token && (
        <a
          href={buyerViewPath(showcase.share_token)}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto absolute bottom-3 right-3 z-20 hidden items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white shadow-2xl transition-colors hover:bg-primary/90 sm:bottom-4 sm:right-4 sm:inline-flex sm:px-3.5"
        >
          <Eye className="h-3.5 w-3.5" />
          Buyer View
        </a>
      )}
    </div>
  );
}

function alignButtonClass(active, variant) {
  if (variant === 'overlay') {
    return `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
      active
        ? 'bg-[#0F172A] text-white'
        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
    }`;
  }
  return `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
    active
      ? 'bg-primary text-white'
      : 'bg-secondary text-muted-foreground hover:text-foreground'
  }`;
}

function alignPanelClass(variant) {
  if (variant === 'overlay') {
    return 'rounded-xl border border-black/[0.06] bg-white/[0.96] backdrop-blur p-3 space-y-2 text-slate-800 shadow-[0_8px_24px_rgba(15,23,42,0.12)]';
  }
  return 'rounded-xl border border-border bg-secondary/40 p-3 space-y-2';
}

function alignMutedClass(variant) {
  return variant === 'overlay' ? 'text-slate-500' : 'text-muted-foreground';
}

function alignStepBtnClass(active, variant) {
  if (variant === 'overlay') {
    return `py-1.5 rounded-lg text-xs transition-colors ${
      active ? 'bg-[#0F172A] text-white font-semibold' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
    }`;
  }
  return `py-1.5 rounded-lg text-xs transition-colors ${
    active ? 'bg-primary text-white font-bold' : 'bg-background/60 text-muted-foreground'
  }`;
}

function alignActionBtnClass(variant) {
  if (variant === 'overlay') {
    return 'flex-1 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs flex items-center justify-center gap-1 text-slate-700';
  }
  return 'flex-1 py-1.5 rounded-lg bg-background/60 hover:bg-background text-xs flex items-center justify-center gap-1';
}

export function ListingUploadAlignToolButtons({
  activeTool,
  onActiveToolChange,
  onReset,
  variant = 'panel',
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {ALIGN_TOOLS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => onActiveToolChange(activeTool === id ? null : id)}
          className={alignButtonClass(activeTool === id, variant)}
        >
          <Icon className="w-3.5 h-3.5" />
          {label}
        </button>
      ))}
      <button
        type="button"
        onClick={onReset}
        className={alignButtonClass(false, variant)}
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Reset
      </button>
    </div>
  );
}

export function ListingUploadAlignToolPanel({
  activeTool,
  position,
  moveStep,
  onMoveStepChange,
  onMove,
  onRotate,
  onScale,
  onElevation,
  variant = 'panel',
}) {
  if (!activeTool) return null;

  const muted = alignMutedClass(variant);
  const panel = alignPanelClass(variant);
  const action = alignActionBtnClass(variant);

  if (activeTool === 'move') {
    return (
      <div className={`${panel} space-y-3`}>
        <p className={`text-[10px] font-medium uppercase tracking-wider text-center ${muted}`}>
          Move · {moveStep}m / step
        </p>
        <div className="flex justify-center">
          <div className="grid grid-cols-3 gap-1.5 w-28">
            <div />
            <button type="button" onClick={() => onMove('N')} className={`p-2 rounded-lg flex items-center justify-center ${variant === 'overlay' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-background/60 hover:bg-background'}`}>
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />
            <button type="button" onClick={() => onMove('W')} className={`p-2 rounded-lg flex items-center justify-center ${variant === 'overlay' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-background/60 hover:bg-background'}`}>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-primary" />
            </div>
            <button type="button" onClick={() => onMove('E')} className={`p-2 rounded-lg flex items-center justify-center ${variant === 'overlay' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-background/60 hover:bg-background'}`}>
              <ArrowRight className="w-4 h-4" />
            </button>
            <div />
            <button type="button" onClick={() => onMove('S')} className={`p-2 rounded-lg flex items-center justify-center ${variant === 'overlay' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-background/60 hover:bg-background'}`}>
              <ArrowDown className="w-4 h-4" />
            </button>
            <div />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[0.5, 1, 5].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onMoveStepChange(v)}
              className={alignStepBtnClass(moveStep === v, variant)}
            >
              {v}m
            </button>
          ))}
        </div>
        <p className={`text-[11px] text-center ${muted}`}>Or drag on the map with Move selected</p>
      </div>
    );
  }

  if (activeTool === 'rotate') {
    return (
      <div className={panel}>
        <p className={`text-[10px] font-medium uppercase tracking-wider text-center ${muted}`}>
          Rotation · {Math.round(position.rotation)}°
        </p>
        {[45, 15, 5, 1].map((deg) => (
          <div key={deg} className="flex gap-1.5">
            <button type="button" onClick={() => onRotate(-deg)} className={action}>
              <RotateCcw className="w-3 h-3" /> {deg}°
            </button>
            <button type="button" onClick={() => onRotate(deg)} className={action}>
              <RotateCw className="w-3 h-3" /> {deg}°
            </button>
          </div>
        ))}
      </div>
    );
  }

  if (activeTool === 'scale') {
    return (
      <div className={panel}>
        <p className={`text-[10px] font-medium uppercase tracking-wider text-center ${muted}`}>
          Scale · {((position.scale || 1) * 100).toFixed(0)}%
        </p>
        {[0.25, 0.1, 0.05].map((step) => (
          <div key={step} className="flex gap-1.5">
            <button type="button" onClick={() => onScale(-step)} className={action}>
              <ChevronDown className="w-3 h-3" /> -{step}x
            </button>
            <button type="button" onClick={() => onScale(step)} className={action}>
              <ChevronUp className="w-3 h-3" /> +{step}x
            </button>
          </div>
        ))}
      </div>
    );
  }

  if (activeTool === 'elevation') {
    return (
      <div className={panel}>
        <p className={`text-[10px] font-medium uppercase tracking-wider text-center ${muted}`}>
          Elevation · {position.elevationOffset.toFixed(1)}m
        </p>
        {[10, 5, 1, 0.5].map((m) => (
          <div key={m} className="flex gap-1.5">
            <button type="button" onClick={() => onElevation(-m)} className={action}>
              <ChevronDown className="w-3 h-3" /> -{m}m
            </button>
            <button type="button" onClick={() => onElevation(m)} className={action}>
              <ChevronUp className="w-3 h-3" /> +{m}m
            </button>
          </div>
        ))}
      </div>
    );
  }

  return null;
}

/**
 * Compact alignment controls for the upload left panel (or ListingMapModal sidebar).
 */
export function ListingUploadAlignControls({
  position,
  activeTool,
  onActiveToolChange,
  moveStep,
  onMoveStepChange,
  onMove,
  onRotate,
  onScale,
  onElevation,
  onReset,
  hasModel,
  className = '',
}) {
  if (!hasModel) {
    return (
      <p className={`text-xs text-muted-foreground ${className}`}>
        Upload a .glb, .gltf, .obj, or .fbx file to align the model on the map.
      </p>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      <ListingUploadAlignToolButtons
        activeTool={activeTool}
        onActiveToolChange={onActiveToolChange}
        onReset={onReset}
        variant="panel"
      />
      <ListingUploadAlignToolPanel
        activeTool={activeTool}
        position={position}
        moveStep={moveStep}
        onMoveStepChange={onMoveStepChange}
        onMove={onMove}
        onRotate={onRotate}
        onScale={onScale}
        onElevation={onElevation}
        variant="panel"
      />
    </div>
  );
}

/** Apply transform helpers when controls live outside the map (parent owns handlers via mapCallbacks). */
export function useListingUploadMapControls({ position, onPositionChange, moveStep = 1, initialPosition = null }) {
  const positionRef = useRef(position);
  const initialRef = useRef(initialPosition || position);
  positionRef.current = position;
  if (initialPosition) initialRef.current = initialPosition;

  const patch = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(positionRef.current) : updater;
    positionRef.current = next;
    onPositionChange(next);
  }, [onPositionChange]);

  const onMove = useCallback((dir) => {
    patch((prev) => {
      const lat = Number(prev.lat) || 0;
      const lng = Number(prev.lng) || 0;
      const dlat = metersToLatDeg(moveStep);
      const dlng = metersToLngDeg(moveStep, lat);
      const deltas = { N: [dlat, 0], S: [-dlat, 0], E: [0, dlng], W: [0, -dlng] };
      const [dLat, dLng] = deltas[dir] || [0, 0];
      return { ...prev, lat: lat + dLat, lng: lng + dLng };
    });
  }, [patch, moveStep]);

  const onRotate = useCallback((delta) => {
    patch((prev) => ({
      ...prev,
      rotation: ((((Number(prev.rotation) || 0) + delta) % 360) + 360) % 360,
    }));
  }, [patch]);

  const onElevation = useCallback((delta) => {
    patch((prev) => ({
      ...prev,
      elevationOffset: parseFloat(((Number(prev.elevationOffset) || 0) + delta).toFixed(1)),
    }));
  }, [patch]);

  const onScale = useCallback((delta) => {
    patch((prev) => ({
      ...prev,
      scale: parseFloat(Math.max(0.1, Math.min(10, (Number(prev.scale) || 1) + delta)).toFixed(2)),
    }));
  }, [patch]);

  const onReset = useCallback(() => {
    const next = { ...initialRef.current };
    positionRef.current = next;
    onPositionChange(next);
  }, [onPositionChange]);

  return { onMove, onRotate, onElevation, onScale, onReset };
}