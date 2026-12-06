import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  countListingsInRange,
  formatCount,
  isCreatedInRange,
  isExternalListing,
  panelState,
  periodStart,
  sumAiRequests,
} from './adminDashboardMetrics.js';
import { getInternalMatcher } from './internalAccounts.js';

const NOW = new Date('2026-12-05T12:00:00Z');
const rules = [{ kind: 'email', value: 'qa@hapstr.test' }];
const { matches } = getInternalMatcher(rules);

const showcases = [
  { id: 'a', created_by: 'realtor@example.com', created_date: '2026-12-03T00:00:00Z' },
  { id: 'b', created_by: 'qa@hapstr.test', created_date: '2026-12-04T00:00:00Z' }, // internal
  { id: 'c', created_by: 'realtor@example.com', created_date: '2026-10-01T00:00:00Z' },
  { id: 'd', is_sample: true, created_by: 'realtor@example.com', created_date: '2026-12-04T00:00:00Z' },
  { id: 'e', created_by: 'svc', realtor_email: 'qa@hapstr.test', created_date: '2026-12-04T00:00:00Z' }, // internal via realtor_email
];

test('periodStart: all time is null, ranges are relative to now', () => {
  assert.equal(periodStart('all', NOW), null);
  assert.equal(periodStart('bogus', NOW), null);
  assert.equal(periodStart('week', NOW).toISOString(), '2026-11-28T12:00:00.000Z');
  assert.equal(periodStart('thisMonth', NOW).getDate(), 1);
});

test('listing count excludes samples and internal owners, and follows the range', () => {
  assert.deepEqual(countListingsInRange(showcases, { matchesInternal: matches, now: NOW }), { count: 2, capped: false });
  const since = periodStart('week', NOW).toISOString();
  assert.deepEqual(countListingsInRange(showcases, { since, matchesInternal: matches, now: NOW }), { count: 1, capped: false });
});

test('listing count is flagged as a lower bound when the fetch page is full', () => {
  const full = countListingsInRange(showcases, { matchesInternal: matches, now: NOW, fetchLimit: showcases.length });
  assert.equal(full.capped, true);
  // A 7-day range that is fully inside the fetched page is exact.
  const since = periodStart('week', NOW).toISOString();
  const week = countListingsInRange(showcases, { since, matchesInternal: matches, now: NOW, fetchLimit: showcases.length });
  assert.equal(week.capped, false);
});

test('isExternalListing / isCreatedInRange edge cases', () => {
  assert.equal(isExternalListing(null), false);
  assert.equal(isExternalListing({ created_by: 'x@y.com' }), true);
  assert.equal(isCreatedInRange({ created_date: 'not a date' }, '2026-01-01'), false);
  assert.equal(isCreatedInRange({}, null), true);
});

test('AI requests exclude internal leads', () => {
  const leads = [{ email: 'b@x.com', ai_chat_messages: 3 }, { email: 'qa@hapstr.test', ai_chat_messages: 10 }, { ai_chat_messages: 'x' }];
  assert.equal(sumAiRequests(leads, matches), 3);
});

test('formatCount shows N+ for lower bounds and null for unknown', () => {
  assert.equal(formatCount(5), '5');
  assert.equal(formatCount(500, { capped: true }), '500+');
  assert.equal(formatCount(undefined), null);
});

test('panelState never reports empty before data arrives', () => {
  assert.equal(panelState({ isPending: true, hasData: false, rows: [] }), 'loading');
  assert.equal(panelState({ isError: true, hasData: false, rows: [] }), 'error');
  assert.equal(panelState({ hasData: true, rows: [] }), 'empty');
  assert.equal(panelState({ isPending: true, rows: [{}] }), 'ready');
  assert.equal(panelState({ isPending: false, hasData: false, rows: undefined }), 'empty');
});

/* ── Combined build: Today range, previous period, daily series, deltas ── */
import {
  countInWindow as _countInWindow,
  dailyCounts as _dailyCounts,
  periodDelta as _periodDelta,
  previousPeriod as _previousPeriod,
  periodStart as _periodStart,
  sparkDaysFor as _sparkDaysFor,
} from './adminDashboardMetrics.js';

const LOCAL_NOW = new Date(2026, 11, 5, 15, 30); // local Dec 5, 3:30 PM

test('Today starts at local midnight; All time has no start', () => {
  assert.equal(_periodStart('today', LOCAL_NOW).getTime(), new Date(2026, 11, 5).getTime());
  assert.equal(_periodStart('all', LOCAL_NOW), null);
});

test('previous period: same length, immediately before; none for all time', () => {
  const today = _previousPeriod('today', LOCAL_NOW);
  assert.equal(today.start.getTime(), new Date(2026, 11, 4).getTime());
  assert.equal(today.end.getTime(), new Date(2026, 11, 4, 15, 30).getTime());
  const week = _previousPeriod('week', LOCAL_NOW);
  assert.equal(week.end.getTime(), _periodStart('week', LOCAL_NOW).getTime());
  assert.equal(week.end - week.start, 7 * 24 * 3600 * 1000);
  assert.equal(_previousPeriod('all', LOCAL_NOW), null);
});

test('countInWindow is [start, end) and skips rows without timestamps', () => {
  const rows = [{ t: new Date(2026, 11, 4, 9) }, { t: new Date(2026, 11, 5) }, { t: null }, { t: 'bad' }];
  assert.equal(_countInWindow(rows, (r) => r.t, new Date(2026, 11, 4), new Date(2026, 11, 5)), 1);
  assert.equal(_countInWindow(rows, (r) => r.t, null, new Date()), null);
});

test('dailyCounts buckets by local day, oldest first, ending today', () => {
  const rows = [new Date(2026, 11, 5, 1), new Date(2026, 11, 5, 14), new Date(2026, 11, 3, 23, 59), new Date(2026, 10, 20)];
  assert.deepEqual(_dailyCounts(rows, (d) => d, { days: 3, now: LOCAL_NOW }), [1, 0, 2]);
  assert.equal(_sparkDaysFor('all'), 0);
  assert.deepEqual(_dailyCounts(rows, (d) => d, { days: 0, now: LOCAL_NOW }), []);
});

test('periodDelta hides unknown comparisons instead of faking them', () => {
  assert.equal(_periodDelta(5, null, 'vs prior 7 days'), null);
  assert.equal(_periodDelta(undefined, 3, 'x'), null);
  assert.deepEqual(_periodDelta(5, 3, 'vs prior 7 days'), { direction: 'up', text: '2 vs prior 7 days' });
  assert.deepEqual(_periodDelta(1, 4, 'vs x'), { direction: 'down', text: '3 vs x' });
  assert.deepEqual(_periodDelta(0, 0, 'vs x'), { direction: 'flat', text: 'No change vs x' });
  assert.deepEqual(_periodDelta(2, 0, 'vs x'), { direction: 'new', text: '+2 vs x' });
});
