import { lazy } from 'react';

/**
 * Code-split workspace pages. Each page loads on first visit (inside the shell's
 * Suspense skeleton) and can be warmed early with preloadPath() — the tab bar
 * and rail call it on hover / touch, and the shell warms the tab roots when idle.
 */

const RELOAD_KEY = 'hapstr-chunk-reload-at';

/**
 * After a deploy, an open tab may ask for a chunk that no longer exists.
 * Reload once (at most every 30 s) to pick up the new build instead of crashing.
 */
function lazyPage(loader) {
  let promise = null;
  const load = () => {
    if (!promise) {
      promise = loader().catch((err) => {
        promise = null;
        const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
        if (Date.now() - last > 30_000) {
          sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
          window.location.reload();
          return new Promise(() => {});
        }
        throw err;
      });
    }
    return promise;
  };
  const Component = lazy(load);
  Component.preload = load;
  return Component;
}

// Realtor
export const Dashboard = lazyPage(() => import('@/pages/Dashboard'));
export const Listings = lazyPage(() => import('@/pages/Listings'));
export const OpenHouses = lazyPage(() => import('@/pages/OpenHouses'));
export const OpenHouseActivity = lazyPage(() => import('@/pages/OpenHouseActivity'));
export const BuyerIntelligence = lazyPage(() => import('@/pages/BuyerIntelligence'));
export const Messages = lazyPage(() => import('@/pages/Messages'));
export const Analytics = lazyPage(() => import('@/pages/Analytics'));
export const SettingsPage = lazyPage(() => import('@/pages/SettingsPage'));
export const ListingHistory = lazyPage(() => import('@/pages/ListingHistory'));
export const PropertyDetail = lazyPage(() => import('@/pages/PropertyDetail'));
export const ShowcaseStudio = lazyPage(() => import('@/pages/ShowcaseStudio'));
export const MapView = lazyPage(() => import('@/pages/MapView'));

// Buyer
export const MyProperties = lazyPage(() => import('@/pages/MyProperties'));
export const CollectListings = lazyPage(() => import('@/pages/buyer/CollectListings'));
export const BuyerOpenHouses = lazyPage(() => import('@/pages/buyer/BuyerOpenHouses'));
export const CompareHomes = lazyPage(() => import('@/pages/buyer/CompareHomes'));
export const BuyerMessages = lazyPage(() => import('@/pages/buyer/BuyerMessages'));
export const GenerateOffer = lazyPage(() => import('@/pages/buyer/GenerateOffer'));
export const Affordability = lazyPage(() => import('@/pages/buyer/Affordability'));
export const BuyerCalendar = lazyPage(() => import('@/pages/buyer/BuyerCalendar'));
export const SharedByRealtor = lazyPage(() => import('@/pages/buyer/SharedByRealtor'));
export const Buyer3DMap = lazyPage(() => import('@/pages/buyer/Buyer3DMap'));
export const BuyerBusinessCards = lazyPage(() => import('@/pages/buyer/BuyerBusinessCards'));

const PRELOADERS = {
  '/app': Dashboard,
  '/app/listings': Listings,
  '/app/open-houses': OpenHouses,
  '/app/buyer-intelligence': BuyerIntelligence,
  '/app/messages': Messages,
  '/app/analytics': Analytics,
  '/app/settings': SettingsPage,
  '/app/listing-history': ListingHistory,
  '/my-properties/dashboard': MyProperties,
  '/my-properties/collect': CollectListings,
  '/my-properties/open-houses': BuyerOpenHouses,
  '/my-properties/compare': CompareHomes,
  '/my-properties/messages': BuyerMessages,
  '/my-properties/offer': GenerateOffer,
  '/my-properties/affordability': Affordability,
  '/my-properties/calendar': BuyerCalendar,
  '/my-properties/shared': SharedByRealtor,
  '/my-properties/map': Buyer3DMap,
  '/my-properties/business-cards': BuyerBusinessCards,
};

/** Start downloading a page's code before the user taps it. Safe to call repeatedly. */
export function preloadPath(path) {
  const page = PRELOADERS[path];
  if (page?.preload) page.preload().catch(() => {});
}

/** Warm a list of paths when the browser is idle (no-op on slow / data-saver connections). */
export function preloadWhenIdle(paths) {
  if (typeof window === 'undefined') return () => {};
  const conn = navigator.connection;
  if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType || '')) return () => {};
  const run = () => paths.forEach(preloadPath);
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(run, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const t = window.setTimeout(run, 2000);
  return () => window.clearTimeout(t);
}
