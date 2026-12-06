const KEY = 'hapstr_login_handoff';

// A one-use, tab-local handoff keeps the login result authoritative across
// the hard navigation, even when another tab changes shared token storage.
export function saveLoginHandoff(token) {
  sessionStorage.setItem(KEY, JSON.stringify({ token, savedAt: Date.now() }));
}

export function consumeLoginHandoff() {
  const raw = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return typeof value.token === 'string' && Date.now() - value.savedAt < 60000
      ? value.token : null;
  } catch {
    return null;
  }
}