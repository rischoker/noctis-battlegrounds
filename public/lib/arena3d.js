// Builds the 3D arena for the phones from the shared map geometry (shared/arena.js):
// Noctis Castle, Arcane Library, Night Harbor, Fairy Grove, Haunted Hollow, Moss Shrine, Mushroom Hollow and Frostspire.
// What you see is exactly what you collide with and shoot at.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). Props: KayKit by Kay Lousberg (CC0), Kenney (CC0); forest models by José Saavedra.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const TEAMCOL = { A: 0x2ee6d6, B: 0xff4655 };

/* ---------- procedural textures (no downloads) ---------- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function canvasTex(size, draw, w = size) {
  const c = document.createElement('canvas'); c.width = w; c.height = size; const g = c.getContext('2d'); draw(g, size, w);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
function bricks(base, mortar, rows = 8, cols = 4) {
  return canvasTex(256, (g, S) => {
    g.fillStyle = mortar; g.fillRect(0, 0, S, S);
    const h = S / rows, w = S / cols;
    for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
      const x = c * w + (r % 2 ? w / 2 : 0) + 2, y = r * h + 2;
      g.fillStyle = shade(base, 0.86 + rnd() * 0.22); g.fillRect(x, y, w - 4, h - 4);
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x, y, w - 4, 3);
      g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, y + h - 7, w - 4, 3);
    }
  });
}
function flagstones(base, gap) {
  return canvasTex(512, (g, S) => {
    g.fillStyle = gap; g.fillRect(0, 0, S, S);
    const cell = S / 4;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const sub = rnd() < 0.35; const parts = sub ? [[0, 0, .5, 1], [.5, 0, .5, 1]] : [[0, 0, 1, 1]];
      for (const [px, py, pw, ph] of parts) {
        const x = c * cell + px * cell + 3, y = r * cell + py * cell + 3, w = pw * cell - 6, h = ph * cell - 6;
        g.fillStyle = shade(base, 0.88 + rnd() * 0.18); g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill();
        g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h / 3, 8); g.fill();
      }
    }
  });
}
function planks(base, n = 6) {
  return canvasTex(256, (g, S) => {
    const h = S / n;
    for (let i = 0; i < n; i++) { g.fillStyle = shade(base, 0.85 + rnd() * 0.25); g.fillRect(0, i * h, S, h - 3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * h + h - 3, S, 3);
      g.fillStyle = 'rgba(0,0,0,.25)'; const cut = rnd() * S; g.fillRect(cut, i * h, 3, h - 3);
      for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, i * h + 4 + rnd() * (h - 10), S, 1); } }
  });
}
// checkered marble with soft veins
function marble(a, b) {
  return canvasTex(512, (g, S) => {
    const c = S / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? b : a; g.fillRect(i * c, j * c, c, c); }
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2;
    for (let k = 0; k < 14; k++) { g.beginPath(); let x = rnd() * S, y = rnd() * S; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (rnd() - .5) * 120; y += (rnd() - .3) * 90; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i <= 2; i++) { g.fillRect(i * c - 2, 0, 4, S); g.fillRect(0, i * c - 2, S, 4); }
  });
}
// shelves full of book spines (rows of 0.75 m)
function books() {
  const pal = ['#7a1f2b', '#1f3f7a', '#2f6b3a', '#6b4a1f', '#4a2a6b', '#8a6a2a', '#2a5a6b', '#5a1f4a', '#a0522d', '#33334d'];
  return canvasTex(256, (g, S) => {
    g.fillStyle = '#2a1a10'; g.fillRect(0, 0, S, S);
    const rows = 4, h = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = 4; const y0 = r * h;
      g.fillStyle = '#4a2e1a'; g.fillRect(0, y0 + h - 10, S, 10); // the shelf board
      while (x < S - 6) {
        const w = 7 + rnd() * 12, bh = h * (0.55 + rnd() * 0.32);
        if (rnd() < 0.08) { x += w; continue; }
        const col = pal[Math.floor(rnd() * pal.length)];
        g.fillStyle = shade(col, 0.8 + rnd() * 0.4); g.fillRect(x, y0 + h - 10 - bh, w - 1, bh);
        g.fillStyle = 'rgba(255,215,120,.55)'; g.fillRect(x + 1, y0 + h - 10 - bh * 0.8, w - 3, 2); g.fillRect(x + 1, y0 + h - 10 - bh * 0.25, w - 3, 2);
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + w - 2, y0 + h - 10 - bh, 1, bh);
        x += w;
      }
    }
  });
}
function water() {
  return canvasTex(256, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#0b2a4a'); gr.addColorStop(1, '#0a2240'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 140; i++) { const x = rnd() * S, y = rnd() * S, w = 8 + rnd() * 30; g.fillStyle = `rgba(${120 + rnd() * 80},${170 + rnd() * 60},255,${0.06 + rnd() * 0.16})`; g.fillRect(x, y, w, 1.5); g.fillRect(x - S, y, w, 1.5); }
  });
}

/* ---------- boxes with world-scaled UVs, merged per material ---------- */
function boxGeo(b, tile, aoTop = 2.6) {
  const w = b.w, h = b.y1 - b.y0, d = b.d;
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4); const u = uv.getX(i), v = uv.getY(i);
    let su, sv, ou, ov;
    if (face < 2) { su = d; sv = h; ou = b.z; ov = b.y0; }          // ±x
    else if (face < 4) { su = w; sv = d; ou = b.x; ov = b.z; }      // ±y
    else { su = w; sv = h; ou = b.x; ov = b.y0; }                   // ±z
    uv.setXY(i, (u * su + ou) / tile, (v * sv + ov) / tile);
    // cheap ambient occlusion: darker near the floor
    const y = pos.getY(i) + h / 2 + b.y0; const k = face === 2 ? 1 : 0.68 + 0.32 * Math.min(1, Math.max(0, y) / aoTop);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (b.a) g.rotateY(b.a);
  g.translate(b.x, b.y0 + h / 2, b.z);
  return g;
}
function skyTex(stops) {
  const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([k, col]) => gr.addColorStop(k, col)); g.fillStyle = gr; g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let glowTex = null;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c); return glowTex;
}
const glowSprite = (col, s, op = 1) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); return sp; };

/* ---------- props (GLB), cached across maps ---------- */
const PROPS = {}; let loader = null;
async function loadProps(files, onProgress) {
  loader = loader || new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // the artifact build ships the models as one script of base64 strings (hosts that can't serve .glb)
  if (window.NBG_PROPS_JS && !window.NXP) await new Promise(r => { const sc = document.createElement('script'); sc.src = 'assets/props.js'; sc.onload = sc.onerror = r; document.head.appendChild(sc); });
  const b64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const load = f => window.NXP && window.NXP[f] ? loader.parseAsync(b64(window.NXP[f]), '') : loader.loadAsync('assets/' + f + '.glb');
  let done = 0; const need = files.filter(f => !(f in PROPS));
  await Promise.all(need.map(f => load(f).then(g => { PROPS[f] = f.startsWith('jose/') ? lambertize(g.scene) : g.scene; }).catch(() => { PROPS[f] = null; }).finally(() => onProgress && onProgress(++done / need.length))));
}
function putter(root) {
  const put = (f, x, y, z, s, ry = 0, tint) => {
    const src = PROPS[f]; if (!src) return null; const o = src.clone(true); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry;
    if (tint) o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color = new THREE.Color(tint); } });
    o.traverse(m => { m.userData.prop = 1; if (m.isMesh) m.matrixAutoUpdate = false; }); o.updateMatrixWorld(true); root.add(o); return o;
  };
  // scale a model so it fills a collision block exactly
  const fit = (f, b, ry = 0) => {
    const src = PROPS[f]; if (!src) return null;
    if (!src.userData.size) { const bb = new THREE.Box3().setFromObject(src); src.userData.size = bb.getSize(new THREE.Vector3()); src.userData.minY = bb.min.y; }
    const sz = src.userData.size; const o = put(f, b.x, b.y0, b.z, 1, ry); if (!o) return null;
    const swap = Math.abs(Math.sin(ry)) > 0.5; o.scale.set((swap ? b.d : b.w) / sz.x, (b.y1 - b.y0) / sz.y, (swap ? b.w : b.d) / sz.z);
    o.position.y = b.y0 - src.userData.minY * o.scale.y; o.updateMatrixWorld(true); return o;
  };
  return { put, fit };
}
function mergeBlocks(root, M, mats, keyOf, tileOf) {
  const groups = {};
  for (const b of M.BLOCKS) { const k = keyOf(b); if (!k) continue; (groups[k] = groups[k] || []).push(boxGeo(b, tileOf(k))); }
  for (const [k, list] of Object.entries(groups)) { const m = new THREE.Mesh(mergeGeometries(list), mats[k] || mats.wall); m.matrixAutoUpdate = false; root.add(m); }
}
const spawnWallX = M => Math.max(...M.BLOCKS.filter(b => b.k === 'wall' && b.w <= 1.6 && b.d > 2).map(b => Math.abs(b.x)));
function teamTrims(root, M, y) {
  const sx = spawnWallX(M);
  for (const b of M.BLOCKS) if (b.k === 'wall' && Math.abs(Math.abs(b.x) - sx) < 0.01) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.06, 0.22, b.d + 0.06), new THREE.MeshBasicMaterial({ color: b.x < 0 ? TEAMCOL.A : TEAMCOL.B }));
    m.position.set(b.x, (y ?? b.y1 - 0.4), b.z); root.add(m);
  }
  return sx;
}
function banners(root, x0, zs, top, len = 4.6) {
  for (const s of [-1, 1]) for (const z of zs) {
    const ban = new THREE.Group(); const col = s < 0 ? TEAMCOL.A : TEAMCOL.B;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, len), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); cloth.position.y = top - 0.35 - len / 2; ban.add(cloth);
    const hem = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.35), new THREE.MeshLambertMaterial({ color: 0xffe9b0, side: THREE.DoubleSide })); hem.position.set(0, top - 0.35 - len + 0.17, 0.01); ban.add(hem);
    // the order's sigil: a sun (Illumination) or an eclipsed moon (Eclipse)
    const sig = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.42, 20), new THREE.MeshBasicMaterial({ color: 0xffe9b0, side: THREE.DoubleSide })); sig.position.set(0, top - 0.35 - len * 0.38, 0.02); ban.add(sig);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 6), new THREE.MeshLambertMaterial({ color: 0x5a3a22 })); rod.rotation.z = Math.PI / 2; rod.position.y = top; ban.add(rod);
    ban.position.set(s * (x0 - 0.75), 0, z); ban.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2; root.add(ban);
  }
}
const lamb = (map, color = 0xffffff, extra = {}) => new THREE.MeshLambertMaterial(Object.assign({ map, color, vertexColors: true }, extra));

