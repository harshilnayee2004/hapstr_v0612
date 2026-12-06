import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import {
  assertAccessRole,
  findTeamMemberByEmail,
  frontendOrigin,
  mapMember,
  normalizeEmail,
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
    const email = normalizeEmail(body.email);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const accessRole = (body.accessRole || body.access_role || 'view') as string;
    assertAccessRole(accessRole);

    if (!email || !email.includes('@')) {
      return Response.json({ error: 'A valid email is required' }, { status: 400 });
    }

    const existing = await findTeamMemberByEmail(svc, email);
    if (existing) {
      return Response.json({ error: 'This email is already on the admin team' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const inviteToken = crypto.randomUUID().replace(/-/g, '');
    const member = await svc.entities.AdminTeamMember.create({
      email,
      name: name || email.split('@')[0],
      access_role: accessRole,
      status: 'invited',
      invite_token: inviteToken,
      invited_by_id: user.id || '',
      invited_by_email: normalizeEmail(user.email),
      invited_at: now,
    });

    const origin = frontendOrigin(req);
    const inviteLink = `${origin}/admin/accept-invite?token=${inviteToken}`;
    const roleLabel = accessRole === 'view' ? 'View' : accessRole === 'editor' ? 'Editor' : 'Owner';

    await base44.integrations.Core.SendEmail({
      to: email,
      subject: "You're invited to the HapSTR Admin Panel",
      from_name: 'HapSTR',
      body: [
        `Hi ${member.name || 'there'},`,
        '',
        `You've been invited to the HapSTR Admin Panel as ${roleLabel}.`,
        '',
        '1) Sign in (or register) with this email address:',
        `   ${email}`,
        '',
        '2) Then open this invite link to activate access:',
        `   ${inviteLink}`,
        '',
        'If you did not expect this invite, you can ignore this email.',
        '',
        '— HapSTR',
      ].join('\n'),
    });

    // Grant Base44 platform admin role when possible so /admin route works after accept.
    try {
      if (typeof svc.users?.inviteUser === 'function') {
        await svc.users.inviteUser(email, 'admin');
      } else if (typeof base44.users?.inviteUser === 'function') {
        await base44.users.inviteUser(email, 'admin');
      } else if (typeof base44.auth?.inviteUser === 'function') {
        await base44.auth.inviteUser(email, 'admin');
      }
    } catch {
      // Custom SendEmail invite is enough; platform invite is best-effort.
    }

    return Response.json({ member: mapMember(member), invite_link: inviteLink });
  } catch (error) {
    const message = error?.message || 'Failed to invite admin';
    const status = message === 'Unauthorized'
      ? 401
      : message.includes('Owner') || message.includes('Admin access') || message.includes('Accept your')
        ? 403
        : 500;
    return Response.json({ error: message }, { status });
  }
});