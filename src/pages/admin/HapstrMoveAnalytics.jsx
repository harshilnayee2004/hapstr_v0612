import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { AdminPageHeader, AdminSkeletonCards } from '@/features/admin/components/AdminPrimitives';
import LoadError from '@/components/ds/LoadError';
import { STRATEGY_LABELS, MOCK_LISTINGS } from '@/lib/hapstrMoveListings';

const FUNNEL_LABELS = [
  { key: 'visitors', label: 'Visitors' },
  { key: 'started_at', label: 'Started Calculator' },
  { key: 'step1_completed_at', label: 'Completed Current Home' },
  { key: 'step2_completed_at', label: 'Completed Next Home' },
  { key: 'move_gap_viewed_at', label: 'Viewed Move Gap' },
  { key: 'strategies_selected_at', label: 'Explored Strategies' },
  { key: 'homes_viewed_at', label: 'Viewed Homes' },
  { key: 'home_saved_at', label: 'Saved Home' },
  { key: 'move_intent_at', label: 'Expressed Move Intent' },
  { key: 'contact_submitted_at', label: 'Submitted Contact' },
];

export default function HapstrMoveAnalytics() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setError(null);
    base44.functions
      .invoke('hapstrMove/analytics')
      .then((res) => setData(res.data))
      .catch((e) => setError(e?.message || 'Failed to load'));
  }, [attempt]);

  // Daisy fix: was a raw red "Network Error" line; now the shared honest error card with Retry.
  const header = (sub) => (
    <AdminPageHeader title="HapSTR Move" description={sub || 'Validation analytics: funnel, what unlocks a move, intent and listing interactions.'} />
  );
  if (error) {
    return (
      <div>
        {header()}
        <LoadError title="Couldn't load HapSTR Move analytics" onRetry={() => setAttempt((n) => n + 1)} />
      </div>
    );
  }
  if (!data) {
    return (
      <div aria-busy="true">
        {header()}
        <AdminSkeletonCards count={3} />
        <div className="ds-skel mt-6 h-48 rounded-[12px]" />
      </div>
    );
  }

  const total = data.totalSessions || 0;
  const maxStrat = Math.max(1, ...Object.values(data.strategyCounts || {}));

  return (
    <div className="space-y-6">
      {header(`Validation analytics · ${total} sessions captured.`)}

      {/* Funnel */}
      <section className="adm-reveal rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 sm:p-6">
        <h2 className="text-[16px] font-semibold leading-6 text-ds-text-1 mb-4">Funnel</h2>
        <div className="space-y-2">
          {FUNNEL_LABELS.map((stage, i) => {
            const count = data.funnel?.[stage.key] || 0;
            const prev = i === 0 ? total : data.funnel?.[FUNNEL_LABELS[i - 1].key] || 0;
            const rate = prev > 0 ? Math.round((count / prev) * 100) : 0;
            const width = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={stage.key} className="flex items-center gap-3">
                <div className="w-28 sm:w-48 text-[14px] text-ds-text-2 shrink-0">{stage.label}</div>
                <div className="flex-1 h-7 bg-slate-100 rounded-lg overflow-hidden relative">
                  <div
                    className="h-full rounded-lg transition-all"
                    style={{ width: `${width}%`, background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}
                  />
                  <span className="absolute inset-y-0 left-2 flex items-center text-[12px] font-bold text-white mix-blend-difference">
                    {count}
                  </span>
                </div>
                <div className="w-16 text-right text-[12px] text-ds-text-2">{rate}%</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* What actually unlocks a move? */}
      <section className="adm-reveal rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 sm:p-6">
        <h2 className="text-[16px] font-semibold leading-6 text-ds-text-1 mb-1">What actually unlocks a move?</h2>
        <p className="text-[14px] text-ds-text-2 mb-4">
          Strategy selection, and how each strategy correlates with expressed move intent.
        </p>

        <div className="space-y-3">
          {Object.keys(STRATEGY_LABELS)
            .filter((k) => k !== 'monthly_fit')
            .map((id) => {
              const count = data.strategyCounts?.[id] || 0;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              const intent = data.intentByStrategy?.[id] || { no: 0, maybe: 0, yes: 0 };
              const width = Math.round((count / maxStrat) * 100);
              return (
                <div key={id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-bold text-slate-900">{STRATEGY_LABELS[id]}</span>
                    <span className="text-[14px] text-ds-text-2">
                      {count} · <strong>{pct}%</strong>
                    </span>
                  </div>
                  <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${width}%`, background: '#ff0a54' }} />
                  </div>
                  <div className="mt-2 flex gap-4 text-[12px] text-ds-text-2">
                    <span>No: {intent.no}</span>
                    <span>Maybe: {intent.maybe}</span>
                    <span className="font-semibold text-[#15803D]">Yes: {intent.yes}</span>
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* Move intent totals */}
      <section className="adm-reveal rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 sm:p-6">
        <h2 className="text-[16px] font-semibold leading-6 text-ds-text-1 mb-4">Move intent</h2>
        <div className="grid grid-cols-3 gap-3">
          {['no', 'maybe', 'yes'].map((k) => (
            <div key={k} className="rounded-xl border border-slate-200 p-4 text-center">
              <p className="text-[12px] font-medium text-ds-text-2">{k}</p>
              <p className="num mt-1 text-[28px] font-bold text-ds-text-1">{data.intentTotals?.[k] || 0}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Listing interactions */}
      <section className="adm-reveal rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 sm:p-6">
        <h2 className="text-[16px] font-semibold leading-6 text-ds-text-1 mb-4">Listing interactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="text-left text-ds-text-2 border-b border-slate-200">
                <th className="py-2 pr-4">Listing</th>
                <th className="py-2 px-2">Impressions</th>
                <th className="py-2 px-2">Clicks</th>
                <th className="py-2 px-2">Saves</th>
                <th className="py-2 px-2">Interested</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_LISTINGS.map((l) => {
                const s = data.listingStats?.[l.id] || { impressions: 0, clicks: 0, saves: 0, interested: 0 };
                return (
                  <tr key={l.id} className="border-b border-slate-100">
                    <td className="py-2 pr-4">
                      <span className="font-semibold text-slate-900">{l.id}</span>
                      <span className="text-ds-text-2 ml-2">{l.location}</span>
                    </td>
                    <td className="py-2 px-2">{s.impressions}</td>
                    <td className="py-2 px-2">{s.clicks}</td>
                    <td className="py-2 px-2">{s.saves}</td>
                    <td className="py-2 px-2">{s.interested}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}