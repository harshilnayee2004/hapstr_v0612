import { useEffect, useState } from 'react';
import { Compass, Navigation, Plus, Minus, Layers, Eye, Map, MapPin, Sun } from 'lucide-react';
import { useSunlightAnalysis } from '@/hooks/useSunlightAnalysis';
import { applyCameraDragMode, framePropertyCamera } from '@/lib/cesiumCamera';
import { cn } from '@/lib/utils';
import { EnvironmentControlsPanel, useEnvironmentClock } from './EnvironmentControls';

export default function BingControls({
  viewerRef,
  showcase,
  pinMode = false,
  onPinModeToggle,
  onZoom,
  variant = 'dark',
}) {
  const isLight = variant === 'light';
  const [styleOpen, setStyleOpen] = useState(false);
  const [envOpen, setEnvOpen] = useState(false);
  const [mapStyle, setMapStyle] = useState('satellite');
  const [showDetails, setShowDetails] = useState(true);
  const [sunlightMode, setSunlightMode] = useState(false);
  const [tiltMode, setTiltMode] = useState(false);
  const [hour, setHour] = useState(14);
  const [season, setSeason] = useState('summer');

  // Viewer rebuilds with showcase.id; keep toggle UI in sync (defaults to pan).
  useEffect(() => {
    setTiltMode(false);
  }, [showcase?.id]);

  useEnvironmentClock(viewerRef, hour, season);
  useSunlightAnalysis(viewerRef, showcase, sunlightMode);

  const getViewer = () => viewerRef?.current || viewerRef;

  const handleZoom = async (zoomIn) => {
    const viewer = getViewer();
    if (!viewer || viewer.isDestroyed?.()) return;
    const Cesium = await import('cesium');
    const camera = viewer.camera;
    const carto = Cesium.Cartographic.fromCartesian(camera.position);
    const amount = (carto.height || 500) * 0.3;
    if (zoomIn) camera.moveForward(amount);
    else camera.moveBackward(amount);
    onZoom?.(zoomIn);
  };

  const handleCenter = async () => {
    const viewer = getViewer();
    if (!viewer || viewer.isDestroyed?.() || !showcase?.lat) return;
    const Cesium = await import('cesium');
    framePropertyCamera(Cesium, viewer, showcase.lng, showcase.lat, {
      duration: 1.5,
      tiltMode,
    });
  };

  const handleToggleTiltMode = async () => {
    const next = !tiltMode;
    setTiltMode(next);
    const viewer = getViewer();
    if (!viewer || viewer.isDestroyed?.()) return;
    const Cesium = await import('cesium');
    applyCameraDragMode(Cesium, viewer, {
      tiltMode: next,
      lng: showcase?.lng,
      lat: showcase?.lat,
    });
  };

  const handleStyleChange = async (style) => {
    setMapStyle(style);
    setStyleOpen(false);
    const viewer = getViewer();
    if (!viewer || viewer.isDestroyed?.()) return;
    const Cesium = await import('cesium');

    if (style === '3d') {
      viewer.scene.skyAtmosphere.show = true;
    } else if (style === 'satellite') {
      // Tiles cover the view; leave the globe visible as a backdrop for fading.
    } else if (style === 'road') {
      viewer.scene.globe.show = true;
      viewer.imageryLayers.removeAll();
      viewer.imageryLayers.addImageryProvider(
        new Cesium.UrlTemplateImageryProvider({
          url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          credit: '© OpenStreetMap contributors',
        })
      );
    }

    const primitives = viewer.scene.primitives;
    for (let i = 0; i < primitives.length; i++) {
      const p = primitives.get(i);
      if (p instanceof Cesium.Cesium3DTileset) {
        p.show = style !== 'road';
      }
    }
  };

  const handleToggleDetails = async (checked) => {
    setShowDetails(checked);
    const viewer = getViewer();
    if (!viewer || viewer.isDestroyed?.()) return;
    const Cesium = await import('cesium');
    const primitives = viewer.scene.primitives;
    for (let i = 0; i < primitives.length; i++) {
      const p = primitives.get(i);
      if (p instanceof Cesium.Cesium3DTileset) {
        p.show = checked;
      }
    }
  };

  const btnSize = isLight ? 'w-9 h-9 rounded-xl' : 'w-10 h-10 rounded-full';
  const iconSize = isLight ? 'w-4 h-4' : 'w-5 h-5';
  const divider = isLight ? null : <div className="w-7 h-px bg-white/15 my-0.5" />;

  const idleBtn = isLight
    ? 'text-muted-foreground hover:bg-secondary'
    : 'hover:bg-white/10';

  const activeTiltBtn = isLight
    ? 'bg-primary/10 text-primary'
    : 'bg-blue-400/20 ring-2 ring-blue-400';

  const idleTiltBtn = isLight
    ? idleBtn
    : 'hover:bg-white/10';

  const activeEnvBtn = isLight
    ? 'bg-primary/10 text-primary'
    : 'bg-yellow-400/20 ring-2 ring-yellow-400';

  const idleEnvBtn = isLight
    ? idleBtn
    : 'hover:bg-white/10';

  const activePinBtn = isLight
    ? 'bg-primary/10 text-primary'
    : 'bg-primary/30 ring-2 ring-primary';

  const idlePinBtn = isLight
    ? idleBtn
    : 'hover:bg-white/10';

  const activeStyleBtn = isLight
    ? 'bg-primary/10 text-primary'
    : '';

  const popoverAnchor = isLight ? 'absolute right-full mr-2 top-0' : 'absolute right-14 top-0';

  const stylePanel = (
  <>
    <div className="fixed inset-0 z-20 cursor-default" onClick={() => setStyleOpen(false)} aria-hidden />
    <div
      className={cn(
        popoverAnchor,
        'z-30 p-4 w-64 shadow-2xl space-y-3',
        isLight
          ? 'bg-card/95 backdrop-blur border border-border/60 rounded-2xl text-foreground'
          : 'bg-black/85 backdrop-blur-xl border border-white/15 rounded-2xl text-white',
      )}
    >
      <p className={cn(
        'text-[10px] font-bold uppercase tracking-widest',
        isLight ? 'text-muted-foreground' : 'text-white/50',
      )}
      >
        Select Style
      </p>
      <div className="grid grid-cols-3 gap-2">
        {[
          { key: 'road', icon: Map, label: 'Road' },
          { key: 'satellite', icon: Eye, label: 'Satellite' },
          { key: '3d', icon: Layers, label: '3D' },
        ].map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            type="button"
            onClick={() => handleStyleChange(key)}
            className={cn(
              'flex flex-col items-center gap-1.5 py-2.5 rounded-xl border transition-all',
              mapStyle === key
                ? isLight
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-blue-500/25 border-blue-400/60 text-white'
                : isLight
                  ? 'bg-secondary/50 border-border/60 text-muted-foreground hover:bg-secondary'
                  : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10',
            )}
          >
            <Icon className={cn(iconSize, mapStyle === key && isLight && 'text-primary')} />
            <span className="text-[10px] font-semibold">{label}</span>
          </button>
        ))}
      </div>
      <div className={cn(
        'border-t pt-2.5 flex items-center gap-2',
        isLight ? 'border-border/60' : 'border-white/10',
      )}
      >
        <input
          type="checkbox"
          id="details-toggle"
          checked={showDetails}
          onChange={(e) => handleToggleDetails(e.target.checked)}
          className="w-4 h-4 rounded accent-primary cursor-pointer"
        />
        <label
          htmlFor="details-toggle"
          className={cn(
            'text-xs cursor-pointer select-none',
            isLight ? 'text-muted-foreground' : 'text-white/70',
          )}
        >
          3D City Details
        </label>
      </div>
    </div>
  </>
  );

  const styleButton = (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setStyleOpen((open) => !open);
          setEnvOpen(false);
        }}
        className={cn(
          btnSize,
          'flex items-center justify-center transition-colors',
          styleOpen || mapStyle !== 'satellite' ? activeStyleBtn : idleBtn,
          !isLight && 'bg-black/75 hover:bg-black/90 backdrop-blur border border-white/20 shadow-xl',
        )}
        title="Select Map Style"
      >
        <Layers className={cn(iconSize, !isLight && 'text-blue-300')} />
      </button>
      {styleOpen && stylePanel}
    </div>
  );

  const envButton = (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setEnvOpen((open) => !open);
          setStyleOpen(false);
        }}
        className={cn(
          btnSize,
          'flex items-center justify-center transition-colors',
          envOpen ? activeEnvBtn : idleEnvBtn,
        )}
        title={envOpen ? 'Hide time & season' : 'Time & season'}
        aria-expanded={envOpen}
      >
        <Sun className={cn(
          iconSize,
          envOpen
            ? isLight ? 'text-primary' : 'text-yellow-400'
            : isLight ? '' : 'text-yellow-300/80',
        )}
        />
      </button>
      {envOpen && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-20 cursor-default"
            aria-label="Close time and season controls"
            onClick={() => setEnvOpen(false)}
          />
          <div className={cn(popoverAnchor, 'z-30')}>
            <EnvironmentControlsPanel
              variant={variant}
              hour={hour}
              onHourChange={setHour}
              season={season}
              onSeasonChange={setSeason}
              sunlightMode={sunlightMode}
              onSunlightModeChange={setSunlightMode}
            />
          </div>
        </>
      )}
    </div>
  );

  const controls = (
    <>
      {isLight && styleButton}

      <button
        type="button"
        onClick={handleCenter}
        className={cn(btnSize, 'flex items-center justify-center transition-colors', idleBtn)}
        title="Center on Property"
      >
        <Navigation className={cn(iconSize, !isLight && 'text-blue-400')} />
      </button>

      {divider}

      <button
        type="button"
        onClick={handleToggleTiltMode}
        className={cn(btnSize, 'flex items-center justify-center transition-colors', tiltMode ? activeTiltBtn : idleTiltBtn)}
        title={tiltMode ? 'Drag mode: Angle & Tilt' : 'Drag mode: Pan'}
      >
        <Compass className={cn(iconSize, tiltMode && !isLight && 'text-blue-300', !tiltMode && !isLight && 'text-white/80')} />
      </button>

      {divider}

      {envButton}

      {divider}

      {onPinModeToggle && (
        <>
          <button
            type="button"
            onClick={onPinModeToggle}
            className={cn(btnSize, 'flex items-center justify-center transition-colors', pinMode ? activePinBtn : idlePinBtn)}
            title={pinMode ? 'Click the map to place a pin' : 'Drop a Pin'}
          >
            <MapPin className={cn(iconSize, pinMode ? 'text-primary' : !isLight && 'text-pink-400')} />
          </button>
          {divider}
        </>
      )}

      <button
        type="button"
        onClick={() => handleZoom(true)}
        className={cn(btnSize, 'flex items-center justify-center transition-colors', idleBtn)}
        title="Zoom In"
      >
        <Plus className={cn(iconSize, !isLight && 'text-white')} />
      </button>

      {divider}

      <button
        type="button"
        onClick={() => handleZoom(false)}
        className={cn(btnSize, 'flex items-center justify-center transition-colors', idleBtn)}
        title="Zoom Out"
      >
        <Minus className={cn(iconSize, !isLight && 'text-white')} />
      </button>
    </>
  );

  if (isLight) {
    return (
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-30 flex flex-col gap-1 p-1.5 rounded-2xl bg-card/95 border border-border/60 shadow-lg select-none">
        {controls}
      </div>
    );
  }

  return (
    <div className="absolute right-4 top-16 z-30 flex flex-col items-end gap-2 select-none">
      {styleButton}
      <div className="flex flex-col items-center bg-black/75 backdrop-blur border border-white/20 rounded-3xl p-1.5 shadow-2xl gap-0.5">
        {controls}
      </div>
    </div>
  );
}
