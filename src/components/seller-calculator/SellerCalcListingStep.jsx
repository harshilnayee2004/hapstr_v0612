import { useState } from 'react';
import { formatCurrency } from '@/lib/sellerAffordabilityCalc';
import { PINK, INK } from './SellerCalcShell';

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-200';

export default function SellerCalcListingStep({ initial, askingPrice, address, onContinue }) {
  const [form, setForm] = useState(() => ({
    address: initial?.address || address || '',
    askingPrice: initial?.askingPrice ?? askingPrice ?? 0,
    beds: initial?.beds ?? 3,
    baths: initial?.baths ?? 2,
    sqft: initial?.sqft ?? 1800,
    description:
      initial?.description ||
      'Owner-listed home. Priced with local comps and buyer affordability in mind.',
    photoUrl: initial?.photoUrl || '',
    concessionNote:
      initial?.concessionNote ||
      'Open to using seller-side commission savings toward buyer concessions.',
  }));
  const [error, setError] = useState('');

  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!String(form.address).trim()) {
      setError('Add your property address.');
      return;
    }
    if (!(Number(form.askingPrice) > 0)) {
      setError('Enter a valid asking price.');
      return;
    }
    setError('');
    onContinue({
      ...form,
      address: String(form.address).trim(),
      askingPrice: Number(form.askingPrice),
      beds: Number(form.beds) || 0,
      baths: Number(form.baths) || 0,
      sqft: Number(form.sqft) || 0,
      description: String(form.description).trim(),
      photoUrl: String(form.photoUrl).trim(),
      concessionNote: String(form.concessionNote).trim(),
    });
  };

  return (
    <div className="space-y-6">
      <header>
        <h2
          className="text-2xl font-bold tracking-tight sm:text-3xl"
          style={{ fontFamily: "'Lora', serif", color: INK }}
        >
          Post your listing
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-500 sm:text-base">
          Fill in the basics buyers need. You’ll confirm email and phone on the next screen so
          interested buyers can reach you.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7">
        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Property address
          </span>
          <input
            className={`${inputCls} mt-1.5`}
            value={form.address}
            onChange={(e) => update({ address: e.target.value })}
            placeholder="Street, city, state"
            required
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Asking price
            </span>
            <div className="mt-1.5 flex items-center rounded-xl border border-slate-200 px-3 focus-within:ring-2 focus-within:ring-pink-200">
              <span className="text-sm font-semibold text-slate-400">$</span>
              <input
                type="number"
                className="w-full bg-transparent py-2.5 text-sm font-semibold focus:outline-none"
                value={form.askingPrice}
                onChange={(e) => update({ askingPrice: Number(e.target.value) || 0 })}
                required
              />
            </div>
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Photo URL (optional)
            </span>
            <input
              className={`${inputCls} mt-1.5`}
              value={form.photoUrl}
              onChange={(e) => update({ photoUrl: e.target.value })}
              placeholder="https://…"
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { key: 'beds', label: 'Beds' },
            { key: 'baths', label: 'Baths' },
            { key: 'sqft', label: 'Sq ft' },
          ].map(({ key, label }) => (
            <label key={key} className="block">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {label}
              </span>
              <input
                type="number"
                className={`${inputCls} mt-1.5`}
                value={form[key]}
                onChange={(e) => update({ [key]: Number(e.target.value) || 0 })}
                min={0}
              />
            </label>
          ))}
        </div>

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Description
          </span>
          <textarea
            className={`${inputCls} mt-1.5 min-h-[110px] resize-y`}
            value={form.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Buyer concession note
          </span>
          <textarea
            className={`${inputCls} mt-1.5 min-h-[72px] resize-y`}
            value={form.concessionNote}
            onChange={(e) => update({ concessionNote: e.target.value })}
          />
        </label>

        {form.photoUrl ? (
          <div className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-50">
            <img
              src={form.photoUrl}
              alt="Listing preview"
              className="h-40 w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
        ) : null}

        <div className="rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
          Preview asking price:{' '}
          <span className="font-semibold text-slate-800">
            {formatCurrency(form.askingPrice)}
          </span>
        </div>

        {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

        <button
          type="submit"
          className="w-full rounded-full px-5 py-3.5 text-sm font-bold text-white sm:w-auto sm:px-10"
          style={{ background: `linear-gradient(95deg, #ff5a7a, ${PINK})` }}
        >
          Continue to post
        </button>
      </form>
    </div>
  );
}
