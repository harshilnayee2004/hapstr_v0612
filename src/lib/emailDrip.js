import { base44 } from '@/api/base44Client';
import { DEMO_OPEN_HOUSE_PATH } from '@/lib/openHouseCtaTracking';
import { ensureGuestClaim, getGuestClaimId } from '@/lib/guestClaim';

/**
 * Enroll an email into Day 0 / 2 / 7 drip (server sends Day 0 immediately).
 * Best-effort — never throws to callers.
 *
 * @param {object} [opts]
 * @param {string} [opts.email]
 * @param {'soft_no'|'guest_tour'|string} [opts.sequence]
 * @param {string} [opts.reopenUrl]
 * @param {string} [opts.openHouseToken]
 * @param {string} [opts.albumAccessToken]
 * @param {string} [opts.buyerLeadId]
 * @param {string} [opts.sourcePath]
 */
export async function enrollEmailDrip(opts = {}) {
  const {
    email,
    sequence = 'soft_no',
    reopenUrl,
    openHouseToken,
    albumAccessToken,
    buyerLeadId,
    sourcePath,
  } = opts;

  const trimmed = String(email || '').trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) {
    return { skipped: true, reason: 'invalid_email' };
  }

  ensureGuestClaim();
  let guestClaimId = null;
  try {
    guestClaimId = await getGuestClaimId();
  } catch {
    guestClaimId = null;
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const fallbackReopen = origin
    ? `${origin}${DEMO_OPEN_HOUSE_PATH}`
    : DEMO_OPEN_HOUSE_PATH;

  try {
    const res = await base44.functions.invoke('marketing/enrollDrip', {
      email: trimmed,
      sequence,
      reopen_url: reopenUrl || fallbackReopen,
      open_house_token: openHouseToken || undefined,
      album_access_token: albumAccessToken || undefined,
      guest_claim_id: guestClaimId || undefined,
      buyer_lead_id: buyerLeadId || undefined,
      source_path: sourcePath
        || (typeof window !== 'undefined' ? window.location.pathname : undefined),
    });
    return res?.data || res;
  } catch (err) {
    console.error('enrollEmailDrip failed', err);
    return { error: err?.message || 'enroll failed' };
  }
}
