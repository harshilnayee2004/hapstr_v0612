import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { feedbackAdminErrorStatus, requireFeedbackAdmin } from './adminAuth.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    await requireFeedbackAdmin(user, svc);

    const body = await req.json();
    const feedbackId = body.feedback_id as string | undefined;
    const status = body.status as string | undefined;

    const validStatuses = new Set(['open', 'in_progress', 'resolved', 'closed']);
    if (!feedbackId || !status || !validStatuses.has(status)) {
      return Response.json({ error: 'Invalid feedback_id or status' }, { status: 400 });
    }

    const updated = await svc.entities.PlatformFeedback.update(feedbackId, {
      status,
      last_activity_at: new Date().toISOString(),
    });

    return Response.json({ feedback: updated });
  } catch (error) {
    const message = error?.message || 'Request failed';
    return Response.json({ error: message }, { status: feedbackAdminErrorStatus(message) });
  }
});
