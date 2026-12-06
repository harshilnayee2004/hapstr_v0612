const STAGES = ['Home', 'Finances', 'Options', 'Connect'];

export default function HapstrMoveProgress({ step }) {
  if (!step || step < 1 || step > 4) return null;

  return (
    <div className="mb-6">
      <div className="flex items-center">
        {STAGES.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const active = n === step;
          return (
            <div key={label} className="flex items-center flex-1 last:flex-none">
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center"
                  style={active || done ? { background: '#ff0a54', color: '#fff' } : { background: '#e5e7eb', color: '#94a3b8' }}
                >
                  {n}
                </span>
                <span
                  className={`text-xs font-semibold hidden sm:inline ${active ? 'text-slate-900' : 'text-slate-400'}`}
                >
                  {label}
                </span>
              </div>
              {i < STAGES.length - 1 && (
                <div className="flex-1 h-0.5 mx-2 rounded-full" style={{ background: done ? '#ff0a54' : '#e5e7eb' }} />
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-slate-400 text-center">Step {step} of 4 · About 2 minutes</p>
    </div>
  );
}