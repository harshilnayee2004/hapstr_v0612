/** Platform admin identity helpers for HapSTR Admin Dashboard and Feedback Admin. */

/** Primary / original platform owner account. */
export const PLATFORM_ADMIN_EMAIL = 'hapstrca@gmail.com';

/** Emails allowed into `/admin` (and related admin UI entry points). */
export const PLATFORM_ADMIN_EMAILS = [
  PLATFORM_ADMIN_EMAIL,
  'harshilnayee2004@gmail.com',
].map((e) => e.toLowerCase());

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

/** True for HapSTR platform admin logins. Other accounts, including Base44 role "admin", stay on the realtor or buyer app. */
export function isPlatformAdmin(user) {
  if (!user) return false;
  return PLATFORM_ADMIN_EMAILS.includes(normalizeEmail(user.email));
}

export const ADMIN_HOME_PATH = '/admin';
