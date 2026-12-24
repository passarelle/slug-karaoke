// Opens the game even on bad signal. Fresh files win; saved ones step in after 4 seconds.
const CACHE = 'roast-11';
const FILES = ['./', 'mqtt.min.js', 'questions.js?v=11', 'link.js?v=3', 'manifest.json', 'icon-192.png', 'pud.webp', 'pud.js?v=8', 'pud-parts.webp',
  ...['sprout', 'roastie', 'stuffing', 'pig', 'gravy-boat', 'carrot', 'parsnip'].map(n => `plate/${n}.webp`)];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('roast-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), ours = u.href.startsWith(self.registration.scope);
  if (e.request.method !== 'GET' || !(ours || /^fonts\.g(oogleapis|static)\.com$/.test(u.hostname))) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), page = e.request.mode === 'navigate', key = page ? './' : e.request;
    const saved = await c.match(key);
    if (saved && (!ours || u.pathname.endsWith('/mqtt.min.js'))) return saved;
    const net = (page ? fetch(u.href, {cache: 'no-cache'}) : fetch(e.request, ours ? {cache: 'no-cache'} : {}))
      .then(r => { if (r.ok) e.waitUntil(c.put(key, r.clone())); return r; });
    if (!saved) return net;
    return Promise.race([net.then(r => r.ok ? r : saved).catch(() => saved), new Promise(ok => setTimeout(ok, 4000, saved))]);
  })());
});
