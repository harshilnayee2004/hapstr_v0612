import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  buildPriceSimulationRows,
  formatCurrency,
  formatPct,
} from '@/lib/sellerAffordabilityCalc';
import { estimateMonthlyInsurance } from '@/lib/buyingCostCalc';
import { PINK, INK, STICKY_BAR } from './SellerCalcShell';

export default function SellerCalcPriceStep({ market, inputs, update, onRestart, onContinue }) {
  const [customPrice, setCustomPrice] = useState(inputs.askingPrice);
  const rows = useMemo(
    () => buildPriceSimulationRows(inputs, undefined, market),
    [inputs, market],
  );

  const applyPrice = (askingPrice) => {
    update({
      askingPrice,
      homeInsurance: inputs.homeInsuranceLocked
        ? inputs.homeInsurance
        : estimateMonthlyInsurance(askingPrice),
    });
    setCustomPrice(askingPrice);
  };

  return (
    <div className="space-y-6">
      <header>
        <h2
          className="text-xl/[1.2] font-semibold tracking-tight sm:text-[28px]/[1.2]"
          style={{ color: INK }}
        >
          Simulate different asking prices
        </h2>
        <p className="mt-2 max-w-2xl text-sm/[1.5] text-[#5B6577] sm:text-base/[1.5]">
          Compare how price moves change monthly payment, required income, and the share of
          local households above that income bar.
        </p>
      </header>

      {(() => {
        const base = rows.find((r) => r.isBase) || rows.find((r) => r.delta === 0);
        if (!base) return null;
        return (
          <section aria-label="Result at your asking price" className="ds-enter rounded-2xl border border-[#E4DCD2] bg-white p-6 shadow-[0_8px_24px_-16px_rgba(26,26,46,0.25)] sm:p-8">
            <p className="text-xs/[1.5] font-semibold uppercase tracking-[0.12em] text-[#64748B]">At {formatCurrency(base.askingPrice)}</p>
            <p className="mt-2 text-[40px]/[1.2] font-semibold tracking-tight tabular-nums text-[#1A1A2E]">{formatPct(base.abovePct, 1)}</p>
            <p className="mt-2 text-base/[1.5] text-[#475569]">of local households earn enough to buy your home ({base.aboveCount.toLocaleString()} households).</p>
            <dl className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#FAF7F2] p-4"><dt className="text-xs/[1.5] font-semibold text-[#5B6577]">Buyer’s monthly cost</dt><dd className="mt-1 text-xl/[1.2] font-semibold tabular-nums text-[#1A1A2E]">{formatCurrency(base.monthlyHousing)}</dd></div>
              <div className="rounded-xl bg-[#FAF7F2] p-4"><dt className="text-xs/[1.5] font-semibold text-[#5B6577]">Income needed</dt><dd className="mt-1 text-xl/[1.2] font-semibold tabular-nums text-[#1A1A2E]">{formatCurrency(base.requiredAnnualIncome)}</dd></div>
            </dl>
            <p className="mt-4 text-sm/[1.5] text-[#64748B]">Tip: tap any price in the table below to see how the buyer pool changes.</p>
          </section>
        );
      })()}

      <div className="flex flex-col gap-3 rounded-2xl border border-[#E4DCD2] bg-white p-5 sm:flex-row sm:items-end">
        <label className="block flex-1">
          <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
            Try a custom asking price
          </span>
          <div className="mt-1.5 flex items-center rounded-xl border border-[#E4DCD2] px-3 focus-within:ring-2 focus-within:ring-[#1A1A2E]/10">
            <span className="text-sm/[1.5] font-semibold text-[#5B6577]">$</span>
            <input
              type="number"
              value={customPrice}
              onChange={(e) => setCustomPrice(Number(e.target.value) || 0)}
              className="w-full bg-transparent py-2.5 text-sm/[1.5] font-semibold focus:outline-none"
            />
          </div>
        </label>
        <button
          type="button"
          onClick={() => applyPrice(customPrice)}
          className="rounded-full px-6 py-3 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
          style={{ background: INK }}
        >
          Apply as base
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm/[1.5]">
            <thead className="bg-[#FAF7F2] text-xs/[1.5] uppercase tracking-wider text-[#5B6577]">
              <tr>
                <th className="px-5 py-3 font-semibold">Asking vs base</th>
                <th className="px-3 py-3 font-semibold">Asking price</th>
                <th className="px-3 py-3 font-semibold">Est. monthly</th>
                <th className="px-3 py-3 font-semibold">Income needed</th>
                <th className="px-3 py-3 font-semibold">Households</th>
                <th className="px-5 py-3 font-semibold">% of area</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.delta}
                  className="border-t border-[#EEE8DF]"
                  style={
                    row.isBase
                      ? { background: 'rgba(26,26,46,0.04)' }
                      : undefined
                  }
                >
                  <td className="px-5 py-3.5 font-semibold text-slate-800">
                    {row.delta === 0 ? (
                      <span style={{ color: PINK }}>Current base</span>
                    ) : (
                      <span>
                        {row.delta > 0 ? '+' : ''}
                        {row.delta}%
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3.5">
                    <button
                      type="button"
                      onClick={() => applyPrice(row.askingPrice)}
                      className="font-semibold tabular-nums text-slate-900 underline-offset-2 hover:underline"
                    >
                      {formatCurrency(row.askingPrice)}
                    </button>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700">
                    {formatCurrency(row.monthlyHousing)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700">
                    {formatCurrency(row.requiredAnnualIncome)}
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-slate-700">
                    {row.aboveCount.toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, row.abovePct)}%`,
                            background: PINK,
                          }}
                        />
                      </div>
                      <span className="font-semibold tabular-nums text-slate-800">
                        {formatPct(row.abovePct, 1)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E4DCD2] bg-white px-5 py-4 text-xs/[1.5] text-[#5B6577]">
        Estimates assume a {formatPct(inputs.downPaymentPct, 0)} down payment,{' '}
        {formatPct(inputs.mortgageRate, 2)} rate, and {formatPct(inputs.housingIncomeRatio, 0)}{' '}
        housing-to-income ratio. Lower prices expand the income-qualified pool; they do not
        guarantee more offers.
      </div>

      <div className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 ${STICKY_BAR}`}>
        {onContinue ? (
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center justify-center gap-2 rounded-full px-8 py-3.5 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 shadow-lg"
            style={{ background: INK }}
          >
            Next: sell it yourself?
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onRestart}
          className="rounded-full border border-[#E4DCD2] bg-white px-6 py-3 text-sm/[1.5] font-semibold text-slate-700 hover:bg-[#FAF7F2]"
        >
          Start over with a new address
        </button>
      </div>
    </div>
  );
}
