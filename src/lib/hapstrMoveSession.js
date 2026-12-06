import { base44 } from '@/api/base44Client';

const SESSION_KEY = 'hapstr_move_session_id';

export function getOrCreateSessionId() {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = 'hms_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'hms_anon_' + Date.now().toString(36);
  }
}

export function trackMoveEvent(eventName, properties = {}) {
  try {
    base44.analytics.track({ eventName, properties: { session_id: getOrCreateSessionId(), ...properties } });
  } catch {
    /* analytics is best-effort */
  }
}

export async function persistSession(fields) {
  try {
    await base44.functions.invoke('hapstrMove/recordSession', {
      session_id: getOrCreateSessionId(),
      ...fields,
    });
  } catch {
    /* persistence is best-effort in MVP */
  }
}

export async function recordListingEvents(events) {
  try {
    await base44.functions.invoke('hapstrMove/recordListingEvents', {
      events: Array.isArray(events) ? events : [events],
    });
  } catch {
    /* best-effort */
  }
}