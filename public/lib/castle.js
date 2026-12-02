// Builds the "Castillo Noctis" arena for the phones: stone walls, floors, stairs and KayKit / Kenney props.
// Geometry comes from shared/arena.js so what you see is exactly what you collide with and shoot at.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). Props: KayKit by Kay Lousberg (CC0), Kenney (CC0).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- procedural textures (no downloads) ---------- */
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size);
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
function planks(base) {
  return canvasTex(256, (g, S) => {
    const n = 6, h = S / n;
    for (let i = 0; i < n; i++) { g.fillStyle = shade(base, 0.85 + rnd() * 0.25); g.fillRect(0, i * h, S, h - 3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * h + h - 3, S, 3);
      g.fillStyle = 'rgba(0,0,0,.25)'; const cut = rnd() * S; g.fillRect(cut, i * h, 3, h - 3); }
  });
}

/* ---------- boxes with world-scaled UVs, merged per material ---------- */
function boxGeo(b, tile) {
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
    const y = pos.getY(i) + h / 2 + b.y0; const k = face === 2 ? 1 : 0.68 + 0.32 * Math.min(1, y / 2.6);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.translate(b.x, b.y0 + h / 2, b.z);
  return g;
}

export async function buildCastle(scene, A, { onProgress } = {}) {
  const T = {
    wall: bricks('#d9cbb4', '#9e8f7c'), outer: bricks('#b9a68c', '#7d6e5c', 6, 3), keep: bricks('#c9bfe0', '#8a7fa8'),
    floor: flagstones('#cbbfa9', '#a3967f'), wood: planks('#8a5a36'), low: bricks('#a7b0b8', '#7b848c', 4, 3),
  };
  const mat = (map, color = 0xffffff) => new THREE.MeshLambertMaterial({ map, color, vertexColors: true });
  const M = {
    outer: mat(T.outer), wall: mat(T.wall), keep: mat(T.keep), low: mat(T.low), pillar: mat(T.wall, 0xeae2d4),
    parapet: mat(T.wall, 0xf1ebe0), tower: mat(T.outer, 0xe6dccb), stair: mat(T.floor, 0xe8dcc7), plat: mat(T.wood), roof: mat(T.floor, 0xd8cdf0), crate: mat(T.wood, 0xb48a64),
  };
  const groups = {};
  const inKeep = b => Math.abs(b.x) <= 6.2 && Math.abs(b.z) <= 6.2;
  for (const b of A.BLOCKS) {
    if (b.k === 'crate') continue; // drawn with the KayKit crate model
    let key = b.k; if (key === 'wall' && inKeep(b)) key = 'keep'; if (key === 'parapet' && inKeep(b)) key = 'keep';
    (groups[key] = groups[key] || []).push(boxGeo(b, key === 'outer' || key === 'tower' ? 3 : key === 'stair' || key === 'roof' ? 2 : 2.2));
  }
  for (const [k, list] of Object.entries(groups)) {
    const m = new THREE.Mesh(mergeGeometries(list), M[k] || M.wall); m.matrixAutoUpdate = false; scene.add(m);
  }
  // courtyard floor + grass outside the walls
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2 * A.W, 2 * A.D), new THREE.MeshLambertMaterial({ map: T.floor }));
  T.floor.repeat.set(1, 1); fl.geometry.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 2 * A.D : 2 * A.W) / 4; });
  fl.rotation.x = -Math.PI / 2; scene.add(fl);
  const grass = new THREE.Mesh(new THREE.CircleGeometry(160, 48), new THREE.MeshLambertMaterial({ color: 0x6f8f4e })); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.03; scene.add(grass);
  // team colours on the spawn gates + crenellations on the outer walls
  const trim = (x, z, w, d, y, col) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, y, z); scene.add(m); };
  for (const b of A.BLOCKS) if (b.k === 'wall' && Math.abs(Math.abs(b.x) - 27) < 0.01) trim(b.x, b.z, b.w + 0.06, b.d + 0.06, b.y1 - 0.4, b.x < 0 ? 0x2ee6d6 : 0xff4655);
  {
    const merlon = new THREE.BoxGeometry(1, 0.9, 1); const pts = [];
    for (let x = -A.W - 1; x <= A.W + 1; x += 2) { pts.push([x, -A.D - 0.75]); pts.push([x, A.D + 0.75]); }
    for (let z = -A.D + 1; z <= A.D - 1; z += 2) { pts.push([-A.W - 0.75, z]); pts.push([A.W + 0.75, z]); }
    const inst = new THREE.InstancedMesh(merlon, new THREE.MeshLambertMaterial({ map: T.outer }), pts.length); const m4 = new THREE.Matrix4();
    const OH = Math.max(...A.BLOCKS.filter(b => b.k === 'outer').map(b => b.y1));
    pts.forEach(([x, z], i) => { m4.makeTranslation(x, OH + 0.45, z); inst.setMatrixAt(i, m4); }); scene.add(inst);
  }
  // pointed roofs on the keep towers
  for (const b of A.BLOCKS) if (b.k === 'tower') {
    const c = new THREE.Mesh(new THREE.ConeGeometry(b.w * 0.85, 3.4, 8), new THREE.MeshLambertMaterial({ color: 0x5b4a8c, flatShading: true })); c.position.set(b.x, b.y1 + 1.7, b.z); scene.add(c);
    const r = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.4, b.d + 0.3), new THREE.MeshLambertMaterial({ color: 0xcfc4b0 })); r.position.set(b.x, b.y1, b.z); scene.add(r);
  }

  /* ---------- props (GLB) ---------- */
  const loader = new GLTFLoader(); const cache = {};
  const files = ['castle/tower_A', 'castle/tower_B', 'castle/castle', 'deco/crate_A_big', 'deco/crate_B_big', 'deco/barrel', 'deco/weaponrack',
    'deco/mountain_A_grass_trees', 'deco/mountain_B_grass_trees', 'deco/mountain_C_grass_trees', 'kn/flag-banner-long', 'kn/lantern', 'kn/metal-gate'];
  let done = 0;
  // the artifact build ships the models as one script of base64 strings (hosts that can't serve .glb)
  if (window.NBG_PROPS_JS && !window.NXP) await new Promise(r => { const sc = document.createElement('script'); sc.src = 'assets/props.js'; sc.onload = sc.onerror = r; document.head.appendChild(sc); });
  const b64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const load = f => window.NXP && window.NXP[f] ? loader.parseAsync(b64(window.NXP[f]), '') : loader.loadAsync('assets/' + f + '.glb');
  await Promise.all(files.map(f => load(f).then(g => { cache[f] = g.scene; }).catch(() => {}).finally(() => onProgress && onProgress(++done / files.length))));
  const put = (f, x, y, z, s, ry = 0, tint) => {
    const src = cache[f]; if (!src) return null; const o = src.clone(true); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry;
    if (tint) o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color = new THREE.Color(tint); } });
    o.traverse(m => { if (m.isMesh) m.matrixAutoUpdate = false; }); o.updateMatrixWorld(true); scene.add(o); return o;
  };
  // corner towers and the great keep behind the north wall
  for (const [x, z] of [[-A.W - 2, -A.D - 2], [A.W + 2, -A.D - 2], [-A.W - 2, A.D + 2], [A.W + 2, A.D + 2]]) put('castle/tower_B', x, 0, z, 9);
  for (const [x, z] of [[-14, -A.D - 3], [14, -A.D - 3], [-14, A.D + 3], [14, A.D + 3], [-A.W - 3, -12], [-A.W - 3, 12], [A.W + 3, -12], [A.W + 3, 12]]) put('castle/tower_A', x, 0, z, 7.5);
  put('castle/castle', 0, 0, -A.D - 30, 13);
  // portcullis behind each spawn
  put('kn/metal-gate', -A.W + 0.05, 0, 0, 8, 0); put('kn/metal-gate', A.W - 0.05, 0, 0, 8, Math.PI);
  // mountains around the castle
  const mts = ['deco/mountain_A_grass_trees', 'deco/mountain_B_grass_trees', 'deco/mountain_C_grass_trees'];
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + 0.2, r = 78 + (i % 3) * 10; put(mts[i % 3], Math.cos(a) * r, -0.5, Math.sin(a) * r, 13 + (i % 4) * 3, a * 2); }
  // crates: the KayKit crate scaled to each crate cover block
  let ci = 0;
  for (const b of A.BLOCKS) if (b.k === 'crate') {
    const f = ci++ % 2 ? 'deco/crate_B_big' : 'deco/crate_A_big'; const s = Math.min(b.w, b.d) / 0.21;
    const o = put(f, b.x, b.y0, b.z, s, (ci % 4) * Math.PI / 2); if (o) o.scale.y = (b.y1 - b.y0) / 0.21;
    if (o) o.updateMatrixWorld(true);
  }
  // team banners and lanterns on the spawn gates, barrels and weapon racks in the bases
  for (const s of [-1, 1]) {
    const col = s < 0 ? 0x2ee6d6 : 0xff4655; // banners on the lane side of the gate wall
    // tall cloth banners in the team colour, hung on the lane side of the gate wall
    for (const z of [-12.6, -4.4, 4.4, 12.6]) {
      const ban = new THREE.Group(); const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.6), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide }));
      cloth.position.y = 5.3; ban.add(cloth);
      const hem = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.35), new THREE.MeshLambertMaterial({ color: 0xffe9b0, side: THREE.DoubleSide })); hem.position.set(0, 3.2, 0.01); ban.add(hem);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 6), new THREE.MeshLambertMaterial({ color: 0x5a3a22 })); rod.rotation.z = Math.PI / 2; rod.position.y = 7.65; ban.add(rod);
      ban.position.set(s * (27 - 0.75), 0, z); ban.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(ban);
    }
    for (const z of [-20.6, -13.4, -3.6, 3.6, 13.4, 20.6]) put('kn/lantern', s * (27 + 1.1), 0, z, 1.15);
    put('deco/barrel', s * 34.6, 0, -12, 5); put('deco/barrel', s * 34.4, 0, -11, 5); put('deco/weaponrack', s * 35.2, 0, 10, 5.5, s < 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  for (const [x, z] of [[-6.9, -1.9], [6.9, 1.9], [-1.9, 6.9], [1.9, -6.9]]) put('kn/lantern', x, 0, z, 1.1);
  return { textures: T };
}
