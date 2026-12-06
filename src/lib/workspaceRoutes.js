/**
 * Single source of truth for realtor (/app) and buyer (/my-properties) navigation:
 * tab membership, page titles, and the "back" parent for every workspace page.
 * Pure data + functions (no React) so it can be unit tested with node:test.
 */

export const REALTOR_HOME = '/app';
export const BUYER_HOME = '/my-properties/dashboard';

/** Primary destinations — same order on the phone tab bar and the desktop rail. */
export const REALTOR_TABS = [
  { id: 'home', path: '/app', label: 'Home', exact: true },
  { id: 'listings', path: '/app/listings', label: 'Listings' },
  { id: 'open-houses', path: '/app/open-houses', label: 'Open houses' },
  { id: 'buyers', path: '/app/buyer-intelligence', label: 'Buyers' },
  { id: 'messages', path: '/app/messages', label: 'Messages', badgeKey: 'messages' },
];

/** Secondary realtor destinations — shown in the phone "More" sheet. */
export const REALTOR_MORE = [
  { id: 'reports', path: '/app/analytics', label: 'Reports', hint: 'Visitors and interest over time' },
  { id: 'listing-history', path: '/app/listing-history', label: 'Listing link history', hint: 'Every listing link you have added' },
  { id: 'settings', path: '/app/settings', label: 'Profile & settings', hint: 'Your card, photo and account' },
];

export const BUYER_TABS = [
  { id: 'home', path: '/my-properties/dashboard', label: 'Home', exact: true },
  { id: 'browse', path: '/my-properties/collect', label: 'Browse' },
  { id: 'open-houses', path: '/my-properties/open-houses', label: 'Open houses' },
  { id: 'compare', path: '/my-properties/compare', label: 'Compare' },
  { id: 'messages', path: '/my-properties/messages', label: 'Messages', badgeKey: 'messages' },
];

export const BUYER_MORE = [
  { id: 'offer', path: '/my-properties/offer', label: 'Offer', hint: 'Draft an offer with your agent' },
  { id: 'calendar', path: '/my-properties/calendar', label: 'Calendar', hint: 'Dates you saved' },
  { id: 'shared', path: '/my-properties/shared', label: 'From your agent', hint: 'Homes your realtor sent' },
  { id: 'map', path: '/my-properties/map', label: '3D map', hint: 'See homes in place' },
  { id: 'business-cards', path: '/my-properties/business-cards', label: 'Business cards', hint: 'Cards from agents you met' },
  { id: 'affordability', path: '/my-properties/affordability', label: 'Affordability', hint: 'What you can comfortably pay' },
];

/**
 * Page metadata. `pattern` is matched against the pathname (":param" = one segment).
 * `parent` is where the back button goes when there is no in-app history.
 * `hideTopBar` keeps full-height pages (chat) free of the phone top bar.
 */
