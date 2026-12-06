/**
 * Realtor home (/app) data summary — pure, node-testable.
 * Visual layout stays in Dashboard.jsx; this only decides counts and states.
 */
import { isPendingShareEmail } from './buyerLeads.js';

export const HOT_BUYER_SCORE = 70;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A real buyer row: not a share-link placeholder or an anonymous traffic row. */
export function isCountableBuyer(lead) {
  if (!lead || lead._trafficOnly) return false;
  if (isPendingShareEmail(lead.email)) return false;
  return true;
}

export function isHotBuyer(lead) {
  return isCountableBuyer(lead)
    && ((Number(lead.buyer_intent_score) || 0) >= HOT_BUYER_SCORE || lead.status === 'Hot');
}

/** Hot buyers, highest intent first (ties: most recent activity first). */
export function rankHotBuyers(buyers = []) {
  const ts = (l) => Date.parse(l.last_activity || l.updated_date || l.created_date || 0) || 0;
  return (Array.isArray(buyers) ? buyers : [])
    .filter(isHotBuyer)
    .sort((a, b) => (Number(b.buyer_intent_score) || 0) - (Number(a.buyer_intent_score) || 0) || ts(b) - ts(a));
}

/** Daily new buyers in the last 30 days (sparse: days with at least one buyer). */
export function buildLast30DaysInterest(buyers = [], now = Date.now()) {
  const nowMs = now instanceof Date ? now.getTime() : now;
  const cutoff = nowMs - 30 * DAY_MS;
  const buckets = new Map();
  for (const lead of Array.isArray(buyers) ? buyers : []) {
    if (!isCountableBuyer(lead)) continue;
    const joined = lead.first_visit_at || lead.created_date;
    if (!joined) continue;
    const d = new Date(joined);
    const t = d.getTime();
    if (Number.isNaN(t) || t < cutoff || t > nowMs) continue;
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const prev = buckets.get(key);
    buckets.set(key, { day: label, buyers: (prev?.buyers || 0) + 1, sort: t });
  }
  return [...buckets.values()]
    .sort((a, b) => a.sort - b.sort)
    .map(({ day, buyers: count }) => ({ day, buyers: count }));
}

/**
 * @returns {{ status: 'loading'|'error'|'empty'|'ready', buyerCount: number,
 *   hotBuyers: object[], chartData: {day:string,buyers:number}[], newBuyers30d: number }}
 */
export function summarizeRealtorHome({ buyers = [], isLoading = false, isError = false, now = Date.now() } = {}) {
  const real = (Array.isArray(buyers) ? buyers : []).filter(isCountableBuyer);
  const chartData = buildLast30DaysInterest(real, now);
  const summary = {
    buyerCount: real.length,
    hotBuyers: rankHotBuyers(real),
    chartData,
    newBuyers30d: chartData.reduce((sum, d) => sum + d.buyers, 0),
  };
  let status = 'ready';
  if (!real.length) status = isLoading ? 'loading' : isError ? 'error' : 'empty';
  return { status, ...summary };
}

function threadKeyOf(showcaseId, email) {
  return `${showcaseId || ''}::${String(email || '').trim().toLowerCase()}`;
}

/**
 * "Needs you" follow-up queue (speed-to-lead), data only — no UI here.
 * Item types, in priority order:
 *  - unread_message: a buyer wrote and the realtor hasn't read it (oldest first)
 *  - hot_no_reply:   a hot buyer the realtor has never messaged
 *  - new_no_reply:   a buyer who joined in the last `newWithinDays` days with no realtor message
 * Each buyer/listing pair appears once.
 */
export function buildFollowUpQueue({ buyers = [], messages = [], now = Date.now(), newWithinDays = 7 } = {}) {
  const nowMs = now instanceof Date ? now.getTime() : now;
  const msgs = Array.isArray(messages) ? messages : [];
  const realtorWrote = new Set();
  const unread = new Map();
  for (const m of msgs) {
    if (!m) continue;
    const key = threadKeyOf(m.showcase_id, m.buyer_email);
    if (m.sender_role === 'realtor') realtorWrote.add(key);
    if (m.sender_role === 'buyer' && m.read_by_realtor === false) {
      const at = Date.parse(m.created_date) || nowMs;
      const prev = unread.get(key);
      unread.set(key, {
        type: 'unread_message',
        key,
        showcaseId: m.showcase_id,
        buyerEmail: String(m.buyer_email || '').toLowerCase(),
        buyerName: m.buyer_name || m.sender_name || '',
        count: (prev?.count || 0) + 1,
        since: Math.min(prev?.since ?? at, at),
      });
    }
  }
  const items = [...unread.values()]
    .sort((a, b) => a.since - b.since)
    .map((item) => ({ ...item, waitingHours: Math.max(0, Math.floor((nowMs - item.since) / 3_600_000)) }));
  const seen = new Set(items.map((i) => i.key));

  const real = (Array.isArray(buyers) ? buyers : []).filter((b) => isCountableBuyer(b) && b.showcase_id && b.email);
  const push = (lead, type) => {
    const key = threadKeyOf(lead.showcase_id, lead.email);
    if (seen.has(key) || realtorWrote.has(key)) return;
    seen.add(key);
    items.push({ type, key, showcaseId: lead.showcase_id, buyerEmail: String(lead.email).toLowerCase(), buyerName: lead.lead_name || '', leadId: lead.id });
  };
  rankHotBuyers(real).forEach((lead) => push(lead, 'hot_no_reply'));
  const cutoff = nowMs - newWithinDays * DAY_MS;
  real
    .filter((l) => {
      const t = Date.parse(l.first_visit_at || l.created_date);
      return Number.isFinite(t) && t >= cutoff && t <= nowMs;
    })
    .sort((a, b) => Date.parse(b.first_visit_at || b.created_date) - Date.parse(a.first_visit_at || a.created_date))
    .forEach((lead) => push(lead, 'new_no_reply'));
  return items;
}
