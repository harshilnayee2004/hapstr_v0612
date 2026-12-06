import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRequestedThreadPending, scopeThreadsToShowcase, selectActiveThread } from './messageThreadSelection.js';

const leawood = { showcaseId: 'leawood', address: 'Leawood' };
const iola = { showcaseId: 'iola', address: 'Iola' };

test('a listing deep link never opens another listing thread', () => {
  // '99 QA Test Lane' requested but its thread is not (yet) in the list.
  assert.equal(selectActiveThread({ threads: [leawood, iola], requestedKey: 'qa-99' }), null);
});

test('a listing deep link opens its own thread', () => {
  assert.equal(selectActiveThread({ threads: [leawood, iola], requestedKey: 'iola' }), iola);
});

test('with no request the newest thread is the default (desktop)', () => {
  assert.equal(selectActiveThread({ threads: [leawood, iola] }), leawood);
  assert.equal(selectActiveThread({ threads: [leawood], allowDefault: false }), null);
  assert.equal(selectActiveThread({ threads: [] }), null);
});

test('custom keys (realtor showcase::buyer)', () => {
  const t = [{ key: 's1::a@x.com' }, { key: 's1::b@x.com' }];
  assert.equal(selectActiveThread({ threads: t, requestedKey: 's1::b@x.com', keyOf: (x) => x.key }), t[1]);
  assert.equal(selectActiveThread({ threads: t, requestedKey: 's1::c@x.com', keyOf: (x) => x.key }), null);
});

test('pending only while the requested thread is missing and data is loading', () => {
  assert.equal(isRequestedThreadPending({ requestedKey: 'qa-99', activeThread: null, isFetching: true }), true);
  assert.equal(isRequestedThreadPending({ requestedKey: 'qa-99', activeThread: null, isFetching: false }), false);
  assert.equal(isRequestedThreadPending({ requestedKey: 'iola', activeThread: iola, isFetching: true }), false);
  assert.equal(isRequestedThreadPending({ requestedKey: null, isFetching: true }), false);
});

test('scopeThreadsToShowcase: only that listing\'s threads, or none — never another listing', () => {
  const threads = [{ key: 'a', lead: { showcase_id: 'l1' } }, { key: 'b', lead: { showcase_id: 'l1' } }];
  assert.deepEqual(scopeThreadsToShowcase(threads, 'l1').map((t) => t.key), ['a', 'b']);
  assert.deepEqual(scopeThreadsToShowcase(threads, 'l2'), []);
  assert.equal(scopeThreadsToShowcase(threads, null).length, 2);
});
