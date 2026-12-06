import { getInternalMatcher } from './internalAccounts.js';

/**
 * Single source of truth for admin people metrics.
 *
 * Visitors  — unique site visitors (analytics/visitorCount, same as landing)
 * Signups   — registered / lead accounts from listPlatformUsers
 * Buyers / Realtors — role slices of Signups
 */

export function buildAdminUserMetrics({
  visitors = 0,
  users = [],
  internalRules = [],
  includeInternal = false,
  matchesInternal,
} = {}) {
  const matcher = getInternalMatcher(internalRules);
  const matches = typeof matchesInternal === 'function'
    ? (u) => matchesInternal(u, internalRules)
    : matcher.matches;

  const all = Array.isArray(users) ? users : [];
  const signedUp = all.filter((u) => u && u.role !== 'visitor');
  const visible = includeInternal
    ? signedUp
    : signedUp.filter((u) => !matches(u));
  const buyers = visible.filter((u) => u.role === 'buyer').length;
  const realtors = visible.filter((u) => u.role === 'realtor').length;
  const internalExcluded = includeInternal
    ? 0
    : signedUp.filter((u) => matches(u)).length;

  const visitorCount = Number(visitors) || 0;
  const internalExcludedLabel = internalExcluded
    ? `${internalExcluded} internal accounts excluded`
    : '';

  return {
    visitors: visitorCount,
    signedUpUsers: visible.length,
    buyers,
    realtors,
    internalExcluded,
    internalExcludedLabel,
    /** Sidebar / legacy "Users" badge — unique visitors (landing parity). */
    totalUsers: visitorCount,
  };
}
