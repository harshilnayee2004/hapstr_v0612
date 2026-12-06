import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAdminUserMetrics } from './adminUserMetrics.js';

test('buildAdminUserMetrics uses visitors for totalUsers and counts roles from signups', () => {
  const users = [
    { id: '1', role: 'buyer', email: 'a@b.com' },
    { id: '2', role: 'realtor', email: 'c@d.com' },
    { id: '3', role: 'visitor', email: '' },
    { id: '4', role: 'buyer', email: 'qa@hapstr.com' },
  ];
  const matchesInternal = (u) => String(u.email || '').endsWith('@hapstr.com');
  const m = buildAdminUserMetrics({
    visitors: 2432,
    users,
    matchesInternal,
  });
  assert.equal(m.visitors, 2432);
  assert.equal(m.totalUsers, 2432);
  assert.equal(m.signedUpUsers, 2);
  assert.equal(m.buyers, 1);
  assert.equal(m.realtors, 1);
  assert.equal(m.internalExcluded, 1);
  assert.equal(m.internalExcludedLabel, '1 internal accounts excluded');
});

test('includeInternal restores excluded signups', () => {
  const users = [
    { id: '1', role: 'buyer', email: 'qa@hapstr.com' },
    { id: '2', role: 'realtor', email: 'real@broker.com' },
  ];
  const matchesInternal = (u) => String(u.email || '').endsWith('@hapstr.com');
  const hidden = buildAdminUserMetrics({ visitors: 10, users, matchesInternal });
  const shown = buildAdminUserMetrics({
    visitors: 10,
    users,
    matchesInternal,
    includeInternal: true,
  });
  assert.equal(hidden.signedUpUsers, 1);
  assert.equal(shown.signedUpUsers, 2);
});
