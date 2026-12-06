import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { normalizeEmail } from './automationPayload.ts';
import {
  accessSummary,
  resolveInviterClassicWorkspaceId,
  resolveClassicWorkspaceAccess,
} from './classicWorkspaceAccess.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user?.id || !user.email) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const inviteToken = body.invite_token as string | undefined;
    if (!inviteToken) {
      return Response.json({ error: 'Missing invite_token' }, { status: 400 });
    }

    const svc = base44.asServiceRole;
    const invites = await svc.entities.ClassicWorkspaceInvite.filter(
      { invite_token: inviteToken },
      '-created_date',
      1,
    );
    const invite = invites[0];
    if (!invite) {
      return Response.json({ error: 'Invite not found' }, { status: 404 });
    }

    const inviteeEmail = normalizeEmail(invite.invitee_email);
    const userEmail = normalizeEmail(user.email);
    const isPendingShareInvite = inviteeEmail.endsWith('@share.pending');
    if (inviteeEmail && userEmail && inviteeEmail !== userEmail && !isPendingShareInvite) {
      return Response.json(
        {
          error: 'This invite was sent to a different email address.',
          expected_email: invite.invitee_email,
        },
        { status: 403 },
      );
    }

    let classicworkspaceId = invite.classicworkspace_id as string | undefined;
    if (!classicworkspaceId) {
      classicworkspaceId = await resolveInviterClassicWorkspaceId(
        svc,
        invite.inviter_id as string,
        invite.showcase_id as string,
      ) ?? undefined;
    }

    const inviteUpdate: Record<string, unknown> = { status: 'accepted' };
    if (classicworkspaceId && !invite.classicworkspace_id) inviteUpdate.classicworkspace_id = classicworkspaceId;
    if (isPendingShareInvite && user.email) inviteUpdate.invitee_email = user.email;
    await svc.entities.ClassicWorkspaceInvite.update(invite.id as string, inviteUpdate);

    if (classicworkspaceId && userEmail) {
      const leads = await svc.entities.BuyerLead.filter(
        {
          showcase_id: invite.showcase_id,
          email: userEmail,
        },
        '-created_date',
        1,
      );
      if (leads[0] && !leads[0].classicworkspace_id) {
        await svc.entities.BuyerLead.update(leads[0].id as string, { classicworkspace_id: classicworkspaceId });
      }
    }

    const access = await resolveClassicWorkspaceAccess(
      base44,
      user,
      invite.showcase_id as string,
    );

    return Response.json({
      classicworkspace_id: classicworkspaceId ?? invite.classicworkspace_id ?? null,
      showcase_id: invite.showcase_id,
      invite_id: invite.id,
      access: access ? accessSummary(access) : null,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
