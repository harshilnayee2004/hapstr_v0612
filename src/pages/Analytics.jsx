import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import {
  MapPin,
  Share2,
  Sparkles,
  TrendingUp,
  Bookmark,
  MessageSquare,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import MetricCard from '@/components/MetricCard';
import { base44 } from '@/api/base44Client';
import { useWorkspaceShowcases, useWorkspaceBuyerLeads } from '@/hooks/useWorkspaceData';
import { buildDemoInsights } from '@/data/demoPlatform';
import LoadError from '@/components/ds/LoadError';

const PIE_COLORS = ['#ec4899', '#8b5cf6', '#38bdf8', '#34d399', '#f59e0b'];

/**
 * Realtor Analytics — same Agent Dashboard charts, fed by the unified demo dataset.
 * Not a separate heat-map product; mirrors buyer actions (save / share / comment) on
 * the same listings shown in Admin and Buyer portals.
 */
export default function Analytics() {
  const { data: buyers = [], isError: buyersError = false, isLoading: buyersLoading } = useWorkspaceBuyerLeads({ expanded: false });
  const { data: showcases = [], isError: showcasesError = false, refetch: refetchShowcases, usingMockData = false } = useWorkspaceShowcases();
  const qc = useQueryClient();
  const loadFailed = !usingMockData && !buyersLoading && Boolean(buyersError || showcasesError);

  const showcaseIds = useMemo(() => showcases.map((s) => s.id), [showcases]);
  const { data: comments = [] } = useQuery({
    queryKey: ['analytics-comments', showcaseIds.join(',')],
    queryFn: () =>
      Promise.all(
        showcaseIds.map((id) =>
          base44.entities.ClassicWorkspaceComment.filter({ showcase_id: id }, '-created_date', 500),
        ),
      ).then((rows) => rows.flat()),
    enabled: showcaseIds.length > 0,
  });

  const sourceBuyers = buyers;
  const sourceShowcases = showcases;

  // Daisy fix: the old chart was an all-time running total titled "last 30 days".
  // Now it is honest: new buyers per day for the last 30 days (UI-side bucketing only).
  const chartData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (29 - i));
      return { key: d.toDateString(), day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), buyers: 0 };
    });
    const index = new Map(days.map((d, i) => [d.key, i]));
    sourceBuyers.forEach((lead) => {
      const raw = lead.created_date || lead.first_visit_at;
      if (!raw) return;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return;
      d.setHours(0, 0, 0, 0);
      const i = index.get(d.toDateString());
      if (i !== undefined) days[i].buyers += 1;
    });
    return days;
  }, [sourceBuyers]);
  const chartHasData = chartData.some((d) => d.buyers > 0);
  const insights = useMemo(
    () =>
      sourceBuyers.length
        ? buildDemoInsights(sourceBuyers, sourceShowcases)
        : [{ text: 'Share your listings to start capturing buyer journey signals.', type: 'info' }],
    [sourceBuyers, sourceShowcases],
  );

  const funnel = useMemo(() => {
    const viewed = sourceBuyers.length;
    const saved = sourceBuyers.filter((l) => (l.saved_properties || []).length > 0).length;
    const shared = sourceBuyers.filter(
      (l) => (l.shared_properties || []).length > 0 || (l.listing_shares || 0) > 0,
    ).length;
    const discussed = sourceBuyers.filter(
      (l) => (l.ai_chat_messages || 0) > 0 || (l.collaborators_count || 0) > 0,
    ).length;
    const ready = sourceBuyers.filter(
      (l) => l.purchase_readiness === 'Ready to Buy' || l.status === 'Hot',
    ).length;
    return [
      { stage: 'Viewed', value: viewed },
      { stage: 'Saved', value: saved },
      { stage: 'Shared', value: shared },
      { stage: 'Discussion', value: discussed },
      { stage: 'Ready / Hot', value: ready },
    ];
  }, [sourceBuyers]);

  const byCity = useMemo(() => {
    const map = new Map();
    sourceBuyers.forEach((b) => {
      const city = b.city || 'Unknown';
      map.set(city, (map.get(city) || 0) + 1);
    });
    return [...map.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [sourceBuyers]);

  const listingEngagement = useMemo(() => {
    const list = sourceShowcases || [];
    return list.map((s) => {
      const listingBuyers = sourceBuyers.filter((b) => b.showcase_id === s.id);
      const saves = listingBuyers.filter((b) => (b.saved_properties || []).includes(s.id)).length;
      const buyerListingShares = listingBuyers.reduce(
        (sum, b) => sum + (b.listing_shares || 0) + ((b.shared_properties || []).includes(s.id) ? 1 : 0),
        0,
      );
      const shares = buyerListingShares + (s.realtor_share_count || 0);
      const commentCount = comments.filter((c) => c.showcase_id === s.id).length;
      return {
        id: s.id,
        title: s.address || s.title,
        address: s.address,
        views: s.view_count || listingBuyers.reduce((sum, b) => sum + (b.number_of_visits || 0), 0),
        saves,
        shares,
        comments: commentCount,
        buyers: listingBuyers.length,
      };
    });
  }, [sourceBuyers, sourceShowcases, comments]);

  const totalSaves = sourceBuyers.reduce((s, b) => s + (b.saved_properties?.length || 0), 0);
  // Total must equal the sum of per-listing rows (same formula as listingEngagement.shares).
  const totalShares = listingEngagement.reduce((s, row) => s + (row.shares || 0), 0);
  const commentCount = comments.length;

  const funnelAllZero = funnel.every((row) => !row.value);
  const cityEmpty = byCity.length === 0 || byCity.every((row) => !row.value);

  const metrics = [
    // Daisy fix: Buyers / Hot / Listings already lead the Home dashboard; Reports keeps the engagement trio.
    { title: 'Saves', value: totalSaves, icon: Bookmark, accent: 'bg-amber-500/10' },
    { title: 'Shares', value: totalShares, icon: Share2, accent: 'bg-purple-500/10' },
    { title: 'Comments', value: commentCount, icon: MessageSquare, accent: 'bg-primary/10' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6 md:px-8 md:py-7">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-none tracking-tight text-slate-900">Reports</h1>
          <p className="mt-1.5 text-[14px] leading-snug text-slate-500">
            Buyer journey across your live listings — real buyer leads, saves, shares, and comments.
          </p>
        </div>
      </div>

      {loadFailed ? (
        <LoadError
          title="Couldn't load your reports"
          onRetry={() => { refetchShowcases?.(); qc.invalidateQueries({ queryKey: ['listing-buyer-activity'] }); }}
        />
      ) : (
      <>
      <div className="grid grid-cols-3 gap-3">
        {metrics.map((m) => (
          <MetricCard key={m.title} {...m} />
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-card border border-border/60 rounded-xl p-5">
          <h2 className="font-display font-bold text-foreground mb-5 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> New buyers per day · last 30 days
          </h2>
          {chartHasData ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} interval={6} />
                <YAxis allowDecimals={false} domain={[0, (max) => Math.max(2, max)]} tickCount={3} width={32} tick={{ fill: '#64748B', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: '#F1F5F9' }} contentStyle={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 12, color: '#0F172A' }} />
                <Bar dataKey="buyers" name="New buyers" fill="hsl(217,91%,60%)" radius={[4, 4, 0, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-[220px] items-center justify-center rounded-xl border border-dashed border-border/50 bg-secondary/20 px-4 text-center">
              <p className="text-sm font-medium text-muted-foreground">No new buyers in the last 30 days yet.</p>
            </div>
          )}
        </div>

        <div className="bg-card border border-border/60 rounded-xl p-5">
          <h2 className="font-display font-bold text-foreground mb-4 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-primary" /> AI Insights
          </h2>
          <ul className="space-y-3">
            {insights.map((item) => (
              <li
                key={item.text}
                className="text-sm text-foreground/90 rounded-lg border border-border/40 bg-secondary/20 px-3 py-2"
              >
                {item.text}
              </li>
            ))}
          </ul>
          {sourceBuyers.length === 0 ? (
            <Link to="/app/listings" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
              Share a listing
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-card border border-border/60 rounded-xl p-5">
          <h2 className="font-display font-bold text-foreground mb-4">Buyer journey funnel</h2>
          {funnelAllZero ? (
            <div className="flex h-[220px] items-center justify-center rounded-xl border border-dashed border-border/50 bg-secondary/20 px-4 text-center">
              <p className="text-sm font-medium text-muted-foreground">Your funnel starts with the first view.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={funnel}>
                <CartesianGrid vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="stage" tick={{ fill: '#64748B', fontSize: 10 }} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="value" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-card border border-border/60 rounded-xl p-5">
          <h2 className="font-display font-bold text-foreground mb-4">Buyers by home city</h2>
          {cityEmpty ? (
            <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-border/40 bg-white px-6 text-center">
              <MapPin className="h-8 w-8 text-[#CBD5E1]" strokeWidth={1.75} aria-hidden />
              <p className="mt-3 text-[15px] font-semibold text-[#0F172A]">No buyer locations yet</p>
              <p className="mt-1 max-w-xs text-[13px] text-[#64748B]">
                Cities appear after buyers open a shared listing.
              </p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={byCity} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} role="presentation" aria-hidden="true">
                    {byCity.map((entry, i) => (
                      <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <ul className="mt-2 flex flex-wrap gap-2">
                {byCity.map((c, i) => (
                  <li key={c.name} className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    {c.name} ({c.value})
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <div className="bg-card border border-border/60 rounded-xl p-5 overflow-x-auto">
        <h2 className="font-display font-bold text-foreground mb-4">Listing engagement</h2>
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left py-2">Listing</th>
              <th className="text-right py-2">Buyers</th>
              <th className="text-right py-2">Views</th>
              <th className="text-right py-2">Saves</th>
              <th className="text-right py-2">Shares</th>
              <th className="text-right py-2">Comments</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {listingEngagement.map((row) => (
              <tr key={row.id}>
                <td className="py-2.5">
                  <p className="font-medium">{row.title}</p>
                  <p className="text-[11px] text-muted-foreground">{row.address}</p>
                </td>
                <td className="text-right tabular-nums">{row.buyers}</td>
                <td className="text-right tabular-nums">{row.views}</td>
                <td className="text-right tabular-nums">{row.saves}</td>
                <td className="text-right tabular-nums">{row.shares}</td>
                <td className="text-right tabular-nums">{row.comments}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </>
      )}
    </div>
  );
}
