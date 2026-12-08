/**
 * Retry bookkeeping for moving a guest's folders to their account after sign-in.
 *
 * If the backend cannot do it yet (for example HTTP 400 because the new createAlbum claim step is not deployed,
 * or a network error), the folders stay on this device, the guest claim token is kept, and we try again later
 * with a growing delay. Nothing here deletes data. Storage is injected so it can be unit-tested.
 */

export const CLAIM_STATUS_KEY = 'hapstr-guest-claim-status';
export const CLAIM_KINDS = ['folders', 'assets'];
const BACKOFF_MS = [2 * 60e3, 10 * 60e3, 30 * 60e3, 2 * 3600e3, 6 * 3600e3];

export const CLAIM_PENDING_MESSAGE = {
  title: 'Your folders are safe on this device',
  body: 'We couldn\u2019t link them to your account yet. We\u2019ll try again shortly.',
};

export function claimBackoffMs(attempts) {
  const n = Math.max(1, Number(attempts) || 1);
  return BACKOFF_MS[Math.min(n, BACKOFF_MS.length) - 1];
}

/** Describe a failed claim call. Server rejections (4xx/5xx) and network errors are all retried later. */
export function classifyClaimFailure(err) {
  const status = err?.status ?? err?.response?.status ?? err?.originalError?.response?.status ?? null;
  if (status === 401 || status === 403) return { retryable: true, status, reason: 'signed_out' };
  if (status != null && status >= 400 && status < 500) return { retryable: true, status, reason: 'backend_not_ready' };
  if (status != null && status >= 500) return { retryable: true, status, reason: 'server_error' };
  return { retryable: true, status: null, reason: 'network' };
}

function read(storage) {
  try {
    const parsed = JSON.parse(storage?.getItem(CLAIM_STATUS_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function write(storage, state) {
  try {
    if (Object.keys(state).length) storage.setItem(CLAIM_STATUS_KEY, JSON.stringify(state));
    else storage.removeItem(CLAIM_STATUS_KEY);
  } catch {
    // private mode / quota: the retry state is a convenience, the folders themselves are untouched
  }
}

export function recordClaimFailure(storage, kind, err, now = Date.now()) {
  const state = read(storage);
  const attempts = (Number(state[kind]?.attempts) || 0) + 1;
  const info = classifyClaimFailure(err);
  state[kind] = { attempts, lastAt: now, nextRetryAt: now + claimBackoffMs(attempts), status: info.status, reason: info.reason };
  write(storage, state);
  return state[kind];
}

export function recordClaimSuccess(storage, kind) {
  const state = read(storage);
  delete state[kind];
  write(storage, state);
}

/** True when this kind may be attempted now (never failed, or its retry time has passed). */
export function isClaimDue(storage, kind, now = Date.now()) {
  const entry = read(storage)[kind];
  return !entry || now >= Number(entry.nextRetryAt || 0);
}

/** Summary for the UI: pending when any kind is waiting to be retried. */
export function getClaimStatus(storage, now = Date.now()) {
  const state = read(storage);
  const pending = CLAIM_KINDS.filter((k) => state[k]);
  const nextRetryAt = pending.length ? Math.min(...pending.map((k) => Number(state[k].nextRetryAt) || now)) : null;
  return { pending: pending.length > 0, kinds: pending, nextRetryAt, retryInMs: nextRetryAt == null ? null : Math.max(0, nextRetryAt - now) };
}

/** Forget every pending claim (used once the guest token itself is gone, so there is nothing left to retry). */
export function clearClaimStatus(storage) {
  write(storage, {});
}
