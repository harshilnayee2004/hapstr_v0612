/**
 * Pure helpers for the admin home dashboard KPIs (no network, node-testable).
 *
 * Every count here follows the selected Duration range and excludes
 * internal / test accounts via the caller-supplied matcher.
 */

export const DASHBOARD_PERIODS = {
  all: 'All time',
  today: 'Today',
  week: 'Last 7 days',
  month: 'Last 1 month',
  thisMonth: 'This month',
  quarter: 'Last 3 months',
};

/** Start of the selected period, or null for "All time" / unknown keys. */
export function periodStart(period, now = new Date()) {
  const d = new Date(now.getTime());
  switch (period) {
    case 'today':
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case 'week':
      d.setDate(d.getDate() - 7);
      return d;
    case 'month':
      d.setMonth(d.getMonth() - 1);
      return d;
    case 'quarter':
      d.setMonth(d.getMonth() - 3);
      return d;
    case 'thisMonth':
      return new Date(now.getFullYear(), now.getMonth(), 1);
    default:
      return null;
  }
}

function toMs(value) {
  if (value == null || value === '') return NaN;
  const t = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(t) ? t : NaN;
}

/** True when the record was created inside [since, now]. No `since` = all time. */
export function isCreatedInRange(row, since, now = new Date()) {
  if (!since) return true;
  const created = toMs(row?.created_date ?? row?.createdAt ?? row?.signupDate);
  if (!Number.isFinite(created)) return false;
  return created >= toMs(since) && created <= toMs(now);
}

/** Owner identity for a Showcase row, as used by the internal-account rules. */
export function showcaseOwnerIdentity(showcase) {
  const createdBy = showcase?.created_by;
  const email = typeof createdBy === 'string' && createdBy.includes('@')
    ? createdBy
    : (showcase?.realtor_email || '');
  return { email, id: showcase?.created_by_id || createdBy };
}

export function isExternalListing(showcase, matchesInternal = () => false) {
  if (!showcase || showcase.is_sample) return false;
  return !matchesInternal(showcaseOwnerIdentity(showcase));
}

/**
 * Count real, external listings created inside the period.
 * `capped` is true when the source list hit its fetch limit and the period
 * reaches past the oldest fetched row, so the count is only a lower bound.
 */
export function countListingsInRange(showcases = [], {
  since = null,
  now = new Date(),
  matchesInternal = () => false,
  fetchLimit = Infinity,
} = {}) {
  const rows = Array.isArray(showcases) ? showcases : [];
  const count = rows.filter((s) => isExternalListing(s, matchesInternal) && isCreatedInRange(s, since, now)).length;
  let capped = false;
  if (rows.length >= fetchLimit) {
    const oldest = rows.reduce((min, s) => {
      const t = toMs(s?.created_date);
      return Number.isFinite(t) && t < min ? t : min;
    }, Infinity);
    capped = !since || !Number.isFinite(oldest) || toMs(since) < oldest;
  }
  return { count, capped };
}

/** Sum of recorded AI chat messages on non-internal buyer leads (all-time only: no dated history). */
export function sumAiRequests(leads = [], matchesInternal = () => false) {
  return (Array.isArray(leads) ? leads : [])
    .filter((lead) => lead && !matchesInternal(lead))
    .reduce((sum, lead) => sum + (Number(lead.ai_chat_messages) || 0), 0);
}

/** Display a count; "N+" when the count is a lower bound. */
export function formatCount(value, { capped = false } = {}) {
  if (!Number.isFinite(value)) return null;
  return `${value.toLocaleString()}${capped ? '+' : ''}`;
}

/**
 * Loading / error / empty / ready for a dashboard panel — never "empty"
 * before the first successful response.
 */
export function panelState({ isPending = false, isError = false, hasData = false, rows = [] } = {}) {
  if (Array.isArray(rows) && rows.length > 0) return 'ready';
  if (isPending && !hasData) return 'loading';
  if (isError && !hasData) return 'error';
  return 'empty';
}

/* ───────────── Previous period + daily series (deltas, sparklines) ───────────── */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The comparison window for a period: same length, immediately before it.
 * "Today" compares with yesterday up to the same clock time; "This month" with
 * last month up to the same elapsed time. Returns null for "All time".
 * @returns {{ start: Date, end: Date, label: string } | null}
 */
export function previousPeriod(period, now = new Date()) {
  const since = periodStart(period, now);
  if (!since) return null;
  const nowMs = now.getTime();
  const elapsed = nowMs - since.getTime();
  switch (period) {
    case 'today': {
      const start = new Date(since.getTime());
      start.setDate(start.getDate() - 1);
      return { start, end: new Date(start.getTime() + elapsed), label: 'vs same time yesterday' };
    }
    case 'thisMonth': {
      const start = new Date(since.getFullYear(), since.getMonth() - 1, 1);
      return { start, end: new Date(start.getTime() + elapsed), label: 'vs same point last month' };
    }
    case 'week':
      return { start: new Date(since.getTime() - 7 * DAY_MS), end: since, label: 'vs prior 7 days' };
    case 'month': {
      const start = new Date(since.getTime());
      start.setMonth(start.getMonth() - 1);
      return { start, end: since, label: 'vs prior month' };
    }
    case 'quarter': {
      const start = new Date(since.getTime());
      start.setMonth(start.getMonth() - 3);
      return { start, end: since, label: 'vs prior 3 months' };
    }
    default:
      return null;
  }
}

/** Count rows whose timestamp falls in [start, end). Rows without a valid timestamp are skipped. */
export function countInWindow(rows = [], getTime, start, end) {
  const s = toMs(start);
  const e = toMs(end);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return null;
  let n = 0;
  for (const row of Array.isArray(rows) ? rows : []) {
    const t = toMs(getTime(row));
    if (Number.isFinite(t) && t >= s && t < e) n += 1;
  }
  return n;
}

/** Days of history a sparkline shows for each period. */
export function sparkDaysFor(period) {
  return { today: 7, week: 7, thisMonth: 30, month: 30, quarter: 90 }[period] || 0;
}

/** Per-local-day counts for the last `days` days, oldest first, ending with today. */
export function dailyCounts(rows = [], getTime, { days = 7, now = new Date() } = {}) {
  if (!days) return [];
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const s = new Date(startToday.getTime());
    s.setDate(s.getDate() - i);
    const e = new Date(s.getTime());
    e.setDate(e.getDate() + 1);
    out.push(countInWindow(rows, getTime, s, e) ?? 0);
  }
  return out;
}

/**
 * Delta in words for a KPI card. Returns null (hide the delta) when either side
 * is unknown — never a fabricated comparison.
 */
export function periodDelta(current, previous, label) {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (current === 0 && previous === 0) return { direction: 'flat', text: `No change ${label}` };
  if (previous === 0) return { direction: 'new', text: `+${current.toLocaleString()} ${label}` };
  const diff = current - previous;
  if (diff === 0) return { direction: 'flat', text: `No change ${label}` };
  return { direction: diff > 0 ? 'up' : 'down', text: `${Math.abs(diff).toLocaleString()} ${label}` };
}

/** Signup timestamp on a listPlatformUsers row. */
export const userSignupTime = (u) => u?.signupDate ?? u?.created_date ?? u?.createdAt;
