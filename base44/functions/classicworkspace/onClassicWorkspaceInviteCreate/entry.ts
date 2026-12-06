import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { pickAutomationRecord } from './automationPayload.ts';
import { resolveInviterClassicWorkspaceId } from './classicWorkspaceAccess.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const record = pickAutomationRecord(body);
    if (!record?.id) {
      return Response.json({ error: 'Missing ClassicWorkspaceInvite record' }, { status: 400 });
    }

    if (record.classicworkspace_id) {
      return Response.json({ ok: true, skipped: true, classicworkspace_id: record.classicworkspace_id });
    }

    const svc = base44.asServiceRole;
    const classicworkspaceId = await resolveInviterClassicWorkspaceId(
      svc,
      record.inviter_id as string,
      record.showcase_id as string,
    );

    if (!classicworkspaceId) {
      return Response.json({ ok: true, skipped: true, reason: 'inviter_workspace_not_found' });
    }

    await svc.entities.ClassicWorkspaceInvite.update(record.id as string, { classicworkspace_id: classicworkspaceId });

    return Response.json({ ok: true, classicworkspace_id: classicworkspaceId });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
