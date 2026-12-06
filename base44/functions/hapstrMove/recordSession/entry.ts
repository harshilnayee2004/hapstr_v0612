import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const sessionId = body.session_id;
    if (!sessionId) return Response.json({ error: 'session_id required' }, { status: 400 });

    const existing = await base44.asServiceRole.entities.HapstrMoveSession.filter({ session_id: sessionId });
    const now = new Date().toISOString();

    if (existing && existing.length > 0) {
      const updated = await base44.asServiceRole.entities.HapstrMoveSession.update(existing[0].id, { ...body });
      return Response.json({ ok: true, session: updated });
    }

    const created = await base44.asServiceRole.entities.HapstrMoveSession.create({ ...body, created_at: now });
    return Response.json({ ok: true, session: created });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}