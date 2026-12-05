// Lets Kutitap open with no internet (the data itself is kept on the phone by the app).
// - the page (index.html) is network-first: you always get the newest version when online, the saved copy when offline
// - app files (/assets/...) have a new name on every release, so a saved copy is always the right one
// - fonts are saved the first time they load
// - Firebase / Firestore / sign-in traffic is never touched
const CACHE = 'kutitap-mobile-v2';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch('/', { cache: 'reload' });
      await cache.put('/index.html', res.clone());
      const html = await res.text();
      const files = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
      await Promise.all(files.map((f) => cache.add(f).catch(() => {})));
    } catch (e) { /* first visit while offline: nothing to save yet */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

// the page sends the files it has already loaded (pictures, fonts...) so they are saved too
self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'CACHE_URLS') return;
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all((event.data.urls || []).map((u) => cache.add(u).catch(() => {})))));
});

const withTimeout = (p, ms) => new Promise((resolve, reject) => { const t = setTimeout(() => reject(new Error('timeout')), ms); p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); }); });

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await withTimeout(fetch(req), 4000);
        if (res && res.ok) cache.put('/index.html', res.clone());
        return res;
      } catch (e) {
        return (await cache.match('/index.html')) || (await cache.match('/')) || Response.error();
      }
    })());
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !FONT_HOSTS.includes(url.hostname)) return; // Firebase etc. go straight to the network

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const refresh = fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; });
    if (hit) { if (!url.pathname.startsWith('/assets/')) refresh.catch(() => {}); return hit; }
    return refresh;
  })());
});
