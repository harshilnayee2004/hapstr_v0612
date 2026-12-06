import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Clock } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';

const PINK = '#ff0a54';

export default function HapstrMoveHero({ onStart }) {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <HapstrLogo height={28} variant="ink" to="/buyer-open-house" />
          <div className="flex items-center gap-3">
            <Link
              to="/buyer-open-house"
              className="hidden sm:inline-flex items-center px-4 py-2 rounded-full text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors">
              
              For Buyers
            </Link>
            <button
              onClick={onStart}
              className="inline-flex items-center px-4 py-2 rounded-full text-sm font-bold text-white shadow-sm hover:opacity-95 transition-opacity"
              style={{ background: `linear-gradient(90deg, #ff5a5f, ${PINK})` }}>
              
              Calculate My Move
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-white to-slate-50">
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-pink-200/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-20 w-96 h-96 rounded-full bg-indigo-200/30 blur-3xl" />

        <div className="relative max-w-5xl mx-auto px-6 py-20 md:py-28 text-center">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide"
            style={{ background: '#FFF0F5', color: '#f1134e' }}>
            
            <ShieldCheck className="w-3.5 h-3.5" /> HapSTR Move
          </span>

          <h1
            className="mt-6 text-4xl md:text-6xl font-extrabold leading-[1.05] tracking-tight"
            style={{ fontFamily: "'Lora', serif", color: '#1a1a2e' }}>
            
            Your mortgage may be<br className="hidden sm:block" /> keeping you from moving.
          </h1>

          <p className="mt-6 text-lg md:text-xl text-slate-500 max-w-2xl mx-auto leading-relaxed">
            See what it would actually take to move — and explore ways to reduce the gap between your
            current home and your next one.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={onStart}
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full text-base font-bold text-white shadow-xl hover:opacity-95 transition-opacity"
              style={{ background: `linear-gradient(90deg, #ff5a5f, ${PINK})` }}>
              
              Calculate My Move
              <ArrowRight className="w-5 h-5" />
            </button>
            <Link
              to="/buyer-open-house"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full text-base font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors">
              
              Explore Open House
            </Link>
          </div>

          <p className="mt-3 text-sm text-slate-400 inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Free · Takes about 1 minute · No credit check
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-100 py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <HapstrLogo height={24} variant="ink" to="/buyer-open-house" />
          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} HapSTR · Illustrative estimate — not a mortgage quote.
          </p>
        </div>
      </footer>
    </div>);

}