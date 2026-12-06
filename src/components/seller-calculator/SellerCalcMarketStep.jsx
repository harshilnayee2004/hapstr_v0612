import { formatCurrency, formatPct } from '@/lib/sellerAffordabilityCalc';
import { PINK, INK } from './SellerCalcShell';

export default function SellerCalcMarketStep({ address, market, summary, comps, onContinue }) {
  const topComps = (comps || []).slice(0, 6);

  return (
    <div className="space-y-6">
      <header>
        <h2
          className="text-2xl font-bold tracking-tight sm:text-3xl"
          style={{ fontFamily: "'Lora', serif", color: INK }}
        >
          Understand the local market
        </h2>
        <p className="mt-2 text-sm text-slate-500 sm:text-base">
          <span className="font-semibold text-slate-700">{address}</span>
          {' · '}
          {summary.radiusMiles} mi radius · {summary.periodLabel}
        </p>
      </header>

      <div className="relative overflow-hidden rounded-[1.75rem] border border-pink-100 bg-gradient-to-br from-white via-white to-rose-50 p-6 sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
          Primary anchor · Average sold price
        </p>
        <p
          className="mt-2 text-5xl font-bold tracking-tight tabular-nums sm:text-6xl"
          style={{ fontFamily: "'Lora', serif", color: PINK }}
        >
          {formatCurrency(summary.avgSold)}
        </p>
        <p className="mt-3 max-w-lg text-sm text-slate-500">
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
          <div key={stat.label} className="rounded-2xl border border-slate-200/80 bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {stat.label}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white">
        <div className="border-b border-slate-100 px-5 py-3">
          <p className="text-sm font-bold text-slate-800">Recent comparable sales</p>
          <p className="text-xs text-slate-400">Illustrative demo comps — replace with live MLS data later</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-bold">Address</th>
                <th className="px-3 py-3 font-bold">Sold</th>
                <th className="px-3 py-3 font-bold">Date</th>
                <th className="px-3 py-3 font-bold">Beds/Baths</th>
                <th className="px-3 py-3 font-bold">DOM</th>
                <th className="px-5 py-3 font-bold">Dist</th>
              </tr>
            </thead>
            <tbody>
              {topComps.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="px-5 py-3 font-medium text-slate-800">{c.address}</td>
                  <td className="px-3 py-3 font-semibold tabular-nums">{formatCurrency(c.soldPrice)}</td>
                  <td className="px-3 py-3 text-slate-500">{c.soldDate}</td>
                  <td className="px-3 py-3 text-slate-500">
                    {c.beds}/{c.baths}
                  </td>
                  <td className="px-3 py-3 tabular-nums text-slate-500">{c.dom}</td>
                  <td className="px-5 py-3 tabular-nums text-slate-500">{c.distanceMiles} mi</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <button
        type="button"
        onClick={onContinue}
        className="w-full rounded-full px-5 py-3.5 text-sm font-bold text-white sm:w-auto sm:px-10"
        style={{ background: `linear-gradient(95deg, #ff5a7a, ${PINK})` }}
      >
        Calculate buyer affordability
      </button>
    </div>
  );
}
