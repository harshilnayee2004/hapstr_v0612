import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import {
  hashClaimToken,
  isPhotoOwner,
  isValidClaimToken,
} from './guestClaim.ts';

function mintAccessToken(): string {
  return crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json();
    const photoId = typeof body?.photo_id === 'string' ? body.photo_id.trim() : '';
    const visibility = body?.visibility === 'private' ? 'private' : body?.visibility === 'public' ? 'public' : null;
    const claimToken = body?.claim_token;

    if (!photoId) return Response.json({ error: 'photo_id is required' }, { status: 400 });
    if (!visibility) return Response.json({ error: 'visibility must be public or private' }, { status: 400 });
    if (!isValidClaimToken(claimToken) && !user?.id) {
      return Response.json({ error: 'claim_token or authentication is required' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const ownerClaim = isValidClaimToken(claimToken) ? await hashClaimToken(claimToken) : null;

    const rows = await svc.entities.OpenHousePhoto.filter({ id: photoId }, '-created_date', 1);
    const photo = rows?.[0];
    if (!photo) return Response.json({ error: 'Photo not found' }, { status: 404 });

    const owns = isPhotoOwner(photo, { ownerClaim, userId: user?.id });
    if (!owns) return Response.json({ error: 'Forbidden' }, { status: 403 });

    let albumId: string | null = photo.album_id || null;
    let albumAccessToken: string | null = null;

    if (visibility === 'private') {
      // Reuse existing album for this owner on this open house, or create one.
      let albums: Array<Record<string, unknown>> = [];
      if (ownerClaim) {
        albums = await svc.entities.OpenHouseAlbum.filter(
          { open_house_id: photo.open_house_id, owner_claim: ownerClaim },
          '-created_date',
          1,
        );
      }
      if ((!albums || albums.length === 0) && user?.id) {
        albums = await svc.entities.OpenHouseAlbum.filter(
          { open_house_id: photo.open_house_id, owner_user_id: user.id },
          '-created_date',
          1,
        );
      }
      let album = albums?.[0] || null;
      if (!album) {
        album = await svc.entities.OpenHouseAlbum.create({
          open_house_id: photo.open_house_id,
          access_token: mintAccessToken(),
          owner_claim: ownerClaim,
          owner_user_id: user?.id || null,
          title: 'My private album',
        });
      }
      albumId = album.id as string;
      albumAccessToken = album.access_token as string;
    } else {
      albumId = null;
    }

    const updated = await svc.entities.OpenHousePhoto.update(photo.id, {
      visibility,
      album_id: albumId,
      // Backfill ownership if older rows only had contributor_claim
      ...(ownerClaim && !photo.owner_claim ? { owner_claim: ownerClaim } : {}),
      ...(user?.id && !photo.owner_user_id ? { owner_user_id: user.id } : {}),
    });

    return Response.json({
      photo: updated,
      album: albumAccessToken
        ? { id: albumId, access_token: albumAccessToken, open_house_id: photo.open_house_id }
        : null,
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Failed to update visibility' }, { status: 500 });
  }
});
