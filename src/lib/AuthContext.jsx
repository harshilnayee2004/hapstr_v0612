import React, { createContext, useState, useContext, useEffect, useCallback, useRef } from 'react';
import { removeAccessToken } from '@base44/sdk';
import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';
import { createAxiosClient } from '@base44/sdk/dist/utils/axios-client';
import { identifyUser, resetUser } from '@/lib/analytics';
import { recordLoginTraffic, recordRegistrationComplete } from '@/lib/trafficTracking';
import {
  claimGuestAssets,
  finalizeGuestClaimIfDone,
  hasGuestClaimToken,
} from '@/lib/guestClaim';
import { clearClaimStatus, getClaimStatus } from '@/lib/guestClaimStatus';
import { mergeGuestOpenHouseToursIntoUser } from '@/lib/openHouseBuyer';
import {
  clearStoredAccessTokens,
  hasExplicitLogout,
  hasStoredAccessToken,
  markExplicitLogout,
  clearExplicitLogout,
  resolveSignedOutReturnHref,
} from '@/lib/authSession';

const AuthContext = createContext();

function safeLocalStorage() {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Cap bootstrap network waits so a hung API never leaves users on an infinite spinner. */
const BOOTSTRAP_TIMEOUT_MS = 12_000;

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error(`${label} timed out after ${ms}ms`);
        err.code = 'TIMEOUT';
        reject(err);
      }, ms);
    }),
  ]);
}

/** Drop expired/invalid JWTs so reloads don't keep sending a dead Authorization header. */
function clearStoredAuthToken() {
  try {
    removeAccessToken({});
    removeAccessToken({ storageKey: 'token' });
    clearStoredAccessTokens();
  } catch {
    // ignore private mode / storage errors
  }
}