/* =================== THEMES =================== */
async function castleTheme(root, scene, M, P) {
  scene.background = skyTex([[0, '#3b2a5e'], [.45, '#c4607a'], [.62, '#ffb36b'], [1, '#ffe2b0']]);
  scene.fog = new THREE.Fog(0xe7a983, 60, 170);
  root.add(new THREE.HemisphereLight(0xfff1dc, 0x5a4a6a, 1.6));
  const sun = new THREE.DirectionalLight(0xffe0b8, 1.6); sun.position.set(-30, 40, 20); root.add(sun);
  seed = 7;
  const T = { wall: bricks('#d9cbb4', '#9e8f7c'), outer: bricks('#b9a68c', '#7d6e5c', 6, 3), keep: bricks('#c9bfe0', '#8a7fa8'), floor: flagstones('#cbbfa9', '#a3967f'), wood: planks('#8a5a36'), low: bricks('#a7b0b8', '#7b848c', 4, 3) };
  const mats = { outer: lamb(T.outer), wall: lamb(T.wall), keep: lamb(T.keep), low: lamb(T.low), pillar: lamb(T.wall, 0xeae2d4), parapet: lamb(T.wall, 0xf1ebe0), tower: lamb(T.outer, 0xe6dccb), stair: lamb(T.floor, 0xe8dcc7), plat: lamb(T.wood), roof: lamb(T.floor, 0xd8cdf0) };
  const inKeep = b => Math.abs(b.x) <= 6.2 && Math.abs(b.z) <= 6.2;
  mergeBlocks(root, M, mats, b => b.k === 'crate' ? null : (b.k === 'wall' || b.k === 'parapet') && inKeep(b) ? 'keep' : b.k, k => k === 'outer' || k === 'tower' ? 3 : k === 'stair' || k === 'roof' ? 2 : 2.2);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W, 2 * M.D), new THREE.MeshLambertMaterial({ map: T.floor }));
  fl.geometry.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 2 * M.D : 2 * M.W) / 4; }); fl.rotation.x = -Math.PI / 2; root.add(fl);
  const grass = new THREE.Mesh(new THREE.CircleGeometry(160, 48), new THREE.MeshLambertMaterial({ color: 0x6f8f4e })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.03; root.add(grass);
  const sx = teamTrims(root, M);
  { const merlon = new THREE.BoxGeometry(1, 0.9, 1); const pts = [];
    for (let x = -M.W - 1; x <= M.W + 1; x += 2) { pts.push([x, -M.D - 0.75]); pts.push([x, M.D + 0.75]); }
    for (let z = -M.D + 1; z <= M.D - 1; z += 2) { pts.push([-M.W - 0.75, z]); pts.push([M.W + 0.75, z]); }
    const inst = new THREE.InstancedMesh(merlon, new THREE.MeshLambertMaterial({ map: T.outer }), pts.length); const m4 = new THREE.Matrix4();
    const OH = Math.max(...M.BLOCKS.filter(b => b.k === 'outer').map(b => b.y1));
    pts.forEach(([x, z], i) => { m4.makeTranslation(x, OH + 0.45, z); inst.setMatrixAt(i, m4); }); root.add(inst); }
  for (const b of M.BLOCKS) if (b.k === 'tower') {
    const c = new THREE.Mesh(new THREE.ConeGeometry(b.w * 0.85, 3.4, 8), new THREE.MeshLambertMaterial({ color: 0x5b4a8c, flatShading: true })); c.position.set(b.x, b.y1 + 1.7, b.z); root.add(c);
    const r = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.4, b.d + 0.3), new THREE.MeshLambertMaterial({ color: 0xcfc4b0 })); r.position.set(b.x, b.y1, b.z); root.add(r);
  }
  await loadProps(['castle/tower_A', 'castle/tower_B', 'castle/castle', 'deco/crate_A_big', 'deco/crate_B_big', 'deco/barrel', 'deco/weaponrack', 'deco/mountain_A_grass_trees', 'deco/mountain_B_grass_trees', 'deco/mountain_C_grass_trees', 'kn/lantern', 'kn/metal-gate'], P.onProgress);
  const { put, fit } = putter(root);
  for (const [x, z] of [[-M.W - 2, -M.D - 2], [M.W + 2, -M.D - 2], [-M.W - 2, M.D + 2], [M.W + 2, M.D + 2]]) put('castle/tower_B', x, 0, z, 9);
  for (const [x, z] of [[-14, -M.D - 3], [14, -M.D - 3], [-14, M.D + 3], [14, M.D + 3], [-M.W - 3, -12], [-M.W - 3, 12], [M.W + 3, -12], [M.W + 3, 12]]) put('castle/tower_A', x, 0, z, 7.5);
  put('castle/castle', 0, 0, -M.D - 30, 13);
  put('kn/metal-gate', -M.W + 0.05, 0, 0, 8, 0); put('kn/metal-gate', M.W - 0.05, 0, 0, 8, Math.PI);
  const mts = ['deco/mountain_A_grass_trees', 'deco/mountain_B_grass_trees', 'deco/mountain_C_grass_trees'];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + 0.2, r = 78 + (i % 3) * 10; put(mts[i % 3], Math.cos(a) * r, -0.5, Math.sin(a) * r, 13 + (i % 4) * 3, a * 2); }
  let ci = 0; for (const b of M.BLOCKS) if (b.k === 'crate') fit(ci++ % 2 ? 'deco/crate_B_big' : 'deco/crate_A_big', b, (ci % 4) * Math.PI / 2);
  banners(root, sx, [-12.6, -4.4, 4.4, 12.6], 7.65);
  for (const s of [-1, 1]) {
    for (const z of [-20.6, -13.4, -3.6, 3.6, 13.4, 20.6]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.15);
    put('deco/barrel', s * 34.6, 0, -12, 5); put('deco/barrel', s * 34.4, 0, -11, 5); put('deco/weaponrack', s * 35.2, 0, 10, 5.5, s < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (const [x, z] of [[-6.9, -1.9], [6.9, 1.9], [-1.9, 6.9], [1.9, -6.9]]) put('kn/lantern', x, 0, z, 1.1);
  return { centre: new THREE.Vector3(0, 8, 0), crystal: 0xb79cff };
}

async function libraryTheme(root, scene, M, P) {
  scene.background = skyTex([[0, '#0b0816'], [.5, '#1c1433'], [1, '#2b1d3f']]);
  scene.fog = new THREE.Fog(0x1c1530, 34, 95);
  root.add(new THREE.HemisphereLight(0xd9c8ff, 0x3a2a24, 1.35));
  const key = new THREE.DirectionalLight(0xffcf8a, 1.25); key.position.set(18, 30, 12); root.add(key);
  const moon = new THREE.DirectionalLight(0x8fa8ff, 0.6); moon.position.set(-20, 25, -30); root.add(moon);
  seed = 11;
  const T = { floor: marble('#d8cfbf', '#3e5160'), books: books(), wood: planks('#5a3420'), dark: planks('#3a2216', 5), plaster: bricks('#6a5a86', '#4a3e60', 6, 3), stone: bricks('#bdb3a6', '#8b8174', 5, 3), col: marble('#e9e2d6', '#cfc6b6') };
  const mats = { outer: lamb(T.books, 0xe8ddd0), wall: lamb(T.plaster), shelf: lamb(T.books), plat: lamb(T.wood), stair: lamb(T.wood, 0xd8c0a8), parapet: lamb(T.dark, 0xd0b090), pillar: lamb(T.dark), column: lamb(T.col), pedestal: lamb(T.stone, 0x8c84a8), table: lamb(T.wood, 0xb08660) };
  mergeBlocks(root, M, mats, b => b.k === 'crate' ? null : b.k, k => k === 'outer' || k === 'shelf' ? 3 : k === 'column' ? 4 : 2.2);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W, 2 * M.D), new THREE.MeshLambertMaterial({ map: T.floor }));
  fl.geometry.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 2 * M.D : 2 * M.W) / 4; }); fl.rotation.x = -Math.PI / 2; root.add(fl);
  // wooden caps on the shelves and tables
  for (const b of M.BLOCKS) if (b.k === 'shelf' || b.k === 'table') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.12, 0.1, b.d + 0.12), new THREE.MeshLambertMaterial({ color: b.k === 'shelf' ? 0x3a2216 : 0x6a4128 })); cap.position.set(b.x, b.y1 + 0.05, b.z); root.add(cap);
  }
  const sx = teamTrims(root, M);
  // vaulted ceiling with beams (out of reach: purely visual)
  const OH = Math.max(...M.BLOCKS.filter(b => b.k === 'outer').map(b => b.y1));
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W + 4, 2 * M.D + 4), new THREE.MeshLambertMaterial({ color: 0x2a1c18 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = OH + 0.6; root.add(ceil);
  for (let x = -M.W; x <= M.W; x += 4) { const bm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 2 * M.D + 4), new THREE.MeshLambertMaterial({ color: 0x4a2e1c })); bm.position.set(x, OH + 0.3, 0); root.add(bm); }
  // tall moonlit windows above the bookcases
  const winMat = new THREE.MeshBasicMaterial({ color: 0x6f8cff, transparent: true, opacity: 0.75 });
  for (const s of [-1, 1]) for (let x = -M.W + 6; x <= M.W - 6; x += 8) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.2), winMat); w.position.set(x, OH - 3.4, s * (M.D - 0.02)); w.rotation.y = s < 0 ? 0 : Math.PI; root.add(w);
    const arch = new THREE.Mesh(new THREE.CircleGeometry(1.2, 16, 0, Math.PI), winMat); arch.position.set(x, OH - 1.3, s * (M.D - 0.02)); arch.rotation.y = w.rotation.y; root.add(arch);
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5.2), new THREE.MeshBasicMaterial({ color: 0x1a1020 })); fr.position.set(x, OH - 2.9, s * (M.D - 0.04)); fr.rotation.y = w.rotation.y; root.add(fr);
  }
  // floating candles (Hogwarts style) — instanced wax + flame glows
  const cand = []; const candGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6); const n = 46;
  const wax = new THREE.InstancedMesh(candGeo, new THREE.MeshLambertMaterial({ color: 0xf3ead2, emissive: 0x332a18 }), n); const m4 = new THREE.Matrix4();
  const flames = new THREE.Group(); root.add(flames);
  for (let i = 0; i < n; i++) {
    const x = (rnd() * 2 - 1) * (M.W - 3), z = (rnd() * 2 - 1) * (M.D - 3), y = 6.2 + rnd() * 3.2;
    m4.makeTranslation(x, y, z); wax.setMatrixAt(i, m4); const f = glowSprite(0xffb44a, 0.7, 0.95); f.position.set(x, y + 0.34, z); flames.add(f); cand.push({ f, wax: i, x, y, z, ph: rnd() * 6 });
  }
  root.add(wax);
  // candles on the reading tables
  for (const b of M.BLOCKS) if (b.k === 'table') { const c = new THREE.Mesh(candGeo, new THREE.MeshLambertMaterial({ color: 0xf3ead2 })); c.scale.y = 0.6; c.position.set(b.x, b.y1 + 0.25, b.z); root.add(c); const f = glowSprite(0xffb44a, 0.8); f.position.set(b.x, b.y1 + 0.5, b.z); root.add(f); }
  // the great orb over the pedestal, with rune rings
  const ped = M.BLOCKS.find(b => b.k === 'pedestal');
  const rings = new THREE.Group(); if (ped) rings.position.set(ped.x, ped.y1 + 2.2, ped.z); root.add(rings);
  for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.3 + i * 0.35, 0.03, 6, 48), new THREE.MeshBasicMaterial({ color: 0xc8a8ff, transparent: true, opacity: 0.7 })); r.rotation.set(Math.random() * 3, Math.random() * 3, 0); rings.add(r); }
  await loadProps(['deco/crate_A_big', 'deco/crate_B_big', 'kn/lantern'], P.onProgress);
  const { put, fit } = putter(root);
  let ci = 0; for (const b of M.BLOCKS) if (b.k === 'crate') fit(ci++ % 2 ? 'deco/crate_B_big' : 'deco/crate_A_big', b);
  banners(root, sx, [-12.6, -4.4, 4.4, 12.6], 7.2, 4.2);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.1);
  return { centre: ped ? new THREE.Vector3(ped.x, ped.y1 + 2.2, ped.z) : new THREE.Vector3(0, 5, 0), crystal: 0xc8a8ff,
    update(dt, t) { rings.children.forEach((r, i) => { r.rotation.x += dt * (0.3 + i * 0.2); r.rotation.y += dt * (0.2 + i * 0.15); });
      for (const c of cand) { const y = c.y + Math.sin(t * 0.9 + c.ph) * 0.12; c.f.position.y = y + 0.34; c.f.material.opacity = 0.8 + Math.sin(t * 13 + c.ph) * 0.15; m4.makeTranslation(c.x, y, c.z); wax.setMatrixAt(c.wax, m4); }
      wax.instanceMatrix.needsUpdate = true; } };
}

