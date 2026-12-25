// Builds the 3D arena for the phones from the shared map geometry (shared/arena.js):
// Noctis Castle, Arcane Library, Night Harbor, Fairy Grove, Haunted Hollow, Moss Shrine, Mushroom Hollow and Frostspire.
// What you see is exactly what you collide with and shoot at.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). Props: KayKit by Kay Lousberg (CC0), Kenney (CC0); forest models by José Saavedra.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { canvasTex, bricks, flagstones, planks, marble, books, water, groundTex, barkTex, leafTex, rockTex, shade, rnd, reseed, setRelief } from './tex.js';
import { isLite, useLook, surf, bakeLight, skyDome, batchStatic } from './look.js';
import { wallSpots, torches, finishFlames, tapestries, ivy, clumps, freeAt, grass, flowers, mushlets, rubble, trims, rug, shafts, inst, crates, setDensity } from './dress.js';

export const TEAMCOL = { A: 0x2ee6d6, B: 0xff4655 };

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
    const y = pos.getY(i) + h / 2 + b.y0; const k = face === 2 ? 1 : 0.8 + 0.2 * Math.min(1, Math.max(0, y) / aoTop);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (b.a) g.rotateY(b.a);
  g.translate(b.x, b.y0 + h / 2, b.z);
  return g;
}
// a painted dome that travels with the camera; the clear colour matches its horizon
function sky(root, scene, stops, o) { scene.background = new THREE.Color(stops[stops.length - 1][1]); const d = skyDome(stops, Object.assign({ w: LOWQ ? 1024 : 2048 }, o)); root.add(d); return d; }
let LOWQ = false;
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
  await Promise.all(need.map(f => load(f).then(g => { PROPS[f] = lambertize(g.scene, f.startsWith('jose/') ? THREE.DoubleSide : THREE.FrontSide); }).catch(() => { PROPS[f] = null; }).finally(() => onProgress && onProgress(++done / need.length))));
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
function banners(root, x0, zs, top, len = 4.6) { // the orders' tapestries inside each base
  tapestries(root, [-1, 1].flatMap(s => zs.map(z => ({ x: s * (x0 - 0.72), y: top, z, nx: -s, nz: 0, ry: s < 0 ? Math.PI / 2 : -Math.PI / 2 }))), { h: len, w: 1.9, mid: 1 });
}
const lamb = (map, color = 0xffffff, extra = {}) => new THREE.MeshLambertMaterial(Object.assign({ map, color, vertexColors: true }, map && map.userData.n ? { normalMap: map.userData.n } : {}, extra));

