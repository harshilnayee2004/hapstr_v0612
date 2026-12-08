/**
 * Draft autosave for the Add a home form. Stored only in this browser (localStorage);
 * nothing is sent anywhere. Agent contact fields and files are never saved, because they
 * come from the realtor's own profile and card.
 */

export const DRAFT_VERSION = 1;
export const DRAFT_TTL_MS = 7 * 24 * 3600 * 1000;
export const DRAFT_FIELDS = [
  'title', 'address', 'city', 'state', 'zip', 'description', 'price', 'beds', 'baths', 'sqft',
  'lat', 'lng', 'property_type', 'year_built', 'hoa_fee', 'estimated_monthly_payment',
];

export function draftStorageKey(userId) {
  return `hapstr-addhome-draft:${userId || 'guest'}`;
}

/** Keep only the saved fields, as short strings. */
export function pickDraftFields(form = {}) {
  const out = {};
  for (const k of DRAFT_FIELDS) {
    const v = form?.[k];
    if (v == null) continue;
    const s = String(v).trim();
    if (s && !/^(null|undefined)$/i.test(s)) out[k] = s.slice(0, 4000);
  }
  return out;
}

export function isMeaningfulDraft(fields = {}) {
  return Boolean(fields.title || fields.address || fields.price || fields.description);
}

function safeStorage(storage) {
  if (storage) return storage;
  try { return globalThis.localStorage || null; } catch { return null; }
}

export function saveDraft(key, form, { storage, listingUrl = '', now = Date.now() } = {}) {
  const st = safeStorage(storage);
  if (!st) return false;
  const fields = pickDraftFields(form);
  try {
    if (!isMeaningfulDraft(fields)) { st.removeItem(key); return false; }
    st.setItem(key, JSON.stringify({ v: DRAFT_VERSION, savedAt: now, fields, listingUrl: String(listingUrl || '').slice(0, 2000) }));
    return true;
  } catch {
    return false;
  }
}

/** @returns {null | { fields: Record<string,string>, listingUrl: string, savedAt: number }} */
export function loadDraft(key, { storage, now = Date.now() } = {}) {
  const st = safeStorage(storage);
  if (!st) return null;
  try {
    const raw = st.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || d.v !== DRAFT_VERSION || !d.fields || typeof d.savedAt !== 'number') { st.removeItem(key); return null; }
    if (now - d.savedAt > DRAFT_TTL_MS) { st.removeItem(key); return null; }
    const fields = pickDraftFields(d.fields);
    if (!isMeaningfulDraft(fields)) { st.removeItem(key); return null; }
    return { fields, listingUrl: String(d.listingUrl || ''), savedAt: d.savedAt };
  } catch {
    try { st.removeItem(key); } catch { /* ignore */ }
    return null;
  }
}

export function clearDraft(key, { storage } = {}) {
  const st = safeStorage(storage);
  try { st?.removeItem(key); } catch { /* ignore */ }
}
