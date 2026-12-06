import { CheckCircle2, Link, Loader2 } from 'lucide-react';

export default function ListingSetupLink({
  listingUrl,
  onChange,
  onParse,
  parsing,
  parsed,
  parsePhase,
  onMockup,
  listedDate,
  compact = false,
}) {
  return (
    <section className={`space-y-3 ${compact ? 'p-3' : 'rounded-3xl border border-black/[0.06] bg-[#F5F5F7] p-4'}`}>
      {!compact ? (
      <div>
        <h3 className="text-[20px] font-bold tracking-tight text-slate-900">
          Paste your listing link
        </h3>
        <p className="mt-1.5 text-[14px] leading-snug text-slate-500">
          MLS, Zillow, Realtor.com, or Redfin works. We fill in the home details for you to review.
        </p>
      </div>
      ) : (
        <p className="text-[13px] leading-snug text-slate-500">
          MLS, Zillow, Realtor.com, or Redfin — we fill title and address for you to review.
        </p>
      )}
      <label className="block text-[13px] font-semibold text-slate-700" htmlFor="setup-mls-link">
        Listing link
      </label>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Link className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <input
            id="setup-mls-link"
            type="url"
            value={listingUrl}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://…"
            className="w-full rounded-2xl border border-black/[0.08] bg-white py-3 pl-9 pr-3 text-[15px] text-slate-900 outline-none focus:border-slate-400"
          />
        </div>
        <button
          type="button"
          onClick={onParse}
          disabled={parsing || !listingUrl.trim()}
          className="rounded-full bg-slate-900 px-4 py-2.5 text-[13px] font-bold text-white disabled:opacity-40"
        >
          {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Import'}
        </button>
      </div>
      {parsing && (
        <p role="status" className="text-[13px] font-medium text-slate-600">
          {parsePhase || 'Importing listing…'}
        </p>
      )}
      {parsed && (
        <p role="status" className="flex items-center gap-1.5 text-[13px] font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Details filled in. Review and edit below.
          {listedDate ? ` Listed ${listedDate}.` : ''}
        </p>
      )}
      <button
        type="button"
        onClick={onMockup}
        disabled={parsing}
        className="text-[13px] font-semibold text-slate-600 underline underline-offset-2 disabled:opacity-50"
      >
        Try with sample listing
      </button>
    </section>
  );
}
