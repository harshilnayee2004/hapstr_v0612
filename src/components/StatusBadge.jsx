const styles = {
  New: "bg-blue-50 text-blue-700 ring-blue-200",
  Contacted: "bg-violet-50 text-violet-700 ring-violet-200",
  Nurturing: "bg-amber-50 text-amber-700 ring-amber-200",
  Hot: "bg-red-50 text-red-700 ring-red-200",
  Dead: "bg-slate-100 text-slate-500 ring-slate-200",
  Engaged: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Converted: "bg-[#3B9BE8]/10 text-[#2B7FC4] ring-[#3B9BE8]/30",
  Lost: "bg-slate-100 text-slate-500 ring-slate-200",
  Traffic: "bg-sky-50 text-sky-700 ring-sky-200",
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        styles[status] || "bg-slate-100 text-slate-500 ring-slate-200"
      }`}
    >
      {status}
    </span>
  );
}
