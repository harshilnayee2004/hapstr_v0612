import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyRecordsController, isLookupQueryReady } from './propertyRecordsController.js';

const flush = () => new Promise((r) => setImmediate(r));

function setup(responder, { now = () => 0 } = {}) {
  mock.timers.enable({ apis: ['setTimeout'] });
  const calls = [];
  const search = async (req) => { calls.push(req.address); return responder(req.address, calls.length); };
  const c = createPropertyRecordsController({ search, debounceMs: 500, now });
  const seen = [];
  c.subscribe((s) => seen.push(s.status));
  return { c, calls, seen };
}
const done = () => mock.timers.reset();

test('query readiness needs a street number and name', () => {
  assert.equal(isLookupQueryReady('101'), false);
  assert.equal(isLookupQueryReady('101 QA'), true);
});

test('debounces typing, then idle → loading → results', async () => {
  const { c, calls, seen } = setup(() => ({ status: 'ok', provider: 'mock', sample: true, matches: [{ id: 'a' }] }));
  c.setQuery('101 Q');
  c.setQuery('101 QA');
  c.setQuery('101 QA Test');
  mock.timers.tick(499);
  assert.equal(calls.length, 0);
  mock.timers.tick(1);
  assert.equal(c.getState().status, 'loading');
  await flush();
  assert.deepEqual(calls, ['101 QA Test']);
  const s = c.getState();
  assert.equal(s.status, 'results');
  assert.equal(s.sample, true);
  assert.equal(s.matches.length, 1);
  assert.ok(seen.includes('loading'));
  done();
});

test('no_match, and short input returns to idle without a request', async () => {
  const { c, calls } = setup(() => ({ status: 'no_match', matches: [] }));
  c.setQuery('9 Nowhere Rd');
  mock.timers.tick(500);
  await flush();
  assert.equal(c.getState().status, 'no_match');
  c.setQuery('9');
  assert.equal(c.getState().status, 'idle');
  assert.equal(calls.length, 1);
  done();
});

test('not_configured is silent and sticky: no further requests this session', async () => {
  const { c, calls } = setup(() => ({ status: 'not_configured', matches: [] }));
  c.setQuery('101 QA Test');
  mock.timers.tick(500);
  await flush();
  assert.equal(c.getState().status, 'unavailable');
  c.setQuery('2200 Sample Ct');
  mock.timers.tick(500);
  await flush();
  assert.equal(calls.length, 1);
  assert.equal(c.getState().status, 'unavailable');
  done();
});

test('timeouts and thrown errors are unavailable but retry on the next address', async () => {
  const { c, calls } = setup((_, n) => { if (n === 1) throw new Error('boom'); return n === 2 ? { status: 'timeout' } : { status: 'ok', matches: [{ id: 'z' }] }; });
  c.setQuery('101 QA Test');
  mock.timers.tick(500); await flush();
  assert.equal(c.getState().status, 'unavailable');
  assert.equal(c.getState().reason, 'unavailable');
  c.setQuery('102 QA Test');
  mock.timers.tick(500); await flush();
  assert.equal(c.getState().status, 'unavailable');
  assert.equal(c.getState().reason, 'timeout', 'UI shows the manual-entry hint for timeout/unavailable only');
  c.setQuery('103 QA Test');
  mock.timers.tick(500); await flush();
  assert.equal(c.getState().status, 'results');
  assert.equal(calls.length, 3);
  done();
});

test('rate_limited backs off until retryAt', async () => {
  let t = 1000;
  const { c, calls } = setup((_, n) => (n === 1 ? { status: 'rate_limited', retryAfterMs: 30_000 } : { status: 'ok', matches: [{ id: 'y' }] }), { now: () => t });
  c.setQuery('429 QA Test');
  mock.timers.tick(500); await flush();
  assert.equal(c.getState().status, 'rate_limited');
  assert.equal(c.getState().retryAt, 31_000);
  c.setQuery('101 QA Test');
  mock.timers.tick(500); await flush();
  assert.equal(calls.length, 1, 'no call while cooling down');
  t = 31_001;
  c.setQuery('101 QA Test Lane');
  mock.timers.tick(500); await flush();
  assert.equal(calls.length, 2);
  assert.equal(c.getState().status, 'results');
  done();
});

test('stale responses are ignored; cached queries skip the network; dismiss sticks', async () => {
  const resolvers = [];
  mock.timers.enable({ apis: ['setTimeout'] });
  const calls = [];
  const c = createPropertyRecordsController({
    debounceMs: 100,
    search: (req) => new Promise((resolve) => { calls.push(req.address); resolvers.push(resolve); }),
  });
  c.setQuery('101 QA Test');
  mock.timers.tick(100);
  c.setQuery('2200 Sample Ct');
  mock.timers.tick(100);
  resolvers[1]({ status: 'ok', matches: [{ id: 'new' }] });
  await flush();
  resolvers[0]({ status: 'ok', matches: [{ id: 'old' }] });
  await flush();
  assert.equal(c.getState().matches[0].id, 'new', 'older answer did not overwrite newer');

  c.setQuery('9 Other St');
  mock.timers.tick(100);
  resolvers[2]({ status: 'no_match' });
  await flush();
  c.setQuery('2200 Sample Ct');
  assert.equal(c.getState().status, 'results', 'served from cache immediately');
  assert.equal(calls.length, 3);

  c.dismiss();
  assert.equal(c.getState().status, 'idle');
  c.setQuery('2200 Sample Ct');
  assert.equal(c.getState().status, 'idle', 'dismissed address stays dismissed');
  done();
});

test('cancel (StrictMode remount) does not leave the lookup stuck in loading', async () => {
  const { c, calls } = setup(() => ({ status: 'ok', matches: [{ id: 'k' }] }));
  c.setQuery('101 QA Test');
  mock.timers.tick(500);
  assert.equal(c.getState().status, 'loading');
  c.cancel();
  assert.equal(c.getState().status, 'idle');
  await flush();
  assert.equal(c.getState().status, 'idle', 'cancelled answer dropped');
  c.setQuery('101 QA Test');
  mock.timers.tick(500); await flush();
  assert.equal(c.getState().status, 'results');
  assert.equal(calls.length, 2);
  done();
});

// Combined build regression: the default timers must not depend on `this`
// (window.setTimeout called as timers.setTimeout(...) throws "Illegal invocation" in browsers).
test('default timers work when setTimeout rejects a foreign `this`', async () => {
  const realSet = globalThis.setTimeout;
  const realClear = globalThis.clearTimeout;
  const strict = (fn) => function guarded(...args) {
    if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
    return fn(...args);
  };
  globalThis.setTimeout = strict(realSet);
  globalThis.clearTimeout = strict(realClear);
  try {
    const c = createPropertyRecordsController({ search: async () => ({ status: 'ok', results: [] }), debounceMs: 1 });
    assert.doesNotThrow(() => c.setQuery('101 QA Test Lane'));
    c.cancel();
  } finally {
    globalThis.setTimeout = realSet;
    globalThis.clearTimeout = realClear;
  }
});
