import { HandCoins, Tag, MapPinned, CalendarClock, Banknote, Landmark, Sparkles, ArrowRight, Check } from 'lucide-react';
import { STRATEGIES } from '@/lib/hapstrMoveListings';

const ICONS = {
  seller_incentives: HandCoins,
  lower_price: Tag,
  expand_search: MapPinned,
  flexible_terms: CalendarClock,
  seller_financing: Banknote,
  assumable_mortgage: Landmark,
  other_ways: Sparkles
};

export default function HapstrMoveOptions({ data, update, onNext, onBack }) {
  const selected = data.strategies || [];

  const toggle = (id) => {
    const next = selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id];
    update({ strategies: next });
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h2 className="text-xl font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
          What would you be willing to consider to make your move work?
        </h2>
        <p className="mt-1 text-sm text-slate-500">Our homeowners offer the following benefits to their buyers:


        </p>
      </div>

      <div className="space-y-3">
        {STRATEGIES.map((s) => {
          const isOn = selected.includes(s.id);
          const Icon = ICONS[s.id] || Sparkles;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => toggle(s.id)}
              className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3 ${
              isOn ? 'border-pink-500 bg-pink-50' : 'border-slate-200 hover:border-slate-300 bg-white'}`
              }>
              
              <span
                className={`mt-0.5 w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isOn ? 'bg-pink-500 text-white' : 'bg-slate-100 text-slate-500'}`
                }>
                
                <Icon className="w-4 h-4" />
              </span>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{s.label}</span>
                  {isOn && <Check className="w-4 h-4 text-pink-600" />}
                </div>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{s.desc}</p>
              </div>
            </button>);

        })}
      </div>

      <p className="text-xs text-slate-400 text-center">Next: We'll show you homes that may fit</p>

      <div className="flex gap-3 pt-2">
        <button onClick={onBack} className="flex-1 py-3.5 rounded-xl text-sm font-bold border border-slate-200 text-slate-600 hover:bg-slate-50">Back</button>
        <button
          onClick={onNext}
          className="flex-[2] py-3.5 rounded-xl text-sm font-bold text-white shadow-lg hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2"
          style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}>
          
          Find homes that may fit
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>);

}