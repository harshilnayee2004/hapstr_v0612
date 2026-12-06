import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateViewers,
  countByTier,
  formatLastSeen,
  scoreViewer,
  tierForScore,
} from './disclosureEngagement.js';

const NOW = new Date('2026-11-23T12:00:00Z').getTime();
const hoursAgo = (h) => new Date(NOW - h * 3600_000).toISOString();

test('tierForScore uses the documented boundaries', () => {
  assert.equal(tierForScore(100).key, 'hot');
  assert.equal(tierForScore(70).key, 'hot');
  assert.equal(tierForScore(69).key, 'warm');
  assert.equal(tierForScore(50).key, 'warm');
  assert.equal(tierForScore(49).key, 'interested');
  assert.equal(tierForScore(30).key, 'interested');
  assert.equal(tierForScore(29).key, 'cool');
  assert.equal(tierForScore(0).key, 'cool');
  assert.equal(tierForScore(NaN).key, 'cool');
});

test('scoreViewer rewards coverage, repeat visits, recency and downloads', () => {
  const full = scoreViewer(
    { docsViewed: 6, docsTotal: 6, visits: 8, lastSeenAt: hoursAgo(1), downloaded: true },
    NOW,
  );
  assert.equal(full, 100);

  const idle = scoreViewer({ docsViewed: 0, docsTotal: 6, visits: 0, lastSeenAt: null }, NOW);
  assert.equal(idle, 0);

  const stale = scoreViewer(
    { docsViewed: 3, docsTotal: 6, visits: 1, lastSeenAt: hoursAgo(24 * 30) },
    NOW,
  );
  const fresh = scoreViewer(
    { docsViewed: 3, docsTotal: 6, visits: 1, lastSeenAt: hoursAgo(2) },
    NOW,
  );
  assert.ok(fresh > stale);
});

test('scoreViewer never divides by zero and stays within 0..100', () => {
  assert.equal(scoreViewer({ docsViewed: 5, docsTotal: 0, visits: 0 }, NOW), 0);
  const capped = scoreViewer(
    { docsViewed: 99, docsTotal: 6, visits: 99, lastSeenAt: hoursAgo(1), downloaded: true },
    NOW,
  );
  assert.equal(capped, 100);
});

test('aggregateViewers groups events per viewer and sorts by score', () => {
  const events = [
    { viewerKey: 'a', viewerName: 'Avery', action: 'opened_package', at: hoursAgo(5) },
    { viewerKey: 'a', viewerName: 'Avery', action: 'viewed_document', documentId: 'd1', at: hoursAgo(5) },
    { viewerKey: 'a', viewerName: 'Avery', action: 'viewed_document', documentId: 'd2', at: hoursAgo(4) },
    { viewerKey: 'a', viewerName: 'Avery', action: 'downloaded_document', documentId: 'd2', at: hoursAgo(3) },
    { viewerKey: 'b', viewerName: 'Blake', action: 'opened_package', at: hoursAgo(24 * 20) },
  ];
  const rows = aggregateViewers(events, 2, NOW);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, 'Avery');
  assert.equal(rows[0].docsViewed, 2);
  assert.equal(rows[0].visits, 1);
  assert.equal(rows[0].downloaded, true);
  assert.equal(rows[0].lastSeenAt, hoursAgo(3));
  assert.equal(rows[1].name, 'Blake');
  assert.equal(rows[1].docsViewed, 0);
  assert.ok(rows[0].score > rows[1].score);
});

test('aggregateViewers ignores events without a viewer and handles empty input', () => {
  assert.deepEqual(aggregateViewers([], 3, NOW), []);
  assert.deepEqual(aggregateViewers(undefined, 3, NOW), []);
  assert.deepEqual(aggregateViewers([{ action: 'opened_package' }], 3, NOW), []);
});

test('a viewer who only opened a document still counts one visit', () => {
  const rows = aggregateViewers(
    [{ viewerKey: 'a', action: 'viewed_document', documentId: 'd1', at: hoursAgo(1) }],
    3,
    NOW,
  );
  assert.equal(rows[0].visits, 1);
  assert.equal(rows[0].name, 'Guest');
});

test('countByTier counts every tier, including empty ones', () => {
  const counts = countByTier([{ tier: 'hot' }, { tier: 'hot' }, { tier: 'cool' }]);
  assert.deepEqual(counts, { hot: 2, warm: 0, interested: 0, cool: 1 });
});

test('formatLastSeen gives friendly labels', () => {
  assert.equal(formatLastSeen(null, NOW), 'Never');
  assert.equal(formatLastSeen(hoursAgo(1), NOW), 'Today');
  assert.equal(formatLastSeen(hoursAgo(30), NOW), 'Yesterday');
  assert.equal(formatLastSeen(hoursAgo(24 * 4), NOW), '4 days ago');
});