async function harborTheme(root, scene, M, P) {
  scene.background = skyTex([[0, '#050816'], [.55, '#121a3c'], [.75, '#2a2650'], [1, '#3b2f55']]);
  scene.fog = new THREE.Fog(0x141a36, 40, 150);
  root.add(new THREE.HemisphereLight(0x8fa6ff, 0x1a1428, 1.25));
  const moonL = new THREE.DirectionalLight(0xc8d6ff, 1.35); moonL.position.set(30, 45, -40); root.add(moonL);
  const warm = new THREE.DirectionalLight(0xffa860, 0.35); warm.position.set(-20, 10, 30); root.add(warm);
  seed = 23;
  const T = { dock: planks('#7a5638', 5), wood: planks('#5a3a26'), hull: planks('#3e2a1e', 4), shed: planks('#7a3a2a', 8), quay: bricks('#5f6a7d', '#3c4454', 5, 3), stone: bricks('#8b8f98', '#5d616a', 6, 3), water: water() };
  const mats = { outer: lamb(T.quay), wall: lamb(T.stone), dock: lamb(T.dock), stair: lamb(T.dock, 0xd8c0a8), hull: lamb(T.hull), rail: lamb(T.wood, 0xc09070), cabin: lamb(T.wood, 0xd8b088), mast: lamb(T.wood), shed: lamb(T.shed), plat: lamb(T.dock), pillar: lamb(T.wood), parapet: lamb(T.wood, 0xc09070) };
  mergeBlocks(root, M, mats, b => b.k === 'crate' || b.k === 'barrel' ? null : b.k, k => k === 'outer' ? 3 : k === 'shed' ? 3 : 2.2);
  // the sea: canal water inside, open sea around (scrolling ripples)
  const wy = M.BASE + 0.35;
  const wmat = new THREE.MeshLambertMaterial({ map: T.water, color: 0x8fb4ff, emissive: 0x08162c, transparent: true, opacity: 0.92 });
  T.water.repeat.set(40, 40);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), wmat); sea.rotation.x = -Math.PI / 2; sea.position.y = wy; root.add(sea);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W, 2 * M.D), new THREE.MeshLambertMaterial({ color: 0x0a1a24 })); bed.rotation.x = -Math.PI / 2; bed.position.y = M.BASE - 0.01; root.add(bed);
  // stars and moon
  { const g = new THREE.BufferGeometry(); const p = [];
    for (let i = 0; i < 700; i++) { const a = rnd() * Math.PI * 2, e = 0.08 + rnd() * 1.3, r = 260; p.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); root.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.1, sizeAttenuation: false, fog: false }))); }
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: 0xf4f1ff, fog: false })); moon.position.set(60, 75, -150); moon.lookAt(0, 0, 0); root.add(moon);
  const mh = glowSprite(0xaebcff, 60, 0.5); mh.material.fog = false; mh.position.copy(moon.position); root.add(mh);
  // moonlight path on the sea
  const path = new THREE.Mesh(new THREE.PlaneGeometry(10, 160), new THREE.MeshBasicMaterial({ color: 0xb8c8ff, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending })); path.rotation.x = -Math.PI / 2; path.position.set(30, wy + 0.02, -110); path.rotation.z = 0.35; root.add(path);
  const sx = teamTrims(root, M);
  // pilings under the docks
  { const g = new THREE.CylinderGeometry(0.16, 0.18, 1.4, 6); const pts = [];
    for (const s of [-1, 1]) for (let z = -M.D + 1; z <= M.D - 1; z += 3) pts.push([s * 6.05, z]);
    const inst = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0x3a2a1e }), pts.length); const m4 = new THREE.Matrix4();
    pts.forEach(([x, z], i) => { m4.makeTranslation(x, M.BASE + 0.6, z); inst.setMatrixAt(i, m4); }); root.add(inst); }
  // sail on the mast
  const mast = M.BLOCKS.find(b => b.k === 'mast');
  let sail = null, beacon = null;
  if (mast) {
    const geo = new THREE.PlaneGeometry(6, 5.5, 8, 6); sail = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide })); sail.position.set(mast.x, mast.y1 - 4.2, mast.z + 0.3); root.add(sail);
    sail.userData.base = geo.attributes.position.array.slice();
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6.6, 6), new THREE.MeshLambertMaterial({ color: 0x4a3020 })); yard.rotation.z = Math.PI / 2; yard.position.set(mast.x, mast.y1 - 1.4, mast.z + 0.25); root.add(yard);
  }
  // distant lighthouse
  { const lh = new THREE.Group(); const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 26, 10), new THREE.MeshLambertMaterial({ color: 0xd8d0c8 })); tw.position.y = 13; lh.add(tw);
    for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(2.25 + i * .25, 2.35 + i * .25, 2, 10), new THREE.MeshLambertMaterial({ color: 0xa83a3a })); st.position.y = 5 + i * 8; lh.add(st); }
    beacon = glowSprite(0xfff0b0, 16, 0.9); beacon.position.y = 27; lh.add(beacon); lh.position.set(-70, M.BASE, -95); root.add(lh); }
  await loadProps(['deco/crate_A_big', 'deco/crate_B_big', 'deco/barrel', 'kn/lantern'], P.onProgress);
  const { put, fit } = putter(root);
  let ci = 0; for (const b of M.BLOCKS) { if (b.k === 'crate') fit(ci++ % 2 ? 'deco/crate_B_big' : 'deco/crate_A_big', b, (ci % 4) * Math.PI / 2); if (b.k === 'barrel') fit('deco/barrel', b); }
  banners(root, sx, [-12.6, -4.4, 4.4, 12.6], 6.6, 3.8);
  // lanterns along the quays, each with a warm halo
  const halos = [];
  for (const s of [-1, 1]) for (const z of [-21, -10.5, 10.5, 21]) { put('kn/lantern', s * 6.4, 0, z, 1.1); const h = glowSprite(0xffa040, 2.6, 0.6); h.position.set(s * 6.4, 1.9, z); root.add(h); halos.push(h); }
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.1);
  if (mast) { const l = glowSprite(0xffc070, 3, 0.7); l.position.set(0, 3.2, -5.8); root.add(l); halos.push(l); }
  return { centre: mast ? new THREE.Vector3(mast.x, mast.y1 + 0.9, mast.z) : new THREE.Vector3(0, 8, 0), crystal: 0x7fdcff, small: true,
    update(dt, t) {
      T.water.offset.x = t * 0.012; T.water.offset.y = Math.sin(t * 0.3) * 0.02; sea.position.y = wy + Math.sin(t * 0.8) * 0.03;
      if (beacon) beacon.material.opacity = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.4));
      for (const [i, h] of halos.entries()) h.material.opacity = 0.5 + Math.sin(t * 9 + i * 1.7) * 0.08;
      if (sail) { const p = sail.geometry.attributes.position, b = sail.userData.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1]; p.setZ(i, Math.sin(t * 1.4 + x * 0.6 + y * 0.3) * 0.18 + (1 - Math.abs(x) / 3) * 0.55); } p.needsUpdate = true; }
    } };
}


