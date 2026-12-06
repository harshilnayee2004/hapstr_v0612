import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const PLATFORM_ADMIN_EMAIL = 'hapstrca@gmail.com';

const DEV_ACCOUNT_EMAILS = [
  'hapstrca@gmail.com',
  'xiangke.cao@gmail.com',
  'icewaterspicy@gmail.com',
  'mondayisnotblue@gmail.com',
  'hapstre@gmail.com',
  'taiwanesekaiyin@gmail.com',
  'letmehelpyou@hapstr.xyz',
].map((e) => e.toLowerCase());

function normalizeEmail(email?: string | null): string {
  return String(email || '').trim().toLowerCase();
}

function isDevAccountEmail(email?: string | null): boolean {
  if (!email) return false;
  return DEV_ACCOUNT_EMAILS.includes(String(email).trim().toLowerCase());
}

const PLATFORM_ADMIN_EMAILS = [
  PLATFORM_ADMIN_EMAIL,
  'harshilnayee2004@gmail.com',
].map((e) => e.toLowerCase());

/** Owner emails + active/invited AdminTeamMember (aligned with admin/folderStats). */
async function requireTeamAccess(user: Record<string, unknown>, svc: Record<string, any>) {
  const email = normalizeEmail(user.email as string);
  if (PLATFORM_ADMIN_EMAILS.includes(email)) return;

  const rows = await svc.entities.AdminTeamMember.filter({ email }, '-created_date', 10).catch(() => []);
  const member = (Array.isArray(rows) ? rows : []).find(
    (m: { status?: string }) => m.status !== 'deleted' && m.status !== 'suspended',
  );
  if (member && (member.status === 'active' || member.status === 'invited')) return;

  throw new Error('Admin access required');
}

