const CACHE_NAME = 'gym-app-v31';

// Ensure all paths match your exact GitHub repository structure
const ASSETS_TO_CACHE = [
  '/my-gym-app/',
  '/my-gym-app/index.html',
  '/my-gym-app/v31/layout.css',
  '/my-gym-app/v31/safety.js',
  '/my-gym-app/v31/app.js',
  '/my-gym-app/v31/plans.js',
  '/my-gym-app/v31/training.js',
  '/my-gym-app/v31/upgrades.js',
  '/my-gym-app/v31/leaderboard.js',
  '/my-gym-app/v31/door.js',
  '/my-gym-app/v31/layout.js',
  '/my-gym-app/fonts/barlow-latin-400-normal.woff2',
  '/my-gym-app/fonts/barlow-latin-600-normal.woff2',
  '/my-gym-app/fonts/barlow-latin-700-normal.woff2',
  '/my-gym-app/fonts/barlow-condensed-latin-800-italic.woff2',
  '/my-gym-app/photos/class.jpg',
  '/my-gym-app/photos/gym.jpg',
  '/my-gym-app/logo-192.png',
  '/my-gym-app/privacy.html',
  '/my-gym-app/rules.html',
  '/my-gym-app/delete-account.html',
  '/my-gym-app/logo.png',
  '/my-gym-app/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE.map(path => new Request(path, { cache: 'reload' })));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Always bypass cache for non-GET requests, Google Apps Script, UNPKG CDN, and Open Food Facts API
    if (
    event.request.method !== 'GET' ||
    event.request.url.includes('script.google.com') ||
    event.request.url.includes('googleusercontent.com') ||
    event.request.url.includes('unpkg.com') ||
    event.request.url.includes('jsdelivr.net') ||
    event.request.url.includes('openfoodfacts.org') ||
    event.request.url.includes('upcitemdb.com')
  ) {
    return;
  }


  // Network-first strategy: tries live GitHub files first, falls back to cache if offline
  // "no-cache" asks GitHub whether each file changed, so a new page never runs with old scripts or the reverse
  const isAppFile = event.request.url.startsWith(self.location.origin);
  event.respondWith(
    fetch(event.request, isAppFile ? { cache: 'no-cache' } : undefined)
      .then((networkResponse) => {
        return caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, networkResponse.clone());
          return networkResponse;
        });
      })
      .catch(() => caches.match(event.request))
  );
});
