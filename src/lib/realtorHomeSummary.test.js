import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLast30DaysInterest, rankHotBuyers, summarizeRealtorHome } from './realtorHomeSummary.js';

const NOW = Date.parse('2026-12-05T12:00:00Z');

test('loading / error / empty are distinct when there are no buyers', () => {
  assert.equal(summarizeRealtorHome({ buyers: [], isLoading: true, now: NOW }).status, 'loading');
  assert.equal(summarizeRealtorHome({ buyers: [], isError: true, now: NOW }).status, 'error');
  assert.equal(summarizeRealtorHome({ buyers: [], now: NOW }).status, 'empty');
});

test('share-link placeholders and traffic rows are not counted as buyers', () => {
  const s = summarizeRealtorHome({
    buyers: [
      { id: '1', email: 'airdrop.abc@share.pending', created_date: '2026-12-04T00:00:00Z', buyer_intent_score: 90 },
      { id: '2', _trafficOnly: true, created_date: '2026-12-04T00:00:00Z' },
      { id: '3', email: 'b@x.com', created_date: '2026-12-04T00:00:00Z', buyer_intent_score: 40 },
    ],
    now: NOW,
  });
  assert.equal(s.status, 'ready');
  assert.equal(s.buyerCount, 1);
  assert.equal(s.newBuyers30d, 1);
  assert.equal(s.hotBuyers.length, 0);
});

test('hot buyers are ranked by intent, status Hot counts', () => {
  const ranked = rankHotBuyers([
    { id: 'a', buyer_intent_score: 72 },
    { id: 'b', buyer_intent_score: 95 },
    { id: 'c', buyer_intent_score: 10 },
    { id: 'd', status: 'Hot', buyer_intent_score: 0 },
  ]);
  assert.deepEqual(ranked.map((b) => b.id), ['b', 'a', 'd']);
});

test('chart buckets only the last 30 days and ignores future/invalid dates', () => {
  const data = buildLast30DaysInterest([
    { created_date: '2026-12-04T10:00:00Z' },
    { created_date: '2026-12-04T11:00:00Z' },
    { created_date: '2026-10-01T00:00:00Z' },
    { created_date: '2027-01-01T00:00:00Z' },
    { created_date: 'nope' },
  ], NOW);
  assert.equal(data.length, 1);
  assert.equal(data[0].buyers, 2);
});

import { buildFollowUpQueue } from './realtorHomeSummary.js';

test('follow-up queue: unread first, then hot with no reply, then new with no reply', () => {
  const queue = buildFollowUpQueue({
    now: NOW,
    messages: [
      { showcase_id: 's1', buyer_email: 'A@x.com', sender_role: 'buyer', read_by_realtor: false, created_date: '2026-12-05T06:00:00Z' },
      { showcase_id: 's1', buyer_email: 'a@x.com', sender_role: 'buyer', read_by_realtor: false, created_date: '2026-12-05T08:00:00Z' },
      { showcase_id: 's2', buyer_email: 'c@x.com', sender_role: 'realtor', created_date: '2026-12-04T00:00:00Z' },
    ],
    buyers: [
      { id: 'a', email: 'a@x.com', showcase_id: 's1', buyer_intent_score: 90, created_date: '2026-12-04T00:00:00Z' },
      { id: 'b', email: 'b@x.com', showcase_id: 's1', buyer_intent_score: 80, created_date: '2026-11-01T00:00:00Z' },
      { id: 'c', email: 'c@x.com', showcase_id: 's2', created_date: '2026-12-04T00:00:00Z' }, // realtor already wrote
      { id: 'd', email: 'd@x.com', showcase_id: 's2', created_date: '2026-12-03T00:00:00Z' },
      { id: 'e', email: 'e@x.com', showcase_id: 's2', created_date: '2026-11-01T00:00:00Z' }, // old, not hot
      { id: 'f', email: 'airdrop.z@share.pending', showcase_id: 's2', created_date: '2026-12-04T00:00:00Z' },
    ],
  });
  assert.deepEqual(queue.map((i) => [i.type, i.buyerEmail]), [
    ['unread_message', 'a@x.com'],
    ['hot_no_reply', 'b@x.com'],
    ['new_no_reply', 'd@x.com'],
  ]);
  assert.equal(queue[0].count, 2);
  assert.equal(queue[0].waitingHours, 6);
});