/* =================== THEMES =================== */
async function castleTheme(root, scene, M, P) {
  sky(root, scene, [[0, '#2f3f8f'], [.35, '#7a62b0'], [.62, '#e58a96'], [.82, '#ffc07a'], [1, '#ffe0a8']], { sun: { dir: new THREE.Vector3(-30, 13, 20), col: '#ffd08a', size: 9, halo: 230, disc: '#fff4d0' }, clouds: { col: '#ffd9c0', shade: '#a0689a', cover: .52, y0: .12, y1: .97, seed: 4 } });
  scene.fog = new THREE.Fog(0xeab296, 55, 185);
  root.add(new THREE.HemisphereLight(0xdfe0ff, 0x8a6a5a, 2.1));
  const sun = new THREE.DirectionalLight(0xffd9a0, 2.2); sun.position.set(-30, 40, 20); root.add(sun);
  reseed(7);
  const T = { wall: bricks('#d8c6a8', '#8d7a68', 7, 3), outer: bricks('#b8a284', '#6f5f52', 6, 3), keep: bricks('#bcb0dc', '#6d6190', 7, 3), floor: flagstones('#cdbb9c', '#8d7c68', { moss: '#7d8f4a' }), wood: planks('#96623a'), low: bricks('#a2aab6', '#69707c', 5, 2), trim: bricks('#ece0c8', '#a8977e', 2, 2, { crack: .05 }) };
  const mats = { outer: lamb(T.outer), wall: lamb(T.wall), keep: lamb(T.keep), low: lamb(T.low), pillar: lamb(T.wall, 0xeae2d4), parapet: lamb(T.wall, 0xf1ebe0), tower: lamb(T.outer, 0xe6dccb), stair: lamb(T.floor, 0xe8dcc7), plat: lamb(T.wood), roof: lamb(T.floor, 0xd8cdf0) };
  const inKeep = b => Math.abs(b.x) <= 6.2 && Math.abs(b.z) <= 6.2;
  mergeBlocks(root, M, mats, b => b.k === 'crate' ? null : (b.k === 'wall' || b.k === 'parapet') && inKeep(b) ? 'keep' : b.k, k => k === 'outer' || k === 'tower' ? 4.6 : k === 'stair' || k === 'roof' ? 4 : 3.8);
  const trimM = lamb(T.trim); trims(root, M, boxGeo, ['wall', 'tower', 'pillar'], trimM, { when: b => !inKeep(b) }); trims(root, M, boxGeo, ['wall', 'parapet'], lamb(T.trim, 0xd6ccf4), { when: inKeep }); trims(root, M, boxGeo, ['outer'], trimM, { cap: 0, plinth: .7, out: .12 });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W, 2 * M.D), lam0({ map: T.floor })); fl.userData.noCast = true;
  fl.geometry.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 2 * M.D : 2 * M.W) / 6; }); fl.rotation.x = -Math.PI / 2; root.add(fl);
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(160, 48), new THREE.MeshLambertMaterial({ color: 0x7c9a4e })); lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.03; lawn.userData.noCast = true; root.add(lawn);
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
  await loadProps(['castle/tower_A', 'castle/tower_B', 'castle/castle', 'deco/barrel', 'deco/weaponrack', 'deco/mountain_A_grass_trees', 'deco/mountain_B_grass_trees', 'deco/mountain_C_grass_trees', 'kn/lantern', 'kn/metal-gate'], P.onProgress);
  const { put, fit } = putter(root);
  for (const [x, z] of [[-M.W - 2, -M.D - 2], [M.W + 2, -M.D - 2], [-M.W - 2, M.D + 2], [M.W + 2, M.D + 2]]) put('castle/tower_B', x, 0, z, 9);
  for (const [x, z] of [[-14, -M.D - 3], [14, -M.D - 3], [-14, M.D + 3], [14, M.D + 3], [-M.W - 3, -12], [-M.W - 3, 12], [M.W + 3, -12], [M.W + 3, 12]]) put('castle/tower_A', x, 0, z, 7.5);
  put('castle/castle', 0, 0, -M.D - 30, 13);
  put('kn/metal-gate', -M.W + 0.05, 0, 0, 8, 0); put('kn/metal-gate', M.W - 0.05, 0, 0, 8, Math.PI);
  const mts = ['deco/mountain_A_grass_trees', 'deco/mountain_B_grass_trees', 'deco/mountain_C_grass_trees'];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + 0.2, r = 78 + (i % 3) * 10; put(mts[i % 3], Math.cos(a) * r, -0.5, Math.sin(a) * r, 13 + (i % 4) * 3, a * 2); }
  crates(root, M);
  banners(root, sx, [-12.6, -4.4, 4.4, 12.6], 7.65);
  for (const s of [-1, 1]) {
    for (const z of [-20.6, -13.4, -3.6, 3.6, 13.4, 20.6]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.15);
    put('deco/barrel', s * 34.6, 0, -12, 5); put('deco/barrel', s * 34.4, 0, -11, 5); put('deco/weaponrack', s * 35.2, 0, 10, 5.5, s < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (const [x, z] of [[-6.9, -1.9], [6.9, 1.9], [-1.9, 6.9], [1.9, -6.9]]) put('kn/lantern', x, 0, z, 1.1);
  const inHall = wallSpots(M, ['wall'], { step: 3.7, min: 3, y: 2.5 }), far = wallSpots(M, ['outer'], { step: 12, min: 6, y: 5.6 });
  torches(root, P, inHall.filter(q => q.i % 2 === 0), { i: 3.4, r: 8 }); tapestries(root, inHall.filter(q => q.i % 2 && q.top > 3.4).map(q => Object.assign({}, q, { y: Math.min(q.top - .5, 4.2) })), { h: 2.9, w: 1.35 }); tapestries(root, far, { h: 5, w: 2.2 });
  const g = clumps(M, 46, 6, .8, .12); grass(root, M, g, { lo: 0x5a6a2e, hi: 0xc8c860, h: .3 }); rubble(root, M, 90, 0xcdb898, { kinds: ['wall', 'pillar', 'tower', 'low'] });
  P.lamps.push({ x: 0, z: 0, col: 0xa88cff, i: 1.2, r: 8 });
  return { centre: new THREE.Vector3(0, 8, 0), crystal: 0xb79cff, look: { sunDir: new THREE.Vector3(-30, 13, 20), sunCol: 0xffdf9e, glow: .75, light: 4, mist: .1, mistK: .45, rim: 0xffd8a8, rimK: 1.4 }, fill: .72, sunK: 1.6 };
}

async function libraryTheme(root, scene, M, P) {
  scene.background = new THREE.Color(0x1c1233);
  scene.fog = new THREE.Fog(0x3a2648, 30, 110);
  root.add(new THREE.HemisphereLight(0xe6d4ff, 0x8a5a48, 2.6));
  const key = new THREE.DirectionalLight(0xffd49a, 2.0); key.position.set(18, 30, 12); root.add(key);
  const moon = new THREE.DirectionalLight(0x8fa8ff, 0.6); moon.position.set(-20, 25, -30); root.add(moon);
  reseed(11);
  const T = { floor: marble('#e2d6c4', '#3a5068', { inlay: 'rgba(214,170,84,.75)' }), books: books(), wood: planks('#74452a'), dark: planks('#54321e', 5), plaster: bricks('#8674b4', '#54427c', 6, 2, { crack: .06 }), stone: bricks('#bdb3a6', '#8b8174', 5, 3), col: rockTex('#e4dccf', '#f4efe6', { k: 1.4 }) };
  const mats = { outer: lamb(T.books, 0xe8ddd0), wall: lamb(T.plaster), shelf: lamb(T.books), plat: lamb(T.wood), stair: lamb(T.wood, 0xd8c0a8), parapet: lamb(T.dark, 0xd0b090), pillar: lamb(T.dark), column: lamb(T.col), pedestal: lamb(T.stone, 0x8c84a8), table: lamb(T.wood, 0xb08660) };
  mergeBlocks(root, M, mats, b => b.k === 'crate' ? null : b.k, k => k === 'outer' || k === 'shelf' ? 3 : k === 'column' ? 4 : 3);
  const goldM = lam0({ color: 0xd8a648, emissive: 0x2a1a04 }), oakM = lamb(T.dark, 0xe0b890); trims(root, M, boxGeo, ['wall'], oakM, { plinth: .55, cap: .3 }); trims(root, M, boxGeo, ['column'], goldM, { plinth: .22, out: .1, cap: .24, capOut: .1, min: .3 });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W, 2 * M.D), lam0({ map: T.floor })); fl.userData.noCast = true;
  fl.geometry.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 2 * M.D : 2 * M.W) / 4; }); fl.rotation.x = -Math.PI / 2; root.add(fl);
  // wooden caps on the shelves and tables
  for (const b of M.BLOCKS) if (b.k === 'shelf' || b.k === 'table') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.12, 0.1, b.d + 0.12), new THREE.MeshLambertMaterial({ color: b.k === 'shelf' ? 0x3a2216 : 0x6a4128 })); cap.position.set(b.x, b.y1 + 0.05, b.z); root.add(cap);
  }
  const sx = teamTrims(root, M);
  // vaulted ceiling with beams (out of reach: purely visual)
  const OH = Math.max(...M.BLOCKS.filter(b => b.k === 'outer').map(b => b.y1));
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W + 4, 2 * M.D + 4), new THREE.MeshLambertMaterial({ color: 0x7a5a6a, emissive: 0x1c1024 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = OH + 0.6; root.add(ceil);
  for (let x = -M.W; x <= M.W; x += 4) { const bm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 2 * M.D + 4), new THREE.MeshLambertMaterial({ color: 0x8a5a3a, emissive: 0x140a08 })); bm.position.set(x, OH + 0.3, 0); root.add(bm); }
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
  await loadProps(['kn/lantern'], P.onProgress);
  const { put, fit } = putter(root);
  crates(root, M);
  banners(root, sx, [-12.6, -4.4, 4.4, 12.6], 7.2, 4.2);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.1);
  ceil.userData.noCast = true; root.traverse(o => { if (o.isMesh && o.position.y > OH - .5 && o.geometry.type === 'BoxGeometry') o.userData.noCast = true; });
  const wl = wallSpots(M, ['wall'], { step: 3, min: 2.4, y: 2.5 }); torches(root, P, wl.filter(q => q.n > 1 ? q.i % 2 === 0 : Math.round(q.x + q.z) % 2), { col: 0xffb45a, i: 3.6, r: 9 }); tapestries(root, wl.filter(q => q.n > 1 ? q.i % 2 : !(Math.round(q.x + q.z) % 2)).map(q => Object.assign({}, q, { y: Math.min(q.top - .4, 4.4) })), { h: 3, w: 1.4 });
  for (const b of M.BLOCKS) if (b.k === 'table') P.lamps.push({ x: b.x + b.w / 2 + .5, z: b.z, col: 0xffb050, i: 2.4, r: 6 }, { x: b.x - b.w / 2 - .5, z: b.z, col: 0xffb050, i: 2.4, r: 6 });
  for (const c of cand) if (c.wax % 3 === 0) P.lamps.push({ x: c.x, z: c.z, col: 0xffa84a, i: 1.2, r: 7 });
  if (ped) P.lamps.push({ x: ped.x, z: ped.z + ped.d / 2 + 1, col: 0xb48cff, i: 4, r: 9 }, { x: ped.x, z: ped.z - ped.d / 2 - 1, col: 0xb48cff, i: 4, r: 9 });
  rug(root, -14, 0, 15, 3.4, 'A'); rug(root, 14, 0, 15, 3.4, 'B'); rug(root, 0, -13, 3.4, 13); rug(root, 0, 13, 3.4, 13);
  // fallen books by the shelves
  { const l = []; for (let i = 0; i < 260 && l.length < 60; i++) { const sh = M.BLOCKS.filter(b => b.k === 'shelf'), b = sh[Math.floor(rnd() * sh.length)], x = b.x + (rnd() - .5) * (b.w + 1.4), z = b.z + (rnd() - .5) * (b.d + 1.4); if (freeAt(M, x, z, .16)) l.push({ x, y: .05, z, ry: rnd() * 6, s: .8 + rnd() * .5, c: [0x8f2632, 0x28509a, 0x37813f, 0xb08a2e, 0x5f3590][l.length % 5] }); } inst(root, new THREE.BoxGeometry(.3, .09, .4), lam0({}), l, { noCast: true }); }
  return { look: { glow: 0, mist: .16, mistK: .7, rim: 0xffc890, rimK: 2.4 }, fill: .8, sunK: 1.25, centre: ped ? new THREE.Vector3(ped.x, ped.y1 + 2.2, ped.z) : new THREE.Vector3(0, 5, 0), crystal: 0xc8a8ff,
    update(dt, t) { rings.children.forEach((r, i) => { r.rotation.x += dt * (0.3 + i * 0.2); r.rotation.y += dt * (0.2 + i * 0.15); });
      for (const c of cand) { const y = c.y + Math.sin(t * 0.9 + c.ph) * 0.12; c.f.position.y = y + 0.34; c.f.material.opacity = 0.8 + Math.sin(t * 13 + c.ph) * 0.15; m4.makeTranslation(c.x, y, c.z); wax.setMatrixAt(c.wax, m4); }
      wax.instanceMatrix.needsUpdate = true; } };
}

