/* HapSTR app-shell service worker (hand-written, no build step).
 *
 * What it caches:   the app shell (index.html), hashed build files under /assets/,
 *                   icons, manifests and fonts from fonts.googleapis/gstatic.
 * What it NEVER caches: /api/*, any non-GET request, any request with an
 *                   Authorization header, any other cross-origin request
 *                   (Base44, PostHog, Amplitude, Cesium, Google tiles, media) and
 *                   any response that is not a plain 200 basic/cors response.
 * Navigations:      network-first; the cached shell is used only when offline.
 * Updates:          a new sw.js installs in the background, activates immediately
 *                   (skipWaiting + clients.claim) and deletes older caches. Hashed
 *                   assets make this safe; the next navigation gets the new HTML.
 */
const VERSION = 'v1';
const SHELL_CACHE = `hapstr-shell-${VERSION}`;
const ASSET_CACHE = `hapstr-shell-assets-${VERSION}`;
const SHELL_URL = '/index.html';
const PRECACHE = [SHELL_URL, '/manifest.webmanifest', '/manifest-buyer.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('hapstr-shell-') && k !== SHELL_CACHE && k !== ASSET_CACHE).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

const MAX_ASSETS = 150;
async function trim(cache) {
  const keys = await cache.keys();
  if (keys.length > MAX_ASSETS) await Promise.all(keys.slice(0, keys.length - MAX_ASSETS).map((k) => cache.delete(k)));
}

function isCacheableResponse(res) {
  return res && res.status === 200 && (res.type === 'basic' || res.type === 'cors');
}

function isStaticAsset(url) {
  if (url.origin === self.location.origin) {
    return url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || /\.webmanifest$/.test(url.pathname);
  }
  return FONT_HOSTS.includes(url.hostname);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('authorization')) return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return;

  // Page loads: always try the network first so users get the latest build.
  if (req.mode === 'navigate') {
    if (url.origin !== self.location.origin) return;
    event.respondWith(
      fetch(req).catch(() => caches.match(SHELL_URL).then((r) => r || Response.error())),
    );
    return;
  }

  if (!isStaticAsset(url)) return;

  // Hashed build files, icons, fonts: cache-first (their names change on every build).
  event.respondWith(
    caches.open(ASSET_CACHE).then(async (cache) => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (isCacheableResponse(res)) cache.put(req, res.clone()).then(() => trim(cache)).catch(() => {});
      return res;
    }),
  );
});
