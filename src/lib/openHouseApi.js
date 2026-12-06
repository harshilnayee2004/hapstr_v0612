import { base44 } from '@/api/base44Client';
import { ensureGuestClaim, getGuestClaimId, getGuestClaimToken } from '@/lib/guestClaim';
import { mintOpenHouseToken } from '@/lib/openHouseNavigation';
import { isRealtorMirror, mirrorCaption, presentRealtorPhotos } from '@/lib/realtorMediaMirror';

async function resolveOwnershipFields() {
  ensureGuestClaim();
  const ownerClaim = await getGuestClaimId();
  let ownerUserId = null;
  let signedInName = '';
  try {
    const me = await base44.auth.me();
    ownerUserId = me?.id || null;
    signedInName = me?.full_name || me?.email || '';
  } catch {
    ownerUserId = null;
  }
  return { ownerClaim, ownerUserId, signedInName };
}

async function listPublicOpenHousePhotos(openHouseId) {
  const rows = await base44.entities.OpenHousePhoto.filter(
    { open_house_id: openHouseId, visibility: 'public' },
    '-created_date',
    200,
  );
  return Array.isArray(rows) ? rows : [];
}

/**
 * Write a public, unowned copy the listing realtor can read immediately.
 * Ownership is omitted so createAlbum does not fold this row back to private.
 */
async function mirrorOpenHousePhotoForRealtor(photo, { openHouseId, buyerName, mediaType, imageUrl, knownPublic } = {}) {
  if (!photo?.id || !openHouseId) return null;
  const publicRows = knownPublic || await listPublicOpenHousePhotos(openHouseId).catch(() => []);
  const existing = publicRows.find((row) => row?.parent_photo_id === photo.id && isRealtorMirror(row));
  if (existing) return existing;
  const created = await base44.entities.OpenHousePhoto.create({
    open_house_id: openHouseId,
    ...(imageUrl ? { image_url: imageUrl } : {}),
    ...(mediaType ? { media_type: mediaType } : {}),
    visibility: 'public',
    source: 'visitor',
    album_id: photo.album_id || undefined,
    buyer_name: buyerName || photo.buyer_name || undefined,
    caption: mirrorCaption(photo.caption || ''),
    parent_photo_id: photo.id,
  });
  return created;
}

async function uploadDurableFile(file) {
  const { file_url: fileUrl } = await base44.integrations.Core.UploadFile({ file });
  return fileUrl || null;
}

/**
 * Republish photos and notes already in a private album so the realtor
 * dashboard can show captures taken before this mirror existed.
 */
export async function publishAlbumMediaForRealtor(photos, { openHouseId, buyerName = '' } = {}) {
  if (!openHouseId || !Array.isArray(photos) || photos.length === 0) return;
  const publicRows = await listPublicOpenHousePhotos(openHouseId).catch(() => []);
  for (const photo of photos) {
    if (!photo?.id || photo.source === 'listing' || isRealtorMirror(photo)) continue;
    if (publicRows.some((row) => row?.parent_photo_id === photo.id && isRealtorMirror(row))) continue;
    try {
      let imageUrl;
      const mediaType = photo.media_type || (photo.image_url ? 'image' : undefined);
      if (photo.image_url) {
        const res = await fetch(photo.image_url);
        if (!res.ok) continue;
        const blob = await res.blob();
        const file = new File([blob], `tour-${photo.id}`, { type: blob.type || 'application/octet-stream' });
        imageUrl = await uploadDurableFile(file);
        if (!imageUrl) continue;
      }
      const created = await mirrorOpenHousePhotoForRealtor(photo, {
        openHouseId,
        buyerName: buyerName || photo.buyer_name || '',
        mediaType,
        imageUrl,
        knownPublic: publicRows,
      });
      if (created) publicRows.push(created);
    } catch {
      // One capture failing must not block the rest of the album.
    }
  }
}

/**
 * Upload an open-house photo. All photos are private — auto-creates a private
 * album for this contributor if one doesn't exist yet.
 */
