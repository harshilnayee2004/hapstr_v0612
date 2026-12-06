const PREVIEW_IMAGE_URL =
  'https://media.base44.com/images/public/6a1d108cdafa3260a424898e/0c584304e_Screenshot2026-07-17at121408AM.png';

/**
 * Landing hero preview. Shows the polished product mockup (3D workspace with
 * comments, parking pins, and a room carousel) instead of a live Cesium map —
 * lighter, faster, and no auth/token dependency for first visit.
 */
export default function LandingCesiumPreview() {
  return (
    <div className="relative w-full h-full bg-[#050d2a]">
      <img
        src={PREVIEW_IMAGE_URL}
        alt="HapSTR interactive property workspace — 3D home cut-away with family and contractor comment bubbles, parking pins, and a room photo carousel"
        className="w-full h-full object-contain"
        loading="lazy"
        draggable={false}
      />
    </div>
  );
}