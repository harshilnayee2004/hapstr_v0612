import { getStoredAlbum, storeAlbum } from '@/lib/openHouseNavigation';

const PROGRESS_KEY = 'hapstr-guest-tour-progress';

/**
 * Lightweight local progress for guest open-house tours.
 * Albums are restored after login via claimAssets (owner_user_id) + returned tokens.
 */
function readAll() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota / private mode
  }
}

/** Record that the guest took a meaningful action on this open house. */
export function markGuestTourProgress(openHouseToken, patch = {}) {
  if (!openHouseToken) return null;
  const all = readAll();
  const prev = all[openHouseToken] || {};
  const next = {
    ...prev,
    ...patch,
    open_house_token: openHouseToken,
    updated_at: new Date().toISOString(),
    created_at: prev.created_at || new Date().toISOString(),
  };
  all[openHouseToken] = next;
  writeAll(all);
  return next;
}

export function getGuestTourProgress(openHouseToken) {
  if (!openHouseToken) return null;
  return readAll()[openHouseToken] || null;
}

/** Apply album rows returned from guest/claimAssets into local album storage. */
export function restoreClaimedAlbums(albums = []) {
  if (!Array.isArray(albums) || !albums.length) return 0;
  let restored = 0;
  for (const row of albums) {
    const openHouseId = row?.open_house_id;
    if (!openHouseId || !row?.access_token || !row?.id) continue;
    const existing = getStoredAlbum(openHouseId);
    if (existing?.access_token === row.access_token) continue;
    storeAlbum(openHouseId, {
      id: row.id,
      access_token: row.access_token,
      title: row.title || existing?.title || 'My private album',
    });
    restored += 1;
  }
  return restored;
}
