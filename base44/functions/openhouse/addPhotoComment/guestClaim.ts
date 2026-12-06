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
  visibility?: string | null;
  album_id?: string | null;
};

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

export function clamp01(n: unknown): number | null {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return null;
  return Math.min(1, Math.max(0, v));
}
