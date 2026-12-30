/* Keeps Inkpals on the device, so it opens and answers with no internet.
   This web address is shared with other apps: only caches that start with "inkpals-" are ever touched.
   Pictures from other sites are left to the browser: passing them through here would make the drawing service refuse them. */
const VERSION = 'inkpals-shell-2026.12.29-210810';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/balloon.js', 'js/brain.js', 'js/cast.js', 'js/engine.js', 'js/pictures.js', 'js/safety.js', 'js/share.js', 'js/store.js', 'js/thread.js', 'js/ui.js', 'js/voice.js', 'vendor/obscenity.js',
  'fonts/reggae-one.woff2', 'fonts/zen-maru-500.woff2', 'fonts/zen-maru-700.woff2', 'img/icon-192.png', 'img/icon-512.png', 'img/apple-touch-icon.png', 'manifest.webmanifest', 'NOTICES.txt'];
for (const who of ['mirelle', 'daigo', 'brisa', 'isamu', 'juno', 'corvin', 'ondine', 'umeko', 'vexley', 'wisteria', 'bram', 'maren', 'tovik', 'pim', 'sol', 'ilse']) SHELL.push(`img/${who}.jpg`);
const LIB_CACHE = 'inkpals-lib', LIB = 'vendor/web-llm-0.2.87.js';   // 7 MB, so only saved once someone starts the chat brain
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(VERSION); await c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('inkpals-shell-') && k !== VERSION) await caches.delete(k);
  if (await caches.has(LIB_CACHE)) { const c = await caches.open(LIB_CACHE); for (const r of await c.keys()) if (!r.url.endsWith(LIB)) await c.delete(r); }
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    if (url.pathname.endsWith(LIB)) {
      const c = await caches.open(LIB_CACHE), hit = await c.match(LIB); if (hit) return hit;
      const r = await fetch(req); if (r.ok) await c.put(LIB, r.clone()); return r;
    }
    const c = await caches.open(VERSION), home = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
    const hit = await c.match(home ? 'index.html' : req, { ignoreSearch: true });
    return hit || fetch(req);
  })());
});
