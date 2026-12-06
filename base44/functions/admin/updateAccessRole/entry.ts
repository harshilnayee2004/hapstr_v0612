import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import {
  assertAccessRole,
  listActiveTeam,
  mapMember,
  requireTeamOwner,
} from './adminAuth.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    await requireTeamOwner(user, svc);

    const body = await req.json();
    const id = body.id as string;
    const accessRole = (body.accessRole || body.access_role) as string;
    if (!id) return Response.json({ error: 'Missing id' }, { status: 400 });
    assertAccessRole(accessRole);

    const rows = await svc.entities.AdminTeamMember.filter({ id }, '-created_date', 1);
    const member = rows?.[0];
    if (!member || member.status === 'deleted') {
      return Response.json({ error: 'Admin member not found' }, { status: 404 });
    }

    const team = await listActiveTeam(svc);
    const ownerCount = team.filter((m: { access_role?: string }) => m.access_role === 'owner').length;
    if (member.access_role === 'owner' && accessRole !== 'owner' && ownerCount <= 1) {
      return Response.json({ error: 'Keep at least one owner on the admin team' }, { status: 400 });
    }

    const updated = await svc.entities.AdminTeamMember.update(id, {
      access_role: accessRole,
    });

    return Response.json({ member: mapMember(updated) });
  } catch (error) {
    const message = error?.message || 'Failed to update access role';
    const status = message === 'Unauthorized'
      ? 401
      : message.includes('Owner') || message.includes('Admin access') || message.includes('Accept your')
        ? 403
        : 500;
    return Response.json({ error: message }, { status });
  }
});