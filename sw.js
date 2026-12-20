// Rok 135 — Offline Service Worker for RMNP / Zero-Signal Dark-Sky Launches
const CACHE_NAME = 'rok135-offline-v3';
const CORE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/favicon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];
const EXTERNAL_PRECACHE = [
  'https://cdn.tailwindcss.com',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        await cache.addAll(CORE_URLS);
      } catch (e) {}
      for (const url of EXTERNAL_PRECACHE) {
        try {
          const extReq = new Request(url, { mode: 'no-cors' });
          const res = await fetch(extReq);
          if (res) await cache.put(extReq, res);
        } catch (e) {}
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Bypass SW for live Open-Meteo weather so Rok 135 localStorage cache stays in control
  if (url.hostname === 'api.open-meteo.com') return;

  // App shell (HTML navigation): Network-first online, instant cached launch offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy));
        }
        return res;
      }).catch(() =>
        caches.match(req).then((m) => m || caches.match('./index.html') || caches.match('./'))
      )
    );
    return;
  }

  // Same-origin assets, Tailwind CDN, Fonts, and viewed DSS2 target sky cutouts: Cache-first
  const isCacheableHost =
    url.origin === self.location.origin ||
    url.hostname === 'cdn.tailwindcss.com' ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    url.hostname === 'alasky.cds.unistra.fr';

  if (isCacheableHost) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        });
      })
    );
  }
});
