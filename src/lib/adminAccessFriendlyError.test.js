import { test } from 'node:test';
import assert from 'node:assert/strict';

/** Mirrors AdminAccessControl: never show raw backend messages in the banner. */
function teamLoadBanner({ isError, status }) {
  if (!isError) return null;
  void status;
  return "Couldn't load team. Retry.";
}

test('admin team 403 shows friendly retry copy', () => {
  assert.equal(teamLoadBanner({ isError: true, status: 403 }), "Couldn't load team. Retry.");
});

test('admin team success shows no banner', () => {
  assert.equal(teamLoadBanner({ isError: false, status: 200 }), null);
});
