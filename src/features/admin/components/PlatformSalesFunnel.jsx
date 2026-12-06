import { ArrowRight } from 'lucide-react';

/**
 * Apple-minimal platform sales funnel strip for Admin Analytics.
 * Expects `funnel.steps` from buildPlatformSalesFunnel().
 */
export default function PlatformSalesFunnel({ funnel, isProduction = true }) {
  const steps = funnel?.steps || [];
  if (!steps.length) return null;

  const overall =
    typeof funnel.overallConversion === 'number' ? `${funnel.overallConversion}%` : 'n/a';

  // A step with 0 people while a later step has people means that step isn't being tracked,
  // not that nobody did it. Say so instead of showing a misleading 0 and a fake drop-off.
  const notTracked = (index) =>
    index >= 0 &&
    Number(steps[index]?.count || 0) === 0 &&
    steps.slice(index + 1).some((s) => Number(s.count || 0) > 0);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.02] sm:p-5">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Site funnel
          </p>
          <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
            Visit → open house → invite family
          </h2>
          <p className="mt-0.5 text-[12px] text-slate-500">
            Unique people at each step
            {isProduction ? ' · live traffic' : ' · demo sample'}.
          </p>
        </div>
        <p className="text-[12px] font-semibold text-slate-500 tabular-nums">
          Overall conversion{' '}
          <span className="text-slate-900">{overall}</span>
        </p>
      </div>

      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map((step, index) => (
          <li key={step.id} className="relative">
            {index > 0 && (
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 sm:absolute sm:-left-1 sm:top-5 sm:mb-0 sm:-translate-x-full sm:pr-1">
                <ArrowRight className="hidden h-3.5 w-3.5 sm:inline" />
                {step.dropOffFromPrevious != null && !notTracked(index) && !notTracked(index - 1) ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                    −{step.dropOffFromPrevious}% drop
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">n/a</span>
                )}
              </div>
            )}
            <div className="rounded-2xl border border-slate-200/80 bg-[#F5F5F7] px-3.5 py-3.5">
              <p className="text-[11px] font-semibold text-slate-400">
                Step {index + 1}
              </p>
              <p className="mt-1 text-[14px] font-bold leading-snug text-slate-900">{step.label}</p>
              {notTracked(index) ? (
                <p className="mt-2 text-[20px] font-bold leading-none tracking-tight text-slate-400">
                  Not tracked yet
                </p>
              ) : (
                <p className="mt-2 text-[28px] font-bold tabular-nums tracking-tight text-slate-900 leading-none">
                  {Number(step.count || 0).toLocaleString()}
                </p>
              )}
              <p className="mt-2 text-[11px] leading-snug text-slate-500">{step.detail}</p>
              {index > 0 && step.conversionFromPrevious != null && !notTracked(index - 1) ? (
                <p className="mt-2 text-[11px] font-semibold text-emerald-700">
                  {step.conversionFromPrevious}% of previous step
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
