import { useState, useMemo, useEffect } from 'react';
import { Percent, Sparkles } from 'lucide-react';
import { MoneyField } from './HapstrMoveField';
import { monthlyPayment, parseCurrency, formatCurrency } from '@/lib/hapstrMoveCalc';

export default function HapstrMoveFinances({ data, update, onNext, onBack }) {
  const [adjusting, setAdjusting] = useState(false);
  const set = (k, v) => update({ [k]: v });

  const down = parseCurrency(data.downPayment);
  const priceMax = parseCurrency(data.priceMax);
  const rate = Number(data.newRate) || 0;

  const { estPayment, canCompute } = useMemo(() => {
    if (priceMax <= 0 || down < 0 || rate <= 0) return { estPayment: 0, canCompute: false };
    const loan = Math.max(priceMax - down, 0);
    return { estPayment: monthlyPayment(loan, rate), canCompute: true };
  }, [priceMax, down, rate]);

  // Persist the derived monthly payment so downstream steps / analytics have it.
  useEffect(() => {
    if (canCompute) update({ comfortablePayment: Math.round(estPayment) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estPayment, canCompute]);

  return (
    <div className="space-y-5">
      <div className="text-center">
        <h2 className="text-xl font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
          Let's understand your financial position.
        </h2>
        <p className="mt-1 text-sm text-slate-500">We'll use these numbers to find homes that may fit.</p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <MoneyField label="Remaining mortgage balance" placeholder="500,000" value={data.mortgageBalance} onChange={(v) => set('mortgageBalance', v)} />
        <MoneyField label="Current monthly mortgage payment" placeholder="4,000" value={data.currentPayment} onChange={(v) => set('currentPayment', v)} />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Current mortgage rate</label>
          <div className="relative">
            <Percent className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="number"
              step="0.1"
              min="0"
              max="15"
              value={data.currentRate ?? ''}
              onChange={(e) => set('currentRate', e.target.value)}
              placeholder="3.0"
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-pink-400 focus:ring-2 focus:ring-pink-100 outline-none text-sm text-slate-900"
            />
          </div>
        </div>
        <MoneyField label="Down payment for next home" placeholder="200,000" value={data.downPayment} onChange={(v) => set('downPayment', v)} />
      </div>

      <div>
        <label className="block text-sm font-semibold text-slate-700 mb-1.5">What price range are you considering for your next home?</label>
        <div className="grid grid-cols-2 gap-3">
          <MoneyField label="Minimum price" placeholder="900,000" value={data.priceMin} onChange={(v) => set('priceMin', v)} />
          <MoneyField label="Maximum price" placeholder="1,050,000" value={data.priceMax} onChange={(v) => set('priceMax', v)} />
        </div>
      </div>

      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
        <span className="text-sm text-slate-600">
          Assumed mortgage rate: <strong className="text-slate-900">{rate}%</strong>
        </span>
        <button type="button" onClick={() => setAdjusting((a) => !a)} className="text-xs font-semibold text-pink-600 hover:underline">
          {adjusting ? 'Done' : 'Adjust'}
        </button>
      </div>
      {adjusting && (
        <input
          type="number"
          step="0.05"
          min="0"
          max="15"
          value={rate}
          onChange={(e) => set('newRate', parseFloat(e.target.value) || 0)}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-pink-400 focus:ring-2 focus:ring-pink-100 outline-none text-sm text-slate-900"
        />
      )}

      <div>
        <div className="flex items-center gap-1.5 mb-1.5">
          <Sparkles className="w-3.5 h-3.5 text-pink-500" />
          <label className="block text-sm font-semibold text-slate-700">Estimated monthly payment</label>
        </div>
        {canCompute ? (
          <>
            <div className="px-4 py-4 rounded-xl border-2 border-pink-400 bg-pink-50 text-center">
              <p className="text-2xl font-extrabold" style={{ color: '#ff0a54' }}>{formatCurrency(estPayment)}/mo</p>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Based on a {formatCurrency(priceMax)} home, {formatCurrency(down)} down, and {rate}% assumed 30-year fixed rate.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Estimate only. Actual affordability depends on loan terms, taxes, insurance, HOA, lender approval, and other costs.
            </p>
          </>
        ) : (
          <p className="text-xs text-slate-400 px-4 py-3 rounded-xl border border-dashed border-slate-200">
            Enter your desired price range and down payment to see your estimated monthly payment.
          </p>
        )}
      </div>

      <p className="text-xs text-slate-400 text-center">Next: See how a move would compare</p>

      <div className="flex gap-3">
        <button onClick={onBack} className="flex-1 py-3.5 rounded-xl text-sm font-bold border border-slate-200 text-slate-600 hover:bg-slate-50">Back</button>
        <button
          onClick={onNext}
          disabled={!canCompute}
          className="flex-[2] py-3.5 rounded-xl text-sm font-bold text-white shadow-lg hover:opacity-95 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}