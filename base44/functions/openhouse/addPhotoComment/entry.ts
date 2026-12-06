import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import {
  clamp01,
  hashClaimToken,
  isPhotoOwner,
  isValidClaimToken,
} from './guestClaim.ts';

const MAX_COMMENTS = 100;
const MAX_TEXT = 500;

async function ensureListingPhoto(
  svc: { entities: Record<string, { filter: Function; create: Function }> },
  {
    openHouseId,
    imageUrl,
    designIdeaId,
    caption,
    realtorUserId,
  }: {
    openHouseId: string;
    imageUrl: string;
    designIdeaId?: string | null;
    caption?: string | null;
    realtorUserId?: string | null;
  },
) {
  // Prefer stable DesignIdea link; fall back to image URL match.
  if (designIdeaId) {
    const byIdea = await svc.entities.OpenHousePhoto.filter(
      { open_house_id: openHouseId, design_idea_id: designIdeaId },
      '-created_date',
      1,
    );
    if (byIdea?.[0]) return byIdea[0];
  }

  const byUrl = await svc.entities.OpenHousePhoto.filter(
    { open_house_id: openHouseId, image_url: imageUrl, source: 'listing' },
    '-created_date',
    5,
  );
  if (byUrl?.[0]) return byUrl[0];

  return svc.entities.OpenHousePhoto.create({
    open_house_id: openHouseId,
    image_url: imageUrl,
    visibility: 'public',
    source: 'listing',
    design_idea_id: designIdeaId || undefined,
    caption: caption ? String(caption).slice(0, 200) : undefined,
    owner_user_id: realtorUserId || undefined,
    comments: [],
  });
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json();
    let photoId = typeof body?.photo_id === 'string' ? body.photo_id.trim() : '';
    const openHouseId = typeof body?.open_house_id === 'string' ? body.open_house_id.trim() : '';
    const imageUrl = typeof body?.image_url === 'string' ? body.image_url.trim() : '';
    const designIdeaId = typeof body?.design_idea_id === 'string' ? body.design_idea_id.trim() : '';
    const caption = typeof body?.caption === 'string' ? body.caption.trim() : '';
    const text = typeof body?.text === 'string' ? body.text.trim().slice(0, MAX_TEXT) : '';
    const claimToken = body?.claim_token;
    const accessToken = typeof body?.access_token === 'string' ? body.access_token.trim() : '';
    const x = clamp01(body?.x);
    const y = clamp01(body?.y);

    if (!text) return Response.json({ error: 'text is required' }, { status: 400 });
    if (x === null || y === null) {
      return Response.json({ error: 'x and y must be numbers between 0 and 1' }, { status: 400 });
    }

    // Anyone can comment on public / listing photos with a guest claim or signed-in user.
    // Album token alone is enough for private album access.
    if (!isValidClaimToken(claimToken) && !user?.id && !accessToken) {
      return Response.json({ error: 'claim_token, access_token, or authentication is required' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const ownerClaim = isValidClaimToken(claimToken) ? await hashClaimToken(claimToken) : null;

    let photo: Record<string, unknown> | null = null;

    if (photoId) {
      const rows = await svc.entities.OpenHousePhoto.filter({ id: photoId }, '-created_date', 1);
      photo = rows?.[0] || null;
      if (!photo) return Response.json({ error: 'Photo not found' }, { status: 404 });
    } else if (openHouseId && imageUrl) {
      // Realtor / listing photos: create or reuse a public listing carrier row, then comment.
      const houses = await svc.entities.OpenHouse.filter({ id: openHouseId }, '-created_date', 1);
      const openHouse = houses?.[0];
      if (!openHouse) return Response.json({ error: 'Open house not found' }, { status: 404 });

      let realtorUserId = openHouse.created_by_id || null;
      if (openHouse.showcase_id) {
        const showcases = await svc.entities.Showcase.filter({ id: openHouse.showcase_id }, '-created_date', 1);
        if (showcases?.[0]?.created_by_id) realtorUserId = showcases[0].created_by_id;
      }

      photo = await ensureListingPhoto(svc, {
        openHouseId,
        imageUrl,
        designIdeaId: designIdeaId || null,
        caption: caption || null,
        realtorUserId,
      });
      photoId = photo.id as string;
    } else {
      return Response.json({
        error: 'photo_id is required, or open_house_id + image_url for listing photos',
      }, { status: 400 });
    }

    const visibility = photo.visibility || 'public';
    const source = photo.source || 'visitor';

    // Public visitor photos + realtor listing photos: anyone may comment.
    // Private album photos: owner or album-token holder only.
    if (visibility === 'private' && source !== 'listing') {
      const owns = isPhotoOwner(photo, { ownerClaim, userId: user?.id });
      let albumOk = false;
      if (accessToken && photo.album_id) {
        const albums = await svc.entities.OpenHouseAlbum.filter(
          { id: photo.album_id, access_token: accessToken },
          '-created_date',
          1,
        );
        albumOk = Boolean(albums?.[0]);
      }
      if (!owns && !albumOk) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const authorName = user?.full_name
      || (typeof user?.email === 'string' ? user.email.split('@')[0] : null)
      || 'Guest';

    const comment = {
      id: crypto.randomUUID(),
      text,
      x,
      y,
      author_claim: ownerClaim || null,
      author_user_id: user?.id || null,
      author_name: String(authorName).slice(0, 80),
      created_at: new Date().toISOString(),
    };

    const existing = Array.isArray(photo.comments) ? photo.comments as unknown[] : [];
    const comments = [...existing, comment].slice(-MAX_COMMENTS);

    const updated = await svc.entities.OpenHousePhoto.update(photoId, { comments });

    return Response.json({
      photo: updated,
      comment,
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Failed to add comment' }, { status: 500 });
  }
});