async function harborTheme(root, scene, M, P) {
  sky(root, scene, [[0, '#0b1440'], [.45, '#1f3a86'], [.75, '#4a5fae'], [1, '#8a7cc0']], { clouds: { col: '#b8c8ff', shade: '#31407e', cover: .46, y0: .2, y1: .97, op: .8, seed: 8 } });
  scene.fog = new THREE.Fog(0x4d5a9c, 45, 190);
  root.add(new THREE.HemisphereLight(0xaabfff, 0x5a4a78, 2.7));
  const moonL = new THREE.DirectionalLight(0xc4d6ff, 2.1); moonL.position.set(30, 45, -40); root.add(moonL);
  const warm = new THREE.DirectionalLight(0xffa860, 0.35); warm.position.set(-20, 10, 30); root.add(warm);
  reseed(23);
  const T = { dock: planks('#9a7450', 6), wood: planks('#7a5236'), hull: planks('#6a4630', 5), shed: planks('#a8503a', 7), quay: bricks('#74829c', '#424c62', 6, 3), stone: bricks('#8f97ac', '#545c70', 6, 3), water: water('#12407c', '#8fd0ff') };
  const mats = { outer: lamb(T.quay), wall: lamb(T.stone), dock: lamb(T.dock), stair: lamb(T.dock, 0xd8c0a8), hull: lamb(T.hull), rail: lamb(T.wood, 0xc09070), cabin: lamb(T.wood, 0xd8b088), mast: lamb(T.wood), shed: lamb(T.shed), plat: lamb(T.dock), pillar: lamb(T.wood), parapet: lamb(T.wood, 0xc09070) };
  mergeBlocks(root, M, mats, b => b.k === 'crate' || b.k === 'barrel' ? null : b.k, k => k === 'outer' ? 4.4 : k === 'shed' ? 3.4 : 3.2);
  trims(root, M, boxGeo, ['wall'], lamb(T.stone, 0xe0e6ff)); trims(root, M, boxGeo, ['shed'], lamb(T.wood, 0xe8c8a0), { min: 2.5, plinth: .3, cap: .3, capOut: .18 }); trims(root, M, boxGeo, ['outer'], lamb(T.stone), { cap: 0, plinth: .7, out: .12 });
  // the sea: canal water inside, open sea around (scrolling ripples)
  const wy = M.BASE + 0.35;
  const wmat = new THREE.MeshLambertMaterial({ map: T.water, color: 0xb8d8ff, emissive: 0x0a2a5a, transparent: true, opacity: 0.9 });
  T.water.repeat.set(54, 54);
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
  await loadProps(['deco/barrel', 'kn/lantern'], P.onProgress);
  const { put, fit } = putter(root);
  crates(root, M, [['#a8703c', '#3a4254'], ['#6f7f94', '#2c3446', '#8fe0ff']]); for (const b of M.BLOCKS) if (b.k === 'barrel') fit('deco/barrel', b);
  banners(root, sx, [-12.6, -4.4, 4.4, 12.6], 6.6, 3.8);
  // lanterns along the quays, each with a warm halo
  const halos = [];
  for (const s of [-1, 1]) for (const z of [-21, -10.5, 10.5, 21]) { put('kn/lantern', s * 6.4, 0, z, 1.1); const h = glowSprite(0xffa040, 2.6, 0.6); h.position.set(s * 6.4, 1.9, z); root.add(h); halos.push(h); }
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.1);
  for (const s of [-1, 1]) { for (const z of [-21, -10.5, 10.5, 21]) P.lamps.push({ x: s * 6.4, z, col: 0xff9a40, i: 3.6, r: 9.5 }); for (const z of [-18, -6, 6, 18]) P.lamps.push({ x: s * (sx + 1.3), z, col: 0xffa850, i: 2, r: 6.5 }); }
  const hs = wallSpots(M, ['wall', 'shed', 'outer'], { step: 9, min: 3, y: 2.5 }); torches(root, P, hs.filter((q, i) => i % 2 === 0), { col: 0xff8f38, i: 3.4, r: 10 });
  { const l = []; for (const c of clumps(M, 26, 1, .1, .5, (x, z) => M.groundAt(x, z, .4) > -.2)) l.push({ x: c.x, y: .07, z: c.z, ry: rnd() * 6, s: .8 + rnd() * .5 }); const coil = new THREE.TorusGeometry(.3, .07, 6, 16); coil.rotateX(Math.PI / 2); inst(root, coil, lam0({ color: 0xc8a878 }), l, { noCast: true }); }
  if (mast) { P.lamps.push({ x: 0, z: -5, col: 0xffb060, i: 2.6, r: 8 }); const l = glowSprite(0xffc070, 3, 0.7); l.position.set(0, 3.2, -5.8); root.add(l); halos.push(l); }
  return { look: { sunDir: new THREE.Vector3(60, 81, -150), sunCol: 0xc8d4ff, glow: .55, mist: .34, mistK: .55, base: M.BASE, rim: 0x9fc0ff, rimK: 3 }, fill: .82, sunK: 1.3, centre: mast ? new THREE.Vector3(mast.x, mast.y1 + 0.9, mast.z) : new THREE.Vector3(0, 8, 0), crystal: 0x7fdcff, small: true,
    update(dt, t) {
      T.water.offset.x = t * 0.012; T.water.offset.y = Math.sin(t * 0.3) * 0.02; sea.position.y = wy + Math.sin(t * 0.8) * 0.03;
      if (beacon) beacon.material.opacity = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.4));
      for (const [i, h] of halos.entries()) h.material.opacity = 0.5 + Math.sin(t * 9 + i * 1.7) * 0.08;
      if (sail) { const p = sail.geometry.attributes.position, b = sail.userData.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1]; p.setZ(i, Math.sin(t * 1.4 + x * 0.6 + y * 0.3) * 0.18 + (1 - Math.abs(x) / 3) * 0.55); } p.needsUpdate = true; }
    } };
}


