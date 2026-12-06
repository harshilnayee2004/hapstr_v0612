const PINK = '#ff0055';
const IMAGE =
  'https://media.base44.com/images/public/6a1d108cdafa3260a424898e/461289605_Screenshot2026-07-23at72835PM.png';

export default function WorkspacePreviewMockup() {
  return (
    <div className="relative rounded-2xl overflow-hidden bg-white border border-gray-200 shadow-xl">
      <img
        src={IMAGE}
        alt="Hapstr 3D workspace preview with discussion pins"
        className="w-full h-auto block"
        loading="lazy"
      />
    </div>
  );
}