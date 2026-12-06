import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import {
  accessSummary,
  resolveClassicWorkspaceAccess,
} from './classicWorkspaceAccess.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const showcaseId = body.showcase_id as string | undefined;
    if (!showcaseId) {
      return Response.json({ error: 'Missing showcase_id' }, { status: 400 });
    }

    const access = await resolveClassicWorkspaceAccess(base44, user, showcaseId);
    if (!access) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const svc = base44.asServiceRole;
    const query: Record<string, unknown> = { showcase_id: showcaseId };

    if (body.attachment) query.attachment = body.attachment;

    // Channel filtering. Participants may request a specific channel.
    // Listing owners (owner_analytics) see family + realtor threads for
    // buyer notes / photo pins / shares signals — private notes stay out.
    let channel: string | null = null;
    const ownerAnalytics = access.role === 'owner_analytics' || (
      access.canReadAnalytics && !access.canParticipate
    );
    if (
      !ownerAnalytics &&
      typeof body.channel === 'string' &&
      ['private', 'family', 'realtor'].includes(body.channel)
    ) {
      channel = body.channel;
    }
    if (channel) query.channel = channel;

    if (access.canParticipate) {
      if (!access.classicworkspaceId) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
      query.classicworkspace_id = access.classicworkspaceId;
    } else if (access.canReadAnalytics) {
      if (body.classicworkspace_id) query.classicworkspace_id = body.classicworkspace_id;
    } else {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const sort = typeof body.sort === 'string' ? body.sort : 'created_date';
    const limit = Math.min(Math.max(Number(body.limit) || 200, 1), 500);

    let comments = await svc.entities.ClassicWorkspaceComment.filter(query, sort, limit);
    if (ownerAnalytics) {
      comments = (Array.isArray(comments) ? comments : []).filter((c) => {
        const ch = (c?.channel as string) || 'family';
        return ch === 'family' || ch === 'realtor';
      });
    }

    return Response.json({
      comments,
      access: accessSummary(access),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});