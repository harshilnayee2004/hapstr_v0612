/**
 * Local admin preview gate.
 *
 * Production behaviour is the default everywhere, including `npm run dev`:
 * /admin needs a signed-in platform admin. A developer can opt in to the old
 * screenshot bypass with VITE_ADMIN_LOCAL_PREVIEW=true, which is honoured
 * only in a Vite DEV build served from localhost / 127.0.0.1.
 * Note: the bypass skips the UI gate only — backend admin functions still
 * enforce requireAdmin, and entity reads still hit LIVE data.
 */
import { isLocalHostname } from './localRuntime.js';

export function isAdminLocalPreviewEnabled({ isDev = false, flag, hostname } = {}) {
  if (!isDev) return false;
  if (!['1', 'true', 'yes'].includes(String(flag || '').trim().toLowerCase())) return false;
  return isLocalHostname(hostname);
}

export function adminLocalPreviewEnabled() {
  return isAdminLocalPreviewEnabled({
    isDev: Boolean(import.meta.env?.DEV),
    flag: import.meta.env?.VITE_ADMIN_LOCAL_PREVIEW,
    hostname: typeof window !== 'undefined' ? window.location.hostname : '',
  });
}
