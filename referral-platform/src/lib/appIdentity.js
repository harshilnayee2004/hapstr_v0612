/**
 * Referral Platform — isolated Base44 app (NOT HapSTR).
 * Never reuse HapSTR's app id (6a1d108cdafa3260a424898e).
 */
export const REFERRAL_PLATFORM_APP_ID = '6a9a683d4e06985e077dd796';
export const REFERRAL_PLATFORM_APP_BASE_URL = 'https://app.base44.com';

/** Known foreign apps that must never be used by this client. */
export const FORBIDDEN_APP_IDS = Object.freeze([
  '6a1d108cdafa3260a424898e', // HapSTR
]);

/**
 * Resolve the Base44 app id for this package only.
 * Env can override for staging forks, but HapSTR's id is always rejected.
 */
export function resolveReferralAppId(envAppId = import.meta.env?.VITE_BASE44_APP_ID) {
  const raw = String(envAppId || '').trim();
  if (raw && FORBIDDEN_APP_IDS.includes(raw)) {
    console.error(
      '[Referral Platform] Refusing HapSTR (or foreign) VITE_BASE44_APP_ID. Using Referral Platform app instead.',
      { refused: raw, using: REFERRAL_PLATFORM_APP_ID },
    );
    return REFERRAL_PLATFORM_APP_ID;
  }
  return raw || REFERRAL_PLATFORM_APP_ID;
}

export function resolveReferralAppBaseUrl(envUrl = import.meta.env?.VITE_BASE44_APP_BASE_URL) {
  const raw = String(envUrl || '').trim();
  return raw || REFERRAL_PLATFORM_APP_BASE_URL;
}