function countBy(items: Record<string, unknown>[], keyFn: (item: Record<string, unknown>) => string) {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = keyFn(item) || 'Unknown';
    map.set(key, (map.get(key) || 0) + 1);
  }
  return [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

function toPercentShare(rows: { name: string; value: number }[]) {
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  return rows.map((r) => ({
    name: r.name,
    value: Math.round((r.value / total) * 100),
    count: r.value,
  }));
}

function aggregatePhase(events: Record<string, unknown>[], phase: string) {
  const rows = events.filter((e) => e.phase === phase);
  return {
    total: rows.length,
    countries: toPercentShare(countBy(rows, (e) => String(e.country || 'Unknown'))),
    sources: toPercentShare(countBy(rows, (e) => String(e.traffic_source || 'Direct Link'))),
    devices: toPercentShare(countBy(rows, (e) => String(e.device_type || 'Unknown'))),
  };
}

function dayKey(iso: unknown): string {
  return String(iso || '').slice(0, 10);
}

/** Group raw traffic events into a live, per-visitor feed. */
function buildVisitorFeed(events: Record<string, unknown>[]) {
  const byVisitor = new Map<string, Record<string, unknown>[]>();
  for (const e of events) {
    const key = String(e.visitor_id || e.session_id || '').trim() || 'anonymous';
    if (!byVisitor.has(key)) byVisitor.set(key, []);
    byVisitor.get(key)!.push(e);
  }

  const feed = [];
  for (const [visitorId, evs] of byVisitor) {
    evs.sort((a, b) => String(a.visited_at || '').localeCompare(String(b.visited_at || '')));
    const first = evs[0] || {};
    const last = evs[evs.length - 1] || {};

    const days = new Set(evs.map((e) => dayKey(e.visited_at)).filter(Boolean));
    const sessionEnds = evs.filter((e) => e.event_type === 'session_end' && typeof e.duration_sec === 'number');
    const durationSec = sessionEnds.length
      ? sessionEnds.reduce((s, e) => s + Number(e.duration_sec || 0), 0)
      : Math.max(
          0,
          Math.round((Date.parse(String(last.visited_at || '')) - Date.parse(String(first.visited_at || ''))) / 1000),
        ) || 0;

    const actions = evs
      .filter((e) => e.event_type === 'interaction' && e.action_label)
      .map((e) => String(e.action_label));

    const city = last.city || first.city || '';
    const state = last.state || first.state || '';
    const country = last.country || first.country || '';
    const location = [city, state, country].filter(Boolean).join(', ') || country || state || 'Unknown';

    feed.push({
      visitor_id: visitorId,
      location,
      city: String(city || ''),
      state: String(state || ''),
      country: String(country || ''),
      source: String(last.traffic_source || first.traffic_source || 'Direct'),
      lastAction: actions.length ? actions[actions.length - 1] : null,
      actions,
      durationSec,
      visitCount: days.size,
      isReturning: days.size > 1,
      lastSeen: String(last.visited_at || first.visited_at || ''),
      // Soft-archive flag for future admin cleanup — never hard-delete traffic history.
      archived: Boolean(last.archived || first.archived),
    });
  }

  feed.sort((a, b) => String(a.lastSeen || '').localeCompare(String(b.lastSeen || '')) * -1);
  return feed.slice(0, 200);
}

/** Build 14-day new-vs-returning retention series + summary. */
function buildRetention(events: Record<string, unknown>[]) {
  const daysByVisitor = new Map<string, string[]>();
  for (const e of events) {
    const key = String(e.visitor_id || e.session_id || '').trim();
    const day = dayKey(e.visited_at);
    if (!key || !day) continue;
    if (!daysByVisitor.has(key)) daysByVisitor.set(key, []);
    daysByVisitor.get(key)!.push(day);
  }

  const firstDayByVisitor = new Map<string, string>();
  for (const [vid, days] of daysByVisitor) {
    const sorted = [...new Set(days)].filter(Boolean).sort();
    if (sorted[0]) firstDayByVisitor.set(vid, sorted[0]);
  }

  const labels: string[] = [];
  const now = new Date();
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    labels.push(d.toISOString().slice(0, 10));
  }

  const daily = labels.map((day) => {
    let neu = 0;
    let ret = 0;
    for (const [vid, days] of daysByVisitor) {
      if (!days.includes(day)) continue;
      if (firstDayByVisitor.get(vid) === day) neu += 1;
      else ret += 1;
    }
    return { day: day.slice(5), new: neu, returning: ret };
  });

  let returningVisitors = 0;
  for (const days of daysByVisitor.values()) {
    if (new Set(days.filter(Boolean)).size > 1) returningVisitors += 1;
  }
  const totalVisitors = firstDayByVisitor.size;

  return {
    daily,
    totalVisitors,
    returningVisitors,
    newVisitors: Math.max(0, totalVisitors - returningVisitors),
    returnRate: totalVisitors ? Math.round((returningVisitors / totalVisitors) * 1000) / 10 : 0,
  };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    await requireTeamAccess(user, svc);

    const events = await svc.entities.SiteTrafficEvent.list('-visited_at', 3000).catch(() => []);
    const rows = Array.isArray(events) ? events : [];

    const registrations = rows.filter((e) => e.event_type === 'registration_complete');
    const preRegistration = aggregatePhase(rows, 'pre_registration');
    const postRegistration = aggregatePhase(rows, 'post_registration');

    const signupSources = countBy(registrations, (e) => String(e.traffic_source || 'Direct Link'));
    const signupCountries = countBy(registrations, (e) => String(e.country || 'Unknown'));

    // Exclude internal/developer accounts from the live visitor feed & retention.
    const publicRows = rows.filter((e) => !isDevAccountEmail(e.email as string));
    const visitorFeed = buildVisitorFeed(publicRows);
    const retention = buildRetention(publicRows);

    return Response.json({
      events: rows,
      preRegistration,
      postRegistration,
      signupAttribution: {
        total: registrations.length,
        countries: toPercentShare(signupCountries),
        sources: toPercentShare(signupSources),
      },
      visitorFeed,
      retention,
      insights: [
        rows.length
          ? `${rows.length} site traffic events · ${preRegistration.total} pre-registration · ${postRegistration.total} post-registration.`
          : 'No site traffic recorded yet — visits appear as users browse before and after signing up.',
        registrations.length
          ? `${registrations.length} registration${registrations.length === 1 ? '' : 's'} with geographic attribution captured.`
          : null,
        retention.totalVisitors
          ? `${retention.totalVisitors} unique visitor${retention.totalVisitors === 1 ? '' : 's'} · ${retention.returningVisitors} returning (${retention.returnRate}% return rate).`
          : null,
        visitorFeed.length
          ? `${visitorFeed.filter((v) => v.isReturning).length} returning visitor${visitorFeed.filter((v) => v.isReturning).length === 1 ? '' : 's'} in the live feed.`
          : null,
      ].filter(Boolean),
    });
  } catch (error) {
    const message = error?.message || 'Failed to list site traffic';
    const status = message === 'Unauthorized' || message.includes('Admin access') || message.includes('Accept your')
      ? (message === 'Unauthorized' ? 401 : 403)
      : 500;
    return Response.json({ error: message }, { status });
  }
});