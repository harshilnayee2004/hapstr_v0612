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
    const replyId = body.reply_id as string | undefined;
    const content = typeof body.content === 'string' ? body.content.trim() : '';

    if (!replyId) {
      return Response.json({ error: 'Missing reply_id' }, { status: 400 });
    }
    if (!content) {
      return Response.json({ error: 'Reply content is required' }, { status: 400 });
    }

    const rows = await svc.entities.PlatformFeedbackReply.filter({ id: replyId }, '-created_date', 1);
    const reply = rows[0];
    if (!reply) {
      return Response.json({ error: 'Reply not found' }, { status: 404 });
    }
    if (reply.status !== 'pending_approval') {
      return Response.json({ error: 'Only pending AI drafts can be approved' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const updated = await svc.entities.PlatformFeedbackReply.update(replyId, {
      content,
      status: 'sent',
      sent_at: now,
    });

    const feedbackId = reply.feedback_id as string;
    await svc.entities.PlatformFeedback.update(feedbackId, {
      has_unread_reply: true,
      last_activity_at: now,
    });

    return Response.json({ reply: updated });
  } catch (error) {
    const message = error?.message || 'Request failed';
    return Response.json({ error: message }, { status: feedbackAdminErrorStatus(message) });
  }
});
