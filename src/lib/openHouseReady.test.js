import { test } from 'node:test';
import assert from 'node:assert/strict';

/** Mirrors ListingCard / table badge: only status=active is live. */
function openHouseBadge(status) {
  if (status === 'active') return 'Open house live';
  if (status === 'ended') return 'Open house ended';
  return 'Start open house';
}

test('ready/draft open house is not shown as live', () => {
  assert.equal(openHouseBadge('ready'), 'Start open house');
  assert.equal(openHouseBadge('draft'), 'Start open house');
  assert.equal(openHouseBadge(undefined), 'Start open house');
  assert.equal(openHouseBadge('active'), 'Open house live');
  assert.equal(openHouseBadge('ended'), 'Open house ended');
});
