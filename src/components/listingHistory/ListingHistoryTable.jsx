import { Link } from 'react-router-dom';
import { ExternalLink, History, AlertTriangle, Archive } from 'lucide-react';

const TYPE_TONE = {
  // Daisy 6 Dec: light-surface AA tones (old 300-weight text was ~1.5:1 on white).
  Zillow: 'bg-[#EFF6FF] text-[#1D4ED8]',
  'Realtor.com': 'bg-[#F0FDF4] text-[#15803D]',
  'Realtor.ca': 'bg-[#F0FDF4] text-[#15803D]',
  Zolo: 'bg-[#F0FDF4] text-[#15803D]',
  Redfin: 'bg-[#FFF1F2] text-[#BE123C]',
  MLS: 'bg-[#FFFBEB] text-[#B45309]',
  Hapstr: 'bg-[#F1F5F9] text-[#0F172A]',
  Other: 'bg-[#F1F5F9] text-[#475569]',
};

const SOURCE_LABEL = {
  pasted_url: 'Listing URL',
  share_modal: 'Share link',
  social: 'Social share',
  qr: 'QR code',
  email: 'Email invite',
  invite: 'Invite',
  migration: 'Migrated',
  other: 'Other',
};

function StatusPill({ status }) {
  if (status === 'archived') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-semibold bg-[#F1F5F9] text-[#475569]">
        <Archive className="w-3 h-3" /> Archived
      </span>
    );
  }
  if (status === 'orphaned') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-semibold bg-[#FFFBEB] text-[#B45309]">
        <AlertTriangle className="w-3 h-3" /> Orphaned
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-semibold bg-[#F0FDF4] text-[#15803D]">
      Active
    </span>
  );
}

function fmtDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '—';
  }
}

function urlDisplay(url) {
  if (!url) return '—';
  // Share-path history rows are stored as relative paths.
  if (url.startsWith('/workspace/') || url.startsWith('/open-house/')) {
    return `hapstr.app${url}`;
  }
  return url;
}

function isClickable(url) {
  return /^https?:\/\//i.test(url);
}

/**
 * Shared table for ListingURLHistory rows.
 * @param {{ rows: any[], showRealtor?: boolean, loading?: boolean }} props
 */
export default function ListingHistoryTable({ rows = [], showRealtor = false, loading = false }) {
  if (loading) {
    return (
      <div className="space-y-2" role="status" aria-label="Loading history">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="ds-skel h-16 rounded-xl" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground text-center">
        <History className="w-8 h-8 mb-3 opacity-40" />
        <p className="text-sm font-medium">No listing URLs recorded yet</p>
        <p className="text-xs mt-1 max-w-sm">
          URLs you submit when creating a listing, and links you share, will appear here
          permanently — even if a listing is later removed.
        </p>
      </div>
    );
  }

  return (
    <>
    <div className="md:hidden divide-y divide-border/40 rounded-xl border border-border/60 bg-white" data-testid="history-cards">
      {rows.map((r) => {
        const display = urlDisplay(r.url);
        const clickable = isClickable(r.url);
        return (
          <div key={r.id} className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-block px-2 py-0.5 rounded-full text-[12px] font-semibold ${TYPE_TONE[r.url_type] || TYPE_TONE.Other}`}>
                {r.url_type || 'Other'}
              </span>
              <StatusPill status={r.status} />
              <span className="text-xs text-muted-foreground">{fmtDate(r.last_seen_at || r.updated_date || r.created_date)}</span>
            </div>
            {clickable ? (
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-2 block break-all text-sm text-foreground hover:text-primary">
                {display}
              </a>
            ) : (
              <p className="mt-2 break-all text-sm text-foreground/80">{display}</p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {SOURCE_LABEL[r.source] || r.source || '—'}
              {showRealtor ? ` · ${r.created_by || r.realtor_id?.slice(-6) || '—'}` : ''}
            </p>
            {r.showcase_id ? (
              <Link to={`/app/property/${r.showcase_id}`} className="tap44 mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold text-primary">
                View listing
              </Link>
            ) : null}
          </div>
        );
      })}
    </div>
    <div className="hidden md:block overflow-x-auto rounded-xl border border-border/60">
      <table className="w-full text-sm">
        <thead className="bg-secondary/50 text-muted-foreground">
          <tr className="text-left">
            <th className="px-4 py-2.5 font-medium whitespace-nowrap">Date</th>
            <th className="px-4 py-2.5 font-medium">URL</th>
            <th className="px-4 py-2.5 font-medium whitespace-nowrap">Type</th>
            <th className="px-4 py-2.5 font-medium whitespace-nowrap">Source</th>
            {showRealtor && <th className="px-4 py-2.5 font-medium whitespace-nowrap">Realtor</th>}
            <th className="px-4 py-2.5 font-medium whitespace-nowrap">Status</th>
            <th className="px-4 py-2.5 font-medium whitespace-nowrap">Listing</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {rows.map((r) => {
            const display = urlDisplay(r.url);
            const clickable = isClickable(r.url);
            return (
              <tr key={r.id} className="hover:bg-secondary/30 transition-colors">
                <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                  {fmtDate(r.last_seen_at || r.updated_date || r.created_date)}
                </td>
                <td className="px-4 py-2.5 max-w-[320px]">
                  {clickable ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full min-w-0 max-w-[288px] items-center gap-1 overflow-hidden text-foreground hover:text-primary"
                      title={r.url}
                    >
                      <span className="truncate">{display}</span>
                      <ExternalLink className="w-3 h-3 shrink-0 opacity-50" />
                    </a>
                  ) : (
                    <span className="block max-w-[288px] truncate text-foreground/80" title={r.url}>
                      {display}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[12px] font-semibold ${TYPE_TONE[r.url_type] || TYPE_TONE.Other}`}>
                    {r.url_type || 'Other'}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                  {SOURCE_LABEL[r.source] || r.source || '—'}
                </td>
                {showRealtor && (
                  <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                    {r.created_by || r.realtor_id?.slice(-6) || '—'}
                  </td>
                )}
                <td className="px-4 py-2.5"><StatusPill status={r.status} /></td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  {r.showcase_id ? (
                    <Link
                      to={`/app/property/${r.showcase_id}`}
                      className="text-primary hover:underline text-xs"
                    >
                      View
                    </Link>
                  ) : (
                    <span className="text-muted-foreground text-xs">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    </>
  );
}