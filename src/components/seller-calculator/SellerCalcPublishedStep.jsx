import { Link } from 'react-router-dom';
import { Check, Mail, Phone, Home } from 'lucide-react';
import { formatCurrency } from '@/lib/sellerAffordabilityCalc';
import { PINK, INK } from './SellerCalcShell';

export default function SellerCalcPublishedStep({ listing, contact, onNewListing }) {
  return (
    <div className="mx-auto max-w-2xl space-y-6 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
        <Check className="h-7 w-7 text-emerald-600" />
      </div>
      <h2
        className="text-3xl font-bold tracking-tight sm:text-4xl"
        style={{ fontFamily: "'Lora', serif", color: INK }}
      >
        Your listing is live
      </h2>
      <p className="text-base text-slate-500">
        Buyers can reach you at the contact details below. You’ve started a month of owner-led
        selling — commission savings can go toward concessions instead of a seller-agent fee.
      </p>

      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 text-left shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Posted</p>
        <p className="mt-1 text-lg font-bold text-slate-900">{listing.address}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums" style={{ color: PINK }}>
          {formatCurrency(listing.askingPrice)}
        </p>
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
          {contact?.name ? (
            <p className="font-semibold text-slate-800">{contact.name}</p>
          ) : null}
          <p className="inline-flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-400" />
            {contact?.email}
          </p>
          <p className="inline-flex items-center gap-2">
            <Phone className="h-4 w-4 text-slate-400" />
            {contact?.phone}
          </p>
        </div>
        {listing.concessionNote ? (
          <p className="mt-4 rounded-xl bg-rose-50/80 px-3 py-2 text-xs leading-relaxed text-rose-900/80">
            {listing.concessionNote}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          to="/buyer-open-house"
          className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white"
          style={{ background: `linear-gradient(95deg, #ff5a7a, ${PINK})` }}
        >
          <Home className="h-4 w-4" />
          Back to HapSTR
        </Link>
        <button
          type="button"
          onClick={onNewListing}
          className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Post another address
        </button>
      </div>
    </div>
  );
}
