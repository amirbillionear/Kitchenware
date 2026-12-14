const CACHE_VERSION = 'dyson-showroom-v2';
const BASE_PATH = new URL('./', self.location.href).pathname;
const STATIC_PRECACHE = [
  BASE_PATH,
  `${BASE_PATH}fonts/RokhFaNum-ExtraLight.woff2`,
  `${BASE_PATH}fonts/RokhFaNum-Medium.woff2`,
  `${BASE_PATH}fonts/RokhFaNum-Bold.woff2`,
  `${BASE_PATH}fonts/PeydaWeb-Regular.woff2`,
  `${BASE_PATH}fonts/PeydaWeb-Medium.woff2`,
  `${BASE_PATH}fonts/PeydaWeb-SemiBold.woff2`,
  `${BASE_PATH}products/p_00.webp`,
  `${BASE_PATH}products/p_04.webp`,
  `${BASE_PATH}products/p_08.webp`,
  `${BASE_PATH}products/p_12.webp`,
  `${BASE_PATH}products/p_16.webp`,
  `${BASE_PATH}products/p_20.webp`,
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      Promise.allSettled(
        STATIC_PRECACHE.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isCacheableAsset(url) {
  if (url.origin === self.location.origin) {
    return (
      url.pathname.startsWith(`${BASE_PATH}products/`) ||
      url.pathname.startsWith(`${BASE_PATH}fonts/`)
    );
  }
  return (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Skip Vite dev/HMR endpoints
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/@') ||
      url.pathname.startsWith('/node_modules') ||
      url.pathname.startsWith('/src/'))
  ) {
    return;
  }

  // Cache-first for immutable media & font assets
  if (isCacheableAsset(url)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && (response.status === 200 || response.type === 'opaque')) {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          });
        })
      )
    );
    return;
  }

  // Stale-while-revalidate for document navigation
  if (request.mode === 'navigate' || url.pathname === BASE_PATH || url.pathname === `${BASE_PATH}index.html`) {
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        cache.match(BASE_PATH).then((cached) => {
          const networkPromise = fetch(request)
            .then((response) => {
              if (response && response.status === 200) {
                cache.put(BASE_PATH, response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => cached);

          return cached || networkPromise;
        })
      )
    );
  }
});
