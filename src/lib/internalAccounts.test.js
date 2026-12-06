import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  matchesInternalRule,
  matchesSingleInternalRule,
  filterOutInternal,
  parseInternalRuleInput,
  getInternalMatcher,
  listInternalRules,
  builtInInternalEmails,
} from './internalAccounts.js';
import { buildAdminUserMetrics } from './adminUserMetrics.js';

test('built-in hapstrca email is internal', () => {
  assert.equal(matchesInternalRule({ email: 'hapstrca@gmail.com' }, []), true);
});

test('matcher is case-insensitive and trims whitespace', () => {
  const { matches } = getInternalMatcher([{ kind: 'email', value: 'qa@hapstr.com' }]);
  assert.equal(matches({ email: '  QA@Hapstr.COM  ', role: 'buyer' }), true);
  assert.equal(matches({ email: 'buyer@gmail.com', role: 'buyer' }), false);
});

test('domain rule excludes matching emails', () => {
  const rules = [{ kind: 'domain', value: '@hapstr.com' }];
  assert.equal(matchesInternalRule({ email: 'qa@hapstr.com' }, rules), true);
  assert.equal(matchesInternalRule({ email: 'buyer@gmail.com' }, rules), false);
  assert.equal(
    matchesSingleInternalRule({ email: 'QA@HapSTR.com' }, { kind: 'domain', value: 'hapstr.com' }),
    true,
  );
});

test('account_id rule excludes anonymous visitors', () => {
  const rules = [{ kind: 'account_id', value: 'USNANA614' }];
  assert.equal(matchesInternalRule({ accountId: 'USNANA614', email: '' }, rules), true);
  const { matches } = getInternalMatcher(rules);
  assert.equal(matches({ accountId: 'usnana614', email: '' }), true);
});

test('rule with no matching user is tagged unmatched', () => {
  const managed = [{ id: 'r1', kind: 'email', value: 'letmehelpyou@hapstr.xyz' }];
  const users = [
    { id: '1', role: 'buyer', email: 'hapstrca@gmail.com' },
    { id: '2', role: 'realtor', email: 'real@broker.com' },
  ];
  const summary = getInternalMatcher(managed).summarizeAgainstUsers(users);
  const orphan = summary.rules.find((r) => r.value === 'letmehelpyou@hapstr.xyz');
  assert.ok(orphan);
  assert.equal(orphan.hasMatch, false);
  assert.equal(orphan.matchedCount, 0);
  assert.ok(summary.ruleCount >= builtInInternalEmails().length);
  assert.equal(summary.matchedAccountCount, 1);
});

test('filterOutInternal removes matching rows', () => {
  const rules = [{ kind: 'email', value: 'qa@test.com' }];
  const rows = [
    { id: '1', email: 'qa@test.com' },
    { id: '2', email: 'real@buyer.com' },
  ];
  const kept = filterOutInternal(rows, rules);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].email, 'real@buyer.com');
});

test('parseInternalRuleInput detects email domain and account id', () => {
  assert.deepEqual(parseInternalRuleInput('a@b.com'), { kind: 'email', value: 'a@b.com' });
  assert.equal(parseInternalRuleInput('@hapstr.com').kind, 'domain');
  assert.equal(parseInternalRuleInput('USNANA614').kind, 'account_id');
});

test('Settings and KPI counts come from the same helper', () => {
  const managed = [
    { id: 'm1', kind: 'email', value: 'extra@hapstr.com' },
    { id: 'm2', kind: 'email', value: 'nobody@hapstr.xyz' },
  ];
  const users = [
    { id: '1', role: 'buyer', email: 'hapstrca@gmail.com' },
    { id: '2', role: 'buyer', email: 'EXTRA@hapstr.com' },
    { id: '3', role: 'realtor', email: 'real@broker.com' },
    { id: '4', role: 'visitor', email: 'ghost@hapstr.com' },
  ];
  const matcher = getInternalMatcher(managed);
  const summary = matcher.summarizeAgainstUsers(users);
  const kpis = buildAdminUserMetrics({
    visitors: 100,
    users,
    internalRules: managed,
  });

  assert.equal(summary.ruleCount, listInternalRules(managed).length);
  assert.equal(summary.matchedAccountCount, kpis.internalExcluded);
  assert.equal(kpis.internalExcluded, 2);
  assert.equal(
    summary.rules.find((r) => r.value === 'nobody@hapstr.xyz')?.hasMatch,
    false,
  );
  assert.match(
    `${summary.ruleCount} rules · ${summary.matchedAccountCount} matched accounts`,
    /\d+ rules · 2 matched accounts/,
  );
  assert.equal(kpis.internalExcludedLabel, '2 internal accounts excluded');
});
