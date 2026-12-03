// Builds the 3D arena for the phones from the shared map geometry (shared/arena.js):
// Castillo Noctis (sunset castle), Biblioteca Arcana (candle-lit library) and Puerto Nocturno (night harbour).
// What you see is exactly what you collide with and shoot at.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). Props: KayKit by Kay Lousberg (CC0), Kenney (CC0).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  loader = loader || new GLTFLoader();
  // the artifact build ships the models as one script of base64 strings (hosts that can't serve .glb)
  if (window.NBG_PROPS_JS && !window.NXP) await new Promise(r => { const sc = document.createElement('script'); sc.src = 'assets/props.js'; sc.onload = sc.onerror = r; document.head.appendChild(sc); });
  const b64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const load = f => window.NXP && window.NXP[f] ? loader.parseAsync(b64(window.NXP[f]), '') : loader.loadAsync('assets/' + f + '.glb');
  let done = 0; const need = files.filter(f => !(f in PROPS));
  await Promise.all(need.map(f => load(f).then(g => { PROPS[f] = g.scene; }).catch(() => { PROPS[f] = null; }).finally(() => onProgress && onProgress(++done / need.length))));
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

const THEMES = { castle: castleTheme, library: libraryTheme, harbor: harborTheme };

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
  return {
    root, obj, centre: res.centre,
    update(dt, t, st, posOf) { crystal.rotation.y += dt * 0.8; crystal.position.y = c0 + Math.sin(t * 1.3) * 0.25; cg.position.copy(crystal.position); if (res.update) res.update(dt, t); obj.update(dt, t, st, posOf); },
    dispose() {
      scene.remove(root);
      root.traverse(o => { if (o.userData.prop) return; if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x.map && x.map !== glowTex) x.map.dispose(); x.dispose(); }); });
    },
  };
}
