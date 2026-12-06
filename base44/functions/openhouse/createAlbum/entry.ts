import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { hashClaimToken, isValidClaimToken } from './guestClaim.ts';
import { recordQrVisitor } from './recordQrVisitor.ts';
import { MAX_CLAIM_ROWS, planClaim } from './claimOwnership.js';

function mintAccessToken(): string {
  return crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}

function ownsPhoto(
  photo: { owner_claim?: string; contributor_claim?: string; owner_user_id?: string },
  ownerClaim: string | null,
  ownerUserId: string | null,
) {
  if (ownerClaim && (photo.owner_claim === ownerClaim || photo.contributor_claim === ownerClaim)) return true;
  if (ownerUserId && photo.owner_user_id === ownerUserId) return true;
  return false;
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json();
    const openHouseId = typeof body?.open_house_id === 'string' ? body.open_house_id.trim() : '';
    const claimToken = body?.claim_token;
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 120) : 'My private album';
    const forceNew = Boolean(body?.force_new);

    if (!isValidClaimToken(claimToken) && !user?.id) {
      return Response.json({ error: 'claim_token or authentication is required' }, { status: 400 });
    }

    const svc = base44.asServiceRole;

    // Explicit, idempotent "claim" step after sign-in: link this guest token's folders and
    // their photos/notes to the signed-in account. Only fills an empty owner_user_id.
    if (body.claim === true) {
      if (!user?.id) return Response.json({ error: 'Authentication required' }, { status: 401 });
      if (!isValidClaimToken(claimToken)) return Response.json({ error: 'Valid claim_token is required' }, { status: 400 });
      const claimHash = await hashClaimToken(claimToken);
      const [albums, ownedPhotos, contributedPhotos] = await Promise.all([
        svc.entities.OpenHouseAlbum.filter({ owner_claim: claimHash }, '-created_date', MAX_CLAIM_ROWS),
        svc.entities.OpenHousePhoto.filter({ owner_claim: claimHash }, '-created_date', MAX_CLAIM_ROWS),
        svc.entities.OpenHousePhoto.filter({ contributor_claim: claimHash }, '-created_date', MAX_CLAIM_ROWS),
      ]);
      const plan = planClaim({
        albums: albums || [], photos: [...(ownedPhotos || []), ...(contributedPhotos || [])],
        ownerClaim: claimHash, userId: user.id,
      });
      let albumsLinked = 0;
      let photosLinked = 0;
      for (const { id, patch } of plan.albumUpdates) {
        try { await svc.entities.OpenHouseAlbum.update(id, patch); albumsLinked += 1; } catch { /* best-effort */ }
      }
      for (const { id, patch } of plan.photoUpdates) {
        try { await svc.entities.OpenHousePhoto.update(id, patch); photosLinked += 1; } catch { /* best-effort */ }
      }
      return Response.json({
        ok: true, albums_linked: albumsLinked, photos_linked: photosLinked,
        albums_pending: plan.albumUpdates.length - albumsLinked, photos_pending: plan.photoUpdates.length - photosLinked,
      });
    }

    if (body.list_only === true) {
      const owners = [];
      if (user?.id) owners.push({ owner_user_id: user.id });
      if (isValidClaimToken(claimToken)) owners.push({ owner_claim: await hashClaimToken(claimToken) });
      const page = await svc.entities.OpenHouseAlbum.filter({ $or: owners }, {
        sort: '-created_date', limit: 100, ...(body.cursor ? { cursor: body.cursor } : {}),
      });
      const ids = page.items.map((item) => item.id);
      const houseIds = [...new Set(page.items.map((item) => item.open_house_id))];
      const [houses, counts] = ids.length ? await Promise.all([
        svc.entities.OpenHouse.filter({ id: { $in: houseIds } }, '-created_date', 100),
        svc.entities.OpenHousePhoto.aggregate({ query: { album_id: { $in: ids } }, groupBy: ['album_id', 'media_type'] }),
      ]) : [[], { rows: [] }];
      return Response.json({
        albums: page.items.map((item) => {
          const house = houses.find((row) => row.id === item.open_house_id);
          const rows = counts.rows.filter((row) => row.album_id === item.id);
          return { id: item.id, open_house_id: item.open_house_id, access_token: item.access_token,
            title: item.title, created_date: item.created_date, open_house_token: house?.share_token,
            showcase_id: house?.showcase_id,
            photo_count: rows.filter((row) => row.media_type === 'image').reduce((sum, row) => sum + row.count, 0),
            video_count: rows.filter((row) => row.media_type === 'video').reduce((sum, row) => sum + row.count, 0) };
        }),
        next_cursor: page.next_cursor, has_more: page.has_more,
      });
    }
    if (!openHouseId) {
      return Response.json({ error: 'open_house_id is required' }, { status: 400 });
    }
    const openHouses = await svc.entities.OpenHouse.filter({ id: openHouseId }, '-created_date', 1);
    const openHouse = openHouses?.[0];
    if (!openHouse) {
      return Response.json({ error: 'Open house not found' }, { status: 404 });
    }

    const ownerClaim = isValidClaimToken(claimToken) ? await hashClaimToken(claimToken) : null;
    const ownerUserId = user?.id || null;

    let album: Record<string, unknown> | null = null;
    if (!forceNew) {
      let albums: Array<Record<string, unknown>> = [];
      if (ownerClaim) {
        albums = await svc.entities.OpenHouseAlbum.filter(
          { open_house_id: openHouseId, owner_claim: ownerClaim },
          '-created_date',
          1,
        );
      }
      if ((!albums || albums.length === 0) && ownerUserId) {
        albums = await svc.entities.OpenHouseAlbum.filter(
          { open_house_id: openHouseId, owner_user_id: ownerUserId },
          '-created_date',
          1,
        );
      }
      album = albums?.[0] || null;
    }

    // Recovery and list enrichment must never recreate a deleted folder.
    if (body.existing_only === true) {
      return Response.json({ album: album ? {
        id: album.id, open_house_id: album.open_house_id,
        access_token: album.access_token, title: album.title,
      } : null });
    }

    if (!album) {
      album = await svc.entities.OpenHouseAlbum.create({
        open_house_id: openHouseId,
        access_token: mintAccessToken(),
        owner_claim: ownerClaim,
        owner_user_id: ownerUserId,
        title: title || 'My private album',
        ...(body.qr_visit === true ? {
          tour_started_at: new Date(Math.min(Date.now(), Math.max(Date.now() - 300000, Number(body.qr_scanned_at) || Date.now()))).toISOString(),
        } : {}),
      });
    }

    if (body.qr_visit === true) {
      await recordQrVisitor(svc, {
        openHouse, album, user, ownerClaim,
        userAgent: req.headers.get('user-agent') || '',
      });
    }

    const publicPhotos = await svc.entities.OpenHousePhoto.filter(
      { open_house_id: openHouseId, visibility: 'public' },
      '-created_date',
      200,
    );

    let privatized = 0;
    const privatizedIds: string[] = [];
    for (const photo of publicPhotos || []) {
      // Realtor-visible copies are public on purpose and must stay readable.
      if (typeof photo.caption === 'string' && photo.caption.startsWith('\u2060')) continue;
      if (!ownsPhoto(photo, ownerClaim, ownerUserId)) continue;
      try {
        await svc.entities.OpenHousePhoto.update(photo.id, {
          visibility: 'private',
          album_id: album.id,
          ...(ownerClaim && !photo.owner_claim ? { owner_claim: ownerClaim } : {}),
          ...(ownerUserId && !photo.owner_user_id ? { owner_user_id: ownerUserId } : {}),
        });
        privatized += 1;
        privatizedIds.push(photo.id);
      } catch {
        // best-effort
      }
    }

    return Response.json({
      album: {
        id: album.id,
        open_house_id: album.open_house_id,
        access_token: album.access_token,
        title: album.title,
      },
      privatized_count: privatized,
      privatized_ids: privatizedIds,
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message || 'Failed to create album' }, { status: 500 });
  }
}