import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { normalizeEmail, pickAutomationRecord } from './automationPayload.ts';
import { resolveInviterClassicWorkspaceId } from './classicWorkspaceAccess.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const record = pickAutomationRecord(body);
    if (!record?.id) {
      return Response.json({ error: 'Missing BuyerLead record' }, { status: 400 });
    }

    if (record.classicworkspace_id) {
      return Response.json({ ok: true, skipped: true, classicworkspace_id: record.classicworkspace_id });
    }

    const svc = base44.asServiceRole;
    const email = normalizeEmail(record.email);
    const showcaseId = record.showcase_id as string | undefined;

    if (email && showcaseId) {
      const invites = await svc.entities.ClassicWorkspaceInvite.filter(
        { showcase_id: showcaseId, invitee_email: email },
        '-created_date',
        5,
      );
      let classicworkspaceId = invites.find((i) => i.classicworkspace_id)?.classicworkspace_id as string | undefined;

      if (!classicworkspaceId) {
        const pending = invites[0];
        if (pending?.inviter_id) {
          classicworkspaceId = await resolveInviterClassicWorkspaceId(
            svc,
            pending.inviter_id as string,
            showcaseId,
          ) ?? undefined;
        }
      }

      if (classicworkspaceId) {
        await svc.entities.BuyerLead.update(record.id as string, { classicworkspace_id: classicworkspaceId });
        return Response.json({ ok: true, classicworkspace_id: classicworkspaceId, via: 'invite' });
      }
    }

    await svc.entities.BuyerLead.update(record.id as string, {
      classicworkspace_id: record.id,
    });

    return Response.json({ ok: true, classicworkspace_id: record.id, via: 'root' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
