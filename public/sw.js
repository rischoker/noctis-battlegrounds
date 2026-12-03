// Noctis Battlegrounds service worker: keeps the game's models, textures, sounds and code on the phone.
// The server fills in BUILD and the manifest (content hash of every file) — nothing to bump by hand.
// Files are cached under their hash: after an update only the changed files are downloaded again.
const BUILD = '__BUILD__';
const M = '__MANIFEST__';
const CACHE = 'nbg-files2';   // renamed once: drops caches an older worker may have filled with stale copies
const keyOf = p => p + '?h=' + M[p];
const norm = p => (p === '/' ? '/index.html' : M[p] ? p : M[p + '.html'] ? p + '.html' : p);
// the game's installer screen (play.html) downloads the files with a progress bar; the worker only takes over
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);   // old versioned caches (nbg-v1…v13)
    const c = await caches.open(CACHE);
    for (const req of await c.keys()) { const u = new URL(req.url); const p = u.pathname; if (u.searchParams.get('h') !== M[p]) await c.delete(req); }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/socket.io/')) return;
  if (url.pathname === '/__swbuild') { e.respondWith(new Response(BUILD, { headers: { 'Cache-Control': 'no-store' } })); return; }
  const p = norm(url.pathname);
  if (e.request.mode === 'navigate' || p.endsWith('.html')) {
    // pages: always from the network (they carry the build number); the cached copy is only for a dropped connection
    e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => { if (r.ok && M[p]) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(keyOf(p), cp)); } return r; })
      .catch(() => caches.open(CACHE).then(c => c.match(keyOf(p)))));
    return;
  }
  if (!M[p]) return;
  // not stored yet: fetch this exact version (its fingerprint URL), never whatever the browser cache still holds
  e.respondWith(caches.open(CACHE).then(c => c.match(keyOf(p)).then(hit => hit || fetch(keyOf(p), { cache: 'no-store' }).then(r => { if (r.ok) c.put(keyOf(p), r.clone()); return r; }))));
});
