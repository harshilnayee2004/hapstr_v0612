/**
 * Buyer-lead lifecycle rules (pure, node-testable).
 *
 * Engagement only ever moves a lead forward. It never re-opens a Converted
 * buyer, and it never lowers a status or readiness a realtor (or an earlier
 * signal) already set. Mirrors how CRMs such as Follow Up Boss keep stage
 * changes separate from activity.
 */

export const HOT_SCORE = 70;
export const ENGAGED_SCORE = 50;

const STATUS_RANK = { New: 0, Lost: 0, Engaged: 1, Hot: 2, Converted: 3 };
const READINESS_ORDER = ['Browsing', 'Evaluating', 'Serious', 'Ready to Buy'];

export function statusForScore(score) {
  const n = Number(score) || 0;
  if (n >= HOT_SCORE) return 'Hot';
  if (n >= ENGAGED_SCORE) return 'Engaged';
  return null;
}

/** Status after new engagement at `score`. Converted is terminal; Lost re-opens only when the score earns it. */
export function nextLeadStatus(current, score) {
  if (current === 'Converted') return 'Converted';
  const earned = statusForScore(score);
  if (!earned) return current || 'New';
  const currentRank = STATUS_RANK[current] ?? 0;
  return STATUS_RANK[earned] > currentRank ? earned : current;
}

/** Readiness never goes backwards because of an automatic signal. */
export function nextPurchaseReadiness(current, proposed) {
  if (!proposed) return current || undefined;
  const a = READINESS_ORDER.indexOf(current);
  const b = READINESS_ORDER.indexOf(proposed);
  if (b === -1) return current || undefined;
  return a > b ? current : proposed;
}

/** Score bump, capped at 100; a missing score starts from `base`. */
export function bumpIntentScore(current, delta, base = 50) {
  const start = Number.isFinite(Number(current)) && current !== null && current !== undefined ? Number(current) : base;
  return Math.max(0, Math.min(100, start + (Number(delta) || 0)));
}
