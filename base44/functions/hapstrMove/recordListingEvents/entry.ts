import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const events = Array.isArray(body.events) ? body.events : [body];
    if (!events.length) return Response.json({ ok: true, created: 0 });

    const records = events.map((e) => ({
      session_id: e.session_id,
      listing_id: e.listing_id,
      event_type: e.event_type,
      position: e.position,
      timestamp: e.timestamp || new Date().toISOString(),
      selected_strategies: e.selected_strategies || [],
    }));

    const created = await base44.asServiceRole.entities.HapstrMoveListingEvent.bulkCreate(records);
    return Response.json({ ok: true, created: created.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}