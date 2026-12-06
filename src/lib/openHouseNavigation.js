const ALBUM_STORAGE_PREFIX = 'hapstr-oh-album-';

export function openHousePath(shareToken, { utmSource, source, from } = {}) {
  if (!shareToken) return null;
  const params = new URLSearchParams();
  if (utmSource) params.set('utm_source', utmSource);
  if (source) params.set('source', source);
  if (from) params.set('from', from);
  const qs = params.toString();
  return `/open-house/${shareToken}${qs ? `?${qs}` : ''}`;
}

export function openHouseUrl(shareToken, options = {}) {
  const path = openHousePath(shareToken, options);
  if (!path) return null;
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

/** QR print URL — always tags traffic as QR Code. */
export function openHouseQrUrl(shareToken) {
  return openHouseUrl(shareToken, { utmSource: 'qr' });
}

export function openHouseAlbumPath(shareToken, albumToken) {
  if (!shareToken || !albumToken) return null;
  return `/open-house/${shareToken}/album/${albumToken}`;
}

export function openHouseAlbumUrl(shareToken, albumToken) {
  const path = openHouseAlbumPath(shareToken, albumToken);
  if (!path) return null;
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export function mintOpenHouseToken() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  return Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 6);
}

export function getStoredAlbum(openHouseId) {
  if (!openHouseId) return null;
  try {
    const raw = localStorage.getItem(`${ALBUM_STORAGE_PREFIX}${openHouseId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.access_token && parsed?.id) return parsed;
  } catch {
    // ignore
  }
  return null;
}

export function storeAlbum(openHouseId, album) {
  if (!openHouseId || !album?.access_token || !album?.id) return;
  try {
    localStorage.setItem(
      `${ALBUM_STORAGE_PREFIX}${openHouseId}`,
      JSON.stringify({
        id: album.id,
        access_token: album.access_token,
        title: album.title || 'My private album',
        folder_number: album.folder_number || null,
      }),
    );
  } catch {
    // ignore
  }
}

export function clearStoredAlbum(openHouseId, albumId) {
  if (!openHouseId) return;
  if (albumId && getStoredAlbum(openHouseId)?.id !== albumId) return;
  try {
    localStorage.removeItem(`${ALBUM_STORAGE_PREFIX}${openHouseId}`);
  } catch {
    // ignore
  }
}

/** URL hash section for a photo: agent | visitor | album */
export function photoHashSection(photo) {
  if (!photo) return 'visitor';
  if (photo.source === 'listing' || photo.source === 'agent') return 'agent';
  if (photo.visibility === 'private' || photo.source === 'album') return 'album';
  return 'visitor';
}

/** Build hash without leading #: photo/<section>/<id> */
export function photoHashKey(photo) {
  if (!photo?.id) return null;
  return `photo/${photoHashSection(photo)}/${encodeURIComponent(String(photo.id))}`;
}

export function parsePhotoHash(hash = typeof window !== 'undefined' ? window.location.hash : '') {
  const raw = String(hash || '').replace(/^#/, '');
  const match = /^photo\/(agent|visitor|album)\/(.+)$/.exec(raw);
  if (!match) return null;
  try {
    return { section: match[1], id: decodeURIComponent(match[2]) };
  } catch {
    return { section: match[1], id: match[2] };
  }
}

export function setPhotoHash(photo) {
  if (typeof window === 'undefined') return;
  const key = photoHashKey(photo);
  if (!key) return;
  const next = `#${key}`;
  if (window.location.hash === next) return;
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${next}`);
}

export function clearPhotoHash() {
  if (typeof window === 'undefined') return;
  if (!window.location.hash) return;
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
}

export function findPhotoInList(photos, parsed) {
  if (!parsed?.id || !Array.isArray(photos)) return null;
  return photos.find((p) => String(p.id) === String(parsed.id)) || null;
}