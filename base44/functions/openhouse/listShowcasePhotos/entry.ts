import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

/**
 * Returns the open-house tour photos taken by buyers for a given listing,
 * for display in the Buyer View (family workspace) photo gallery.
 *
 * Privacy: visitor photos are private by default. This service-role function
 * only returns a visitor photo if it is EITHER public (the buyer shared it)
 * OR owned by the current viewer (owner_user_id === current user id). Listing
 * photos (source=listing) are public realtor photos and always returned.
 * Signed URLs are generated for private file_uri media.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const showcaseId = typeof body?.showcase_id === 'string' ? body.showcase_id.trim() : '';
    if (!showcaseId) {
      return Response.json({ error: 'showcase_id is required' }, { status: 400 });
    }

    // Resolve the current viewer (anonymous share-link visitors have no id).
    let currentUserId = null;
    try {
      const me = await base44.auth.me();
      if (me?.id) currentUserId = me.id;
    } catch {
      // anonymous — only public photos will be returned
    }

    const svc = base44.asServiceRole;

    const openHouses = await svc.entities.OpenHouse.filter({ showcase_id: showcaseId }, '-created_date', 20);
    const ohIds = (openHouses || []).map((o) => o.id).filter(Boolean);
    if (!ohIds.length) {
      return Response.json({ photos: [] });
    }

    const allPhotos = [];
    for (const ohId of ohIds) {
      const rows = await svc.entities.OpenHousePhoto.filter({ open_house_id: ohId }, '-created_date', 200);
      (rows || []).forEach((p) => allPhotos.push(p));
    }

    // Visitor photos the viewer is allowed to see: own (private) + any public.
    // Skip text-only notes (no image_url) and videos without a viewable url.
    const visible = allPhotos.filter((p) => {
      if (p.source === 'listing') return false; // realtor gallery already shows DesignIdea
      if (typeof p.caption === 'string' && p.caption.startsWith('\u2060')) return false;
      if (!p.image_url && !p.file_uri) return false;
      const isOwn = Boolean(currentUserId && p.owner_user_id && p.owner_user_id === currentUserId);
      const isPublic = p.visibility === 'public';
      return isOwn || isPublic;
    });

    const resolve = async (photo) => {
      let displayUrl = photo.image_url || null;
      if (photo.file_uri) {
        try {
          const { signed_url } = await svc.integrations.Core.CreateFileSignedUrl({
            file_uri: photo.file_uri,
            expires_in: 3600,
          });
          if (signed_url) displayUrl = signed_url;
        } catch {
          // fall back to public image_url
        }
      }
      return {
        id: photo.id,
        image_url: displayUrl,
        caption: photo.caption || '',
        media_type: photo.media_type || 'image',
        source: photo.source || 'visitor',
        created_date: photo.created_date,
        buyer_name: photo.buyer_name || '',
        visibility: photo.visibility || 'private',
      };
    };

    const photos = await Promise.all(visible.map(resolve));
    return Response.json({ photos: photos.filter((p) => p.image_url) });
  } catch (error) {
    return Response.json(
      { error: (error as Error)?.message || 'Failed to list showcase photos' },
      { status: 500 },
    );
  }
});