// THB ⇄ EUR service worker: cache-first app shell so the app opens with no connection.
// Bump VERSION whenever any file changes so phones pick up the new build.
const VERSION = 'thb-eur-v1.0.1';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png'
];
const OPTIONAL = [
  './splash/splash-1320x2868.png', './splash/splash-1206x2622.png', './splash/splash-1290x2796.png',
  './splash/splash-1260x2736.png', './splash/splash-1179x2556.png', './splash/splash-1170x2532.png',
  './splash/splash-1284x2778.png', './splash/splash-1125x2436.png', './splash/splash-1242x2688.png',
  './splash/splash-828x1792.png', './splash/splash-750x1334.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })));
    await Promise.all(OPTIONAL.map((u) => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // rate APIs go straight to the network

  if (req.mode === 'navigate') {
    // Serve the cached page instantly; refresh the cached copy in the background.
    // Background refresh registered synchronously (Safari is strict about late waitUntil calls).
    const net = fetch(req).then(async (res) => {
      if (res && res.ok) await (await caches.open(VERSION)).put('./index.html', res.clone());
      return res;
    }).catch(() => null);
    e.waitUntil(net);
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = (await c.match('./index.html')) || (await c.match('./'));
      if (hit) return hit;
      return (await net) || new Response('<h1>Offline</h1><p>Open the app once while online.</p>', { status: 503, headers: { 'Content-Type': 'text/html' } });
    })());
    return;
  }

  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) c.put(req, res.clone());
      return res;
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});
