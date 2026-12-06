import { hashClaimToken } from './guestClaim.ts';

export async function recordQrVisitor(svc, { openHouse, album, user, ownerClaim, userAgent }) {
  const rows = await svc.entities.Showcase.filter({ id: openHouse.showcase_id }, '-created_date', 1);
  const showcase = rows[0];
  if (!showcase || (user?.id && [showcase.created_by_id, openHouse.created_by_id].includes(user.id))) return;
  // This key identifies only this browser/account on this listing, never a raw claim token.
  const key = await hashClaimToken(`${showcase.id}:${ownerClaim || user?.id}`);
  const matches = await svc.entities.BuyerLead.filter({ showcase_id: showcase.id, qr_visitor_key: key }, '-created_date', 1);
  let lead = matches[0];
  if (!lead && user?.email) {
    const signedIn = await svc.entities.BuyerLead.filter({ showcase_id: showcase.id, email: user.email }, '-created_date', 1);
    lead = signedIn[0];
  }
  if (lead?.last_qr_album_id === album.id) return;
  const now = album.tour_started_at || new Date().toISOString();
  const device = /iPad|Tablet/i.test(userAgent) ? 'Tablet' : /Mobile|Android|iPhone/i.test(userAgent) ? 'Mobile' : userAgent ? 'Desktop' : 'Unknown';
  const fields = {
    qr_visitor_key: key, last_qr_album_id: album.id,
    last_activity: now, last_touch_source: 'QR Code', device_type: device,
    number_of_visits: (lead?.number_of_visits || 0) + 1,
    ...(user?.email ? { email: user.email, lead_name: user.full_name || user.email } : {}),
  };
  if (lead) {
    await svc.entities.BuyerLead.update(lead.id, fields);
  } else {
    await svc.entities.BuyerLead.create({
      ...fields, showcase_id: showcase.id,
      lead_name: user?.full_name || user?.email || `Guest QR visitor ${key.slice(0, 6).toUpperCase()}`,
      property_viewed: showcase.address || showcase.title,
      first_visit_at: now, first_touch_source: 'QR Code', source: 'QR Code', traffic_source: 'qr',
      auth_method: 'Unknown', status: 'New', purchase_readiness: 'Browsing',
    });
  }
}