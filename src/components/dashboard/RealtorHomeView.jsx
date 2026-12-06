/**
 * Realtor home (/app) — presentational view on the shared design system.
 * All data comes in via props from pages/Dashboard.jsx (no fetching here).
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ChevronRight, Plus, Share2, QrCode, Camera, LineChart as LineChartIcon,
  Check, Activity as ActivityIcon,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, Line, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import { useReducedMotion } from 'framer-motion';
import {
  Card, Enter, KpiCard, Segmented, CountChip, EmptyState, Skeleton, buttonClass,
} from '@/components/ds';

export const REALTOR_RANGES = [
  { value: 'today', label: 'Today', days: 1, period: 'today', chartDays: 7 },
  { value: '7d', label: '7d', days: 7, period: '7d', chartDays: 7 },
  { value: '30d', label: '30d', days: 30, period: '30d', chartDays: 30 },
];

/* ───────────── Hero line-art (inline SVG, white 1px @ 4–5%, masked) ───────────── */
function HeroLineArt() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -bottom-6 -right-8 h-[140px] w-[200px] opacity-[0.04] md:-bottom-8 md:-right-10 md:h-[200px] md:w-[320px] md:opacity-[0.05]"
      style={{
        WebkitMaskImage: 'linear-gradient(to left, #000 40%, transparent 100%)',
        maskImage: 'linear-gradient(to left, #000 40%, transparent 100%)',
      }}
    >
      <svg viewBox="0 0 320 200" className="h-full w-full" fill="none" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
        <g className="ds-drift">
          <path d="M-20 168 C 40 150, 90 176, 150 160 S 260 140, 340 156" />
          <path d="M-20 184 C 50 166, 110 192, 170 176 S 270 158, 340 172" />
          <path d="M-20 152 C 30 136, 80 158, 140 144 S 250 124, 340 138" />
          <path d="M-20 198 C 60 184, 120 206, 190 192 S 280 176, 340 188" />
        </g>
        {/* gable + chimney */}
        <path d="M150 150 V 96 L 205 52 L 260 96 V 150" />
        <path d="M232 74 V 52 H 246 V 85" />
        <path d="M188 150 V 116 H 222 V 150" />
        <path d="M140 104 L 205 52 L 270 104" />
      </svg>
    </div>
  );
}

/* ───────────── Today hero (state-aware) ───────────── */
function TodayHero({ state, openHouse, listingCount }) {
  let eyebrow = 'Today';
  let title = 'Start an open house';
  let context = 'Get your QR code, share the link, and watch visitors arrive live.';
  let cta = { to: '/app/open-houses', label: 'Start open house', icon: Camera };
  let live = false;

  if (state === 'live' && openHouse) {
    live = true;
    eyebrow = 'Live now';
    title = openHouse.address;
    context = 'Open house in progress. Visitors appear on the wall as they scan in.';
    cta = { to: openHouse.id ? `/app/open-houses/${openHouse.id}` : '/app/open-houses', label: 'Open wall', icon: null };
  } else if (state === 'scheduled' && openHouse) {
    title = `Open house · ${openHouse.timeLabel}`;
    context = openHouse.address;
    cta = { to: '/app/open-houses', label: 'Start', icon: Camera };
  } else if (state === 'setup') {
    eyebrow = 'Get started';
    title = 'Add your first home';
    context = 'Upload a listing to share it, host open houses and see who is interested.';
    cta = { to: '/app/listings?upload=1', label: 'Add a home', icon: Plus };
  }
  const Icon = cta.icon;

  return (
    <section
      aria-label="Today"
      className="relative flex min-h-[168px] flex-col justify-between gap-5 overflow-hidden rounded-[16px] bg-ds-hero p-5 text-white md:h-[200px] md:gap-0 md:p-6"
    >
      <HeroLineArt />
      <div className="relative min-w-0">
        <p className="flex items-center gap-2 text-[12px] font-medium uppercase leading-4 tracking-[0.08em] text-[#94A3B8]">
          {live ? <span className="relative flex h-2 w-2"><span className="absolute inset-0 rounded-full bg-[#4ADE80]" /></span> : null}
          {eyebrow}
        </p>
        <h2 className="mt-2 truncate text-[20px] font-semibold leading-7 md:text-[24px] md:leading-8">{title}</h2>
        <p className="mt-1 line-clamp-2 max-w-[46ch] text-[14px] leading-5 text-[#CBD5E1]">{context}</p>
      </div>
      <div className="relative flex items-center gap-3">
        <Link to={cta.to} className={`${buttonClass('inverse')} flex-1 md:flex-none md:px-5`}>
          {Icon ? <Icon className="h-4 w-4" strokeWidth={2} /> : null}
          {cta.label}
          <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </Link>
        {live ? (
          <p className="num ml-auto hidden items-baseline gap-2 text-right md:flex">
            <span className="text-[32px] font-semibold leading-10 text-white">{Number(openHouse.visitors || 0).toLocaleString()}</span>
            <span className="text-[13px] text-[#94A3B8]">{Number(openHouse.visitors || 0) === 1 ? 'visitor' : 'visitors'} today</span>
          </p>
        ) : null}
        {live ? (
          <p className="num shrink-0 text-[13px] text-[#CBD5E1] md:hidden">{Number(openHouse.visitors || 0).toLocaleString()} {Number(openHouse.visitors || 0) === 1 ? 'visitor' : 'visitors'} today</p>
        ) : null}
        {!live && state !== 'setup' && listingCount > 0 ? (
          <p className="num hidden text-[13px] text-[#94A3B8] md:block">
            {listingCount} listing{listingCount === 1 ? '' : 's'} live
          </p>
        ) : null}
      </div>
    </section>
  );
}

