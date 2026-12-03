// Noctis Battlegrounds service worker: stores the game's models, textures, fonts and code on the phone.
// Bump VERSION whenever assets change; phones then download only the new copy once.
const VERSION = 'nbg-v10';
const CORE = [
  'play.html', 'manifest.webmanifest', 'shared/arena.js', 'lib/kit.js', 'lib/arena3d.js',
  'assets/castle/tower_A.glb', 'assets/castle/tower_B.glb', 'assets/castle/castle.glb', 'assets/deco/crate_A_big.glb', 'assets/deco/crate_B_big.glb', 'assets/deco/barrel.glb', 'assets/deco/weaponrack.glb',
  'assets/deco/mountain_A_grass_trees.glb', 'assets/deco/mountain_B_grass_trees.glb', 'assets/deco/mountain_C_grass_trees.glb', 'assets/kn/lantern.glb', 'assets/kn/metal-gate.glb',
  'a_wizard.js', 'a_staffs.js', 'a_ual.js', 'a_chibi.js',
  ...['skin','face','eyes','hair_any','hair_short','hair_messy','mage_body','mage_cloak','mage_hat','mage_staff','monk_body','monk_cloak','monk_hat','monk_boots','monk_staff'].map(n => 'chibi/' + n + '.webp'), 'wiz0.webp', 'wiz1.webp', 'wiz2.webp',
  'vendor/three/three.module.min.js', 'vendor/three/addons/loaders/GLTFLoader.js', 'vendor/three/addons/utils/BufferGeometryUtils.js',
  'vendor/fonts.css', 'vendor/fonts/bebas-neue-latin-400-normal.woff2', 'vendor/fonts/barlow-condensed-latin-600-normal.woff2', 'vendor/fonts/barlow-condensed-latin-700-normal.woff2',
  'icon-192.png', 'icon-512.png',
  'sfx/noctis/double.mp3', 'sfx/noctis/triple.mp3', 'sfx/noctis/ultra.mp3', 'sfx/noctis/rampage.mp3', 'sfx/noctis/spree.mp3', 'sfx/noctis/godlike.mp3', 'sfx/noctis/stolen.mp3', 'sfx/noctis/ours.mp3',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/socket.io/') || url.pathname === '/healthz') return;
  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('.html');
  if (isPage) {
    // pages: network first (fresh code), cached copy if offline / slow network fails
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  // everything else: cache first
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return r;
  })));
});
