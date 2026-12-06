import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';
import { REFERRAL_PLATFORM_APP_ID, FORBIDDEN_APP_IDS } from '@/lib/appIdentity';

const { appId, token, functionsVersion, appBaseUrl } = appParams;

if (!appId || FORBIDDEN_APP_IDS.includes(appId)) {
  throw new Error(
    `[Referral Platform] Invalid Base44 appId "${appId}". Expected isolated app ${REFERRAL_PLATFORM_APP_ID}.`,
  );
}

if (appId !== REFERRAL_PLATFORM_APP_ID) {
  console.warn(
    '[Referral Platform] Using non-default app id (ok for forks/staging):',
    appId,
  );
}

/** Base44 client bound ONLY to the Referral Platform backend. */
export const base44 = createClient({
  appId,
  token,
  functionsVersion,
  serverUrl: '',
  appBaseUrl,
});
