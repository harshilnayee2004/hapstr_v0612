import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLAIM_STATUS_KEY,
  claimBackoffMs,
  classifyClaimFailure,
  getClaimStatus,
  isClaimDue,
  recordClaimFailure,
  recordClaimSuccess,
} from './guestClaimStatus.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}

test('backoff grows and is capped', () => {
  assert.equal(claimBackoffMs(1), 2 * 60e3);
  assert.equal(claimBackoffMs(2), 10 * 60e3);
  assert.equal(claimBackoffMs(5), 6 * 3600e3);
  assert.equal(claimBackoffMs(50), 6 * 3600e3);
  assert.equal(claimBackoffMs(0), 2 * 60e3);
});

test('an HTTP 400 from the not-yet-deployed backend is retryable, not fatal', () => {
  assert.deepEqual(classifyClaimFailure({ status: 400 }), { retryable: true, status: 400, reason: 'backend_not_ready' });
  assert.equal(classifyClaimFailure({ originalError: { response: { status: 400 } } }).reason, 'backend_not_ready');
  assert.equal(classifyClaimFailure({ status: 503 }).reason, 'server_error');
  assert.equal(classifyClaimFailure({ status: 401 }).reason, 'signed_out');
  assert.equal(classifyClaimFailure(new Error('Network Error')).reason, 'network');
  assert.equal(classifyClaimFailure(null).retryable, true);
});

test('a failure delays the next try; success clears it', () => {
  const s = memoryStorage();
  const t0 = 1_000_000;
  assert.equal(isClaimDue(s, 'folders', t0), true);
  recordClaimFailure(s, 'folders', { status: 400 }, t0);
  assert.equal(isClaimDue(s, 'folders', t0 + 60e3), false);
  assert.equal(isClaimDue(s, 'folders', t0 + 2 * 60e3), true);
  assert.equal(isClaimDue(s, 'assets', t0 + 60e3), true);
  const st = getClaimStatus(s, t0 + 60e3);
  assert.equal(st.pending, true);
  assert.deepEqual(st.kinds, ['folders']);
  assert.equal(st.retryInMs, 60e3);
  recordClaimFailure(s, 'folders', { status: 400 }, t0 + 2 * 60e3);
  assert.equal(isClaimDue(s, 'folders', t0 + 2 * 60e3 + 5 * 60e3), false);
  recordClaimSuccess(s, 'folders');
  assert.equal(getClaimStatus(s).pending, false);
  assert.equal(s._m.has(CLAIM_STATUS_KEY), false);
});

test('storage errors never throw', () => {
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.doesNotThrow(() => recordClaimFailure(broken, 'folders', { status: 400 }));
  assert.doesNotThrow(() => recordClaimSuccess(broken, 'folders'));
  assert.equal(isClaimDue(broken, 'folders'), true);
  assert.equal(getClaimStatus(broken).pending, false);
});
