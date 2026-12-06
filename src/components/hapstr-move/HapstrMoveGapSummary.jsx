import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { monthlyPayment, parseCurrency, formatCurrency } from '@/lib/hapstrMoveCalc';

export default function HapstrMoveGapSummary({ data, onNext, onBack }) {
  const targetPrice = parseCurrency(data.priceMax) || parseCurrency(data.priceMin);
  const downPayment = parseCurrency(data.downPayment);
  const loan = Math.max(targetPrice - downPayment, 0);
  const newRate = Number(data.newRate) || 6.9;
  const newPayment = monthlyPayment(loan, newRate);
  const currentPayment = parseCurrency(data.currentPayment);
  const gap = Math.round(newPayment - currentPayment);
  const gapUp = gap >= 0;

  useEffect(() => {
    base44.analytics.track({
      eventName: 'move_gap_viewed',
      properties: {
        current_payment: currentPayment,
        target_price: targetPrice,
        down_payment: downPayment,
        assumed_new_rate: newRate,
        estimated_new_payment: Math.round(newPayment),
        move_gap: gap,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
          Here's how a move would compare.
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Your current payment versus an estimated payment on your next home.
        </p>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3">
        <div className="rounded-2xl border border-slate-200 p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Now</p>
          <p className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900">{formatCurrency(currentPayment)}/mo</p>
          <p className="mt-1 text-xs text-slate-400">Your current mortgage payment</p>
        </div>
        <div className="flex items-center justify-center">
          <span className="text-xs font-bold text-slate-400">VS.</span>
        </div>
        <div className="rounded-2xl border-2 p-5 text-center" style={{ borderColor: '#ff0a54' }}>
          <p className="text-xs font-bold uppercase tracking-wider text-pink-600">After</p>
          <p className="mt-2 text-2xl md:text-3xl font-extrabold text-slate-900">{formatCurrency(newPayment)}/mo</p>
          <p className="mt-1 text-xs text-slate-400">Estimated next-home payment at {newRate}%</p>
        </div>
      </div>

      <div className="rounded-2xl p-6 text-center text-white" style={{ background: 'linear-gradient(135deg, #ff5a5f, #ff0a54)' }}>
        <p className="text-xs font-bold uppercase tracking-wider text-white/80">Your move gap</p>
        <p className="mt-1 text-4xl font-extrabold">{gapUp ? '+' : ''}{formatCurrency(gap)}/mo</p>
        <p className="mt-3 text-sm text-white/85 leading-relaxed max-w-md mx-auto">
          Moving into a {formatCurrency(targetPrice)} home could {gapUp ? 'increase' : 'decrease'} your monthly payment by about {formatCurrency(Math.abs(gap))}.
        </p>
      </div>

      <p className="text-xs text-slate-400 text-center">
        {gap < 0 ? "Great — here are home owners who provide additional discounts in your area" : 'Next: Explore ways to potentially reduce the gap'}
      </p>

      <div className="flex gap-3">
        <button onClick={onBack} className="flex-1 py-3.5 rounded-xl text-sm font-bold border border-slate-200 text-slate-600 hover:bg-slate-50">Back</button>
        <button
          onClick={onNext}
          className="flex-[2] py-3.5 rounded-xl text-sm font-bold text-white shadow-lg hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2"
          style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}
        >
          See how I could reduce the gap
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}