/** Realtor demo → live conversion navigation helpers. */

export const PRODUCTION_UPLOAD_PATH = '/app/listings';
export const PRODUCTION_UPLOAD_HREF = '/app/listings?upload=1';
export const PRODUCTION_BUYER_LEADS_HREF = '/app/buyer-intelligence';
/** Realtor dashboard — post-login destination for realtor entry CTAs. */
export const REALTOR_DASHBOARD_PATH = '/app';
export const REALTOR_LOGIN_HREF = `/login?returnTo=${encodeURIComponent(REALTOR_DASHBOARD_PATH)}`;

export function loginHrefForBuyerLeads() {
  return `/login?redirect=${encodeURIComponent(PRODUCTION_BUYER_LEADS_HREF)}`;
}

export function loginHrefForProductionUpload() {
  return `/login?redirect=${encodeURIComponent(PRODUCTION_UPLOAD_HREF)}`;
}

export function loginHrefForRealtorDashboard() {
  return REALTOR_LOGIN_HREF;
}

export function hasUploadQuery(searchParams) {
  const value = searchParams?.get?.('upload');
  return value === '1' || value === 'true';
}
