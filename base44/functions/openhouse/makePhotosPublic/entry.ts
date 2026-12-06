import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { hashClaimToken, isValidClaimToken } from './guestClaim.ts';

function ownsPhoto(
  photo: { owner_claim?: string; contributor_claim?: string; owner_user_id?: string; album_id?: string },
  { ownerClaim, userId, albumId }: { ownerClaim: string | null; userId?: string | null; albumId: string | null },
) {
  if (ownerClaim && (photo.owner_claim === ownerClaim || photo.contributor_claim === ownerClaim)) return true;
  if (userId && photo.owner_user_id === userId) return true;
  if (albumId && photo.album_id === albumId) return true;
  return false;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json();
    const claimToken = body?.claim_token;
    const accessToken = typeof body?.access_token === 'string' ? body.access_token.trim() : '';
    const photoIds = Array.isArray(body?.photo_ids)
      ? body.photo_ids.filter((id: unknown) => typeof id === 'string' && id.trim()).map((id: string) => id.trim())
      : [];

    if (photoIds.length === 0) {
      return Response.json({ error: 'photo_ids are required' }, { status: 400 });
    }
    if (!isValidClaimToken(claimToken) && !accessToken && !user?.id) {
      return Response.json({ error: 'claim_token, access_token, or authentication is required' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const ownerClaim = isValidClaimToken(claimToken) ? await hashClaimToken(claimToken) : null;

    let albumId: string | null = null;
    if (accessToken) {
      const albums = await svc.entities.OpenHouseAlbum.filter(
        { access_token: accessToken },
        '-created_date',
        1,
      );
      albumId = albums?.[0]?.id || null;
      if (!albumId) {
        return Response.json({ error: 'Album not found' }, { status: 404 });
      }
    }

    let madePublic = 0;
    const updatedIds: string[] = [];

    for (const photoId of photoIds.slice(0, 50)) {
      const rows = await svc.entities.OpenHousePhoto.filter({ id: photoId }, '-created_date', 1);
      const photo = rows?.[0];
      if (!photo) continue;

      if (!ownsPhoto(photo, { ownerClaim, userId: user?.id, albumId })) continue;

      try {
        await svc.entities.OpenHousePhoto.update(photo.id, {
          visibility: 'public',
          album_id: null,
          ...(ownerClaim && !photo.owner_claim ? { owner_claim: ownerClaim } : {}),
          ...(user?.id && !photo.owner_user_id ? { owner_user_id: user.id } : {}),
        });
        madePublic += 1;
        updatedIds.push(photo.id);
      } catch {
        // best-effort per photo
      }
    }

    return Response.json({
      made_public_count: madePublic,
      photo_ids: updatedIds,
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Failed to make photos public' }, { status: 500 });
  }
});
