/**
 * Thin Live status strip for the admin dashboard.
 */
export default function AdminWorkspaceHeadline() {
  return (
    <div className="relative shrink-0 bg-white border-b border-slate-200/80 px-4 py-1.5 flex items-center justify-center z-30">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold border border-emerald-100">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden />
          Live
        </span>
        <span className="text-xs text-slate-500">Connected to HapSTR data</span>
      </div>
    </div>
  );
}