/* =================== shared pieces for the forest / nature maps =================== */
// noisy ground textures (grass, soil, snow, moss) drawn once on a canvas
function groundTex(base, blot, strokes, n = 900) {
  return canvasTex(512, (g, S) => {
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 60; i++) { const x = rnd() * S, y = rnd() * S, r = 20 + rnd() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, blot); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < n; i++) { const x = rnd() * S, y = rnd() * S; g.strokeStyle = strokes[Math.floor(rnd() * strokes.length)]; g.lineWidth = 1 + rnd() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 6, y - 4 - rnd() * 8); g.stroke(); }
  });
}
function barkTex(base) {
  return canvasTex(256, (g, S) => {
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) { const x = rnd() * S; g.strokeStyle = `rgba(0,0,0,${0.12 + rnd() * 0.2})`; g.lineWidth = 2 + rnd() * 4; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= S; y += 32) g.lineTo(x + Math.sin(y * 0.05 + i) * 5, y); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.04 + rnd() * 0.06})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3, 10 + rnd() * 30); }
  });
}
function leafTex(base, light) {
  return canvasTex(256, (g, S) => {
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { const x = rnd() * S, y = rnd() * S, r = 5 + rnd() * 10; g.fillStyle = rnd() < .5 ? light : shade(base, 0.7 + rnd() * 0.3); g.beginPath(); g.ellipse(x, y, r, r * 0.6, rnd() * 3, 0, 7); g.fill(); }
  });
}
const lam0 = (o) => new THREE.MeshLambertMaterial(o);
// a mesh dropped into the arena, frozen in place
function addM(root, geo, mat, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(sx, sy, sz); m.updateMatrix(); m.matrixAutoUpdate = false; root.add(m); return m; }
// models from José Saavedra: cheaper Lambert materials (they are lit by our sun/moon lights)
function lambertize(o) { o.traverse(m => { if (m.isMesh) { const s = m.material; m.material = new THREE.MeshLambertMaterial({ map: s.map || null, color: s.color, transparent: s.transparent, alphaTest: s.alphaTest || (s.transparent ? 0.5 : 0), side: THREE.DoubleSide }); } }); return o; }
function groundPlane(root, M, tex, tile = 4, outerCol, outerR = 170) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W, 2 * M.D), new THREE.MeshLambertMaterial({ map: tex }));
  fl.geometry.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 2 * M.D : 2 * M.W) / tile; }); fl.rotation.x = -Math.PI / 2; fl.position.y = M.BASE; fl.userData.noCast = true; root.add(fl);
  if (outerCol != null) { const o = new THREE.Mesh(new THREE.CircleGeometry(outerR, 48), new THREE.MeshLambertMaterial({ color: outerCol })); o.rotation.x = -Math.PI / 2; o.position.y = M.BASE - 0.03; o.userData.noCast = true; root.add(o); }
  return fl;
}
// a ring of instanced trees (or rocks, pines…) around the arena for depth
function treeRing(root, geo, mat, n, r0, r1, s0, s1, y = 0) {
  const inst = new THREE.InstancedMesh(geo, mat, n); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, r = r0 + rnd() * (r1 - r0), s = s0 + rnd() * (s1 - s0); e.set(0, rnd() * 6.28, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.8), q, new THREE.Vector3(s, s, s)); inst.setMatrixAt(i, m4); }
  root.add(inst); return inst;
}
function roundTreeGeo(trunkCol, leafCol) {   // a stylised round tree as one geometry with vertex colours
  const parts = []; const t = new THREE.CylinderGeometry(0.25, 0.4, 3, 7); t.translate(0, 1.5, 0); parts.push([t, trunkCol]);
  for (const [x, y, z, r] of [[0, 4, 0, 1.9], [0.9, 3.4, 0.4, 1.3], [-0.8, 3.6, -0.5, 1.4], [0.2, 5.1, 0.1, 1.3]]) { const s = new THREE.IcosahedronGeometry(r, 1); s.translate(x, y, z); parts.push([s, leafCol]); }
  return mergeGeometries(parts.map(([g, c]) => { g = g.toNonIndexed(); const col = new THREE.Color(c); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { const k = 0.85 + Math.random() * 0.3; a[i] = col.r * k; a[i + 1] = col.g * k; a[i + 2] = col.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }));
}
function pineGeo(trunkCol, leafCol, snow) {
  const parts = []; const t = new THREE.CylinderGeometry(0.2, 0.3, 2, 6); t.translate(0, 1, 0); parts.push([t, trunkCol]);
  for (let i = 0; i < 4; i++) { const c = new THREE.ConeGeometry(2.2 - i * 0.45, 2.4, 8); c.translate(0, 2.2 + i * 1.5, 0); parts.push([c, i % 2 && snow ? snow : leafCol]); }
  return mergeGeometries(parts.map(([g, c]) => { g = g.toNonIndexed(); const col = new THREE.Color(c); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { const y = g.attributes.position.getY(i / 3); const k = (snow && c === leafCol && y > 0 ? 1 : 1) * (0.85 + Math.random() * 0.25); a[i] = col.r * k; a[i + 1] = col.g * k; a[i + 2] = col.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }));
}
function deadTreeGeo(col) {
  const parts = []; const t = new THREE.CylinderGeometry(0.22, 0.45, 6, 6); t.translate(0, 3, 0); parts.push(t);
  for (const [y, a, l] of [[3.5, 0.9, 2.2], [4.6, -1.1, 1.8], [5.4, 2.4, 1.6], [2.6, -2.6, 1.4]]) { const b = new THREE.CylinderGeometry(0.06, 0.16, l, 5); b.translate(0, l / 2, 0); b.rotateZ(0.9); b.rotateY(a); b.translate(0, y, 0); parts.push(b); }
  const g = mergeGeometries(parts.map(p => p.toNonIndexed())); g.deleteAttribute('uv'); const c = new THREE.Color(col); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const vcol = (o = {}) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));
// motes: floating glowing dots (fireflies, pollen, spirit lights, snow)
function motes(root, n, col, box, size, opacity = 0.9, additive = true) {
  const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3), ph = [];
  for (let i = 0; i < n; i++) { p[i * 3] = (rnd() * 2 - 1) * box[0]; p[i * 3 + 1] = box[1] + rnd() * box[2]; p[i * 3 + 2] = (rnd() * 2 - 1) * box[3]; ph.push(rnd() * 6.28); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size, map: glow(), transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true }));
  root.add(pts); const base = p.slice();
  return { pts, update(t, fall) { const a = g.attributes.position.array; for (let i = 0; i < n; i++) { if (fall) { let y = a[i * 3 + 1] - fall; if (y < box[1]) y = box[1] + box[2]; a[i * 3 + 1] = y; a[i * 3] = base[i * 3] + Math.sin(t * 0.6 + ph[i]) * 0.6; } else { a[i * 3] = base[i * 3] + Math.sin(t * 0.5 + ph[i]) * 0.8; a[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.8 + ph[i] * 2) * 0.5; a[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.4 + ph[i]) * 0.8; } } g.attributes.position.needsUpdate = true; } };
}
const cylIn = (b, seg = 12, k = 1, top = 1) => { const r = Math.min(b.w, b.d) / 2 * k, h = b.y1 - b.y0; const g = new THREE.CylinderGeometry(r * top, r, h, seg); g.translate(0, h / 2, 0); return g; };

/* =================== MAP · FAIRY GROVE =================== */
async function groveTheme(root, scene, M, P) {
  scene.background = skyTex([[0, '#5fa8e8'], [.55, '#a8d8f0'], [.8, '#f6e7b4'], [1, '#ffd99a']]);
  scene.fog = new THREE.Fog(0xbfe0c8, 55, 160);
  root.add(new THREE.HemisphereLight(0xfff6dc, 0x4a6a3a, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0c8, 1.5); sun.position.set(25, 40, 18); root.add(sun);
  seed = 41;
  const T = { grass: groundTex('#5f9a3e', 'rgba(140,190,80,.35)', ['#4e8a32', '#79b24a', '#3f7a2a']), hedge: leafTex('#3f7a32', '#6aa84a'), bark: barkTex('#6b4a2e'), wood: planks('#9a6a3e'), deck: planks('#b07a46', 5), rock: groundTex('#7c8a78', 'rgba(90,140,70,.4)', ['#6a786a'], 200), leaf: leafTex('#4f8f3a', '#8cc84e') };
  const mats = { outer: lamb(T.hedge, 0xcfe8c0), wall: lamb(T.hedge), stair: lamb(T.wood), plat: lamb(T.deck), hut: lamb(T.wood, 0xe8c89a) };
  mergeBlocks(root, M, mats, b => ['outer', 'wall', 'stair', 'plat', 'hut'].includes(b.k) ? b.k : null, k => k === 'outer' ? 4 : 2);
  groundPlane(root, M, T.grass, 5, 0x5a8a3a);
  const sx = teamTrims(root, M, 3.8);
  const barkM = lam0({ map: T.bark }), ringTop = lam0({ color: 0xd8b07a }), rockM = lam0({ map: T.rock, flatShading: true }), leafM = lam0({ map: T.leaf }), roofM = lam0({ color: 0x7a5a9a, flatShading: true });
  for (const b of M.BLOCKS) {
    if (b.k === 'stump') { addM(root, cylIn(b, 20, 1.12, 0.92), barkM, b.x, b.y0, b.z); const t = new THREE.Mesh(new THREE.CircleGeometry(Math.min(b.w, b.d) / 2 * 1.03, 24), ringTop); t.rotation.x = -Math.PI / 2; t.position.set(b.x, b.y1 + 0.01, b.z); root.add(t);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.3; const r = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.6, 2.2, 6), barkM); r.position.set(b.x + Math.cos(a) * b.w * 0.58, 0.4, b.z + Math.sin(a) * b.d * 0.58); r.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); root.add(r); } }
    if (b.k === 'trunk') addM(root, cylIn(b, 10, 1, 0.8), barkM, b.x, b.y0, b.z);
    if (b.k === 'log') { const len = Math.max(b.w, b.d), r = Math.min(b.w, b.d) / 2; const m = addM(root, new THREE.CylinderGeometry(r, r * 1.1, len, 10), barkM, b.x, b.y0 + r, b.z); m.rotation.set(b.w > b.d ? 0 : Math.PI / 2, 0, b.w > b.d ? Math.PI / 2 : 0); m.updateMatrix(); }
    if (b.k === 'rock') addM(root, new THREE.DodecahedronGeometry(0.62, 0), rockM, b.x, b.y0 + (b.y1 - b.y0) * 0.45, b.z, b.x, b.w, (b.y1 - b.y0) * 1.1, b.d);
    if (b.k === 'bush') for (const [dx, dy, dz, r] of [[0, .6, 0, .85], [.35, .9, .2, .6], [-.3, .85, -.25, .6]]) addM(root, new THREE.IcosahedronGeometry(r, 1), leafM, b.x + dx, dy, b.z + dz);
    if (b.k === 'tree') { addM(root, cylIn(b, 9, 0.7, 0.75), barkM, b.x, 0, b.z); for (const [dx, dy, dz, r] of [[0, 9.5, 0, 3], [1.6, 8.4, .8, 2.1], [-1.5, 8.7, -.9, 2.2], [.3, 11, .2, 2]]) addM(root, new THREE.IcosahedronGeometry(r, 1), leafM, b.x + dx, dy, b.z + dz); }
    if (b.k === 'plat') { const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.78, 2.4, 4), roofM); roof.position.set(b.x, 7.1, b.z); roof.rotation.y = Math.PI / 4; root.add(roof);
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addM(root, new THREE.CylinderGeometry(0.1, 0.1, 2.9, 5), barkM, b.x + dx * (b.w / 2 - 0.2), 4.6, b.z + dz * (b.d / 2 - 0.2)); }
  }
  // the forest around: round trees, a stream of light motes, the Elf tree house (the "Great Tree")
  treeRing(root, roundTreeGeo(0x5a3a22, 0x4f8f3a), vcol(), 70, 46, 95, 1.8, 3.2);
  await loadProps(['jose/elf', 'deco/crate_A_big', 'deco/crate_B_big', 'kn/lantern'], P.onProgress);
  const { put, fit } = putter(root);
  put('jose/elf', 0, 0, -M.D - 17, 2.3, Math.PI);
  let ci = 0; for (const b of M.BLOCKS) if (b.k === 'crate') fit(ci++ % 2 ? 'deco/crate_B_big' : 'deco/crate_A_big', b);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.1);
  const fl = motes(root, 70, 0xfff2a0, [M.W, 0.6, 5, M.D], 0.35);
  return { centre: new THREE.Vector3(0, 6.2, 0), crystal: 0x9cff9c, update(dt, t) { fl.update(t); } };
}

