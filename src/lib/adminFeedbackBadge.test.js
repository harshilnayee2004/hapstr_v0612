import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countUnreadFeedback, feedbackBadgeLabel, hasUnreadNotifications } from './adminFeedbackBadge.js';

test('unknown feedback data yields null, not 0 (no 0 → 99+ flash)', () => {
  assert.equal(countUnreadFeedback(undefined), null);
  assert.equal(countUnreadFeedback({}), null);
  assert.equal(feedbackBadgeLabel(null), null);
});

test('counts from unread_count or open tickets', () => {
  assert.equal(countUnreadFeedback({ unread_count: 4 }), 4);
  assert.equal(countUnreadFeedback({ feedback: [{ status: 'open' }, { status: 'closed' }] }), 1);
  assert.equal(countUnreadFeedback({ feedback: [] }), 0);
});

test('badge label caps at 99+', () => {
  assert.equal(feedbackBadgeLabel(0), '0');
  assert.equal(feedbackBadgeLabel(99), '99');
  assert.equal(feedbackBadgeLabel(150), '99+');
});

test('bell dot only when something is unread', () => {
  assert.equal(hasUnreadNotifications(null), false);
  assert.equal(hasUnreadNotifications(0), false);
  assert.equal(hasUnreadNotifications(2), true);
});
