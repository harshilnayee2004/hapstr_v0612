import { useState } from 'react';
import { X } from 'lucide-react';

export default function BuildingFadeBar({ viewerRef }) {
  const [tileOpacity, setTileOpacity] = useState(100);

  const getViewer = () => viewerRef?.current || viewerRef;

  const handleFadeChange = async (value) => {
    setTileOpacity(value);
    const viewer = getViewer();
    if (!viewer || viewer.isDestroyed?.()) return;
    const Cesium = await import('cesium');
    const alpha = value / 100;
    const primitives = viewer.scene.primitives;
    for (let i = 0; i < primitives.length; i++) {
      const p = primitives.get(i);
      if (p instanceof Cesium.Cesium3DTileset) {
        p.style = new Cesium.Cesium3DTileStyle({ color: `color("white", ${alpha})` });
      }
    }
  };

  const resetFade = () => handleFadeChange(100);

  return (
    <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 bg-black/80 backdrop-blur border border-white/20 rounded-2xl px-4 py-2.5 shadow-2xl text-white">
      <span className="text-xs font-bold text-cyan-400">3D</span>
      <span className="text-xs font-semibold text-white/70 whitespace-nowrap">Building fade</span>
      <input
        type="range" min="0" max="100" step="5"
        value={tileOpacity}
        onChange={e => handleFadeChange(parseInt(e.target.value))}
        className="w-28 accent-blue-400"
      />
      <span className="text-xs text-white/80 w-9 text-right">{tileOpacity}%</span>
      <button onClick={resetFade} className="text-white/40 hover:text-white transition-colors ml-1">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}