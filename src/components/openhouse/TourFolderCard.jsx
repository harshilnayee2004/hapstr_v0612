import { Check, FolderOpen } from 'lucide-react';

export default function TourFolderCard({ number, title, selected, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={`relative block w-full pt-6 text-left rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? 'ring-2 ring-ring' : ''}`}>
      <span aria-hidden="true" className="absolute left-5 top-0 h-9 w-28 rounded-t-xl bg-folder-tab bg-gradient-to-b from-folder-front to-transparent" />
      <div className="relative rounded-2xl rounded-tl-sm bg-folder-back p-2.5 shadow-xl">
        <span aria-hidden="true" className="absolute inset-x-8 top-0 h-6 -translate-y-2 -rotate-1 rounded-t-md bg-folder-paper/80" />
        <span aria-hidden="true" className="absolute inset-x-12 top-0 h-5 -translate-y-3 rotate-1 rounded-t-md bg-folder-paper/60" />
        <div className="relative rounded-xl bg-gradient-to-br from-folder-front via-folder-front to-folder-tab px-3.5 pt-4 pb-5 shadow-inner">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-folder-ink/70">
              <FolderOpen className="h-4 w-4" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em]">Home {number}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-folder-status px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-folder-paper shadow">
              <Check className="h-3 w-3" />{selected ? 'Selected' : 'Saved'}
            </span>
          </div>
          <div className="mt-2.5 -rotate-1 rounded-md border border-folder-ink/10 bg-folder-paper px-3 py-3 text-folder-label shadow-sm">
            <p className="text-[15px] font-semibold leading-snug break-words line-clamp-2">{title}</p>
            {children}
          </div>
        </div>
      </div>
    </button>
  );
}