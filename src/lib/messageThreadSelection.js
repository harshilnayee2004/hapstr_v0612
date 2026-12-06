/**
 * Which conversation should the Messages screen open?
 *
 * Rule: when a specific conversation is requested (a listing's Message button
 * deep-links with ?showcase=<id>, or the user clicked a thread), open THAT
 * conversation or nothing. Never fall back to another listing's thread — that
 * made '99 QA Test Lane' open the Leawood (Dan O'Dell) thread, so reads were
 * marked and replies sent on the wrong listing.
 */

/**
 * @param {object} p
 * @param {Array<object>} p.threads
 * @param {string|null} [p.requestedKey]  explicit selection or deep link
 * @param {(thread: object) => string} [p.keyOf]
 * @param {boolean} [p.allowDefault]       pick the newest thread when nothing was requested (desktop list view)
 */
export function selectActiveThread({ threads = [], requestedKey = null, keyOf = (t) => t?.showcaseId, allowDefault = true } = {}) {
  const list = Array.isArray(threads) ? threads : [];
  if (requestedKey) {
    return list.find((t) => keyOf(t) === requestedKey) || null;
  }
  return allowDefault ? list[0] || null : null;
}

/** A deep link is "pending" while its thread is absent but data is still loading. */
export function isRequestedThreadPending({ requestedKey = null, activeThread = null, isFetching = false } = {}) {
  return Boolean(requestedKey && !activeThread && isFetching);
}

/**
 * Scope threads to one listing. With a ?showcase= param only that listing's threads are
 * visible (possibly none) — never another listing's. Without a param all threads stay.
 */
export function scopeThreadsToShowcase(threads = [], showcaseId = null, showcaseOf = (t) => t?.lead?.showcase_id) {
  const list = Array.isArray(threads) ? threads : [];
  if (!showcaseId) return list;
  return list.filter((t) => String(showcaseOf(t) ?? '') === String(showcaseId));
}
