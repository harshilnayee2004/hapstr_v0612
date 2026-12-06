/**
 * Internal/developer accounts to exclude from all "real user" analytics.
 */
export const DEV_ACCOUNT_EMAILS = [
  'hapstrca@gmail.com',
  'xiangke.cao@gmail.com',
  'icewaterspicy@gmail.com',
  'mondayisnotblue@gmail.com',
  'hapstre@gmail.com',
  'taiwanesekaiyin@gmail.com',
  'letmehelpyou@hapstr.xyz',
].map((e) => e.toLowerCase());

export function isDevAccountEmail(email) {
  if (!email) return false;
  return DEV_ACCOUNT_EMAILS.includes(String(email).trim().toLowerCase());
}