import { useEffect, useMemo, useState } from 'react';
import { Loader2, Share, CheckCircle2, Compass, Map } from 'lucide-react';
import { Link } from 'react-router-dom';
import RoomPanorama360 from '@/components/floorplan/RoomPanorama360';

const ROOM_POSITIONS = {
  kitchen: { left: '12%', top: '18%', tag: 'Kitchen', color: '#fb7185' },
  living_room: { left: '66%', top: '22%', tag: 'Living Room', color: '#fbbf24' },
  master_bedroom: { left: '60%', top: '64%', tag: 'Master Bedroom', color: '#34d399' },
  bedroom: { left: '22%', top: '60%', tag: 'Bedroom', color: '#a78bfa' },
  bathroom: { left: '40%', top: '40%', tag: 'Bathroom', color: '#60a5fa' },
  garage: { left: '78%', top: '78%', tag: 'Garage', color: '#94a3b8' },
  garden: { left: '6%', top: '78%', tag: 'Garden', color: '#4ade80' },
  home_office: { left: '46%', top: '12%', tag: 'Home Office', color: '#f472b6' },
  balcony: { left: '88%', top: '50%', tag: 'Balcony', color: '#22d3ee' },
  other: { left: '50%', top: '85%', tag: 'Other', color: '#cbd5e1' },
};

const ROOM_ORDER = ['kitchen', 'living_room', 'master_bedroom', 'bedroom', 'bathroom', 'garage', 'garden', 'home_office', 'balcony', 'other'];

