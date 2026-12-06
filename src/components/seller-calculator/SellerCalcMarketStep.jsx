import { formatCurrency, formatPct } from '@/lib/sellerAffordabilityCalc';
import { PINK, INK, STICKY_BAR } from './SellerCalcShell';

export default function SellerCalcMarketStep({ address, market, summary, comps, onContinue }) {
  const topComps = (comps || []).slice(0, 6);

  return (
    <div className="space-y-6">
      <header>
        <h2
          className="text-xl/[1.2] font-semibold tracking-tight sm:text-[28px]/[1.2]"
          style={{ color: INK }}
        >
          Understand the local market
        </h2>
        <p className="mt-2 text-sm/[1.5] text-[#5B6577] sm:text-base/[1.5]">
          <span className="font-semibold text-slate-700">{address}</span>
          {' · '}
          {summary.radiusMiles} mi radius · {summary.periodLabel}
        </p>
      </header>

      <div className="relative overflow-hidden rounded-2xl border border-[#E4DCD2] bg-gradient-to-br from-white via-white to-[#FAF7F2] p-6 sm:p-8">
        <p className="text-xs/[1.5] font-semibold uppercase tracking-[0.18em] text-[#5B6577]">
          Primary anchor · Average sold price
        </p>
        <p
          className="mt-2 text-[40px]/[1.2] font-semibold tracking-tight tabular-nums sm:text-[40px]/[1.2]"
          style={{ color: PINK }}
        >
          {formatCurrency(summary.avgSold)}
        </p>
        <p className="mt-3 max-w-lg text-sm/[1.5] text-[#5B6577]">
          We’ll use this as the starting asking-price benchmark. Median sold is{' '}
          <span className="font-semibold text-slate-700">{formatCurrency(summary.medianSold)}</span>.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Homes sold', value: summary.count },
          { label: 'Avg days on market', value: summary.avgDom },
          { label: '30-yr mortgage rate', value: formatPct(summary.mortgageRate, 2) },
          { label: 'Area tax rate', value: formatPct(market.propertyTaxRate, 2) },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-[#E4DCD2] bg-white p-4">
            <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
              {stat.label}
            </p>
            <p className="mt-1 text-xl/[1.2] font-semibold tabular-nums text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white">
        <div className="border-b border-[#EEE8DF] px-5 py-3">
          <p className="text-sm/[1.5] font-semibold text-slate-800">Recent comparable sales</p>
          <p className="text-xs/[1.5] text-[#5B6577]">Illustrative demo comps — replace with live MLS data later</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm/[1.5]">
            <thead className="bg-[#FAF7F2] text-xs/[1.5] uppercase tracking-wider text-[#5B6577]">
              <tr>
                <th className="px-5 py-3 font-semibold">Address</th>
                <th className="px-3 py-3 font-semibold">Sold</th>
                <th className="px-3 py-3 font-semibold">Date</th>
                <th className="px-3 py-3 font-semibold">Beds/Baths</th>
                <th className="px-3 py-3 font-semibold">DOM</th>
                <th className="px-5 py-3 font-semibold">Dist</th>
              </tr>
            </thead>
            <tbody>
              {topComps.map((c) => (
                <tr key={c.id} className="border-t border-[#EEE8DF]">
                  <td className="px-5 py-3 font-medium text-slate-800">{c.address}</td>
                  <td className="px-3 py-3 font-semibold tabular-nums">{formatCurrency(c.soldPrice)}</td>
                  <td className="px-3 py-3 text-[#5B6577]">{c.soldDate}</td>
                  <td className="px-3 py-3 text-[#5B6577]">
                    {c.beds}/{c.baths}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-[#5B6577]">{c.dom}</td>
                  <td className="px-5 py-3 tabular-nums text-[#5B6577]">{c.distanceMiles} mi</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={STICKY_BAR}>
        <button
          type="button"
          onClick={onContinue}
          className="w-full rounded-full px-5 py-3.5 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:w-auto sm:px-10"
          style={{ background: INK }}
        >
          Calculate buyer affordability
        </button>
      </div>
    </div>
  );
}
