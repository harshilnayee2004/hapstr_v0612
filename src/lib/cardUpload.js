/**
 * Business-card upload states for Add a home, step 1.
 *  idle -> uploading -> ready            (card saved, details read)
 *                    -> read_failed      (card saved, details could not be read: carry on by hand)
 *                    -> upload_failed    (card NOT saved: retry or choose another)
 */

export function describeCardUploadError(err) {
  const status = err?.status ?? err?.response?.status;
  const msg = String(err?.message || '');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You appear to be offline. Reconnect and try again.';
  if (status === 413 || /too large|payload|size/i.test(msg)) return 'That image is too large. Choose a smaller photo and try again.';
  if (status === 401 || status === 403) return 'Your session has expired. Sign in again, then retry.';
  if (/network|failed to fetch|timeout|timed out/i.test(msg)) return 'The upload did not finish. Check your connection and try again.';
  return 'We could not upload your card. Please try again.';
}

/** Continue stays locked until a card is present and is not mid-upload or failed. */
export function cardStepBlocked({ preview, state }) {
  return !preview || state === 'uploading' || state === 'upload_failed';
}
