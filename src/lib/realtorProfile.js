/**
 * Realtor profile media — person photo, business card, company logo.
 * Production: User fields via base44.auth.updateMe
 * Demo: localStorage mirrors so Watch Demo can still preview the flow
 */

import {
  getDemoBusinessCardUrl,
  setDemoBusinessCardUrl,
} from '@/lib/realtorBusinessCard';

const DEMO_AVATAR_KEY = 'hapstr-realtor-avatar-v1';
const DEMO_LOGO_KEY = 'hapstr-realtor-company-logo-v1';
const ONBOARDING_DISMISSED_KEY = 'hapstr-realtor-profile-onboarding-dismissed-v1';
const ONBOARDING_PENDING_KEY = 'hapstr-realtor-profile-onboarding-pending-v1';

function storageGet(key) {
  try {
    return localStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // quota / private mode
  }
}

function sessionGet(key) {
  try {
    return sessionStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

function sessionSet(key, value) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getDemoAvatarUrl() {
  return storageGet(DEMO_AVATAR_KEY);
}

export function setDemoAvatarUrl(url) {
  storageSet(DEMO_AVATAR_KEY, url);
}

export function getDemoCompanyLogoUrl() {
  return storageGet(DEMO_LOGO_KEY);
}

export function setDemoCompanyLogoUrl(url) {
  storageSet(DEMO_LOGO_KEY, url);
}

export function getRealtorProfileMedia(user, { isDemo = false } = {}) {
  if (isDemo) {
    return {
      avatar_url: getDemoAvatarUrl() || user?.avatar_url || null,
      business_card_url: getDemoBusinessCardUrl() || user?.business_card_url || null,
      company_logo_url: getDemoCompanyLogoUrl() || user?.company_logo_url || null,
    };
  }
  return {
    avatar_url: user?.avatar_url || null,
    business_card_url: user?.business_card_url || null,
    company_logo_url: user?.company_logo_url || null,
  };
}

export function realtorProfileIncomplete(user, { isDemo = false } = {}) {
  const media = getRealtorProfileMedia(user, { isDemo });
  return !media.avatar_url || !media.business_card_url || !media.company_logo_url;
}

export function wasProfileOnboardingDismissed() {
  return storageGet(ONBOARDING_DISMISSED_KEY) === '1';
}

export function dismissProfileOnboarding() {
  storageSet(ONBOARDING_DISMISSED_KEY, '1');
  sessionSet(ONBOARDING_PENDING_KEY, null);
}

export function clearProfileOnboardingDismissed() {
  storageSet(ONBOARDING_DISMISSED_KEY, null);
}

/** Queue profile onboarding so it survives navigate-after-publish (e.g. buyer view). */
export function markProfileOnboardingPending() {
  if (wasProfileOnboardingDismissed()) return;
  sessionSet(ONBOARDING_PENDING_KEY, '1');
}

export const PROFILE_ONBOARDING_EVENT = 'hapstr-realtor-profile-onboarding';

export function requestProfileOnboarding() {
  markProfileOnboardingPending();
  try {
    window.dispatchEvent(new CustomEvent(PROFILE_ONBOARDING_EVENT));
  } catch {
    // ignore
  }
}

export function consumeProfileOnboardingPending() {
  if (sessionGet(ONBOARDING_PENDING_KEY) !== '1') return false;
  sessionSet(ONBOARDING_PENDING_KEY, null);
  return !wasProfileOnboardingDismissed();
}

/** Persist one or more profile media URLs (demo localStorage or live updateMe). */
export async function saveRealtorProfileMedia(updates, { isDemo = false, updateMe } = {}) {
  const next = {};
  if (updates.avatar_url !== undefined) {
    if (isDemo) setDemoAvatarUrl(updates.avatar_url);
    else next.avatar_url = updates.avatar_url;
  }
  if (updates.business_card_url !== undefined) {
    if (isDemo) setDemoBusinessCardUrl(updates.business_card_url);
    else next.business_card_url = updates.business_card_url;
  }
  if (updates.company_logo_url !== undefined) {
    if (isDemo) setDemoCompanyLogoUrl(updates.company_logo_url);
    else next.company_logo_url = updates.company_logo_url;
  }
  if (!isDemo && Object.keys(next).length > 0 && typeof updateMe === 'function') {
    await updateMe(next);
  }
  return next;
}
