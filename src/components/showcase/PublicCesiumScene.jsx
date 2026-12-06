import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { framePropertyCamera, installPitchClamp } from '@/lib/cesiumCamera';
import {
  placePropertyModelEntity,
  placementSignature,
  removePropertyModel,
  sampleGroundAltitude,
  loadPhotorealisticTiles,
} from '@/lib/cesiumPlacement';
import { resolveModelUriForMap } from '@/lib/cesiumModel';
import { applyHapstrCesiumSceneStyle } from '@/lib/cesiumMapStyle';
import {
  COMFORT,
  attachAdaptiveTileQuality,
  prefersReducedMotion,
  setApproachView,
  trackTileProgress,
} from '@/lib/cesiumComfort';
import MapPosterLoader from '@/components/maps/MapPosterLoader';
import { resolveCesiumIonAccessToken } from '@/lib/cesiumIonAccess';
import {
  attachPropertyPinHeightReloader,
  syncPropertyPinEntity,
} from '@/lib/cesiumPropertyPin';

const PUBLIC_PIN_ENTITY_ID = 'property-signage';

window.CESIUM_BASE_URL = 'https://cesium.com/downloads/cesiumjs/releases/1.140/Build/Cesium/';

export default function PublicCesiumScene({ showcase, viewerRef: externalViewerRef }) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [tileProgress, setTileProgress] = useState(null);
  const token = resolveCesiumIonAccessToken();

  useEffect(() => {
    if (!containerRef.current || !showcase?.lat || !showcase?.lng) return;

    setMapReady(false);
    setMapError(null);

    // Start fetching model bytes immediately — parallel with Cesium import and map setup
    const modelAssetPromise = showcase.model_url
      ? resolveModelUriForMap(showcase)
      : null;

    let viewer;
    let cancelled = false;
    let disposePitchClamp;

    let detachPinHeightReloader = () => {};
    let detachTileQuality = () => {};
    let detachTileProgress = () => {};

    const init = async () => {
      const Cesium = await import('cesium');
      await import('cesium/Build/Cesium/Widgets/widgets.css');

      Cesium.Ion.defaultAccessToken = token;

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

      applyHapstrCesiumSceneStyle(viewer, Cesium);
      viewer.scene.globe.depthTestAgainstTerrain = false;

      const lat = showcase.lat;
      const lng = showcase.lng;
      const hasLocation = lat && lng;

      // Street-level zoom range; collision off so pitch clamp can stop without bouncing.
      const ctrl = viewer.scene.screenSpaceCameraController;
      ctrl.minimumZoomDistance = COMFORT.minimumZoomDistance;
      ctrl.maximumZoomDistance = 20000000;
      ctrl.enableCollisionDetection = false;
      disposePitchClamp = installPitchClamp(Cesium, viewer);

      const groundAlt = await sampleGroundAltitude(Cesium, viewer, lng, lat);
      if (cancelled || viewer.isDestroyed()) return;
      // Start near the address (hidden behind the poster) — never a whole-planet dive.
      setApproachView(Cesium, viewer, lng, lat, groundAlt);

      // Load photorealistic tiles before placing the pin/model so height sampling matches
      // the 3D Map / alignment modal (which also waits for tiles before placement).
      const googleTiles = await loadPhotorealisticTiles(Cesium, viewer, {
        maximumScreenSpaceError: 64,
        // Keep the globe visible so it backs translucent 3D tiles during building fade
        // (hiding it exposes tile-seam grid lines through the faded buildings).
        hideGlobe: false,
        memoryOptions: {
          maximumMemoryUsage: 512,
          loadSiblings: false,
          skipLevelOfDetail: true,
          skipScreenSpaceErrorFactor: 16,
          dynamicScreenSpaceError: true,
          foveatedScreenSpaceError: true,
          foveatedTimeDelay: 0.2,
        },
      });
      if (cancelled || viewer.isDestroyed()) return;
      if (googleTiles) detachTileProgress = trackTileProgress(googleTiles, setTileProgress);

      if (modelAssetPromise) {
        await placePropertyModel(Cesium, viewer, showcase, modelAssetPromise, hasLocation);
      } else if (hasLocation) {
        await syncListingPin(Cesium, viewer, showcase);
      }

      if (cancelled || viewer.isDestroyed()) return;

      if (googleTiles && hasLocation) {
        detachPinHeightReloader = attachPropertyPinHeightReloader(viewer, googleTiles, () => {
          syncListingPin(Cesium, viewer, showcase);
        });
      }

      if (cancelled || viewer.isDestroyed()) return;

      const groundAfterTiles = await sampleGroundAltitude(Cesium, viewer, lng, lat);
      if (cancelled || viewer.isDestroyed()) return;
      // One short 2.4s CUBIC_IN_OUT fly-in; reduced motion jumps straight to the framing.
      framePropertyCamera(Cesium, viewer, lng, lat, {
        pitchDeg: COMFORT.frame.pitchDeg,
        rangeMeters: COMFORT.frame.rangeMeters,
        centerLatOffsetDeg: COMFORT.frame.centerLatOffsetDeg,
        height: groundAfterTiles,
        duration: COMFORT.flyDuration,
        easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
        instant: prefersReducedMotion(),
      });

      if (googleTiles && !viewer.isDestroyed()) {
        detachTileQuality = attachAdaptiveTileQuality(viewer, googleTiles);
      }

      // Touch/scroll passthrough
      const canvas = viewer.canvas;
      canvas.style.touchAction = 'none';
      const pd = (e) => e.preventDefault();
      canvas.addEventListener('touchstart', pd, { passive: false });
      canvas.addEventListener('touchmove', pd, { passive: false });
      canvas.addEventListener('wheel', pd, { passive: false });

      // End an in-progress camera drag when the mouse leaves the map (e.g. moves over
      // the property details panel), so it doesn't silently resume when the cursor
      // comes back. Cesium handles pointercancel on the canvas as a drag release, so we
      // synthesize one to abort the gesture; when no button is held it's a harmless no-op.
      const endDragOnLeave = (e) => {
        if (e.pointerType === 'touch') return;
        try { canvas.releasePointerCapture?.(e.pointerId); } catch { /* not captured */ }
        canvas.dispatchEvent(new PointerEvent('pointercancel', {
          bubbles: true,
          cancelable: true,
          pointerId: e.pointerId,
          pointerType: e.pointerType || 'mouse',
          button: 0,
          buttons: 0,
          clientX: e.clientX,
          clientY: e.clientY,
        }));
      };
      canvas.addEventListener('pointerleave', endDragOnLeave);

      viewerRef.current = viewer;
      if (externalViewerRef) externalViewerRef.current = viewer;
      if (!cancelled) setMapReady(true);
    };

    init().catch((err) => {
      console.error(err);
      if (!cancelled) setMapError('Could not load the 3D map.');
    });

    return () => {
      cancelled = true;
      detachPinHeightReloader?.();
      detachTileQuality?.();
      detachTileProgress?.();
      disposePitchClamp?.();
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
      if (externalViewerRef) externalViewerRef.current = null;
    };
  }, [placementSignature(showcase)]);

  if (!showcase?.lat || !showcase?.lng) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#EEF1F5] px-6 text-center">
        <MapPin className="h-8 w-8 text-[#CBD5E1]" strokeWidth={1.5} />
        <p className="text-[15px] font-semibold text-[#0F172A]">No map location yet</p>
        <p className="text-[13px] text-[#475569]">This listing is missing coordinates for the 3D map.</p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-[#EEF1F5]" style={{ touchAction: 'none' }}>
      <div ref={containerRef} className="h-full w-full" style={{ touchAction: 'none' }} />

      {!mapError ? <MapPosterLoader ready={mapReady} progress={tileProgress} /> : null}

      {mapError ? (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#EEF1F5] px-6 text-center">
          <p className="text-[15px] font-semibold text-[#0F172A]">{mapError}</p>
          <p className="text-[13px] text-[#475569]">Refresh the page to try again.</p>
        </div>
      ) : null}

      {mapReady ? (
        <div className="ds-enter pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-black/[0.06] bg-white/[0.92] px-3 py-1.5 text-[12px] font-medium text-[#475569] shadow-[0_4px_16px_rgba(15,23,42,0.12)] backdrop-blur-[8px]">
          Drag to pan · Control+drag to tilt · Scroll to zoom
        </div>
      ) : null}
    </div>
  );
}

