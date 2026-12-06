import { useState } from 'react';
import { formatCurrency } from '@/lib/sellerAffordabilityCalc';
import { INK } from './SellerCalcShell';

const inputCls =
  'w-full rounded-xl border border-[#E4DCD2] bg-white px-3 py-2.5 text-sm/[1.5] font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#1A1A2E]/40 focus:outline-none focus:ring-2 focus:ring-[#1A1A2E]/10';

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
          className="text-xl/[1.2] font-semibold tracking-tight sm:text-[28px]/[1.2]"
          style={{ color: INK }}
        >
          Post your listing
        </h2>
        <p className="mt-2 max-w-2xl text-sm/[1.5] text-[#5B6577] sm:text-base/[1.5]">
          Fill in the basics buyers need. You’ll confirm email and phone on the next screen so
          interested buyers can reach you.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-[#E4DCD2] bg-white p-5 sm:p-7">
        <label className="block">
          <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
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
            <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
              Asking price
            </span>
            <div className="mt-1.5 flex items-center rounded-xl border border-[#E4DCD2] px-3 focus-within:ring-2 focus-within:ring-[#1A1A2E]/10">
              <span className="text-sm/[1.5] font-semibold text-[#5B6577]">$</span>
              <input
                type="number"
                className="w-full bg-transparent py-2.5 text-sm/[1.5] font-semibold focus:outline-none"
                value={form.askingPrice}
                onChange={(e) => update({ askingPrice: Number(e.target.value) || 0 })}
                required
              />
            </div>
          </label>
          <label className="block">
            <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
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
              <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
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
          <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
            Description
          </span>
          <textarea
            className={`${inputCls} mt-1.5 min-h-[110px] resize-y`}
            value={form.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>

        <label className="block">
          <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
            Buyer concession note
          </span>
          <textarea
            className={`${inputCls} mt-1.5 min-h-[72px] resize-y`}
            value={form.concessionNote}
            onChange={(e) => update({ concessionNote: e.target.value })}
          />
        </label>

        {form.photoUrl ? (
          <div className="overflow-hidden rounded-2xl border border-[#EEE8DF] bg-[#FAF7F2]">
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

        <div className="rounded-2xl bg-[#FAF7F2] px-4 py-3 text-xs/[1.5] text-[#5B6577]">
          Preview asking price:{' '}
          <span className="font-semibold text-slate-800">
            {formatCurrency(form.askingPrice)}
          </span>
        </div>

        {error ? <p className="text-sm/[1.5] font-medium text-rose-600">{error}</p> : null}

        <button
          type="submit"
          className="w-full rounded-full px-5 py-3.5 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:w-auto sm:px-10"
          style={{ background: INK }}
        >
          Continue to post
        </button>
      </form>
    </div>
  );
}
