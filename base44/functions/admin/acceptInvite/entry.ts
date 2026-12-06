import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import {
  mapMember,
  normalizeEmail,
} from './adminAuth.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!token) {
      return Response.json({ error: 'Invite token is required' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const rows = await svc.entities.AdminTeamMember.filter({ invite_token: token }, '-created_date', 5);
    const member = (rows || []).find((m: { status?: string }) => m.status !== 'deleted');
    if (!member) {
      return Response.json({ error: 'Invite not found or already used' }, { status: 404 });
    }

    const userEmail = normalizeEmail(user.email);
    if (normalizeEmail(member.email) !== userEmail) {
      return Response.json({
        error: `Sign in with ${member.email} to accept this invite`,
      }, { status: 403 });
    }

    const now = new Date().toISOString();
    const updated = await svc.entities.AdminTeamMember.update(member.id, {
      status: 'active',
      accepted_at: now,
      last_active_at: now,
      user_id: user.id || '',
      invite_token: '',
      name: member.name || user.full_name || userEmail.split('@')[0],
    });

    // Best-effort promote Base44 role so AdminRoute recognizes the account.
    try {
      if (user.role !== 'admin' && typeof svc.users?.update === 'function') {
        await svc.users.update(user.id, { role: 'admin' });
      }
    } catch {
      /* ignore */
    }

    return Response.json({ member: mapMember(updated) });
  } catch (error) {
    return Response.json({ error: error?.message || 'Failed to accept invite' }, { status: 500 });
  }
});