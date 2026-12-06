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
    const content = typeof body.content === 'string' ? body.content.trim() : '';

    if (!feedbackId) {
      return Response.json({ error: 'Missing feedback_id' }, { status: 400 });
    }
    if (!content) {
      return Response.json({ error: 'Reply content is required' }, { status: 400 });
    }

    const rows = await svc.entities.PlatformFeedback.filter({ id: feedbackId }, '-created_date', 1);
    if (!rows[0]) {
      return Response.json({ error: 'Feedback not found' }, { status: 404 });
    }

    const now = new Date().toISOString();
    const reply = await svc.entities.PlatformFeedbackReply.create({
      feedback_id: feedbackId,
      sender_role: 'admin',
      content,
      status: 'sent',
      created_by_id: user.id,
      sent_at: now,
    });

    await svc.entities.PlatformFeedback.update(feedbackId, {
      status: rows[0].status === 'open' ? 'in_progress' : rows[0].status,
      has_unread_reply: true,
      last_activity_at: now,
    });

    return Response.json({ reply });
  } catch (error) {
    const message = error?.message || 'Request failed';
    return Response.json({ error: message }, { status: feedbackAdminErrorStatus(message) });
  }
});
