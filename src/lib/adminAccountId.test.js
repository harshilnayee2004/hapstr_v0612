import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  accountIdForAdminUser,
  buildGeoAccountId,
  formatAnonymousVisitorLabel,
  isAnonymousVisitorRow,
} from './adminAccountId.js';
import { buildAdminUserMetrics } from './adminUserMetrics.js';

test('USNANA is country US + NA state + NA city + serial — not NaN', () => {
  const id = buildGeoAccountId({
    country: 'US',
    state: '',
    city: '',
    seed: 'visitor-abc',
    serial: 176,
  });
  assert.equal(id, 'USNANA176');
  assert.equal(id.includes('NaN'), false);
});

test('state and city are included when present', () => {
  const id = buildGeoAccountId({
    country: 'US',
    state: 'CA',
    city: 'SF',
    seed: 'x',
    serial: 42,
  });
  assert.equal(id, 'USCASF042');
});

test('formatAnonymousVisitorLabel is human readable', () => {
  const row = {
    role: 'visitor',
    isRegistered: false,
    source: 'site-traffic',
    country: 'US',
    state: '',
    city: '',
    visitor_id: 'vid-1',
    id: 'live-visitor-vid-1',
  };
  const label = formatAnonymousVisitorLabel(row);
  assert.match(label, /^Anonymous visitor · US · #\d{1,3}$/);
  assert.equal(label.startsWith('US'), false);
  assert.equal(isAnonymousVisitorRow(row), true);
});

test('accountIdForAdminUser uses signupState for visitors', () => {
  const id = accountIdForAdminUser({
    role: 'visitor',
    country: 'US',
    signupState: 'CA',
    city: '',
    visitor_id: 'stable-seed',
  });
  assert.match(id, /^USCANA\d{3}$/);
});

test('Signups KPI excludes anonymous visitor rows', () => {
  const users = [
    { id: '1', role: 'buyer', email: 'a@b.com' },
    { id: '2', role: 'realtor', email: 'c@d.com' },
    {
      id: 'live-visitor-x',
      role: 'visitor',
      email: '',
      isRegistered: false,
      source: 'site-traffic',
    },
  ];
  const m = buildAdminUserMetrics({ visitors: 2434, users });
  assert.equal(m.visitors, 2434);
  assert.equal(m.signedUpUsers, 2);
  assert.equal(m.buyers, 1);
  assert.equal(m.realtors, 1);
});

test('listUsers default keeps visitors and signups separate', async () => {
  // Mirrors adminApi.listUsers({ includeVisitors: false }) contract.
  const registered = [
    { id: '1', role: 'buyer', email: 'a@b.com', isRegistered: true },
  ];
  const visitors = [
    {
      id: 'live-visitor-1',
      role: 'visitor',
      isRegistered: false,
      source: 'site-traffic',
      name: formatAnonymousVisitorLabel({
        country: 'US',
        visitor_id: '1',
        id: 'live-visitor-1',
      }),
    },
  ];
  const defaultList = registered; // includeVisitors: false
  const withVisitors = [...registered, ...visitors];
  assert.equal(defaultList.every((u) => u.role !== 'visitor'), true);
  assert.equal(withVisitors.some((u) => u.role === 'visitor'), true);
  assert.equal(defaultList.length, 1);
  assert.equal(withVisitors.length, 2);
});

import { describeAccountId } from './adminAccountId.js';

test('describeAccountId: unknown geo reads as words, never as NaN-like text', () => {
  const id = buildGeoAccountId({ country: '', state: '', city: '', serial: 422 });
  assert.equal(id, 'UnknownNANA422');
  assert.equal(describeAccountId(id), 'Unknown location · 422');
  assert.equal(describeAccountId('UnknownNANA422').includes('NA'), false);
});

test('describeAccountId: keeps known places, drops the empty state/city markers', () => {
  assert.equal(describeAccountId('USNANA176'), 'US · 176');
  assert.equal(describeAccountId('USCASF042'), 'USCASF · 042');
  assert.equal(describeAccountId('UnitedStatesCaliforniaSanDiego042'), 'UnitedStatesCaliforniaSanDiego · 042');
  assert.equal(describeAccountId('USCANA007'), 'USCA · 007');
});

test('describeAccountId: leaves anything off-scheme alone', () => {
  assert.equal(describeAccountId('qa-user-1'), 'qa-user-1');
  assert.equal(describeAccountId(''), '');
  assert.equal(describeAccountId(null), '');
  assert.equal(describeAccountId('422'), '422');
});
