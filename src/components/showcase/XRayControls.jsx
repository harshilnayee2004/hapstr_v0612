import { useState, useEffect } from 'react';
import { Layers, ChevronDown, ChevronUp, Moon, CloudMoon, Sun } from 'lucide-react';

export default function XRayControls({ viewerRef, showcase }) {
  const [open, setOpen] = useState(true);
  const [cityBrightness, setCityBrightness] = useState(100);

  // Get the actual Cesium viewer from either a React ref or a plain { current } object
  const getViewer = () => {
    if (!viewerRef) return null;
    // React useRef returns { current: viewer }; ShowcaseStudio passes { current: cesiumViewer }
    return viewerRef.current || null;
  };

  useEffect(() => {
    const applyStyle = async () => {
      const viewer = getViewer();
      if (!viewer || viewer.isDestroyed()) return;

      const Cesium = await import('cesium');
      const primitives = viewer.scene.primitives;

      // Hide the globe (which shows grid lines) whenever dimming is active
      viewer.scene.globe.show = cityBrightness >= 100;

      // Also kill any debug overlays that could show tile boundaries
      viewer.scene.debugShowFramesPerSecond = false;

      for (let i = 0; i < primitives.length; i++) {
        const p = primitives.get(i);
        if (!p || !(p instanceof Cesium.Cesium3DTileset)) continue;

        // Suppress tile boundary debug lines
        p.debugShowBoundingVolume = false;
        p.debugShowContentBoundingVolume = false;
        p.debugShowRenderingStatistics = false;

        if (cityBrightness >= 100) {
          p.style = new Cesium.Cesium3DTileStyle({ color: "color('#ffffff', 1.0)" });
        } else {
          const t = cityBrightness / 100;
          const r = Math.round(17 + (255 - 17) * t);
          const g = Math.round(24 + (255 - 24) * t);
          const b = Math.round(39 + (255 - 39) * t);
          const alpha = Math.max(0.15, t);

          const hex = '#' +
            r.toString(16).padStart(2, '0') +
            g.toString(16).padStart(2, '0') +
            b.toString(16).padStart(2, '0');

          p.style = new Cesium.Cesium3DTileStyle({
            color: `color('${hex}', ${alpha.toFixed(2)})`,
          });
        }
      }
    };

    applyStyle();
  }, [cityBrightness]);

  const isDimmed = cityBrightness < 100;

  return (
    <div className="absolute bottom-28 left-4 z-30 flex flex-col items-start gap-2">
      {/* Toggle button */}
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 px-3 py-2 backdrop-blur border text-white rounded-xl text-xs font-semibold shadow-lg transition-all ${
          isDimmed
            ? 'bg-blue-900/80 border-blue-400/50 text-blue-200'
            : 'bg-black/70 border-white/15 hover:bg-black/80'
        }`}
      >
        <Layers className={`w-3.5 h-3.5 ${isDimmed ? 'text-blue-300' : 'text-slate-400'}`} />
        <span>City Dim {isDimmed ? `${cityBrightness}%` : 'Off'}</span>
        {open ? <ChevronDown className="w-3 h-3 opacity-60" /> : <ChevronUp className="w-3 h-3 opacity-60" />}
      </button>

      {/* Control Panel */}
      {open && (
        <div className="bg-black/80 backdrop-blur-xl border border-white/15 rounded-2xl p-4 w-64 shadow-2xl space-y-4 text-white">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2">
            <Layers className="w-3.5 h-3.5 text-blue-300" />
            <span className="text-xs font-bold uppercase tracking-wider text-blue-300">City Brightness</span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/70">Surrounding Buildings</span>
              <span className="font-mono text-blue-300 font-semibold">{cityBrightness}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              step="5"
              value={cityBrightness}
              onChange={e => setCityBrightness(Number(e.target.value))}
              className="w-full accent-blue-400 h-2 rounded-full cursor-pointer"
              style={{
                background: `linear-gradient(to right, #1e3a5f 0%, #3b82f6 ${cityBrightness}%, #374151 ${cityBrightness}%, #374151 100%)`
              }}
            />
            <div className="flex justify-between text-[9px] text-white/30">
              <span>Dark</span>
              <span>Full</span>
            </div>
          </div>

          {/* Quick presets */}
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { label: 'Dark', value: 15, icon: Moon },
              { label: 'Dim', value: 40, icon: CloudMoon },
              { label: 'Full', value: 100, icon: Sun },
            ].map(p => {
              const PresetIcon = p.icon;
              return (
              <button
                key={p.label}
                onClick={() => setCityBrightness(p.value)}
                className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-xs transition-all border ${
                  cityBrightness === p.value
                    ? 'bg-blue-400/20 border-blue-400/40 text-blue-200'
                    : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                }`}
              >
                <PresetIcon className="w-4 h-4" />
                <span className="text-[10px]">{p.label}</span>
              </button>
              );
            })}
          </div>

          <p className="text-[10px] text-white/30 text-center">
            Dims surrounding city so your listing stands out
          </p>
        </div>
      )}
    </div>
  );
}