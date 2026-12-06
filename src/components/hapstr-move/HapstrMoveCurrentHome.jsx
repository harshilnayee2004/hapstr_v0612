import { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { MoneyField, TextField } from './HapstrMoveField';
import { parseCurrency, formatCurrency } from '@/lib/hapstrMoveCalc';

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-slate-200 focus:border-pink-400 focus:ring-2 focus:ring-pink-100 outline-none text-sm text-slate-900';
const PROPERTY_TYPES = ['Single Family', 'Condo', 'Townhouse', 'Multi-Family', 'Other'];

export default function HapstrMoveCurrentHome({ data, update, onNext, onBack }) {
  const [comparing, setComparing] = useState(false);
  const [form, setForm] = useState({ zip: '', beds: '', baths: '', sqft: '', type: '', yearBuilt: '' });
  const [result, setResult] = useState(null);
  const set = (k, v) => update({ [k]: v });

  function runCompare() {
    const estimate = parseCurrency(data.currentValue);
    if (!estimate) { setResult(null); return; }
    // Illustrative demo range derived from the user's own estimate.
    const low = Math.round(estimate * 0.92);
    const high = Math.round(estimate * 0.98);
    setResult({ low, high });
  }

  return (
    <div className="space-y-5">
      <div className="text-center">
        <h2 className="text-xl font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
          What do you think your home could sell for today?
        </h2>
        <p className="mt-1 text-sm text-slate-500">A rough estimate is fine — we'll use it to understand your equity.</p>
      </div>

      <MoneyField
        label="Estimated selling price"
        placeholder="1,300,000"
        value={data.currentValue}
        onChange={(v) => set('currentValue', v)}
      />

      <TextField
        label="Where is your current home?"
        icon={MapPin}
        placeholder="San Francisco, CA or 94110"
        value={data.currentLocation}
        onChange={(v) => set('currentLocation', v)}
        hint="A city or ZIP code is enough — no full address needed."
      />

      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <button
          type="button"
          onClick={() => setComparing((c) => !c)}
          className="w-full flex items-center justify-between px-4 py-3 text-left"
        >
          <span className="text-sm font-semibold text-slate-700 pr-2">
            Want to compare your estimate with the local market?
          </span>
          <span className="text-xs font-bold text-pink-600 inline-flex items-center gap-1 shrink-0">
            {comparing ? 'Hide' : (<><Plus className="w-3.5 h-3.5" /> Compare my estimate</>)}
          </span>
        </button>
        {comparing && (
          <div className="px-4 pb-4 space-y-3 border-t border-slate-100 pt-3">
            <div className="grid grid-cols-2 gap-3">
              <input placeholder="ZIP code" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} className={inputCls} />
              <input placeholder="Bedrooms" inputMode="numeric" value={form.beds} onChange={(e) => setForm({ ...form, beds: e.target.value })} className={inputCls} />
              <input placeholder="Bathrooms" inputMode="numeric" value={form.baths} onChange={(e) => setForm({ ...form, baths: e.target.value })} className={inputCls} />
              <input placeholder="Approx. sq ft" inputMode="numeric" value={form.sqft} onChange={(e) => setForm({ ...form, sqft: e.target.value })} className={inputCls} />
              <input placeholder="Property type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} list="move-prop-types" className={inputCls} />
              <datalist id="move-prop-types">{PROPERTY_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
              <input placeholder="Year built (optional)" inputMode="numeric" value={form.yearBuilt} onChange={(e) => setForm({ ...form, yearBuilt: e.target.value })} className={inputCls} />
            </div>
            <button
              type="button"
              onClick={runCompare}
              className="w-full py-2.5 rounded-xl text-sm font-bold text-white"
              style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}
            >
              Compare With Similar Homes
            </button>
            {result && (
              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                <p className="text-sm text-slate-700">Your estimate: <strong className="text-slate-900">{formatCurrency(data.currentValue)}</strong></p>
                <p className="text-sm text-slate-700 mt-0.5">Illustrative market range: <strong className="text-slate-900">{formatCurrency(result.low)} – {formatCurrency(result.high)}</strong></p>
                <p className="text-[10px] text-slate-400 mt-1">Illustrative estimate for this MVP — not an appraisal.</p>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-slate-400 text-center">Next: Understand your financial position</p>

      <div className="flex gap-3">
        {onBack && (
          <button onClick={onBack} className="flex-1 py-3.5 rounded-xl text-sm font-bold border border-slate-200 text-slate-600 hover:bg-slate-50">Back</button>
        )}
        <button
          onClick={onNext}
          disabled={!parseCurrency(data.currentValue)}
          className="flex-[2] py-3.5 rounded-xl text-sm font-bold text-white shadow-lg hover:opacity-95 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}