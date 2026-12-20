// Fieldbook service worker: lets the app open and work offline.
// Only the two home URLs share Fieldbook's offline entry. Examples live independently.
const CACHE = 'fieldbook-v3';
const PDF_LIBRARY = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  // Reuse the existing PDF dependency so a CDN outage cannot strand an old worker.
  e.waitUntil(caches.open(CACHE).then(async c => {
    const cached = await c.match(PDF_LIBRARY);
    await c.addAll(cached ? CORE : [...CORE, PDF_LIBRARY]);
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // A worker update must leave unrelated caches on this origin alone.
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^fieldbook-v\d+$/.test(k) && k !== CACHE)
    .map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const home = new URL('./', self.location.href);
  const url = new URL(req.url);
  if (url.origin === home.origin && (url.pathname === home.pathname + 'lot-and-keep' ||
      url.pathname.startsWith(home.pathname + 'lot-and-keep/'))) return;
  if (req.mode === 'navigate') {
    if (url.origin !== home.origin || (url.pathname !== home.pathname && url.pathname !== home.pathname + 'index.html')) return;
    e.respondWith(fetch(req).then(res => {
      if (res.ok && !res.redirected && /text\/html/i.test(res.headers.get('Content-Type') || '')) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
