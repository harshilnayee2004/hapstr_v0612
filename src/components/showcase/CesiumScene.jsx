import { useEffect, useRef } from 'react';
import { Globe } from 'lucide-react';
import { resolveModelUriForMap } from '@/lib/cesiumModel';
import { placePropertyModelEntity, removePropertyModel } from '@/lib/cesiumPlacement';
import { resolveCesiumIonAccessToken } from '@/lib/cesiumIonAccess';

// Must be set before Cesium is imported
window.CESIUM_BASE_URL = 'https://cesium.com/downloads/cesiumjs/releases/1.140/Build/Cesium/';

export default function CesiumScene({ showcases = [], selectedId, onSelect, onDoubleClickModel, flyToTarget, onFlyToComplete, positionEditMode = false, editPosition, activeTool = 'move', onEditPositionChange, onViewerReady, tileOpacity = 1 }) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const tilesRef = useRef(null);
  const isDraggingRef = useRef(false);
  const dragEntityRef = useRef(null);
  const dragHandlerRef = useRef(null);
  const pinsGenerationRef = useRef(0);
  const blobRevokersRef = useRef([]);
  const clickHandlerRef = useRef(null);

  const revokeBlobUrls = () => {
    blobRevokersRef.current.forEach((revoke) => revoke?.());
    blobRevokersRef.current = [];
  };
  const token = resolveCesiumIonAccessToken();

  useEffect(() => {
    if (!token || !containerRef.current) return;

    let viewer;

    const initCesium = async () => {
      const Cesium = await import('cesium');
      await import('cesium/Build/Cesium/Widgets/widgets.css');

      Cesium.Ion.defaultAccessToken = token;

      viewer = new Cesium.Viewer(containerRef.current, {
        terrainProvider: await Cesium.createWorldTerrainAsync(),
        baseLayerPicker: false,
        navigationHelpButton: true,
        sceneModePicker: false,
        geocoder: true,
        homeButton: false,
        fullscreenButton: false,
        animation: false,
        timeline: false,
        shadows: true,
        scene3DOnly: false,
      });

      // Hide the globe grid immediately — photorealistic 3D tiles replace it
      viewer.scene.globe.show = false;

      // Enable full 3D with realistic lighting
      viewer.scene.globe.enableLighting = true;
      viewer.scene.skyAtmosphere.show = true;
      viewer.scene.fog.enabled = true;

      // CRITICAL: disable depth testing so 3D models placed inside buildings are always visible
      viewer.scene.globe.depthTestAgainstTerrain = false;

      // Load Google Photorealistic 3D Tiles (real building imagery)
      try {
        const googleTiles = await Cesium.Cesium3DTileset.fromIonAssetId(2275207, {
          maximumScreenSpaceError: 4,
          maximumMemoryUsage: 2048,
        });
        googleTiles.style = new Cesium.Cesium3DTileStyle({
          color: 'color("white", 1.0)',
        });
        viewer.scene.primitives.add(googleTiles);
        tilesRef.current = googleTiles;
      } catch (e) {
        // Fallback to OSM buildings if photorealistic tiles unavailable
        console.warn('Photorealistic tiles not available, falling back to OSM:', e);
        try {
          const osmBuildings = await Cesium.createOsmBuildingsAsync();
          viewer.scene.primitives.add(osmBuildings);
        } catch (e2) {
          console.warn('OSM buildings also unavailable:', e2);
        }
      }

      // Full camera controls: zoom, orbit, tilt
      const ctrl = viewer.scene.screenSpaceCameraController;
      ctrl.minimumZoomDistance = 10;          // street level
      ctrl.maximumZoomDistance = 20000000;    // space view
      ctrl.enableZoom = true;
      ctrl.enableRotate = true;
      ctrl.enableTilt = true;
      ctrl.enableLook = true;

      // Support trackpad pinch + scroll wheel + right-drag tilt
      ctrl.zoomEventTypes = [
        Cesium.CameraEventType.WHEEL,
        Cesium.CameraEventType.PINCH,
      ];
      ctrl.rotateEventTypes = [Cesium.CameraEventType.LEFT_DRAG];
      ctrl.tiltEventTypes = [
        Cesium.CameraEventType.MIDDLE_DRAG,
        { eventType: Cesium.CameraEventType.LEFT_DRAG, modifier: Cesium.KeyboardEventModifier.CTRL },
      ];
      ctrl.lookEventTypes = [
        { eventType: Cesium.CameraEventType.LEFT_DRAG, modifier: Cesium.KeyboardEventModifier.SHIFT },
      ];

      // Start with a nice angled city view — fly to first showcase with coords, or default US overview
      const firstWithCoords = showcases.find(s => s.lat && s.lng);
      const startLng = firstWithCoords ? firstWithCoords.lng : -97.7431;  // Austin
      const startLat = firstWithCoords ? firstWithCoords.lat : 30.2672;
      const startAlt = firstWithCoords ? 600 : 1200;  // Street-level 3D view
      const initOffsetLat = startLat - 0.003;
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(startLng, initOffsetLat, startAlt),
        orientation: {
          heading: Cesium.Math.toRadians(0),
          pitch: Cesium.Math.toRadians(-30),
          roll: 0,
        },
        duration: 3,
      });

      // Prevent browser from intercepting two-finger pinch/scroll before Cesium
      const canvas = viewer.canvas;
      canvas.style.touchAction = 'none';
      const preventDefault = (e) => e.preventDefault();
      canvas.addEventListener('touchstart', preventDefault, { passive: false });
      canvas.addEventListener('touchmove', preventDefault, { passive: false });
      canvas.addEventListener('wheel', preventDefault, { passive: false });

      viewerRef.current = viewer;
      onViewerReady?.(viewer);
      const generation = ++pinsGenerationRef.current;
      clickHandlerRef.current = await addPins(
        Cesium,
        viewer,
        showcases,
        selectedId,
        onSelect,
        onDoubleClickModel,
        generation,
        pinsGenerationRef,
        blobRevokersRef,
      );
    };

    initCesium().catch(console.error);

    return () => {
      pinsGenerationRef.current += 1;
      revokeBlobUrls();
      if (clickHandlerRef.current) {
        clickHandlerRef.current.destroy();
        clickHandlerRef.current = null;
      }
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
  }, [token]);

  // Update pins when showcases change
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    const generation = ++pinsGenerationRef.current;

    const updatePins = async () => {
      const Cesium = await import('cesium');
      if (viewer.isDestroyed() || generation !== pinsGenerationRef.current) return;

      if (clickHandlerRef.current) {
        clickHandlerRef.current.destroy();
        clickHandlerRef.current = null;
      }

      revokeBlobUrls();
      viewer.entities.removeAll();
      clickHandlerRef.current = await addPins(
        Cesium,
        viewer,
        showcases,
        selectedId,
        onSelect,
        onDoubleClickModel,
        generation,
        pinsGenerationRef,
        blobRevokersRef,
      );
    };

    updatePins().catch(console.error);

    return () => {
      pinsGenerationRef.current += 1;
    };
  }, [showcases, selectedId, onSelect, onDoubleClickModel]);

  // Tile opacity / X-ray effect during edit mode
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !tilesRef.current) return;
    const applyOpacity = async () => {
      const Cesium = await import('cesium');
      const alpha = Math.max(0, Math.min(1, tileOpacity));
      tilesRef.current.style = new Cesium.Cesium3DTileStyle({
        color: `color("white", ${alpha})`,
      });
    };
    applyOpacity();
  }, [tileOpacity, positionEditMode]);

  // Position edit mode: lock camera, add drag handler
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    const ctrl = viewer.scene.screenSpaceCameraController;

    if (!positionEditMode || !editPosition || !selectedId) {
      // Restore camera
      ctrl.enableRotate = true;
      ctrl.enableZoom = true;
      ctrl.enableTilt = true;
      ctrl.enableTranslate = true;
      if (dragHandlerRef.current) {
        dragHandlerRef.current.destroy();
        dragHandlerRef.current = null;
      }
      return;
    }

    // In move mode only — lock navigation so dragging moves the building, not the camera
    ctrl.enableRotate = activeTool === 'move' ? false : true;
    ctrl.enableTranslate = activeTool === 'move' ? false : true;

    const setupDrag = async () => {
      const Cesium = await import('cesium');
      if (dragHandlerRef.current) { dragHandlerRef.current.destroy(); }

      dragEntityRef.current = viewer.entities.getById(selectedId);

      const handler = new Cesium.ScreenSpaceEventHandler(viewer.canvas);

      handler.setInputAction(() => {
        // Only start drag in move tool mode — other tools (rotate/scale) are handled by GizmoOverlay
        if (activeTool === 'move') isDraggingRef.current = true;
      }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

      handler.setInputAction((movement) => {
        if (!isDraggingRef.current || activeTool !== 'move') return;
        const scene = viewer.scene;
        const ray = scene.camera.getPickRay(movement.endPosition);
        if (!ray) return;
        const cartesian = scene.globe.pick(ray, scene);
        if (!cartesian) return;
        const carto = Cesium.Cartographic.fromCartesian(cartesian);
        const newLat = Cesium.Math.toDegrees(carto.latitude);
        const newLng = Cesium.Math.toDegrees(carto.longitude);

        onEditPositionChange && onEditPositionChange(prev => ({ ...prev, lat: newLat, lng: newLng }));

        const entity = dragEntityRef.current;
        if (entity) {
          entity.position = new Cesium.ConstantPositionProperty(
            Cesium.Cartesian3.fromDegrees(newLng, newLat, 0)
          );
        }
      }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

      handler.setInputAction(() => {
        isDraggingRef.current = false;
      }, Cesium.ScreenSpaceEventType.LEFT_UP);

      dragHandlerRef.current = handler;
    };

    setupDrag();

    return () => {
      if (dragHandlerRef.current) {
        dragHandlerRef.current.destroy();
        dragHandlerRef.current = null;
      }
    };
  }, [positionEditMode, activeTool, selectedId]);

  // Fly to explicit flyToTarget (triggered by clicking "Map" button)
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !flyToTarget) return;
    const flyTo = async () => {
      const Cesium = await import('cesium');
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(flyToTarget.lng, flyToTarget.lat, 600),
        orientation: {
          heading: Cesium.Math.toRadians(45),
          pitch: Cesium.Math.toRadians(-35),
          roll: 0,
        },
        duration: 2,
        complete: onFlyToComplete,
      });
    };
    flyTo();
  }, [flyToTarget]);

  // Fly to selected property and center it in the map
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !selectedId) return;
    const sc = showcases.find(s => s.id === selectedId);
    if (!sc?.lat || !sc?.lng) return;

    const flyTo = async () => {
      const Cesium = await import('cesium');
      // Offset camera south so tilted view centers the property on screen
      const offsetLat = sc.lat - 0.003;
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(sc.lng, offsetLat, 400),
        orientation: {
          heading: Cesium.Math.toRadians(0),
          pitch: Cesium.Math.toRadians(-30),
          roll: 0,
        },
        duration: 2.5,
      });
    };
    flyTo();
  }, [selectedId]);

  if (!token) {
    return (
      <div className="w-full h-full bg-card flex flex-col items-center justify-center gap-4 text-center px-6">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
          <Globe className="w-8 h-8 text-primary" />
        </div>
        <div>
          <h3 className="font-display font-bold text-foreground">Cesium Ion Token Required</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-xs">
            Add your free Cesium Ion token as <code className="bg-secondary px-1 rounded text-primary">VITE_CESIUM_TOKEN</code> in Settings → Secrets.
          </p>
          <a href="https://ion.cesium.com/tokens" target="_blank" rel="noreferrer" className="text-xs text-primary mt-2 inline-block hover:underline">
            Get a free token at ion.cesium.com →
          </a>
        </div>
      </div>
    );
  }

  const handleWheel = (e) => e.stopPropagation();
  const handleTouch = (e) => {
    if (e.touches.length >= 2) e.stopPropagation();
  };

  return (
    <div
      className="relative w-full h-full"
      onWheel={handleWheel}
      onTouchStart={handleTouch}
      onTouchMove={handleTouch}
      style={{ touchAction: 'none' }}
    >
      <div ref={containerRef} className="w-full h-full" style={{ touchAction: 'none' }} />
    </div>
  );
}

