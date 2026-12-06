/**
 * Soft loading state for the 3D maps: pale #EEF1F5 poster (optionally a blurred still) plus a
 * thin 2px progress line at the top edge — replaces the black screen + spinner.
 * Fades out over 600ms once the map is ready (150ms opacity under reduced motion).
 */
import { useEffect, useState } from 'react';

export default function MapPosterLoader({
  ready = false,
  progress = null,
  posterUrl = null,
  label = 'Preparing the 3D view…',
  slowLabel = 'Still loading 3D… this can take a moment on slow networks.',
  className = '',
}) {
  const [slow, setSlow] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (ready) return undefined;
    setGone(false);
    const t = setTimeout(() => setSlow(true), 10000);
    return () => clearTimeout(t);
  }, [ready]);

  useEffect(() => {
    if (!ready) return undefined;
    const t = setTimeout(() => setGone(true), 650);
    return () => clearTimeout(t);
  }, [ready]);

  if (gone) return null;
  const determinate = Number.isFinite(progress);

  return (
    <div
      aria-live="polite"
      aria-busy={!ready}
      className={`map-poster pointer-events-none absolute inset-0 z-10 overflow-hidden ${className}`}
      style={{
        background: '#EEF1F5',
        opacity: ready ? 0 : 1,
        transition: 'opacity 600ms cubic-bezier(0.22,1,0.36,1)',
      }}
    >
      {posterUrl ? (
        <img
          src={posterUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ filter: 'blur(12px) saturate(0.9)', transform: 'scale(1.04)' }}
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(60% 50% at 50% 55%, rgba(255,255,255,0.85) 0%, rgba(238,241,245,0) 70%), linear-gradient(180deg, #F3F5F8 0%, #E6EAF0 100%)',
          }}
        />
      )}
      {/* Thin progress line */}
      <div className="absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-[rgba(15,23,42,0.06)]">
        {determinate ? (
          <div
            className="h-full bg-[rgba(15,23,42,0.6)]"
            style={{ width: `${Math.round(Math.max(0.06, progress) * 100)}%`, transition: 'width 240ms cubic-bezier(0.4,0,0.2,1)' }}
          />
        ) : (
          <div className="map-poster-indeterminate h-full w-1/3 bg-[rgba(15,23,42,0.6)]" />
        )}
      </div>
      <p className="absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/80 px-3 py-1.5 text-[12px] font-medium text-[#475569] shadow-[0_1px_2px_rgba(15,23,42,0.06)] backdrop-blur">
        {slow ? slowLabel : label}
      </p>
    </div>
  );
}
