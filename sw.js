// Brick Game PWA Service Worker (Network-First for fresh deploys, Cache fallback for offline)
const CACHE_NAME = 'brick-game-v1.2.0';
const ASSETS_TO_CACHE = [
  './',
  './manifest.webmanifest',
  './css/base.css',
  './css/device.css',
  './css/lcd.css',
  './js/bg-namespace.js',
  './js/constants.js',
  './js/storage.js',
  './js/audio.js',
  './js/engine.js',
  './js/segments.js',
  './js/renderer.js',
  './js/input.js',
  './js/options.js',
  './js/main.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : Promise.resolve()))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isNavigation = event.request.mode === 'navigate';

  event.respondWith(
    fetch(event.request).then((networkResponse) => {
      if (
        networkResponse &&
        networkResponse.status === 200 &&
        networkResponse.type === 'basic' &&
        !networkResponse.redirected
      ) {
        const clone = networkResponse.clone();
        const cacheKey = isNavigation ? './' : event.request;
        caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, clone));
      }
      return networkResponse;
    }).catch(() => {
      if (isNavigation) {
        return caches.match('./');
      }
      return caches.match(event.request);
    })
  );
});
