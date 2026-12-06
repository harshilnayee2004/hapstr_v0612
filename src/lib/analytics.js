import {
  trackAmplitude,
  identifyAmplitudeUser,
  resetAmplitudeUser,
} from '@/lib/amplitude';
import { isTelemetryAllowed } from '@/lib/localRuntime';

/** PostHog is loaded via the CDN snippet in index.html; only initialized in production. */
function getPosthog() {
  return typeof window !== 'undefined' ? window.posthog : undefined;
}

function isEnabled() {
  return import.meta.env.PROD && isTelemetryAllowed() && Boolean(getPosthog());
}

/** Mirrors Base44 analyticsTracker page naming. */
export function getPageNameFromPath(path) {
  const segments = path.split('/').filter(Boolean);
  return segments[0] || 'home';
}

/** Mirrors Base44 `log-user-in-app/{pageName}`. */
export function trackUserInApp(pathname = window.location.pathname) {
  if (isEnabled()) {
    getPosthog().capture('user_in_app', { page: getPageNameFromPath(pathname) });
  }
  trackAmplitude('user_in_app', { page: getPageNameFromPath(pathname) });
}

export function track(event, properties = {}) {
  if (isEnabled()) {
    getPosthog().capture(event, properties);
  }
  trackAmplitude(event, properties);
}

export function identifyUser(user) {
  if (isEnabled() && user) {
    const id = user.id || user.email;
    if (id) {
      getPosthog().identify(id, {
        email: user.email,
        name: user.full_name,
        role: user.role,
      });
    }
  }
  identifyAmplitudeUser(user);
}

export function resetUser() {
  if (isEnabled()) {
    getPosthog().reset();
  }
  resetAmplitudeUser();
}