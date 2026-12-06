import { createClient, removeAccessToken } from '@base44/sdk';
import { appParams } from '@/lib/app-params';
import {
  clearStoredAccessTokens,
  hasExplicitLogout,
} from '@/lib/authSession';
import { isTelemetryAllowed } from '@/lib/localRuntime';

const { appId, token, functionsVersion, appBaseUrl } = appParams;

// Never pass a JWT into the client after an explicit Sign out — Base44's
// logout redirect can reattach access_token in the return URL.
const bootToken = hasExplicitLogout() ? null : token;

//Create a client with authentication required
export const base44 = createClient({
  appId,
  token: bootToken,
  functionsVersion,
  serverUrl: '',
  requiresAuth: false,
  appBaseUrl,
  // No Base44 analytics/track/batch (heartbeat, init, session events) from localhost.
  analytics: { enabled: isTelemetryAllowed() },
});

if (typeof window !== 'undefined' && hasExplicitLogout()) {
  try {
    removeAccessToken({});
    removeAccessToken({ storageKey: 'token' });
    clearStoredAccessTokens();
  } catch {
    // ignore
  }
}
