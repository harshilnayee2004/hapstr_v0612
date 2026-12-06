import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

/**
 * On-demand AI interpretation of a buyer's PRIVATE open-house tour.
 *
 * Privacy model: the realtor never sees the buyer's photos/videos/notes.
 * This function runs as the service role (bypassing OpenHousePhoto RLS),
 * reads the buyer's private album, sends the images + note text + capture
 * timeline to a vision-capable LLM, and stores a WORD-ONLY summary on the
 * BuyerLead (which the realtor CAN read). The raw media stays private.
 *
 * Authorization: the caller must own the showcase the lead belongs to.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const leadId = typeof body?.buyer_lead_id === 'string' ? body.buyer_lead_id.trim() : '';
    if (!leadId) {
      return Response.json({ error: 'buyer_lead_id is required' }, { status: 400 });
    }

    const svc = base44.asServiceRole;

    // 1. Load the buyer lead (created by the buyer, so created_by_id = buyer user id).
    let lead = null;
    try {
      const leads = await svc.entities.BuyerLead.filter({ id: leadId }, '-created_date', 1);
      lead = leads?.[0] || null;
    } catch {
      // filter() throws on an invalid/nonexistent id
    }
    if (!lead) {
      return Response.json({ error: 'Buyer lead not found' }, { status: 404 });
    }
    if (!lead.showcase_id) {
      return Response.json({ error: 'This buyer is not linked to a listing yet' }, { status: 400 });
    }

    // 2. Authorization: caller must own the showcase.
    const showcases = await svc.entities.Showcase.filter({ id: lead.showcase_id }, '-created_date', 1);
    const showcase = showcases?.[0];
    if (!showcase || showcase.created_by_id !== user.id) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // 3. Find the buyer's private album for this listing.
    //    OpenHouseAlbum.owner_user_id matches the buyer's user id (lead.created_by_id).
    const openHouses = await svc.entities.OpenHouse.filter({ showcase_id: lead.showcase_id }, '-created_date', 20);
    let album = null;
    for (const oh of openHouses || []) {
      if (!oh.id) continue;
      const albums = await svc.entities.OpenHouseAlbum.filter({ open_house_id: oh.id }, '-created_date', 20);
      const owned = (albums || []).find((a) => a.owner_user_id && a.owner_user_id === lead.created_by_id);
      if (owned) {
        album = owned;
        break;
      }
    }
    if (!album) {
      return Response.json({
        error: 'No private tour album found for this buyer yet. The buyer needs to start a tour and capture photos or notes first.',
      }, { status: 404 });
    }

    // 4. Load the private photos/notes (oldest first for timeline).
    const photos = await svc.entities.OpenHousePhoto.filter(
      { album_id: album.id, visibility: 'private' },
      'created_date',
      200,
    );

    // 5. Resolve signed URLs for vision + collect note text + timeline.
    const imageUrls = [];
    const noteTexts = [];
    const timeline = [];
    for (const photo of photos || []) {
      const isVideo = photo.media_type === 'video';
      if (photo.image_url && !isVideo) {
        let displayUrl = photo.image_url;
        if (photo.file_uri) {
          try {
            const signed = await svc.integrations.Core.CreateFileSignedUrl({
              file_uri: photo.file_uri,
              expires_in: 3600,
            });
            if (signed?.signed_url) displayUrl = signed.signed_url;
          } catch {
            // fall back to public image_url
          }
        }
        if (displayUrl) imageUrls.push(displayUrl);
        timeline.push({ type: 'photo', at: photo.created_date || '', caption: photo.caption || '' });
      } else if (isVideo) {
        timeline.push({ type: 'video', at: photo.created_date || '', caption: photo.caption || '' });
      } else if (photo.caption) {
        noteTexts.push(photo.caption);
        timeline.push({ type: 'note', at: photo.created_date || '', text: photo.caption });
      }
    }

    if (!imageUrls.length && !noteTexts.length) {
      return Response.json({
        error: 'This buyer has not captured any photos or notes on this tour yet.',
      }, { status: 404 });
    }

    // Cap vision inputs to keep the call fast and credit-light.
    const visionUrls = imageUrls.slice(0, 12);

    // 6. Build the prompt (vision + notes + time).
    const notesBlock = noteTexts.length
      ? noteTexts.map((n, i) => `Note ${i + 1}: "${n}"`).join('\n')
      : '(no text notes)';
    const timelineBlock = timeline.length
      ? timeline.map((t) => `${t.at || '?'} — ${t.type}: ${t.text || t.caption || ''}`).join('\n')
      : '(no timeline)';
    const existingRoom = lead.room_engagement ? JSON.stringify(lead.room_engagement) : '{}';

    const prompt = [
      'You are a real-estate assistant. A buyer toured a home and captured private photos, videos, and notes.',
      'Interpret the tour for the listing agent IN WORDS ONLY.',
      'Look at the attached photos to identify rooms and subjects (e.g. a kitchen sink, a countertop, a closet).',
      'Read the buyer notes. Use the capture timeline (timestamps imply time spent in each area).',
      '',
      'Produce:',
      '- summary: a short narrative (2-4 sentences) describing what the buyer focused on, the time spent per area, and notable impressions. Example tone: "Spent the most time in the kitchen; took a close-up of the sink and seemed to have a negative impression of it."',
      '- room_engagement: estimated seconds per room (only rooms with evidence from photos/notes/timeline).',
      '- key_priorities: 2-4 short phrases of what the buyer cares about most.',
      '- concerns: 2-4 short phrases of worries or negative impressions.',
      '',
      'Buyer notes:',
      notesBlock,
      '',
      'Capture timeline (oldest first):',
      timelineBlock,
      '',
      'Existing room engagement signals (seconds): ' + existingRoom,
      '',
      'Return JSON only.',
    ].join('\n');

    const response_json_schema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        room_engagement: {
          type: 'object',
          properties: {
            kitchen: { type: 'number' },
            living_room: { type: 'number' },
            master_bedroom: { type: 'number' },
            bedrooms: { type: 'number' },
            bathrooms: { type: 'number' },
            garage: { type: 'number' },
            garden: { type: 'number' },
            home_office: { type: 'number' },
            balcony: { type: 'number' },
          },
        },
        key_priorities: { type: 'array', items: { type: 'string' } },
        concerns: { type: 'array', items: { type: 'string' } },
      },
      required: ['summary', 'key_priorities', 'concerns'],
    };

    // 7. Run the vision + text interpretation.
    const llmRes = await svc.integrations.Core.InvokeLLM({
      prompt,
      file_urls: visionUrls,
      response_json_schema,
    });
    const interpretation = llmRes?.data || llmRes || {};

    const summary = typeof interpretation.summary === 'string' ? interpretation.summary : '';
    const prioritiesArr = Array.isArray(interpretation.key_priorities) ? interpretation.key_priorities.filter(Boolean) : [];
    const concernsArr = Array.isArray(interpretation.concerns) ? interpretation.concerns.filter(Boolean) : [];
    const priorities = prioritiesArr.join(', ');
    const concerns = concernsArr.join(', ');
    const roomEngagement = interpretation.room_engagement && typeof interpretation.room_engagement === 'object'
      ? interpretation.room_engagement
      : null;

    // 8. Persist the word-only summary on the lead (realtor-readable).
    const now = new Date().toISOString();
    const updatePayload = {
      ai_tour_summary: summary,
      ai_tour_interpreted_at: now,
      ai_key_priorities: priorities || lead.ai_key_priorities || '',
      ai_concerns: concerns || lead.ai_concerns || '',
    };
    if (roomEngagement) {
      updatePayload.room_engagement = { ...(lead.room_engagement || {}), ...roomEngagement };
    }
    await svc.entities.BuyerLead.update(lead.id, updatePayload);

    return Response.json({
      summary,
      key_priorities: prioritiesArr,
      concerns: concernsArr,
      room_engagement: updatePayload.room_engagement || null,
      interpreted_at: now,
      photo_count: imageUrls.length,
      note_count: noteTexts.length,
    });
  } catch (error) {
    return Response.json(
      { error: (error as Error)?.message || 'Failed to interpret buyer tour' },
      { status: 500 },
    );
  }
});