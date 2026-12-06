import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';

const CALC_STEPS = [
  { id: 1, label: 'Address' },
  { id: 2, label: 'Market' },
  { id: 3, label: 'Payment' },
  { id: 4, label: 'Buyers' },
  { id: 5, label: 'Prices' },
];

const LIST_STEPS = [
  { id: 6, label: 'Sell' },
  { id: 7, label: 'List' },
  { id: 8, label: 'Contact' },
  { id: 9, label: 'Live' },
];

const PINK = '#1A1A2E';
const INK = '#1a1a2e';

export default function SellerCalcShell({ step, children, onBack }) {
  const inListPhase = step >= 6;
  const progressSteps = inListPhase ? LIST_STEPS : CALC_STEPS;
  const phaseLabel = inListPhase ? 'List your home' : 'Seller Calculator';

  return (
    <div
      className="min-h-screen"
      style={{
        background:
          'radial-gradient(ellipse 80% 50% at 10% -10%, rgba(255,61,139,0.12), transparent 55%), radial-gradient(ellipse 70% 45% at 95% 5%, rgba(14,165,233,0.10), transparent 50%), linear-gradient(180deg, #fbfaf8 0%, #f3f6fa 100%)',
        fontFamily: "'Inter', sans-serif",
        color: INK,
      }}
    >
      <header className="sticky top-0 z-40 border-b border-black/5 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <HapstrLogo height={28} variant="ink" to="/buyer-open-house" />
          <div className="flex items-center gap-3">
            <span className="hidden text-xs font-semibold uppercase tracking-wider text-slate-400 sm:inline">
              {phaseLabel}
            </span>
            <Link
              to="/buyer-open-house"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6">
        {step > 0 && step < 9 ? (
          <nav aria-label="Progress" className="mb-8">
            {inListPhase ? (
              <p className="mb-3 text-center text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                Pricing done · now list as owner
              </p>
            ) : null}
            <ol className="flex items-center gap-1 sm:gap-2">
              {progressSteps.map((s, i) => {
                const active = step === s.id;
                const done = step > s.id;
                const displayNum = inListPhase ? i + 1 : s.id;
                return (
                  <li key={s.id} className="flex flex-1 items-center gap-1 sm:gap-2">
                    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors"
                        style={{
                          background: active || done ? PINK : '#e8edf3',
                          color: active || done ? '#fff' : '#64748b',
                          boxShadow: active ? '0 8px 20px -8px rgba(255,61,139,0.7)' : 'none',
                        }}
                      >
                        {displayNum}
                      </div>
                      <span
                        className={`truncate text-[10px] font-semibold uppercase tracking-wide ${
                          active ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                    {i < progressSteps.length - 1 ? (
                      <div
                        className="mb-5 h-0.5 flex-1 rounded-full"
                        style={{ background: done ? PINK : '#e2e8f0' }}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </nav>
        ) : null}

        {onBack && step > 0 ? (
          <button
            type="button"
            onClick={onBack}
            className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        ) : null}

        {children}
      </div>
    </div>
  );
}

export { PINK, INK, CALC_STEPS as STEPS, CALC_STEPS, LIST_STEPS };
