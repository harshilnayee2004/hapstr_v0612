import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatUpdatedAt } from './adminUpdatedAt.js';

const NOW = Date.UTC(2026, 11, 8, 10, 0, 0);

test('formatUpdatedAt: relative wording for the first hour', () => {
  assert.equal(formatUpdatedAt(NOW - 10_000, NOW), 'Updated just now');
  assert.equal(formatUpdatedAt(NOW - 60_000, NOW), 'Updated 1 min ago');
  assert.equal(formatUpdatedAt(NOW - 5 * 60_000, NOW), 'Updated 5 min ago');
});

test('formatUpdatedAt: clock time later the same day, date and time on other days', () => {
  assert.equal(formatUpdatedAt(NOW - 2 * 3600_000, NOW, { timeZone: 'UTC' }), 'Updated 8:00 AM');
  assert.equal(formatUpdatedAt(NOW - 26 * 3600_000, NOW, { timeZone: 'UTC' }), 'Updated Dec 7, 8:00 AM');
});

test('formatUpdatedAt: no timestamp means no text; future timestamps do not go negative', () => {
  assert.equal(formatUpdatedAt(0, NOW), '');
  assert.equal(formatUpdatedAt(undefined, NOW), '');
  assert.equal(formatUpdatedAt(NOW + 5000, NOW), 'Updated just now');
});

import { formatShortDate } from './adminUpdatedAt.js';

test('formatShortDate: valid, missing and invalid values', () => {
  assert.equal(formatShortDate('2026-12-08T10:00:00Z', { timeZone: 'UTC' }), 'Dec 8, 2026');
  assert.equal(formatShortDate(null), '—');
  assert.equal(formatShortDate(''), '—');
  assert.equal(formatShortDate('not a date'), '—');
  assert.equal(formatShortDate(new Date('x')), '—');
});
