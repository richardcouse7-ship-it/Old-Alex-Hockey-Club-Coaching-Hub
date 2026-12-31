// Old Alexandra Hockey Club Coaching Hub Service Worker
const CACHE_NAME = 'old-alex-hub-v7';
const RELATIVE_STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './crest.jpg',
  './icon-192.svg',
  './icon-512.svg',
];

function resolveScopeAsset(relativePath) {
  return new URL(relativePath, self.registration.scope).toString();
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          RELATIVE_STATIC_ASSETS.map((asset) => {
            const url = resolveScopeAsset(asset);
            return fetch(url)
              .then((res) => {
                if (res.ok) return cache.put(url, res);
              })
              .catch(() => {});
          })
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Only handle standard HTTP GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Ignore browser extensions, hot module reload websockets, Vite internals, and dev source modules
  if (
    !url.protocol.startsWith('http') ||
    url.pathname.includes('/@') ||
    url.pathname.includes('__vite') ||
    url.pathname.includes('/src/') ||
    url.pathname.includes('/node_modules/') ||
    url.search.includes('t=') ||
    url.search.includes('import')
  ) {
    return;
  }

  const isHtmlNavigation =
    event.request.mode === 'navigate' ||
    Boolean(event.request.headers.get('accept')?.includes('text/html'));

  // Network-first for HTML navigation so newly deployed GitHub Pages builds load on first refresh
  if (isHtmlNavigation) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return (
            (await caches.match(event.request)) ||
            (await caches.match(resolveScopeAsset('./index.html'))) ||
            (await caches.match(resolveScopeAsset('./'))) ||
            new Response('Offline — resource unavailable in cache.', {
              status: 503,
              statusText: 'Service Unavailable',
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(event.request);

      const networkFetch = fetch(event.request)
        .then(async (networkResponse) => {
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        })
        .catch(async () => {
          if (cachedResponse) return cachedResponse;

          if (event.request.headers.get('accept')?.includes('text/html')) {
            const indexFallback =
              (await caches.match(resolveScopeAsset('./index.html'))) ||
              (await caches.match(resolveScopeAsset('./')));
            if (indexFallback) return indexFallback;
          }

          return new Response('Offline — resource unavailable in cache.', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        });

      return cachedResponse || networkFetch;
    })()
  );
});
