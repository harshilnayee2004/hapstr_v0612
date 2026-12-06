import { Check, Home, Loader2 } from 'lucide-react';

/**
 * Scrollable list of the buyer's saved / collected properties.
 * Selecting one triggers the parent to pull listing images.
 *
 * @param {{
 *   entries: Array<{ showcase?: object, collected?: object, sourceType?: string }>,
 *   selectedId?: string | null,
 *   onSelect: (entry: object) => void,
 *   isLoading?: boolean,
 * }} props
 */
export default function SavedPropertiesSelector({
  entries = [],
  selectedId = null,
  onSelect,
  isLoading = false,
}) {
  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#8A847C] py-3 px-1">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading saved properties…
      </div>
    );
  }

  if (!entries.length) {
    return (
      <p className="text-xs text-[#8A847C] py-3 px-1">
        No saved properties yet. Collect listings from your buyer dashboard to pin and comment here.
      </p>
    );
  }

  return (
    <div className="max-h-[220px] overflow-y-auto pr-1 space-y-1.5 oh-scroll">
      <style>{`
        .oh-scroll::-webkit-scrollbar { width: 6px; }
        .oh-scroll::-webkit-scrollbar-track { background: rgba(255,255,255,0.04); border-radius: 3px; }
        .oh-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.18); border-radius: 3px; }
        .oh-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.3); }
      `}</style>
      {entries.map((entry, idx) => {
        const sc = entry.showcase || {};
        const id = sc.id || entry.collected?.id || `entry-${idx}`;
        const isSelected = id === selectedId;
        const hasShowcase = Boolean(sc.id) && !String(sc.id).startsWith('collected-');
        const title = sc.title || entry.collected?.title || 'Untitled listing';
        const address = sc.address || entry.collected?.address || '';
        const thumb = sc.thumbnail_url || entry.collected?.thumbnail_url || '';
        const sourceLabel = entry.sourceType
          ? entry.sourceType.replace(/_/g, ' ')
          : entry.collected?.source
            ? entry.collected.source
            : 'saved';

        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelect(entry)}
            className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
              isSelected
                ? 'border-[#1A1A2E]/40 bg-[#1A1A2E]/5'
                : 'border-[#E4DCD2] bg-white/[0.02] hover:bg-white/[0.05]'
            }`}
          >
            <div className="shrink-0 w-12 h-12 rounded-lg overflow-hidden bg-zinc-800 flex items-center justify-center">
              {thumb ? (
                <img src={thumb} alt="" className="w-full h-full object-cover" loading="lazy" />
              ) : (
                <Home className="w-5 h-5 text-[#8A847C]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#1A1A2E] truncate">{title}</p>
              {address ? (
                <p className="text-[11px] text-[#8A847C] truncate mt-0.5">{address}</p>
              ) : null}
              <p className="text-[10px] text-[#8A847C] uppercase tracking-wider mt-0.5">
                {hasShowcase ? 'Images available' : 'Link only'}
                {' · '}
                {sourceLabel}
              </p>
            </div>
            {isSelected ? (
              <Check className="w-4 h-4 text-[#1A1A2E] shrink-0" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}