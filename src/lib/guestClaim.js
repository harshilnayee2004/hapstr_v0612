import { base44 } from '@/api/base44Client';
import { restoreClaimedAlbums } from '@/lib/guestTourProgress';

const STORAGE_KEY = 'hapstr-guest-claim-token';
const CLAIMED_FLAG_KEY = 'hapstr-guest-claim-done';

const CLAIM_TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidClaimToken(token) {
  return typeof token === 'string' && CLAIM_TOKEN_RE.test(token.trim());
}

export function getGuestClaimToken() {
  try {
    const token = localStorage.getItem(STORAGE_KEY);
    return isValidClaimToken(token) ? token.trim() : null;
  } catch {
    return null;
  }
}

export function hasGuestClaimToken() {
  return Boolean(getGuestClaimToken());
}

export function setGuestClaimToken(token) {
  if (!isValidClaimToken(token)) return null;
  try {
    localStorage.setItem(STORAGE_KEY, token.trim());
  } catch {
    // ignore quota / private mode
  }
  return token.trim();
}

export function clearGuestClaim() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(CLAIMED_FLAG_KEY);
  } catch {
    // ignore
  }
}

export function mintClaimToken() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** SHA-256 hex digest of the claim token (matches backend guestClaim hashing). */
export async function hashClaimToken(token) {
  const data = new TextEncoder().encode(String(token).trim());
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Ensure a durable guest claim token exists; returns the raw token. */
export function ensureGuestClaim() {
  const existing = getGuestClaimToken();
  if (existing) return existing;
  return setGuestClaimToken(mintClaimToken());
}

export async function getGuestClaimId() {
  const token = getGuestClaimToken();
  if (!token) return null;
  return hashClaimToken(token);
}

/**
 * Transfer guest showcases to the authenticated user via service-role claimAssets.
 * Clears the local claim token on success.
 */
export async function claimGuestAssets() {
  const token = getGuestClaimToken();
  if (!token) return { skipped: true, transferred_count: 0 };

  try {
    if (sessionStorage.getItem(CLAIMED_FLAG_KEY) === token) {
      return { skipped: true, transferred_count: 0, alreadyClaimed: true };
    }
  } catch {
    // ignore
  }

  const res = await base44.functions.invoke('guest/claimAssets', { claim_token: token });
  const data = res?.data || res;

  if (data && !data.error) {
    try {
      restoreClaimedAlbums(data.albums || []);
    } catch {
      // ignore album restore failures
    }
    try {
      sessionStorage.setItem(CLAIMED_FLAG_KEY, token);
    } catch {
      // ignore
    }
    clearGuestClaim();
  }

  return data;
}
