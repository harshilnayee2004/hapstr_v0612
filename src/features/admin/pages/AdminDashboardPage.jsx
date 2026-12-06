import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { formatDistanceToNowStrict } from 'date-fns';
import useAdminDashboardDuration from '@/components/admin/useAdminDashboardDuration';
import { trackAmplitude } from '@/lib/amplitude';
import { useAdminDashboard } from '@/features/admin/hooks/useAdminData';
import { useAdminFeedbackUnread } from '@/features/admin/hooks/useAdminFeedbackUnread';
import { formatCount, periodDelta } from '@/lib/adminDashboardMetrics';
import { buildLeadStatusMix } from '@/lib/adminStatusMix';
import { useDelayedLoading } from '@/components/ds';
import AdminDashboardView, { ADMIN_RANGES } from '@/components/admin/AdminDashboardView';

const fin = (n) => (Number.isFinite(n) ? n : null);
const pct = (n, d) => (Number.isFinite(n) && d > 0 ? `${((100 * n) / d).toFixed(1)}%` : null);
const shortAgo = (at) => {
  const t = at ? Date.parse(at) : NaN;
  return Number.isFinite(t) ? formatDistanceToNowStrict(new Date(t)).replace(/ (\w)\w*$/, '$1').replace(' ', '') : '';
};
/** Sparkline only when the series exists and has at least one non-zero day. */
const sparkOf = (points) => (Array.isArray(points) && points.some(Boolean) ? points : null);

/** Collapse consecutive events with the same text-stem by the same actor ("· active on 3 listings"). */
export function groupActivity(items = []) {
  const out = [];
  for (const item of items) {
    const prev = out[out.length - 1];
    const stem = String(item.text || '').replace(/·.*$/, '').trim();
    if (prev && prev.text === item.text && !/active on a listing$/.test(stem)) {
      prev.count += 1;
      prev.dupes = prev.count;
      continue;
    }
    if (prev && prev.stem === stem && /active on a listing$/.test(stem)) {
      prev.count += 1;
      prev.text = `${stem.replace(/ active on a listing$/, '')} · active on ${prev.count} listings`;
      continue;
    }
    out.push({ ...item, stem, count: 1 });
  }
  return out.map((a) => ({ id: a.id, text: a.dupes ? `${a.text} ×${a.dupes}` : a.text, when: shortAgo(a.at) }));
}

/** Workspace row: name first; address (when not already in the name) and owner underneath. */
export function workspaceRow(w) {
  const name = w?.name || w?.address || 'Untitled workspace';
  const address = w?.address && !String(name).includes(w.address) ? w.address : null;
  const owner = w?.owner && w.owner !== '—' ? w.owner : null;
  return { id: w?.id, primary: name, secondary: [address, owner].filter(Boolean).join(' · ') || null };
}

