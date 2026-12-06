import { ArrowRight, Search } from 'lucide-react';

export default function HapstrMoveTransition({ onContinue }) {
  return (
    <div className="text-center py-8 space-y-5">
      <div
        className="w-14 h-14 mx-auto rounded-full flex items-center justify-center text-white shadow-lg"
        style={{ background: 'linear-gradient(135deg, #ff5a5f, #ff0a54)' }}>
        
        <Search className="w-7 h-7" />
      </div>

      <h2 className="text-2xl md:text-3xl font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
        We found 47 potential homes.
      </h2>
      <p className="text-slate-500 max-w-md mx-auto leading-relaxed">
        Based on your financial range, location, and the options you selected, here are homes that may fit your next move.
      </p>
      <p className="text-[10px] text-slate-400 hidden">Illustrative homes for this MVP</p>

      <button
        onClick={onContinue}
        className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full text-sm font-bold text-white shadow-lg hover:opacity-95 transition-opacity"
        style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}>
        See the listings
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>);

}