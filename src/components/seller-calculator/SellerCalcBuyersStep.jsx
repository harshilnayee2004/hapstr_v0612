import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { bracketLabel } from '@/data/sellerMarketMock';
import {
  computeSellerHousingPayment,
  estimateHouseholdsAboveIncome,
  formatCurrency,
  formatPct,
} from '@/lib/sellerAffordabilityCalc';
import { PINK, INK, STICKY_BAR } from './SellerCalcShell';

export default function SellerCalcBuyersStep({ market, inputs, onContinue }) {
  const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const payment = useMemo(() => computeSellerHousingPayment(inputs), [inputs]);
  const reach = useMemo(
    () =>
      estimateHouseholdsAboveIncome(
        market.incomeBrackets,
        payment.requiredAnnualIncome,
        market.totalHouseholds,
      ),
    [market, payment.requiredAnnualIncome],
  );

  const chartData = useMemo(
    () =>
      market.incomeBrackets.map((b) => {
        const mid = b.max == null ? b.min * 1.25 : (b.min + b.max) / 2;
        const above = mid >= payment.requiredAnnualIncome;
        return {
          label: bracketLabel(b),
          pct: b.pct,
          fill: above ? PINK : '#cbd5e1',
          above,
        };
      }),
    [market.incomeBrackets, payment.requiredAnnualIncome],
  );

  return (
    <div className="space-y-6">
      <header>
        <h2
          className="text-xl/[1.2] font-semibold tracking-tight sm:text-[28px]/[1.2]"
          style={{ color: INK }}
        >
          Who can afford this property?
        </h2>
        <p className="mt-2 max-w-2xl text-sm/[1.5] text-[#5B6577] sm:text-base/[1.5]">
          Income-based estimate using ACS-style household income distribution for{' '}
          <span className="font-semibold text-slate-700">{market.label}</span>. This is{' '}
          <span className="font-semibold text-slate-700">not</span> the count of
          mortgage-qualified buyers.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E4DCD2] bg-white p-5">
          <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
            Households in area
          </p>
          <p className="mt-1 text-[28px]/[1.2] font-semibold tabular-nums text-slate-900">
            {market.totalHouseholds.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E4DCD2] bg-gradient-to-br from-white to-[#FAF7F2] p-5 sm:col-span-2">
          <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
            Above income threshold
          </p>
          <p className="mt-1 text-[28px]/[1.2] font-semibold tabular-nums" style={{ color: PINK }}>
            {reach.aboveCount.toLocaleString()}
            <span className="ml-2 text-xl/[1.2] font-semibold text-[#5B6577]">
              ({formatPct(reach.abovePct, 1)})
            </span>
          </p>
          <p className="mt-2 text-sm/[1.5] text-[#5B6577]">
            Need roughly{' '}
            <span className="font-semibold text-slate-800">
              {formatCurrency(payment.requiredAnnualIncome)}
            </span>{' '}
            gross household income to keep housing ≤ {formatPct(inputs.housingIncomeRatio, 0)} of
            income at {formatCurrency(inputs.askingPrice)}.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E4DCD2] bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-sm/[1.5] font-semibold text-slate-800">Household income distribution</p>
            <p className="text-xs/[1.5] text-[#5B6577]">
              Highlighted brackets are at or above the estimated income threshold
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PINK }} /> Can afford
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Below threshold
            </span>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 24 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#5B6577', fontFamily: 'inherit' }}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={50}
              />
              <YAxis
                tick={{ fontSize: 12, fill: '#5B6577', fontFamily: 'inherit' }}
                tickFormatter={(v) => `${v}%`}
                width={36}
              />
              <Tooltip
                formatter={(value) => [`${value}% of households`, 'Share']}
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #e2e8f0',
                  fontSize: 12,
                  fontFamily: 'inherit',
                }}
              />
              <ReferenceLine y={0} stroke="#e2e8f0" />
              <Bar dataKey="pct" radius={[6, 6, 0, 0]} isAnimationActive={!prefersReducedMotion} animationDuration={600} animationEasing="ease-out">
                {chartData.map((entry) => (
                  <Cell key={entry.label} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs/[1.5] text-amber-900/80">
        Down payments from home equity, cash buyers, credit scores, and existing debt can expand or
        shrink the real buyer pool beyond this income screen. Treat this as a pricing compass, not a
        lead count.
      </div>

      <div className={STICKY_BAR}>
        <button
          type="button"
          onClick={onContinue}
          className="w-full rounded-full px-5 py-3.5 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:w-auto sm:px-10"
          style={{ background: INK }}
        >
          Simulate different asking prices
        </button>
      </div>
    </div>
  );
}
