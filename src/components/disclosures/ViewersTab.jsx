import { useMemo, useState } from 'react';
import { Download, FileCheck2, Minus } from 'lucide-react';
import { DISCLOSURE_TIERS, countByTier, formatLastSeen } from '@/lib/disclosureEngagement';
import { initials } from '@/lib/disclosureFormat';

export const TIER_STYLES = {
  hot: {
    tile: 'border-rose-200 border-t-2 border-t-rose-500 bg-white',
    count: 'text-rose-700',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
    ring: 'ring-rose-300',
  },
  warm: {
    tile: 'border-orange-200 border-t-2 border-t-orange-500 bg-white',
    count: 'text-orange-700',
    badge: 'bg-orange-50 text-orange-700 ring-orange-200',
    ring: 'ring-orange-300',
  },
  interested: {
    tile: 'border-amber-200 border-t-2 border-t-amber-400 bg-white',
    count: 'text-amber-700',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    ring: 'ring-amber-300',
  },
  cool: {
    tile: 'border-sky-200 border-t-2 border-t-[#3B9BE8] bg-white',
    count: 'text-sky-700',
    badge: 'bg-sky-50 text-sky-700 ring-sky-200',
    ring: 'ring-sky-300',
  },
};

export default function ViewersTab({ viewers, inspectionShares = {} }) {
  const [filter, setFilter] = useState('all');
  const counts = useMemo(() => countByTier(viewers), [viewers]);
  const visible = filter === 'all' ? viewers : viewers.filter((row) => row.tier === filter);

  if (viewers.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#C8D2DE] bg-[#F8FAFC] px-6 py-12 text-center">
        <p className="text-[15px] font-semibold text-slate-900">No one has opened this package yet</p>
        <p className="mx-auto mt-1 max-w-sm text-[13px] leading-snug text-slate-500">
          Share the link with buyers and agents. You will see who opened what, and when, right here.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <h3 className="text-[17px] font-bold tracking-tight text-slate-900">Viewers ({viewers.length})</h3>
        <p className="mt-0.5 text-[12.5px] text-slate-500">
          Engagement scoring is on. Viewers are ranked by how much they read, how often they came back, and how
          recently.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {DISCLOSURE_TIERS.map((tier) => {
          const style = TIER_STYLES[tier.key];
          const active = filter === tier.key;
          return (
            <button
              key={tier.key}
              type="button"
              onClick={() => setFilter(active ? 'all' : tier.key)}
              aria-pressed={active}
              className={`rounded-2xl border px-3.5 py-3 text-left transition-shadow ${style.tile} ${
                active ? `ring-2 ${style.ring}` : 'hover:shadow-sm'
              }`}
            >
              <div className="flex items-baseline gap-2">
                <span className={`text-[22px] font-bold tabular-nums leading-none ${style.count}`}>
                  {counts[tier.key] || 0}
                </span>
                <span className={`text-[11px] font-bold uppercase tracking-wide ${style.count}`}>{tier.label}</span>
              </div>
              <p className="mt-1.5 text-[12px] leading-snug text-slate-600">{tier.hint}</p>
            </button>
          );
        })}
      </div>

      {filter !== 'all' ? (
        <p className="mt-3 text-[12px] text-slate-500">
          Showing {visible.length} {filter} {visible.length === 1 ? 'viewer' : 'viewers'} ·{' '}
          <button type="button" onClick={() => setFilter('all')} className="font-semibold text-slate-700 underline">
            Show all
          </button>
        </p>
      ) : null}

      <div className="mt-4 hidden overflow-hidden rounded-2xl border border-[#D7DEE7] bg-white md:block">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#EAEFF5] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-4 py-2.5">Viewer</th>
              <th className="px-4 py-2.5">Engagement</th>
              <th className="px-4 py-2.5">Documents</th>
              <th className="px-4 py-2.5">Visits</th>
              <th className="px-4 py-2.5">Last seen</th>
              <th className="px-4 py-2.5">Inspection report</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAEFF5]">
            {visible.map((row) => (
              <tr key={row.viewerKey} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={row.name} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{row.name}</p>
                      <p className="truncate text-[12px] text-slate-500">{row.org}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <EngagementBadge row={row} />
                </td>
                <td className="px-4 py-3 tabular-nums text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    {row.docsViewed} of {row.docsTotal}
                    {row.downloaded ? (
                      <Download className="h-3.5 w-3.5 text-slate-400" aria-label="Downloaded a document" />
                    ) : null}
                  </span>
                </td>
                <td className="px-4 py-3 tabular-nums text-slate-700">{row.visits}</td>
                <td className="px-4 py-3 text-slate-600">{formatLastSeen(row.lastSeenAt)}</td>
                <td className="px-4 py-3">
                  <InspectionStatus share={inspectionShares[row.viewerKey]} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="mt-4 space-y-2.5 md:hidden">
        {visible.map((row) => (
          <li key={row.viewerKey} className="rounded-2xl border border-[#D7DEE7] bg-white p-3.5">
            <div className="flex items-center gap-3">
              <Avatar name={row.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-slate-900">{row.name}</p>
                <p className="truncate text-[12px] text-slate-500">{row.org}</p>
              </div>
              <EngagementBadge row={row} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
              <Stat label="Documents" value={`${row.docsViewed} of ${row.docsTotal}`} />
              <Stat label="Visits" value={row.visits} />
              <Stat label="Last seen" value={formatLastSeen(row.lastSeenAt)} />
            </dl>
            <div className="mt-2.5 border-t border-[#EAEFF5] pt-2.5">
              <InspectionStatus share={inspectionShares[row.viewerKey]} />
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-[12px] leading-snug text-slate-500">
        Engagement reflects what each person did in this package: documents opened, visits, how recently, and
        downloads. It does not predict whether they will make an offer.
      </p>
    </div>
  );
}

function Avatar({ name }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2F7] text-[12px] font-bold text-slate-600">
      {initials(name)}
    </span>
  );
}

function EngagementBadge({ row }) {
  const tier = DISCLOSURE_TIERS.find((t) => t.key === row.tier);
  const style = TIER_STYLES[row.tier];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${style.badge}`}
      title={`Engagement score ${row.score} out of 100`}
    >
      {row.score} · {tier?.label}
    </span>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums text-slate-800">{value}</dd>
    </div>
  );
}

/**
 * Shows only what the buyer chose to share. A private report is indistinguishable
 * from no report, so the realtor never learns that one exists.
 */
function InspectionStatus({ share }) {
  if (share?.status === 'shared') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
        <FileCheck2 className="h-3.5 w-3.5" />
        Shared with you
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-slate-400">
      <Minus className="h-3.5 w-3.5" />
      None shared
    </span>
  );
}
