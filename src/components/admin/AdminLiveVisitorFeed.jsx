import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { RotateCcw, Users } from 'lucide-react';
import { AdminEmptyState } from '@/features/admin/components/AdminPrimitives';

function fmtDuration(sec) {
  if (!sec || sec <= 0) return '0s';
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

function fmtWhen(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function KpiCard({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold mt-1 tabular-nums">{value}</p>
      {hint ? <p className="text-[11px] text-muted-foreground mt-1">{hint}</p> : null}
    </div>
  );
}

export default function AdminLiveVisitorFeed({ visitorFeed = [], retention = null }) {
  const feed = Array.isArray(visitorFeed) ? visitorFeed : [];
  const daily = retention?.daily || [];
  const hasData = Boolean(retention?.totalVisitors) || feed.length > 0;

  if (!hasData) {
    return (
      <section className="rounded-xl border border-border/60 bg-card px-4 py-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-bold">Live visitors</h2>
        </div>
        <p className="mt-1 text-sm leading-snug text-slate-600">
          Nobody is on a landing page right now. Listing visits are counted in the sections on this page.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-primary/30 bg-card/60 p-4">
      <div className="flex items-center gap-2 mb-3">
        <Users className="w-4 h-4 text-primary" />
        <h2 className="text-sm font-bold">People on the site</h2>
        <span className="ml-auto text-[11px] text-muted-foreground inline-flex items-center gap-1">
          <RotateCcw className="w-3 h-3" /> refreshes ~45s
        </span>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <KpiCard label="Unique visitors" value={retention?.totalVisitors ?? 0} hint="Distinct visitor ids (14d)" />
        <KpiCard label="Returning" value={retention?.returningVisitors ?? 0} hint="Visited more than one day" />
        <KpiCard label="Return rate" value={`${retention?.returnRate ?? 0}%`} hint="Returning ÷ unique" />
      </div>

      <div className="rounded-xl border border-border/50 bg-secondary/20 p-3 mb-4">
        <h3 className="text-xs font-semibold mb-2">New vs returning (last 14 days)</h3>
        <div className="h-48">
          {daily.length === 0 || !daily.some((d) => d.new || d.returning) ? (
            <AdminEmptyState title="No retention data yet" description="Visitors appear as anonymous users browse the landing page." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(215,30%,18%)" />
                <XAxis dataKey="day" tick={{ fill: 'hsl(215,20%,50%)', fontSize: 10 }} />
                <YAxis tick={{ fill: 'hsl(215,20%,50%)', fontSize: 10 }} allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="new" stackId="a" fill="#38bdf8" name="New" radius={[0, 0, 0, 0]} />
                <Bar dataKey="returning" stackId="a" fill="#ec4899" name="Returning" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>


      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-secondary/40 text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2">Location</th>
              <th className="text-left px-3 py-2">Source</th>
              <th className="text-left px-3 py-2">Last action</th>
              <th className="text-left px-3 py-2">Returning</th>
              <th className="text-right px-3 py-2">Duration</th>
              <th className="text-right px-3 py-2">Visits</th>
              <th className="text-right px-3 py-2">Last seen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {!hasData && (
              <tr>
                <td colSpan={7} className="p-6">
                  <AdminEmptyState
                    title="No live visitors yet"
                    description="Anonymous landing-page visitors and their notable actions will appear here in real time."
                  />
                </td>
              </tr>
            )}
            {feed.slice(0, 12).map((v) => (
              <tr key={v.visitor_id} className="hover:bg-secondary/20">
                <td className="px-3 py-2 font-medium">{v.location}</td>
                <td className="px-3 py-2 text-muted-foreground">{v.source}</td>
                <td className="px-3 py-2 text-muted-foreground">{v.lastAction || 'Homepage only'}</td>
                <td className="px-3 py-2">
                  {v.isReturning ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Returning
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground" /> New
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 tabular-nums text-right">{fmtDuration(v.durationSec)}</td>
                <td className="px-3 py-2 tabular-nums text-right">{v.visitCount}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground text-right whitespace-nowrap">{fmtWhen(v.lastSeen)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {feed.length > 12 && (
          <p className="text-[11px] text-muted-foreground mt-2 px-3">Showing 12 of {feed.length} visitors.</p>
        )}
      </div>
    </section>
  );
}