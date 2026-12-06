import { getAccessToken } from '@base44/sdk';
import { resolveReferralAppId, resolveReferralAppBaseUrl } from '@/lib/appIdentity';

const isNode = typeof window === 'undefined';

const isClearAccessTokenRequested = () =>
  !isNode && new URLSearchParams(window.location.search).get('clear_access_token') === 'true';

const clearStoredAccessToken = () => {
  window.localStorage.removeItem('base44_access_token');
  window.localStorage.removeItem('token');
  // Namespace demo keys so HapSTR localStorage never collides in shared browsers.
  // (Demo store keys live under referral_* prefixes in utils/dataApi.)
};

const getAppParams = () => {
  if (isClearAccessTokenRequested()) {
    clearStoredAccessToken();
  }
  return {
    appId: resolveReferralAppId(),
    token: getAccessToken(),
    functionsVersion: import.meta.env.VITE_BASE44_FUNCTIONS_VERSION,
    appBaseUrl: resolveReferralAppBaseUrl(),
  };
};

export const appParams = {
  ...getAppParams(),
};
