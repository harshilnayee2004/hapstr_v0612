import { Users, TrendingUp, Flame, Home } from "lucide-react";

export default function BuyerMetricCards({ leads }) {
  const total = leads.length;
  const hot = leads.filter((l) => l.status === "Hot" || l.buyer_intent_score >= 75).length;
  const avgScore =
    total > 0
      ? Math.round(leads.reduce((s, l) => s + (l.buyer_intent_score || 0), 0) / total)
      : 0;
  const familyOriented = leads.filter((l) => l.buyer_profile_type === "Family-Oriented").length;

  const cards = [
    { icon: Users, label: "Total buyers", value: total },
    { icon: Flame, label: "Hot intent", value: hot },
    { icon: TrendingUp, label: "Avg intent", value: `${avgScore}%` },
    { icon: Home, label: "Family buyers", value: familyOriented },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      {cards.map(({ icon: Icon, label, value }) => (
        <div
          key={label}
          className="rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-sm shadow-black/[0.02] sm:p-4"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#3B9BE8]/10 text-[#2B7FC4] sm:h-10 sm:w-10">
              <Icon className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium leading-tight text-slate-500 sm:text-[12px]">
                {label}
              </p>
              <p className="mt-0.5 text-[20px] font-bold leading-none tracking-tight text-slate-900 sm:text-[22px]">
                {value}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
