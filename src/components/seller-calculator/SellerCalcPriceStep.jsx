import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  buildPriceSimulationRows,
  formatCurrency,
  formatPct,
} from '@/lib/sellerAffordabilityCalc';
import { estimateMonthlyInsurance } from '@/lib/buyingCostCalc';
import { PINK, INK } from './SellerCalcShell';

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
          className="text-2xl font-bold tracking-tight sm:text-3xl"
          style={{ fontFamily: "'Lora', serif", color: INK }}
        >
          Simulate different asking prices
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-500 sm:text-base">
          Compare how price moves change monthly payment, required income, and the share of
          local households above that income bar.
        </p>
      </header>

      <div className="flex flex-col gap-3 rounded-3xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-end">
        <label className="block flex-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Try a custom asking price
          </span>
          <div className="mt-1.5 flex items-center rounded-xl border border-slate-200 px-3 focus-within:ring-2 focus-within:ring-pink-200">
            <span className="text-sm font-semibold text-slate-400">$</span>
            <input
              type="number"
              value={customPrice}
              onChange={(e) => setCustomPrice(Number(e.target.value) || 0)}
              className="w-full bg-transparent py-2.5 text-sm font-semibold focus:outline-none"
            />
          </div>
        </label>
        <button
          type="button"
          onClick={() => applyPrice(customPrice)}
          className="rounded-full px-6 py-3 text-sm font-bold text-white"
          style={{ background: PINK }}
        >
          Apply as base
        </button>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-bold">Asking vs base</th>
                <th className="px-3 py-3 font-bold">Asking price</th>
                <th className="px-3 py-3 font-bold">Est. monthly</th>
                <th className="px-3 py-3 font-bold">Income needed</th>
                <th className="px-3 py-3 font-bold">Households</th>
                <th className="px-5 py-3 font-bold">% of area</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.delta}
                  className="border-t border-slate-100"
                  style={
                    row.isBase
                      ? { background: 'rgba(255,61,139,0.06)' }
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

      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 text-xs leading-relaxed text-slate-500">
        Estimates assume a {formatPct(inputs.downPaymentPct, 0)} down payment,{' '}
        {formatPct(inputs.mortgageRate, 2)} rate, and {formatPct(inputs.housingIncomeRatio, 0)}{' '}
        housing-to-income ratio. Lower prices expand the income-qualified pool; they do not
        guarantee more offers.
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {onContinue ? (
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center justify-center gap-2 rounded-full px-8 py-3.5 text-sm font-bold text-white shadow-lg"
            style={{ background: `linear-gradient(95deg, #ff5a7a, ${PINK})` }}
          >
            Next: sell it yourself?
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onRestart}
          className="rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Start over with a new address
        </button>
      </div>
    </div>
  );
}
