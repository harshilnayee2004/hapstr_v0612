// Pure helpers for linking guest-owned folders to a signed-in account.
// Rule: only fill an EMPTY owner_user_id. Never overwrite a different owner.

export const MAX_CLAIM_ROWS = 500;

/** Patch for an album the claim token owns that has no account owner yet, else null. */
export function albumClaimPatch(album, ownerClaim, userId) {
  if (!album || !ownerClaim || !userId) return null;
  if (album.owner_claim !== ownerClaim) return null;
  if (album.owner_user_id) return null;
  return { owner_user_id: userId };
}

/**
 * Patch for a photo/note row made by the claim token with no account owner yet, else null.
 * A row counts as the guest's when owner_claim matches, or when contributor_claim matches
 * and owner_claim is empty or the same token.
 */
export function photoClaimPatch(photo, ownerClaim, userId) {
  if (!photo || !ownerClaim || !userId) return null;
  if (photo.owner_user_id) return null;
  const ownerMatches = photo.owner_claim === ownerClaim;
  const contributorMatches = photo.contributor_claim === ownerClaim
    && (!photo.owner_claim || photo.owner_claim === ownerClaim);
  if (!ownerMatches && !contributorMatches) return null;
  return { owner_user_id: userId };
}

/** De-duplicate rows by id, keeping the first occurrence. */
export function uniqueById(rows) {
  const seen = new Set();
  const out = [];
  for (const row of rows || []) {
    if (!row?.id || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
  }
  return out;
}

/** Work list for one claim. Already-linked rows are skipped, so repeats are no-ops. */
export function planClaim({ albums = [], photos = [], ownerClaim, userId }) {
  const albumUpdates = [];
  for (const album of uniqueById(albums)) {
    const patch = albumClaimPatch(album, ownerClaim, userId);
    if (patch) albumUpdates.push({ id: album.id, patch });
  }
  const photoUpdates = [];
  for (const photo of uniqueById(photos)) {
    const patch = photoClaimPatch(photo, ownerClaim, userId);
    if (patch) photoUpdates.push({ id: photo.id, patch });
  }
  return { albumUpdates, photoUpdates };
}
