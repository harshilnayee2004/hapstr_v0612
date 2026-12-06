import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLeadStatusMix, buildListingStatusMix, normalizeListingStatus } from './adminStatusMix.js';
import { getInternalMatcher } from './internalAccounts.js';

const { matches } = getInternalMatcher([{ kind: 'email', value: 'qa@hapstr.test' }]);
const count = (mix, key) => mix.rows.find((r) => r.key === key).count;

test('listing mix: missing status is Unspecified (never Active); internal and samples excluded', () => {
  const mix = buildListingStatusMix([
    { id: 1, created_by: 'a@x.com', status: 'active' },
    { id: 2, created_by: 'a@x.com', status: 'Draft' },
    { id: 3, created_by: 'a@x.com', status: 'archived' },
    { id: 4, created_by: 'a@x.com' },
    { id: 5, created_by: 'a@x.com', status: 'weird' },
    { id: 6, created_by: 'qa@hapstr.test', status: 'active' },
    { id: 7, created_by: 'a@x.com', status: 'active', is_sample: true },
  ], matches);
  assert.deepEqual(mix.rows.map((r) => [r.key, r.count]), [['active', 1], ['draft', 1], ['archived', 1], ['unspecified', 2]]);
  assert.equal(mix.total, 5);
  assert.equal(mix.capped, false);
  assert.equal(mix.status, 'ready');
});

test('listing mix: capped when the 500-row page was full', () => {
  const rows = Array.from({ length: 3 }, (_, i) => ({ id: i, created_by: 'a@x.com', status: 'active' }));
  assert.equal(buildListingStatusMix(rows, matches, { rawCount: 500 }).capped, true);
  assert.equal(buildListingStatusMix(rows, matches, { rawCount: 499 }).capped, false);
});

test('lead mix: range, internal exclusion, Unspecified and the 200 cap', () => {
  const now = new Date('2026-12-05T12:00:00Z');
  const leads = [
    { email: 'b1@x.com', status: 'New', created_date: '2026-12-04T00:00:00Z' },
    { email: 'b2@x.com', status: 'hot', created_date: '2026-12-03T00:00:00Z' },
    { email: 'b3@x.com', status: 'Converted', created_date: '2026-11-01T00:00:00Z' }, // out of range
    { email: 'b4@x.com', created_date: '2026-12-02T00:00:00Z' }, // no status
    { email: 'qa@hapstr.test', status: 'Hot', created_date: '2026-12-04T00:00:00Z' }, // internal
    { email: 'b5@x.com', status: 'Lost', first_visit_at: '2026-12-01T00:00:00Z' },
  ];
  const week = buildLeadStatusMix(leads, { matchesInternal: matches, since: '2026-11-28T12:00:00Z', now, periodLabel: 'Last 7 days' });
  assert.deepEqual(week.rows.map((r) => [r.key, r.count]),
    [['New', 1], ['Engaged', 0], ['Hot', 1], ['Converted', 0], ['Lost', 1], ['Unspecified', 1]]);
  assert.equal(week.period, 'Last 7 days');
  assert.equal(week.capped, false);
  const all = buildLeadStatusMix(leads, { matchesInternal: matches, now });
  assert.equal(count(all, 'Converted'), 1);
  assert.equal(all.total, 5);
  assert.equal(all.period, 'Now');
  assert.equal(buildLeadStatusMix(leads, { rawCount: 200 }).capped, true);
});

test('normalizeListingStatus: missing/unknown is unspecified, never active', () => {
  assert.equal(normalizeListingStatus(undefined), 'unspecified');
  assert.equal(normalizeListingStatus(''), 'unspecified');
  assert.equal(normalizeListingStatus(' Draft '), 'draft');
  assert.equal(normalizeListingStatus('active'), 'active');
});