function isUnauthorizedAuthError(error) {
  const status = error?.status ?? error?.originalError?.response?.status;
  return status === 401 || status === 403;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState(null);
  const [guestClaimPresent, setGuestClaimPresent] = useState(() => hasGuestClaimToken());

  const refreshGuestClaim = useCallback(() => {
    setGuestClaimPresent(hasGuestClaimToken());
  }, []);

  const [guestClaimPending, setGuestClaimPending] = useState(() => hasGuestClaimToken() && getClaimStatus(safeLocalStorage()).pending);
  const claimRetryTimer = useRef(null);
  // Session read started alongside the public-settings read (see checkAppState).
  const earlyMeRef = useRef(null);
  const runClaimRef = useRef(null);

  const syncClaimStatus = useCallback(() => {
    if (!hasGuestClaimToken()) clearClaimStatus(safeLocalStorage());
    const status = getClaimStatus(safeLocalStorage());
    setGuestClaimPending(status.pending);
    // Try again on our own while the tab stays open; the delay grows after each failure.
    if (claimRetryTimer.current) clearTimeout(claimRetryTimer.current);
    claimRetryTimer.current = null;
    if (status.pending && hasGuestClaimToken()) {
      claimRetryTimer.current = setTimeout(() => runClaimRef.current?.(), Math.max(status.retryInMs ?? 0, 30_000) + 500);
    }
    return status;
  }, []);

  const runClaimIfNeeded = useCallback(async ({ force = false } = {}) => {
    if (!hasGuestClaimToken()) {
      syncClaimStatus();
      return;
    }
    try {
      // Open-house tours live in localStorage; merge before claim clears the guest token.
      // A failure here only means "try again later": the folders stay on this device.
      try {
        const me = await base44.auth.me();
        if (me) await mergeGuestOpenHouseToursIntoUser(me, { force });
      } catch {
        // ignore; tours remain under guest key until next list/record
      }
      const result = await claimGuestAssets({ force });
      finalizeGuestClaimIfDone();
      refreshGuestClaim();
      syncClaimStatus();
      return result;
    } catch (err) {
      // Never lose the guest folders or break the page over a failed transfer.
      console.warn('Guest claim transfer will be retried later:', err?.message || err);
      syncClaimStatus();
      return null;
    }
  }, [refreshGuestClaim, syncClaimStatus]);
  runClaimRef.current = runClaimIfNeeded;

  useEffect(() => () => {
    if (claimRetryTimer.current) clearTimeout(claimRetryTimer.current);
  }, []);

  useEffect(() => {
    checkAppState();
  }, []);

  const checkAppState = async () => {
    try {
      setIsLoadingPublicSettings(true);
      setAuthError(null);

      // Public settings and the session read do not depend on each other, so start the
      // session read now instead of after the settings answer: one round trip fewer
      // before any signed-in page can load its data. The result is consumed once by
      // checkUserAuth; a failure is handled there exactly as before.
      if (!hasExplicitLogout() && hasStoredAccessToken()) {
        const early = withTimeout(base44.auth.me(), BOOTSTRAP_TIMEOUT_MS, 'auth.me');
        early.catch(() => {});
        earlyMeRef.current = early;
      }

      // Do not attach the user JWT here. A stale token was causing 403 auth_required
      // on this public endpoint and locking the whole app (including `/`).
      const appClient = createAxiosClient({
        baseURL: `/api/apps/public`,
        headers: {
          'X-App-Id': appParams.appId
        },
        interceptResponses: true
      });

      try {
        const publicSettings = await appClient.get(
          `/prod/public-settings/by-id/${appParams.appId}`,
          { timeout: BOOTSTRAP_TIMEOUT_MS }
        );
        setAppPublicSettings(publicSettings);
        setIsLoadingPublicSettings(false);
        await checkUserAuth();
      } catch (appError) {
        console.error('App state check failed:', appError);

        if (appError.status === 403 && appError.data?.extra_data?.reason) {
          const reason = appError.data.extra_data.reason;
          if (reason === 'auth_required') {
            setAuthError({
              type: 'auth_required',
              message: 'Authentication required'
            });
          } else if (reason === 'user_not_registered') {
            setAuthError({
              type: 'user_not_registered',
              message: 'User not registered for this app'
            });
          } else {
            setAuthError({
              type: reason,
              message: appError.message
            });
          }
        } else {
          // Timeout / network / unknown — fail open so public routes still render.
          setAuthError({
            type: 'unknown',
            message: appError.message || 'Failed to load app'
          });
        }
        setIsLoadingPublicSettings(false);

        if (appError.data?.extra_data?.reason === 'user_not_registered') {
          setIsLoadingAuth(false);
          setAuthChecked(true);
          setIsAuthenticated(false);
          return;
        }

        // Still resolve session so landing / demo / workspace are not stuck.
        await checkUserAuth();
      }
    } catch (error) {
      console.error('Unexpected error:', error);
      setAuthError({
        type: 'unknown',
        message: error.message || 'An unexpected error occurred'
      });
      setIsLoadingPublicSettings(false);
      await checkUserAuth();
    }
  };

  const checkUserAuth = async () => {
    try {
      setIsLoadingAuth(true);
      // After Sign out, refuse session restore until the user signs in again.
      // Without a JWT in storage, stay logged out — auth.me() can otherwise
      // re-attach a cookie/proxy session.
      if (hasExplicitLogout() || !hasStoredAccessToken()) {
        if (hasExplicitLogout()) {
          clearStoredAuthToken();
        }
        setUser(null);
        setIsAuthenticated(false);
        setIsLoadingAuth(false);
        setAuthChecked(true);
        refreshGuestClaim();
        return;
      }
      const early = earlyMeRef.current;
      earlyMeRef.current = null;
      const currentUser = await (early || withTimeout(
        base44.auth.me(),
        BOOTSTRAP_TIMEOUT_MS,
        'auth.me'
      ));
      setUser(currentUser);
      identifyUser(currentUser);
      try {
        const linkedKey = 'hapstr-login-traffic-linked';
        if (!sessionStorage.getItem(linkedKey)) {
          sessionStorage.setItem(linkedKey, '1');
          // Google OAuth (and any provider login) never hits Register.jsx —
          // classify first-time accounts as registration_complete so the
          // landing funnel is not blind on conversions.
          const createdMs = Date.parse(
            currentUser?.created_date || currentUser?.created_at || ''
          );
          const isBrandNew =
            Number.isFinite(createdMs) && Date.now() - createdMs < 15 * 60 * 1000;
          const regKey = currentUser?.id
            ? `hapstr-registration-complete:${currentUser.id}`
            : null;
          let alreadyRecorded = false;
          try {
            alreadyRecorded = Boolean(regKey && localStorage.getItem(regKey));
          } catch {
            alreadyRecorded = false;
          }
          if (isBrandNew && !alreadyRecorded) {
            try {
              if (regKey) localStorage.setItem(regKey, '1');
            } catch {
              // ignore storage failures
            }
            recordRegistrationComplete({
              email: currentUser?.email,
              method: 'google',
            });
          } else {
            recordLoginTraffic({ method: 'session' });
          }
        }
      } catch {
        recordLoginTraffic({ method: 'session' });
      }
      setIsAuthenticated(true);
      setIsLoadingAuth(false);
      setAuthChecked(true);
      // Migrate any guest listings created before email/Google login.
      await runClaimIfNeeded();
    } catch (error) {
      console.error('User auth check failed:', error);
      // Only wipe storage on real auth rejection — timeouts may be transient.
      if (isUnauthorizedAuthError(error)) {
        clearStoredAuthToken();
      }
      setUser(null);
      setIsLoadingAuth(false);
      setIsAuthenticated(false);
      setAuthChecked(true);
      refreshGuestClaim();
    }
  };

  const logout = (shouldRedirect = true) => {
    resetUser();
    setUser(null);
    setIsAuthenticated(false);
    // Persist across the Base44 logout redirect (which may reattach access_token).
    markExplicitLogout();
    clearStoredAuthToken();
    try {
      sessionStorage.removeItem('hapstr-login-traffic-linked');
    } catch {
      // ignore
    }

    // Land on a public signed-out page — never /login (protected return URLs
    // would bounce there via ProtectedRoute and feel like forced login).
    const returnUrl = shouldRedirect
      ? resolveSignedOutReturnHref(window.location.href)
      : resolveSignedOutReturnHref(`${window.location.origin}/buyer-open-house`);

    try {
      base44.auth.logout(returnUrl);
    } catch (err) {
      console.error('Base44 logout redirect failed:', err);
      // Local fallback — flag + cleared tokens already keep the session out.
      window.location.replace(returnUrl);
    }
  };

  const navigateToLogin = () => {
    clearExplicitLogout();
    base44.auth.redirectToLogin(window.location.href);
  };

  const isGuest = !isAuthenticated && guestClaimPresent;

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isGuest,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState,
      refreshGuestClaim,
      claimGuestListings: runClaimIfNeeded,
      guestClaimPending,
      retryGuestClaim: () => runClaimIfNeeded({ force: true }),
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
