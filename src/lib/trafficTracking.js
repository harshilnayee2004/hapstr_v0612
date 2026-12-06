import { base44 } from '@/api/base44Client';
import { detectTrafficSource } from '@/lib/trafficSource';
import { detectVisitorGeo } from '@/lib/visitorGeo';
import { isTelemetryAllowed } from '@/lib/localRuntime';

const SESSION_KEY = 'hapstr-traffic-session';
const FIRST_TOUCH_KEY = 'hapstr-first-touch';
const VISITOR_ID_KEY = 'hapstr-visitor-id';
const SESSION_START_KEY = 'hapstr-session-start';

function randomId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getTrafficSessionId() {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = randomId();
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return randomId();
  }
}

/** Persistent cross-session visitor id (localStorage) — powers returning/retention. */
export function getVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_ID_KEY);
    if (!id) {
      id = randomId();
      localStorage.setItem(VISITOR_ID_KEY, id);
    }
    return id;
  } catch {
    // Private mode / blocked storage: keep one id for the tab via sessionStorage
    // so we don't mint a new visitor per page view.
    try {
      let id = sessionStorage.getItem(VISITOR_ID_KEY);
      if (!id) {
        id = randomId();
        sessionStorage.setItem(VISITOR_ID_KEY, id);
      }
      return id;
    } catch {
      return randomId();
    }
  }
}

export function captureFirstTouch() {
  try {
    if (localStorage.getItem(FIRST_TOUCH_KEY)) return getFirstTouch();
    const traffic = detectTrafficSource();
    const geo = detectVisitorGeo();
    const payload = {
      traffic_source: traffic.normalizedSource,
      referrer: traffic.rawReferrer || undefined,
      utm_source: traffic.utmSource || undefined,
      utm_medium: traffic.utmMedium || undefined,
      utm_campaign: traffic.utmCampaign || undefined,
      country: geo.country !== 'Unknown' ? geo.country : undefined,
      state: geo.state || undefined,
      city: geo.city || undefined,
      timezone: geo.timezone || undefined,
      locale: geo.locale || undefined,
      device_type: traffic.deviceType,
      browser_type: traffic.browserType,
      captured_at: new Date().toISOString(),
    };
    localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

export function getFirstTouch() {
  try {
    const raw = localStorage.getItem(FIRST_TOUCH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function buildPayload({ eventType = 'page_view', path = '/', email } = {}) {
  const traffic = detectTrafficSource();
  const geo = detectVisitorGeo();
  const firstTouch = captureFirstTouch() || getFirstTouch();

  return {
    session_id: getTrafficSessionId(),
    visitor_id: getVisitorId(),
    event_type: eventType,
    path,
    email,
    traffic_source: traffic.normalizedSource,
    referrer: traffic.rawReferrer || undefined,
    utm_source: traffic.utmSource || undefined,
    utm_medium: traffic.utmMedium || undefined,
    utm_campaign: traffic.utmCampaign || undefined,
    country: geo.country !== 'Unknown' ? geo.country : undefined,
    state: geo.state || undefined,
    city: geo.city || undefined,
    timezone: geo.timezone || undefined,
    locale: geo.locale || undefined,
    device_type: traffic.deviceType,
    browser_type: traffic.browserType,
    first_touch: firstTouch || undefined,
  };
}

export async function recordTrafficEvent(opts = {}) {
  if (!isTelemetryAllowed()) return; // local runs never write SiteTrafficEvent rows
  try {
    const eventType = opts.eventType || opts.event_type || 'page_view';
    const payload = {
      ...buildPayload({
        eventType,
        path: opts.path || (typeof window !== 'undefined' ? window.location.pathname : '/'),
        email: opts.email,
      }),
      event_type: eventType,
    };
    if (opts.action_label) payload.action_label = opts.action_label;
    if (typeof opts.duration_sec === 'number') payload.duration_sec = opts.duration_sec;
    await base44.functions.invoke('analytics/recordTraffic', payload);
  } catch {
    // non-blocking — backend may not be deployed in local dev
  }
}

export async function recordRegistrationComplete({ email, method } = {}) {
  if (!isTelemetryAllowed()) return;
  try {
    const payload = buildPayload({
      eventType: 'registration_complete',
      path: window.location.pathname,
      email,
    });
    await base44.functions.invoke('analytics/recordTraffic', payload);
    if (method) {
      const { track } = await import('@/lib/analytics');
      track('auth_register_complete', {
        method,
        country: payload.country,
        traffic_source: payload.traffic_source,
      });
    }
  } catch {
    // non-blocking
  }
}

export async function recordLoginTraffic({ method } = {}) {
  if (!isTelemetryAllowed()) return;
  try {
    const payload = buildPayload({
      eventType: 'login',
      path: window.location.pathname,
    });
    await base44.functions.invoke('analytics/recordTraffic', payload);
    if (method) {
      const { track } = await import('@/lib/analytics');
      track('auth_login_traffic_linked', {
        method,
        country: payload.country,
        traffic_source: payload.traffic_source,
      });
    }
  } catch {
    // non-blocking
  }
}

const pathDedup = new Set();

export function recordPageViewTraffic(pathname = window.location.pathname) {
  const key = `${getTrafficSessionId()}:${pathname}`;
  if (pathDedup.has(key)) return;
  pathDedup.add(key);
  recordTrafficEvent({ eventType: 'page_view', path: pathname });
}

/** Fire a notable interaction (e.g. 'Watch Demo', 'Share my listings'). */
export function recordInteraction(actionLabel, opts = {}) {
  if (!actionLabel) return;
  const payload = buildPayload({ eventType: 'interaction', path: opts.path || window.location.pathname });
  recordTrafficEvent({ ...payload, event_type: 'interaction', action_label: actionLabel });
}

/** Track session duration — fires a session_end event on page hide. */
export function startSessionDurationTracking() {
  if (typeof window === 'undefined') return () => {};
  try {
    const start = Date.now();
    sessionStorage.setItem(SESSION_START_KEY, String(start));
    let sent = false;
    const send = () => {
      if (sent) return;
      sent = true;
      const duration = Math.max(0, Math.round((Date.now() - start) / 1000));
      recordTrafficEvent({ event_type: 'session_end', duration_sec: duration });
    };
    window.addEventListener('pagehide', send, { once: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') send();
    }, { once: true });
    return () => send();
  } catch {
    return () => {};
  }
}