/* =================== shared pieces for the forest / nature maps =================== */
const lam0 = (o) => new THREE.MeshLambertMaterial(o.map && o.map.userData.n ? Object.assign({ normalMap: o.map.userData.n }, o) : o);
// a mesh dropped into the arena, frozen in place
function addM(root, geo, mat, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(sx, sy, sz); m.updateMatrix(); m.matrixAutoUpdate = false; root.add(m); return m; }
// models from José Saavedra: cheaper Lambert materials (they are lit by our sun/moon lights)
function lambertize(o, side = THREE.DoubleSide) { const seen = new Map(); o.traverse(m => { if (m.isMesh) { const s = m.material; if (!seen.has(s)) seen.set(s, new THREE.MeshLambertMaterial({ map: s.map || null, color: s.color, vertexColors: s.vertexColors, transparent: s.transparent, alphaTest: s.alphaTest || (s.transparent ? 0.5 : 0), side, emissive: s.emissiveMap ? 0 : s.emissive || 0 })); m.material = seen.get(s); } }); return o; }
function groundPlane(root, M, tex, tile = 4, outerCol, outerR = 170) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * M.W, 2 * M.D), lam0({ map: tex }));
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
  return mergeGeometries(parts.map(([g, c]) => { g = g.index ? g.toNonIndexed() : g; const col = new THREE.Color(c); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { const k = 0.85 + Math.random() * 0.3; a[i] = col.r * k; a[i + 1] = col.g * k; a[i + 2] = col.b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; }));
}
function pineGeo(trunkCol, leafCol, snow) {
  const out = []; const add = (g, f) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = f(p.getX(i), p.getY(i), p.getZ(i)); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); out.push(g); };
  const T = new THREE.Color(trunkCol), L = new THREE.Color(leafCol), D = L.clone().multiplyScalar(.45), S = snow ? new THREE.Color(snow) : L.clone().multiplyScalar(1.4); const t = new THREE.CylinderGeometry(0.2, 0.32, 2.2, 7); t.translate(0, 1.1, 0); add(t, () => T);
  for (let i = 0; i < 5; i++) { const r = 2.25 - i * .4, h = 1.9 - i * .1, y = 1.5 + i * 1.12, n = 9, v = [], tip = [0, y + h, 0]; for (let k = 0; k < n; k++) { const a0 = (k + i * .5) / n * 6.283, a1 = (k + .5 + i * .5) / n * 6.283, a2 = (k + 1 + i * .5) / n * 6.283, P = (a, q, yy) => [Math.cos(a) * q, yy, Math.sin(a) * q], o0 = P(a0, r * .72, y + .28), o1 = P(a1, r, y - .12), o2 = P(a2, r * .72, y + .28), c = [0, y + .3, 0]; const m0 = P(a0, r * .36, y + h * .56), m1 = P(a1, r * .5, y + h * .44), m2 = P(a2, r * .36, y + h * .56); v.push(...tip, ...m1, ...m0, ...tip, ...m2, ...m1, ...m0, ...o1, ...o0, ...m0, ...m1, ...o1, ...m1, ...m2, ...o1, ...m2, ...o2, ...o1, ...c, ...o0, ...o1, ...c, ...o1, ...o2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(v.length), 3)); add(g, (x, yy, z) => { const k = (yy - y) / h; return k > .4 ? S : k < 0 ? L.clone().lerp(S, snow ? .25 : 0) : k < .2 ? L : D; }); }
  return mergeGeometries(out);
}
function deadTreeGeo(col) {
  const parts = []; const t = new THREE.CylinderGeometry(0.22, 0.45, 6, 6); t.translate(0, 3, 0); parts.push(t);
  for (const [y, a, l] of [[3.5, 0.9, 2.2], [4.6, -1.1, 1.8], [5.4, 2.4, 1.6], [2.6, -2.6, 1.4]]) { const b = new THREE.CylinderGeometry(0.06, 0.16, l, 5); b.translate(0, l / 2, 0); b.rotateZ(0.9); b.rotateY(a); b.translate(0, y, 0); parts.push(b); }
  const g = mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p)); g.deleteAttribute('uv'); const c = new THREE.Color(col); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { const q = (.75 + Math.min(1, g.attributes.position.getY(i / 3) / 7) * .7) * (.85 + ((i * 7919) % 100) / 330); a[i] = c.r * q; a[i + 1] = c.g * q; a[i + 2] = c.b * q; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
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
  sky(root, scene, [[0, '#2f7fd8'], [.45, '#7cc4f0'], [.8, '#d6efe0'], [1, '#fff0c0']], { sun: { dir: new THREE.Vector3(25, 26, 18), col: '#fff0b8', size: 8, halo: 190 }, clouds: { col: '#ffffff', shade: '#a8c4e4', cover: .5, y0: .18, y1: .96, seed: 6 } });
  scene.fog = new THREE.Fog(0xcdeccd, 50, 170);
  root.add(new THREE.HemisphereLight(0xe8f6ff, 0x7a9a4a, 2.2));
  const sun = new THREE.DirectionalLight(0xffeab8, 2.3); sun.position.set(25, 40, 18); root.add(sun);
  reseed(41);
  const T = { grass: groundTex('#6aa642', 'rgba(170,214,90,.4)', ['#4e8f34', '#86c450', '#5fa03c', '#a2d45c'], 1500, { flowers: 26, stones: 10 }), hedge: leafTex('#4c9238', '#9ad452'), bark: barkTex('#8a5f3c'), wood: planks('#b07c48'), deck: planks('#c08a52', 6), rock: rockTex('#8c9a90', '#b4c2ac'), leaf: leafTex('#58a03c', '#b4e25c') };
  const mats = { outer: lamb(T.hedge, 0xcfe8c0), wall: lamb(T.hedge), stair: lamb(T.wood), plat: lamb(T.deck), hut: lamb(T.wood, 0xe8c89a) };
  mergeBlocks(root, M, mats, b => ['outer', 'wall', 'stair', 'plat', 'hut'].includes(b.k) ? b.k : null, k => k === 'outer' ? 5 : 3);
  groundPlane(root, M, T.grass, 7, 0x6aa040);
  const sx = teamTrims(root, M, 3.8);
  const barkM = lam0({ map: T.bark }), ringTop = lam0({ map: canvasTex(512, (g, S) => { g.fillStyle = '#d2a56c'; g.fillRect(0, 0, S, S); for (let r = S * .7; r > 4; r -= 5 + rnd() * 9) { g.strokeStyle = `rgba(110,62,28,${.18 + rnd() * .34})`; g.lineWidth = 1.5 + rnd() * 3.5; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283, q = r * (1 + Math.sin(a * 3 + r * .02) * .025 + Math.sin(a * 7) * .008); g.lineTo(S / 2 + Math.cos(a) * q, S / 2 + Math.sin(a) * q); } g.stroke(); } g.strokeStyle = 'rgba(80,40,18,.55)'; for (let i = 0; i < 9; i++) { const a = rnd() * 6.283; g.lineWidth = 2 + rnd() * 3; g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * S * .5, S / 2 + Math.sin(a) * S * .5); g.lineTo(S / 2 + Math.cos(a + .06) * S * (.15 + rnd() * .2), S / 2 + Math.sin(a + .06) * S * .25); g.stroke(); } }) }), rockM = lam0({ map: T.rock, flatShading: true }), leafM = lam0({ map: T.leaf }), roofM = lam0({ color: 0x7a5a9a, flatShading: true });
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
  await loadProps(['jose/elf', 'kn/lantern'], P.onProgress);
  const { put, fit } = putter(root);
  put('jose/elf', 0, 0, -M.D - 17, 2.3, Math.PI);
  crates(root, M);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.1);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) P.lamps.push({ x: s * (sx + 1.3), z, col: 0xffc060, i: 1.4, r: 6 });
  { const g = clumps(M, 130, 9, 1.5, .2); grass(root, M, g, { h: .42 }); flowers(root, clumps(M, 34, 5, 1.1, .25), [0xffffff, 0xffd84a, 0xff8ac0, 0xb89aff]); mushlets(root, P, clumps(M, 10, 4, .8, .3), 0x7dffb0, { light: 1.6 });
    rubble(root, M, 40, 0x9aa89a, { kinds: ['wall', 'outer', 'stump', 'trunk', 'rock'] }); shafts(root, [[-9, -7, 3, 18], [10, 5, 3.4, 20], [-4, 13, 2.6, 17], [16, -13, 3, 19], [-18, 9, 3, 18], [3, -14, 2.4, 16]], 0xfff2c0, .075, -.5); }
  const fl = motes(root, 70, 0xfff2a0, [M.W, 0.6, 5, M.D], 0.35);
  return { look: { sunDir: new THREE.Vector3(25, 26, 18), sunCol: 0xfff6cc, glow: .7, mist: .12, mistK: .4, rim: 0xfff0c0, rimK: 1.4 }, fill: .72, sunK: 1.5, centre: new THREE.Vector3(0, 6.2, 0), crystal: 0x9cff9c, update(dt, t) { fl.update(t); } };
}

