import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import {
  accessSummary,
  resolveClassicWorkspaceAccess,
} from './classicWorkspaceAccess.ts';

const PIN_FIELDS = [
  'pin_x',
  'pin_y',
  'pin_z',
  'pin_context',
  'pin_lat',
  'pin_lng',
  // Photo pins need their photo id + (0–1) coordinates to actually render on
  // the listing photo. Without these, a saved "photo pin" is just a generic
  // comment with no spatial anchor.
  'photo_id',
  'pin_photo_x',
  'pin_photo_y',
  // Voice / media attachments: without preserving media_url, the recorded
  // voice note the user sent cannot be played back later.
  'media_url',
  'media_type',
  'file_name',
  'media_duration_sec',
] as const;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user?.id) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const showcaseId = body.showcase_id as string | undefined;
    const content = typeof body.content === 'string' ? body.content.trim() : '';

    if (!showcaseId) {
      return Response.json({ error: 'Missing showcase_id' }, { status: 400 });
    }
    if (!content) {
      return Response.json({ error: 'Missing content' }, { status: 400 });
    }

    const access = await resolveClassicWorkspaceAccess(base44, user, showcaseId);
    if (!access) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }
    // Listing owners get owner-analytics access (read-only across buyers'
    // threads), but they can still drop their own notes/pins and reply inside a
    // buyer's thread.
    const canPost = access.canParticipate || (access.isListingOwner && access.canReadAnalytics);
    if (!canPost || !access.classicworkspaceId) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Effective workspace scope. Defaults to the caller's own workspace, but a
    // listing owner replying inside a buyer's thread adopts that thread's id so
    // the buyer (and their family) actually sees the reply.
    let effectiveWorkspaceId = access.classicworkspaceId;

    const svc = base44.asServiceRole;

    if (body.parent_id) {
      const parents = await svc.entities.ClassicWorkspaceComment.filter(
        { id: body.parent_id, showcase_id: showcaseId },
        '-created_date',
        1,
      );
      const parent = parents[0];
      if (!parent) {
        return Response.json({ error: 'Parent comment not found' }, { status: 404 });
      }
      if (access.canParticipate) {
        // Participants are scoped to their own workspace thread — cross-thread
        // replies would leak family conversations across households.
        if (parent.classicworkspace_id && parent.classicworkspace_id !== access.classicworkspaceId) {
          return Response.json({ error: 'Forbidden' }, { status: 403 });
        }
      } else if (parent.classicworkspace_id) {
        // Listing owner (analytics-only) replying inside a buyer's thread: scope
        // the reply to that thread so the household sees the realtor's response.
        effectiveWorkspaceId = parent.classicworkspace_id as string;
      }
    }

    const payload: Record<string, unknown> = {
      showcase_id: showcaseId,
      classicworkspace_id: effectiveWorkspaceId,
      author_id: user.id,
      author_name: user.full_name || user.email || 'User',
      author_role: body.author_role || '',
      content,
      type: body.type === 'note' ? 'note' : 'comment',
      attachment: body.attachment || 'general',
      channel: access.role === 'owner_analytics'
        ? 'realtor'
        : (body.channel === 'private' || body.channel === 'realtor' ? body.channel : 'family'),
      parent_id: body.parent_id || null,
      mentions: Array.isArray(body.mentions) ? body.mentions : [],
      image_url: body.image_url || '',
    };

    for (const field of PIN_FIELDS) {
      if (body[field] !== undefined && body[field] !== null) {
        payload[field] = body[field];
      }
    }

    const comment = await svc.entities.ClassicWorkspaceComment.create(payload);

    return Response.json({
      comment,
      access: accessSummary(access),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});