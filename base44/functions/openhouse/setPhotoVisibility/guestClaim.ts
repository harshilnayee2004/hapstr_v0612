/** Shared guest-claim helpers (copied into each function folder for bundling). */

const CLAIM_TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidClaimToken(token: unknown): token is string {
  return typeof token === 'string' && CLAIM_TOKEN_RE.test(token.trim());
}

export async function hashClaimToken(token: string): Promise<string> {
  const data = new TextEncoder().encode(token.trim());
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

type PhotoLike = {
  owner_claim?: string | null;
  contributor_claim?: string | null;
  owner_user_id?: string | null;
};

/** True if claim hash / user id matches photo ownership fields (incl. legacy contributor_claim). */
export function isPhotoOwner(
  photo: PhotoLike | null | undefined,
  { ownerClaim, userId }: { ownerClaim?: string | null; userId?: string | null },
): boolean {
  if (!photo) return false;
  if (ownerClaim) {
    if (photo.owner_claim === ownerClaim || photo.contributor_claim === ownerClaim) return true;
  }
  if (userId && photo.owner_user_id === userId) return true;
  return false;
}

export async function isListingRealtor(
  svc: { entities: Record<string, { filter: Function }> },
  openHouseId: string,
  userId: string | null | undefined,
): Promise<boolean> {
  if (!userId || !openHouseId) return false;
  const houses = await svc.entities.OpenHouse.filter({ id: openHouseId }, '-created_date', 1);
  const openHouse = houses?.[0];
  if (!openHouse) return false;
  if (openHouse.created_by_id && openHouse.created_by_id === userId) return true;
  if (!openHouse.showcase_id) return false;
  const showcases = await svc.entities.Showcase.filter({ id: openHouse.showcase_id }, '-created_date', 1);
  const showcase = showcases?.[0];
  return Boolean(showcase?.created_by_id && showcase.created_by_id === userId);
}
