import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { isListingRealtor } from './guestClaim.ts';

type PhotoRow = {
  id: string;
  open_house_id?: string;
  image_url?: string;
  file_uri?: string;
  visibility?: string;
  album_id?: string;
  caption?: string;
  created_date?: string;
  comments?: unknown[];
  owner_claim?: string;
  owner_user_id?: string;
  contributor_claim?: string;
  media_type?: string;
  source?: string;
  buyer_name?: string;
  parent_note_id?: string;
  parent_photo_id?: string;
};

/**
 * Listing realtor view of all buyer open-house activity for one open house:
 * private + public visitor photos, videos, and text notes, with signed URLs
 * for private file_uri media. Listing (realtor) gallery rows are excluded.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const openHouseId = typeof body?.open_house_id === 'string' ? body.open_house_id.trim() : '';
    const limit = Math.min(Math.max(Number(body?.limit) || 200, 1), 500);
    if (!openHouseId) {
      return Response.json({ error: 'open_house_id is required' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const realtor = await isListingRealtor(svc, openHouseId, user.id);
    if (!realtor) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const photos: PhotoRow[] = await svc.entities.OpenHousePhoto.filter(
      { open_house_id: openHouseId },
      '-created_date',
      limit,
    );

    const visitorRows = (photos || []).filter((p) => (p.source || 'visitor') !== 'listing');

    const resolved = await Promise.all(
      visitorRows.map(async (photo) => {
        let displayUrl = photo.image_url || null;
        if (photo.file_uri) {
          try {
            const { signed_url } = await svc.integrations.Core.CreateFileSignedUrl({
              file_uri: photo.file_uri,
              expires_in: 3600,
            });
            displayUrl = signed_url || displayUrl;
          } catch {
            // fall back to public image_url if present
          }
        }
        return {
          id: photo.id,
          open_house_id: photo.open_house_id,
          album_id: photo.album_id || null,
          caption: photo.caption || '',
          image_url: displayUrl,
          file_uri: photo.file_uri || null,
          visibility: photo.visibility || 'private',
          comments: Array.isArray(photo.comments) ? photo.comments : [],
          owner_claim: photo.owner_claim,
          owner_user_id: photo.owner_user_id,
          contributor_claim: photo.contributor_claim,
          created_date: photo.created_date,
          media_type: photo.media_type || (displayUrl ? 'image' : undefined),
          source: photo.source || 'visitor',
          buyer_name: photo.buyer_name || '',
          parent_note_id: photo.parent_note_id || null,
          parent_photo_id: photo.parent_photo_id || null,
        };
      }),
    );

    return Response.json({ photos: resolved });
  } catch (error) {
    return Response.json(
      { error: (error as Error).message || 'Failed to list realtor activity' },
      { status: 500 },
    );
  }
});
