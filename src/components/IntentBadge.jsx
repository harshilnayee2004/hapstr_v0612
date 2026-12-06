export default function IntentBadge({ score, friendly = false, hideZero = false }) {
  const s = Number(score) || 0;
  if (hideZero && s <= 0) return null;

  let tone, label;

  if (s >= 80) { tone = "red"; label = "Very high interest"; }
  else if (s >= 60) { tone = "orange"; label = "High interest"; }
  else if (s >= 40) { tone = "amber"; label = "Medium interest"; }
  else if (s > 0) { tone = "emerald"; label = "Low interest"; }
  else { tone = "slate"; label = "New visitor"; }

  const styles = {
    red: { pill: "bg-red-50 ring-red-200", text: "text-red-700", dot: "bg-red-500" },
    orange: { pill: "bg-orange-50 ring-orange-200", text: "text-orange-700", dot: "bg-orange-500" },
    amber: { pill: "bg-amber-50 ring-amber-200", text: "text-amber-700", dot: "bg-amber-500" },
    emerald: { pill: "bg-emerald-50 ring-emerald-200", text: "text-emerald-700", dot: "bg-emerald-500" },
    slate: { pill: "bg-slate-100 ring-slate-200", text: "text-slate-600", dot: "bg-slate-400" },
  }[tone];

  const text = friendly
    ? label
    : (s > 0 ? `${s} · ${label.replace(" interest", "").replace("New visitor", "New")}` : label);

  return (
    <div className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 ring-1 ring-inset ${styles.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} aria-hidden />
      <span className={`text-xs font-semibold ${s > 0 && !friendly ? "tabular-nums" : ""} ${styles.text}`}>{text}</span>
    </div>
  );
}
