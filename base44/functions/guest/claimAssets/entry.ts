import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { hashClaimToken, isValidClaimToken, MAX_SHOWCASES_PER_CLAIM } from './guestClaim.ts';

const MAX_ALBUMS_PER_CLAIM = 40;

/**
 * Transfer guest-owned showcases + open-house albums/photos to the authenticated user.
 * Prefer rewriting ownership fields; keep showcase id + share_token and album access_token stable.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user?.id) {
      return Response.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const claimToken = body?.claim_token;
    if (!isValidClaimToken(claimToken)) {
      return Response.json({ error: 'Valid claim_token is required' }, { status: 400 });
    }

    const claimId = await hashClaimToken(claimToken);
    const svc = base44.asServiceRole;
    const showcases = await svc.entities.Showcase.filter(
      { guest_claim_id: claimId },
      '-created_date',
      MAX_SHOWCASES_PER_CLAIM + 1,
    );

    if ((showcases || []).length > MAX_SHOWCASES_PER_CLAIM) {
      return Response.json(
        { error: `Too many guest listings to claim (max ${MAX_SHOWCASES_PER_CLAIM}). Contact support.` },
        { status: 429 },
      );
    }

    const claimedAt = new Date().toISOString();
    const transferred: string[] = [];
    const failed: { id: string; error: string }[] = [];

    for (const showcase of showcases || []) {
      try {
        await svc.entities.Showcase.update(showcase.id, {
          created_by_id: user.id,
          created_by: user.email || null,
          guest_claim_id: null,
          guest_claimed_at: claimedAt,
          is_sample: false,
        });
        transferred.push(showcase.id);
      } catch (err) {
        // Fallback when ownership fields are immutable: copy + retarget share_token.
        try {
          const {
            id: _id,
            created_date: _cd,
            updated_date: _ud,
            created_by: _cb,
            created_by_id: _cbi,
            guest_claim_id: _gci,
            guest_claimed_at: _gca,
            ...rest
          } = showcase;

          const copy = await svc.entities.Showcase.create({
            ...rest,
            created_by_id: user.id,
            created_by: user.email || null,
            guest_claim_id: null,
            guest_claimed_at: claimedAt,
            is_sample: false,
            share_token: showcase.share_token,
          });

          if (copy.id !== showcase.id) {
            const ideas = await svc.entities.DesignIdea.filter(
              { showcase_id: showcase.id },
              '-created_date',
              200,
            ).catch(() => []);
            await Promise.all((ideas || []).map((idea: { id: string }) =>
              svc.entities.DesignIdea.update(idea.id, { showcase_id: copy.id }).catch(() => null)
            ));
            await svc.entities.Showcase.update(showcase.id, {
              guest_claim_id: null,
              guest_claimed_at: claimedAt,
              status: 'archived',
              share_token: `${showcase.share_token || showcase.id}-claimed`,
            }).catch(() => null);
          }

          transferred.push(copy.id);
        } catch (fallbackErr) {
          failed.push({
            id: showcase.id,
            error: (fallbackErr as Error)?.message || (err as Error)?.message || 'transfer failed',
          });
        }
      }
    }

    // Rebind private open-house albums/photos so progress survives login / new devices.
    const albums = await svc.entities.OpenHouseAlbum.filter(
      { owner_claim: claimId },
      '-created_date',
      MAX_ALBUMS_PER_CLAIM + 1,
    ).catch(() => []);

    const claimedAlbums: Array<{
      id: string;
      open_house_id: string;
      access_token: string;
      title?: string;
      open_house_token?: string | null;
    }> = [];
    let albumsClaimed = 0;
    let photosClaimed = 0;

    if ((albums || []).length <= MAX_ALBUMS_PER_CLAIM) {
      for (const album of albums || []) {
        try {
          if (album.owner_user_id !== user.id) {
            await svc.entities.OpenHouseAlbum.update(album.id, {
              owner_user_id: user.id,
            });
          }
          albumsClaimed += 1;

          let openHouseToken: string | null = null;
          if (album.open_house_id) {
            const houses = await svc.entities.OpenHouse.filter(
              { id: album.open_house_id },
              '-created_date',
              1,
            ).catch(() => []);
            openHouseToken = houses?.[0]?.share_token || null;
          }

          claimedAlbums.push({
            id: album.id,
            open_house_id: album.open_house_id,
            access_token: album.access_token,
            title: album.title,
            open_house_token: openHouseToken,
          });
        } catch {
          // best-effort per album
        }
      }

      const photos = await svc.entities.OpenHousePhoto.filter(
        { owner_claim: claimId },
        '-created_date',
        400,
      ).catch(() => []);
      for (const photo of photos || []) {
        if (photo.owner_user_id === user.id) continue;
        try {
          await svc.entities.OpenHousePhoto.update(photo.id, {
            owner_user_id: user.id,
          });
          photosClaimed += 1;
        } catch {
          // best-effort
        }
      }

      // Auto-link QR guest folders to this buyer so host-realtor Message threads appear
      // without an SMS invite (BuyerLead.email ↔ Showcase.created_by_id).
      if (user.email) {
        for (const album of albums || []) {
          try {
            if (!album.open_house_id) continue;
            const houses = await svc.entities.OpenHouse.filter(
              { id: album.open_house_id },
              '-created_date',
              1,
            ).catch(() => []);
            const openHouse = houses?.[0];
            const showcaseId = openHouse?.showcase_id;
            if (!showcaseId) continue;

            const visitorKey = await hashClaimToken(`${showcaseId}:${claimId}`);
            const byKey = await svc.entities.BuyerLead.filter(
              { showcase_id: showcaseId, qr_visitor_key: visitorKey },
              '-created_date',
              1,
            ).catch(() => []);
            const byAlbum = !byKey?.[0] && album.id
              ? await svc.entities.BuyerLead.filter(
                { showcase_id: showcaseId, last_qr_album_id: album.id },
                '-created_date',
                1,
              ).catch(() => [])
              : [];
            const byEmail = await svc.entities.BuyerLead.filter(
              { showcase_id: showcaseId, email: user.email },
              '-created_date',
              1,
            ).catch(() => []);

            const lead = byKey?.[0] || byAlbum?.[0] || byEmail?.[0];
            const showcases = await svc.entities.Showcase.filter({ id: showcaseId }, '-created_date', 1).catch(() => []);
            const showcase = showcases?.[0];
            const now = new Date().toISOString();
            const fields = {
              email: user.email,
              lead_name: user.full_name || user.email,
              last_qr_album_id: album.id,
              qr_visitor_key: visitorKey,
              last_activity: now,
              last_touch_source: 'QR Code',
              property_viewed: showcase?.address || showcase?.title || openHouse?.title || '',
            };
            if (lead) {
              await svc.entities.BuyerLead.update(lead.id, fields);
            } else {
              await svc.entities.BuyerLead.create({
                ...fields,
                showcase_id: showcaseId,
                first_visit_at: now,
                first_touch_source: 'QR Code',
                source: 'QR Code',
                traffic_source: 'qr',
                auth_method: 'Unknown',
                status: 'New',
                purchase_readiness: 'Browsing',
                number_of_visits: 1,
              });
            }
          } catch {
            // best-effort per album
          }
        }
      }
    }

    return Response.json({
      ok: failed.length === 0,
      claim_id: claimId,
      transferred_count: transferred.length,
      transferred_ids: transferred,
      failed,
      user_id: user.id,
      albums_claimed: albumsClaimed,
      photos_claimed: photosClaimed,
      albums: claimedAlbums,
    });
  } catch (error) {
    return Response.json({ error: (error as Error)?.message || 'Failed to claim guest assets' }, { status: 500 });
  }
});
