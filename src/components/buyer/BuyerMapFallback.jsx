import { useMemo } from 'react';
import { Home } from 'lucide-react';

/**
 * Offline-safe "pin board" shown under / instead of the 3D viewer while it loads, or when it can't start
 * (no map token, blocked network, slow device). It is a calm cream paper map with the buyer's homes as
 * pins, laid out from their real lat/lng (schematic, not to scale). No tiles, no network, no Cesium.
 * With real photorealistic tiles this layer fades out and the pins live in the 3D scene instead.
 */
const INK = '#1A1A2E';

function layoutPins(properties) {
  const pts = properties.filter((p) => p.lat != null && p.lng != null);
  if (!pts.length) return [];
  const midLat = pts.reduce((s, p) => s + p.lat, 0) / pts.length;
  const k = Math.cos((midLat * Math.PI) / 180);
  const xy = pts.map((p) => ({ p, x: p.lng * k, y: p.lat }));
  const xs = xy.map((o) => o.x); const ys = xy.map((o) => o.y);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY, 0.02);
  const cx = (minX + maxX) / 2; const cy = (minY + maxY) / 2;
  return xy.map(({ p, x, y }) => ({
    property: p,
    left: 50 + ((x - cx) / span) * 52,
    // Keep pins in the upper part of the map so the status card at the bottom never covers one.
    top: 34 - ((y - cy) / span) * 22,
  }));
}

export default function BuyerMapFallback({
  properties = [],
  selectedId = null,
  hoveredId = null,
  onSelect,
  onHover,
  dimmed = false,
}) {
  const pins = useMemo(() => layoutPins(properties), [properties]);

  return (
    <div className="bm-paper absolute inset-0 overflow-hidden bg-[#F3EEE6]" data-testid="map-fallback">
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .bm-pin { animation: bm-drop 420ms cubic-bezier(0.22,1,0.36,1) backwards; }
          .bm-pin-ring { animation: bm-ring 1.6s ease-out 1; }
          .bm-bar { animation: bm-slide 1.4s cubic-bezier(0.4,0,0.2,1) infinite; }
        }
        @media (prefers-reduced-motion: reduce) { .bm-bar { width: 100%; opacity: .35; } }
        @keyframes bm-slide { from { transform: translateX(-100%); } to { transform: translateX(300%); } }
        @keyframes bm-drop { from { opacity: 0; transform: translate(-50%, calc(-50% - 10px)); } to { opacity: 1; transform: translate(-50%, -50%); } }
        @keyframes bm-ring { from { box-shadow: 0 0 0 0 rgba(26,26,46,0.28); } to { box-shadow: 0 0 0 14px rgba(26,26,46,0); } }
      `}</style>

      <svg className="absolute inset-0 h-full w-full" aria-hidden="true" focusable="false">
        <defs>
          <pattern id="bm-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0V48" fill="none" stroke="#E4DCD2" strokeWidth="1" />
          </pattern>
          <pattern id="bm-grid-minor" width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M12 0H0V12" fill="none" stroke="#EAE3D9" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bm-grid-minor)" />
        <rect width="100%" height="100%" fill="url(#bm-grid)" />
      </svg>
      {/* soft decorative "river" + "parks" so the paper doesn't read as an empty grid */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M-5 78 C 20 62, 38 96, 62 74 S 96 60, 105 70" fill="none" stroke="#E7E3DC" strokeWidth="26" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <ellipse cx="82" cy="24" rx="9" ry="11" fill="#ECE8DA" />
        <ellipse cx="15" cy="30" rx="7" ry="9" fill="#ECE8DA" opacity="0.7" />
      </svg>

      {pins.map(({ property, left, top }, i) => {
        const selected = property.id === selectedId;
        const hovered = property.id === hoveredId;
        const raised = selected || hovered;
        return (
          <button
            key={property.id}
            type="button"
            onClick={() => onSelect?.(property.id)}
            onMouseEnter={() => onHover?.(property.id)}
            onMouseLeave={() => onHover?.(null)}
            onFocus={() => onHover?.(property.id)}
            onBlur={() => onHover?.(null)}
            aria-label={`${property.title}${property.address ? `, ${property.address}` : ''}${selected ? ' (selected)' : ''}`}
            aria-pressed={selected}
            tabIndex={dimmed ? -1 : 0}
            className="bm-pin group absolute flex min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-end p-2 focus:outline-none"
            style={{ left: `${left}%`, top: `${top}%`, zIndex: raised ? 3 : 2, animationDelay: `${i * 70}ms` }}
          >
            <span
              className={`pointer-events-none mb-2 max-w-[168px] truncate rounded-lg border border-[#E4DCD2] bg-white px-2.5 py-1 text-[12px] font-bold text-[#1A1A2E] shadow-[0_4px_12px_rgba(26,26,46,0.12)] transition-all duration-200 motion-reduce:transition-none ${
                raised ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
              }`}
            >
              {property.title}
            </span>
            <span
              className={`${selected ? 'bm-pin-ring' : ''} flex items-center justify-center rounded-full border-2 border-white transition-transform duration-200 motion-reduce:transition-none group-focus-visible:ring-4 group-focus-visible:ring-[#1A1A2E]/30 ${
                selected ? 'h-9 w-9' : 'h-7 w-7'
              } ${raised ? 'scale-110' : ''}`}
              style={{ background: INK, boxShadow: '0 2px 8px rgba(26,26,46,0.35)' }}
            >
              <Home className={selected ? 'h-4 w-4 text-white' : 'h-3.5 w-3.5 text-white'} aria-hidden="true" />
            </span>
          </button>
        );
      })}

      {pins.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <p className="max-w-[260px] text-center text-[14px] font-medium leading-5 text-[#5E5A68]">
            None of these homes have map coordinates yet.
          </p>
        </div>
      )}
    </div>
  );
}
