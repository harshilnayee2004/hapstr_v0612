import { Link } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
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
/** Mobile sticky action bar for a step's primary action (use on a direct child of the step root). */
const STICKY_BAR = 'max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:border-t max-sm:border-[#E4DCD2] max-sm:bg-[#FAF7F2]/95 max-sm:px-4 max-sm:pt-3 max-sm:pb-[max(12px,env(safe-area-inset-bottom))] max-sm:backdrop-blur-md max-sm:shadow-[0_-8px_24px_-16px_rgba(26,26,46,0.25)]';
const INK = '#1a1a2e';

export default function SellerCalcShell({ step, children, onBack }) {
  const inListPhase = step >= 6;
  const progressSteps = inListPhase ? LIST_STEPS : CALC_STEPS;
  const phaseLabel = inListPhase ? 'List your home' : 'Seller Calculator';

  return (
    <div
      className="ds min-h-screen text-base/[1.5] [&_input]:text-base/[1.5] [&_select]:text-base/[1.5] [&_textarea]:text-base/[1.5] [&_input]:font-medium [&_select]:font-medium"
      style={{
        background: '#FAF7F2',
        color: INK,
      }}
    >
      <header className="sticky top-0 z-40 border-b border-[#E4DCD2] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <HapstrLogo height={28} variant="ink" to="/buyer-open-house" />
          <div className="flex items-center gap-3">
            <span className="hidden text-xs/[1.5] font-semibold uppercase tracking-[0.08em] text-[#64748B] sm:inline">
              {phaseLabel}
            </span>
            <Link
              to="/buyer-open-house"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#E4DCD2] bg-white px-3.5 text-sm/[1.5] font-semibold text-[#1A1A2E] transition-colors duration-200 hover:bg-[#FFFDF9]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Home
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {step > 0 && step < 9 ? (
          <nav aria-label="Progress" className="mb-8 rounded-2xl border border-[#E4DCD2] bg-white px-3 py-4 shadow-[0_1px_2px_rgba(26,26,46,0.06)] sm:px-6">
            {inListPhase ? (
              <p className="mb-3 text-center text-xs/[1.5] font-semibold uppercase tracking-[0.18em] text-[#5B6577]">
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
                        className="flex h-8 w-8 items-center justify-center rounded-full text-xs/[1.5] font-semibold transition-[background-color,box-shadow] duration-200 ease-out motion-reduce:transition-none"
                        aria-current={active ? 'step' : undefined}
                        style={{
                          background: done ? INK : active ? '#fff' : '#F3EEE6',
                          color: done ? '#fff' : active ? INK : '#5B6577',
                          boxShadow: active ? `inset 0 0 0 2px ${INK}, 0 0 0 4px rgba(26,26,46,0.08)` : 'none',
                        }}
                      >
                        {done ? <Check className="h-4 w-4" aria-hidden /> : displayNum}
                      </div>
                      <span
                        className={`hidden truncate text-xs/[1.5] font-semibold sm:block ${
                          active ? 'text-[#1A1A2E]' : 'text-[#5B6577]'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                    {i < progressSteps.length - 1 ? (
                      <div
                        className="mb-0 h-0.5 flex-1 rounded-full sm:mb-5"
                        style={{ background: done ? INK : '#E4DCD2', transition: 'background-color 200ms ease-out' }}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-center text-xs/[1.5] font-semibold text-[#1A1A2E] sm:hidden">
              Step {inListPhase ? progressSteps.findIndex((s) => s.id === step) + 1 : step} of {progressSteps.length} · {progressSteps.find((s) => s.id === step)?.label}
            </p>
          </nav>
        ) : null}

        {onBack && step > 0 ? (
          <button
            type="button"
            onClick={onBack}
            className="mb-4 inline-flex min-h-10 items-center gap-1.5 rounded-full pr-3 text-sm/[1.5] font-semibold text-[#4A4A5A] transition-colors duration-150 hover:text-[#1A1A2E]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        ) : null}

        <div key={step} className="ds-enter">{children}</div>
      </div>
    </div>
  );
}

export { PINK, INK, STICKY_BAR, CALC_STEPS as STEPS, CALC_STEPS, LIST_STEPS };
