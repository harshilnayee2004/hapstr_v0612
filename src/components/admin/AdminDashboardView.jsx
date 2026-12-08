/**
 * Admin dashboard (/admin) — presentational view, the denser sibling of the Realtor home.
 * Data arrives via props from features/admin/pages/AdminDashboardPage.jsx.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, Activity as ActivityIcon, Inbox, AlertTriangle } from 'lucide-react';
import { useReducedMotion, motion, AnimatePresence } from 'framer-motion';
import { Card, Enter, KpiCard, Segmented, CountChip, EmptyState, Skeleton } from '@/components/ds';
import DonutCard from '@/components/admin/charts/DonutCard';
import SignupsTrendCard from '@/components/admin/charts/SignupsTrendCard';
import Reveal from '@/components/admin/charts/Reveal';

export const ADMIN_RANGES = [
  { value: 'today', label: 'Today', period: 'today' },
  { value: 'week', label: '7d', period: '7d' },
  { value: 'month', label: '30d', period: '30d' },
  { value: 'quarter', label: '90d', period: '90d' },
  { value: 'all', label: 'All time', period: 'all time' },
];

function ContourField() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute right-0 top-0 hidden h-[120px] w-[480px] md:block"
      style={{
        opacity: 0.04,
        WebkitMaskImage: 'linear-gradient(to left, #000 30%, transparent), linear-gradient(to bottom, #000 30%, transparent)',
        WebkitMaskComposite: 'source-in',
        maskImage: 'linear-gradient(to left, #000 30%, transparent), linear-gradient(to bottom, #000 30%, transparent)',
        maskComposite: 'intersect',
      }}
    >
      <svg viewBox="0 0 480 120" className="h-full w-full" fill="none" stroke="#0F172A" strokeWidth="1">
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <path key={k} d={`M0 ${20 + k * 16} C 90 ${4 + k * 16}, 160 ${40 + k * 16}, 250 ${22 + k * 16} S 400 ${2 + k * 16}, 480 ${18 + k * 16}`} />
        ))}
      </svg>
    </div>
  );
}

function LivePill({ status }) {
  // Logic fix: claim "no errors" only when an error feed exists (status.available).
  const known = Boolean(status?.available) || status?.errors > 0;
  const ok = known && !status?.errors;
  const title = !known
    ? 'Live data · error feed not connected yet'
    : ok
      ? 'No recent errors · queues look clear'
      : `${status.errors} recent error${status.errors === 1 ? '' : 's'}`;
  return (
    <span
      title={title}
      className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ds-border bg-ds-surface px-2.5 text-[12px] font-medium text-ds-text-2"
    >
      <span className={`h-1.5 w-1.5 rounded-full ${!known ? 'bg-ds-icon-muted' : ok ? 'bg-ds-success' : 'bg-ds-error'}`} aria-hidden />
      {known && !ok ? 'Errors' : 'Live'}
    </span>
  );
}

function AttentionStrip({ items }) {
  if (!items.length) return null;
  return (
    <Card as="nav" aria-label="Needs attention" className="overflow-hidden">
      <ul className="flex flex-col divide-y divide-ds-divider md:h-12 md:flex-row md:items-stretch md:divide-x md:divide-y-0">
        <li className="hidden items-center gap-2 px-4 text-[14px] font-semibold text-ds-text-1 md:flex">
          Needs attention
        </li>
        {items.map((it) => (
          <li key={it.key} className="md:flex">
            <Link to={it.to} className="group flex h-12 items-center gap-2 px-4 text-[14px] text-ds-text-1 transition-colors hover:bg-[#F8FAFC]">
              {it.status === 'error' ? <AlertTriangle className="h-3.5 w-3.5 text-ds-error" aria-label="Failed" /> : null}
              <CountChip>{it.count}</CountChip>
              <span className="truncate">{it.label}</span>
              <ChevronRight className="ml-auto h-4 w-4 text-ds-icon-muted group-hover:text-ds-text-2 md:ml-1" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function KpiStrip({ kpis, crossfadeKey }) {
  const [more, setMore] = useState(false);
  const reduce = useReducedMotion();
  const primary = kpis.filter((k) => k.primary);
  const secondary = kpis.filter((k) => !k.primary);
  const cell = ({ key, primary: _primary, ...k }) => (
    <KpiCard key={key} bare countUp={false} LinkComponent={Link} {...k} />
  );
  return (
    <>
      {/* Desktop: one card, 8 equal cells, hairline dividers */}
      <Card as="section" aria-label="Key metrics" className="hidden overflow-hidden lg:block">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={crossfadeKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.12 : 0.16 }}
            className="grid min-h-[96px] divide-x divide-ds-divider"
            style={{ gridTemplateColumns: `repeat(${kpis.length}, minmax(0, 1fr))` }}
          >
            {kpis.map(cell)}
          </motion.div>
        </AnimatePresence>
      </Card>
      {/* Phone/tablet: 2x2 primary + disclosure */}
      <section aria-label="Key metrics" className="lg:hidden">
        <Card className="overflow-hidden">
          <div className="grid grid-cols-2 divide-ds-divider [&>*:nth-child(odd)]:border-r [&>*:nth-child(n+3)]:border-t [&>*]:border-ds-divider">
            {primary.map(cell)}
          </div>
          {more ? (
            <div className="grid grid-cols-2 border-t border-ds-divider [&>*:nth-child(odd)]:border-r [&>*:nth-child(n+3)]:border-t [&>*]:border-ds-divider">
              {secondary.map(cell)}
            </div>
          ) : null}
        </Card>
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          aria-expanded={more}
          className="mx-auto mt-1 flex h-10 items-center gap-1 px-3 text-[14px] font-medium text-ds-text-2 hover:text-ds-text-1"
        >
          {more ? 'Show less' : `Show ${secondary.length} more`}
          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${more ? 'rotate-180' : ''}`} />
        </button>
      </section>
    </>
  );
}

function ListCard({ title, to, rows, emptyText, loaded, className = '' }) {
  return (
    <Card className={`flex flex-col overflow-hidden ${className}`} aria-label={title}>
      <div className="flex h-11 items-center justify-between border-b border-ds-divider px-4">
        <h2 className="text-[14px] font-semibold text-ds-text-1">{title}</h2>
        {to ? <Link to={to} className="text-[12px] font-medium text-ds-text-2 hover:text-ds-text-1">View all</Link> : null}
      </div>
      {rows.length ? (
        <ul className="divide-y divide-ds-divider">
          {rows.slice(0, 5).map((row) => (
            <li key={row.id} className="flex h-[52px] items-center justify-between gap-3 px-4 transition-colors hover:bg-[#F8FAFC] lg:h-11">
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-medium leading-5 text-ds-text-1">{row.primary}</span>
                {row.secondary ? <span className="block truncate text-[12px] leading-4 text-ds-text-2" title={row.secondary}>{row.secondary}</span> : null}
              </span>
              {row.meta ? <span className="num shrink-0 text-[12px] text-ds-text-3">{row.meta}</span> : null}
            </li>
          ))}
        </ul>
      ) : loaded ? (
        <EmptyState icon={Inbox} title={emptyText} compact />
      ) : (
        <div className="space-y-0 divide-y divide-ds-divider">{[0, 1, 2, 3, 4].map((k) => <div key={k} className="flex h-11 items-center px-4"><Skeleton className="h-3 w-2/3" /></div>)}</div>
      )}
    </Card>
  );
}

function ActivityCard({ items, loaded, wide = false, className = '' }) {
  return (
    <Card className={`flex flex-col overflow-hidden ${wide ? '' : 'lg:h-[296px]'} ${className}`} aria-label="Recent activity">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-ds-divider px-4">
        <h2 className="text-[14px] font-semibold text-ds-text-1">Recent activity</h2>
      </div>
      {items.length ? (
        <ul
          className={wide ? 'grid grid-flow-col grid-cols-2 grid-rows-4 gap-x-6 px-0' : 'min-h-0 flex-1 divide-y divide-ds-divider overflow-y-auto focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0F172A]'}
          // A scrollable list must be reachable by keyboard (WCAG 2.1.1).
          {...(wide ? {} : { tabIndex: 0, 'aria-label': 'Recent activity list' })}
        >
          {items.slice(0, 8).map((a) => (
            <li key={a.id} className={`flex min-h-[40px] items-center justify-between gap-3 px-4 py-2 transition-colors hover:bg-[#F8FAFC] ${wide ? 'border-b border-ds-divider' : ''}`}>
              <p className="min-w-0 truncate text-[14px] leading-5 text-ds-text-1" title={a.text}>{a.text}</p>
              <span className="num shrink-0 text-[12px] text-ds-text-3">{a.when}</span>
            </li>
          ))}
        </ul>
      ) : loaded ? (
        <EmptyState icon={ActivityIcon} title="No live activity yet" description="Shows up as buyers and realtors use HapSTR." compact className="flex-1" />
      ) : (
        <div className="divide-y divide-ds-divider">{[0, 1, 2, 3, 4, 5].map((k) => <div key={k} className="flex h-10 items-center px-4"><Skeleton className="h-3 w-3/4" /></div>)}</div>
      )}
    </Card>
  );
}

function AdminSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard" className="space-y-3 lg:space-y-4">
      <Skeleton className="hidden h-[96px] !rounded-[12px] lg:block" />
      <Skeleton className="h-[176px] !rounded-[12px] lg:hidden" />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-4">
        <Card className="h-[260px] p-4 lg:col-span-8 lg:h-[296px]"><Skeleton className="h-4 w-32" /><div className="mt-6 flex h-[160px] items-end gap-[3%] px-6 lg:h-[200px]">{[38, 62, 24, 80, 46, 30, 56].map((v, k) => <Skeleton key={k} className="flex-1 !rounded-[3px]" style={{ height: `${v}%` }} />)}</div></Card>
        <Card className="h-[260px] p-4 lg:col-span-4 lg:h-[296px]"><Skeleton className="h-4 w-28" /><div className="mt-8 flex items-center gap-5"><div className="ds-skel h-[144px] w-[144px] shrink-0 !rounded-full" style={{ WebkitMaskImage: 'radial-gradient(circle, transparent 55.5px, #000 56px)', maskImage: 'radial-gradient(circle, transparent 55.5px, #000 56px)' }} /><div className="flex-1 space-y-3"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" /></div></div></Card>
      </div>
      <div className="hidden grid-cols-3 gap-4 lg:grid">
        {[0, 1, 2].map((k) => <Skeleton key={k} className="h-[264px] !rounded-[12px]" />)}
      </div>
    </div>
  );
}