/* ───────────── Needs you / setup checklist ───────────── */
function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '·';
}

function NeedsYou({ items, total }) {
  return (
    <Card className="flex h-full flex-col overflow-hidden" aria-label="Needs you">
      <div className="flex items-center justify-between px-4 pb-1 pt-4">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-[22px] text-ds-text-1">
          Needs you
          <CountChip>{total ? `${total} new` : null}</CountChip>
        </h2>
        <Link to="/app/buyer-intelligence" className="tap44 text-[13px] font-medium text-ds-text-2 hover:text-ds-text-1">
          See all
        </Link>
      </div>
      <ul className="flex-1 px-2 pb-2">
        {items.slice(0, 3).map((item) => (
          <li key={item.id}>
            <Link
              to={item.to}
              className="group flex min-h-[56px] items-center gap-3 rounded-[8px] px-2 py-1.5 transition-colors hover:bg-[#F8FAFC] md:min-h-[48px]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ds-surface-2 text-[12px] font-semibold text-ds-text-2">
                {initials(item.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block line-clamp-2 text-[14px] font-medium leading-5 text-ds-text-1 md:truncate md:line-clamp-none">{item.text}</span>
                <span className="block truncate text-[12px] leading-4 text-ds-text-3">{item.when}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-ds-icon-muted transition-colors group-hover:text-ds-text-2" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SetupChecklist({ steps }) {
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <Card className="flex h-full flex-col p-4" aria-label="Get set up">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold leading-[22px] text-ds-text-1">Get set up</h2>
        <span className="num text-[13px] text-ds-text-3">{doneCount} of {steps.length}</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-ds-surface-2">
        <div className="h-full rounded-full bg-ds-text-1 transition-[width] duration-300 ease-ds-out" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ol className="mt-3 flex-1 space-y-1">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link to={s.to} className="group flex h-10 items-center gap-3 rounded-[8px] px-1 hover:bg-[#F8FAFC]">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold ${s.done ? 'border-ds-text-1 bg-ds-text-1 text-white' : 'border-ds-border text-ds-text-3'}`}>
                {s.done ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : i + 1}
              </span>
              <span className={`flex-1 truncate text-[14px] ${s.done ? 'text-ds-text-3 line-through decoration-ds-icon-muted' : 'font-medium text-ds-text-1'}`}>{s.label}</span>
              {!s.done ? <ChevronRight className="h-4 w-4 text-ds-icon-muted group-hover:text-ds-text-2" /> : null}
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ───────────── Quick actions (phone) + New menu (desktop) ───────────── */
const QUICK = [
  { to: '/app/listings?upload=1', label: 'Add listing', icon: Plus },
  { to: '/app/listings', label: 'Share', icon: Share2, share: 'link' },
  { to: '/app/open-houses', label: 'QR', icon: QrCode, share: 'qr' },
];

/** Daisy fix: Share and QR open the share sheet right here (one tap) when a listing exists. */
function QuickActions({ onShare }) {
  const cls = `${buttonClass('ghost', { size: 'md' })} !gap-1.5 !px-2`;
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-3 gap-2 md:hidden">
      {QUICK.map(({ to, label, icon: Icon, share }) => {
        const body = (
          <>
            <Icon className="h-4 w-4 shrink-0 text-ds-text-2" strokeWidth={1.75} />
            <span className="whitespace-nowrap text-[13px]">{label}</span>
          </>
        );
        return share && onShare ? (
          <button key={label} type="button" onClick={() => onShare(share)} className={cls}>{body}</button>
        ) : (
          <Link key={label} to={to} className={cls}>{body}</Link>
        );
      })}
    </nav>
  );
}

const NEW_ITEMS = [
  { to: '/app/listings?upload=1', label: 'Add listing', icon: Plus },
  { to: '/app/open-houses', label: 'Start open house', icon: Camera },
  { to: '/app/listings', label: 'Share link', icon: Share2, share: 'link' },
];
const MENU_ITEM = 'flex h-10 items-center gap-2.5 rounded-[8px] px-3 text-[14px] font-medium text-ds-text-1 outline-none transition-colors duration-150 hover:bg-[#F1F5F9] focus-visible:bg-[#F1F5F9] focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-[#1A1A2E] focus-visible:!outline-offset-[-2px]';

/** Daisy fix (new-menu-1206): solid floating surface + WAI-ARIA menu-button pattern
 *  (arrow keys, Home/End, Escape returns focus, Tab/outside click closes). */
function NewMenu({ onShare }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const close = (focusButton = false) => { setOpen(false); if (focusButton) btnRef.current?.focus(); };
  const items = () => [...(menuRef.current?.querySelectorAll('[role="menuitem"]') || [])];
  useEffect(() => {
    if (!open) return undefined;
    items()[0]?.focus();
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(true); } };
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('touchstart', onDoc);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDoc); document.removeEventListener('touchstart', onDoc); };
  }, [open]);
  const onMenuKey = (e) => {
    const list = items(); const i = list.indexOf(document.activeElement);
    const go = (n) => { e.preventDefault(); list[(n + list.length) % list.length]?.focus(); };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(list.length - 1);
    else if (e.key === 'Tab') setOpen(false);
  };
  const onButtonKey = (e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } };
  return (
    <div ref={ref} className="relative">
      <button ref={btnRef} type="button" id="new-menu-button" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? 'new-menu' : undefined} onClick={() => setOpen((v) => !v)} onKeyDown={onButtonKey} className={buttonClass('primary', { size: 'sm' })}>
        <Plus className="h-4 w-4" strokeWidth={2} aria-hidden /> New
      </button>
      {open ? (
        <div
          ref={menuRef}
          id="new-menu"
          role="menu"
          aria-labelledby="new-menu-button"
          data-new-menu=""
          onKeyDown={onMenuKey}
          className="ds-fade absolute right-0 top-full z-50 mt-2 min-w-[200px] w-max rounded-[12px] border border-[#E4DCD2] bg-[#FFFFFF] p-1 shadow-[0_12px_32px_rgba(26,26,46,0.12)]"
        >
          {NEW_ITEMS.map(({ to, label, icon: Icon, share }) => (
            share && onShare ? (
              <button key={label} type="button" role="menuitem" tabIndex={-1} onClick={() => { close(); onShare(share); }} className={`${MENU_ITEM} w-full text-left`}>
                <Icon className="h-4 w-4 shrink-0 text-ds-text-2" strokeWidth={1.75} aria-hidden /> {label}
              </button>
            ) : (
              <Link key={label} to={to} role="menuitem" tabIndex={-1} onClick={() => close()} className={MENU_ITEM}>
                <Icon className="h-4 w-4 shrink-0 text-ds-text-2" strokeWidth={1.75} aria-hidden /> {label}
              </Link>
            )
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ───────────── Chart ───────────── */
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const cur = payload.find((p) => p.dataKey === 'current')?.value ?? 0;
  const prev = payload.find((p) => p.dataKey === 'previous')?.value;
  return (
    <div className="rounded-[8px] border border-ds-border bg-white px-3 py-2 text-[12px] shadow-ds-2">
      <p className="text-ds-text-3">{label}</p>
      <p className="num mt-0.5 font-semibold text-ds-text-1">{cur} new buyer{cur === 1 ? '' : 's'}</p>
      {prev != null ? <p className="num text-ds-text-3">{prev} previous period</p> : null}
    </div>
  );
}

function BuyerInterestChart({ data, rangeLabel, isEmpty }) {
  const reduce = useReducedMotion();
  return (
    <Card className="flex h-[248px] flex-col p-4 md:h-[320px] md:p-5" aria-label="Buyer interest">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold leading-[22px] text-ds-text-1 md:text-[16px] md:leading-6">Buyer interest</h2>
        {!isEmpty ? (
          <p className="flex items-center gap-3 text-[12px] text-ds-text-3">
            <span className="flex items-center gap-1.5"><span className="h-[2px] w-3 rounded bg-ds-text-1" />{rangeLabel}</span>
            <span className="flex items-center gap-1.5"><span className="h-0 w-3 border-t border-dashed border-[#CBD5E1]" />Previous</span>
          </p>
        ) : null}
      </div>
      {isEmpty ? (
        <EmptyState
          icon={LineChartIcon}
          title="No interest yet"
          description="Share a listing to see buyers here."
          action={<Link to="/app/listings" className={buttonClass('ghost', { size: 'sm' })}><Share2 className="h-4 w-4" />Share a listing</Link>}
          compact
          className="flex-1"
        />
      ) : (
        <div className="ds-draw mt-3 min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="dsBuyerArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0F172A" stopOpacity={0.08} />
                  <stop offset="100%" stopColor="#0F172A" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#F1F5F9" />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} minTickGap={24} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 12 }} tickCount={3} width={28} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#E2E8F0' }} />
              <Line type="linear" dataKey="previous" stroke="#CBD5E1" strokeDasharray="4 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
              <Area type="linear" dataKey="current" stroke="#0F172A" strokeWidth={1.5} fill="url(#dsBuyerArea)" isAnimationActive={!reduce} animationDuration={800} activeDot={{ r: 3, fill: '#0F172A', stroke: '#fff', strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

/* ───────────── Activity ───────────── */
function RecentActivity({ items }) {
  return (
    <Card className="flex h-auto flex-col overflow-hidden md:h-[320px]" aria-label="Recent activity">
      <div className="flex items-center justify-between px-4 pb-1 pt-4 md:px-5">
        <h2 className="text-[15px] font-semibold leading-[22px] text-ds-text-1 md:text-[16px] md:leading-6">Recent activity</h2>
        <Link to="/app/buyer-intelligence" className="tap44 text-[13px] font-medium text-ds-text-2 hover:text-ds-text-1">See all</Link>
      </div>
      {items.length ? (
        <ul className="min-h-0 flex-1 overflow-y-auto px-4 pb-2 md:px-5">
          {items.map((a, idx) => (
            <li key={a.id} className={`flex h-[52px] items-center gap-3 ${idx >= 5 ? 'hidden md:flex' : ''} ${idx ? 'border-t border-ds-divider' : ''}`}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ds-surface-2">
                <a.icon className="h-3.5 w-3.5 text-ds-text-2" strokeWidth={1.75} />
              </span>
              <p className="min-w-0 flex-1 truncate text-[13px] leading-5 text-ds-text-1">{a.text}</p>
              <span className="num shrink-0 text-[12px] text-ds-text-3">{a.when}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={ActivityIcon} title="Quiet for now" description="New buyers and listing updates will show up here." compact className="flex-1" />
      )}
    </Card>
  );
}

/* ───────────── Loading skeleton (same geometry as loaded) ───────────── */
function RealtorSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your dashboard" className="space-y-3 md:space-y-6">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:gap-6">
        <Skeleton className="h-[184px] !rounded-[16px] md:col-span-8 md:h-[200px]" />
        <Skeleton className="h-[200px] !rounded-[12px] md:col-span-4" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
        {[0, 1, 2, 3].map((k) => <Skeleton key={k} className="h-[104px] !rounded-[12px] md:h-[112px]" />)}
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:gap-6">
        <Skeleton className="h-[248px] !rounded-[12px] md:col-span-8 md:h-[320px]" />
        <Skeleton className="h-[320px] !rounded-[12px] md:col-span-4" />
      </div>
    </div>
  );
}

/* ───────────── Page ───────────── */
export default function RealtorHomeView({
  greeting,
  dateLine,
  range,
  onRangeChange,
  showSkeleton,
  isLoading,
  heroState,
  openHouse,
  listingCount = 0,
  needsYou = [],
  needsYouTotal = 0,
  setupSteps = null,
  kpis = [],
  chart = { data: [], isEmpty: true, label: 'Last 7 days' },
  activity = [],
  notice = null,
  loadError = false,
  onRetry,
  onShare,
}) {
  const r = REALTOR_RANGES.find((x) => x.value === range) || REALTOR_RANGES[1];
  const showNeeds = needsYou.length > 0;
  const showSetup = !showNeeds && setupSteps && setupSteps.some((s) => !s.done);

  return (
    <div className="ds mx-auto min-h-full w-full max-w-[1168px] px-4 pb-8 pt-5 md:px-6 md:pb-12 md:pt-10">
      {/* Header */}
      <header className="ds-enter relative z-20 flex flex-col gap-3 md:h-[72px] md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-ds-text-1 md:text-[28px] md:leading-9">{greeting}</h1>
          <p className="num mt-1 text-[14px] leading-5 text-ds-text-2">{dateLine}</p>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          {heroState !== 'setup' ? <Segmented options={REALTOR_RANGES} value={r.value} onChange={onRangeChange} ariaLabel="Date range" /> : null}
          <NewMenu onShare={onShare} />
        </div>
      </header>

      {notice ? <div className="ds-enter mt-4">{notice}</div> : null}

      {loadError ? (
        <div role="alert" className="ds-enter mt-5 rounded-[12px] border border-ds-border bg-ds-surface px-5 py-8 text-center md:mt-6">
          <p className="text-[16px] font-semibold text-ds-text-1">Couldn’t load your listings</p>
          <p className="mx-auto mt-1 max-w-[420px] text-[14px] leading-5 text-ds-text-2">Your homes are safe; we just couldn’t reach them right now. Check your connection and try again.</p>
          <button type="button" onClick={onRetry} className="mt-4 inline-flex h-11 items-center justify-center rounded-[10px] bg-ds-text-1 px-5 text-[14px] font-semibold text-white hover:opacity-90">Retry</button>
        </div>
      ) : showSkeleton ? (
        <div className="mt-5 md:mt-6"><RealtorSkeleton /></div>
      ) : isLoading ? (
        <div className="mt-5 min-h-[60vh] md:mt-6" aria-busy="true" />
      ) : (
        <div className="mt-5 space-y-3 md:mt-6 md:space-y-6">
          {/* Daisy fix: 12-col split starts at lg (1024); at 768 cards stack full-width so nothing truncates. */}
          {/* Row 1: hero + needs you */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 md:gap-6">
            <Enter i={0} className={showNeeds || showSetup ? 'lg:col-span-8' : 'lg:col-span-12'}>
              <TodayHero state={heroState} openHouse={openHouse} listingCount={listingCount} />
            </Enter>
            {heroState !== 'setup' ? <Enter i={0} className="md:hidden"><QuickActions onShare={onShare} /></Enter> : null}
            {showNeeds ? (
              <Enter i={1} className="lg:col-span-4 lg:h-[200px]"><NeedsYou items={needsYou} total={needsYouTotal} /></Enter>
            ) : showSetup ? (
              <Enter i={1} className="lg:col-span-4 lg:h-[200px]"><SetupChecklist steps={setupSteps} /></Enter>
            ) : null}
          </div>

          {heroState === 'setup' ? null : (<>
          {/* Phone range control */}
          <Enter i={2} className="flex items-center justify-between pt-2 md:hidden">
            <h2 className="text-[15px] font-semibold text-ds-text-1">At a glance</h2>
            <Segmented size="sm" options={REALTOR_RANGES} value={r.value} onChange={onRangeChange} ariaLabel="Date range" />
          </Enter>

          {/* KPIs */}
          <Enter i={2} as="section" aria-label="Key numbers" className="grid grid-cols-2 gap-3 md:grid-cols-2 md:gap-6 lg:grid-cols-4">
            {kpis.map(({ key, ...k }) => (
              <KpiCard key={key} size="lg" LinkComponent={Link} className="md:min-h-[112px]" {...k} />
            ))}
          </Enter>

          {/* Chart + activity */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 md:gap-6">
            <Enter i={3} className="lg:col-span-8">
              <BuyerInterestChart data={chart.data} isEmpty={chart.isEmpty} rangeLabel={chart.label} />
            </Enter>
            <Enter i={4} className="lg:col-span-4"><RecentActivity items={activity} /></Enter>
          </div>
          </>)}
        </div>
      )}
    </div>
  );
}

