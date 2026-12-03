/*
 * TrainHive web service worker.
 *
 * It keeps copies of the app's own static files only (scripts, fonts, images) so the app reopens
 * quickly, and shows an "offline" page when a page cannot be loaded. It never stores answers from
 * the backend: anything from another origin goes straight to the network, so no member data ends
 * up in this cache. Pages are always asked from the network first, so a new version is picked up
 * on the next load.
 */
const CACHE = 'trainhive-static-v1';
const OFFLINE_URL = '/offline.html';
const STATIC_PREFIXES = ['/_expo/static/', '/assets/', '/icons/'];
const MAX_ENTRIES = 80;

async function storeOfflinePage() {
  const response = await fetch(OFFLINE_URL, { cache: 'reload' });
  if (!response.ok) throw new Error('offline page not available');
  // Some hosts redirect /offline.html to /offline; a redirected response cannot answer a page load.
  const copy = new Response(await response.blob(), {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
  const cache = await caches.open(CACHE);
  await cache.put(OFFLINE_URL, copy);
}

self.addEventListener('install', (event) => {
  event.waitUntil(storeOfflinePage().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('trainhive-') && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function trim(cache) {
  const keys = (await cache.keys()).filter((request) => !request.url.endsWith(OFFLINE_URL));
  // Oldest first: files of earlier versions go before the ones in use.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map((key) => cache.delete(key)));
}

async function fromCacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  // A single-page host answers a missing file with the app's HTML: never keep that as an asset.
  const type = response.headers.get('Content-Type') || '';
  if (response.status === 200 && !type.includes('text/html')) {
    await cache.put(request, response.clone());
    await trim(cache);
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()),
    );
    return;
  }

  if (STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(fromCacheFirst(request));
  }
});
