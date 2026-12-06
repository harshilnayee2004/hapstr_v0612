import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import {
  ensurePlatformOwner,
  findTeamMemberByEmail,
  isPlatformAdmin,
  mapMember,
  normalizeEmail,
  PLATFORM_ADMIN_EMAIL,
} from './adminAuth.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const svc = base44.asServiceRole;
    await ensurePlatformOwner(svc);

    // Platform owners (PLATFORM_ADMIN_EMAILS) — not owner-email-only.
    if (isPlatformAdmin(user)) {
      const owner = await findTeamMemberByEmail(svc, PLATFORM_ADMIN_EMAIL);
      if (owner?.id) {
        try {
          await svc.entities.AdminTeamMember.update(owner.id, {
            last_active_at: new Date().toISOString(),
            status: owner.status === 'invited' ? 'active' : owner.status,
            user_id: user.id || owner.user_id || '',
          });
        } catch {
          /* ignore */
        }
      }
      return Response.json({
        allowed: true,
        accessRole: 'owner',
        member: mapMember(owner),
        canManage: true,
      });
    }

    const member = await findTeamMemberByEmail(svc, user.email || '');
    if (!member || member.status === 'deleted' || member.status === 'suspended') {
      return Response.json({
        allowed: false,
        accessRole: null,
        member: null,
        canManage: false,
      });
    }

    if (member.status === 'active') {
      try {
        await svc.entities.AdminTeamMember.update(member.id, {
          last_active_at: new Date().toISOString(),
          user_id: user.id || member.user_id || '',
        });
      } catch {
        /* ignore */
      }
    }

    return Response.json({
      allowed: member.status === 'active' || member.status === 'invited',
      accessRole: member.access_role || 'view',
      member: mapMember(member),
      canManage: member.status === 'active' && member.access_role === 'owner',
      needsAccept: member.status === 'invited',
    });
  } catch (error) {
    return Response.json({ error: error?.message || 'Failed to resolve admin access' }, { status: 500 });
  }
});