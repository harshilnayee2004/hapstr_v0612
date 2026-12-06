/**
 * Realtor home (/app) "today" data — pure, node-testable.
 * - todaysOpenHouse: hero state (live / scheduled / none) + today's visitor count
 * - followUpRows: buildFollowUpQueue items → RealtorHomeView "Needs you" rows
 */
import { isCountableBuyer } from './realtorHomeSummary.js';

const ms = (v) => {
  if (v == null || v === '') return NaN;
  const t = v instanceof Date ? v.getTime() : Date.parse(v);
  return Number.isFinite(t) ? t : NaN;
};
const toNowMs = (now) => (now instanceof Date ? now.getTime() : Number(now));

export function startOfLocalDay(now = Date.now()) {
  const d = new Date(toNowMs(now));
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function shortAddress(showcase, oh) {
  const raw = showcase?.address || showcase?.title || oh?.title || '';
  return String(raw).split(',')[0].trim() || 'Your listing';
}

/**
 * Buyers seen on a listing today (since local midnight, or since the open house
 * started if later). Uses the lead's visit timestamps; each buyer counts once.
 */
export function countVisitorsToday(buyers = [], showcaseId, { now = Date.now(), since } = {}) {
  if (!showcaseId) return 0;
  const nowMs = toNowMs(now);
  const from = Math.max(startOfLocalDay(nowMs), Number.isFinite(ms(since)) ? ms(since) : -Infinity);
  const seen = new Set();
  for (const lead of Array.isArray(buyers) ? buyers : []) {
    if (!isCountableBuyer(lead) || lead.showcase_id !== showcaseId) continue;
    const times = [lead.last_activity, lead.first_visit_at, lead.created_date].map(ms).filter(Number.isFinite);
    if (!times.some((t) => t >= from && t <= nowMs)) continue;
    seen.add(String(lead.email || lead.id || '').toLowerCase());
  }
  return seen.size;
}

function timeLabel(t) {
  return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

/**
 * Today's open-house state for the hero, from the realtor's OpenHouse rows.
 * - live:      status 'active' (the app's own "Live" meaning), started, not past ends_at
 * - scheduled: starts later today and not ended / not active yet
 * - none:      nothing live or scheduled today
 * Only open houses on the realtor's own listings count.
 * @returns {{ state: 'live'|'scheduled'|'none', openHouse: null | { id, showcaseId, address, timeLabel?, visitors? } }}
 */
export function todaysOpenHouse({ openHouses = [], showcases = [], buyers = [], now = Date.now() } = {}) {
  const nowMs = toNowMs(now);
  const byId = new Map((Array.isArray(showcases) ? showcases : []).filter((s) => s?.id).map((s) => [s.id, s]));
  const mine = (Array.isArray(openHouses) ? openHouses : []).filter((oh) => oh && byId.has(oh.showcase_id));

  const live = mine
    .filter((oh) => oh.status === 'active'
      && !(ms(oh.ends_at) <= nowMs)
      && !(ms(oh.starts_at) > nowMs))
    .sort((a, b) => (ms(b.starts_at) || ms(b.created_date) || 0) - (ms(a.starts_at) || ms(a.created_date) || 0))[0];
  if (live) {
    const showcase = byId.get(live.showcase_id);
    return {
      state: 'live',
      openHouse: {
        id: live.id,
        showcaseId: live.showcase_id,
        address: shortAddress(showcase, live),
        visitors: countVisitorsToday(buyers, live.showcase_id, { now: nowMs, since: live.starts_at }),
      },
    };
  }

  const endOfDay = startOfLocalDay(nowMs) + 24 * 60 * 60 * 1000;
  const next = mine
    .filter((oh) => oh.status !== 'ended' && ms(oh.starts_at) > nowMs && ms(oh.starts_at) < endOfDay)
    .sort((a, b) => ms(a.starts_at) - ms(b.starts_at))[0];
  if (next) {
    const showcase = byId.get(next.showcase_id);
    return {
      state: 'scheduled',
      openHouse: {
        id: next.id,
        showcaseId: next.showcase_id,
        address: shortAddress(showcase, next),
        timeLabel: timeLabel(ms(next.starts_at)),
      },
    };
  }
  return { state: 'none', openHouse: null };
}

const firstName = (name = '') => {
  const first = String(name || '').trim().split(/\s+/)[0] || '';
  if (!first || first.includes('@')) return '';
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
};

/**
 * buildFollowUpQueue() items → "Needs you" rows ({ id, name, text, when, to }).
 * `ago(ms)` formats relative time; `placeFor(showcaseId)` names the listing.
 */
export function followUpRows(items = [], { now = Date.now(), ago = () => '', placeFor = () => '', leads = [] } = {}) {
  const nowMs = toNowMs(now);
  const leadByKey = new Map();
  for (const l of Array.isArray(leads) ? leads : []) {
    if (l?.showcase_id && l?.email) leadByKey.set(`${l.showcase_id}::${String(l.email).toLowerCase()}`, l);
  }
  return (Array.isArray(items) ? items : []).map((item) => {
    const lead = leadByKey.get(item.key);
    const name = item.buyerName || lead?.lead_name || '';
    const who = firstName(name) || 'A buyer';
    const place = placeFor(item.showcaseId) || 'your listing';
    const messagesTo = `/app/messages?showcase=${encodeURIComponent(item.showcaseId || '')}&buyer=${encodeURIComponent(item.buyerEmail || '')}`;
    if (item.type === 'unread_message') {
      const n = Number(item.count) || 1;
      return {
        id: item.key,
        name: name || who,
        text: `${who} sent ${n === 1 ? 'a message' : `${n} messages`} · ${place}`,
        when: item.waitingHours >= 1 ? `Waiting ${item.waitingHours}h` : ago(item.since ?? nowMs),
        to: messagesTo,
      };
    }
    const leadId = item.leadId || lead?.id;
    const seenAt = [lead?.last_activity, lead?.first_visit_at, lead?.created_date].map(ms).find(Number.isFinite);
    return {
      id: item.key,
      name: name || who,
      text: item.type === 'hot_no_reply'
        ? `${firstName(name) ? `${who} · ` : ''}Hot buyer, no reply yet · ${place}`
        : `${who} is new on ${place} · say hello`,
      when: Number.isFinite(seenAt) ? ago(seenAt) : '',
      to: leadId ? `/app/buyer-intelligence?lead=${encodeURIComponent(leadId)}` : messagesTo,
    };
  });
}
