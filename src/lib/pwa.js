import { useEffect } from 'react';

/**
 * PWA helpers.
 *
 * Service worker policy (see public/sw.js and docs/navigation-map.md):
 * - Registered only in production builds, or in dev when VITE_ENABLE_SW=1.
 * - Kill switch: visiting any page with ?sw=off unregisters it and clears its caches.
 * - Any other (legacy / foreign) service worker on this origin is still removed,
 *   which preserves the old "unregister stale workers" safety net in main.jsx.
 */
export const SW_URL = '/sw.js';
const SW_CACHE_PREFIX = 'hapstr-shell-';

export function serviceWorkerEnabled(env = import.meta.env, search = typeof window !== 'undefined' ? window.location.search : '') {
  if (/[?&]sw=off\b/.test(search)) return false;
  return Boolean(env?.PROD) || env?.VITE_ENABLE_SW === '1';
}

async function clearShellCaches() {
  if (typeof caches === 'undefined') return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith(SW_CACHE_PREFIX)).map((k) => caches.delete(k)));
}

export async function setupServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const enabled = serviceWorkerEnabled();
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      regs.map((reg) => {
        const url = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
        const ours = url.endsWith(SW_URL);
        if (!ours || !enabled) return reg.unregister();
        return null;
      }),
    );
    if (!enabled) {
      await clearShellCaches();
      // A worker that controlled this page may refill its cache once more; sweep again.
      window.setTimeout(() => { clearShellCaches().catch(() => {}); }, 3000);
      return;
    }
    const reg = await navigator.serviceWorker.register(SW_URL, { scope: '/', updateViaCache: 'none' });
    // Check for a new build when the app comes back to the foreground.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  } catch {
    // Service workers are an enhancement; never block the app.
  }
}

const MANIFESTS = {
  realtor: '/manifest.webmanifest',
  buyer: '/manifest-buyer.webmanifest',
};

/** Point <link rel="manifest"> at the workspace you are in, so "Add to Home Screen" opens that workspace. */
export function usePwaManifest(workspace) {
  useEffect(() => {
    const href = MANIFESTS[workspace];
    if (!href || typeof document === 'undefined') return;
    let link = document.querySelector('link[rel="manifest"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'manifest';
      document.head.appendChild(link);
    }
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  }, [workspace]);
}