/* =================== MAP · HAUNTED HOLLOW =================== */
async function hollowTheme(root, scene, M, P) {
  sky(root, scene, [[0, '#1a0f3c'], [.4, '#43246e'], [.72, '#8a4482'], [1, '#e08a6a']], { stars: 420, clouds: { col: '#c89ad8', shade: '#3c2260', cover: .5, y0: .15, y1: .98, op: .85, seed: 12 } });
  scene.fog = new THREE.Fog(0x7a4a7c, 34, 150);
  root.add(new THREE.HemisphereLight(0xc6b4ff, 0x6a4a5a, 2.8));
  const moonL = new THREE.DirectionalLight(0xc0ccff, 2.1); moonL.position.set(-25, 40, -30); root.add(moonL);
  const warm = new THREE.DirectionalLight(0xff9a50, 0.3); warm.position.set(10, 8, 30); root.add(warm);
  reseed(53);
  const T = { dirt: groundTex('#5e5a44', 'rgba(110,130,60,.4)', ['#3f5030', '#6e6a42', '#584636', '#7e8a48'], 1100, { stones: 34, stoneCol: '#7c7688' }), stone: bricks('#7a7494', '#443e5a', 6, 3, { moss: '#5a7a3e' }), wood: planks('#7e5a42'), old: planks('#75604c', 7), crypt: bricks('#8a86a4', '#4c4864', 5, 2) };
  const mats = { outer: lamb(T.stone, 0x9a92a8), wall: lamb(T.stone), stair: lamb(T.wood), plat: lamb(T.wood), rail: lamb(T.old), porch: lamb(T.old), crypt: lamb(T.crypt), well: lamb(T.crypt, 0xbab0c0) };
  mergeBlocks(root, M, mats, b => ['outer', 'wall', 'stair', 'plat', 'rail', 'porch', 'crypt', 'well'].includes(b.k) ? b.k : null, k => k === 'outer' ? 4.4 : 3.2);
  trims(root, M, boxGeo, ['wall', 'crypt'], lamb(T.crypt, 0xd8d0f0)); trims(root, M, boxGeo, ['outer'], lamb(T.crypt, 0xb8b0d0), { cap: 0, plinth: .7, out: .12 });
  groundPlane(root, M, T.dirt, 6.5, 0x3a3038);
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
    if (b.k === 'tree') addM(root, deadTreeGeo(0x5a4650), deadM, b.x, 0, b.z, rnd() * 6, 1.2, 1.3, 1.2);
    if (b.k === 'crypt') { const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.75, 1.6, 4), lam0({ color: 0x3a3848, flatShading: true })); r.position.set(b.x, b.y1 + 0.8, b.z); r.rotation.y = Math.PI / 4; root.add(r);
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), new THREE.MeshBasicMaterial({ color: 0x8a6aff })); d.position.set(b.x, 1.1, b.z + b.d / 2 + 0.02); root.add(d); const h = glowSprite(0x9a7aff, 4, 0.5); h.position.set(b.x, 1.3, b.z + b.d / 2 + 0.4); root.add(h); }
    if (b.k === 'well') { const rf = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.9, 4), lam0({ color: 0x4a3028, flatShading: true })); rf.position.set(b.x, 2.6, b.z); rf.rotation.y = Math.PI / 4; root.add(rf); for (const s of [-1, 1]) addM(root, new THREE.BoxGeometry(0.15, 1.6, 0.15), fenceM, b.x + s * 0.8, 1.8, b.z); }
  }
  // the woods: dead trees all around, the moon, wandering ghosts
  treeRing(root, deadTreeGeo(0x352a40), vcol(), 80, 42, 90, 1.4, 2.6);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(8, 32), new THREE.MeshBasicMaterial({ color: 0xfff4d8, fog: false })); moon.position.set(-50, 70, -140); moon.lookAt(0, 0, 0); root.add(moon);
  const mh = glowSprite(0xffe6b0, 55, 0.45); mh.material.fog = false; mh.position.copy(moon.position); root.add(mh);
  const ghostT = canvasTex(128, g => { const gr = g.createRadialGradient(64, 50, 4, 64, 60, 60); gr.addColorStop(0, 'rgba(230,240,255,.95)'); gr.addColorStop(.6, 'rgba(180,200,255,.35)'); gr.addColorStop(1, 'rgba(160,180,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(30,20,60,.8)'; g.beginPath(); g.ellipse(50, 50, 6, 9, 0, 0, 7); g.ellipse(78, 50, 6, 9, 0, 0, 7); g.fill(); });
  const ghosts = [0, 1, 2, 3].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ghostT, transparent: true, opacity: 0.7, depthWrite: false })); s.scale.set(1.8, 2.2, 1); root.add(s); return { s, r: 9 + i * 2.5, ph: i * 1.6, sp: 0.18 + i * 0.05 }; });
  await loadProps(['jose/cabin', 'kn/lantern'], P.onProgress);
  const { put } = putter(root); crates(root, M, [['#8a6a4a', '#3a3448'], ['#6a4a6a', '#2c2438', '#ff9a40']]);
  const cab = M.BLOCKS.find(b => b.k === 'cabin');
  if (cab) { const o = put('jose/cabin', cab.x, 0, cab.z + 0.3, 0.7, 0); if (!o) addM(root, new THREE.BoxGeometry(cab.w, cab.y1, cab.d), lam0({ color: 0x4a3a5a }), cab.x, cab.y1 / 2, cab.z);
    for (const [dx, y] of [[-2.5, 2.2], [2.5, 2.2], [0, 5.6]]) { const h = glowSprite(0xffc060, 3.2, 0.55); h.position.set(cab.x + dx, y, cab.z + cab.d / 2 + 0.4); root.add(h); halos.push(h); } }
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) { put('kn/lantern', s * (sx + 1.1), 0, z, 1.1); const h = glowSprite(0xff9a40, 2.4, 0.5); h.position.set(s * (sx + 1.1), 1.9, z); root.add(h); halos.push(h); }
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) P.lamps.push({ x: s * (sx + 1.3), z, col: 0xff9a40, i: 2.4, r: 7 });
  for (const b of M.BLOCKS) { if (b.k === 'pumpkin') P.lamps.push({ x: b.x, z: b.z + (b.z > 0 ? -.9 : .9), col: 0xff8a20, i: 3.2, r: 5.5 }); if (b.k === 'crypt') P.lamps.push({ x: b.x, z: b.z + b.d / 2 + 1, col: 0x9a6aff, i: 5, r: 8 }); }
  if (cab) for (const dx of [-2.5, 2.5]) P.lamps.push({ x: cab.x + dx, z: cab.z + cab.d / 2 + 1, col: 0xffb050, i: 3.6, r: 9 });
  torches(root, P, wallSpots(M, ['outer'], { step: 11, min: 6, y: 2.6 }), { col: 0x8f7aff, i: 3.2, r: 9 });
  { const g = clumps(M, 90, 8, 1.4, .2); grass(root, M, g, { lo: 0x3a4028, hi: 0xa8a860, h: .4 }); mushlets(root, P, clumps(M, 16, 5, .9, .3), 0xb070ff, { light: 2.2 }); rubble(root, M, 70, 0x8a86a0, { kinds: ['wall', 'outer', 'crypt', 'cabin'] }); }
  const wisps = motes(root, 40, 0x9affc8, [M.W, 0.5, 4, M.D], 0.3, 0.8);
  return { look: { sunDir: new THREE.Vector3(-50, 76, -140), sunCol: 0xffd8c0, glow: .5, mist: .5, mistK: .75, rim: 0xc8b0ff, rimK: 3 }, fill: .82, sunK: 1.3, centre: new THREE.Vector3(0, 10.5, -3), crystal: 0x9a7aff,
    update(dt, t) { wisps.update(t); for (const [i, h] of halos.entries()) h.material.opacity = 0.45 + Math.sin(t * 7 + i * 1.3) * 0.1;
      for (const g of ghosts) { const a = t * g.sp + g.ph; g.s.position.set(Math.cos(a) * g.r * 1.4, 2.4 + Math.sin(t * 1.3 + g.ph) * 0.6, -3 + Math.sin(a) * g.r * 0.9); g.s.material.opacity = 0.35 + Math.sin(t * 0.7 + g.ph) * 0.3; } } };
}

