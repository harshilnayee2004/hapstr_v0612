import { Check, AlertTriangle } from 'lucide-react';

export default function FamilyCollaboratorCard({ member }) {
  const priorities = member.priorities || [];
  const concerns = member.concerns || [];

  return (
    <div className="min-w-[240px] max-w-[280px] rounded-2xl border border-border/60 bg-[#10182b] p-5 shadow-lg">
      <h3 className="text-base font-bold text-white mb-5">{member.name}</h3>

      {priorities.length > 0 && (
        <div className="mb-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
            Top Priorities
          </p>
          <div className="space-y-2">
            {priorities.map((priority) => (
              <div key={priority} className="flex items-start gap-2 text-sm text-slate-100">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{priority}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {concerns.length > 0 && (
        <div className="mb-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
            Concerns
          </p>
          <div className="space-y-2">
            {concerns.map((concern) => (
              <div key={concern} className="flex items-start gap-2 text-sm text-slate-100">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{concern}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">
          Purchase Readiness
        </p>
        <p className="text-3xl font-bold text-white leading-none">
          {member.score}
          <span className="text-sm font-normal text-slate-400"> / 100</span>
        </p>
        <p className="text-xs text-slate-300 mt-2">{member.readiness}</p>
      </div>
    </div>
  );
}
