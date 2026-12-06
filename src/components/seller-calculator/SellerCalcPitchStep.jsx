import { ArrowRight, BadgePercent, Gift, CalendarDays, Handshake } from 'lucide-react';
import {
  estimateSellerCommissionSavings,
  formatCurrency,
  formatPct,
  DEFAULT_SELLER_COMMISSION_PCT,
} from '@/lib/sellerAffordabilityCalc';
import { PINK, INK } from './SellerCalcShell';

export default function SellerCalcPitchStep({
  askingPrice,
  commissionPct = DEFAULT_SELLER_COMMISSION_PCT,
  onContinue,
  onSkip,
}) {
  const { savings } = estimateSellerCommissionSavings(askingPrice, commissionPct);

  return (
    <div className="space-y-6">
      <header className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: PINK }}>
          You know your buyer pool
        </p>
        <h2
          className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl"
          style={{ fontFamily: "'Lora', serif", color: INK }}
        >
          Want to try selling yourself for a month before calling a realtor?
        </h2>
        <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
          At {formatCurrency(askingPrice)}, a typical seller-agent commission of{' '}
          <span className="font-semibold text-slate-900">{formatPct(commissionPct, 1)}</span> is about{' '}
          <span className="font-semibold" style={{ color: PINK }}>
            {formatCurrency(savings)}
          </span>
          . Instead of paying that to list with an agent right away, keep it — or turn it into a
          buyer concession that makes your home more affordable to the buyers you just identified.
        </p>
      </header>

      <div className="relative overflow-hidden rounded-[1.75rem] border border-pink-100 bg-gradient-to-br from-white via-white to-rose-50 p-6 sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
          Estimated seller-agent commission you could redirect
        </p>
        <p
          className="mt-2 text-5xl font-bold tracking-tight tabular-nums sm:text-6xl"
          style={{ fontFamily: "'Lora', serif", color: PINK }}
        >
          {formatCurrency(savings)}
        </p>
        <p className="mt-3 max-w-xl text-sm text-slate-500">
          That’s {formatPct(commissionPct, 1)} of your {formatCurrency(askingPrice)} asking price —
          money that can stay with you or become closing help, rate buydowns, or repair credits for
          buyers.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: CalendarDays,
            title: '30-day owner listing',
            body: 'Post yourself first. See real buyer interest before you hire representation.',
          },
          {
            icon: BadgePercent,
            title: 'Skip the seller fee (for now)',
            body: `Hold onto ~${formatPct(commissionPct, 1)} seller-side commission while you test the market.`,
          },
          {
            icon: Gift,
            title: 'Fund buyer concessions',
            body: 'Use that savings to sweeten the deal for income-qualified buyers in your area.',
          },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-2xl border border-slate-200/80 bg-white p-4">
            <Icon className="h-5 w-5" style={{ color: PINK }} />
            <p className="mt-2 text-sm font-bold text-slate-900">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{body}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-900/80">
        Illustrative only — commission rates vary by market and agreement. Some sales still involve a
        buyer’s agent. This is not legal or brokerage advice.
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center justify-center gap-2 rounded-full px-8 py-3.5 text-sm font-bold text-white shadow-lg"
          style={{ background: `linear-gradient(95deg, #ff5a7a, ${PINK})` }}
        >
          Yes — post my listing
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
        >
          <Handshake className="h-4 w-4" />
          Maybe later — I’ll talk to a realtor
        </button>
      </div>
    </div>
  );
}
