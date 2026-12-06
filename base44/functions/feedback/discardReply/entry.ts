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
    if (!replyId) {
      return Response.json({ error: 'Missing reply_id' }, { status: 400 });
    }

    const rows = await svc.entities.PlatformFeedbackReply.filter({ id: replyId }, '-created_date', 1);
    const reply = rows[0];
    if (!reply) {
      return Response.json({ error: 'Reply not found' }, { status: 404 });
    }
    if (reply.status !== 'pending_approval') {
      return Response.json({ error: 'Only pending drafts can be discarded' }, { status: 400 });
    }

    await svc.entities.PlatformFeedbackReply.delete(replyId);
    return Response.json({ ok: true });
  } catch (error) {
    const message = error?.message || 'Request failed';
    return Response.json({ error: message }, { status: feedbackAdminErrorStatus(message) });
  }
});
