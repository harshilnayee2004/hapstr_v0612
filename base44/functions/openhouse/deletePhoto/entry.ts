import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import {
  hashClaimToken,
  isListingRealtor,
  isPhotoOwner,
  isValidClaimToken,
} from './guestClaim.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json();
    const photoId = typeof body?.photo_id === 'string' ? body.photo_id.trim() : '';
    const claimToken = body?.claim_token;

    if (!photoId) return Response.json({ error: 'photo_id is required' }, { status: 400 });

    const svc = base44.asServiceRole;
    const ownerClaim = isValidClaimToken(claimToken) ? await hashClaimToken(claimToken) : null;

    const rows = await svc.entities.OpenHousePhoto.filter({ id: photoId }, '-created_date', 1);
    const photo = rows?.[0];
    if (!photo) return Response.json({ error: 'Photo not found' }, { status: 404 });

    const owns = isPhotoOwner(photo, { ownerClaim, userId: user?.id });
    const realtor = await isListingRealtor(svc, photo.open_house_id, user?.id);

    // Owners can delete their own photos; listing realtor can delete public visitor photos.
    if (owns) {
      await svc.entities.OpenHousePhoto.delete(photo.id);
      return Response.json({ deleted: true, reason: 'owner' });
    }

    if (realtor && photo.visibility === 'public') {
      await svc.entities.OpenHousePhoto.delete(photo.id);
      return Response.json({ deleted: true, reason: 'realtor' });
    }

    return Response.json({ error: 'Forbidden' }, { status: 403 });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Failed to delete photo' }, { status: 500 });
  }
});
