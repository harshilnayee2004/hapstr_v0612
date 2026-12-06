import { useMemo, useState } from 'react';
import { MapPin, Search, SlidersHorizontal } from 'lucide-react';
import {
  MARKET_PRESETS,
  generateComparables,
  resolveMarketFromAddress,
} from '@/data/sellerMarketMock';
import { formatCurrency } from '@/lib/sellerAffordabilityCalc';
import { PINK, INK } from './SellerCalcShell';

export default function SellerCalcAddressStep({ initial, onContinue }) {
  const [address, setAddress] = useState(initial?.address || '');
  const [presetId, setPresetId] = useState(initial?.market?.id || '');
  const [radiusMiles, setRadiusMiles] = useState(initial?.radiusMiles ?? 1);
  const [months, setMonths] = useState(initial?.months ?? 6);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(initial?.summary || null);

  const market = useMemo(() => {
    if (presetId) return MARKET_PRESETS.find((m) => m.id === presetId) || null;
    if (address.trim().length >= 4) return resolveMarketFromAddress(address);
    return null;
  }, [presetId, address]);

  const runPreview = () => {
    const resolved = market || resolveMarketFromAddress(address);
    if (!resolved && !address.trim()) {
      setError('Enter a property address or pick a neighborhood.');
      setPreview(null);
      return null;
    }
    const m = resolved || MARKET_PRESETS[0];
    const { comps, summary } = generateComparables(m, { radiusMiles, months, address });
    setPreview(summary);
    setError('');
    return { market: m, comps, summary };
  };

  const handleContinue = () => {
    const result = runPreview();
    if (!result) return;
    onContinue({
      address: address.trim() || result.market.label,
      market: result.market,
      comps: result.comps,
      summary: result.summary,
      radiusMiles,
      months,
    });
  };

  return (
    <div className="space-y-6">
      <header>
        <h2
          className="text-xl/[1.2] font-semibold tracking-tight sm:text-[28px]/[1.2]"
          style={{ color: INK }}
        >
          Enter your property address
        </h2>
        <p className="mt-2 max-w-2xl text-sm/[1.5] text-[#5B6577] sm:text-base/[1.5]">
          We’ll pull nearby comparable sales (illustrative demo data) and show average
          and median sold prices for the area you choose.
        </p>
      </header>

      <div className="rounded-2xl border border-[#E4DCD2] bg-white p-5 shadow-sm sm:p-7">
        <label className="block text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
          Property address
        </label>
        <div className="relative mt-2">
          <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B6577]" />
          <input
            type="text"
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setPresetId('');
              setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                runPreview();
              }
            }}
            placeholder="e.g. 2148 Valencia St, San Francisco, CA"
            className="w-full rounded-2xl border border-[#E4DCD2] bg-[#FAF7F2]/80 py-3.5 pl-10 pr-4 text-sm/[1.5] font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#1A1A2E]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A1A2E]/10"
          />
        </div>

        <p className="mt-4 text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
          Or pick a demo neighborhood
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {MARKET_PRESETS.map((m) => {
            const active = presetId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setPresetId(m.id);
                  setAddress(m.label);
                  setError('');
                }}
                className="rounded-full border px-3 py-1.5 text-xs/[1.5] font-semibold transition"
                style={{
                  borderColor: active ? PINK : '#e2e8f0',
                  background: active ? 'rgba(26,26,46,0.06)' : '#fff',
                  color: active ? PINK : '#475569',
                }}
              >
                {m.city}, {m.state}
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid gap-4 rounded-2xl border border-[#EEE8DF] bg-[#FAF7F2]/70 p-4 sm:grid-cols-2">
          <div className="flex items-start gap-2 sm:col-span-2">
            <SlidersHorizontal className="mt-0.5 h-4 w-4 text-[#5B6577]" />
            <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
              Comparison radius & timeframe
            </p>
          </div>
          <label className="block">
            <span className="text-xs/[1.5] font-semibold text-slate-600">
              Radius · {radiusMiles.toFixed(1)} mi
            </span>
            <input
              type="range"
              min={0.5}
              max={5}
              step={0.5}
              value={radiusMiles}
              onChange={(e) => setRadiusMiles(Number(e.target.value))}
              className="mt-2 w-full accent-[#1A1A2E]"
            />
          </label>
          <label className="block">
            <span className="text-xs/[1.5] font-semibold text-slate-600">
              Timeframe · {months} months
            </span>
            <input
              type="range"
              min={3}
              max={18}
              step={3}
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="mt-2 w-full accent-[#1A1A2E]"
            />
          </label>
        </div>

        {error ? <p className="mt-3 text-sm/[1.5] font-medium text-rose-600">{error}</p> : null}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={runPreview}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[#E4DCD2] bg-white px-5 py-3 text-sm/[1.5] font-semibold text-slate-700 hover:bg-[#FAF7F2]"
          >
            <Search className="h-4 w-4" />
            Preview comps
          </button>
          <button
            type="button"
            onClick={handleContinue}
            className="inline-flex flex-1 items-center justify-center rounded-full px-5 py-3 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
            style={{ background: INK }}
          >
            Continue with this market
          </button>
        </div>
      </div>

      {preview ? (
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            { label: 'Avg sold', value: formatCurrency(preview.avgSold), primary: true },
            { label: 'Median sold', value: formatCurrency(preview.medianSold) },
            { label: 'Comps', value: String(preview.count) },
            { label: 'Period', value: preview.periodLabel },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#E4DCD2] bg-white p-4"
              style={stat.primary ? { boxShadow: '0 12px 30px -18px rgba(26,26,46,0.25)' } : undefined}
            >
              <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
                {stat.label}
              </p>
              <p
                className="mt-1 text-xl/[1.2] font-semibold tabular-nums"
                style={{ color: stat.primary ? PINK : INK }}
              >
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