/* =================== MAP · HAUNTED HOLLOW =================== */
async function hollowTheme(root, scene, M, P) {
  scene.background = skyTex([[0, '#07040f'], [.5, '#1d1030'], [.8, '#3a1f4a'], [1, '#4a2a3a']]);
  scene.fog = new THREE.Fog(0x2e1d42, 30, 115);
  root.add(new THREE.HemisphereLight(0xb8a8e8, 0x2a2030, 1.75));
  const moonL = new THREE.DirectionalLight(0xc8d0ff, 1.45); moonL.position.set(-25, 40, -30); root.add(moonL);
  const warm = new THREE.DirectionalLight(0xff9a50, 0.3); warm.position.set(10, 8, 30); root.add(warm);
  seed = 53;
  const T = { dirt: groundTex('#4a4a36', 'rgba(70,90,50,.35)', ['#2a3a22', '#4a4a30', '#3a2e22']), stone: bricks('#5a5868', '#3a3846', 6, 3), wood: planks('#5a4030'), old: planks('#4a3a30', 7), crypt: bricks('#6a6878', '#454352', 5, 3) };
  const mats = { outer: lamb(T.stone, 0x9a92a8), wall: lamb(T.stone), stair: lamb(T.wood), plat: lamb(T.wood), rail: lamb(T.old), porch: lamb(T.old), crypt: lamb(T.crypt), well: lamb(T.crypt, 0xbab0c0) };
  mergeBlocks(root, M, mats, b => ['outer', 'wall', 'stair', 'plat', 'rail', 'porch', 'crypt', 'well'].includes(b.k) ? b.k : null, k => k === 'outer' ? 3 : 2);
  groundPlane(root, M, T.dirt, 5, 0x1e1a1a);
  const sx = teamTrims(root, M, 3.9);
  const graveM = lam0({ color: 0x8a8898, flatShading: true }), fenceM = lam0({ map: T.old }), deadM = vcol();
  const pumpM = lam0({ color: 0xe07a1e, emissive: 0x3a1400, flatShading: true }), faceM = new THREE.MeshBasicMaterial({ color: 0xffc040 });
  const halos = [];
  for (const b of M.BLOCKS) {
    if (b.k === 'grave') { addM(root, new THREE.BoxGeometry(b.w, (b.y1 - b.y0) * 0.75, b.d), graveM, b.x, (b.y1 - b.y0) * 0.375, b.z, 0); const top = new THREE.CylinderGeometry(b.w / 2, b.w / 2, b.d, 12, 1, false, 0, Math.PI); top.rotateX(Math.PI / 2); top.rotateZ(Math.PI / 2); addM(root, top, graveM, b.x, (b.y1 - b.y0) * 0.75, b.z, 0); }
    if (b.k === 'pumpkin') { addM(root, new THREE.SphereGeometry(0.55, 10, 8), pumpM, b.x, 0.45, b.z, rnd() * 6, b.w * 1.05, 0.85, b.d * 1.05);
      addM(root, new THREE.CylinderGeometry(0.05, 0.08, 0.3, 5), lam0({ color: 0x4a6a2a }), b.x, 0.95, b.z);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), faceM); f.position.set(b.x, 0.5, b.z + (b.z > 0 ? -0.53 : 0.53)); f.rotation.y = b.z > 0 ? Math.PI : 0; root.add(f);
      const h = glowSprite(0xff9a30, 1.8, 0.55); h.position.set(b.x, 0.6, b.z); root.add(h); halos.push(h); }
    if (b.k === 'fence') { const along = b.w > b.d, L = Math.max(b.w, b.d); for (let i = 0; i <= Math.round(L / 1.2); i++) { const o = -L / 2 + i * L / Math.round(L / 1.2); addM(root, new THREE.BoxGeometry(0.16, 1.1, 0.16), fenceM, b.x + (along ? o : 0), 0.55, b.z + (along ? 0 : o), rnd() * 0.3); }
      for (const y of [0.35, 0.8]) addM(root, new THREE.BoxGeometry(along ? L : 0.08, 0.12, along ? 0.08 : L), fenceM, b.x, y, b.z, 0); }
    if (b.k === 'tree') addM(root, deadTreeGeo(0x2a2028), deadM, b.x, 0, b.z, rnd() * 6, 1.2, 1.3, 1.2);
    if (b.k === 'crypt') { const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.75, 1.6, 4), lam0({ color: 0x3a3848, flatShading: true })); r.position.set(b.x, b.y1 + 0.8, b.z); r.rotation.y = Math.PI / 4; root.add(r);
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), new THREE.MeshBasicMaterial({ color: 0x8a6aff })); d.position.set(b.x, 1.1, b.z + b.d / 2 + 0.02); root.add(d); const h = glowSprite(0x9a7aff, 4, 0.5); h.position.set(b.x, 1.3, b.z + b.d / 2 + 0.4); root.add(h); }
    if (b.k === 'well') { const rf = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.9, 4), lam0({ color: 0x4a3028, flatShading: true })); rf.position.set(b.x, 2.6, b.z); rf.rotation.y = Math.PI / 4; root.add(rf); for (const s of [-1, 1]) addM(root, new THREE.BoxGeometry(0.15, 1.6, 0.15), fenceM, b.x + s * 0.8, 1.8, b.z); }
    if (b.k === 'crate') { addM(root, new THREE.BoxGeometry(b.w, b.y1 - b.y0, b.d), lam0({ color: 0xc8a050 }), b.x, (b.y1 + b.y0) / 2, b.z); }
  }
  // the woods: dead trees all around, the moon, wandering ghosts
  treeRing(root, deadTreeGeo(0x1e1620), vcol(), 80, 42, 90, 1.4, 2.6);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(8, 32), new THREE.MeshBasicMaterial({ color: 0xfff4d8, fog: false })); moon.position.set(-50, 70, -140); moon.lookAt(0, 0, 0); root.add(moon);
  const mh = glowSprite(0xffe6b0, 55, 0.45); mh.material.fog = false; mh.position.copy(moon.position); root.add(mh);
  const ghostT = canvasTex(128, g => { const gr = g.createRadialGradient(64, 50, 4, 64, 60, 60); gr.addColorStop(0, 'rgba(230,240,255,.95)'); gr.addColorStop(.6, 'rgba(180,200,255,.35)'); gr.addColorStop(1, 'rgba(160,180,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(30,20,60,.8)'; g.beginPath(); g.ellipse(50, 50, 6, 9, 0, 0, 7); g.ellipse(78, 50, 6, 9, 0, 0, 7); g.fill(); });
  const ghosts = [0, 1, 2, 3].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ghostT, transparent: true, opacity: 0.7, depthWrite: false })); s.scale.set(1.8, 2.2, 1); root.add(s); return { s, r: 9 + i * 2.5, ph: i * 1.6, sp: 0.18 + i * 0.05 }; });
  await loadProps(['jose/cabin', 'kn/lantern'], P.onProgress);
  const { put } = putter(root);
  const cab = M.BLOCKS.find(b => b.k === 'cabin');
  if (cab) { const o = put('jose/cabin', cab.x, 0, cab.z + 0.3, 0.7, 0); if (!o) addM(root, new THREE.BoxGeometry(cab.w, cab.y1, cab.d), lam0({ color: 0x4a3a5a }), cab.x, cab.y1 / 2, cab.z);
    for (const [dx, y] of [[-2.5, 2.2], [2.5, 2.2], [0, 5.6]]) { const h = glowSprite(0xffc060, 3.2, 0.55); h.position.set(cab.x + dx, y, cab.z + cab.d / 2 + 0.4); root.add(h); halos.push(h); } }
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) { put('kn/lantern', s * (sx + 1.1), 0, z, 1.1); const h = glowSprite(0xff9a40, 2.4, 0.5); h.position.set(s * (sx + 1.1), 1.9, z); root.add(h); halos.push(h); }
  const wisps = motes(root, 40, 0x9affc8, [M.W, 0.5, 4, M.D], 0.3, 0.8);
  return { centre: new THREE.Vector3(0, 10.5, -3), crystal: 0x9a7aff,
    update(dt, t) { wisps.update(t); for (const [i, h] of halos.entries()) h.material.opacity = 0.45 + Math.sin(t * 7 + i * 1.3) * 0.1;
      for (const g of ghosts) { const a = t * g.sp + g.ph; g.s.position.set(Math.cos(a) * g.r * 1.4, 2.4 + Math.sin(t * 1.3 + g.ph) * 0.6, -3 + Math.sin(a) * g.r * 0.9); g.s.material.opacity = 0.35 + Math.sin(t * 0.7 + g.ph) * 0.3; } } };
}

/* =================== MAP · MOSS SHRINE =================== */
async function shrineTheme(root, scene, M, P) {
  scene.background = skyTex([[0, '#2f6a6a'], [.5, '#8fc0b0'], [.85, '#e8eac8'], [1, '#f4e4b0']]);
  scene.fog = new THREE.Fog(0x9cc4b4, 36, 130);
  root.add(new THREE.HemisphereLight(0xeaffea, 0x2a4a34, 1.6));
  const sun = new THREE.DirectionalLight(0xfff0cc, 1.3); sun.position.set(-20, 45, 10); root.add(sun);
  seed = 67;
  const T = { moss: groundTex('#4f7a3a', 'rgba(120,170,80,.35)', ['#3e6a2e', '#6a9a46', '#2f5a2a']), stone: bricks('#8a948a', '#5a645a', 5, 3), mossy: bricks('#7a8a6a', '#4e5e48', 6, 3), slab: flagstones('#9aa298', '#6a7268'), wood: planks('#6a5038') };
  const mats = { outer: lamb(T.mossy, 0xc0d0b0), wall: lamb(T.mossy), stair: lamb(T.slab), plat: lamb(T.slab), ruin: lamb(T.stone), dais: lamb(T.slab, 0xd8e0d0), low: lamb(T.stone, 0xb0c0a0) };
  mergeBlocks(root, M, mats, b => ['outer', 'wall', 'stair', 'plat', 'ruin', 'dais', 'low'].includes(b.k) ? b.k : null, k => k === 'outer' ? 3.5 : 2);
  groundPlane(root, M, T.moss, 5, 0x3e6a32);
  const sx = teamTrims(root, M, 4.6);
  const colM = lam0({ color: 0xc8ccc0 }), capM = lam0({ color: 0x5a8a3a, flatShading: true }), rockM = lam0({ map: T.stone, color: 0xb8c4b0, flatShading: true });
  for (const b of M.BLOCKS) {
    if (b.k === 'column') { addM(root, cylIn(b, 10, 0.95, 0.9), colM, b.x, b.y0, b.z); addM(root, new THREE.BoxGeometry(b.w * 1.2, 0.3, b.d * 1.2), colM, b.x, b.y1 - 0.15, b.z); if (b.y1 - b.y0 > 3) addM(root, new THREE.IcosahedronGeometry(0.55, 0), capM, b.x + 0.2, b.y1 + 0.1, b.z, 0, 1.1, 0.5, 1.1); }
    if (b.k === 'rock') addM(root, new THREE.DodecahedronGeometry(0.62, 0), rockM, b.x, b.y0 + (b.y1 - b.y0) * 0.45, b.z, b.x * 0.7, b.w, (b.y1 - b.y0) * 1.15, b.d);
  }
  // ivy on the ruins, a ring of runes on the dais, light shafts
  const rune = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.65, 48), new THREE.MeshBasicMaterial({ color: 0x9affd0, transparent: true, opacity: 0.55, depthWrite: false })); rune.rotation.x = -Math.PI / 2; rune.position.set(M.ZONE.x, M.ZONE.y + 0.02, M.ZONE.z); root.add(rune);
  const shaftM = new THREE.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  for (const [x, z] of [[-8, -6], [9, 4], [-3, 12], [14, -12], [-16, 10]]) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(3, 26), shaftM); sh.position.set(x, 12, z); sh.rotation.set(0, rnd() * 3, 0.35); root.add(sh); }
  treeRing(root, roundTreeGeo(0x3a2a1e, 0x2f6a3a), vcol(), 70, 44, 95, 2, 3.6);
  await loadProps(['jose/statue', 'deco/crate_A_big', 'deco/crate_B_big', 'kn/lantern'], P.onProgress);
  const { put, fit } = putter(root);
  put('jose/statue', 0, -0.2, -M.D - 16, 0.3, 0);
  let ci = 0; for (const b of M.BLOCKS) if (b.k === 'crate') fit(ci++ % 2 ? 'deco/crate_B_big' : 'deco/crate_A_big', b);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.1);
  const spirits = motes(root, 60, 0xb8ffd8, [M.W, 0.8, 7, M.D], 0.3);
  return { centre: new THREE.Vector3(0, 6.5, 0), crystal: 0x9affd0, update(dt, t) { spirits.update(t); rune.rotation.z += dt * 0.3; rune.material.opacity = 0.4 + Math.sin(t * 2) * 0.15; } };
}

