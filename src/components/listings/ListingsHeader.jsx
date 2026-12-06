import { Link } from 'react-router-dom';
import { Plus, ArrowRight } from 'lucide-react';

/**
 * Daisy fix (6 Dec 2026): the six equal stat tiles repeated the Analytics page and pushed the
 * homes below the fold. Now one quiet summary line (only when there is data) links to Analytics.
 * Text uses --ds-text-3 (#64748B, 4.76:1 on white) instead of slate-400 (#94A3B8, 2.56:1).
 */
export default function ListingsHeader({ showcases, allBuyerLeads = [], onUpload, showStats = true }) {
  const totalListings = showcases.length;
  const totalTraffic = showcases.reduce((s, sc) => s + (sc.view_count || 0), 0);
  const registeredLeads = allBuyerLeads.filter((lead) => !lead._trafficOnly);
  const converted = registeredLeads.filter((lead) => lead.email || lead.phone).length;

  const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
  const stats = [
    plural(totalListings, 'home', 'homes'),
    plural(totalTraffic, 'link visit', 'link visits'),
    plural(converted, 'buyer signed up', 'buyers signed up'),
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold tracking-tight text-slate-900 leading-none">
            Listings
          </h1>
          <p className="mt-1.5 text-[14px] text-slate-500 leading-snug">
            Add a home, then set up the open house in a few taps.
          </p>
        </div>
        <button
          type="button"
          onClick={onUpload}
          className="shrink-0 inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-slate-900 text-white text-[14px] font-bold shadow-sm hover:bg-black transition-colors"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          Add a home
        </button>
      </div>

      {showStats && totalListings > 0 ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--ds-text-3,#64748B)]">
          {stats.map((label, i) => (
            <span key={label} className="inline-flex items-center gap-2">
              {i > 0 ? <span aria-hidden className="text-slate-300">·</span> : null}
              <span className="tabular-nums">{label}</span>
            </span>
          ))}
          <Link
            to="/app/analytics"
            className="ml-1 inline-flex min-h-[32px] items-center gap-1 font-semibold text-[var(--ds-text-1,#0F172A)] underline-offset-4 hover:underline"
          >
            See analytics <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </p>
      ) : null}
    </div>
  );
}
