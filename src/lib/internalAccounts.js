import { DEV_ACCOUNT_EMAILS, isDevAccountEmail } from '../features/admin/data/devAccounts.js';
import { accountIdForAdminUser } from './adminAccountId.js';

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizeAccountId(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizeDomain(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return '';
  return raw.startsWith('@') ? raw.slice(1) : raw;
}

/**
 * Does one rule match this row? (case-insensitive, trimmed emails / domains / account IDs)
 */
export function matchesSingleInternalRule(row, rule) {
  if (!row || !rule) return false;
  const kind = String(rule.kind || 'email').toLowerCase();
  const value = String(rule.value || '').trim().toLowerCase();
  if (!value) return false;

  const email = normalizeEmail(row.email);
  const accountId = normalizeAccountId(row.accountId || accountIdForAdminUser(row) || row.id);

  if (kind === 'email') return Boolean(email) && email === value;
  if (kind === 'domain') {
    const domain = normalizeDomain(value);
    return Boolean(domain && email && email.endsWith(`@${domain}`));
  }
  if (kind === 'account_id') return Boolean(accountId) && accountId === value;
  return false;
}

/**
 * Match a user/visitor row against hardcoded + managed internal account rules.
 * @param {object} row
 * @param {Array<{ kind: string, value: string }>} rules
 */
export function matchesInternalRule(row, rules = []) {
  if (!row) return false;
  const email = normalizeEmail(row.email);
  if (email && isDevAccountEmail(email)) return true;

  const list = Array.isArray(rules) ? rules : [];
  for (const rule of list) {
    if (matchesSingleInternalRule(row, rule)) return true;
  }
  return false;
}

export function filterOutInternal(rows = [], rules = []) {
  return (Array.isArray(rows) ? rows : []).filter((row) => !matchesInternalRule(row, rules));
}

export function countInternal(rows = [], rules = []) {
  return (Array.isArray(rows) ? rows : []).filter((row) => matchesInternalRule(row, rules)).length;
}

export function builtInInternalEmails() {
  return [...DEV_ACCOUNT_EMAILS];
}

/** Built-in + managed rules as a single normalized list for Settings UI. */
export function listInternalRules(managedRules = []) {
  const builtIn = builtInInternalEmails().map((email) => ({
    id: `built-in:${email}`,
    kind: 'email',
    value: email,
    source: 'built-in',
    locked: true,
  }));
  const managed = (Array.isArray(managedRules) ? managedRules : [])
    .map((row) => ({
      id: row.id || `managed:${row.kind}:${row.value}`,
      kind: String(row.kind || 'email').toLowerCase(),
      value: String(row.value || '').trim().toLowerCase(),
      source: 'managed',
      locked: false,
      note: row.note || '',
      added_by_email: row.added_by_email || '',
      created_date: row.created_date || null,
      raw: row,
    }))
    .filter((row) => row.value);
  return [...builtIn, ...managed];
}

/**
 * One shared matcher for Settings, dashboard KPIs, Users, and Analytics.
 * Built-in emails + managed InternalAccount rules; case-insensitive / trimmed.
 */
export function getInternalMatcher(managedRules = []) {
  const rules = listInternalRules(managedRules);
  const managedOnly = rules.filter((r) => r.source === 'managed');

  const matches = (row) => matchesInternalRule(row, managedOnly);

  const signedUp = (users = []) =>
    (Array.isArray(users) ? users : []).filter((u) => u && u.role !== 'visitor');

  const summarizeAgainstUsers = (users = []) => {
    const pool = signedUp(users);
    const matchedAccounts = pool.filter(matches);
    const ruleRows = rules.map((rule) => {
      const matchedCount = pool.filter((u) => matchesSingleInternalRule(u, rule)).length;
      return {
        ...rule,
        matchedCount,
        hasMatch: matchedCount > 0,
      };
    });
    return {
      ruleCount: rules.length,
      matchedAccountCount: matchedAccounts.length,
      matchedAccounts,
      rules: ruleRows,
    };
  };

  return {
    matches,
    rules,
    filterOut: (rows = []) => (Array.isArray(rows) ? rows : []).filter((row) => !matches(row)),
    countMatched: (rows = []) =>
      (Array.isArray(rows) ? rows : []).filter((row) => matches(row)).length,
    summarizeAgainstUsers,
  };
}

/** Normalize user input into a rule. */
export function parseInternalRuleInput(raw) {
  const value = String(raw || '').trim();
  if (!value) return null;
  if (value.includes('@') && !value.startsWith('@') && value.includes('.')) {
    return { kind: 'email', value: value.toLowerCase() };
  }
  if (value.startsWith('@') || (!value.includes('@') && value.includes('.') && !/\d{3}$/.test(value))) {
    const domain = value.startsWith('@') ? value : `@${value}`;
    return { kind: 'domain', value: domain.toLowerCase() };
  }
  return { kind: 'account_id', value };
}
