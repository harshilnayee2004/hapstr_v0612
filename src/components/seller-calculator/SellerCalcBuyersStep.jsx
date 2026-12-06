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
import { PINK, INK } from './SellerCalcShell';

export default function SellerCalcBuyersStep({ market, inputs, onContinue }) {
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
          className="text-2xl font-bold tracking-tight sm:text-3xl"
          style={{ fontFamily: "'Lora', serif", color: INK }}
        >
          Who can afford this property?
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-500 sm:text-base">
          Income-based estimate using ACS-style household income distribution for{' '}
          <span className="font-semibold text-slate-700">{market.label}</span>. This is{' '}
          <span className="font-semibold text-slate-700">not</span> the count of
          mortgage-qualified buyers.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Households in area
          </p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
            {market.totalHouseholds.toLocaleString()}
          </p>
        </div>
        <div className="rounded-3xl border border-pink-100 bg-gradient-to-br from-white to-rose-50 p-5 sm:col-span-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Above income threshold
          </p>
          <p className="mt-1 text-3xl font-bold tabular-nums" style={{ color: PINK }}>
            {reach.aboveCount.toLocaleString()}
            <span className="ml-2 text-lg font-semibold text-slate-500">
              ({formatPct(reach.abovePct, 1)})
            </span>
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Need roughly{' '}
            <span className="font-semibold text-slate-800">
              {formatCurrency(payment.requiredAnnualIncome)}
            </span>{' '}
            gross household income to keep housing ≤ {formatPct(inputs.housingIncomeRatio, 0)} of
            income at {formatCurrency(inputs.askingPrice)}.
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-slate-800">Household income distribution</p>
            <p className="text-xs text-slate-400">
              Highlighted brackets are at or above the estimated income threshold
            </p>
          </div>
          <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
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
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={50}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={(v) => `${v}%`}
                width={36}
              />
              <Tooltip
                formatter={(value) => [`${value}% of households`, 'Share']}
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #e2e8f0',
                  fontSize: 12,
                }}
              />
              <ReferenceLine y={0} stroke="#e2e8f0" />
              <Bar dataKey="pct" radius={[8, 8, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.label} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-900/80">
        Down payments from home equity, cash buyers, credit scores, and existing debt can expand or
        shrink the real buyer pool beyond this income screen. Treat this as a pricing compass, not a
        lead count.
      </div>

      <button
        type="button"
        onClick={onContinue}
        className="w-full rounded-full px-5 py-3.5 text-sm font-bold text-white sm:w-auto sm:px-10"
        style={{ background: `linear-gradient(95deg, #ff5a7a, ${PINK})` }}
      >
        Simulate different asking prices
      </button>
    </div>
  );
}
