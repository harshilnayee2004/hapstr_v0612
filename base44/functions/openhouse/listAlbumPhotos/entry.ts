import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { tourTiming } from '../../../shared/openHouseTourTiming.ts';
import { tourClaimHash } from '../../../shared/tourClaim.ts';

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

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const accessToken = typeof body?.access_token === 'string' ? body.access_token.trim() : '';
    const openHouseId = typeof body?.open_house_id === 'string' ? body.open_house_id.trim() : '';
    const limit = Math.min(Math.max(Number(body?.limit) || 100, 1), 200);

    if (!accessToken) {
      return Response.json({ error: 'access_token is required' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const filter: Record<string, string> = { access_token: accessToken };
    if (openHouseId) filter.open_house_id = openHouseId;

    const albums = await svc.entities.OpenHouseAlbum.filter(filter, '-created_date', 1);
    const album = albums?.[0];
    if (!album) {
      return Response.json({ error: 'Album not found' }, { status: 404 });
    }

    const user = await base44.auth.me().catch((e) => e.status === 401 || e.status === 403 ? null : Promise.reject(e));
    const claim = await tourClaimHash(body.claim_token);
    const canManageTimer = Boolean((user?.id && album.owner_user_id === user.id) || (claim && album.owner_claim === claim));

    const photos: PhotoRow[] = await svc.entities.OpenHousePhoto.filter(
      { album_id: album.id, visibility: 'private' },
      '-created_date',
      limit,
    );

    const resolved = await Promise.all(
      (photos || []).map(async (photo) => {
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
          album_id: photo.album_id,
          caption: photo.caption || '',
          image_url: displayUrl,
          visibility: photo.visibility || 'private',
          comments: Array.isArray(photo.comments) ? photo.comments : [],
          owner_claim: photo.owner_claim,
          owner_user_id: photo.owner_user_id,
          contributor_claim: photo.contributor_claim,
          created_date: photo.created_date,
          media_type: photo.media_type || 'image',
          source: photo.source || 'visitor',
          buyer_name: photo.buyer_name || '',
          parent_note_id: photo.parent_note_id || null,
          parent_photo_id: photo.parent_photo_id || null,
        };
      }),
    );

    return Response.json({
      album: {
        id: album.id,
        open_house_id: album.open_house_id,
        title: album.title,
        ...tourTiming(album),
        can_manage_timer: canManageTimer,
      },
      photos: resolved,
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Failed to list album photos' }, { status: 500 });
  }
}