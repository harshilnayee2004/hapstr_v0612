import { useEffect, useRef, useState } from 'react';
import { loadPhotorealisticTiles } from '@/lib/cesiumPlacement';
import { applyHapstrCesiumSceneStyle } from '@/lib/cesiumMapStyle';
import { attachAdaptiveTileQuality, prefersReducedMotion, trackTileProgress } from '@/lib/cesiumComfort';
import MapPosterLoader from '@/components/maps/MapPosterLoader';

window.CESIUM_BASE_URL = 'https://cesium.com/downloads/cesiumjs/releases/1.140/Build/Cesium/';

const CESIUM_TOKEN = import.meta.env.VITE_CESIUM_TOKEN || '';

export default function BuyerPropertiesCesiumMap({
  properties = [],
  selectedId = null,
  onSelect,
}) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const entityMapRef = useRef(new Map());
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(null);

  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!containerRef.current) return;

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
      }
      viewerRef.current = viewer;
      window._CesiumRef = Cesium;
      setReady(true);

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
      if (!cancelled) setReady(true);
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
  }, []);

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
          font: '12px sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -18),
          showBackground: true,
          backgroundColor: Cesium.Color.fromCssColorString('#1a1a2e').withAlpha(0.75),
          backgroundPadding: new Cesium.Cartesian2(8, 4),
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

  return (
    <div className="absolute inset-0 bg-[#EEF1F5]">
      <div ref={containerRef} className="absolute inset-0" />
      <MapPosterLoader ready={ready} progress={progress} />
    </div>
  );
}