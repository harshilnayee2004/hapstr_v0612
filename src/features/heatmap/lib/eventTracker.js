import { track } from '@/lib/analytics';
import { base44 } from '@/api/base44Client';

function randomId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

/** Simple non-cryptographic hash for anonymized user ids in analytics. */
export function hashUserId(raw) {
  const str = String(raw || 'anon');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `u_${(h >>> 0).toString(16)}`;
}

let sessionId = null;
export function getAnalyticsSessionId() {
  if (sessionId) return sessionId;
  try {
    sessionId = sessionStorage.getItem('hapstr_hm_session') || randomId('ses');
    sessionStorage.setItem('hapstr_hm_session', sessionId);
  } catch {
    sessionId = randomId('ses');
  }
  return sessionId;
}

/**
 * Emit a heat-map analytics event.
 * Writes to PostHog when enabled and returns a normalized event payload
 * ready for a future analytics warehouse / Base44 entity.
 */
export function trackHeatmapEvent(partial = {}) {
  const event = {
    event_id: partial.event_id || randomId('evt'),
    user_id: hashUserId(partial.user_id || partial.userId || 'anonymous'),
    session_id: partial.session_id || getAnalyticsSessionId(),
    listing_id: partial.listing_id || partial.listingId || '',
    realtor_id: partial.realtor_id || partial.realtorId || '',
    brokerage_id: partial.brokerage_id || partial.brokerageId || '',
    timestamp: partial.timestamp || new Date().toISOString(),
    latitude: Number(partial.latitude) || 0,
    longitude: Number(partial.longitude) || 0,
    event_type: partial.event_type || partial.eventType || 'buyer_visit',
    device: partial.device || (typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'unknown'),
    platform: partial.platform || 'web',
    city: partial.city || '',
    country: partial.country || '',
    state: partial.state || '',
    neighborhood: partial.neighborhood || '',
    postal_code: partial.postal_code || '',
    property_type: partial.property_type || '',
    price: partial.price,
    bedrooms: partial.bedrooms,
    weight: partial.weight ?? 1,
    duration_sec: partial.duration_sec,
    intent_score: partial.intent_score,
    room: partial.room || '',
    search_query: partial.search_query || '',
    meta: partial.meta || {},
  };

  track('heatmap_event', {
    event_type: event.event_type,
    listing_id: event.listing_id || undefined,
    realtor_id: event.realtor_id || undefined,
    city: event.city || undefined,
    platform: event.platform,
    intent_score: event.intent_score,
    room: event.room || undefined,
  });

  // Persist to the live heatmap dataset — non-blocking, never throws.
  base44.functions.invoke('heatmap/recordEvent', event).catch(() => {});

  return event;
}