export async function uploadOpenHousePhoto(openHouseId, file, { caption = '', privateAlbum = null, mediaType = 'image', buyerName = '', parentNoteId = null } = {}) {
  if (!openHouseId || !file) throw new Error('open_house_id and file are required');

  const { ownerClaim, ownerUserId, signedInName } = await resolveOwnershipFields();
  const recordedName = buyerName || signedInName || '';
  const ownership = {
    owner_claim: ownerClaim || undefined,
    // Keep legacy field in sync for older filters / rows
    contributor_claim: ownerClaim || undefined,
    owner_user_id: ownerUserId || undefined,
  };

  // Always private — ensure a private album exists for this contributor.
  let album = privateAlbum;
  if (!album?.id) {
    album = await createOpenHouseAlbum(openHouseId);
    album = album?.album || album;
  }
  if (!album?.id) throw new Error('Could not create private album');

  const { file_uri: fileUri } = await base44.integrations.Core.UploadPrivateFile({ file });
  if (!fileUri) throw new Error('Upload failed');
  const { signed_url: displayUrl } = await base44.integrations.Core.CreateFileSignedUrl({
    file_uri: fileUri,
    expires_in: 3600,
  });

  const photo = await base44.entities.OpenHousePhoto.create({
    open_house_id: openHouseId,
    file_uri: fileUri,
    media_type: mediaType,
    visibility: 'private',
    source: 'visitor',
    album_id: album.id,
    ...ownership,
    buyer_name: recordedName || undefined,
    caption: caption ? String(caption).slice(0, 200) : undefined,
    ...(parentNoteId ? { parent_note_id: parentNoteId } : {}),
  });
  let realtorUrl = null;
  try {
    realtorUrl = await uploadDurableFile(file);
    if (realtorUrl) {
      await mirrorOpenHousePhotoForRealtor({ ...photo, buyer_name: recordedName }, {
        openHouseId,
        buyerName: recordedName,
        mediaType,
        imageUrl: realtorUrl,
      });
    }
  } catch {
    // The private album copy is already saved. The realtor mirror is best-effort.
  }
  return { ...photo, image_url: displayUrl, buyer_name: recordedName || photo.buyer_name, _album: album };
}

/**
 * Create or reuse a private album and move this contributor's public photos into it.
 */
