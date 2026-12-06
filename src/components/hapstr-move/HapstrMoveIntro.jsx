import { ArrowRight, Check } from 'lucide-react';

const POINTS = [
  'Your estimated move gap',
  'Your comfortable home-shopping range',
  'Options that may reduce the gap',
  'Matching homes based on your choices',
];

export default function HapstrMoveIntro({ onStart }) {
  return (
    <div className="text-center py-6">
      <h1 className="text-2xl md:text-3xl font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
        Find out what your next move could look like.
      </h1>
      <p className="mt-3 text-slate-500 max-w-md mx-auto leading-relaxed">
        We'll compare your current home, estimate your comfortable next-home range, explore ways to
        reduce the gap, and show you homes that may fit.
      </p>

      <ul className="mt-6 max-w-xs mx-auto space-y-2 text-left">
        {POINTS.map((p) => (
          <li key={p} className="flex items-center gap-2 text-sm text-slate-700">
            <span className="w-5 h-5 rounded-full bg-green-100 text-green-600 flex items-center justify-center shrink-0">
              <Check className="w-3 h-3" />
            </span>
            {p}
          </li>
        ))}
      </ul>

      <p className="mt-6 text-xs font-semibold text-slate-500">About 2 minutes · No account required</p>

      <button
        onClick={onStart}
        className="mt-4 inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-bold text-white shadow-lg hover:opacity-95 transition-opacity"
        style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}
      >
        Start My Move
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}