export default function StitchPreviewStep({ floorPlan, photos, onBack }) {
  const [stitching, setStitching] = useState(true);
  const categoryKeys = useMemo(() => ROOM_ORDER.filter((k) => photos[k]?.length > 0), [photos]);
  const [selected, setSelected] = useState(null);
  const [ready, setReady] = useState({}); // per-room panorama readiness

  // simulate the panorama build pass
  useEffect(() => {
    if (!stitching) return undefined;
    const t = setTimeout(() => setStitching(false), 2400);
    return () => clearTimeout(t);
  }, [stitching]);

  // default to first room once stitching finishes
  useEffect(() => {
    if (!stitching && categoryKeys.length && !categoryKeys.includes(selected)) {
      setSelected(categoryKeys[0]);
    }
  }, [stitching, categoryKeys, selected]);

  // mark a room's panorama as built shortly after it's first viewed
  useEffect(() => {
    if (!selected) return undefined;
    setReady((r) => (r[selected] ? r : { ...r, [selected]: false }));
    const t = setTimeout(() => setReady((r) => ({ ...r, [selected]: true })), 1200);
    return () => clearTimeout(t);
  }, [selected]);

  const totalPhotos = Object.values(photos).reduce((n, a) => n + a.length, 0);

  if (stitching) {
    return (
      <div className="max-w-2xl mx-auto text-center py-12">
        <div className="w-16 h-16 mx-auto rounded-full bg-pink-100 flex items-center justify-center mb-5">
          <Loader2 className="w-8 h-8 text-pink-600 animate-spin" />
        </div>
        <h2 className="text-2xl font-bold text-black" style={{ fontFamily: "'Lora', serif" }}>
          Building a 360° panorama for each room…
        </h2>
        <p className="mt-2 text-sm text-gray-500">
          Each room gets its own separate 360° panorama walkthrough, with the 2D floor plan underneath.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-400">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Floor plan loaded
          <span className="mx-2">·</span>
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> {totalPhotos} photos · {categoryKeys.length} rooms
        </div>
      </div>
    );
  }

  const meta = selected ? ROOM_POSITIONS[selected] : null;
  const roomPhotos = selected ? photos[selected] || [] : [];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-emerald-50 text-emerald-600 border border-emerald-200 mb-4">
          <CheckCircle2 className="w-3 h-3" /> Done
        </div>
        <h2 className="text-2xl md:text-3xl font-bold text-black" style={{ fontFamily: "'Lora', serif" }}>
          Your per-room 360° walkthroughs
        </h2>
        <p className="mt-2 text-sm text-gray-500">
          Each room has its own separate 360° panorama — pick a room to look around inside it, with its 2D floor plan location shown right below.
        </p>
      </div>

      {/* room selector — each room separate */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
        {categoryKeys.map((key) => {
          const m = ROOM_POSITIONS[key];
          const active = selected === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                active ? 'text-white border-transparent shadow-sm' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
              }`}
              style={active ? { background: m.color } : undefined}
            >
              <span className="w-2 h-2 rounded-full" style={{ background: active ? '#ffffffcc' : m.color }} />
              {m.tag} · {photos[key].length}
            </button>
          );
        })}
      </div>

      {selected && meta ? (
        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
          {/* per-room 360° panorama (separate per room) */}
          <div className="px-4 pt-4 pb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-pink-600" />
              <p className="text-sm font-bold text-gray-800">
                {meta.tag} · 360° panorama
              </p>
            </div>
            <span className="text-xs text-gray-400">{roomPhotos.length} photo{roomPhotos.length === 1 ? '' : 's'}</span>
          </div>
          {roomPhotos.length > 0 ? (
            <div className="relative bg-black" style={{ aspectRatio: '16 / 10' }}>
              <RoomPanorama360 photos={roomPhotos} />
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-semibold tracking-wide pointer-events-none z-10">
                Room {ROOM_ORDER.indexOf(selected) + 1} of {categoryKeys.length}
              </div>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-xs text-gray-400">No photos for this room.</div>
          )}

          {/* 2D floor plan right below — with this room's location marked */}
          <div className="px-4 py-3 flex items-center gap-2 border-t border-gray-100">
            <Map className="w-4 h-4 text-gray-500" />
            <p className="text-sm font-bold text-gray-800">2D floor plan · {meta.tag} location</p>
          </div>
          <div className="relative bg-gray-50 border-t border-gray-100">
            {floorPlan?.url ? (
              <img src={floorPlan.url} alt="Floor plan" className="w-full max-h-72 object-contain" draggable={false} />
            ) : (
              <div className="h-40 flex items-center justify-center text-xs text-gray-400">Floor plan not available</div>
            )}
            {/* marker for the selected room on the plan */}
            <div
              className="absolute w-3.5 h-3.5 -ml-1.5 -mt-1.5 rounded-full border-2 border-white shadow pointer-events-none"
              style={{
                left: meta.left,
                top: meta.top,
                background: meta.color,
                boxShadow: '0 0 0 3px rgba(0,0,0,0.15)',
              }}
            />
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-400">
          Add room photos in the previous step to generate 360° panoramas.
        </div>
      )}

      {/* per-room panorama build summary (all separate) */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        {categoryKeys.map((key) => {
          const m = ROOM_POSITIONS[key];
          const isReady = ready[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              className={`text-left rounded-lg border p-2.5 transition-colors ${selected === key ? 'border-pink-300 bg-pink-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700">{m.tag}</span>
                {isReady ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Loader2 className="w-3.5 h-3.5 text-pink-500 animate-spin" />
                )}
              </div>
              <p className="mt-0.5 text-[10px] text-gray-400">{photos[key].length} photo{photos[key].length === 1 ? '' : 's'} · 360°</p>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between mt-8">
        <button type="button" onClick={onBack} className="text-sm font-semibold text-gray-500 hover:text-gray-700">
          ← Back to photos
        </button>
        <div className="flex items-center gap-3">
          <Link
            to="/app/showcase"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-bold text-pink-600 bg-pink-50 border border-pink-200 hover:bg-pink-100 transition-colors"
          >
            Open in showcase
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-8 py-3 rounded-lg text-sm font-bold text-white transition-opacity hover:opacity-90"
            style={{ background: '#ff0055' }}
          >
            <Share className="w-4 h-4" /> Finish & share
          </Link>
        </div>
      </div>
    </div>
  );
}