const LIST_TABS = [
  { value: 'signups', label: 'Signups' },
  { value: 'listings', label: 'Listings' },
  { value: 'workspaces', label: 'Wksp' },
  { value: 'activity', label: 'Activity' },
];

export default function AdminDashboardView({
  range,
  onRangeChange,
  rangeError,
  onRetryRange,
  rangeRetrying,
  showSkeleton,
  waiting = false,
  isError,
  onRetry,
  retrying,
  status,
  attention = [],
  kpis = [],
  trend = { series: null, status: 'loading' },
  roleMix = { rows: [], status: 'loading' },
  statusMixes = {},
  lists = { signups: [], listings: [], workspaces: [] },
  activity = [],
  loaded = false,
}) {
  const [tab, setTab] = useState('signups');
  const [moreCharts, setMoreCharts] = useState(false);
  // Listing-status / lead-status donuts render only when real data arrives (see statusMixes).
  const mixCards = [
    statusMixes.listingStatus && { key: 'listing-status', props: { title: 'Listings by status', period: 'Now', unit: 'listings', ...statusMixes.listingStatus } },
    statusMixes.leadStatus && { key: 'lead-status', props: { title: 'Lead status', period: statusMixes.leadStatus.period || 'Now', unit: 'leads', ...statusMixes.leadStatus } },
  ].filter(Boolean);
  const activitySpan = ['lg:col-span-12', 'lg:col-span-8', 'lg:col-span-4'][mixCards.length] || 'lg:col-span-4';
  const r = ADMIN_RANGES.find((x) => x.value === range) || ADMIN_RANGES[0];
  const periodLabel = { all: 'All time', today: 'Today', week: 'Last 7 days', month: 'Last 30 days', quarter: 'Last 90 days' }[r.value] || `Last ${r.period}`;

  return (
    <div className="ds relative mx-auto w-full max-w-[1360px] text-[14px]">
      <ContourField />
      {/* Header row */}
      <header className="ds-enter relative flex flex-col gap-3 pb-4 lg:h-14 lg:flex-row lg:items-center lg:justify-between lg:pb-0">
        <div className="flex items-center gap-3">
          <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.02em] text-ds-text-1 lg:text-[28px]">Dashboard</h1>
          <LivePill status={status} />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Segmented options={ADMIN_RANGES} value={r.value} onChange={onRangeChange} ariaLabel="Date range" full className="sm:w-auto" />
        </div>
      </header>
      {rangeError ? (
        <p role="status" className="mb-3 text-[12px] text-ds-text-2">
          Couldn’t load totals for {periodLabel.toLowerCase()}.{' '}
          <button type="button" onClick={onRetryRange} disabled={rangeRetrying} className="font-semibold text-ds-text-1 underline underline-offset-2">
            {rangeRetrying ? 'Retrying…' : 'Retry'}
          </button>
        </p>
      ) : null}

      {showSkeleton ? (
        <div className="mt-3 lg:mt-4"><AdminSkeleton /></div>
      ) : waiting ? (
        <div className="mt-3 min-h-[60vh]" aria-busy="true" />
      ) : isError ? (
        <Card className="mt-4 flex items-center justify-between gap-3 px-4 py-3">
          <span className="flex items-center gap-2 text-[14px] text-ds-text-1"><AlertTriangle className="h-4 w-4 text-ds-error" />Failed to load dashboard metrics.</span>
          <button type="button" onClick={onRetry} className="text-[14px] font-semibold text-ds-text-1 underline underline-offset-2">{retrying ? 'Retrying…' : 'Retry'}</button>
        </Card>
      ) : (
        <div className="mt-3 space-y-3 lg:mt-4 lg:space-y-4">
          {attention.length ? <Enter i={0} stagger={50}><AttentionStrip items={attention} /></Enter> : null}
          <Enter i={1} stagger={50}><KpiStrip kpis={kpis} crossfadeKey={r.value} /></Enter>

          {/* Charts: signups per day + who signed up */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-4">
            <Reveal i={0} className="lg:col-span-8">
              <SignupsTrendCard
                series={trend.series}
                status={trend.status}
                // "Today" still shows the last 7 days (today = the dashed, incomplete bar).
                periodLabel={trend.periodLabel || (r.value === 'today' ? 'Last 7 days' : periodLabel)}
                rangeKey={r.value}
                onPickRange={onRangeChange}
                className="h-full lg:h-[296px]"
              />
            </Reveal>
            <Reveal i={1} className="lg:col-span-4">
              <DonutCard
                title="Signups by role"
                period={periodLabel}
                unit="signups"
                rows={roleMix.rows}
                status={roleMix.status}
                footnote={roleMix.footnote}
                caption="Registered accounts · internal excluded"
                emptyText={r.value === 'all' ? 'No signups yet' : `No signups ${periodLabel.toLowerCase().replace(/^last/, 'in the last')}`}
                onRetry={onRetryRange}
                className="h-full lg:h-[296px]"
              />
            </Reveal>
          </div>

          {/* Status mixes (hidden until Hep wires the data) + activity */}
          <div className={`${mixCards.length ? 'grid' : 'hidden lg:grid'} grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-4`}>
            {mixCards.map((m, k) => (
              <Reveal key={m.key} i={2 + k} className={`lg:col-span-4 ${k >= 1 && !moreCharts ? 'hidden lg:block' : ''}`}>
                <DonutCard {...m.props} className="h-full lg:h-[264px]" />
              </Reveal>
            ))}
            <Reveal i={2 + mixCards.length} className={`hidden lg:block ${activitySpan}`}>
              <ActivityCard items={activity} loaded={loaded} wide={mixCards.length === 0} className={mixCards.length ? 'lg:!h-[264px]' : ''} />
            </Reveal>
          </div>
          {mixCards.length > 1 ? (
            <button
              type="button"
              onClick={() => setMoreCharts((v) => !v)}
              aria-expanded={moreCharts}
              className="mx-auto flex h-10 items-center gap-1 px-3 text-[14px] font-medium text-ds-text-2 hover:text-ds-text-1 lg:hidden"
            >
              {moreCharts ? 'Show fewer charts' : `Show ${mixCards.length - 1} more chart${mixCards.length - 1 === 1 ? '' : 's'}`}
              <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${moreCharts ? 'rotate-180' : ''}`} />
            </button>
          ) : null}

          {/* Desktop: three compact tables */}
          <Reveal i={3} className="hidden grid-cols-3 items-start gap-4 lg:grid">
            <ListCard title="Signups" to="/admin/users" rows={lists.signups} emptyText="No signups yet" loaded={loaded} />
            <ListCard title="Listings" to="/admin/listings" rows={lists.listings} emptyText="No listings yet" loaded={loaded} />
            <ListCard title="Workspaces" to="/admin/workspaces" rows={lists.workspaces} emptyText="No workspaces yet" loaded={loaded} />
          </Reveal>

          {/* Phone: one switcher */}
          <Reveal i={3} className="space-y-2 lg:hidden">
            <Segmented options={LIST_TABS} value={tab} onChange={setTab} ariaLabel="Lists" full />
            {tab === 'activity' ? (
              <ActivityCard items={activity} loaded={loaded} />
            ) : (
              <ListCard
                title={LIST_TABS.find((t) => t.value === tab)?.label === 'Wksp' ? 'Workspaces' : LIST_TABS.find((t) => t.value === tab)?.label}
                to={`/admin/${tab === 'signups' ? 'users' : tab}`}
                rows={lists[tab] || []}
                emptyText={`No ${tab} yet`}
                loaded={loaded}
              />
            )}
          </Reveal>
        </div>
      )}
    </div>
  );
}
