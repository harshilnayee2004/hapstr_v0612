import { BarChart3 } from "lucide-react";

function pct(num, den) {
  if (!den) return 0;
  return Math.round((num / den) * 1000) / 10;
}

export default function ConversionJourneyBar({ metrics }) {
  const viewToInteraction = pct(metrics.totalEngaged, metrics.totalViews);
  const interactionToFamily = pct(metrics.familyInviters, metrics.totalEngaged);
  const familyToMessage = pct(metrics.messagers, metrics.familyInviters);
  const messageToDeal = pct(metrics.dealsClosed, metrics.messagers);
  const overall = metrics.totalViews ? Math.round((metrics.dealsClosed / metrics.totalViews) * 1000) / 10 : 0;

  const stats = [
    { label: "View → Interaction", value: `${viewToInteraction}%`, sub: `${metrics.totalEngaged} / ${metrics.totalViews}` },
    { label: "Interaction → Family Invited", value: `${interactionToFamily}%`, sub: `${metrics.familyInviters} / ${metrics.totalEngaged}` },
    { label: "Family Invited → Message", value: `${familyToMessage}%`, sub: `${metrics.messagers} / ${metrics.familyInviters}` },
    { label: "Message → Deal", value: `${messageToDeal}%`, sub: `${metrics.dealsClosed} / ${metrics.messagers}` },
  ];

  return (
    <div className="bg-white border border-black/5 rounded-2xl p-4 shadow-sm flex flex-col lg:flex-row lg:items-center gap-5">
      <div className="flex items-center gap-3 shrink-0 lg:min-w-[200px]">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: 'rgba(255,61,139,0.1)' }}>
          <BarChart3 className="w-4 h-4" style={{ color: '#1A1A2E' }} />
        </div>
        <div>
          <p className="text-sm font-semibold" style={{ color: '#1A1A2E' }}>Your Conversion Journey</p>
          <p className="text-xs" style={{ color: '#9ca3af' }}>You're converting views into real results.</p>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
        {stats.map((s) => (
          <div key={s.label} className="text-center lg:text-left">
            <p className="text-[10px] mb-1 leading-tight" style={{ color: '#9ca3af' }}>{s.label}</p>
            <p className="text-lg font-bold leading-none mb-0.5" style={{ color: '#1a1a2e' }}>{s.value}</p>
            <p className="text-[10px]" style={{ color: '#6b7280' }}>{s.sub}</p>
          </div>
        ))}
      </div>

      <div className="shrink-0 rounded-xl px-4 py-3 text-center lg:text-right border"
        style={{ background: 'rgba(59,130,246,0.06)', borderColor: 'rgba(59,130,246,0.2)' }}>
        <p className="text-[10px] font-medium" style={{ color: '#6b7280' }}>Overall Conversion</p>
        <p className="text-xl font-bold leading-tight" style={{ color: '#2563eb' }}>{overall}%</p>
        <p className="text-[10px] mt-0.5" style={{ color: '#3b82f6' }}>
          {metrics.dealsClosed} Deal{metrics.dealsClosed === 1 ? "" : "s"} / {metrics.totalViews} Views
        </p>
      </div>
    </div>
  );
}
