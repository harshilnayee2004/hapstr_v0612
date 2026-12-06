import { ArrowRight, Home, Users, LineChart } from 'lucide-react';
import { PINK, INK } from './SellerCalcShell';

export default function SellerCalcHero({ onStart }) {
  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-white/70 bg-white/70 px-6 py-14 shadow-[0_30px_80px_-40px_rgba(26,26,46,0.35)] backdrop-blur sm:px-12 sm:py-20">
      <div
        className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full opacity-60 blur-3xl"
        style={{ background: 'rgba(255,61,139,0.25)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full opacity-50 blur-3xl"
        style={{ background: 'rgba(14,165,233,0.18)' }}
      />

      <div className="relative mx-auto max-w-3xl text-center">
        <p
          className="text-xs font-bold uppercase tracking-[0.22em]"
          style={{ color: PINK }}
        >
          HapSTR · Seller Pricing
        </p>
        <h1
          className="mt-4 text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl md:text-6xl"
          style={{ fontFamily: "'Lora', serif", color: INK }}
        >
          HapSTR
        </h1>
        <p
          className="mt-3 text-2xl font-semibold tracking-tight text-slate-800 sm:text-3xl"
          style={{ fontFamily: "'Lora', serif" }}
        >
          How many buyers can actually afford your asking price?
        </p>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-500 sm:text-lg">
          Connect local sold prices, mortgage payments, and neighborhood income —
          so you price for real purchasing power, not just comps.
        </p>

        <button
          type="button"
          onClick={onStart}
          className="mt-9 inline-flex items-center gap-2 rounded-full px-8 py-4 text-base font-bold text-white shadow-lg transition hover:brightness-110"
          style={{ background: `linear-gradient(95deg, #ff5a7a, ${PINK})` }}
        >
          Start with your address
          <ArrowRight className="h-5 w-5" />
        </button>

        <div className="mt-12 grid gap-4 text-left sm:grid-cols-3">
          {[
            { icon: Home, title: 'Local comps', body: 'Average & median sold prices nearby' },
            { icon: LineChart, title: 'True payment', body: 'Mortgage, tax, insurance & HOA' },
            { icon: Users, title: 'Buyer reach', body: 'Households above the income bar' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-slate-100 bg-white/80 p-4">
              <Icon className="h-5 w-5" style={{ color: PINK }} />
              <p className="mt-2 text-sm font-bold text-slate-900">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
