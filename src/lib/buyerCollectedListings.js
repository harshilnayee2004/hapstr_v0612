export function collectedStorageKey(user) {
  return `hapstr-buyer-collect-v1-${user?.id || user?.email || 'anonymous'}`;
}

export function loadCollectedListings(user) {
  try {
    const raw = localStorage.getItem(collectedStorageKey(user));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCollectedListings(user, items) {
  try {
    localStorage.setItem(collectedStorageKey(user), JSON.stringify(items));
  } catch {
    // ignore quota failures
  }
}

export function removeCollectedListing(user, id) {
  const items = loadCollectedListings(user).filter((item) => item.id !== id);
  saveCollectedListings(user, items);
  return items;
}

export function normalizeListingUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const hasProtocol = /^https?:\/\//i.test(value);
    const url = new URL(hasProtocol ? value : `https://${value}`);
    url.hash = '';
    return url.toString();
  } catch {
    return '';
  }
}

export function fallbackListingTitle(url) {
  try {
    const parsed = new URL(url);
    const slug = parsed.pathname.split('/').filter(Boolean).pop() || parsed.hostname;
    return slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  } catch {
    return 'Collected listing';
  }
}

export function parseNumericPrice(value) {
  if (!value) return null;
  const cleaned = String(value).replace(/[^0-9.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}