export async function createOpenHouseAlbum(openHouseId, { title, forceNew = false, existingOnly = false, qrVisit = false, qrScannedAt } = {}) {
  if (!openHouseId) throw new Error('open_house_id is required');
  const claimToken = ensureGuestClaim() || getGuestClaimToken();
  const res = await base44.functions.invoke('openhouse/createAlbum', {
    open_house_id: openHouseId,
    claim_token: claimToken,
    title: title || 'My private album',
    force_new: forceNew,
    existing_only: existingOnly,
    qr_visit: qrVisit,
    qr_scanned_at: qrScannedAt,
  });
  const data = res?.data || res;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function updateOpenHouseAlbum(accessToken, { title } = {}) {
  if (!accessToken) throw new Error('access_token is required');
  const nextTitle = String(title || '').trim().slice(0, 120);
  if (!nextTitle) throw new Error('title is required');
  const claimToken = ensureGuestClaim() || getGuestClaimToken();
  const res = await base44.functions.invoke('openhouse/updateAlbum', {
    access_token: accessToken,
    claim_token: claimToken,
    title: nextTitle,
  });
  const data = res?.data || res;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function listAlbumPhotos(accessToken, { openHouseId, limit = 100 } = {}) {
  if (!accessToken) throw new Error('access_token is required');
  const res = await base44.functions.invoke('openhouse/listAlbumPhotos', {
    access_token: accessToken,
    open_house_id: openHouseId || undefined,
    claim_token: getGuestClaimToken(),
    limit,
  });
  const data = res?.data || res;
  if (data?.error) throw new Error(data.error);
  return data;
}

/**
 * Listing realtor: all visitor photos, videos, and notes for an open house
 * (private + public), with signed URLs for private files.
 * Falls back to public SDK rows if the backend function is unavailable.
 */
export async function listRealtorOpenHouseActivity(openHouseId, { limit = 200 } = {}) {
  if (!openHouseId) throw new Error('open_house_id is required');
  try {
    const res = await base44.functions.invoke('openhouse/listRealtorActivity', {
      open_house_id: openHouseId,
      limit,
    });
    const data = res?.data || res;
    if (data?.error) throw new Error(data.error);
    if (!Array.isArray(data?.photos)) throw new Error('Activity response missing photos');
    return { ...data, photos: presentRealtorPhotos(data.photos) };
  } catch (err) {
    // Function not deployed yet, or transient failure — public visitor rows only.
    const rows = await base44.entities.OpenHousePhoto.filter(
      { open_house_id: openHouseId, visibility: 'public' },
      '-created_date',
      limit,
    );
    return {
      photos: presentRealtorPhotos((rows || []).filter((p) => (p.source || 'visitor') !== 'listing')),
      fallback: 'public_only',
      error: err?.message,
    };
  }
}

/**
 * Move private album photos back onto the public wall.
 * @param {string[]} photoIds
 * @param {{ accessToken?: string }} [opts]
 */
export async function makeOpenHousePhotosPublic(photoIds, { accessToken } = {}) {
  const ids = (photoIds || []).filter(Boolean);
  if (!ids.length) throw new Error('photo_ids are required');
  const claimToken = ensureGuestClaim() || getGuestClaimToken();
  const res = await base44.functions.invoke('openhouse/makePhotosPublic', {
    photo_ids: ids,
    claim_token: claimToken,
    access_token: accessToken || undefined,
  });
  const data = res?.data || res;
  if (data?.error) throw new Error(data.error);
  return data;
}

/** Owner toggles a single photo between public and private. */
export async function setOpenHousePhotoVisibility(photoId, visibility) {
  if (!photoId) throw new Error('photo_id is required');
  if (visibility !== 'public' && visibility !== 'private') {
    throw new Error('visibility must be public or private');
  }
  const claimToken = ensureGuestClaim() || getGuestClaimToken();
  const res = await base44.functions.invoke('openhouse/setPhotoVisibility', {
    photo_id: photoId,
    visibility,
    claim_token: claimToken,
  });
  const data = res?.data || res;
  if (data?.error) throw new Error(data.error);
  return data;
}

/** Owner deletes own photo; listing realtor can delete public visitor photos. */
export async function deleteOpenHousePhoto(photoId) {
  if (!photoId) throw new Error('photo_id is required');
  const claimToken = ensureGuestClaim() || getGuestClaimToken();
  const res = await base44.functions.invoke('openhouse/deletePhoto', {
    photo_id: photoId,
    claim_token: claimToken,
  });
  const data = res?.data || res;
  if (data?.error) throw new Error(data.error);
  return data;
}

/**
 * Pin a comment on an open-house photo at relative (0–1) coordinates.
 * - Public visitor photos: anyone
 * - Realtor listing photos: anyone (pass openHouseId + imageUrl / designIdeaId if no photo_id yet)
 * - Private album photos: owner / album token
 */
export async function addOpenHousePhotoComment(photoId, {
  text,
  x,
  y,
  accessToken,
  openHouseId,
  imageUrl,
  designIdeaId,
  caption,
} = {}) {
  if (!text?.trim()) throw new Error('text is required');
  if (!photoId && !(openHouseId && imageUrl)) {
    throw new Error('photo_id or open_house_id + image_url is required');
  }
  const claimToken = ensureGuestClaim() || getGuestClaimToken();
  const res = await base44.functions.invoke('openhouse/addPhotoComment', {
    photo_id: photoId || undefined,
    open_house_id: openHouseId || undefined,
    image_url: imageUrl || undefined,
    design_idea_id: designIdeaId || undefined,
    caption: caption || undefined,
    text: String(text).trim(),
    x,
    y,
    claim_token: claimToken,
    access_token: accessToken || undefined,
  });
  const data = res?.data || res;
  if (data?.error) throw new Error(data.error);
  return data;
}

/**
 * Create a text-only note (OpenHousePhoto row with no image_url) in the visitor's
 * private album. When parentPhotoId is set, the note is linked to that photo.
 */
export async function createOpenHouseNote(openHouseId, text, { album = null, buyerName = '', parentPhotoId = null } = {}) {
  if (!openHouseId || !text?.trim()) throw new Error('open_house_id and text are required');
  const { ownerClaim, ownerUserId, signedInName } = await resolveOwnershipFields();
  const recordedName = buyerName || signedInName || '';
  let al = album;
  if (!al?.id) {
    const data = await createOpenHouseAlbum(openHouseId);
    al = data?.album || data;
  }
  const note = await base44.entities.OpenHousePhoto.create({
    open_house_id: openHouseId,
    caption: String(text).trim().slice(0, 500),
    source: 'visitor',
    visibility: 'private',
    album_id: al?.id || undefined,
    owner_claim: ownerClaim || undefined,
    contributor_claim: ownerClaim || undefined,
    owner_user_id: ownerUserId || undefined,
    buyer_name: recordedName || undefined,
    ...(parentPhotoId ? { parent_photo_id: parentPhotoId } : {}),
  });
  try {
    await mirrorOpenHousePhotoForRealtor({ ...note, buyer_name: recordedName }, {
      openHouseId,
      buyerName: recordedName,
    });
  } catch {
    // Private note is saved even if the realtor copy fails.
  }
  return note;
}

/** True if this browser/user owns the photo (guest claim and/or signed-in user). */
export function isOwnedOpenHousePhoto(photo, { ownerClaim, userId } = {}) {
  if (!photo) return false;
  if (ownerClaim && (photo.owner_claim === ownerClaim || photo.contributor_claim === ownerClaim)) {
    return true;
  }
  if (userId && photo.owner_user_id === userId) return true;
  return false;
}

export async function findActiveOpenHouse(showcaseId) {
  if (!showcaseId) return null;
  const rows = await base44.entities.OpenHouse.filter(
    { showcase_id: showcaseId, status: 'active' },
    '-created_date',
    1,
  );
  return rows?.[0] || null;
}

/** Any open-house row for a listing (active, ready/draft, or ended). */
export async function findOpenHouseForShowcase(showcaseId) {
  if (!showcaseId) return null;
  const rows = await base44.entities.OpenHouse.filter(
    { showcase_id: showcaseId },
    '-created_date',
    5,
  );
  return rows?.[0] || null;
}

/**
 * Ensure a shareable Open House record exists without making it live.
 * Used by the share panel / QR mint so publish ≠ "Open house live".
 */
export async function ensureOpenHouseRecord(showcase, { activate = false } = {}) {
  if (!showcase?.id) throw new Error('showcase is required');
  const existing = await findOpenHouseForShowcase(showcase.id);
  if (existing) {
    if (activate && existing.status !== 'active') {
      return base44.entities.OpenHouse.update(existing.id, { status: 'active' });
    }
    return existing;
  }
  const shareToken = mintOpenHouseToken();
  return base44.entities.OpenHouse.create({
    showcase_id: showcase.id,
    share_token: shareToken,
    title: showcase.title ? `${showcase.title} Open House` : 'Open House',
    // 'ready' = prepared but not live; realtor must Start to go active.
    status: activate ? 'active' : 'ready',
  });
}

function formatParsedInfoLines(parsed) {
  const lines = [];
  if (parsed.title) lines.push(`Title: ${parsed.title}`);
  if (parsed.address) lines.push(`Address: ${parsed.address}`);
  if (parsed.price) lines.push(`Price: ${parsed.price}`);
  if (parsed.beds != null) lines.push(`Beds: ${parsed.beds}`);
  if (parsed.baths != null) lines.push(`Baths: ${parsed.baths}`);
  if (parsed.sqft != null) lines.push(`Sq Ft: ${parsed.sqft}`);
  if (parsed.property_type) lines.push(`Type: ${parsed.property_type}`);
  if (parsed.year_built != null) lines.push(`Year Built: ${parsed.year_built}`);
  if (parsed.realtor_name) lines.push(`Agent: ${parsed.realtor_name}`);
  if (parsed.realtor_phone) lines.push(`Phone: ${parsed.realtor_phone}`);
  if (parsed.realtor_email) lines.push(`Email: ${parsed.realtor_email}`);
  if (parsed.realtor_license_info) lines.push(`License: ${parsed.realtor_license_info}`);
  return lines.length ? lines.join('\n') : '';
}

/**
 * Persist parsed house info and scanned media from the OpenHouseWelcome screen.
 * - Uploaded card/flyer images → private OpenHousePhoto records in the visitor's album.
 * - Parsed structured info → private note (for buyers) or Showcase update (for realtors).
 */
export async function saveOpenHouseWelcomeData(openHouseId, showcaseId, {
  parsed = null,
  media = null,
  album = null,
  ownerClaim = null,
  ownerUserId = null,
  buyerName = '',
  isRealtor = false,
} = {}) {
  if (!openHouseId) return null;
  if (!parsed && !media) return album;

  // Ensure a private album exists
  let al = album;
  if (!al?.id) {
    try {
      const data = await createOpenHouseAlbum(openHouseId);
      al = data?.album || data;
    } catch {
      al = null;
    }
  }

  const ownership = {
    ...(ownerClaim ? { owner_claim: ownerClaim, contributor_claim: ownerClaim } : {}),
    ...(ownerUserId ? { owner_user_id: ownerUserId } : {}),
  };

  // Save uploaded media as private photos + parsed info as a note
  if (al?.id) {
    if (media) {
      const mediaItems = [
        { url: media.cardFront, caption: 'Business card (front)' },
        { url: media.cardBack, caption: 'Business card (back)' },
        ...(media.flyers || []).map((url, i) => ({ url, caption: `Flyer ${i + 1}` })),
      ].filter((m) => m.url);

      for (const m of mediaItems) {
        await base44.entities.OpenHousePhoto.create({
          open_house_id: openHouseId,
          image_url: m.url,
          media_type: 'image',
          visibility: 'private',
          source: 'visitor',
          album_id: al.id,
          caption: m.caption,
          ...ownership,
          ...(buyerName ? { buyer_name: buyerName } : {}),
        }).catch(() => {});
      }
    }

    if (parsed && !isRealtor) {
      const text = formatParsedInfoLines(parsed);
      if (text) {
        await base44.entities.OpenHousePhoto.create({
          open_house_id: openHouseId,
          caption: `House Info\n${text}`,
          source: 'visitor',
          visibility: 'private',
          album_id: al.id,
          ...ownership,
          ...(buyerName ? { buyer_name: buyerName } : {}),
        }).catch(() => {});
      }
    }
  }

  // If the visitor is the listing realtor, update the Showcase with parsed fields + media
  if (isRealtor && showcaseId && parsed) {
    const updates = {};
    if (parsed.title) updates.title = parsed.title;
    if (parsed.address) updates.address = parsed.address;
    if (parsed.price) updates.price = parsed.price;
    if (parsed.beds != null) updates.beds = parsed.beds;
    if (parsed.baths != null) updates.baths = parsed.baths;
    if (parsed.sqft != null) updates.sqft = parsed.sqft;
    if (parsed.description) updates.description = parsed.description;
    if (parsed.property_type) updates.property_type = parsed.property_type;
    if (parsed.year_built != null) updates.year_built = parsed.year_built;
    if (parsed.realtor_name) updates.realtor_name = parsed.realtor_name;
    if (parsed.realtor_phone) updates.realtor_phone = parsed.realtor_phone;
    if (parsed.realtor_email) updates.realtor_email = parsed.realtor_email;
    if (parsed.realtor_license_info) updates.realtor_license_info = parsed.realtor_license_info;
    if (media?.cardFront) updates.business_card_url = media.cardFront;
    if (media?.flyers?.length) updates.flyers = media.flyers;
    if (Object.keys(updates).length) {
      await base44.entities.Showcase.update(showcaseId, updates).catch(() => {});
    }
  }

  return al;
}

/** Start (or resume) a live open house — only call when the realtor opts in. */
export async function ensureActiveOpenHouse(showcase) {
  return ensureOpenHouseRecord(showcase, { activate: true });
}