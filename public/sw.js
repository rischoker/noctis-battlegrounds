// Noctis Battlegrounds service worker: keeps the game's models, textures, sounds and code on the phone.
// The server fills in BUILD and the manifest (content hash of every file) — nothing to bump by hand.
// Files are cached under their hash: after an update only the changed files are downloaded again.
const BUILD = '__BUILD__';
const M = '__MANIFEST__';
const CACHE = 'nbg-files';
const CORE = [
  'play.html', 'manifest.webmanifest', 'shared/arena.js', 'lib/kit.js', 'lib/arena3d.js',
  'assets/castle/tower_A.glb', 'assets/castle/tower_B.glb', 'assets/castle/castle.glb', 'assets/deco/crate_A_big.glb', 'assets/deco/crate_B_big.glb', 'assets/deco/barrel.glb', 'assets/deco/weaponrack.glb',
  'assets/deco/mountain_A_grass_trees.glb', 'assets/deco/mountain_B_grass_trees.glb', 'assets/deco/mountain_C_grass_trees.glb', 'assets/kn/lantern.glb', 'assets/kn/metal-gate.glb',
  'a_ual.js', 'a_chibi.js',
  ...['skin','face','eyes','hair_short','hair_messy','hair_bob','mage_body','mage_cloak','mage_hat','mage_staff','monk_body','monk_cloak','monk_hat','monk_boots','monk_staff','necro_body','necro_hat','necro_staff'].map(n => 'chibi/' + n + '.webp'),
  'vendor/three/three.module.min.js', 'vendor/three/addons/loaders/GLTFLoader.js', 'vendor/three/addons/utils/BufferGeometryUtils.js',
  'vendor/fonts.css', 'vendor/fonts/bebas-neue-latin-400-normal.woff2', 'vendor/fonts/barlow-condensed-latin-600-normal.woff2', 'vendor/fonts/barlow-condensed-latin-700-normal.woff2',
  'icon-192.png', 'icon-512.png',
  'sfx/noctis/double.mp3', 'sfx/noctis/triple.mp3', 'sfx/noctis/ultra.mp3', 'sfx/noctis/rampage.mp3', 'sfx/noctis/spree.mp3', 'sfx/noctis/godlike.mp3', 'sfx/noctis/stolen.mp3', 'sfx/noctis/ours.mp3',
];
const keyOf = p => p + '?h=' + M[p];
const norm = p => (p === '/' ? '/index.html' : M[p] ? p : M[p + '.html'] ? p + '.html' : p);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(f => '/' + f).filter(p => M[p]).map(p =>
    c.match(keyOf(p)).then(hit => hit || fetch(p, { cache: 'no-store' }).then(r => r.ok && c.put(keyOf(p), r)).catch(() => {}))))).then(() => self.skipWaiting()));
});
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
  e.respondWith(caches.open(CACHE).then(c => c.match(keyOf(p)).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(keyOf(p), r.clone()); return r; }))));
});