async function syncListingPin(Cesium, viewer, showcase) {
  if (!showcase?.lat || !showcase?.lng || viewer.isDestroyed()) return;
  await syncPropertyPinEntity(Cesium, viewer, {
    entityId: PUBLIC_PIN_ENTITY_ID,
    lng: showcase.lng,
    lat: showcase.lat,
    properties: showcase,
  });
}

async function placePropertyModel(Cesium, viewer, showcase, modelAssetPromise, hasLocation) {
  try {
    const resolved = await modelAssetPromise;
    if (!resolved || viewer.isDestroyed()) {
      if (!resolved && hasLocation && !viewer.isDestroyed()) {
        await syncListingPin(Cesium, viewer, showcase);
      }
      return;
    }

    const { modelUri, resolvedType, revoke } = resolved;
    removePropertyModel(viewer, Cesium, 'property-model');
    viewer.entities.removeById('property-model-outline');

    await placePropertyModelEntity(Cesium, viewer, showcase, modelUri, {
      entityId: 'property-model',
      resolvedType,
    });

    if (viewer.isDestroyed()) {
      revoke?.();
      return;
    }

    if (hasLocation) {
      await syncListingPin(Cesium, viewer, showcase);
    }

    revoke?.();
  } catch (e) {
    console.warn('Failed to load property model:', e);
    if (hasLocation && !viewer.isDestroyed()) {
      await syncListingPin(Cesium, viewer, showcase);
    }
  }
}