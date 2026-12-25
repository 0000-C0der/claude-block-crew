// Works offline: fresh files when online, the saved copy when not.
// Caches are shared by every app on this site, so only touch names starting "berri-".
const C = 'berri-5';
const FILES = ['./', 'style.css?v=5', 'art.js?v=5', 'brain.js?v=5', 'app.js?v=5', 'field.js?v=5', 'three.module.min.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('berri-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !(u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith(caches.open(C).then(async c => {
    try { const r = await fetch(e.request); if (r.ok || r.type === 'opaque') e.waitUntil(c.put(e.request, r.clone())); return r; }
    catch (err) { const hit = await c.match(e.request, { ignoreSearch: u.origin === location.origin }); if (hit) return hit; throw err; }
  }));
});
