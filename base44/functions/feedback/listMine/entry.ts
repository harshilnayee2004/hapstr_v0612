import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { listMineFeedback, listMineReplies } from './feedbackQuery.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user?.id) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    const feedback = await listMineFeedback(svc, user.id, user.email);

    const feedbackIds = feedback.map((row) => row.id as string);
    const allReplies = feedbackIds.length > 0 ? await listMineReplies(svc) : [];

    const repliesByFeedback = new Map<string, unknown[]>();
    for (const reply of allReplies) {
      const fid = reply.feedback_id as string;
      if (!feedbackIds.includes(fid)) continue;
      if (reply.status !== 'sent') continue;
      if (!repliesByFeedback.has(fid)) repliesByFeedback.set(fid, []);
      repliesByFeedback.get(fid)!.push(reply);
    }

    const enriched = feedback.map((row) => ({
      ...row,
      replies: (repliesByFeedback.get(row.id as string) || [])
        .sort((a, b) => new Date(a.created_date as string).getTime() - new Date(b.created_date as string).getTime()),
    }));

    enriched.sort((a, b) => {
      const ta = Date.parse(a.last_activity_at || a.created_date || '') || 0;
      const tb = Date.parse(b.last_activity_at || b.created_date || '') || 0;
      return tb - ta;
    });

    const unreadCount = enriched.filter((row) => row.has_unread_reply).length;

    return Response.json({ feedback: enriched, unread_count: unreadCount });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
