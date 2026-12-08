import { base44 } from '@/api/base44Client';
import { restoreClaimedAlbums } from '@/lib/guestTourProgress';
import { clearClaimStatus, getClaimStatus, isClaimDue, recordClaimFailure, recordClaimSuccess } from '@/lib/guestClaimStatus';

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

function claimStore() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Transfer guest showcases to the authenticated user via service-role claimAssets.
 * Clears the local claim token only on success. On any failure (for example the backend is not ready and
 * answers HTTP 400) the guest token and local folders are kept, the failure is remembered with a growing
 * delay, and a pending result is returned instead of throwing. Pass { force: true } to retry now.
 */
export async function claimGuestAssets({ force = false } = {}) {
  const token = getGuestClaimToken();
  if (!token) return { skipped: true, transferred_count: 0 };

  try {
    if (sessionStorage.getItem(CLAIMED_FLAG_KEY) === token) {
      return { skipped: true, transferred_count: 0, alreadyClaimed: true };
    }
  } catch {
    // ignore
  }

  const store = claimStore();
  if (!force && store && !isClaimDue(store, 'assets')) {
    return { skipped: true, deferred: true, pending: true, transferred_count: 0 };
  }

  let data;
  try {
    const res = await base44.functions.invoke('guest/claimAssets', { claim_token: token });
    data = res?.data || res;
  } catch (err) {
    if (store) recordClaimFailure(store, 'assets', err);
    return { error: 'claim_failed', pending: true, status: err?.status ?? err?.originalError?.response?.status ?? null };
  }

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
    if (store) recordClaimSuccess(store, 'assets');
    // Keep the guest token while the folder claim is still waiting to be retried: without it the folders
    // on the server could no longer be linked to this account.
    if (!store || !getClaimStatus(store).pending) {
      clearGuestClaim();
      if (store) clearClaimStatus(store);
    }
    return data;
  }

  if (store) recordClaimFailure(store, 'assets', { status: null });
  return { ...(data || {}), error: data?.error || 'claim_failed', pending: true };
}

/**
 * Once the assets claim has gone through in this tab and no folder claim is waiting, the local guest token
 * has done its job and can be dropped. Safe to call repeatedly.
 */
export function finalizeGuestClaimIfDone() {
  const token = getGuestClaimToken();
  const store = claimStore();
  if (!token || !store) return false;
  try {
    if (sessionStorage.getItem(CLAIMED_FLAG_KEY) !== token) return false;
  } catch {
    return false;
  }
  if (getClaimStatus(store).pending) return false;
  clearGuestClaim();
  clearClaimStatus(store);
  return true;
}
