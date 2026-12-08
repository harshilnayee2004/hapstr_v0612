import { Check } from 'lucide-react';

/** Compact setup progress — stays short on phones so form content fits. */
const STEPS = [
  { label: 'Your card', detail: 'Required' },
  { label: 'Home details', detail: 'Required' },
  { label: '3D model', detail: 'Optional' },
];

export default function ListingSetupProgress({ step, light = false }) {
  const total = STEPS.length;
  const current = STEPS[Math.min(Math.max(step, 1), total) - 1];

  return (
    <nav
      aria-label="Listing setup progress"
      className={`${light ? 'workspace-light ' : ''}shrink-0 border-b border-black/[0.06] bg-[#F5F5F7] px-4 py-1.5 text-slate-900 sm:px-5 sm:py-3`}
    >
      <p aria-live="polite" className="mb-1.5 text-[11px] font-medium text-slate-600 sm:mb-2.5 sm:text-[12px]">
        <span className="font-semibold text-slate-700">Step {step} of {total}</span>
        {` · ${current.label}`}
        {current.detail === 'Optional' ? ' (optional)' : ''}
      </p>
      <ol className="flex items-start gap-0">
        {STEPS.map((item, index) => {
          const n = index + 1;
          const done = step > n;
          const active = step === n;
          return (
            <li
              key={item.label}
              className="relative flex min-w-0 flex-1 flex-col items-center text-center"
              aria-current={active ? 'step' : undefined}
            >
              {index < STEPS.length - 1 && (
                <span
                  className={`absolute left-[calc(50%+14px)] right-[calc(-50%+14px)] top-3 h-px sm:left-[calc(50%+16px)] sm:right-[calc(-50%+16px)] sm:top-3.5 sm:h-[2px] ${
                    step > n ? 'bg-slate-900' : 'bg-black/[0.08]'
                  }`}
                  aria-hidden
                />
              )}
              <span
                className={`relative z-[1] flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors sm:h-7 sm:w-7 sm:text-[12px] ${
                  done || active
                    ? 'bg-slate-900 text-white'
                    : 'border border-black/[0.08] bg-white text-slate-600'
                }`}
              >
                {done ? <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" strokeWidth={2.5} /> : n}
              </span>
              <span
                className={`mt-1 text-[11px] leading-tight sm:mt-1.5 sm:text-[12px] ${
                  active ? 'font-bold text-slate-900' : 'font-medium text-slate-600'
                }`}
              >
                {item.label}
              </span>
              <span className="mt-0.5 hidden text-[10px] text-slate-600 sm:block">
                {item.detail}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