/* =================== MAP · MUSHROOM HOLLOW =================== */
async function mushroomTheme(root, scene, M, P) {
  // tiny wizards in a garden. Each side has its own look: the Order's half (west) is a sunny meadow with daisies and a
  // porcelain teacup room; the Coven's half (east) is a dusky patch of glowing violet mushrooms with the flowerpot room.
  scene.background = skyTex([[0, '#4a5aa8'], [.45, '#c890b0'], [.75, '#ffc8a0'], [1, '#ffe8c0']]);
  scene.fog = new THREE.Fog(0xe8c0b0, 60, 200);
  root.add(new THREE.HemisphereLight(0xfff0e0, 0x4a3a3a, 1.55));
  const sun = new THREE.DirectionalLight(0xffe0b0, 1.45); sun.position.set(-30, 38, 18); root.add(sun);
  const dusk = new THREE.PointLight(0xb070ff, 60, 60, 1.4); dusk.position.set(30, 10, 6); root.add(dusk);
  seed = 79;
  const T = { soil: groundTex('#6a5a36', 'rgba(110,150,60,.35)', ['#4e6a2a', '#8a6a3a', '#5a7a32'], 1300), blade: leafTex('#5a9a3a', '#8ac850'), fungus: planks('#d8a060', 3),
    rootA: barkTex('#7a5a3a'), rootB: barkTex('#4a3446'),
    porcelain: canvasTex(256, (g, S) => { g.fillStyle = '#f6f3ee'; g.fillRect(0, 0, S, S); g.strokeStyle = '#4a78c0'; g.lineWidth = 3; for (const r of [70, 110]) { g.beginPath(); g.arc(S / 2, S / 2, r, 0, 7); g.stroke(); } g.fillStyle = '#4a78c0'; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.beginPath(); g.ellipse(S / 2 + Math.cos(a) * 90, S / 2 + Math.sin(a) * 90, 8, 3.5, a, 0, 7); g.fill(); } }),
    clay: canvasTex(256, (g, S) => { g.fillStyle = '#b8603a'; g.fillRect(0, 0, S, S); for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(${rnd() < .5 ? '90,40,20' : '230,150,110'},${.1 + rnd() * .15})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 2 + rnd() * 5); } g.fillStyle = 'rgba(60,30,20,.35)'; for (let y = 0; y < S; y += 64) g.fillRect(0, y, S, 5); }) };
  const mats = { outer: lamb(T.blade, 0xd0f0b0), rockA: lamb(T.rootA), rockB: lamb(T.rootB, 0xd8c8e8), stair: lamb(T.fungus, 0xffd8a0), porcelain: lamb(T.porcelain), clay: lamb(T.clay) };
  mergeBlocks(root, M, mats, b => b.k === 'rock' ? (b.x < 0 ? 'rockA' : 'rockB') : b.k === 'plat' ? (b.z < 0 ? 'porcelain' : 'clay') : ['outer', 'stair'].includes(b.k) ? b.k : null, k => k === 'outer' ? 5 : k === 'porcelain' ? 8 : 2.5);
  groundPlane(root, M, T.soil, 5, 0x5a6a2e);
  // moss on top of the root masses: green on the Order's side, dark violet on the Coven's
  const mossA = lam0({ color: 0x5e9a3a }), mossB = lam0({ color: 0x3a2a4a });
  for (const b of M.BLOCKS) if (b.k === 'rock' && b.w * b.d > 6) { const m = addM(root, new THREE.BoxGeometry(b.w + 0.3, 0.35, b.d + 0.3), b.x < 0 ? mossA : mossB, b.x, b.y1 + 0.12, b.z, b.a || 0); }
  // team colours where each base opens onto the lobby
  for (const [s, col] of [[-1, TEAMCOL.A], [1, TEAMCOL.B]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 20), new THREE.MeshBasicMaterial({ color: col })); m.position.set(s * 44, 0.05, 0); root.add(m);
    for (const z of [-10, 10]) { addM(root, new THREE.CylinderGeometry(0.35, 0.45, 5, 10), lam0({ map: s < 0 ? T.rootA : T.rootB }), s * 44, 2.5, z); const g = glowSprite(col, 2.2, 0.9); g.position.set(s * 44, 5.3, z); root.add(g); } }
  const capT = canvasTex(256, (g, S) => { g.fillStyle = '#c8302a'; g.fillRect(0, 0, S, S); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(255,248,235,.95)'; g.beginPath(); g.arc(rnd() * S, rnd() * S * 0.8, 8 + rnd() * 16, 0, 7); g.fill(); } });
  const capM = lam0({ map: capT }), gillM = lam0({ color: 0xf0dcb8 }), stemM = lam0({ color: 0xf2e6cc }), acornM = lam0({ color: 0x9a6a32 }), acornCap = lam0({ color: 0x6a4a28, flatShading: true }), nutM = new THREE.MeshPhongMaterial({ color: 0x7a3e1a, shininess: 60 }), btnM = lam0({ color: 0xd8b070 }), pebM = lam0({ color: 0x9a948a, flatShading: true });
  const blueM = lam0({ color: 0x3f6fb8 }), whiteM = lam0({ color: 0xf6f3ec }), clayM = lam0({ map: T.clay });
  let capDone = false;
  for (const b of M.BLOCKS) {
    const y0 = b.y0, a = b.a || 0;
    if (b.k === 'stem') addM(root, cylIn(b, 18, 0.95, 0.8), stemM, b.x, 0, b.z);
    if (b.k === 'cap' && !capDone) { capDone = true; const r = 5.95, h = 1.0; const g = new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2); addM(root, g, capM, b.x, b.y1 - h, b.z, 0, 1, h / r, 1);
      const u = new THREE.Mesh(new THREE.CircleGeometry(r, 32), gillM); u.rotation.x = Math.PI / 2; u.position.set(b.x, b.y1 - h - 0.01, b.z); root.add(u); }
    if (b.k === 'acorn') { addM(root, new THREE.SphereGeometry(0.5, 14, 10), acornM, b.x, y0 + 0.85, b.z, 0, b.w * 0.95, (b.y1 - b.y0) * 0.95, b.d * 0.95); addM(root, new THREE.SphereGeometry(0.5, 14, 6, 0, 6.29, 0, 1.7), acornCap, b.x, y0 + 1.25, b.z, 0, b.w * 1.05, 1.1, b.d * 1.05); }
    if (b.k === 'nut') addM(root, new THREE.SphereGeometry(0.5, 18, 14), nutM, b.x, y0 + 1.15, b.z, 0, b.w * 1.05, (b.y1 - b.y0) * 0.98, b.d * 1.05);
    if (b.k === 'button') addM(root, new THREE.CylinderGeometry(b.w / 2 * 1.05, b.w / 2 * 1.05, 0.4, 24), btnM, b.x, y0 + 0.2, b.z);
    if (b.k === 'pebble') addM(root, new THREE.DodecahedronGeometry(0.6, 1), pebM, b.x, y0 + (b.y1 - b.y0) * 0.45, b.z, a, b.w, (b.y1 - b.y0) * 1.05, b.d);
    if (b.k === 'cup') { const h = b.y1 - b.y0;
      if (b.z < 0) { // an upturned teacup (Order) with its handle
        addM(root, new THREE.CylinderGeometry(2.8, 3.4, h, 28), whiteM, b.x, y0 + h / 2, b.z); addM(root, new THREE.CylinderGeometry(3.43, 3.43, 0.18, 28), blueM, b.x, y0 + 0.2, b.z);
        const hd = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 8, 16, Math.PI), whiteM); hd.position.set(b.x + 3.25, y0 + h * 0.5, b.z); hd.rotation.z = -Math.PI / 2; root.add(hd); }
      else { addM(root, new THREE.CylinderGeometry(2.85, 3.4, h, 24), clayM, b.x, y0 + h / 2, b.z); addM(root, new THREE.CylinderGeometry(3.55, 3.55, 0.35, 24), clayM, b.x, y0 + 0.17, b.z); } } // an upturned pot (Coven)
  }
  // the rooms' trims: a blue rim around the saucer, a terracotta lip around the pot
  for (const b of M.BLOCKS) if (b.k === 'plat') { const tm = b.z < 0 ? blueM : lam0({ color: 0x8a4428 });
    for (const s of [-1, 1]) { addM(root, new THREE.BoxGeometry(b.w + 0.2, 0.2, 0.3), tm, b.x, b.y1 - 0.06, b.z + s * b.d / 2); addM(root, new THREE.BoxGeometry(0.3, 0.2, b.d + 0.2), tm, b.x + s * b.w / 2, b.y1 - 0.06, b.z); } }
  // leaf curtains: strips of giant leaves hanging over the doors from the hollow (they sway)
  const leafT = canvasTex(256, (g, S, w) => { g.clearRect(0, 0, w, S); for (let k = 0; k < 10; k++) { const x = 6 + k * 27, y = (k % 3) * 10; g.fillStyle = ['#4f8f30', '#6aac3e', '#5a9a36'][k % 3]; g.beginPath(); g.ellipse(x, y + 128, 30, 132, (k - 5) * 0.03, 0, 7); g.fill(); g.strokeStyle = '#2f5a1e'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x, y + 250); g.stroke(); } g.fillStyle = '#4f8f30'; g.fillRect(0, 0, w, 40); });
  const leafM = new THREE.MeshLambertMaterial({ map: leafT, alphaTest: 0.5, side: THREE.DoubleSide }); const curtains = [];
  for (const b of M.BLOCKS) if (b.k === 'leaf') for (const o of [-0.12, 0.12]) { const g = new THREE.PlaneGeometry(b.w + 0.6, b.y1 - b.y0 + 0.4); g.translate(0, -(b.y1 - b.y0 + 0.4) / 2, 0); const m = new THREE.Mesh(g, leafM); m.position.set(b.x + o * 4, b.y1 + 0.2, b.z + o); m.rotation.y = (b.a || 0) + (o > 0 ? Math.PI : 0); root.add(m); curtains.push(m); } // hung from the top, so they swing
  // fairy-ring teleports: little white mushrooms around a glowing disc
  const rings = [], tinyM = lam0({ color: 0xfff6e8 }), tinyC = [lam0({ color: 0xf4f0ff }), lam0({ color: 0xffd0e8 })];
  for (const q of M.PADS || []) { const col = q.x < 0 ? 0x7fe8ff : 0xd9a2ff;
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, rr = 1.15; addM(root, new THREE.CylinderGeometry(0.07, 0.09, 0.4, 6), tinyM, q.x + Math.cos(a) * rr, q.y + 0.2, q.z + Math.sin(a) * rr); addM(root, new THREE.SphereGeometry(0.2, 8, 5, 0, 6.29, 0, 1.6), tinyC[q.x < 0 ? 0 : 1], q.x + Math.cos(a) * rr, q.y + 0.38, q.z + Math.sin(a) * rr, 0, 1, 0.6, 1); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); disc.rotation.x = -Math.PI / 2; disc.position.set(q.x, q.y + 0.04, q.z); root.add(disc);
    const sp = glowSprite(col, 3.2, 0.7); sp.position.set(q.x, q.y + 1.1, q.z); root.add(sp); rings.push({ disc, sp }); }
  // decoration on top of the root masses (out of the way of play): giant daisies for the Order, glowing violet mushrooms for the Coven
  const daisyG = (() => { const st = new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6); st.translate(0, 1.3, 0); const pe = new THREE.CylinderGeometry(1.0, 0.9, 0.08, 12); pe.translate(0, 2.65, 0); return [st, pe]; })();
  const stemG = lam0({ color: 0x4f8f30 }), petalM = lam0({ color: 0xfdfcf6 }), heartM = lam0({ color: 0xf2c230 });
  const glowM = new THREE.MeshLambertMaterial({ color: 0xc89aff, emissive: 0x7a3ac8, emissiveIntensity: 0.9 }), glowS = lam0({ color: 0xe8dcf0 });
  const sprites = [];
  for (const b of M.BLOCKS) { if (b.k !== 'rock' || b.a || b.w * b.d < 30 || b.y1 < 6) continue; const n = Math.min(5, Math.round(b.w * b.d / 60));
    for (let k = 0; k < n; k++) { const x = b.x + (rnd() - 0.5) * (b.w - 2), z = b.z + (rnd() - 0.5) * (b.d - 2), y = b.y1 + 0.25, s = 0.8 + rnd() * 0.7;
      if (b.x < 0) { addM(root, daisyG[0], stemG, x, y, z, 0, s, s, s); addM(root, daisyG[1], petalM, x, y, z, rnd() * 3, s, s, s); addM(root, new THREE.SphereGeometry(0.32, 10, 6), heartM, x, y + 2.7 * s, z, 0, s, 0.5 * s, s); }
      else { addM(root, new THREE.CylinderGeometry(0.12, 0.16, 1.6, 8), glowS, x, y + 0.8 * s, z, 0, s, s, s); addM(root, new THREE.SphereGeometry(0.75, 14, 8, 0, 6.29, 0, 1.5), glowM, x, y + 1.6 * s, z, 0, s, 0.6 * s, s); if (k % 2 === 0) { const g = glowSprite(0xb070ff, 3.5 * s, 0.55); g.position.set(x, y + 1.7 * s, z); root.add(g); sprites.push(g); } } } }
  // giant grass all around (you are tiny), José's diorama and its two giant children watching
  { const g = new THREE.PlaneGeometry(1.4, 18, 1, 4); g.translate(0, 9, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y / 19)); p.setZ(i, Math.pow(y / 18, 2) * 3); } g.computeVertexNormals();
    treeRing(root, g, lam0({ color: 0x6aaa3a, side: THREE.DoubleSide }), 160, 60, 95, 0.6, 1.5); }
  const pollen = motes(root, 70, 0xfff0b0, [M.W * 0.5, 0.5, 9, M.D], 0.25, 0.85), spores = motes(root, 50, 0xc890ff, [M.W * 0.5, 0.5, 8, M.D], 0.25, 0.8);
  pollen.pts.position.x = -M.W * 0.5; spores.pts.position.x = M.W * 0.5;
  await loadProps(['jose/mush', 'jose/maya', 'jose/espen'], P.onProgress);
  const { put } = putter(root);
  put('jose/mush', 0, 0, -M.D - 30, 0.085, 0);
  put('jose/maya', -62, 0, M.D + 40, 0.095, Math.PI + 0.5); put('jose/espen', 62, 0, M.D + 40, 0.095, Math.PI - 0.5);
  return { centre: new THREE.Vector3(0, 8.6, 0), crystal: 0xffb0e0, update(dt, t) { pollen.update(t); spores.update(t);
    for (const [i, c] of curtains.entries()) c.rotation.x = Math.sin(t * 1.3 + i) * 0.04;
    for (const [i, r] of rings.entries()) { const k = 0.5 + 0.5 * Math.sin(t * 3 + i); r.disc.material.opacity = 0.3 + 0.3 * k; r.sp.material.opacity = 0.45 + 0.35 * k; }
    for (const [i, g] of sprites.entries()) g.material.opacity = 0.4 + 0.2 * Math.sin(t * 1.7 + i); } };
}

