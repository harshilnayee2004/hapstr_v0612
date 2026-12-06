import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import {
  ensurePlatformOwner,
  listActiveTeam,
  mapMember,
  requireTeamAccess,
} from './adminAuth.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    await requireTeamAccess(user, svc);
    await ensurePlatformOwner(svc);

    const members = await listActiveTeam(svc);
    return Response.json({
      members: members.map((m: Record<string, unknown>) => mapMember(m)),
    });
  } catch (error) {
    const message = error?.message || 'Failed to list admin team';
    const status = message === 'Unauthorized' || message.includes('Admin access') || message.includes('Accept your')
      ? (message === 'Unauthorized' ? 401 : 403)
      : 500;
    return Response.json({ error: message }, { status });
  }
});