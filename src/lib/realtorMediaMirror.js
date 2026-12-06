/**
 * Realtor-visible copies of a buyer's private open-house captures.
 *
 * Private OpenHousePhoto rows are not readable by the listing agent (RLS).
 * Each capture also writes a public copy with a durable image_url and no
 * owner fields, so createAlbum will not fold it back into the private album.
 * The caption mark keeps that copy out of the buyer-facing shared gallery.
 */

export const REALTOR_MIRROR_MARK = '\u2060';

export function mirrorCaption(caption) {
  const text = caption ? String(caption).slice(0, 480) : '';
  return `${REALTOR_MIRROR_MARK}${text}`;
}

export function stripMirrorCaption(caption) {
  if (typeof caption !== 'string') return caption || '';
  return caption.startsWith(REALTOR_MIRROR_MARK) ? caption.slice(REALTOR_MIRROR_MARK.length) : caption;
}

export function isRealtorMirror(photo) {
  return typeof photo?.caption === 'string' && photo.caption.startsWith(REALTOR_MIRROR_MARK);
}

function norm(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function canShowOriginal(photo) {
  if (!photo) return false;
  if (photo.image_url) return true;
  if (photo.file_uri) return false;
  return Boolean(photo.caption) || photo.media_type === 'image' || photo.media_type === 'video' || !photo.media_type;
}

/**
 * Drop a public mirror when its private original is already viewable,
 * and collapse duplicate mirrors of the same original.
 */
export function dedupeRealtorMirrors(photos) {
  const list = Array.isArray(photos) ? photos : [];
  const byId = new Map(list.filter((p) => p?.id).map((p) => [p.id, p]));
  const replaced = new Set();
  const seenParents = new Set();
  const kept = [];
  for (const photo of list) {
    if (isRealtorMirror(photo) && photo.parent_photo_id) {
      const parent = byId.get(photo.parent_photo_id);
      if (canShowOriginal(parent)) continue;
      if (parent) replaced.add(parent.id);
      if (seenParents.has(photo.parent_photo_id)) continue;
      seenParents.add(photo.parent_photo_id);
    }
    kept.push(photo);
  }
  return kept.filter((photo) => !replaced.has(photo.id));
}

export function presentRealtorPhotos(photos) {
  return dedupeRealtorMirrors(photos).map((photo) => ({
    ...photo,
    caption: stripMirrorCaption(photo.caption),
  }));
}

/**
 * A capture belongs to this buyer when it shares their QR album, account, or name.
 */
export function matchesBuyerTourMedia(photo, lead) {
  if (!photo || !lead) return false;
  if ((photo.source || 'visitor') === 'listing') return false;
  if (lead.last_qr_album_id && photo.album_id && photo.album_id === lead.last_qr_album_id) return true;
  if (lead.created_by_id && photo.owner_user_id && photo.owner_user_id === lead.created_by_id) return true;
  const buyerName = norm(photo.buyer_name);
  const leadName = norm(lead.lead_name);
  if (leadName && buyerName && leadName === buyerName) return true;
  const email = norm(lead.email);
  if (email && buyerName && email === buyerName) return true;
  return false;
}