/* =================== MAP · FROSTSPIRE =================== */
async function frostTheme(root, scene, M, P) {
  scene.background = skyTex([[0, '#020818'], [.5, '#0a1a3a'], [.8, '#1a3a5a'], [1, '#3a5a7a']]);
  scene.fog = new THREE.Fog(0x1a2e4a, 40, 140);
  root.add(new THREE.HemisphereLight(0xc8e0ff, 0x2a3a5a, 1.35));
  const moonL = new THREE.DirectionalLight(0xd8e8ff, 1.2); moonL.position.set(30, 40, -25); root.add(moonL);
  const aur = new THREE.DirectionalLight(0x7affc8, 0.35); aur.position.set(0, 30, -40); root.add(aur);
  seed = 97;
  const T = { snow: groundTex('#e4edf5', 'rgba(205,222,240,.35)', ['#c8d8e8', '#f4f8fc', '#b8cce0'], 500), rock: bricks('#6a7488', '#48526a', 5, 3), cliff: groundTex('#8a9ab0', 'rgba(230,240,255,.5)', ['#6a7a90', '#a8b8cc'], 400), wood: planks('#5a4434') };
  const mats = { outer: lamb(T.cliff, 0xe0ecff), wall: lamb(T.rock, 0xd8e4f4), stair: lamb(T.rock, 0xe8f0ff), plat: lamb(T.cliff), snowwall: lamb(T.snow), pillar: lamb(T.rock), ruin: lamb(T.rock, 0xc8d4e8), snow: lamb(T.snow) };
  mergeBlocks(root, M, mats, b => ['outer', 'wall', 'stair', 'plat', 'snowwall', 'pillar', 'ruin', 'snow'].includes(b.k) ? b.k : null, k => k === 'outer' ? 4 : 2);
  groundPlane(root, M, T.snow, 6, 0xc8d8e8);
  const sx = teamTrims(root, M, 4.6);
  // snow caps on walls and ledges
  const capM = lam0({ color: 0xf4f8ff });
  for (const b of M.BLOCKS) if (['wall', 'outer', 'plat', 'ruin', 'snowwall'].includes(b.k) && b.y1 > 1) addM(root, new THREE.BoxGeometry(b.w + 0.15, 0.2, b.d + 0.15), capM, b.x, b.y1 + 0.1, b.z);
  const crysM = new THREE.MeshLambertMaterial({ color: 0x9fe8ff, emissive: 0x2a6a9a, transparent: true, opacity: 0.85 }), iceM = new THREE.MeshLambertMaterial({ color: 0xb8e4ff, emissive: 0x16304a, transparent: true, opacity: 0.8 }), pineM = vcol();
  const pine = pineGeo(0x4a3424, 0x2a5a42, 0xeaf4ff);
  const glows = [];
  for (const b of M.BLOCKS) {
    if (b.k === 'crystal') { const h = b.y1 - b.y0; const g = new THREE.CylinderGeometry(0, b.w * 0.62, h * 0.25, 6); g.translate(0, h * 0.875, 0); const body = new THREE.CylinderGeometry(b.w * 0.62, b.w * 0.5, h * 0.75, 6); body.translate(0, h * 0.375, 0);
      addM(root, mergeGeometries([g.toNonIndexed(), body.toNonIndexed()]), crysM, b.x, 0, b.z, rnd()); const s = glowSprite(0x7fdcff, 3.5, 0.45); s.position.set(b.x, h * 0.7, b.z); root.add(s); glows.push(s); }
    if (b.k === 'ice') addM(root, new THREE.BoxGeometry(b.w, b.y1 - b.y0, b.d), iceM, b.x, (b.y1 + b.y0) / 2, b.z, 0.2);
    if (b.k === 'pine') addM(root, pine, pineM, b.x, 0, b.z, rnd() * 6, 1.15, 1.25, 1.15);
    if (b.k === 'crate') addM(root, new THREE.BoxGeometry(b.w, b.y1 - b.y0, b.d), lam0({ map: T.wood }), b.x, (b.y1 + b.y0) / 2, b.z);
  }
  // the frozen pond
  const pond = new THREE.Mesh(new THREE.CircleGeometry(M.ZONE.r + 1.2, 40), new THREE.MeshPhongMaterial({ color: 0xa8d8ff, emissive: 0x0a2a4a, shininess: 90, transparent: true, opacity: 0.9 })); pond.rotation.x = -Math.PI / 2; pond.position.set(M.ZONE.x, 0.02, M.ZONE.z); root.add(pond);
  treeRing(root, pine, pineM, 90, 42, 95, 1.6, 3);
  // aurora: two waving ribbons of light
  const aurT = canvasTex(256, (g, S) => { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(120,255,200,0)'); gr.addColorStop(.6, 'rgba(120,255,200,.55)'); gr.addColorStop(.85, 'rgba(160,120,255,.35)'); gr.addColorStop(1, 'rgba(160,120,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); });
  const ribbons = [];
  for (let i = 0; i < 2; i++) { const g = new THREE.PlaneGeometry(260, 40, 40, 1); const r = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: aurT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); r.position.set(0, 60 + i * 12, -120 + i * 20); r.rotation.x = 0.25; root.add(r); r.userData.base = g.attributes.position.array.slice(); ribbons.push(r); }
  { const g = new THREE.BufferGeometry(); const p = []; for (let i = 0; i < 600; i++) { const a = rnd() * Math.PI * 2, e = 0.1 + rnd() * 1.3, r = 260; p.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); root.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe8f0ff, size: 1.1, sizeAttenuation: false, fog: false }))); }
  const flakes = motes(root, 260, 0xffffff, [M.W + 6, 0, 16, M.D + 6], 0.22, 0.9, false);
  await loadProps(['kn/lantern'], P.onProgress);
  const { put } = putter(root);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) { put('kn/lantern', s * (sx + 1.1), 0, z, 1.1); const h = glowSprite(0xffb060, 2.4, 0.5); h.position.set(s * (sx + 1.1), 1.9, z); root.add(h); }
  return { centre: new THREE.Vector3(0, 7, 0), crystal: 0x9fe8ff,
    update(dt, t) { flakes.update(t, dt * 1.4); for (const [i, s] of glows.entries()) s.material.opacity = 0.35 + Math.sin(t * 2 + i) * 0.12;
      for (const [k, r] of ribbons.entries()) { const p = r.geometry.attributes.position, b = r.userData.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.setZ(i, Math.sin(x * 0.03 + t * 0.4 + k) * 12); p.setY(i, b[i * 3 + 1] + Math.sin(x * 0.05 + t * 0.6) * 3); } p.needsUpdate = true; } } };
}

