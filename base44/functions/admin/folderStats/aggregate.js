/**
 * Folder (OpenHouseAlbum) engagement counts for Admin → Analytics.
 * Pure functions only, so the same code can run in the Base44 function and in tests.
 *
 * "Active" folder = at least one top-level photo or one tour chat message.
 * Photos that are replies to a note or another photo are not counted as separate photos.
 * Location is inferred from the folder title when it looks like an address ("128 Palm Ave, San Diego").
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const CALENDAR_DAYS = 84; // 12 weeks, GitHub-style
const FOLDER_LIMIT = 500;
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Base44 returns timestamps without a time zone suffix (e.g. 2026-11-18T07:04:00).
 * Those are UTC. Without this, a browser would read them as local time and show them shifted.
 */
function toTime(value) {
  if (!value) return null;
  let s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(s) && !HAS_ZONE.test(s)) s += 'Z';
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

function toIso(value) {
  const t = toTime(value);
  return t === null ? null : new Date(t).toISOString();
}

function dayKey(time) {
  return new Date(time).toISOString().slice(0, 10);
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

const COUNTRY_ONLY = new Set([
  'usa', 'us', 'united states', 'united states of america', 'america',
  'canada', 'ca', 'mexico', 'uk', 'united kingdom', 'australia',
]);

/** Reject titles / fragments that are not real places (city / locality). */
export function isJunkPlace(value) {
  const t = String(value || '').trim();
  if (!t) return true;
  if (/^null$/i.test(t) || /^undefined$/i.test(t)) return true;
  if (/\bnull\b/i.test(t) || /\bundefined\b/i.test(t)) return true;
  if (/open\s*house/i.test(t)) return true;
  if (/^sample\b/i.test(t)) return true;
  if (/^untitled/i.test(t)) return true;
  if (/^my private album$/i.test(t)) return true;
  if (/^\d{4}-\d{2}-\d{2}/.test(t) || /\d{1,2}:\d{2}/.test(t)) return true;
  // State + ZIP only (e.g. "CA 92101") — not a place name.
  if (/^[A-Z]{2}\s*\d{5}(-\d{4})?$/i.test(t)) return true;
  if (/^[A-Z]{2}$/i.test(t)) return true;
  // Canadian / mixed postal codes ("ON M4C 1P7") and bare street numbers.
  if (/^[A-Z]{2}\s+[A-Z]\d[A-Z]\s*\d[A-Z]\d$/i.test(t)) return true;
  if (/^[A-Z]\d[A-Z]\s*\d[A-Z]\d$/i.test(t)) return true;
  if (/^\d{1,5}$/.test(t)) return true;
  if (COUNTRY_ONLY.has(t.toLowerCase())) return true;
  return false;
}

function cleanPlaceToken(value) {
  const t = String(value || '').trim();
  if (isJunkPlace(t)) return null;
  return t;
}

/**
 * Pull a place name from titles like "128 Palm Ave, San Diego" or
 * "128 Palm Ave, San Diego, CA 92101".
 */
export function parseLocation(title) {
  const t = String(title || '').trim();
  if (!t || isJunkPlace(t)) return null;
  const parts = t.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;

  let place = parts[parts.length - 1];
  // "City, ST 92101" or "Street, City, ST 92101" → prefer the city segment.
  if (/^[A-Z]{2}\s*\d{5}/i.test(place) || /^[A-Z]{2}$/i.test(place)) {
    place = parts[parts.length - 2] || '';
  }
  return cleanPlaceToken(place);
}

function slugPart(value, fallback = 'NA') {
  const raw = String(value || '').trim();
  if (!raw || isJunkPlace(raw)) return fallback;
  const cleaned = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '');
  if (!cleaned || /^null$/i.test(cleaned) || /^undefined$/i.test(cleaned)) return fallback;
  return cleaned;
}

function stableSerial(seed) {
  let h = 2166136261;
  const s = String(seed || 'x');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 999) + 1;
}

