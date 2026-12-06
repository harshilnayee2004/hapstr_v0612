/**
 * Admin Feedback badge + bell logic (pure, node-testable).
 * `null` means "not known yet" (loading or failed) — render nothing rather than a misleading 0.
 */

export function countUnreadFeedback(data) {
  if (!data || typeof data !== 'object') return null;
  if (Number.isFinite(data.unread_count) && data.unread_count >= 0) return data.unread_count;
  if (!Array.isArray(data.feedback)) return null;
  return data.feedback.filter((ticket) => ticket?.status === 'open').length;
}

/** Badge text, or null when nothing should render. */
export function feedbackBadgeLabel(count) {
  if (!Number.isFinite(count) || count < 0) return null;
  return count > 99 ? '99+' : String(count);
}

/** Bell dot only when there is something unread. */
export function hasUnreadNotifications(count) {
  return Number.isFinite(count) && count > 0;
}
