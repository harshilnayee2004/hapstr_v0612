import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => e.status === 401 ? null : Promise.reject(e));
    const body = await req.json().catch(() => ({}));
    const houseId = typeof body.open_house_id === 'string' ? body.open_house_id.trim() : '';
    const claimToken = typeof body.claim_token === 'string' ? body.claim_token.trim() : '';
    if (!houseId) return Response.json({ error: 'Open house is required' }, { status: 400 });
    let ownerClaim = null;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(claimToken)) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(claimToken));
      ownerClaim = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    if (!user && !ownerClaim) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const owners = [];
    if (user?.id) owners.push({ owner_user_id: user.id });
    if (ownerClaim) owners.push({ owner_claim: ownerClaim });
    const svc = base44.asServiceRole;
    // Each picker row represents one folder, even when several share a listing.
    const albumId = typeof body.album_id === 'string' ? body.album_id.trim() : '';
    const query = { open_house_id: houseId, $or: owners, ...(albumId ? { id: albumId } : {}) };
    let page;
    do {
      page = await svc.entities.OpenHouseAlbum.filter(query, { limit: 50 });
      for (const album of page.items) {
        await svc.entities.OpenHousePhoto.deleteMany({ open_house_id: houseId, album_id: album.id });
        await svc.entities.OpenHouseAlbum.delete(album.id);
      }
    } while (page.has_more);
    return Response.json({ deleted: true });
  } catch (error) {
    return Response.json({ error: error.message || 'Could not delete folder' }, { status: 500 });
  }
}