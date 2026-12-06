const PREFIX = 'hapstr_buyer_consent';
const PENDING_KEY = `${PREFIX}_pending`;

export function getConsentUserKey(user) {
  return user?.id || user?.email || null;
}

export function hasBuyerConsent(userKey) {
  if (!userKey) return false;
  try {
    return localStorage.getItem(`${PREFIX}_${userKey}`) === '1';
  } catch {
    return false;
  }
}

export function setBuyerConsent(userKey) {
  if (!userKey) return;
  try {
    localStorage.setItem(`${PREFIX}_${userKey}`, '1');
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore storage errors (private browsing, quota, etc.)
  }
}

/** Set before OAuth redirect when consent was given but user id is not yet known. */
export function setBuyerConsentPending() {
  try {
    localStorage.setItem(PENDING_KEY, '1');
  } catch {
    // ignore
  }
}

/** Promote a pre-login consent flag to a user-specific key after auth. */
export function consumePendingBuyerConsent(userKey) {
  if (!userKey) return false;
  try {
    if (localStorage.getItem(PENDING_KEY) === '1') {
      setBuyerConsent(userKey);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function isBuyerConsentCached(user) {
  const userKey = getConsentUserKey(user);
  return userKey && (hasBuyerConsent(userKey) || consumePendingBuyerConsent(userKey));
}
