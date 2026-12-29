/* Service Worker for समग्र प्रगती पत्रक (HPC) — जि. प. प्रा. शाळा, महागाव
 * Offline-ready & PWABuilder compatible (works on GitHub Pages subpaths & root domains)
 */
const CACHE_NAME = 'zpps-mahagaon-hpc-cache-v1';
const RUNTIME_CACHE = 'zpps-mahagaon-hpc-runtime-v1';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './screenshot-wide.png',
  './screenshot-mobile.png'
];

// Install: safely precache available core files and activate immediately
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(new Request(url, { cache: 'reload' }));
            if (response && response.ok) {
              await cache.put(url, response);
            }
          } catch (err) {
            // Skip optional/missing filenames without failing SW installation
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

// Activate: remove outdated caches and take control of open clients
self.addEventListener('activate', (event) => {
  const allowedCaches = [CACHE_NAME, RUNTIME_CACHE];
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => (allowedCaches.includes(key) ? null : caches.delete(key)))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Fetch: Network-First for HTML pages (offline fallback), Stale-While-Revalidate for assets/fonts
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only cache GET requests over http/https
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Navigation requests (HTML documents)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedExact = await caches.match(request);
          if (cachedExact) return cachedExact;
          const cachedIndex = await caches.match('./index.html');
          if (cachedIndex) return cachedIndex;
          const cachedRoot = await caches.match('./');
          if (cachedRoot) return cachedRoot;
          return new Response(
            '<!DOCTYPE html><html lang="mr"><head><meta charset="UTF-8"><title>ऑफलाइन</title></head><body style="font-family:sans-serif;text-align:center;padding:40px;"><h2>अ‍ॅप ऑफलाइन आहे</h2><p>कृपया इंटरनेट कनेक्शन तपासा आणि पुन्हा प्रयत्न करा.</p></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  // Static assets, icons, manifest & Google Fonts: Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
            const copy = networkResponse.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});

// Allow immediate SW updates from the client page
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