/** Stable geo-style account ID for unsigned folder owners / contributors. */
export function buildFolderAccountId({ country, state, city, seed } = {}) {
  const c = slugPart(country, 'Unknown');
  const st = slugPart(state, 'NA');
  const ci = slugPart(city, 'NA');
  const n = String(stableSerial(seed || `${c}${st}${ci}`)).padStart(3, '0');
  return `${c}${st}${ci}${n}`;
}

/**
 * Only public http(s) image URLs. Never return file_uri — those need a signed URL
 * from CreateFileSignedUrl (done in entry.ts).
 */
export function publicPhotoUrl(photo) {
  const url = String(photo?.image_url || photo?.url || '').trim();
  if (!/^https?:\/\//i.test(url)) return '';
  if (/^null$/i.test(url) || /^undefined$/i.test(url)) return '';
  return url;
}

function cleanFolderTitle(title) {
  const t = String(title || '').trim();
  if (!t || /^null$/i.test(t) || /^undefined$/i.test(t)) return 'Untitled folder';
  return t.replace(/\bnull\b/gi, '').replace(/\s{2,}/g, ' ').trim() || 'Untitled folder';
}

/**
 * @param {object[]} albums
 * @param {object[]} photos
 * @param {object[]} messages
 * @param {number} [now]
 * @param {{ locationByAlbumId?: Record<string, string|null>, geoByAlbumId?: Record<string, {country?:string,state?:string,city?:string}> }} [extras]
 */
export function buildFolderStats(albums = [], photos = [], messages = [], now = Date.now(), extras = {}) {
  const locationByAlbumId = extras.locationByAlbumId || {};
  const geoByAlbumId = extras.geoByAlbumId || {};

  const photoCount = new Map();
  const photoLast = new Map();
  const photoThumbs = new Map();
  for (const photo of photos) {
    if (!photo?.album_id || photo.parent_photo_id || photo.parent_note_id) continue;
    photoCount.set(photo.album_id, (photoCount.get(photo.album_id) || 0) + 1);
    const t = toTime(photo.created_date);
    if (t && t > (photoLast.get(photo.album_id) || 0)) photoLast.set(photo.album_id, t);
    if ((photo.media_type || 'image') === 'video') continue;
    const url = publicPhotoUrl(photo);
    const list = photoThumbs.get(photo.album_id) || [];
    if (list.length < 4) {
      // Prefer durable public URLs; entry.ts will fill gaps via signed file_uri.
      if (url && !list.includes(url)) {
        list.push(url);
        photoThumbs.set(photo.album_id, list);
      } else if (!url && photo.file_uri && list.length === 0) {
        // Marker so clients know thumbs exist but need signing — entry replaces these.
        photoThumbs.set(photo.album_id, list);
      }
    }
  }

  const messageCount = new Map();
  const messageLast = new Map();
  for (const message of messages) {
    if (!message?.album_id) continue;
    messageCount.set(message.album_id, (messageCount.get(message.album_id) || 0) + 1);
    const t = toTime(message.created_date);
    if (t && t > (messageLast.get(message.album_id) || 0)) messageLast.set(message.album_id, t);
  }

  const rows = albums.filter(Boolean).map((album) => {
    const photosN = photoCount.get(album.id) || 0;
    const msgs = messageCount.get(album.id) || 0;
    const createdTs = toTime(album.created_date);
    const lastTs = Math.max(createdTs || 0, photoLast.get(album.id) || 0, messageLast.get(album.id) || 0);
    const title = cleanFolderTitle(album.title);
    const fromListing = cleanPlaceToken(locationByAlbumId[album.id]);
    const location = fromListing || parseLocation(title) || null;
    const geo = geoByAlbumId[album.id] || {};
    // Never feed junk place strings into Account ID — geo fields only, else Unknown.
    const accountId = buildFolderAccountId({
      country: cleanPlaceToken(geo.country) || undefined,
      state: cleanPlaceToken(geo.state) || undefined,
      city: cleanPlaceToken(geo.city) || location || undefined,
      seed: album.owner_user_id || album.owner_claim || album.id,
    });
    const ownerLabel = String(
      album.owner_display_name ||
      album.owner_name ||
      album.owner_email ||
      album.created_by ||
      '',
    ).trim();
    const listingCount = Number(album.listing_count || album.property_count || 0) ||
      (album.open_house_id || album.showcase_id ? 1 : 0);
    return {
      id: album.id,
      title,
      location,
      accountId,
      ownerUserId: album.owner_user_id || null,
      owner: ownerLabel || accountId || '—',
      listingCount,
      photoThumbUrls: photoThumbs.get(album.id) || [],
      createdAt: toIso(album.created_date),
      createdTs,
      photoCount: photosN,
      messageCount: msgs,
      tourStarted: Boolean(album.tour_started_at),
      tourStartedAt: toIso(album.tour_started_at),
      lastPhotoAt: photoLast.get(album.id) ? new Date(photoLast.get(album.id)).toISOString() : null,
      lastMessageAt: messageLast.get(album.id) ? new Date(messageLast.get(album.id)).toISOString() : null,
      lastActivityAt: lastTs ? new Date(lastTs).toISOString() : null,
      active: photosN + msgs > 0,
    };
  });

  const total = rows.length;
  const activeCount = rows.filter((r) => r.active).length;
  const totalPhotos = rows.reduce((sum, r) => sum + r.photoCount, 0);
  const totalMessages = rows.reduce((sum, r) => sum + r.messageCount, 0);
  const withinWindow = (ms) => rows.filter((r) => r.createdTs && now - r.createdTs <= ms).length;

  // Last 14 days (kept for older clients)
  const labels14 = [];
  for (let i = 13; i >= 0; i -= 1) labels14.push(dayKey(now - i * DAY_MS));
  const perDay14 = Object.fromEntries(labels14.map((label) => [label, 0]));

  // 12-week GitHub-style calendar
  const labelsCal = [];
  for (let i = CALENDAR_DAYS - 1; i >= 0; i -= 1) labelsCal.push(dayKey(now - i * DAY_MS));
  const perDayCal = Object.fromEntries(labelsCal.map((label) => [label, 0]));

  for (const r of rows) {
    if (!r.createdTs) continue;
    const key = dayKey(r.createdTs);
    if (key in perDay14) perDay14[key] += 1;
    if (key in perDayCal) perDayCal[key] += 1;
  }

  const locationMap = new Map();
  for (const r of rows) {
    const place = r.location || 'No address';
    const prev = locationMap.get(place) || { name: place, folders: 0, active: 0, photos: 0 };
    prev.folders += 1;
    if (r.active) prev.active += 1;
    prev.photos += r.photoCount;
    locationMap.set(place, prev);
  }
  const locations = [...locationMap.values()].sort((a, b) => b.folders - a.folders);

  const stripTs = ({ createdTs, ...row }) => row;
  const sorted = [...rows].sort((a, b) => (b.createdTs || 0) - (a.createdTs || 0));
  const folders = sorted.slice(0, FOLDER_LIMIT).map(stripTs);
  const recent = folders.slice(0, 10);

  return {
    totals: {
      folders: total,
      created24h: withinWindow(DAY_MS),
      created7d: withinWindow(7 * DAY_MS),
      created30d: withinWindow(30 * DAY_MS),
      activeFolders: activeCount,
      activeRate: total ? Math.round((activeCount / total) * 1000) / 10 : 0,
      toursStarted: rows.filter((r) => r.tourStarted).length,
      photos: totalPhotos,
      messages: totalMessages,
      avgPhotosPerFolder: total ? round1(totalPhotos / total) : 0,
      withLocation: rows.filter((r) => r.location).length,
      locations: locations.length,
    },
    daily: labels14.map((label) => ({ day: label.slice(5), folders: perDay14[label] })),
    calendar: labelsCal.map((label) => ({ day: label, folders: perDayCal[label] })),
    locations,
    folders,
    recent,
  };
}
