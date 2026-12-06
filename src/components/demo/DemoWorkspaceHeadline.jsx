/**
 * Quiet status strip — used only on demo buyer workspace.
 * Live realtor app no longer shows a top banner (Apple-minimal chrome).
 */
export default function DemoWorkspaceHeadline() {
  return (
    <div className="relative z-10 shrink-0 border-b border-black/[0.06] bg-[#F5F5F7]/90 px-4 py-1.5 backdrop-blur-md">
      <div className="flex items-center justify-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
          Demo
        </span>
        <span className="text-[12px] text-slate-500">Sample workspace — not live data</span>
      </div>
    </div>
  );
}