const THEMES = { castle: castleTheme, library: libraryTheme, harbor: harborTheme, grove: groveTheme, hollow: hollowTheme, shrine: shrineTheme, mushroom: mushroomTheme, frost: frostTheme };

/* =================== objectives: the hill and the two grimoires =================== */
function makeObjectives(root, M) {
  const O = { hill: new THREE.Group(), books: {} };
  // king of the hill: a rune circle with a light column
  const Z = M.ZONE; O.hill.position.set(Z.x, Z.y + 0.04, Z.z); O.hill.visible = false; root.add(O.hill);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(Z.r - 0.22, Z.r, 64), ringM); ring.rotation.x = -Math.PI / 2; O.hill.add(ring);
  const inner = new THREE.Mesh(new THREE.RingGeometry(Z.r * 0.55, Z.r * 0.6, 6), ringM); inner.rotation.x = -Math.PI / 2; O.hill.add(inner);
  const fillM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, depthWrite: false });
  const fill = new THREE.Mesh(new THREE.CircleGeometry(Z.r, 48), fillM); fill.rotation.x = -Math.PI / 2; fill.position.y = -0.01; O.hill.add(fill);
  const wallM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const cylG = new THREE.CylinderGeometry(Z.r, Z.r, 2.6, 48, 1, true); cylG.translate(0, 1.3, 0); {
    const c = new Float32Array(cylG.attributes.position.count * 3); for (let i = 0; i < cylG.attributes.position.count; i++) { const k = 1 - cylG.attributes.position.getY(i) / 2.6; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k; } cylG.setAttribute('color', new THREE.BufferAttribute(c, 3)); wallM.vertexColors = true; }
  O.hill.add(new THREE.Mesh(cylG, wallM));
  const runeG = new THREE.Group(); O.hill.add(runeG);
  for (let i = 0; i < 6; i++) { const s = glowSprite(0xffffff, 0.55, 0.9); const a = i / 6 * Math.PI * 2; s.position.set(Math.cos(a) * Z.r, 0.5, Math.sin(a) * Z.r); runeG.add(s); }
  // the grimoires: a floating book on a pedestal at each base
  for (const T of ['A', 'B']) {
    const [hx, hz] = M.FLAGS[T], hy = M.groundAt(hx, hz, 0.2), col = TEAMCOL[T];
    const ped = new THREE.Group(); ped.position.set(hx, hy, hz); ped.visible = false; root.add(ped);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.9, 8), new THREE.MeshLambertMaterial({ color: 0x2a2a3a })); base.position.y = 0.45; ped.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: col })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.9; ped.add(rim);
    const pad = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.03; ped.add(pad);
    const book = new THREE.Group(); root.add(book); book.visible = false;
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.82), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.35 })); book.add(cover);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.78), new THREE.MeshLambertMaterial({ color: 0xfff4dc })); pages.position.x = 0.04; book.add(pages);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.2), new THREE.MeshBasicMaterial({ color: 0xffd36b })); clasp.position.x = 0.32; book.add(clasp);
    const halo = glowSprite(col, 2.4, 0.85); book.add(halo);
    const beamM = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
    const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 14, 10, 1, true), beamM); beamMesh.position.y = 7; book.add(beamMesh);
    O.books[T] = { ped, book, home: new THREE.Vector3(hx, hy, hz), beam: beamMesh };
  }
  O.setMode = mode => { O.mode = mode; O.hill.visible = mode === 'koth'; for (const b of Object.values(O.books)) { b.ped.visible = b.book.visible = mode === 'ctf'; } };
  // st: snapshot objective state; posOf(n) → {x,y,z} of a carrier as you see him
  O.update = (dt, t, st, posOf) => {
    if (O.mode === 'koth') {
      const o = st && st.h, c = st && st.c; const col = c ? 0xffcf6b : o ? TEAMCOL[o] : 0xffffff;
      ringM.color.setHex(col); fillM.color.setHex(col); wallM.color.setHex(col); runeG.children.forEach(s => s.material.color.setHex(col));
      fillM.opacity = 0.07 + (o || c ? 0.07 : 0) + Math.sin(t * 3) * 0.03; runeG.rotation.y += dt * (o ? 1.2 : 0.4); inner.rotation.z += dt * 0.6;
    }
    if (O.mode === 'ctf') for (const [i, T] of ['A', 'B'].entries()) {
      const b = O.books[T], f = st && st.f && st.f[i]; let x = b.home.x, y = b.home.y + 1.35, z = b.home.z; const state = f ? f[3] : 0;
      if (f && state === 1) { const p = posOf(f[4]); if (p) { x = p.x; y = p.y + 2.55; z = p.z; } }
      else if (f && state === 2) { x = f[0]; y = f[2] + 0.75; z = f[1]; }
      b.book.position.set(x, y + Math.sin(t * 2.2 + i) * 0.1, z); b.book.rotation.y += dt * 1.6; b.book.rotation.z = Math.sin(t * 1.3) * 0.15;
      b.beam.visible = state !== 1; b.beam.material.opacity = state === 2 ? 0.16 + Math.abs(Math.sin(t * 6)) * 0.2 : 0.2;
      b.book.scale.setScalar(state === 1 ? 0.8 : 1);
    }
  };
  return O;
}

/* =================== entry point =================== */
// builds the map into a fresh group (call dispose() before switching maps)
export async function buildArena(scene, M, { onProgress } = {}) {
  const root = new THREE.Group(); root.name = 'arena:' + M.id; scene.add(root);
  const theme = THEMES[M.theme] || castleTheme;
  const res = await theme(root, scene, M, { onProgress });
  const obj = makeObjectives(root, M);
  // the floating crystal (map landmark)
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(res.small ? 0.55 : 1.1, 0), new THREE.MeshLambertMaterial({ color: res.crystal, emissive: res.crystal, emissiveIntensity: 0.7 }));
  crystal.position.copy(res.centre); root.add(crystal);
  const cg = glowSprite(res.crystal, res.small ? 3 : 5, 0.8); cg.position.copy(res.centre); root.add(cg);
  const c0 = res.centre.y;
  // sun shadows: the theme's strongest directional light casts a small shadow box that follows the camera's focus.
  // Solid lit meshes receive and cast; glows, sprites, water and unlit decoration stay out. The page decides if it is on.
  let sun = null; root.traverse(o => { if (o.isDirectionalLight && (!sun || o.intensity > sun.intensity)) sun = o; });
  const SH = 19, sunDir = sun ? sun.position.clone().normalize() : new THREE.Vector3(0.4, 1, 0.3).normalize(); sunDir.y *= 0.75; sunDir.normalize(); // a lower sun: longer shadows
  // fake ambient occlusion: a soft dark skirt on the floor around the foot of every wall, crate and pillar (one draw call)
  { const pos = [], col = [], AOK = new Set(['outer', 'wall', 'rock', 'pillar', 'crate', 'house', 'stem', 'tower', 'acorn', 'nut', 'pebble', 'cup', 'shelf', 'barrel', 'hedge', 'log', 'stump', 'mast', 'statue', 'block', 'cabin', 'ice']);
    const R = 0.95, A0 = 0.42;
    for (const b of M.BLOCKS) { if (b.y1 - b.y0 < 0.9 || !(AOK.has(b.k) || b.y1 - b.y0 >= 2.5) || b.k === 'leaf') continue;
      const c = b.c ?? 1, sn = b.s ?? 0, hw = b.w / 2, hd = b.d / 2, y = b.y0 + 0.02;
      const P = (lx, lz) => [b.x + lx * c + lz * sn, b.z - lx * sn + lz * c];
      const ring = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
      for (let i = 0; i < 4; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % 4]; // mitred: each corner pushes out diagonally
        const a0 = P(ax, az), b0 = P(bx, bz), a1 = P(ax + Math.sign(ax) * R, az + Math.sign(az) * R), b1 = P(bx + Math.sign(bx) * R, bz + Math.sign(bz) * R);
        pos.push(a0[0], y, a0[1], b0[0], y, b0[1], b1[0], y, b1[1], a0[0], y, a0[1], b1[0], y, b1[1], a1[0], y, a1[1]);
        col.push(0, 0, 0, A0, 0, 0, 0, A0, 0, 0, 0, 0, 0, 0, 0, A0, 0, 0, 0, 0, 0, 0, 0, 0); } }
    if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide })); m.renderOrder = -1; m.userData.noCast = true; root.add(m); } }
  const fills = []; root.traverse(o => { if (o.isHemisphereLight || o.isAmbientLight) { o.userData.i0 = o.intensity; fills.push(o); } }); if (sun) sun.userData.i0 = sun.intensity;
  if (sun) { const c = sun.shadow.camera; c.left = -SH; c.right = SH; c.top = SH; c.bottom = -SH; c.near = 1; c.far = 160; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.12; sun.shadow.radius = 3; root.add(sun.target); }
  root.traverse(o => { if (!(o.isMesh || o.isInstancedMesh) || o.isSprite) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (ms.some(m => !m || m.transparent || m.isMeshBasicMaterial || m.blending === THREE.AdditiveBlending || m.isShaderMaterial)) return;
    o.receiveShadow = true; o.castShadow = !o.userData.noCast; });
  return {
    root, obj, centre: res.centre, sun,
    // focus = the point the shadow box centres on (the local player); on = shadows wanted by the page
    shadows(on, focus) { if (!sun) return; if (sun.castShadow !== !!on) { sun.castShadow = !!on; // with real shadows the sun gets stronger and the sky light softer: more contrast and depth
        sun.intensity = sun.userData.i0 * (on ? 1.75 : 1); for (const h of fills) h.intensity = h.userData.i0 * (on ? 0.55 : 1); } if (!on || !focus) return;
      const sx = Math.round(focus.x * 2) / 2, sz = Math.round(focus.z * 2) / 2; sun.target.position.set(sx, 0, sz); sun.position.set(sx + sunDir.x * 80, sunDir.y * 80, sz + sunDir.z * 80); sun.target.updateMatrixWorld(); },
    update(dt, t, st, posOf) { crystal.rotation.y += dt * 0.8; crystal.position.y = c0 + Math.sin(t * 1.3) * 0.25; cg.position.copy(crystal.position); if (res.update) res.update(dt, t); obj.update(dt, t, st, posOf); },
    dispose() {
      scene.remove(root);
      root.traverse(o => { if (o.userData.prop) return; if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x.map && x.map !== glowTex) x.map.dispose(); x.dispose(); }); });
    },
  };
}