const ROUTES = [
  // Realtor
  { pattern: '/app', title: 'Home', workspace: 'realtor', tab: 'home' },
  { pattern: '/app/listings', title: 'Listings', workspace: 'realtor', tab: 'listings' },
  { pattern: '/app/open-houses', title: 'Open houses', workspace: 'realtor', tab: 'open-houses' },
  { pattern: '/app/open-houses/:id', title: 'Open house', workspace: 'realtor', tab: 'open-houses', parent: '/app/open-houses' },
  { pattern: '/app/buyer-intelligence', title: 'Buyers', workspace: 'realtor', tab: 'buyers' },
  { pattern: '/app/messages', title: 'Messages', workspace: 'realtor', tab: 'messages', hideTopBar: true },
  { pattern: '/app/analytics', title: 'Reports', workspace: 'realtor', tab: 'more', parent: '/app' },
  { pattern: '/app/listing-history', title: 'Listing link history', workspace: 'realtor', tab: 'more', parent: '/app/listings' },
  { pattern: '/app/settings', title: 'Profile & settings', workspace: 'realtor', tab: 'more', parent: '/app' },
  { pattern: '/app/property/:id', title: 'Property', workspace: 'realtor', tab: 'listings', parent: '/app/listing-history' },
  { pattern: '/app/showcase', title: '3D showcase', workspace: 'realtor', tab: 'listings', parent: '/app/listings' },
  { pattern: '/app/map', title: 'Map', workspace: 'realtor', tab: 'listings', parent: '/app/listings' },
  // Buyer
  { pattern: '/my-properties/dashboard', title: 'Home', workspace: 'buyer', tab: 'home' },
  { pattern: '/my-properties/collect', title: 'Browse', workspace: 'buyer', tab: 'browse' },
  { pattern: '/my-properties/open-houses', title: 'Open houses', workspace: 'buyer', tab: 'open-houses' },
  { pattern: '/my-properties/compare', title: 'Compare', workspace: 'buyer', tab: 'compare' },
  { pattern: '/my-properties/messages', title: 'Messages', workspace: 'buyer', tab: 'messages', hideTopBar: true },
  { pattern: '/my-properties/offer', title: 'Offer', workspace: 'buyer', tab: 'more', parent: '/my-properties/compare' },
  { pattern: '/my-properties/affordability', title: 'Affordability', workspace: 'buyer', tab: 'more', parent: '/my-properties/compare' },
  { pattern: '/my-properties/calendar', title: 'Calendar', workspace: 'buyer', tab: 'more', parent: BUYER_HOME },
  { pattern: '/my-properties/shared', title: 'From your agent', workspace: 'buyer', tab: 'more', parent: BUYER_HOME },
  { pattern: '/my-properties/map', title: '3D map', workspace: 'buyer', tab: 'more', parent: BUYER_HOME },
  { pattern: '/my-properties/business-cards', title: 'Business cards', workspace: 'buyer', tab: 'more', parent: BUYER_HOME },
];

function normalize(pathname = '') {
  const clean = String(pathname).split(/[?#]/)[0] || '/';
  return clean.length > 1 ? clean.replace(/\/+$/, '') : clean;
}

function matches(pattern, pathname) {
  const a = pattern.split('/');
  const b = pathname.split('/');
  if (a.length !== b.length) return false;
  return a.every((seg, i) => (seg.startsWith(':') ? b[i].length > 0 : seg === b[i]));
}

/** Metadata for a pathname, or null when the page is not a workspace page. */
export function getRouteMeta(pathname) {
  const path = normalize(pathname);
  const hit = ROUTES.find((r) => matches(r.pattern, path));
  if (!hit) return null;
  return { ...hit, path, isTabRoot: !hit.parent };
}

export function workspaceOf(pathname) {
  const path = normalize(pathname);
  if (path === '/app' || path.startsWith('/app/')) return 'realtor';
  if (path === '/my-properties' || path.startsWith('/my-properties/')) return 'buyer';
  return null;
}

export function workspaceHome(workspace) {
  return workspace === 'buyer' ? BUYER_HOME : REALTOR_HOME;
}

/** Where "Back" goes when the history stack has no earlier in-app entry. */
export function getBackTarget(pathname) {
  const meta = getRouteMeta(pathname);
  if (meta?.parent) return meta.parent;
  const ws = workspaceOf(pathname);
  return ws ? workspaceHome(ws) : '/';
}

export function tabsFor(workspace) {
  return workspace === 'buyer' ? BUYER_TABS : REALTOR_TABS;
}

export function moreFor(workspace) {
  return workspace === 'buyer' ? BUYER_MORE : REALTOR_MORE;
}

/** Is `item` (a tab or more entry) the active destination for `pathname`? */
export function isNavItemActive(pathname, item) {
  const path = normalize(pathname);
  if (item.exact) return path === item.path;
  return path === item.path || path.startsWith(`${item.path}/`);
}

/** Id of the tab that owns `pathname` ("more" for secondary pages). */
export function activeTabId(pathname) {
  return getRouteMeta(pathname)?.tab ?? null;
}

/** Browser tab / window title: "Listings · HapSTR". */
export function documentTitleFor(pathname) {
  const meta = getRouteMeta(pathname);
  return meta ? `${meta.title} · HapSTR` : 'HapSTR';
}