/* =================== MAP · MOSS SHRINE =================== */
async function shrineTheme(root, scene, M, P) {
  sky(root, scene, [[0, '#1f6f86'], [.45, '#5cb4b0'], [.8, '#c8e6c0'], [1, '#fbf0bc']], { sun: { dir: new THREE.Vector3(-20, 24, 10), col: '#fff2b0', size: 7, halo: 220 }, clouds: { col: '#fbffee', shade: '#7cb0aa', cover: .5, y0: .15, y1: .97, op: .8, seed: 14 } });
  scene.fog = new THREE.Fog(0xb4dcc4, 34, 145);
  root.add(new THREE.HemisphereLight(0xe0fff2, 0x5a7a4a, 2.2));
  const sun = new THREE.DirectionalLight(0xffeeb8, 2.2); sun.position.set(-20, 45, 10); root.add(sun);
  reseed(67);
  const T = { moss: groundTex('#5a9248', 'rgba(150,205,90,.4)', ['#3f7836', '#78b450', '#4c8a3e', '#96c85a'], 1400, { stones: 24, flowers: 12, flowerCols: ['#ffffff', '#d8f0ff', '#ffe89a'] }), stone: bricks('#a2aa9a', '#5c665a', 5, 3, { moss: '#5f9440' }), mossy: bricks('#8d9c7e', '#4c5a46', 6, 3, { moss: '#5a9038' }), slab: flagstones('#b0b8a6', '#667060', { moss: '#5f9440' }), wood: planks('#7e6044') };
  const mats = { outer: lamb(T.mossy, 0xc0d0b0), wall: lamb(T.mossy), stair: lamb(T.slab), plat: lamb(T.slab), ruin: lamb(T.stone), dais: lamb(T.slab, 0xd8e0d0), low: lamb(T.stone, 0xb0c0a0) };
  mergeBlocks(root, M, mats, b => ['outer', 'wall', 'stair', 'plat', 'ruin', 'dais', 'low'].includes(b.k) ? b.k : null, k => k === 'outer' ? 4.6 : 3.6);
  trims(root, M, boxGeo, ['wall', 'ruin'], lamb(T.slab, 0xeef4e0)); trims(root, M, boxGeo, ['outer'], lamb(T.slab), { cap: 0, plinth: .8, out: .14 });
  groundPlane(root, M, T.moss, 7, 0x4f8a3c);
  const sx = teamTrims(root, M, 4.6);
  const colM = lam0({ map: rockTex('#cdd2c0', '#e8ecdc', { k: 2 }) }), capM = lam0({ color: 0x5a8a3a, flatShading: true }), rockM = lam0({ map: T.stone, color: 0xb8c4b0, flatShading: true });
  for (const b of M.BLOCKS) {
    if (b.k === 'column') { addM(root, cylIn(b, 10, 0.95, 0.9), colM, b.x, b.y0, b.z); addM(root, new THREE.BoxGeometry(b.w * 1.2, 0.3, b.d * 1.2), colM, b.x, b.y1 - 0.15, b.z); if (b.y1 - b.y0 > 3) addM(root, new THREE.IcosahedronGeometry(0.55, 0), capM, b.x + 0.2, b.y1 + 0.1, b.z, 0, 1.1, 0.5, 1.1); }
    if (b.k === 'rock') addM(root, new THREE.DodecahedronGeometry(0.62, 0), rockM, b.x, b.y0 + (b.y1 - b.y0) * 0.45, b.z, b.x * 0.7, b.w, (b.y1 - b.y0) * 1.15, b.d);
  }
  // ivy on the ruins, a ring of runes on the dais, light shafts
  const rune = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.65, 48), new THREE.MeshBasicMaterial({ color: 0x9affd0, transparent: true, opacity: 0.55, depthWrite: false })); rune.rotation.x = -Math.PI / 2; rune.position.set(M.ZONE.x, M.ZONE.y + 0.02, M.ZONE.z); root.add(rune);
  shafts(root, [[-8, -6, 3, 22], [9, 4, 3, 22], [-3, 12, 3, 20], [14, -12, 3, 22], [-16, 10, 3, 22], [20, 9, 3, 20]], 0xfff6c8, .08, .42);
  treeRing(root, roundTreeGeo(0x3a2a1e, 0x2f6a3a), vcol(), 70, 44, 95, 2, 3.6);
  await loadProps(['jose/statue', 'kn/lantern'], P.onProgress);
  const { put, fit } = putter(root);
  put('jose/statue', 0, -0.2, -M.D - 16, 0.3, 0);
  crates(root, M);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) put('kn/lantern', s * (sx + 1.1), 0, z, 1.1);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) P.lamps.push({ x: s * (sx + 1.3), z, col: 0xffc870, i: 1.6, r: 6 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; P.lamps.push({ x: M.ZONE.x + Math.cos(a) * 3.4, z: M.ZONE.z + Math.sin(a) * 3.4, col: 0x70ffc8, i: 1.2, r: 5 }); }
  { const w = wallSpots(M, ['outer', 'wall', 'ruin'], { step: 4.2, min: 1.6, y: 1.4, gap: 1.6 }); ivy(root, w.filter((q, i) => i % 3 !== 1), { h: 3.6, w: 2.8, flower: '#f4f0ff' }); torches(root, P, wallSpots(M, ['wall', 'outer'], { step: 13, min: 5, y: 2.7 }), { col: 0x6affd0, i: 2.4, r: 8 });
    const g = clumps(M, 130, 9, 1.5, .2); grass(root, M, g, { lo: 0x2f6634, hi: 0xa0dc60, h: .42 }); flowers(root, clumps(M, 26, 5, 1.1, .25), [0xffffff, 0xd8ecff, 0xfff0a0]); rubble(root, M, 110, 0xb0b8a4, { kinds: ['wall', 'outer', 'ruin', 'dais'], s: .26 }); }
  const spirits = motes(root, 60, 0xb8ffd8, [M.W, 0.8, 7, M.D], 0.3);
  return { look: { sunDir: new THREE.Vector3(-20, 24, 10), sunCol: 0xfff8d0, glow: .75, mist: .3, mistK: .6, rim: 0xe8ffd0, rimK: 1.4 }, fill: .74, sunK: 1.5, centre: new THREE.Vector3(0, 6.5, 0), crystal: 0x9affd0, update(dt, t) { spirits.update(t); rune.rotation.z += dt * 0.3; rune.material.opacity = 0.4 + Math.sin(t * 2) * 0.15; } };
}

