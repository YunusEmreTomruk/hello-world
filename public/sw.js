/**
 * NEXOMAT service worker — restocker PWA offline support.
 * Pick list pages are cached stale-while-revalidate so they remain usable in
 * warehouses with poor connectivity. Mutations made offline are queued by the
 * app (localStorage) and replayed on reconnect.
 */
const CACHE = 'nexomat-v1';
const OFFLINE_PATHS = ['/inventory/picklists', '/inventory', '/inventory/routes'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(OFFLINE_PATHS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (!OFFLINE_PATHS.some((p) => url.pathname.startsWith(p))) return;

  // Stale-while-revalidate
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(event.request);
      const network = fetch(event.request)
        .then((response) => {
          if (response.ok) cache.put(event.request, response.clone());
          return response;
        })
        .catch(() => cached);
      return cached ?? network;
    })
  );
});
