import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const VALID_CATEGORIES = new Set(['bug', 'workflow', 'feature_add', 'feature_remove', 'general']);
const VALID_PORTALS = new Set(['realtor', 'buyer', 'seller', 'public', 'demo']);
const VALID_MEDIA_TYPES = new Set(['image', 'video', 'audio', 'file']);

function pickMediaFields(body: Record<string, unknown>) {
  const mediaUrl = typeof body.media_url === 'string' ? body.media_url.trim() : '';
  if (!mediaUrl) return {};

  const mediaType = typeof body.media_type === 'string' ? body.media_type : 'file';
  if (!VALID_MEDIA_TYPES.has(mediaType)) {
    return { error: 'Invalid media type' as const };
  }

  const fileName = typeof body.file_name === 'string' ? body.file_name.trim() : '';
  const duration =
    typeof body.media_duration_sec === 'number' && Number.isFinite(body.media_duration_sec)
      ? body.media_duration_sec
      : 0;
  const imageUrl =
    typeof body.image_url === 'string' && body.image_url.trim()
      ? body.image_url.trim()
      : mediaType === 'image'
        ? mediaUrl
        : '';

  const fields: Record<string, unknown> = {
    media_url: mediaUrl,
    media_type: mediaType,
    file_name: fileName,
  };
  if (imageUrl) fields.image_url = imageUrl;
  if (mediaType === 'audio' && duration > 0) fields.media_duration_sec = duration;
  return { fields };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    const body = await req.json();

    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const category = body.category as string;
    const portal = body.portal as string;
    const pagePath = typeof body.page_path === 'string' ? body.page_path : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const mediaResult = pickMediaFields(body);

    if ('error' in mediaResult && mediaResult.error) {
      return Response.json({ error: mediaResult.error }, { status: 400 });
    }

    const mediaFields = mediaResult.fields || {};
    const hasMedia = Boolean(mediaFields.media_url);

    if (!message || (!hasMedia && message.length < 1)) {
      return Response.json({ error: 'Message is required' }, { status: 400 });
    }
    if (!VALID_CATEGORIES.has(category)) {
      return Response.json({ error: 'Invalid category' }, { status: 400 });
    }
    if (!VALID_PORTALS.has(portal)) {
      return Response.json({ error: 'Invalid portal' }, { status: 400 });
    }

    const userEmail = (user?.email || body.user_email || '').trim().toLowerCase();
    const rawName = (user?.full_name || body.user_name || '').trim();
    const userName = rawName || (userEmail.includes('@') ? userEmail.split('@')[0] : '') || 'User';

    if (!userEmail) {
      return Response.json({ error: 'Email is required' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const svc = base44.asServiceRole;
    const feedback = await svc.entities.PlatformFeedback.create({
      user_id: user?.id || '',
      user_email: userEmail,
      user_name: userName,
      portal,
      page_path: pagePath,
      category,
      subject: subject || category,
      message,
      ...mediaFields,
      status: 'open',
      has_unread_reply: false,
      last_activity_at: now,
    });

    return Response.json({ feedback, id: feedback?.id });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});
