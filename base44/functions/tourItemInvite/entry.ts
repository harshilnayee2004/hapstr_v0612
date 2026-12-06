import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    if (!['create', 'view'].includes(body.action)) return Response.json({ error: 'Invalid action' }, { status: 400 });
    const user = await base44.auth.me().catch(e => e.status === 401 ? null : Promise.reject(e));
    const svc = base44.asServiceRole;
    if (body.action === 'create') {
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
      const itemId = typeof body.item_id === 'string' ? body.item_id.trim() : '';
      if (!name || !itemId) return Response.json({ error: 'Item and recipient name are required' }, { status: 400 });
      // Guest owners prove possession of their long random private-album code.
      const albumToken = typeof body.album_token === 'string' ? body.album_token.trim() : '';
      if (!user && albumToken.length < 20) return Response.json({ error: 'Album access required' }, { status: 403 });
      const { items } = await svc.entities.OpenHousePhoto.filter({ id: itemId }, { limit: 1 });
      const item = items[0];
      if (!item) return Response.json({ error: 'Item not found' }, { status: 404 });
      let owner = Boolean(user && (item.owner_user_id === user.id || item.created_by_id === user.id));
      if (!owner && albumToken.length >= 20) {
        const { items: albums } = await svc.entities.OpenHouseAlbum.filter({ access_token: albumToken, id: item.album_id }, { limit: 1 });
        const album = albums[0];
        const claim = typeof body.claim_token === 'string' && /^[0-9a-f-]{36}$/i.test(body.claim_token) ? await digest(body.claim_token) : '';
        owner = Boolean(album && ((user && album.owner_user_id === user.id) || (claim && album.owner_claim === claim)));
      }
      if (!owner) return Response.json({ error: 'Only the owner can invite people to this item' }, { status: 403 });
      const token = crypto.randomUUID();
      await svc.entities.OpenHouseItemInvite.create({ item_id: item.id, token_hash: await digest(token), invitee_name: name });
      return Response.json({ token });
    }
    // Authentication is checked before even looking up the invitation.
    if (!user) return Response.json({ error: 'Please sign in to view this item' }, { status: 401 });
    if (typeof body.token !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.token)) return Response.json({ error: 'Invalid invitation' }, { status: 400 });
    const { items: invites } = await svc.entities.OpenHouseItemInvite.filter({ token_hash: await digest(body.token) }, { limit: 1 });
    if (!invites[0]) return Response.json({ error: 'Invitation not found' }, { status: 404 });
    const { items } = await svc.entities.OpenHousePhoto.filter({ id: invites[0].item_id }, { limit: 1 });
    const item = items[0];
    if (!item) return Response.json({ error: 'This item is no longer available' }, { status: 404 });
    let mediaUrl = item.image_url || null;
    if (item.file_uri) {
      const signed = await svc.integrations.Core.CreateFileSignedUrl({ file_uri: item.file_uri, expires_in: 300 });
      mediaUrl = signed.signed_url;
    }
    // Deliberately omit album codes, ownership, comments and related-item IDs.
    return Response.json({ item: { caption: item.caption || '', media_type: item.media_type || 'image', image_url: mediaUrl } }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return Response.json({ error: error.message || 'Could not access invitation' }, { status: 500 });
  }
}