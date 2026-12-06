import { REFERRAL_PLATFORM_APP_ID, resolveReferralAppBaseUrl } from '@/lib/appIdentity';

/**
 * Base44 editor entry for Referral Platform (NOT HapSTR).
 *
 * Bare `/editor` 404s in Base44's router. The working entry is
 * `/editor/workspace/overview` (app shell). From there use the Preview tab
 * for vibe coding — same as HapSTR.
 */
export function getReferralBuilderUrl() {
  const base = resolveReferralAppBaseUrl().replace(/\/$/, '');
  return `${base}/apps/${REFERRAL_PLATFORM_APP_ID}/editor/workspace/overview`;
}

/** Alias kept for callers that distinguish dashboard vs preview entry. */
export function getReferralDashboardUrl() {
  return getReferralBuilderUrl();
}

/** One-click: open Referral Platform editor in the same tab. */
export function openReferralBuilder() {
  window.location.assign(getReferralBuilderUrl());
}
