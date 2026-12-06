/**
 * Local FSBO listing store for the Seller Calculator publish flow.
 * Survives refresh in this browser; replace with Base44 entities when wired.
 */

const STORAGE_KEY = 'hapstr-fsbo-listings-v1';
const CONTACT_KEY = 'hapstr-fsbo-seller-contact-v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota / private mode
  }
}

export function listFsboListings() {
  const rows = readJson(STORAGE_KEY, []);
  return Array.isArray(rows) ? rows : [];
}

export function saveFsboListing(listing) {
  const rows = listFsboListings();
  const next = {
    id: listing.id || `fsbo-${Date.now()}`,
    createdAt: listing.createdAt || new Date().toISOString(),
    status: 'live',
    ...listing,
  };
  writeJson(STORAGE_KEY, [next, ...rows.filter((r) => r.id !== next.id)]);
  return next;
}

export function saveFsboSellerContact(contact) {
  const payload = {
    email: String(contact.email || '').trim().toLowerCase(),
    phone: String(contact.phone || '').trim(),
    name: String(contact.name || '').trim(),
    savedAt: new Date().toISOString(),
  };
  writeJson(CONTACT_KEY, payload);
  return payload;
}

export function getFsboSellerContact() {
  return readJson(CONTACT_KEY, null);
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function isValidPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10;
}
