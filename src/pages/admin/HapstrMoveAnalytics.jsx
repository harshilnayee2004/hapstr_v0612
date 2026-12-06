import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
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
  if (error) {
    return (
      <div className="mx-auto max-w-5xl p-6 md:p-8">
        <LoadError title="Couldn't load HapSTR Move analytics" onRetry={() => setAttempt((n) => n + 1)} />
      </div>
    );
  }
  if (!data) return <div className="p-8 text-slate-500">Loading analytics…</div>;

  const total = data.totalSessions || 0;
  const maxStrat = Math.max(1, ...Object.values(data.strategyCounts || {}));

  return (
    <div className="p-6 md:p-8 max-w-5xl mx-auto space-y-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: "'Lora', serif" }}>
          HapSTR Move — Validation Analytics
        </h1>
        <p className="text-sm text-slate-500 mt-1">{total} sessions captured.</p>
      </div>

      {/* Funnel */}
      <section>
        <h2 className="text-lg font-bold text-slate-900 mb-4">Funnel</h2>
        <div className="space-y-2">
          {FUNNEL_LABELS.map((stage, i) => {
            const count = data.funnel?.[stage.key] || 0;
            const prev = i === 0 ? total : data.funnel?.[FUNNEL_LABELS[i - 1].key] || 0;
            const rate = prev > 0 ? Math.round((count / prev) * 100) : 0;
            const width = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={stage.key} className="flex items-center gap-3">
                <div className="w-48 text-sm text-slate-600 shrink-0">{stage.label}</div>
                <div className="flex-1 h-7 bg-slate-100 rounded-lg overflow-hidden relative">
                  <div
                    className="h-full rounded-lg transition-all"
                    style={{ width: `${width}%`, background: 'linear-gradient(90deg, #ff5a5f, #ff0a54)' }}
                  />
                  <span className="absolute inset-y-0 left-2 flex items-center text-xs font-bold text-white mix-blend-difference">
                    {count}
                  </span>
                </div>
                <div className="w-16 text-right text-xs text-slate-500">{rate}%</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* What actually unlocks a move? */}
      <section>
        <h2 className="text-lg font-bold text-slate-900 mb-1">What actually unlocks a move?</h2>
        <p className="text-sm text-slate-500 mb-4">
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
                    <span className="text-sm font-bold text-slate-900">{STRATEGY_LABELS[id]}</span>
                    <span className="text-sm text-slate-500">
                      {count} · <strong>{pct}%</strong>
                    </span>
                  </div>
                  <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${width}%`, background: '#ff0a54' }} />
                  </div>
                  <div className="mt-2 flex gap-4 text-xs text-slate-500">
                    <span>No: {intent.no}</span>
                    <span>Maybe: {intent.maybe}</span>
                    <span className="font-semibold text-green-600">Yes: {intent.yes}</span>
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* Move intent totals */}
      <section>
        <h2 className="text-lg font-bold text-slate-900 mb-4">Move intent</h2>
        <div className="grid grid-cols-3 gap-3">
          {['no', 'maybe', 'yes'].map((k) => (
            <div key={k} className="rounded-xl border border-slate-200 p-4 text-center">
              <p className="text-xs text-slate-500 uppercase tracking-wide">{k}</p>
              <p className="text-2xl font-extrabold text-slate-900">{data.intentTotals?.[k] || 0}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Listing interactions */}
      <section>
        <h2 className="text-lg font-bold text-slate-900 mb-4">Listing interactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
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
                      <span className="text-slate-500 ml-2">{l.location}</span>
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