import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldOff, Sparkles } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import {
  useAdminAnalytics,
  useAdminDashboardMode,
  useAdminPosthogGeo,
} from '@/features/admin/hooks/useAdminData';
import {
  AdminEmptyState,
  AdminKpiCard,
  AdminPageHeader,
  AdminSkeletonCards,
  AdminTableShell,
} from '@/features/admin/components/AdminPrimitives';
import PlatformSalesFunnel from '@/features/admin/components/PlatformSalesFunnel';
import AdminPosthogGeoPanel from '@/features/admin/components/AdminPosthogGeoPanel';
import AdminFolderStatsCard from '@/features/admin/components/AdminFolderStatsCard';
import AdminLiveVisitorFeed from '@/components/admin/AdminLiveVisitorFeed';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const STAGE_HINTS = {
  Viewed: 'Opened a listing',
  Saved: 'Saved a home',
  Shared: 'Sent the listing to someone',
  Discussion: 'Messaged or added someone',
  'Ready / Hot': 'Ready to buy, or intent 70+',
};

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'folders', label: 'Folders' },
  { id: 'buyers', label: 'Buyers' },
  { id: 'visitors', label: 'Visitors' },
  { id: 'location', label: 'Location' },
  { id: 'sources', label: 'Sources' },
  { id: 'signups', label: 'Signups' },
];

function isUnknownName(name) {
  const label = String(name || '').trim();
  return !label || /^unknown$/i.test(label);
}

function readableName(name) {
  return isUnknownName(name) ? 'Not recorded' : name;
}

function formatMonthDay(mmdd) {
  const [month, day] = String(mmdd || '').split('-').map((part) => Number(part));
  if (!month || !day || !MONTHS[month - 1]) return mmdd || '';
  return `${MONTHS[month - 1]} ${day}`;
}

function SectionHeading({ id, eyebrow, title, description }) {
  return (
    <div id={id} className="mb-3 scroll-mt-24">
      {/* Daisy: eyebrow hidden — the active tab already names the section (was shown twice). */}
      <h2 className="text-[20px] font-bold leading-7 tracking-tight text-ds-text-1" data-eyebrow={eyebrow || undefined}>{title}</h2>
      {description ? <p className="mt-1 text-[14px] leading-5 text-ds-text-2">{description}</p> : null}
    </div>
  );
}

function Panel({ children, className = '' }) {
  return (
    <section className={`adm-reveal rounded-[12px] border border-ds-border bg-ds-surface p-4 shadow-ds-1 sm:p-6 ${className}`}>
      {children}
    </section>
  );
}

const TEST_REFERRER = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$|\.local$|\.test$/i;

function isTestReferrer(name) {
  return TEST_REFERRER.test(String(name || '').trim());
}

function PanelTitle({ title, hint }) {
  return (
    <div className="mb-3">
      <h3 className="text-[16px] font-semibold leading-6 text-ds-text-1">{title}</h3>
      {hint ? <p className="mt-1 text-[12px] leading-4 text-ds-text-2">{hint}</p> : null}
    </div>
  );
}

