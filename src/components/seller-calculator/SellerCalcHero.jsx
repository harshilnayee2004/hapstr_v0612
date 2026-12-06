import { ArrowRight, Home, Users, LineChart } from 'lucide-react';
import { INK } from './SellerCalcShell';

export default function SellerCalcHero({ onStart }) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white px-6 py-12 shadow-[0_24px_60px_-36px_rgba(26,26,46,0.35)] sm:px-12 sm:py-16">

      <div className="relative mx-auto max-w-3xl text-center">
        <p className="text-xs/[1.5] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
          Free seller pricing check
        </p>
        <h1
          className="mx-auto mt-4 max-w-2xl text-[28px]/[1.2] font-semibold tracking-tight sm:text-[40px]/[1.2]"
          style={{ color: INK, textWrap: 'balance' }}
        >
          How many buyers can actually afford your asking price?
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base/[1.5] text-[#475569]">
          We combine nearby sold prices, real monthly payments and local incomes, so you
          price for buying power, not just comps. Takes about 2 minutes.
        </p>

        <button
          type="button"
          onClick={onStart}
          className="mt-8 inline-flex h-14 items-center gap-2 rounded-full px-8 text-base/[1.5] font-semibold text-[#F6F1EA] shadow-[0_12px_28px_-12px_rgba(26,26,46,0.6)] transition duration-200 ease-out hover:bg-[#2A2A3C] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
          style={{ background: INK }}
        >
          Start with your address
          <ArrowRight className="h-5 w-5" />
        </button>

        <p className="mt-3 text-xs/[1.5] text-[#64748B]">No sign-up needed · Demo market data</p>

        <div className="mt-10 grid gap-3 text-left sm:grid-cols-3">
          {[
            { icon: Home, title: 'Local comps', body: 'Average & median sold prices nearby' },
            { icon: LineChart, title: 'True payment', body: 'Mortgage, tax, insurance & HOA' },
            { icon: Users, title: 'Buyer reach', body: 'Households above the income bar' },
          ].map(({ icon: Icon, title, body }, i) => (
            <div key={title} className="ds-enter ds-lift rounded-2xl border border-[#E4DCD2] bg-[#FAF7F2] p-4" style={{ '--ds-i': i + 1 }}>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white"><Icon className="h-5 w-5" style={{ color: INK }} aria-hidden /></span>
              <p className="mt-3 text-sm/[1.5] font-semibold text-[#1A1A2E]">{title}</p>
              <p className="mt-1 text-xs/[1.5] text-[#5B6577]">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
