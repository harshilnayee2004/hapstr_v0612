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
        className="text-[28px]/[1.2] font-semibold tracking-tight sm:text-[40px]/[1.2]"
        style={{ color: INK }}
      >
        Your listing is live
      </h2>
      <p className="text-base/[1.5] text-[#5B6577]">
        Buyers can reach you at the contact details below. You’ve started a month of owner-led
        selling — commission savings can go toward concessions instead of a seller-agent fee.
      </p>

      <div className="rounded-2xl border border-[#E4DCD2] bg-white p-6 text-left shadow-sm">
        <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">Posted</p>
        <p className="mt-1 text-xl/[1.2] font-semibold text-slate-900">{listing.address}</p>
        <p className="mt-1 text-xl/[1.2] font-semibold tabular-nums" style={{ color: PINK }}>
          {formatCurrency(listing.askingPrice)}
        </p>
        <div className="mt-4 space-y-2 border-t border-[#EEE8DF] pt-4 text-sm/[1.5] text-slate-600">
          {contact?.name ? (
            <p className="font-semibold text-slate-800">{contact.name}</p>
          ) : null}
          <p className="inline-flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#5B6577]" />
            {contact?.email}
          </p>
          <p className="inline-flex items-center gap-2">
            <Phone className="h-4 w-4 text-[#5B6577]" />
            {contact?.phone}
          </p>
        </div>
        {listing.concessionNote ? (
          <p className="mt-4 rounded-xl bg-rose-50/80 px-3 py-2 text-xs/[1.5] text-rose-900/80">
            {listing.concessionNote}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          to="/buyer-open-house"
          className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
          style={{ background: INK }}
        >
          <Home className="h-4 w-4" />
          Back to HapSTR
        </Link>
        <button
          type="button"
          onClick={onNewListing}
          className="inline-flex items-center justify-center rounded-full border border-[#E4DCD2] bg-white px-6 py-3 text-sm/[1.5] font-semibold text-slate-700 hover:bg-[#FAF7F2]"
        >
          Post another address
        </button>
      </div>
    </div>
  );
}
