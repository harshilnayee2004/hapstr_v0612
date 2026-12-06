import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { feedbackAdminErrorStatus, requireFeedbackAdmin } from './adminAuth.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    await requireFeedbackAdmin(user, svc);

    const { feedback_id: feedbackId } = await req.json();
    if (!feedbackId) {
      return Response.json({ error: 'Missing feedback_id' }, { status: 400 });
    }

    const rows = await svc.entities.PlatformFeedback.filter({ id: feedbackId }, '-created_date', 1);
    const feedback = rows[0];
    if (!feedback) {
      return Response.json({ error: 'Feedback not found' }, { status: 404 });
    }

    const replies = await svc.entities.PlatformFeedbackReply.filter(
      { feedback_id: feedbackId },
      'created_date',
      50,
    );

    const thread = replies
      .filter((reply) => reply.status === 'sent')
      .map((reply) => `${reply.sender_role}: ${reply.content}`)
      .join('\n');

    const attachmentLine = feedback.media_url
      ? `- Attachment: ${feedback.media_type || 'file'}${feedback.file_name ? ` (${feedback.file_name})` : ''} — ${feedback.media_url}`
      : '- Attachment: none';

    const prompt = `You are a helpful Hapstr platform support assistant drafting a reply for an admin to review before sending.

USER FEEDBACK:
- Name: ${feedback.user_name || 'User'}
- Portal: ${feedback.portal}
- Page: ${feedback.page_path || 'unknown'}
- Category: ${feedback.category}
- Subject: ${feedback.subject || '(none)'}
- Message: ${feedback.message}
${attachmentLine}

${thread ? `PREVIOUS REPLIES:\n${thread}\n` : ''}

Write a clear, professional, and empathetic reply (under 180 words). If it's a bug, acknowledge and ask for steps to reproduce if missing. If the user attached a screenshot or file, acknowledge it. If workflow/feature request, explain next steps or ask a clarifying question. Do not promise specific ship dates. Sign off as "The Hapstr Team". Return only the reply text.`;

    const draft = await base44.integrations.Core.InvokeLLM({ prompt });
    const content = typeof draft === 'string' ? draft.trim() : String(draft || '').trim();
    if (!content) {
      return Response.json({ error: 'AI returned an empty draft' }, { status: 500 });
    }

    const reply = await svc.entities.PlatformFeedbackReply.create({
      feedback_id: feedbackId,
      sender_role: 'ai',
      content,
      status: 'pending_approval',
      created_by_id: user.id,
    });

    await svc.entities.PlatformFeedback.update(feedbackId, {
      status: feedback.status === 'open' ? 'in_progress' : feedback.status,
      last_activity_at: new Date().toISOString(),
    });

    return Response.json({ reply });
  } catch (error) {
    const message = error?.message || 'Request failed';
    return Response.json({ error: message }, { status: feedbackAdminErrorStatus(message) });
  }
});
