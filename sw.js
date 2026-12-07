const CACHE_NAME = 'plinthwise-v2.8';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './assets/css/app.css',
  './assets/fonts/fonts.css',
  './assets/fonts/poppins-latin-400-normal.woff2',
  './assets/fonts/poppins-latin-500-normal.woff2',
  './assets/fonts/poppins-latin-600-normal.woff2',
  './assets/fonts/poppins-latin-700-normal.woff2',
  './assets/fonts/poppins-latin-800-normal.woff2',
  './assets/fonts/ibm-plex-mono-latin-500-normal.woff2',
  './assets/fonts/ibm-plex-mono-latin-600-normal.woff2',
  './favicon.ico',
  './icons/icon-192.png',
  './icons/logo.png',
  './icons/favicon.png',
  './icons/favicon-32.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './assets/images/construction_hero.webp',
  './assets/images/construction_hero.jpg',
  './assets/js/engine.js',
  './assets/js/storage.js',
  './assets/js/boq.js',
  './assets/js/materials.js',
  './assets/js/suppliers.js',
  './assets/js/takeoff-canvas.js',
  './assets/js/quotations.js',
  './assets/js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Network first for HTML navigation so updates appear immediately
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then((networkResponse) => {
        return caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, networkResponse.clone());
          return networkResponse;
        });
      }).catch(() => {
        return caches.match('./index.html');
      })
    );
    return;
  }

  // Stale-while-revalidate for other assets
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse.clone()));
        }
        return networkResponse;
      }).catch(() => cachedResponse);
      return cachedResponse || fetchPromise;
    })
  );
});
