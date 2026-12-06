import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

async function hash(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => e.status === 401 ? null : Promise.reject(e));
    if (!user) return Response.json({ error: 'Sign in to chat privately with your realtor.' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const { album_id, action = 'list', claim_token, invite_token } = body;
    if (typeof album_id !== 'string' || !album_id.trim()) return Response.json({ error: 'Folder is required.' }, { status: 400 });
    if (!['list', 'send', 'invite'].includes(action)) return Response.json({ error: 'Invalid action.' }, { status: 400 });
    const db = base44.asServiceRole.entities;
    let album = await db.OpenHouseAlbum.get(album_id).catch((e) => e.status === 404 ? null : Promise.reject(e));
    if (!album) return Response.json({ error: 'This folder is no longer available.' }, { status: 404 });
    const claim = typeof claim_token === 'string' && /^[0-9a-f-]{36}$/i.test(claim_token) ? await hash(claim_token) : null;
    const claimedOwner = !album.owner_user_id && claim && album.owner_claim === claim;
    if (claimedOwner) album = await db.OpenHouseAlbum.update(album.id, { owner_user_id: user.id });
    const isOwner = album.owner_user_id === user.id;
    const isAdmin = user.role === 'admin';
    if (invite_token && !isOwner) {
      if (typeof invite_token !== 'string' || !/^[0-9a-f-]{36}$/i.test(invite_token)) return Response.json({ error: 'Invalid invitation.' }, { status: 403 });
      const page = await db.TourChatInvite.filter({ album_id, token_hash: await hash(invite_token), sent: true }, { limit: 1 });
      const invite = page.items[0];
      if (!invite || (invite.accepted_user_id && invite.accepted_user_id !== user.id)) return Response.json({ error: 'This invitation is invalid or already used.' }, { status: 403 });
      if (!invite.accepted_user_id) {
        if (new Date(invite.expires_at) < new Date()) return Response.json({ error: 'This invitation has expired. Ask the buyer for a new text invitation.' }, { status: 403 });
        if (await db.TourChatInvite.count({ album_id, accepted_user_id: { $exists: true } }) >= 20) return Response.json({ error: 'This folder has reached its participant limit.' }, { status: 400 });
        await db.TourChatInvite.updateMany({ id: invite.id, accepted_user_id: { $exists: false } }, { $set: { accepted_user_id: user.id, accepted_name: user.full_name || invite.invitee_name } });
        const claimed = await db.TourChatInvite.get(invite.id);
        if (claimed.accepted_user_id !== user.id) return Response.json({ error: 'This invitation has already been accepted.' }, { status: 403 });
      }
      let remaining;
      do {
        const result = await db.TourChatMessage.updateMany({ album_id, members: { $nin: [user.id] } }, { $addToSet: { members: user.id } });
        remaining = result.has_more;
      } while (remaining);
    }
    const accepted = await db.TourChatInvite.filter({ album_id, accepted_user_id: { $exists: true } }, { limit: 25 });
    const members = [...new Set([album.owner_user_id, ...accepted.items.map((i) => i.accepted_user_id)].filter(Boolean))];
    if (!isOwner && !isAdmin && !members.includes(user.id)) return Response.json({ error: 'Only the buyer and invited realtors can open this folder chat.' }, { status: 403 });
    if (action === 'invite') {
      if (!isOwner && !isAdmin) return Response.json({ error: 'Only the folder owner can invite realtors.' }, { status: 403 });
      const name = String(body.name || '').trim().slice(0, 80);
      const rawPhone = String(body.phone || '').trim();
      const digits = rawPhone.replace(/\D/g, '');
      const phone = rawPhone.startsWith('+') ? `+${digits}` : digits.length === 10 ? `+1${digits}` : `+${digits}`;
      if (!name || !/^\+[1-9]\d{7,14}$/.test(phone)) return Response.json({ error: 'Enter the realtor’s name and a valid phone number with country code.' }, { status: 400 });
      const recent = await db.TourChatInvite.count({ inviter_id: user.id, created_date: { $gte: new Date(Date.now() - 3600000).toISOString() } });
      if (recent >= 5) return Response.json({ error: 'You can send up to five invitations per hour. Please try again later.' }, { status: 429 });
      const token = crypto.randomUUID();
      const invitation = await db.TourChatInvite.create({ album_id, inviter_id: user.id, invitee_name: name, phone, token_hash: await hash(token), expires_at: new Date(Date.now() + 7 * 86400000).toISOString(), sent: false });
      const origin = new URL(req.headers.get('X-Base44-App-Url') || 'https://hapstr-intent-atlas.base44.app').origin;
      const link = `${origin}/tour-chat/${encodeURIComponent(album_id)}?invite=${token}`;
      const sent = await base44.functions.invoke('openhouse/sendInviteText', { phone, invite_link: link, inviter_name: user.full_name || 'A home buyer', invitee_name: name, property: `${album.title || 'a tour folder'} (folder chat)` });
      if (!sent.data?.ok) return Response.json({ error: sent.data?.error || 'Could not send the text invitation. Please try again.' }, { status: 502 });
      await db.TourChatInvite.update(invitation.id, { sent: true });
      return Response.json({ ok: true });
    }
    if (action === 'send') {
      const content = typeof body.content === 'string' ? body.content.trim() : '';
      if (!content || content.length > 4000) return Response.json({ error: 'Write a message of up to 4,000 characters.' }, { status: 400 });
      const message = await db.TourChatMessage.create({ album_id, author_id: user.id, author_name: user.full_name || 'Folder participant', content, members });
      return Response.json({ message });
    }
    const messages = await db.TourChatMessage.filter({ album_id }, { sort: '-created_date', limit: 40, ...(typeof body.cursor === 'string' ? { cursor: body.cursor } : {}) });
    const sentCount = isOwner || isAdmin ? await db.TourChatInvite.count({ album_id, sent: true }) : 0;
    return Response.json({ title: album.title || 'Tour folder', is_owner: isOwner || isAdmin, current_user_id: user.id, has_invitations: sentCount > 0, participants: accepted.items.map((i) => ({ id: i.accepted_user_id, name: i.accepted_name || i.invitee_name })), messages: messages.items.map(({ id, author_id, author_name, content, created_date }) => ({ id, author_id, author_name, content, created_date })), next_cursor: messages.next_cursor, has_more: messages.has_more });
  } catch (error) {
    console.error('Folder chat failed:', error.message);
    return Response.json({ error: 'Could not complete this chat request. Please try again.' }, { status: 500 });
  }
}