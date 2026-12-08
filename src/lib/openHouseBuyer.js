import { base44 } from '@/api/base44Client';
import { ensureGuestClaim, getGuestClaimId, getGuestClaimToken } from '@/lib/guestClaim';
import { isClaimDue, recordClaimFailure, recordClaimSuccess } from '@/lib/guestClaimStatus';
import {
  loadCollectedListings,
  saveCollectedListings,
} from '@/lib/buyerCollectedListings';
import { openHousePath } from '@/lib/openHouseNavigation';
import { DEFAULT_VISIT_STATUS } from '@/lib/buyerCollectVisit';

/**
 * Resolve the storage identity for buyer-collected open-house tours.
 * Guests use their durable claim hash so tours survive reloads before login.
 */
export async function resolveBuyerTourUser(authUser) {
  if (authUser?.id || authUser?.email) return authUser;
  ensureGuestClaim();
  const claimId = await getGuestClaimId();
  return claimId ? { id: `guest-${claimId}` } : { id: 'anonymous' };
}

function openHouseItemId(token) {
  return `open-house-${token}`;
}

function isDeletedTour(user, token) {
  return localStorage.getItem(`oh-deleted:${user.id || user.email}:${token}`) === '1';
}

function buildTourItem({ token, openHouse, showcase, existing }) {
  const now = new Date().toISOString();
  const path = openHousePath(token) || `/open-house/${token}`;
  const absoluteUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${path}`
    : path;

  return {
    id: openHouseItemId(token),
    url: absoluteUrl,
    source: 'open house',
    source_type: 'visited_in_person',
    open_house_token: token,
    open_house_id: openHouse?.id || existing?.open_house_id || null,
    showcase_id: showcase?.id || openHouse?.showcase_id || existing?.showcase_id || null,
    share_token: showcase?.share_token || existing?.share_token || null,
    title: showcase?.address?.trim() || existing?.address?.trim() || openHouse?.title || showcase?.title || existing?.title || 'Open House',
    address: showcase?.address || existing?.address || '',
    price: showcase?.price || existing?.price || '',
    beds: showcase?.beds ?? existing?.beds ?? null,
    baths: showcase?.baths ?? existing?.baths ?? null,
    sqft: showcase?.sqft ?? existing?.sqft ?? null,
    thumbnail_url: showcase?.thumbnail_url || existing?.thumbnail_url || '',
    image_url: existing?.image_url || showcase?.thumbnail_url || '',
    realtor_name: existing?.realtor_name || showcase?.realtor_name || '',
    realtor_photo_url: existing?.realtor_photo_url || showcase?.realtor_photo_url || '',
    realtor_email: existing?.realtor_email || showcase?.realtor_email || '',
    realtor_phone: existing?.realtor_phone || showcase?.realtor_phone || '',
    realtor_license_info: existing?.realtor_license_info || showcase?.realtor_license_info || '',
    open_house_events: Array.isArray(existing?.open_house_events) && existing.open_house_events.length
      ? existing.open_house_events
      : [],
    notes: existing?.notes || 'Visited via HapSTR Open House photo wall',
    liked: existing?.liked || false,
    visit_count: (existing?.visit_count || 0) + 1,
    visit_stage: 'on_site',
    collected_at: existing?.collected_at || now,
    last_visited_at: now,
  };
}

function upsertTourItems(user, nextItem) {
  const items = loadCollectedListings(user);
  const token = nextItem.open_house_token;
  const without = items.filter(
    (item) => item.id !== nextItem.id && item.open_house_token !== token,
  );
  saveCollectedListings(user, [nextItem, ...without].slice(0, 100));
}

const folderClaimRuns = new Map();

/**
 * Link this browser's guest folders (and their photos/notes) to the signed-in account.
 * The backend only fills an empty owner_user_id, so it is safe to repeat; we still run
 * it once per user + guest token per tab session and never block or throw.
 */
export function claimGuestFoldersForUser(authUser, { force = false } = {}) {
  const userId = authUser?.id;
  const claimToken = getGuestClaimToken();
  if (!userId || !claimToken) return Promise.resolve(null);
  const key = `hapstr-folder-claim:${userId}:${claimToken}`;
  try {
    if (sessionStorage.getItem(key) === '1') return Promise.resolve(null);
  } catch {
    // ignore storage errors; the in-memory map below still prevents repeats
  }
  // A failed attempt (for example HTTP 400 while the backend change is not deployed) waits before trying again.
  // The folders stay on this device and are never removed by a failed claim.
  try {
    if (!force && !isClaimDue(localStorage, 'folders')) return Promise.resolve(null);
  } catch {
    // ignore
  }
  if (folderClaimRuns.has(key)) return folderClaimRuns.get(key);
  const remember = (fn) => { try { fn(localStorage); } catch { /* ignore */ } };
  const run = base44.functions.invoke('openhouse/createAlbum', { claim: true, claim_token: claimToken })
    .then((res) => {
      const data = res?.data || res;
      if (!data || data.error || data.ok !== true) {
        remember((st) => recordClaimFailure(st, 'folders', { status: null }));
        return null;
      }
      try { sessionStorage.setItem(key, '1'); } catch { /* ignore */ }
      remember((st) => recordClaimSuccess(st, 'folders'));
      return data;
    })
    .catch((err) => {
      remember((st) => recordClaimFailure(st, 'folders', err));
      return null;
    })
    .finally(() => { folderClaimRuns.delete(key); });
  folderClaimRuns.set(key, run);
  return run;
}

/**
 * After login, pull guest open-house tours into the signed-in buyer shortlist.
 */
export async function mergeGuestOpenHouseToursIntoUser(authUser, { force = false } = {}) {
  if (!authUser?.id && !authUser?.email) return;
  await claimGuestFoldersForUser(authUser, { force });
  ensureGuestClaim();
  const claimId = await getGuestClaimId();
  if (!claimId) return;

  const guestUser = { id: `guest-${claimId}` };
  const guestTours = loadCollectedListings(guestUser).filter(
    (item) => item.open_house_token || item.source === 'open house',
  );
  if (!guestTours.length) return;

  const userItems = loadCollectedListings(authUser);
  const byToken = new Map();
  for (const item of userItems) {
    if (item.open_house_token) byToken.set(item.open_house_token, item);
  }

  let changed = false;
  for (const guest of guestTours) {
    const token = guest.open_house_token;
    if (!token || isDeletedTour(authUser, token)) continue;
    const existing = byToken.get(token);
    if (!existing) {
      byToken.set(token, guest);
      changed = true;
      continue;
    }
    const guestVisits = guest.visit_count || 1;
    const userVisits = existing.visit_count || 1;
    if (guestVisits > userVisits
      || new Date(guest.last_visited_at || 0) > new Date(existing.last_visited_at || 0)) {
      byToken.set(token, {
        ...existing,
        ...guest,
        id: openHouseItemId(token),
        visit_count: Math.max(guestVisits, userVisits),
        collected_at: existing.collected_at || guest.collected_at,
      });
      changed = true;
    }
  }

  if (!changed) return;

  const nonTours = userItems.filter(
    (item) => !(item.open_house_token || item.source === 'open house'),
  );
  const mergedTours = Array.from(byToken.values());
  saveCollectedListings(authUser, [...mergedTours, ...nonTours].slice(0, 100));
}

/**
 * Record (or bump) an open-house visit into the buyer shortlist.
 * Uses source_type visited_in_person so it shows up in the buyer journey.
 */
export async function recordOpenHouseTour(authUser, { token, openHouse, showcase } = {}) {
  if (!token) return null;
  const user = await resolveBuyerTourUser(authUser);
  if (localStorage.getItem(`oh-deleted:${user.id || user.email}:${token}`) === '1') return null;
  const items = loadCollectedListings(user);
  const existing = items.find((item) => item.id === openHouseItemId(token) || item.open_house_token === token);
  const nextItem = buildTourItem({ token, openHouse, showcase, existing });
  upsertTourItems(user, nextItem);

  // Also write under guest key when signed in so a later device/session still has a trail
  // is unnecessary; when guest, `user` is already guest-{claim}.
  if (authUser?.id || authUser?.email) {
    await mergeGuestOpenHouseToursIntoUser(authUser);
  }

  return nextItem;
}

/**
 * Move an open-house tour back into the Collect shortlist.
 * Clears the tour linkage (token/ids/visit stamps) on the matching collected
 * item so it leaves the Open houses list and reappears under Collect. Prefers
 * the original collected listing when both it and an auto-generated tour stub
 * exist, dropping the duplicate stub.
 */
export async function moveTourBackToCollect(authUser, openHouseToken) {
  if (!openHouseToken) return false;
  const user = await resolveBuyerTourUser(authUser);
  const items = loadCollectedListings(user);
  const matched = items.filter((it) => it.open_house_token === openHouseToken);
  if (!matched.length) return false;

  const resetOne = (item) => {
    const cleared = { ...item };
    delete cleared.open_house_token;
    delete cleared.open_house_id;
    delete cleared.showcase_id;
    delete cleared.share_token;
    delete cleared.visit_count;
    delete cleared.last_visited_at;
    cleared.visit_status = DEFAULT_VISIT_STATUS;
    if (cleared.source === 'open house') {
      cleared.source = 're-added from open houses';
      cleared.source_type = 'moved_back';
    }
    return cleared;
  };

  const realCollected = matched.find(
    (it) => it.url && !/\/open-house\//.test(it.url) && it.source !== 'open house',
  );
  const keep = resetOne(realCollected || matched[0]);
  const rest = items.filter((it) => it.open_house_token !== openHouseToken);
  saveCollectedListings(user, [keep, ...rest].slice(0, 100));
  return true;
}

export async function removeOpenHouseTour(authUser, token) {
  const owner = await resolveBuyerTourUser(authUser);
  const guest = await resolveBuyerTourUser(null);
  for (const identity of [owner, guest]) {
    saveCollectedListings(identity, loadCollectedListings(identity).filter((item) => item.open_house_token !== token));
    localStorage.setItem(`oh-deleted:${identity.id || identity.email}:${token}`, '1');
  }
}

export async function restoreOpenHouseTour(authUser, tour) {
  const owner = await resolveBuyerTourUser(authUser);
  const guest = await resolveBuyerTourUser(null);
  for (const identity of [owner, guest]) {
    localStorage.removeItem(`oh-deleted:${identity.id || identity.email}:${tour.token}`);
  }
  return recordOpenHouseTour(authUser, tour);
}

export async function listOpenHouseTours(authUser) {
  if (authUser?.id || authUser?.email) {
    await mergeGuestOpenHouseToursIntoUser(authUser);
  }
  const user = await resolveBuyerTourUser(authUser);
  const local = loadCollectedListings(user);
  const albums = [];
  let cursor;
  do {
    const { data } = await base44.functions.invoke('openhouse/createAlbum', {
      list_only: true, claim_token: ensureGuestClaim(), cursor,
    });
    if (data?.error) throw new Error(data.error);
    albums.push(...(data.albums || []));
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);
  const folders = albums.filter((album) => album.open_house_token).map((album) => {
    const previous = local.find((item) => item.album_id === album.id)
      || local.find((item) => item.open_house_token === album.open_house_token) || {};
    return { ...previous, id: `album-${album.id}`, album_id: album.id,
      album_access_token: album.access_token, open_house_id: album.open_house_id,
      open_house_token: album.open_house_token, showcase_id: album.showcase_id,
      source: 'open house', title: album.title, address: album.title === 'My private album' ? '' : album.title,
      collected_at: album.created_date, last_visited_at: album.created_date,
      photo_count: album.photo_count, video_count: album.video_count };
  });
  return folders.sort((a, b) => new Date(b.collected_at || 0) - new Date(a.collected_at || 0));
}

/**
 * Planned visits: listings the buyer has staged for an on-site tour but hasn't
 * captured yet. They carry an open-house token (so the tour can resume) and a
 * visit_stage of 'planned'; recording an actual tour flips that to 'on_site'.
 */
export async function listPlannedVisits(authUser) {
  if (authUser?.id || authUser?.email) {
    await mergeGuestOpenHouseToursIntoUser(authUser).catch(() => {});
  }
  const user = await resolveBuyerTourUser(authUser);
  return loadCollectedListings(user)
    .filter((item) => item.open_house_token && item.visit_stage === 'planned')
    .sort((a, b) => new Date(a.planned_date || a.planned_at || 0) - new Date(b.planned_date || b.planned_at || 0));
}

/** Previous-tour picker: any other visited open house, with or without a linked listing. */
export function isEligiblePreviousTour(tour, currentToken) {
  const token = tour?.open_house_token;
  if (!token || (token === currentToken && !tour.album_id)) return false;
  return Boolean(tour.open_house_id || token);
}

/**
 * Backfill open_house_id / showcase_id for legacy localStorage tour rows.
 */
export async function enrichOpenHouseTours(tours = []) {
  const enriched = [];
  for (const tour of tours) {
    if (!tour?.open_house_token) {
      enriched.push(tour);
      continue;
    }
    if (tour.open_house_id && tour.showcase_id) {
      enriched.push(tour);
      continue;
    }
    try {
      const rows = await base44.entities.OpenHouse.filter(
        { share_token: tour.open_house_token },
        '-created_date',
        1,
      );
      const oh = rows?.[0];
      if (!oh) {
        enriched.push(tour);
        continue;
      }
      enriched.push({
        ...tour,
        open_house_id: tour.open_house_id || oh.id || null,
        showcase_id: tour.showcase_id || oh.showcase_id || null,
        title: tour.title || oh.title || tour.title,
      });
    } catch {
      enriched.push(tour);
    }
  }
  return enriched;
}

export function filterEligiblePreviousTours(tours, currentToken) {
  // Keep every tour we have a share token for. The list is read from local
  // storage and must not disappear just because a listing lookup failed.
  return (tours || []).filter((t) => isEligiblePreviousTour(t, currentToken));
}

export function buyerDashboardHref({ redirectOpenHouseToken } = {}) {
  if (redirectOpenHouseToken) {
    return `/my-properties/open-houses?focus=${encodeURIComponent(redirectOpenHouseToken)}`;
  }
  return '/my-properties/dashboard';
}

export function buyerDashboardLoginHref(options = {}) {
  const dest = buyerDashboardHref(options);
  return `/login?redirect=${encodeURIComponent(dest)}`;
}