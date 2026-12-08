import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, RotateCw, MapPinned } from 'lucide-react';
import { loadPhotorealisticTiles } from '@/lib/cesiumPlacement';
import { applyHapstrCesiumSceneStyle } from '@/lib/cesiumMapStyle';
import { attachAdaptiveTileQuality, prefersReducedMotion, trackTileProgress } from '@/lib/cesiumComfort';
import BuyerMapFallback from '@/components/buyer/BuyerMapFallback';
import { MAP_3D_CONFIGURED } from '@/lib/map3dConfig';

window.CESIUM_BASE_URL = 'https://cesium.com/downloads/cesiumjs/releases/1.140/Build/Cesium/';

const CESIUM_TOKEN = import.meta.env.VITE_CESIUM_TOKEN || '';
// No Google key and no Cesium token: the 3D viewer cannot work, so never start it (no 401s, no 25 s wait).

// The 3D scene is slow on cold caches and impossible without a map token / network. Never leave the
// buyer on an endless spinner: after SLOW_MS say so, after GIVE_UP_MS show the pin-board fallback.
const SLOW_MS = 12000;
const GIVE_UP_MS = 25000;

export default function BuyerPropertiesCesiumMap({
  properties = [],
  selectedId = null,
  hoveredId = null,
  onSelect,
  onHover,
}) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const entityMapRef = useRef(new Map());
  const onSelectRef = useRef(onSelect);
  // 'loading' | 'slow' | 'ready' | 'error'  (+ reason for the error copy: 'tiles' | 'start' | 'timeout')
  const [status, setStatus] = useState(MAP_3D_CONFIGURED ? 'loading' : 'error');
  const [reason, setReason] = useState(MAP_3D_CONFIGURED ? null : 'not_configured');
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState(null);
  const ready = status === 'ready';
  const retry = useCallback(() => { setStatus('loading'); setReason(null); setProgress(null); setAttempt((n) => n + 1); }, []);

  useEffect(() => {
    if (!MAP_3D_CONFIGURED) return undefined;
    const slow = setTimeout(() => setStatus((s) => (s === 'loading' ? 'slow' : s)), SLOW_MS);
    const giveUp = setTimeout(() => {
      setStatus((s) => (s === 'ready' || s === 'error' ? s : 'error'));
      setReason((r) => r || 'timeout');
    }, GIVE_UP_MS);
    return () => { clearTimeout(slow); clearTimeout(giveUp); };
  }, [attempt]);

  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!MAP_3D_CONFIGURED || !containerRef.current) return undefined;

    let viewer;
    let handler;
    let cancelled = false;
    let detachQuality = () => {};
    let detachProgress = () => {};

    const init = async () => {
      const Cesium = await import('cesium');
      await import('cesium/Build/Cesium/Widgets/widgets.css');
      if (cancelled || !containerRef.current) return;

      Cesium.Ion.defaultAccessToken = CESIUM_TOKEN;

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
        infoBox: false,
        selectionIndicator: false,
        shadows: false,
        scene3DOnly: true,
        skyBox: false,
        skyAtmosphere: false,
      });

      if (cancelled || viewer.isDestroyed()) return;

      // Calm studio scene: no sky/sun/atmosphere, #EEF1F5 backdrop, fog, fixed light.
      applyHapstrCesiumSceneStyle(viewer, Cesium);
      viewer.scene.globe.depthTestAgainstTerrain = false;

      const ctrl = viewer.scene.screenSpaceCameraController;
      ctrl.minimumZoomDistance = 60;
      ctrl.maximumZoomDistance = 20000000;

      const tiles = await loadPhotorealisticTiles(Cesium, viewer, {
        maximumScreenSpaceError: 64,
        hideGlobe: false,
        memoryOptions: { maximumMemoryUsage: 512 },
      });

      if (cancelled || viewer.isDestroyed()) return;

      if (tiles) {
        detachQuality = attachAdaptiveTileQuality(viewer, tiles);
        detachProgress = trackTileProgress(tiles, setProgress);
      } else {
        // No Google / Ion tiles (usually: no map token). A bare globe is not a map, so say so.
        setReason('tiles');
        setStatus('error');
      }
      viewerRef.current = viewer;
      window._CesiumRef = Cesium;
      if (tiles) setStatus('ready');

      handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      handler.setInputAction((movement) => {
        const picked = viewer.scene.pick(movement.position);
        const showcaseId = picked?.id?.showcaseId;
        if (!showcaseId) return;
        onSelectRef.current?.(showcaseId);
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    };

    init().catch((err) => {
      console.warn('[BuyerPropertiesCesiumMap] init failed', err);
      if (!cancelled) { setReason('start'); setStatus('error'); }
    });

    return () => {
      cancelled = true;
      detachQuality();
      detachProgress();
      handler?.destroy();
      entityMapRef.current.clear();
      if (viewer && !viewer.isDestroyed()) {
        viewer.destroy();
      }
      viewerRef.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const Cesium = window._CesiumRef;
    if (!viewer || !Cesium || viewer.isDestroyed?.()) return;

    entityMapRef.current.forEach((entity) => viewer.entities.remove(entity));
    entityMapRef.current.clear();

    const positioned = properties.filter((p) => p.lat != null && p.lng != null);
    if (!positioned.length) return;

    positioned.forEach((property) => {
      const isSelected = property.id === selectedId;
      const entity = viewer.entities.add({
        id: `buyer-property-${property.id}`,
        showcaseId: property.id,
        position: Cesium.Cartesian3.fromDegrees(property.lng, property.lat, 0),
        point: {
          pixelSize: isSelected ? 16 : 12,
          color: isSelected
            ? Cesium.Color.fromCssColorString('#1A1A2E')
            : Cesium.Color.fromCssColorString('#1A1A2E').withAlpha(0.85),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
        label: {
          text: property.title || 'Property',
          font: '700 12px Manrope, sans-serif',
          fillColor: Cesium.Color.fromCssColorString('#1A1A2E'),
          style: Cesium.LabelStyle.FILL,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -18),
          showBackground: true,
          backgroundColor: Cesium.Color.WHITE.withAlpha(0.94),
          backgroundPadding: new Cesium.Cartesian2(8, 5),
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 25000),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
      });
      entityMapRef.current.set(property.id, entity);
    });

    const target = selectedId
      ? positioned.find((p) => p.id === selectedId)
      : null;

    if (target) {
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(target.lng, target.lat, 1200),
        orientation: {
          heading: Cesium.Math.toRadians(25),
          pitch: Cesium.Math.toRadians(-35),
          roll: 0,
        },
        duration: prefersReducedMotion() ? 0 : 2.4,
        easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
      });
      return;
    }

    const points = positioned.map((p) => Cesium.Cartesian3.fromDegrees(p.lng, p.lat));
    const sphere = Cesium.BoundingSphere.fromPoints(points);
    viewer.camera.flyToBoundingSphere(sphere, {
      duration: prefersReducedMotion() ? 0 : 2.4,
      easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
      offset: new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(0),
        Cesium.Math.toRadians(-45),
        Math.max(sphere.radius * 3.5, 2500),
      ),
    });
  }, [properties, selectedId, ready]);

  // Hover sync with the list: enlarge the hovered pin (no camera move).
  useEffect(() => {
    entityMapRef.current.forEach((entity, id) => {
      if (entity?.point) entity.point.pixelSize = id === selectedId ? 16 : (id === hoveredId ? 15 : 12);
    });
    viewerRef.current?.scene?.requestRender?.();
  }, [hoveredId, selectedId, ready]);

  // Keep the fallback mounted for a short cross-fade once the real 3D scene is ready.
  const [fallbackMounted, setFallbackMounted] = useState(true);
  useEffect(() => {
    if (!ready) { setFallbackMounted(true); return undefined; }
    const t = setTimeout(() => setFallbackMounted(false), 600);
    return () => clearTimeout(t);
  }, [ready]);
  const showFallback = fallbackMounted;
  const failed = status === 'error';

  return (
    <div className="absolute inset-0 bg-[#F3EEE6]">
      <div ref={containerRef} className="absolute inset-0" />

      {showFallback && (
        <div className={`absolute inset-0 z-10 transition-opacity duration-500 motion-reduce:duration-150 ${ready ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
          <BuyerMapFallback
            properties={properties}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelect={onSelect}
            onHover={onHover}
          />
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center">
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto w-full max-w-[420px] rounded-2xl border border-[#E4DCD2] bg-white/95 px-4 py-3 shadow-[0_8px_24px_rgba(26,26,46,0.10)] backdrop-blur"
            >
              {failed ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap sm:items-start">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FAF7F2] text-[#1A1A2E]">
                    <MapPinned className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold leading-5 text-[#1A1A2E]">
                      {reason === 'not_configured' ? 'The 3D view isn\u2019t set up yet' : 'The 3D view isn\u2019t available right now'}
                    </p>
                    <p className="mt-0.5 hidden text-[12px] leading-4 text-[#5E5A68] sm:block">
                      {reason === 'not_configured'
                        ? 'You\u2019re seeing a simple map of your homes.'
                        : reason === 'tiles'
                        ? 'No 3D map tiles are set up here, so you\u2019re seeing a simple map of your homes.'
                        : 'It couldn\u2019t load, so you\u2019re seeing a simple map of your homes.'}{' '}
                      Your list and Buyer View still work.
                    </p>
                    <p className="text-[12px] leading-4 text-[#5E5A68] sm:hidden">Showing a simple map of your homes instead.</p>
                    {reason !== 'not_configured' && (
                    <button
                      type="button"
                      onClick={retry}
                      className="mt-2 hidden h-8 items-center gap-1.5 rounded-lg border border-[#E4DCD2] bg-white px-3 text-[12px] font-semibold text-[#1A1A2E] transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2 sm:inline-flex"
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Try again
                    </button>
                    )}
                  </div>
                  {reason !== 'not_configured' && (
                  <button
                    type="button"
                    onClick={retry}
                    aria-label="Try again"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4DCD2] bg-white text-[#1A1A2E] transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2 sm:hidden"
                  >
                    <RotateCw className="h-4 w-4" aria-hidden="true" />
                  </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#1A1A2E] motion-reduce:animate-none" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold leading-5 text-[#1A1A2E]">
                      {status === 'slow' ? 'Still loading 3D\u2026' : 'Preparing the 3D view\u2026'}
                    </p>
                    <p className="text-[12px] leading-4 text-[#5E5A68]">
                      {status === 'slow'
                        ? 'This is taking a while. You can keep using the list.'
                        : 'Your homes are shown on a simple map meanwhile.'}
                    </p>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#E4DCD2]" aria-hidden="true">
                      {Number.isFinite(progress) ? (
                        <div className="h-full rounded-full bg-[#1A1A2E] transition-[width] duration-300" style={{ width: `${Math.round(Math.max(0.06, progress) * 100)}%` }} />
                      ) : (
                        <div className="bm-bar h-full w-1/3 rounded-full bg-[#1A1A2E]" />
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
