import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { tourTiming } from '../../../shared/openHouseTourTiming.ts';
import { tourClaimHash } from '../../../shared/tourClaim.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(e => e.status === 401 || e.status === 403 ? null : Promise.reject(e));
    const body = await req.json().catch(() => ({}));
    const accessToken = typeof body.access_token === 'string' ? body.access_token.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    if (!accessToken) return Response.json({ error: 'access_token is required' }, { status: 400 });
    if (!title && body.stop_timer !== true) return Response.json({ error: 'title or stop_timer is required' }, { status: 400 });
    const svc = base44.asServiceRole;
    const albums = await svc.entities.OpenHouseAlbum.filter({ access_token: accessToken }, '-created_date', 1);
    const album = albums[0];
    if (!album) return Response.json({ error: 'Album not found' }, { status: 404 });
    const claim = await tourClaimHash(body.claim_token);
    if (!(claim && album.owner_claim === claim) && !(user?.id && album.owner_user_id === user.id)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
    const timing = tourTiming(album);
    const changes = {
      ...(title ? { title } : {}),
      ...(body.stop_timer === true && timing.tour_started_at && !album.tour_stopped_at ? {
        tour_stopped_at: new Date(Math.min(Date.now(), Date.parse(timing.tour_deadline_at))).toISOString(),
      } : {}),
    };
    const updated = Object.keys(changes).length ? await svc.entities.OpenHouseAlbum.update(album.id, changes) : album;
    if (changes.tour_stopped_at) {
      await svc.entities.BuyerLead.updateMany({ last_qr_album_id: album.id }, { $set: { last_activity: changes.tour_stopped_at } });
    }
    return Response.json({ album: {
      id: updated.id, open_house_id: updated.open_house_id, access_token: updated.access_token,
      title: updated.title, ...tourTiming(updated), can_manage_timer: true,
    } });
  } catch (error) {
    return Response.json({ error: error.message || 'Failed to update album' }, { status: 500 });
  }
}