/**
 * Sticky sign-out lock.
 *
 * Base44's /api/apps/auth/logout redirect often returns with a fresh
 * `access_token` (and may drop `clear_access_token` from from_url). A
 * localStorage flag survives that round-trip and blocks token re-ingest
 * until the user intentionally signs in again.
 */

export const EXPLICIT_LOGOUT_KEY = 'hapstr_explicit_logout';

function storage() {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function hasExplicitLogout() {
  const s = storage();
  return s?.getItem(EXPLICIT_LOGOUT_KEY) === '1';
}

export function markExplicitLogout() {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(EXPLICIT_LOGOUT_KEY, '1');
  } catch {
    // ignore private mode / quota errors
  }
}

export function clearExplicitLogout() {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(EXPLICIT_LOGOUT_KEY);
  } catch {
    // ignore
  }
}

/** Wipe JWTs from localStorage (both Base44 key variants). */
export function clearStoredAccessTokens() {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem('base44_access_token');
    s.removeItem('token');
  } catch {
    // ignore
  }
}

export function hasStoredAccessToken() {
  const s = storage();
  if (!s) return false;
  try {
    return Boolean(s.getItem('base44_access_token') || s.getItem('token'));
  } catch {
    return false;
  }
}

/** Public landing after Sign out — never send users to /login. */
export const SIGNED_OUT_HOME_PATH = '/buyer-open-house';

/**
 * Paths that require auth. Returning here after Sign out would bounce the
 * user to /login via ProtectedRoute — which feels like "forced Log In".
 */
export function isAuthGatedPath(pathname = '') {
  const path = pathname.split('?')[0] || '';
  return (
    path === '/login' ||
    path === '/register' ||
    path === '/forgot-password' ||
    path === '/reset-password' ||
    path === '/choose-portal' ||
    path.startsWith('/app') ||
    path.startsWith('/my-properties') ||
    path.startsWith('/seller') ||
    path.startsWith('/admin') ||
    path.startsWith('/messages')
  );
}

/**
 * Where to land after Sign out: stay on the current public page, otherwise
 * go to the buyer landing as a signed-out visitor.
 */
export function resolveSignedOutReturnHref(href = typeof window !== 'undefined' ? window.location.href : '/') {
  try {
    const url = new URL(href, typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
    if (isAuthGatedPath(url.pathname)) {
      url.pathname = SIGNED_OUT_HOME_PATH;
      url.search = '';
      url.hash = '';
    }
    url.searchParams.set('clear_access_token', 'true');
    url.searchParams.delete('access_token');
    return url.toString();
  } catch {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}${SIGNED_OUT_HOME_PATH}?clear_access_token=true`;
  }
}