export default function AdminDashboardPage() {
  const { data, isLoading, isError, refetch, isFetching } = useAdminDashboard();
  // null until known (logic fix): never treat "unknown" as 0.
  const feedbackUnread = useAdminFeedbackUnread();
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    trackAmplitude('admin_dashboard_viewed');
  }, []);

  const range = ADMIN_RANGES.some((r) => r.value === params.get('range')) ? params.get('range') : 'week';
  const r = ADMIN_RANGES.find((x) => x.value === range);
  const setRange = (value) => {
    const next = new URLSearchParams(params);
    next.set('range', value);
    setParams(next, { replace: true });
  };

  const kpis = data?.kpis;
  const duration = useAdminDashboardDuration(range, Boolean(kpis));
  const isAllTime = range === 'all';
  const people = isAllTime ? kpis : duration.data?.people;
  const pending = !isAllTime && duration.isPending;
  const showSkeleton = useDelayedLoading(isLoading && !kpis);
  const loaded = Boolean(data) && !isLoading;

  const model = useMemo(() => {
    const p = r.period;
    const v = fin(people?.visitors ?? people?.totalUsers);
    const prev = isAllTime ? null : duration.data?.previous;
    const series = isAllTime ? null : duration.data?.series;
    // Range rows stay "…" while loading; '—' when the source is missing (never a fake 0).
    const val = (n, isPending = pending) => (isPending ? '…' : fin(n) ?? '—');
    const delta = (cur, before) => (prev && !pending ? periodDelta(cur, before, prev.label) : null);
    const listingsCapped = Boolean(duration.data?.listingsCapped);
    const listingsValue = duration.isPending
      ? '…'
      : formatCount(duration.data?.listings, { capped: listingsCapped }) ?? '—';
    const kpiList = [
      {
        key: 'visitors', label: 'Visitors', period: p, value: val(v),
        // Unique visitors can't be compared by subtraction, so no delta here.
        sub: isAllTime ? 'Unique · same as landing' : 'Unique visitors in range',
        primary: true, to: '/admin/analytics',
      },
      {
        key: 'signups', label: 'Signups', period: p, value: val(people?.signedUpUsers),
        delta: delta(people?.signedUpUsers, prev?.signedUpUsers), spark: sparkOf(series?.signups),
        sub: people?.internalExcludedLabel || 'Accounts', primary: true, to: '/admin/users',
      },
      {
        key: 'listings', label: 'Listings', period: p, value: listingsValue,
        // Delta/sparkline only when the fetched page fully covers the windows (else a lower bound).
        delta: listingsCapped ? null : delta(duration.data?.listings, prev?.listings),
        spark: listingsCapped ? null : sparkOf(series?.listings),
        sub: listingsCapped ? 'Lower bound · newest 500 fetched' : 'Internal excluded', primary: true, to: '/admin/listings',
      },
      // "Tour folders" replaces the old duplicate Workspaces card — pending Harshil's OK.
      { key: 'folders', label: 'Tour folders', period: p, value: val(duration.data?.folders, duration.isPending), sub: 'Internal not excluded', to: '/admin/folders' },
      // AI requests only exist as a running total — label it honestly rather than mixing periods.
      { key: 'ai', label: 'AI requests', period: null, value: fin(kpis?.aiRequestsToday) ?? '—', sub: 'All time' },
      { key: 'conv', label: 'Conversion', period: p, value: pending ? '…' : pct(people?.signedUpUsers, v) ?? '—', sub: 'Visitor → signup', primary: true },
    ];
    // Funnel card removed: its steps aren't nested and "per 100 visitors" rates can exceed 100%.
    const trendStatus = isAllTime ? 'unavailable'
      : duration.isPending ? 'loading'
        : duration.isError ? 'error'
          : Array.isArray(series?.signups) && series.signups.length ? 'ready' : 'unavailable';
    const trend = { series: trendStatus === 'ready' ? series : null, status: trendStatus };

    // Signups by role — replaces the Buyers / Realtors KPI cards (same numbers, one place).
    const b = fin(people?.buyers);
    const rl = fin(people?.realtors);
    const su = fin(people?.signedUpUsers);
    const roleReady = b != null && rl != null && su != null;
    const roleStatus = pending ? 'loading' : !isAllTime && duration.isError ? 'error' : roleReady ? 'ready' : (isLoading ? 'loading' : 'error');
    const roleDelta = (label, cur, before) => {
      const d = delta(cur, before);
      if (!d || d.direction === 'flat') return d ? `${label} no change` : null;
      const n = d.text.replace(/^\+/, '').replace(/ vs .*$/, '');
      // "new" = nothing in the prior period: show "+n" (same wording as the KPI cards), not a % or arrow.
      return d.direction === 'new' ? `${label} +${n}` : `${label} ${d.direction === 'down' ? '▼' : '▲'} ${n}`;
    };
    const roleDeltas = prev && !pending ? [roleDelta('Buyers', b, prev.buyers), roleDelta('Realtors', rl, prev.realtors)].filter(Boolean) : [];
    const roleMix = {
      status: roleStatus,
      rows: roleReady ? [
        { key: 'buyers', label: 'Buyers', count: b, color: '#0F172A' },
        { key: 'realtors', label: 'Realtors', count: rl, color: '#64748B' },
        { key: 'other', label: 'Other roles', count: Math.max(0, su - b - rl), hatch: true },
      ] : [],
      footnote: roleDeltas.length ? `${prev.label.replace(/^vs /, 'Vs ')}: ${roleDeltas.join(' · ')}` : null,
    };
    const recent = data?.recent || {};
    const lists = {
      signups: (recent.signups || []).map((u) => ({ id: u.id, primary: u.name || u.email, secondary: u.email && u.name ? u.email : null })),
      listings: (recent.listings || []).map((l) => ({ id: l.id, primary: l.address, secondary: l.owner })),
      workspaces: (recent.workspaces || []).map(workspaceRow),
    };
    const errors = (recent.errors || []).length;
    const attention = [
      feedbackUnread > 0 && { key: 'fb', count: feedbackUnread > 99 ? '99+' : feedbackUnread, label: 'new feedback', to: '/admin/feedback' },
      errors > 0 && { key: 'err', count: errors, label: `failed job${errors === 1 ? '' : 's'}`, to: '/admin/settings', status: 'error' },
      // Listings awaiting approval: not shown — Showcase has no approval/moderation status
      // (only active/draft/archived), so there is nothing honest to count yet.
    ].filter(Boolean);
    // Status donuts — hidden (undefined) when the source isn't available; never faked.
    const listingStatus = duration.isPending ? { status: 'loading', rows: [] }
      : duration.data?.listingStatusMix ?? (duration.isError ? { status: 'error', rows: [] } : undefined);
    const rangeSince = isAllTime ? null : duration.data?.since;
    const leadStatus = !Array.isArray(data?.statusLeads) ? (isLoading ? { status: 'loading', rows: [] } : undefined)
      : pending ? { status: 'loading', rows: [] }
        : !isAllTime && !rangeSince ? (duration.isError ? { status: 'error', rows: [] } : undefined)
          : buildLeadStatusMix(data.statusLeads, {
            since: rangeSince,
            rawCount: data.leadsRawCount,
            periodLabel: { all: 'Now', today: 'Today', week: 'Last 7 days', month: 'Last 30 days', quarter: 'Last 90 days' }[r.value] || 'In range',
          });
    const statusMixes = {
      ...(listingStatus ? { listingStatus } : {}),
      ...(leadStatus ? { leadStatus } : {}),
    };
    return {
      kpiList, trend, roleMix, lists, attention, errors, statusMixes,
      // Only claim "no errors" when an error feed actually exists (none is wired yet).
      errorsAvailable: Boolean(recent.errorsAvailable),
      activity: groupActivity(data?.activities || []),
    };
  }, [people, pending, isAllTime, duration.data, duration.isPending, duration.isError, isLoading, kpis, data, feedbackUnread, r.period, r.value]);

  return (
    <AdminDashboardView
      range={range}
      onRangeChange={setRange}
      rangeError={duration.isError}
      onRetryRange={() => duration.refetch()}
      rangeRetrying={duration.isFetching}
      showSkeleton={showSkeleton}
      waiting={isLoading && !kpis}
      isError={isError && !kpis}
      onRetry={() => refetch()}
      retrying={isFetching}
      status={{ errors: model.errors, available: model.errorsAvailable }}
      attention={loaded ? model.attention : []}
      kpis={model.kpiList}
      trend={model.trend}
      roleMix={model.roleMix}
      // Listing-status / lead-status donuts: real counts only (lib/adminStatusMix.js); absent → hidden.
      statusMixes={model.statusMixes}
      lists={model.lists}
      activity={model.activity}
      loaded={loaded}
    />
  );
}
