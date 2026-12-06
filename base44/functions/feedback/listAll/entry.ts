import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { feedbackAdminErrorStatus, requireFeedbackAdmin } from './adminAuth.ts';
import { listAllFeedback, listAllReplies } from './feedbackQuery.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    await requireFeedbackAdmin(user, svc);

    const body = await req.json().catch(() => ({}));
    const status = body.status as string | undefined;
    const limit = Math.min(Math.max(Number(body.limit) || 200, 1), 500);

    const feedback = await listAllFeedback(svc, status, limit);
    const feedbackIds = feedback.map((row: { id: string }) => row.id as string);
    const replies = feedbackIds.length > 0 ? await listAllReplies(svc) : [];

    const repliesByFeedback = new Map<string, unknown[]>();
    for (const reply of replies) {
      const fid = reply.feedback_id as string;
      if (!feedbackIds.includes(fid)) continue;
      if (!repliesByFeedback.has(fid)) repliesByFeedback.set(fid, []);
      repliesByFeedback.get(fid)!.push(reply);
    }

    const enriched = feedback.map((row: { id: string }) => ({
      ...row,
      replies: (repliesByFeedback.get(row.id as string) || [])
        .sort((a: { created_date?: string }, b: { created_date?: string }) =>
          new Date(a.created_date as string).getTime() - new Date(b.created_date as string).getTime()),
    }));

    enriched.sort((a: { last_activity_at?: string; created_date?: string }, b: { last_activity_at?: string; created_date?: string }) => {
      const ta = Date.parse(a.last_activity_at || a.created_date || '') || 0;
      const tb = Date.parse(b.last_activity_at || b.created_date || '') || 0;
      return tb - ta;
    });

    const pendingAiCount = replies.filter(
      (reply: { status?: string }) => reply.status === 'pending_approval',
    ).length;

    const unreadCount = enriched.filter(
      (row: { status?: string }) => row.status === 'open',
    ).length;

    return Response.json({
      feedback: enriched,
      pending_ai_count: pendingAiCount,
      unread_count: unreadCount,
      total: enriched.length,
    });
  } catch (error) {
    const message = error?.message || 'Failed to load feedback';
    return Response.json({ error: message }, { status: feedbackAdminErrorStatus(message) });
  }
});