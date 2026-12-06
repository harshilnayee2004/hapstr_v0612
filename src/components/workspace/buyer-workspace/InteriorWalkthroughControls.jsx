import { applyBuildingFade } from '@/lib/buildingFade';

const VIEW_MODES = [
  { id: 'neighborhood', label: '3D Map' },
  { id: 'explore', label: 'Neighborhood explore' },
  { id: 'interior', label: '3D Walkthrough' },
];

const CAPTIONS = {
  neighborhood: 'One canvas — explore inside & outside without switching views.',
  explore: 'Spotlight the property and discover schools, transit, and everyday routes nearby.',
  interior: 'One canvas — explore inside & outside without switching views.',
};

export default function InteriorWalkthroughControls({
  viewMode,
  onViewModeChange,
  buildingFade,
  onBuildingFadeChange,
  viewerRef,
}) {
  const interiorActive = viewMode === 'interior';
  const caption = CAPTIONS[viewMode] || CAPTIONS.neighborhood;

  const handleFadeInput = async (value) => {
    const next = Number(value);
    onBuildingFadeChange(next);
    const viewer = viewerRef?.current || viewerRef;
    await applyBuildingFade(viewer, next);
  };

  return (
    <div className="flex flex-col items-center gap-2 pointer-events-auto">
      <div
        className="flex gap-0.5 p-1 rounded-full bg-white border border-black/[0.08] shadow-lg"
        role="tablist"
        aria-label="Map view modes"
      >
        {VIEW_MODES.map((mode) => {
          const active = viewMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onViewModeChange(mode.id)}
              className={`px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-[#6b7280] hover:text-[#1a1a2e]'
              }`}
            >
              {mode.label}
            </button>
          );
        })}
      </div>

      {interiorActive && (
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-full bg-black/55 backdrop-blur border border-white/15 shadow-lg min-w-[220px]">
          <span className="text-[10px] font-semibold text-white/70 whitespace-nowrap">Building fade</span>
          <input
            type="range"
            min="5"
            max="100"
            step="1"
            value={buildingFade}
            onChange={(e) => handleFadeInput(e.target.value)}
            className="flex-1 h-1.5 accent-primary cursor-pointer min-w-[100px]"
            aria-label="Building fade"
          />
          <span className="text-[10px] font-bold text-white tabular-nums w-8 text-right">{buildingFade}%</span>
        </div>
      )}

      <p className="text-[10px] text-white/80 bg-black/40 px-2.5 py-0.5 rounded-full backdrop-blur max-w-xs sm:max-w-md text-center leading-snug">
        {caption}
      </p>
    </div>
  );
}
