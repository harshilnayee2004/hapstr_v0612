/**
 * Search, filter and sort for the realtor's own listings. Pure and read-only:
 * it only reorders / hides rows already loaded, nothing is fetched or written.
 */

export const LISTING_SORTS = [
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'views', label: 'Most views' },
  { id: 'title', label: 'A to Z' },
];

export const LISTING_FILTERS = [
  { id: 'all', label: 'All homes' },
  { id: 'live', label: 'Open house live' },
  { id: 'no-open-house', label: 'No open house' },
  { id: 'needs-pin', label: 'No map pin' },
];

const norm = (v) => String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

function searchText(sc) {
  return norm([sc?.title, sc?.address, sc?.city, sc?.state, sc?.zip, sc?.mls_link].filter(Boolean).join(' '));
}

/** Every word typed must appear somewhere in the listing text (so "austin 787" narrows). */
export function matchesListingQuery(sc, query) {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return true;
  const hay = searchText(sc);
  return words.every((w) => hay.includes(w));
}

function hasPin(sc) {
  if (sc?.lat == null || sc?.lng == null || sc.lat === '' || sc.lng === '') return false;
  const lat = Number(sc.lat);
  const lng = Number(sc.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);
}

function createdMs(sc) {
  const t = Date.parse(sc?.created_date || '');
  return Number.isFinite(t) ? t : 0;
}

/**
 * @param {Array<object>} showcases
 * @param {{ query?: string, filter?: string, sort?: string, openHouseByShowcase?: Record<string, {status?: string}> }} opts
 */
export function filterAndSortListings(showcases, { query = '', filter = 'all', sort = 'newest', openHouseByShowcase = {} } = {}) {
  const rows = (Array.isArray(showcases) ? showcases : []).filter((sc) => {
    if (!matchesListingQuery(sc, query)) return false;
    const oh = openHouseByShowcase[sc?.id];
    if (filter === 'live') return oh?.status === 'active';
    if (filter === 'no-open-house') return !oh;
    if (filter === 'needs-pin') return !hasPin(sc);
    return true;
  });
  const copy = [...rows];
  switch (sort) {
    case 'oldest':
      copy.sort((a, b) => createdMs(a) - createdMs(b));
      break;
    case 'views':
      copy.sort((a, b) => (Number(b?.view_count) || 0) - (Number(a?.view_count) || 0) || createdMs(b) - createdMs(a));
      break;
    case 'title':
      copy.sort((a, b) => norm(a?.title || a?.address).localeCompare(norm(b?.title || b?.address)));
      break;
    default:
      copy.sort((a, b) => createdMs(b) - createdMs(a));
  }
  return copy;
}
