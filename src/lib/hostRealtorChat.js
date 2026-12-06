import { base44 } from '@/api/base44Client';
import { listOpenHouseTours } from '@/lib/openHouseBuyer';

/**
 * Ensure a signed-in buyer has a BuyerLead for each toured host listing so
 * /my-properties/messages and realtor /app/messages can open host threads
 * without an SMS invite.
 */
/** Link the signed-in buyer to one host listing (Message CTA / QR). */
export async function ensureLeadForShowcase(user, showcaseId, { albumId = null } = {}) {
  if (!user?.email || !showcaseId) return null;

  const existing = await base44.entities.BuyerLead.filter(
    { email: user.email, showcase_id: showcaseId },
    '-created_date',
    1,
  ).catch(() => []);
  if (existing?.[0]) {
    if (albumId && existing[0].last_qr_album_id !== albumId) {
      await base44.entities.BuyerLead.update(existing[0].id, { last_qr_album_id: albumId }).catch(() => null);
    }
    return existing[0];
  }

  let guestLead = null;
  if (albumId) {
    const byAlbum = await base44.entities.BuyerLead.filter(
      { showcase_id: showcaseId, last_qr_album_id: albumId },
      '-created_date',
      1,
    ).catch(() => []);
    guestLead = byAlbum?.[0] || null;
  }

  const showcases = await base44.entities.Showcase.filter({ id: showcaseId }, '-created_date', 1).catch(() => []);
  const showcase = showcases?.[0];
  if (!showcase?.created_by_id) return null;

  const now = new Date().toISOString();
  const fields = {
    email: user.email,
    lead_name: user.full_name || user.email,
    last_qr_album_id: albumId || null,
    last_activity: now,
    last_touch_source: 'QR Code',
    property_viewed: showcase.address || showcase.title || '',
  };

  if (guestLead && !guestLead.email) {
    return (await base44.entities.BuyerLead.update(guestLead.id, fields)) || { ...guestLead, ...fields };
  }

  return base44.entities.BuyerLead.create({
    ...fields,
    showcase_id: showcaseId,
    first_visit_at: now,
    first_touch_source: 'QR Code',
    source: 'QR Code',
    traffic_source: 'qr',
    auth_method: 'Unknown',
    status: 'New',
    purchase_readiness: 'Browsing',
    number_of_visits: 1,
  });
}

export async function ensureBuyerLeadsForHostListings(user, { preferShowcaseId = null } = {}) {
  if (!user?.email) return [];
  const linked = [];

  if (preferShowcaseId) {
    const preferred = await ensureLeadForShowcase(user, preferShowcaseId).catch(() => null);
    if (preferred) linked.push(preferred);
  }

  const tours = await listOpenHouseTours(user).catch(() => []);
  for (const tour of tours) {
    const showcaseId = tour?.showcase_id;
    if (!showcaseId) continue;
    if (preferShowcaseId && showcaseId === preferShowcaseId) continue;
    try {
      const lead = await ensureLeadForShowcase(user, showcaseId, { albumId: tour.album_id || null });
      if (lead) linked.push(lead);
    } catch {
      // best-effort per tour
    }
  }

  return linked;
}

export function threadKey(showcaseId, buyerEmail) {
  return `${showcaseId}::${String(buyerEmail || '').toLowerCase()}`;
}

export function unreadForRole(messages, role) {
  if (!Array.isArray(messages) || !messages.length) return 0;
  if (role === 'realtor') {
    return messages.filter((m) => m.sender_role === 'buyer' && m.read_by_realtor === false).length;
  }
  return messages.filter((m) => m.sender_role === 'realtor' && m.read_by_buyer === false).length;
}

export async function markThreadRead(messages, role) {
  if (!Array.isArray(messages) || !messages.length) return;
  const updates = [];
  for (const m of messages) {
    if (role === 'realtor' && m.sender_role === 'buyer' && m.read_by_realtor === false) {
      updates.push(base44.entities.Message.update(m.id, { read_by_realtor: true }).catch(() => null));
    }
    if (role === 'buyer' && m.sender_role === 'realtor' && m.read_by_buyer === false) {
      updates.push(base44.entities.Message.update(m.id, { read_by_buyer: true }).catch(() => null));
    }
  }
  if (updates.length) await Promise.all(updates);
}

export function formatMessageTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = Date.now();
  const diff = now - d.getTime();
  if (diff < 60_000) return 'now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