/** Ranking with optional mini bar chart. */
function ShareList({ rows, emptyTitle, emptyDescription, unitLabel = 'visits', chart = false }) {
  if (!rows?.length) {
    return <AdminEmptyState title={emptyTitle} description={emptyDescription} compact />;
  }
  const known = rows.filter((row) => !isUnknownName(row.name));
  const display = (known.length ? known : rows).slice(0, 8);
  // Rows we hid because the value is "Unknown": say so, so the visible percentages still add up.
  const hidden = known.length ? rows.filter((row) => isUnknownName(row.name)) : [];
  const hiddenCount = hidden.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  const hiddenPctRaw = hidden.reduce((sum, row) => sum + (typeof row.value === 'number' ? row.value : 0), 0);
  const hiddenPct = hidden.some((row) => typeof row.value === 'number') ? hiddenPctRaw : null;
  const chartData = display.map((row) => ({
    name:
      String(readableName(row.name)).length > 12
        ? `${String(readableName(row.name)).slice(0, 11)}…`
        : readableName(row.name),
    fullName: readableName(row.name),
    users: typeof row.count === 'number' ? row.count : Number(row.value) || 0,
  }));

  return (
    <div>
      {chart ? (
        <div className="mb-3" style={{ height: Math.max(120, chartData.length * 32 + 20) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={chartData}
              margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#64748b', fontSize: 12 }} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fill: '#334155', fontSize: 12 }}
                interval={0}
                width={96}
              />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                formatter={(value, _n, item) => [
                  `${Number(value).toLocaleString()} ${unitLabel}`,
                  item?.payload?.fullName || 'Count',
                ]}
              />
              <Bar dataKey="users" fill="#0f172a" radius={[0, 5, 5, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : null}
      {hidden.length ? (
        <p className="mb-2 text-[12px] text-slate-500">
          Not recorded: {hiddenCount.toLocaleString()} {unitLabel}
          {hiddenPct != null ? ` (${hiddenPct}%)` : ''} — the list above only shows the ones we could identify.
        </p>
      ) : null}
      <div className="space-y-2">
        {display.map((row) => {
          const count = typeof row.count === 'number' ? row.count : null;
          const pct = typeof row.value === 'number' ? row.value : null;
          return (
            <div key={row.name} className="rounded-xl bg-slate-50 px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-semibold text-slate-800">
                  {readableName(row.name)}
                </span>
                <span className="shrink-0 text-xl font-bold tabular-nums tracking-tight text-slate-900">
                  {count != null ? count.toLocaleString() : pct != null ? `${pct}%` : '—'}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-slate-500">
                {count != null && pct != null
                  ? `${pct}% of ${unitLabel}`
                  : pct != null
                    ? `${pct}% of ${unitLabel}`
                    : unitLabel}
              </p>
              {pct != null ? (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-slate-900"
                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DailyActiveUsers({ dau, emptyTitle, emptyDescription }) {
  const rows = dau || [];
  if (!rows.length) {
    return <AdminEmptyState title={emptyTitle} description={emptyDescription} compact />;
  }
  const chartRows = rows.map((row) => ({
    ...row,
    label: formatMonthDay(row.day),
  }));
  const active = rows.filter((row) => row.users > 0);
  const peak = active.reduce((best, row) => (!best || row.users > best.users ? row : best), null);
  let summary = 'Nobody was active in the last 14 days.';
  if (peak && active.length === 1) {
    summary = `${peak.users} active ${peak.users === 1 ? 'person' : 'people'} on ${formatMonthDay(peak.day)}.`;
  } else if (peak) {
    summary = `Active on ${active.length} of ${rows.length} days. Peak ${formatMonthDay(peak.day)} (${peak.users}).`;
  }

  return (
    <div>
      <p className="text-sm leading-snug text-slate-600">{summary}</p>
      <div className="mt-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartRows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="dauFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0f172a" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#0f172a" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} interval={1} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} allowDecimals={false} width={28} />
            <Tooltip
              contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
              formatter={(value) => [`${value} people`, 'Active']}
            />
            <Area
              type="monotone"
              dataKey="users"
              stroke="#0f172a"
              strokeWidth={2}
              fill="url(#dauFill)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function EngagementFunnel({ stages }) {
  const rows = stages || [];
  const viewed = rows.find((stage) => stage.stage === 'Viewed')?.value ?? rows[0]?.value ?? 0;
  const laterLabels = {
    Saved: (count) => `${count.toLocaleString()} saved a home`,
    Shared: (count) => `${count.toLocaleString()} shared it`,
    Discussion: (count) => `${count.toLocaleString()} started a discussion`,
    'Ready / Hot': (count) => `${count.toLocaleString()} ready to buy`,
  };
  const later = rows.filter((stage) => stage.stage !== 'Viewed' && stage.value > 0);
  let summary = 'No listing views recorded yet.';
  if (viewed > 0 && later.length === 0) {
    summary = `${viewed.toLocaleString()} listing views — none saved, shared, messaged, or marked ready yet.`;
  } else if (viewed > 0) {
    const next = later
      .map((stage) =>
        laterLabels[stage.stage]
          ? laterLabels[stage.stage](stage.value)
          : `${stage.value.toLocaleString()} ${stage.stage}`,
      )
      .join(', ');
    summary = `${viewed.toLocaleString()} listing views. Then: ${next}.`;
  }

  return (
    <div>
      <p className="text-sm leading-snug text-slate-600">{summary}</p>
      <div className="mt-3 space-y-2">
        {rows.map((stage, index) => {
          const pct = viewed > 0 ? Math.round((stage.value / viewed) * 100) : 0;
          const width = stage.value > 0 ? Math.max(pct, 8) : 0;
          return (
            <div key={stage.stage} className="rounded-xl bg-slate-50 px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800">
                    <span className="mr-1.5 text-slate-400">{index + 1}.</span>
                    {stage.stage}
                  </p>
                  <p className="text-[12px] text-slate-500">
                    {STAGE_HINTS[stage.stage] || stage.stage}
                    {stage.stage !== 'Viewed' ? ` · ${pct}% of views` : ''}
                  </p>
                </div>
                <p className="shrink-0 text-2xl font-bold tabular-nums tracking-tight text-slate-900">
                  {Number(stage.value || 0).toLocaleString()}
                </p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-violet-500" style={{ width: `${width}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CompareColumns({ leftTitle, leftHint, leftRows, rightTitle, rightHint, rightRows, emptyHint }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
        <p className="text-sm font-bold text-slate-900">{leftTitle}</p>
        <p className="mb-3 text-[12px] text-slate-500">{leftHint}</p>
        <ShareList
          rows={leftRows}
          emptyTitle="Nothing here yet"
          emptyDescription={emptyHint}
          unitLabel="visits"
        />
      </div>
      <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
        <p className="text-sm font-bold text-slate-900">{rightTitle}</p>
        <p className="mb-3 text-[12px] text-slate-500">{rightHint}</p>
        <ShareList
          rows={rightRows}
          emptyTitle="Nothing here yet"
          emptyDescription={emptyHint}
          unitLabel="visits"
        />
      </div>
    </div>
  );
}

function JumpNav({ activeId, onSelect }) {
  return (
    <nav
      aria-label="Analytics sections"
      className="mb-6 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {SECTIONS.map((section) => {
        const active = section.id === activeId;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onSelect(section.id)}
            aria-pressed={active}
            className={`adm-press shrink-0 inline-flex h-9 items-center rounded-full px-4 text-[14px] font-semibold ${
              active
                ? 'bg-[#0F172A] text-white'
                : 'bg-ds-surface border border-ds-border text-ds-text-2 hover:bg-ds-surface-2 hover:text-ds-text-1'
            }`}
          >
            {section.label}
          </button>
        );
      })}
    </nav>
  );
}

export default function AdminAnalyticsPage() {
  const { data, isLoading } = useAdminAnalytics();
  const { isProduction } = useAdminDashboardMode();
  const [geoDays, setGeoDays] = useState(30);
  const { data: posthogGeo, isLoading: posthogGeoLoading } = useAdminPosthogGeo({ days: geoDays });
  const [activeSection, setActiveSection] = useState('overview');
  const [signupTab, setSignupTab] = useState('where');
  const [hideTestTraffic, setHideTestTraffic] = useState(true);

  // Each tab is its own page. The URL keeps the section (#folders) so the link can be shared.
  const goToSection = (id) => {
    setActiveSection(id);
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${id}`);
    document.querySelector('main')?.scrollTo(0, 0);
  };

  const pageLoaded = !isLoading && Boolean(data);
  useEffect(() => {
    if (!pageLoaded) return;
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    if (!id || !SECTIONS.some((section) => section.id === id)) return;
    setActiveSection(id);
    document.querySelector('main')?.scrollTo(0, 0);
  }, [pageLoaded]);

  const analyticsDescription = isProduction
    ? 'Live buyer activity from shared listings.'
    : 'Demo sample data so you can explore the layout.';

  const countries = data?.countries || [];
  const cities = data?.cities || [];
  const devices = data?.devices || [];
  const sources = data?.sources || [];
  const referrers = data?.referrers || [];
  const channels = data?.channels || [];
  const registrationTraffic = data?.registrationTraffic || {};
  const preReg = registrationTraffic.preRegistration || {};
  const postReg = registrationTraffic.postRegistration || {};
  const signupAttr = registrationTraffic.signupAttribution || {};
  const emptyHint = isProduction
    ? 'Shows up when buyers open shared listings.'
    : undefined;
  const funnelStages = data?.funnel || [];
  const viewed = funnelStages.find((stage) => stage.stage === 'Viewed')?.value ?? 0;
  const saved = funnelStages.find((stage) => stage.stage === 'Saved')?.value ?? 0;
  const ready = funnelStages.find((stage) => stage.stage === 'Ready / Hot')?.value ?? 0;
  const dauRows = data?.dau || [];
  const topSource = sources[0];
  const knownCountry = countries.find((row) => !isUnknownName(row.name));
  const posthogReady = isProduction && (posthogGeo?.countries?.length || 0) > 0;

  const storyLine = useMemo(() => {
    if (!data) return 'Loading…';
    const bits = [];
    if (viewed > 0) bits.push(`${viewed.toLocaleString()} listing views`);
    if (saved > 0) bits.push(`${saved.toLocaleString()} saves`);
    if (ready > 0) bits.push(`${ready.toLocaleString()} ready to buy`);
    // Daisy: top country already has its own KPI card below — not repeated in the story line.
    if (topSource) bits.push(`most arrive via ${readableName(topSource.name)}`);
    if (!bits.length) return 'No buyer activity recorded yet.';
    return bits.join(' · ');
  }, [data, viewed, saved, ready, knownCountry, posthogGeo, topSource]);

  // Visits from your own machine (localhost etc.) are not real buyers. Hidden by default.
  const testReferrerCount = referrers
    .filter((row) => isTestReferrer(row.name))
    .reduce((sum, row) => sum + (Number(row.count) || 0), 0);
  const shownReferrers = useMemo(() => {
    if (!hideTestTraffic) return referrers;
    const kept = referrers.filter((row) => !isTestReferrer(row.name));
    const total = kept.reduce((sum, row) => sum + (Number(row.count) || 0), 0);
    return kept.map((row) => ({
      ...row,
      value: total ? Math.round(((Number(row.count) || 0) / total) * 100) : row.value,
    }));
  }, [referrers, hideTestTraffic]);

  if (isLoading || !data) {
    return (
      <div>
        <AdminPageHeader
          title="Analytics"
          description={analyticsDescription}
          actions={(
            <Link to="/admin/settings/internal" className="adm-btn adm-btn-sm adm-press" title="Manage internal accounts">
              <ShieldOff className="h-3.5 w-3.5" aria-hidden /> Internal accounts excluded
            </Link>
          )}
        />
        <AdminSkeletonCards count={6} />
      </div>
    );
  }

  return (
    <div>
      <AdminPageHeader
        title="Analytics"
        description={analyticsDescription}
        actions={(
          <Link to="/admin/settings/internal" className="adm-btn adm-btn-sm adm-press" title="Manage internal accounts">
            <ShieldOff className="h-3.5 w-3.5" aria-hidden /> Internal accounts excluded
          </Link>
        )}
      />

      <JumpNav activeId={activeSection} onSelect={goToSection} />

      {activeSection === 'overview' ? (
        <p className="mb-6 flex items-start gap-2 text-[14px] leading-5 text-ds-text-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-ds-text-3" aria-hidden />
          <span>{storyLine}</span>
        </p>
      ) : null}

      <div className="min-h-[720px]">
      {/* Overview */}
      <div className={activeSection === 'overview' ? 'mb-8' : 'hidden'}>
        <SectionHeading
          id="overview"
          eyebrow="Overview"
          title="What matters right now"
          description="Four numbers from listing visits. Open a section above for the rest."
        />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <AdminKpiCard label="Listing views" value={viewed.toLocaleString()} sub="Opened a shared listing" />
          <AdminKpiCard
            label="Saved a home"
            value={saved.toLocaleString()}
            sub={viewed ? `${Math.round((saved / viewed) * 100)}% of views` : 'No views yet'}
            tone={saved > 0 ? 'success' : 'default'}
          />
          <AdminKpiCard
            label="Ready to buy"
            value={ready.toLocaleString()}
            sub="Marked ready, or intent 70+"
            tone={ready > 0 ? 'success' : 'default'}
          />
          <AdminKpiCard
            label="Top country"
            value={
              posthogGeo?.countries?.[0]?.name ||
              knownCountry?.name ||
              'None yet'
            }
            sub={
              posthogGeo?.countries?.[0]
                ? (() => {
                    const inCountry = Number(posthogGeo.countries[0].users || 0);
                    const everyone = Number(posthogGeo.totals?.users || 0);
                    return everyone > inCountry
                      ? `${inCountry.toLocaleString()} of ${everyone.toLocaleString()} people tracked`
                      : `${inCountry.toLocaleString()} people tracked`;
                  })()
                : knownCountry
                  ? `${Number(knownCountry.count ?? knownCountry.value).toLocaleString()} listing visits`
                  : 'Location fills as traffic arrives'
            }
          />
        </div>
      </div>

      {/* Folders — created and engaged */}
      <div className={activeSection === 'folders' ? 'mb-8' : 'hidden'}>
        <AdminFolderStatsCard />
      </div>

      {/* Buyers / funnels */}
      <div className={activeSection === 'buyers' ? 'mb-8 space-y-4' : 'hidden'}>
        <SectionHeading
          id="buyers"
          eyebrow="Buyers"
          title="How far do people get?"
          description="From first visit to invite — then what they do on a listing."
        />
        {data.platformSalesFunnel ? (
          <PlatformSalesFunnel funnel={data.platformSalesFunnel} isProduction={isProduction} />
        ) : null}
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <PanelTitle
              title="Active people (14 days)"
              hint="How many signed-in people used HapSTR each day."
            />
            <DailyActiveUsers
              dau={dauRows}
              emptyTitle={isProduction ? 'No activity yet' : 'No activity data'}
              emptyDescription={emptyHint}
            />
          </Panel>
          <Panel>
            <PanelTitle
              title="Listing engagement"
              hint="After someone opens a listing, what do they do next?"
            />
            <EngagementFunnel stages={funnelStages} />
          </Panel>
        </div>
      </div>

      {/* Live visitors */}
      {isProduction ? (
        <div className={activeSection === 'visitors' ? 'mb-8' : 'hidden'}>
          <SectionHeading
            id="visitors"
            eyebrow="Visitors"
            title="Who’s on the site"
            description="Anonymous and returning visitors on landing pages."
          />
          <AdminLiveVisitorFeed visitorFeed={data.visitorFeed} retention={data.retention} />
        </div>
      ) : (
        <div className={activeSection === 'visitors' ? 'mb-8' : 'hidden'}>
          <SectionHeading
            id="visitors"
            eyebrow="Visitors"
            title="Who’s on the site"
            description="Visitor feed loads on the live admin dashboard."
          />
        </div>
      )}

      {/* Location — PostHog first, HapSTR listing geo as backup */}
      {activeSection === 'location' ? (
      <div className="mb-8 space-y-4">
        <SectionHeading
          id="location"
          eyebrow="Location"
          title="Country, state, and city"
          description="Best location signal comes from PostHog (IP). Listing records below are a backup."
        />
        {isProduction ? (
          <AdminPosthogGeoPanel
            data={posthogGeo}
            isLoading={posthogGeoLoading}
            days={geoDays}
            onDaysChange={setGeoDays}
            mapActive
          />
        ) : null}

        {!posthogReady ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel>
              <PanelTitle
                title="Listing visits by country"
                hint="From HapSTR records when a buyer opens a shared listing."
              />
              <ShareList
                rows={countries}
                emptyTitle={isProduction ? 'No countries yet' : 'No countries'}
                emptyDescription={emptyHint}
                unitLabel="listing visits"
              />
            </Panel>
            <Panel>
              <PanelTitle
                title="Cities & regions"
                hint="City from profile when available; otherwise region from timezone."
              />
              <ShareList
                rows={cities}
                emptyTitle={isProduction ? 'No cities yet' : 'No cities'}
                emptyDescription={emptyHint}
                unitLabel="listing visits"
              />
            </Panel>
          </div>
        ) : (
          <details className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">
              Also from HapSTR listing records
            </summary>
            <p className="mt-1 text-[12px] text-slate-500">
              Older / backup geography when a buyer opens a shared listing (may be incomplete).
            </p>
            <div className="mt-3 grid gap-4 lg:grid-cols-2">
              <ShareList
                rows={countries}
                emptyTitle="No countries"
                emptyDescription={emptyHint}
                unitLabel="listing visits"
              />
              <ShareList
                rows={cities}
                emptyTitle="No cities"
                emptyDescription={emptyHint}
                unitLabel="listing visits"
              />
            </div>
          </details>
        )}
      </div>
      ) : null}

      {/* Sources */}
      <div className={activeSection === 'sources' ? 'mb-8 space-y-4' : 'hidden'}>
        <SectionHeading
          id="sources"
          eyebrow="Sources"
          title="How people find HapSTR"
          description="First touch, devices, and realtor share links."
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel>
            <PanelTitle
              title="Traffic sources"
              hint={
                topSource
                  ? `Most common: ${readableName(topSource.name)}.`
                  : 'Where the visit started (link, QR, social, etc.).'
              }
            />
            <ShareList
              rows={sources}
              emptyTitle={isProduction ? 'No sources yet' : 'No sources'}
              emptyDescription={emptyHint}
              unitLabel="visits"
              chart
            />
          </Panel>
          <Panel>
            <PanelTitle title="Devices" hint="Phone, tablet, or computer." />
            <ShareList
              rows={devices}
              emptyTitle={isProduction ? 'No devices yet' : 'No devices'}
              emptyDescription={emptyHint}
              unitLabel="visits"
              chart
            />
          </Panel>
          <Panel>
            <PanelTitle title="Referrer sites" hint="Website that sent them here." />
            {testReferrerCount > 0 ? (
              <label className="mb-3 flex cursor-pointer items-center gap-2 text-[12px] text-slate-600">
                <input
                  type="checkbox"
                  checked={hideTestTraffic}
                  onChange={(event) => setHideTestTraffic(event.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300"
                />
                Hide test traffic ({testReferrerCount.toLocaleString()} visits from localhost)
              </label>
            ) : null}
            <ShareList
              rows={shownReferrers}
              emptyTitle={
                hideTestTraffic && testReferrerCount > 0
                  ? 'Only test traffic so far'
                  : isProduction
                    ? 'No referrers yet'
                    : 'No referrers'
              }
              emptyDescription={
                hideTestTraffic && testReferrerCount > 0
                  ? 'Untick "Hide test traffic" to see it.'
                  : emptyHint
              }
              unitLabel="visits"
              chart
            />
          </Panel>
        </div>

        <Panel>
          <PanelTitle
            title="Realtor share links"
            hint="Trackable Instagram, email, QR, and custom links."
          />
          {channels.length === 0 ? (
            <AdminEmptyState
              title={isProduction ? 'No share links tracked yet' : 'No share links'}
              description={emptyHint}
            />
          ) : (
            <AdminTableShell>
              <div className="md:hidden divide-y divide-slate-100" data-testid="admin-links-cards">
                {channels.map((ch) => (
                  <div key={ch.id || ch.slug || ch.label} className="p-4">
                    <p className="font-medium text-foreground break-words">{ch.label}</p>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">
                      <span className="capitalize">{ch.platform}</span>
                      {ch.slug ? <span className="font-mono"> · {ch.slug}</span> : null}
                    </p>
                    <p className="mt-1 text-[14px] tabular-nums text-foreground">
                      {ch.clicks} clicks · {ch.conversions} signups
                    </p>
                  </div>
                ))}
              </div>
              <table className="hidden md:table w-full text-sm">
                <thead className="bg-ds-surface-2 text-[12px] uppercase tracking-[0.04em] text-ds-text-2">
                  <tr>
                    <th className="px-4 py-3 text-left">Link</th>
                    <th className="px-4 py-3 text-left">Platform</th>
                    <th className="px-4 py-3 text-left">Slug</th>
                    <th className="px-4 py-3 text-left">Clicks</th>
                    <th className="px-4 py-3 text-left">Signups</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {channels.map((ch) => (
                    <tr key={ch.id || ch.slug || ch.label} className="hover:bg-secondary/20">
                      <td className="px-4 py-3 font-medium">{ch.label}</td>
                      <td className="px-4 py-3 capitalize text-muted-foreground">{ch.platform}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {ch.slug || '—'}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{ch.clicks}</td>
                      <td className="px-4 py-3 tabular-nums">{ch.conversions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </AdminTableShell>
          )}
        </Panel>
      </div>

      {/* Signups — before vs after in one place */}
      <div className={activeSection === 'signups' ? 'mb-8 space-y-4' : 'hidden'}>
        <SectionHeading
          id="signups"
          eyebrow="Signups"
          title="Before vs after signup"
          description="Anonymous browsing vs signed-in use, plus what we captured at signup."
        />

        <Panel>
          <div className="mb-4 flex gap-1 rounded-full bg-slate-100 p-1 w-fit">
            {[
              { id: 'where', label: 'Where' },
              { id: 'how', label: 'How they arrived' },
              { id: 'signup', label: 'At signup' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSignupTab(tab.id)}
                    className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                  signupTab === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {signupTab === 'where' ? (
            <CompareColumns
              leftTitle="Before account"
              leftHint={`${preReg.total || 0} anonymous visits`}
              leftRows={preReg.countries || []}
              rightTitle="After account"
              rightHint={`${postReg.total || 0} signed-in visits`}
              rightRows={postReg.countries || []}
              emptyHint={emptyHint}
            />
          ) : null}

          {signupTab === 'how' ? (
            <CompareColumns
              leftTitle="Before account"
              leftHint="Sources while browsing anonymously"
              leftRows={preReg.sources || []}
              rightTitle="After account"
              rightHint="Sources after they signed in"
              rightRows={postReg.sources || []}
              emptyHint={emptyHint}
            />
          ) : null}

          {signupTab === 'signup' ? (
            <div>
              <p className="mb-3 text-[12px] text-slate-500">
                Captured when someone finishes registration ({signupAttr.total || 0} signups).
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">
                    Country at signup
                  </p>
                  <ShareList
                    rows={signupAttr.countries || []}
                    emptyTitle={isProduction ? 'No signup geography yet' : 'No signup countries'}
                    emptyDescription={emptyHint}
                    unitLabel="signups"
                  />
                </div>
                <div>
                  <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-500">
                    Source at signup
                  </p>
                  <ShareList
                    rows={signupAttr.sources || []}
                    emptyTitle={isProduction ? 'No signup sources yet' : 'No signup sources'}
                    emptyDescription={emptyHint}
                    unitLabel="signups"
                  />
                </div>
              </div>
            </div>
          ) : null}
        </Panel>
      </div>

      </div>

      {Array.isArray(data.insights) && data.insights.length > 0 ? (
        <Panel className="mb-2">
          <PanelTitle
            title={isProduction ? 'Quick notes' : 'Quick notes (demo)'}
            hint="Auto-generated from the numbers above."
          />
          <ul className="space-y-2">
            {data.insights.map((text) => (
              <li
                key={text}
                className="rounded-xl bg-slate-50 px-3 py-2.5 text-sm leading-snug text-slate-600"
              >
                {text}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
