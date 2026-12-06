import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { tourTiming } from '../../../shared/openHouseTourTiming.ts';

/**
 * Realtor analytics: BuyerLead + ClassicWorkspaceInvite rows for the caller's
 * listings. Buyer activity is written by the *buyer* (created_by_id = buyer),
 * so the realtor portal must join via Showcase ownership → showcase_id, not
 * created_by_id on the lead.
 */
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const svc = base44.asServiceRole;

    const ownedShowcases = await svc.entities.Showcase.filter(
      { created_by_id: user.id },
      '-created_date',
      200,
    );
    const ownedIds = new Set(
      (Array.isArray(ownedShowcases) ? ownedShowcases : [])
        .map((s) => String(s?.id || ''))
        .filter(Boolean),
    );

    let showcaseIds = [...ownedIds];
    if (Array.isArray(body.showcase_ids) && body.showcase_ids.length > 0) {
      showcaseIds = body.showcase_ids.map(String).filter((id) => ownedIds.has(id));
    }

    if (showcaseIds.length === 0) {
      return Response.json({ leads: [], invites: [], showcase_ids: [] });
    }

    const leadBatches = await Promise.all(
      showcaseIds.map((id) =>
        svc.entities.BuyerLead.filter({ showcase_id: id }, '-created_date', 200).catch(() => []),
      ),
    );
    const inviteBatches = await Promise.all(
      showcaseIds.map((id) =>
        svc.entities.ClassicWorkspaceInvite.filter({ showcase_id: id }, '-created_date', 500).catch(() => []),
      ),
    );

    const leadsById = new Map();
    for (const batch of leadBatches) {
      for (const lead of Array.isArray(batch) ? batch : []) {
        if (lead?.id) leadsById.set(String(lead.id), lead);
      }
    }

    const invitesById = new Map();
    for (const batch of inviteBatches) {
      for (const invite of Array.isArray(batch) ? batch : []) {
        if (invite?.id) invitesById.set(String(invite.id), invite);
      }
    }

    const leads = [...leadsById.values()];
    const albumIds = [...new Set(leads.map(lead => lead.last_qr_album_id).filter(Boolean))];
    const albumsById = new Map();
    let cursor;
    if (albumIds.length) {
      do {
        const page = await svc.entities.OpenHouseAlbum.filter({ id: { $in: albumIds } }, { limit: 200, ...(cursor ? { cursor } : {}) });
        for (const album of page.items) albumsById.set(album.id, album);
        cursor = page.has_more ? page.next_cursor : null;
      } while (cursor);
    }
    return Response.json({
      leads: leads.map(lead => {
        const album = albumsById.get(lead.last_qr_album_id);
        return album ? { ...lead, last_qr_scan_at: album.tour_started_at || album.created_date, ...tourTiming(album) } : lead;
      }),
      invites: [...invitesById.values()],
      showcase_ids: showcaseIds,
    });
  } catch (error) {
    return Response.json(
      { error: error?.message || 'Failed to list listing buyers' },
      { status: 500 },
    );
  }
}