function isGenerationActive(generation, generationRef) {
  return generation === generationRef.current;
}

async function addSelectedModel(Cesium, viewer, sc, generation, generationRef, blobRevokersRef) {
  if (!sc.model_url) return null;

  try {
    const resolved = await resolveModelUriForMap(sc);
    if (!resolved || !isGenerationActive(generation, generationRef) || viewer.isDestroyed()) {
      resolved?.revoke?.();
      return null;
    }

    const { modelUri, resolvedType } = resolved;
    if (resolved.revoke) blobRevokersRef.current.push(resolved.revoke);

    removePropertyModel(viewer, Cesium, `${sc.id}_model`);

    const anchor = await placePropertyModelEntity(Cesium, viewer, sc, modelUri, {
      entityId: `${sc.id}_model`,
      resolvedType,
      silhouetteSize: 3,
    });

    return anchor;
  } catch (error) {
    console.error('Failed to load listing model on map:', error);
    return null;
  }
}

async function addPins(Cesium, viewer, showcases, selectedId, onSelect, onDoubleClickModel, generation, generationRef, blobRevokersRef) {
  for (const sc of showcases) {
    if (!sc.lat || !sc.lng) continue;
    if (!isGenerationActive(generation, generationRef) || viewer.isDestroyed()) return null;

    const isSelected = sc.id === selectedId;
    let modelAnchor = null;

    if (isSelected) {
      modelAnchor = await addSelectedModel(Cesium, viewer, sc, generation, generationRef, blobRevokersRef);
    }

    const selectedPinCanvas = createPinCanvas(isSelected);
    if (viewer.entities.getById(sc.id)) viewer.entities.removeById(sc.id);

    const pinPosition = modelAnchor
      ? modelAnchor
      : Cesium.Cartesian3.fromDegrees(sc.lng, sc.lat, 0);

    viewer.entities.add({
      id: sc.id,
      position: pinPosition,
      billboard: {
        image: selectedPinCanvas,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
        heightReference: modelAnchor ? Cesium.HeightReference.NONE : Cesium.HeightReference.CLAMP_TO_GROUND,
        scale: 1.0,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
        distanceDisplayCondition: new Cesium.DistanceDisplayCondition(
          isSelected ? 250 : 150,
          Number.POSITIVE_INFINITY,
        ),
      },
      properties: sc,
    });
  }

  if (!isGenerationActive(generation, generationRef) || viewer.isDestroyed()) return null;

  const handler = new Cesium.ScreenSpaceEventHandler(viewer.canvas);
  handler.setInputAction((click) => {
    const picked = viewer.scene.pick(click.position);
    if (Cesium.defined(picked) && picked.id) {
      const entityId = picked.id.id || picked.id;
      const sc = showcases.find((s) => s.id === entityId || s.id === entityId?.replace('_model', ''));
      if (sc) onSelect?.(sc);
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  handler.setInputAction((click) => {
    const picked = viewer.scene.pick(click.position);
    if (Cesium.defined(picked) && picked.id) {
      const entityId = picked.id.id || picked.id;
      const sc = showcases.find((s) => s.id === entityId || s.id === entityId?.replace('_model', ''));
      if (sc) onDoubleClickModel?.(sc);
    }
  }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

  return handler;
}

async function createSignageCanvas(sc) {
  const W = 260;
  const IMG_H = 110;
  const INFO_H = 80;
  const STEM = 22;
  const RADIUS = 12;
  // Add padding at top for shadow, stem at the very bottom
  const PAD_TOP = 10;
  const cardH = IMG_H + INFO_H;
  const TOTAL_H = PAD_TOP + cardH + STEM;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = TOTAL_H;
  const ctx = canvas.getContext('2d');

  // Offset everything down by PAD_TOP so shadow isn't clipped
  ctx.save();
  ctx.translate(0, PAD_TOP);

  // Draw card shadow
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;

  // Card + stem as one path
  ctx.beginPath();
  ctx.moveTo(RADIUS, 0);
  ctx.lineTo(W - RADIUS, 0);
  ctx.arcTo(W, 0, W, RADIUS, RADIUS);
  ctx.lineTo(W, cardH - RADIUS);
  ctx.arcTo(W, cardH, W - RADIUS, cardH, RADIUS);
  ctx.lineTo(W / 2 + 10, cardH);
  ctx.lineTo(W / 2, cardH + STEM);  // stem tip = bottom of canvas
  ctx.lineTo(W / 2 - 10, cardH);
  ctx.lineTo(RADIUS, cardH);
  ctx.arcTo(0, cardH, 0, cardH - RADIUS, RADIUS);
  ctx.lineTo(0, RADIUS);
  ctx.arcTo(0, 0, RADIUS, 0, RADIUS);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.shadowColor = 'transparent';

  // Clip image area to rounded top
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(RADIUS, 0);
  ctx.lineTo(W - RADIUS, 0);
  ctx.arcTo(W, 0, W, RADIUS, RADIUS);
  ctx.lineTo(W, IMG_H);
  ctx.lineTo(0, IMG_H);
  ctx.lineTo(0, RADIUS);
  ctx.arcTo(0, 0, RADIUS, 0, RADIUS);
  ctx.closePath();
  ctx.clip();

  // Draw thumbnail if available, else gradient placeholder
  if (sc.thumbnail_url) {
    try {
      const img = await loadImage(sc.thumbnail_url);
      ctx.drawImage(img, 0, 0, W, IMG_H);
    } catch {
      drawImagePlaceholder(ctx, W, IMG_H);
    }
  } else {
    drawImagePlaceholder(ctx, W, IMG_H);
  }
  ctx.restore();

  // Info section
  const infoY = IMG_H + 10;

  // Price
  ctx.fillStyle = '#1d4ed8';
  ctx.font = 'bold 15px Inter, sans-serif';
  ctx.fillText(sc.price || '', 12, infoY + 14);

  // Title (truncated)
  ctx.fillStyle = '#111827';
  ctx.font = '600 12px Inter, sans-serif';
  const title = sc.title || 'Property';
  const maxTitleW = W - 24;
  ctx.fillText(truncateText(ctx, title, maxTitleW), 12, infoY + 32);

  // Details row
  ctx.fillStyle = '#6b7280';
  ctx.font = '11px Inter, sans-serif';
  const details = [
    sc.beds ? `${sc.beds} bd` : null,
    sc.baths ? `${sc.baths} ba` : null,
    sc.sqft ? `${sc.sqft.toLocaleString()} sqft` : null,
  ].filter(Boolean).join('  ·  ');
  ctx.fillText(details, 12, infoY + 50);

  // Divider line under image
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, IMG_H);
  ctx.lineTo(W, IMG_H);
  ctx.stroke();

  // End the PAD_TOP translate
  ctx.restore();

  return canvas;
}

function drawImagePlaceholder(ctx, w, h) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1e3a5f');
  grad.addColorStop(1, '#2563eb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  drawHouseMark(ctx, w / 2, h / 2, Math.min(w, h) * 0.22);
}

function drawHouseMark(ctx, cx, cy, size) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55);
  ctx.lineTo(s * 0.62, s * 0.05);
  ctx.lineTo(-s * 0.62, s * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-s * 0.38, s * 0.02, s * 0.76, s * 0.48);
  ctx.restore();
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (ctx.measureText(t + '…').width > maxWidth && t.length > 0) t = t.slice(0, -1);
  return t + '…';
}

function createPinCanvas(isSelected) {
  const size = isSelected ? 1.6 : 1;
  const W = Math.round(32 * size);
  const H = Math.round(40 * size);
  const cx = W / 2;
  const r = 14 * size;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const fill = isSelected ? '#1A1A2E' : '#2A2A3C';
  const stroke = isSelected ? '#ffffff' : 'rgba(255,255,255,0.7)';

  // Teardrop pin shape
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 6 * size;
  ctx.shadowOffsetY = 2 * size;
  ctx.beginPath();
  ctx.arc(cx, r, r, Math.PI, 0);
  ctx.lineTo(cx + r * 0.55, r + r * 0.65);
  ctx.lineTo(cx, H);
  ctx.lineTo(cx - r * 0.55, r + r * 0.65);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2 * size;
  ctx.beginPath();
  ctx.arc(cx, r, r - 1, 0, Math.PI * 2);
  ctx.stroke();

  // Inner white dot
  ctx.beginPath();
  ctx.arc(cx, r, 5 * size, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  return canvas;
}