/* =================== MAP · MUSHROOM HOLLOW =================== */
async function mushroomTheme(root, scene, M, P) {
  // tiny wizards in a garden. Each side has its own look: the Order's half (west) is a sunny meadow with daisies and a
  // porcelain teacup room; the Coven's half (east) is a dusky patch of glowing violet mushrooms with the flowerpot room.
  sky(root, scene, [[0, '#3a5cc0'], [.4, '#9a8ad0'], [.72, '#f0a8b8'], [1, '#ffe2b0']], { sun: { dir: new THREE.Vector3(-30, 22, 18), col: '#ffe0a0', size: 9, halo: 220 }, clouds: { col: '#fff0e4', shade: '#a888c4', cover: .52, y0: .14, y1: .97, seed: 17 } });
  scene.fog = new THREE.Fog(0xf0c4b8, 58, 210);
  root.add(new THREE.HemisphereLight(0xf0e8ff, 0x8a7a4a, 2.3));
  const sun = new THREE.DirectionalLight(0xffe0a8, 2.2); sun.position.set(-30, 38, 18); root.add(sun);
  
  reseed(79);
  const T = { soil: groundTex('#7c7a40', 'rgba(140,180,70,.45)', ['#5c8232', '#9a8448', '#6e9a3c', '#a8b858'], 1300, { stones: 26, stoneCol: '#a89880', flowers: 10 }), blade: leafTex('#5fa83c', '#aade58'), fungus: planks('#e0a868', 4),
    rootA: barkTex('#a07a4c'), rootB: barkTex('#76568a'),
    porcelain: canvasTex(256, (g, S) => { g.fillStyle = '#f6f3ee'; g.fillRect(0, 0, S, S); g.strokeStyle = '#4a78c0'; g.lineWidth = 3; for (const r of [70, 110]) { g.beginPath(); g.arc(S / 2, S / 2, r, 0, 7); g.stroke(); } g.fillStyle = '#4a78c0'; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.beginPath(); g.ellipse(S / 2 + Math.cos(a) * 90, S / 2 + Math.sin(a) * 90, 8, 3.5, a, 0, 7); g.fill(); } }),
    clay: canvasTex(256, (g, S) => { g.fillStyle = '#b8603a'; g.fillRect(0, 0, S, S); for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(${rnd() < .5 ? '90,40,20' : '230,150,110'},${.1 + rnd() * .15})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 2 + rnd() * 5); } g.fillStyle = 'rgba(60,30,20,.35)'; for (let y = 0; y < S; y += 64) g.fillRect(0, y, S, 5); }) };
  const mats = { outer: lamb(T.blade, 0xd0f0b0), rockA: lamb(T.rootA), rockB: lamb(T.rootB, 0xd8c8e8), stair: lamb(T.fungus, 0xffd8a0), porcelain: lamb(T.porcelain), clay: lamb(T.clay) };
  mergeBlocks(root, M, mats, b => b.k === 'rock' ? (b.x < 0 ? 'rockA' : 'rockB') : b.k === 'plat' ? (b.z < 0 ? 'porcelain' : 'clay') : ['outer', 'stair'].includes(b.k) ? b.k : null, k => k === 'outer' ? 6 : k === 'porcelain' ? 8 : 4.4);
  groundPlane(root, M, T.soil, 7, 0x6e8a3a);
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
  { const east = (x) => x > 4, west = (x) => x < 4; grass(root, M, clumps(M, 130, 9, 1.8, .2, west), { h: .55 }); grass(root, M, clumps(M, 100, 8, 1.7, .2, east), { lo: 0x3a3060, hi: 0x9a7ad8, h: .5 });
    flowers(root, clumps(M, 34, 5, 1.3, .25, west), [0xffffff, 0xffe04a, 0xff9ac8], { h: .5 }); mushlets(root, P, clumps(M, 24, 5, 1, .3, east), 0xb060ff, { light: 2.6 }); mushlets(root, P, clumps(M, 8, 4, .9, .3, west), 0xffa040, { light: 1.6 });
    rubble(root, M, 120, 0xa89a80, { s: .3 }); for (const q of M.PADS || []) P.lamps.push({ x: q.x, z: q.z, col: q.x < 0 ? 0x7fe8ff : 0xd9a2ff, i: 3.4, r: 6.5 });
    for (const [s, col] of [[-1, TEAMCOL.A], [1, TEAMCOL.B]]) for (const z of [-10, 10]) P.lamps.push({ x: s * 44, z, col, i: 2.6, r: 8 }); }
  const pollen = motes(root, 70, 0xfff0b0, [M.W * 0.5, 0.5, 9, M.D], 0.25, 0.85), spores = motes(root, 50, 0xc890ff, [M.W * 0.5, 0.5, 8, M.D], 0.25, 0.8);
  pollen.pts.position.x = -M.W * 0.5; spores.pts.position.x = M.W * 0.5;
  await loadProps(['jose/mush', 'jose/maya', 'jose/espen'], P.onProgress);
  const { put } = putter(root);
  put('jose/mush', 0, 0, -M.D - 30, 0.085, 0);
  put('jose/maya', -62, 0, M.D + 40, 0.095, Math.PI + 0.5); put('jose/espen', 62, 0, M.D + 40, 0.095, Math.PI - 0.5);
  return { look: { sunDir: new THREE.Vector3(-30, 22, 18), sunCol: 0xffecb8, glow: .7, mist: .14, mistK: .4, rim: 0xffe0c8, rimK: 1.5 }, fill: .74, sunK: 1.5, centre: new THREE.Vector3(0, 8.6, 0), crystal: 0xffb0e0, update(dt, t) { pollen.update(t); spores.update(t);
    for (const [i, c] of curtains.entries()) c.rotation.x = Math.sin(t * 1.3 + i) * 0.04;
    for (const [i, r] of rings.entries()) { const k = 0.5 + 0.5 * Math.sin(t * 3 + i); r.disc.material.opacity = 0.3 + 0.3 * k; r.sp.material.opacity = 0.45 + 0.35 * k; }
    for (const [i, g] of sprites.entries()) g.material.opacity = 0.4 + 0.2 * Math.sin(t * 1.7 + i); } };
}

/* =================== MAP · FROSTSPIRE =================== */
async function frostTheme(root, scene, M, P) {
  sky(root, scene, [[0, '#0c1c50'], [.45, '#22508e'], [.78, '#5c98c0'], [1, '#c4d8e4']], { stars: 300, clouds: { col: '#d8ecff', shade: '#4470a4', cover: .42, y0: .3, y1: .98, op: .7, seed: 19 } });
  scene.fog = new THREE.Fog(0x7fa8c8, 40, 165);
  root.add(new THREE.HemisphereLight(0xc8dcff, 0x6a84ae, 2.0));
  const moonL = new THREE.DirectionalLight(0xdcebff, 1.6); moonL.position.set(30, 40, -25); root.add(moonL);
  const aur = new THREE.DirectionalLight(0x7affc8, 0.35); aur.position.set(0, 30, -40); root.add(aur);
  reseed(97);
  const T = { snow: groundTex('#c8d8ea', 'rgba(255,255,255,.5)', ['#c4d6ea', '#ffffff', '#b4c8e0', '#e8f2fc'], 420, { stones: 12, stoneCol: '#8c9cb4', len: 7, k: 4 }), rock: bricks('#8492b0', '#4c5876', 5, 3), cliff: rockTex('#7f94b8', '#c4d8f0'), wood: planks('#7a5c44') };
  const mats = { outer: lamb(T.cliff, 0xe0ecff), wall: lamb(T.rock, 0xd8e4f4), stair: lamb(T.rock, 0xe8f0ff), plat: lamb(T.cliff), snowwall: lamb(T.snow), pillar: lamb(T.rock), ruin: lamb(T.rock, 0xc8d4e8), snow: lamb(T.snow) };
  mergeBlocks(root, M, mats, b => ['outer', 'wall', 'stair', 'plat', 'snowwall', 'pillar', 'ruin', 'snow'].includes(b.k) ? b.k : null, k => k === 'outer' ? 5 : 3.4);
  trims(root, M, boxGeo, ['wall', 'ruin', 'pillar'], lamb(T.rock, 0xf0f6ff), { cap: 0 });
  groundPlane(root, M, T.snow, 8, 0xc8d8e8);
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
  }
  // the frozen pond
  const pond = new THREE.Mesh(new THREE.CircleGeometry(M.ZONE.r + 1.2, 40), lam0({ map: canvasTex(512, (g, S) => { const v = g.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, S / 2); v.addColorStop(0, '#3f8fc8'); v.addColorStop(.7, '#6fb8e0'); v.addColorStop(1, '#c4e6f6'); g.fillStyle = v; g.fillRect(0, 0, S, S); for (let i = 0; i < 26; i++) { let x = S / 2 + (rnd() - .5) * S * .7, y = S / 2 + (rnd() - .5) * S * .7, a = rnd() * 6.283; g.strokeStyle = `rgba(240,252,255,${.25 + rnd() * .5})`; g.lineWidth = .8 + rnd() * 2.4; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 7; s++) { a += (rnd() - .5) * 1.1; x += Math.cos(a) * 34; y += Math.sin(a) * 34; g.lineTo(x, y); } g.stroke(); } for (let i = 0; i < 40; i++) { const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 50, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.14)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }), emissive: 0x06182c })); pond.rotation.x = -Math.PI / 2; pond.position.set(M.ZONE.x, 0.02, M.ZONE.z); root.add(pond);
  treeRing(root, pine, pineM, 90, 42, 95, 1.6, 3);
  // aurora: two waving ribbons of light
  const aurT = canvasTex(256, (g, S) => { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(120,255,200,0)'); gr.addColorStop(.6, 'rgba(120,255,200,.55)'); gr.addColorStop(.85, 'rgba(160,120,255,.35)'); gr.addColorStop(1, 'rgba(160,120,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); });
  const ribbons = [];
  for (let i = 0; i < 2; i++) { const g = new THREE.PlaneGeometry(260, 40, 40, 1); const r = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: aurT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); r.position.set(0, 60 + i * 12, -120 + i * 20); r.rotation.x = 0.25; root.add(r); r.userData.base = g.attributes.position.array.slice(); ribbons.push(r); }
  { const g = new THREE.BufferGeometry(); const p = []; for (let i = 0; i < 600; i++) { const a = rnd() * Math.PI * 2, e = 0.1 + rnd() * 1.3, r = 260; p.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); root.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe8f0ff, size: 1.1, sizeAttenuation: false, fog: false }))); }
  const flakes = motes(root, 260, 0xffffff, [M.W + 6, 0, 16, M.D + 6], 0.22, 0.9, false);
  await loadProps(['kn/lantern'], P.onProgress);
  const { put } = putter(root); crates(root, M, [['#9a7a5c', '#4a5a78'], ['#6a86a8', '#2c3c58', '#b8f0ff']]);
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) { put('kn/lantern', s * (sx + 1.1), 0, z, 1.1); const h = glowSprite(0xffb060, 2.4, 0.5); h.position.set(s * (sx + 1.1), 1.9, z); root.add(h); }
  for (const s of [-1, 1]) for (const z of [-18, -6, 6, 18]) P.lamps.push({ x: s * (sx + 1.3), z, col: 0xff9a40, i: 3, r: 8 });
  for (const b of M.BLOCKS) if (b.k === 'crystal') P.lamps.push({ x: b.x, z: b.z, col: 0x4ac8ff, i: 3, r: 8 });
  { const w = wallSpots(M, ['wall', 'outer'], { step: 10, min: 4, y: 2.6 }); torches(root, P, w.filter((q, i) => i % 2 === 0), { col: 0xffa04a, i: 3.6, r: 10 }); tapestries(root, w.filter((q, i) => i % 2).map(q => Object.assign({}, q, { y: Math.min(q.top - .5, 4.4) })), { h: 3, w: 1.4 });
    // icicles under every ledge, snow drifts against the walls
    const ic = [], ig = new THREE.ConeGeometry(.07, .7, 5); ig.rotateX(Math.PI); ig.translate(0, -.35, 0); for (const b of M.BLOCKS) if (['wall', 'plat', 'ruin'].includes(b.k) && b.y1 > 2.2 && !b.a) for (const [nx, nz, L] of [[1, 0, b.d], [-1, 0, b.d], [0, 1, b.w], [0, -1, b.w]]) for (let u = -L / 2 + .2; u < L / 2; u += .3 + rnd() * .5) if (ic.length < 520) ic.push({ x: b.x + nx * (b.w / 2 + .05) + (nz ? u : 0), y: b.y1 + .02, z: b.z + nz * (b.d / 2 + .05) + (nx ? u : 0), sx: 1, sy: .4 + rnd() * 1.1, sz: 1 });
    inst(root, ig, lam0({ color: 0xc8ecff, emissive: 0x1a4a7a }), ic, { noCast: true }); rubble(root, M, 150, 0xeaf4ff, { kinds: ['wall', 'outer', 'ruin', 'snowwall'], s: .5 }); }
  return { look: { sunDir: new THREE.Vector3(30, 40, -25), sunCol: 0xe8f4ff, glow: .45, light: 4.2, mist: .34, mistK: .7, rim: 0xc0e4ff, rimK: 2.6 }, fill: .78, sunK: 1.35, centre: new THREE.Vector3(0, 7, 0), crystal: 0x9fe8ff,
    update(dt, t) { flakes.update(t, dt * 1.4); for (const [i, s] of glows.entries()) s.material.opacity = 0.35 + Math.sin(t * 2 + i) * 0.12;
      for (const [k, r] of ribbons.entries()) { const p = r.geometry.attributes.position, b = r.userData.base; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.setZ(i, Math.sin(x * 0.03 + t * 0.4 + k) * 12); p.setY(i, b[i * 3 + 1] + Math.sin(x * 0.05 + t * 0.6) * 3); } p.needsUpdate = true; } } };
}

