import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user?.id) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { feedback_id: feedbackId } = await req.json();
    if (!feedbackId) {
      return Response.json({ error: 'Missing feedback_id' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const rows = await svc.entities.PlatformFeedback.filter({ id: feedbackId }, '-created_date', 1);
    const feedback = rows[0];
    if (!feedback) {
      return Response.json({ error: 'Feedback not found' }, { status: 404 });
    }

    const ownsTicket = feedback.user_id === user.id
      || feedback.user_email?.toLowerCase() === user.email?.toLowerCase();
    if (!ownsTicket) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const updated = await svc.entities.PlatformFeedback.update(feedbackId, {
      has_unread_reply: false,
    });

    return Response.json({ feedback: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