const THEMES = { castle: castleTheme, library: libraryTheme, harbor: harborTheme, grove: groveTheme, hollow: hollowTheme, shrine: shrineTheme, mushroom: mushroomTheme, frost: frostTheme };

/* =================== objectives: the hill and the two grimoires =================== */
function makeObjectives(parent, M) {
  const root = new THREE.Group(); parent.add(root); const O = { group: root, hill: new THREE.Group(), books: {} };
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
// low = modest phone: no relief maps and a smaller sky
export async function buildArena(scene, M, { onProgress, low = false } = {}) {
  LOWQ = low; setRelief(!low && !isLite(), 512); setDensity(low ? .45 : 1); const P = { onProgress, lamps: [], flames: [] };
  const root = new THREE.Group(); root.name = 'arena:' + M.id; scene.add(root);
  const theme = THEMES[M.theme] || castleTheme;
  const res = await theme(root, scene, M, P); finishFlames(root, P);
  if (res.centre) P.lamps.push({ x: res.centre.x, z: res.centre.z, col: res.crystal, i: 1.6, r: 9 });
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
  const fills = []; root.traverse(o => { if (o.isHemisphereLight || o.isAmbientLight) { o.userData.i0 = o.intensity; fills.push(o); } }); if (sun) sun.userData.i0 = sun.intensity;
  if (sun) { const c = sun.shadow.camera; c.left = -SH; c.right = SH; c.top = SH; c.bottom = -SH; c.near = 1; c.far = 160; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.12; sun.shadow.intensity = .92; sun.shadow.radius = 3; root.add(sun.target); }
  root.traverse(o => { if (!(o.isMesh || o.isInstancedMesh) || o.isSprite) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (ms.some(m => !m || m.transparent || m.isMeshBasicMaterial || m.blending === THREE.AdditiveBlending || m.isShaderMaterial)) return;
    o.receiveShadow = true; o.castShadow = !o.userData.noCast; });
  root.traverse(o => { const m = o.material; if (m && m.isMeshLambertMaterial) surf(m); });
  // one light map for lamps + occlusion; then everything that never moves is joined into a few big meshes
  const lit = bakeLight(M, P.lamps); const look = Object.assign({ light: 6, ao: 1, macro: .5, mist: 0, glow: 0, rimK: 2, rim: 0xffffff }, lit, res.look || {}); if (look.sunDir) look.sunDir = look.sunDir.clone().normalize();
  const live = new Set([crystal, cg]); live.forEach(o => { o.userData.live = true; }); obj.group.traverse(o => { o.userData.live = true; });
  const saved = batchStatic(root, res.update ? t => res.update(.03, t) : null);
  return {
    root, obj, centre: res.centre, sun, look, saved,
    use() { useLook(look); },
    // focus = the point the shadow box centres on (the local player); on = shadows wanted by the page
    shadows(on, focus) { if (!sun) return; if (sun.castShadow !== !!on) { sun.castShadow = !!on; // with real shadows the sun gets stronger and the sky light softer: more contrast and depth
        sun.intensity = sun.userData.i0 * (on ? res.sunK || 1.75 : 1); for (const h of fills) h.intensity = h.userData.i0 * (on ? res.fill || 0.6 : 1); } if (!on || !focus) return;
      const sx = Math.round(focus.x * 2) / 2, sz = Math.round(focus.z * 2) / 2; sun.target.position.set(sx, 0, sz); sun.position.set(sx + sunDir.x * 80, sunDir.y * 80, sz + sunDir.z * 80); sun.target.updateMatrixWorld(); },
    update(dt, t, st, posOf) { crystal.rotation.y += dt * 0.8; crystal.position.y = c0 + Math.sin(t * 1.3) * 0.25; cg.position.copy(crystal.position); if (res.update) res.update(dt, t); obj.update(dt, t, st, posOf); },
    dispose() {
      useLook(null); lit.lm.dispose(); scene.remove(root);
      root.traverse(o => { if (o.userData.prop) return; if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x.map && x.map !== glowTex) x.map.dispose(); if (x.normalMap) x.normalMap.dispose(); x.dispose(); }); });
    },
  };
}
