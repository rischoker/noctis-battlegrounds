// Set dressing shared by the maps: stone trims, wall torches, order tapestries, ivy, grass in the wind, flowers, rubble and rugs.
// Nothing here changes collisions: pieces hug the walls (< 0.3 m), sit under knee height or hang out of reach.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, crateTex, rnd } from './tex.js';
import { flames } from './look.js';

const COL = { A: 0x2ee6d6, B: 0xff4655 };
const lam = o => new THREE.MeshLambertMaterial(o);
const inside = (b, x, z, m = 0) => { const c = b.c ?? 1, s = b.s ?? 0, dx = x - b.x, dz = z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) <= b.w / 2 + m && Math.abs(lz) <= b.d / 2 + m; };
export const freeAt = (M, x, z, m = .3, y = .5) => Math.abs(x) < M.W - m && Math.abs(z) < M.D - m && !M.BLOCKS.some(b => b.y0 < y && b.y1 > M.BASE + .02 && inside(b, x, z, m));
// open spots along the walls: {x, y, z, ry (facing out), nx, nz, len}
export function wallSpots(M, kinds, { step = 8, min = 3, y = 2.4, room = 1, gap = 2.2, need = .7 } = {}) {
  const out = []; for (const b of M.BLOCKS) { if (!kinds.includes(b.k) || b.y1 < y + need || b.y0 > y - need) continue; const c = b.c ?? 1, s = b.s ?? 0;
    for (const [nx, nz, len, h] of [[1, 0, b.d, b.w / 2], [-1, 0, b.d, b.w / 2], [0, 1, b.w, b.d / 2], [0, -1, b.w, b.d / 2]]) { if (len < min) continue; const n = Math.max(1, Math.round(len / step));
      for (let i = 0; i < n; i++) { const t = ((i + .5) / n - .5) * len, lx = nx * h + (nz ? t : 0), lz = nz * h + (nx ? t : 0), x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c, ox = nx * c + nz * s, oz = -nx * s + nz * c;
        const px = x + ox * room, pz = z + oz * room; if (Math.abs(px) > M.W || Math.abs(pz) > M.D || M.BLOCKS.some(q => q !== b && q.y0 < y + .5 && q.y1 > y - .6 && (inside(q, px, pz) || inside(q, x + ox * .15, z + oz * .15)))) continue;
        if (out.some(o => o.nx * ox + o.nz * oz > .5 && Math.hypot(o.x - x, o.z - z) < gap)) continue; out.push({ x, y, z, nx: ox, nz: oz, ry: Math.atan2(ox, oz), len, top: b.y1, b, i, n }); } } }
  return out;
}
export const inst = (root, geo, mat, list, o = {}) => { // list of {x,y,z,ry,s | sx,sy,sz, rx, c}
  if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), C = new THREE.Color();
  list.forEach((t, i) => { e.set(t.rx || 0, t.ry || 0, t.rz || 0, 'YXZ'); q.setFromEuler(e); p.set(t.x, t.y || 0, t.z); s.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1); M4.compose(p, q, s); m.setMatrixAt(i, M4); if (t.c != null) m.setColorAt(i, C.set(t.c)); });
  m.computeBoundingSphere(); if (o.noCast) m.userData.noCast = true; root.add(m); return m; };
export const tint = (g, col) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(col); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

/* ---------- torches on the walls ---------- */
let torchG = null; function torchGeo() { if (torchG) return torchG; const st = new THREE.CylinderGeometry(.045, .06, .62, 6); st.rotateX(.5); st.translate(0, .02, .2); const pl = new THREE.BoxGeometry(.2, .42, .06); pl.translate(0, -.08, .03); const br = new THREE.TorusGeometry(.1, .025, 5, 10); br.rotateX(Math.PI / 2 + .5); br.translate(0, .12, .25); const bw = new THREE.CylinderGeometry(.13, .07, .16, 8); bw.rotateX(.5); bw.translate(0, .32, .36);
  return torchG = mergeGeometries([tint(st, 0x6b4426), tint(pl, 0x35323f), tint(br, 0xb8923a), tint(bw, 0x47424f)]); }
export function torches(root, P, spots, { col = 0xff9a3c, i = 3.2, r = 9, s = .62, y = 0 } = {}) {
  inst(root, torchGeo(), lam({ vertexColors: true }), spots.map(t => ({ x: t.x, y: t.y + y, z: t.z, ry: t.ry })), { noCast: true });
  for (const t of spots) { P.flames.push({ x: t.x + t.nx * .42, y: t.y + y + .56, z: t.z + t.nz * .42, s, col }); P.lamps.push({ x: t.x + t.nx * .9, z: t.z + t.nz * .9, col, i, r }); }
}
export function finishFlames(root, P) { if (P.flames.length) root.add(flames(P.flames)); }

/* ---------- tapestries: the Order's sun, the Coven's eclipse, Noctis in the middle ---------- */
const TAP = {}; function tapTex(k) { if (TAP[k]) return TAP[k]; const [bg, dk, ln] = k === 'A' ? ['#12857e', '#0a4a50', '#ffe9b0'] : k === 'B' ? ['#b3283c', '#641428', '#ffe0b0'] : ['#4a3486', '#261a52', '#ffd884'];
  return TAP[k] = canvasTex(512, (g, S, w) => { g.clearRect(0, 0, w, S); g.beginPath(); g.moveTo(8, 0); g.lineTo(w - 8, 0); g.lineTo(w - 8, S - 78); g.lineTo(w / 2, S - 6); g.lineTo(8, S - 78); g.closePath(); g.save(); g.clip(); const v = g.createLinearGradient(0, 0, 0, S); v.addColorStop(0, bg); v.addColorStop(1, dk); g.fillStyle = v; g.fillRect(0, 0, w, S);
    for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(0,0,0,${.03 + .05 * Math.abs(Math.sin(x * .07))})`; g.fillRect(x, 0, 2, S); } for (let x = 0; x < w; x++) { const q = Math.sin(x / w * 6.283 * 2.5); g.fillStyle = q > 0 ? `rgba(255,255,255,${q * .07})` : `rgba(0,0,0,${-q * .16})`; g.fillRect(x, 0, 1, S); }
    g.strokeStyle = ln; g.lineWidth = 7; g.beginPath(); g.moveTo(24, 0); g.lineTo(24, S - 88); g.lineTo(w / 2, S - 30); g.lineTo(w - 24, S - 88); g.lineTo(w - 24, 0); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(36, 0); g.lineTo(36, S - 96); g.lineTo(w / 2, S - 46); g.lineTo(w - 36, S - 96); g.lineTo(w - 36, 0); g.stroke();
    const cx = w / 2, cy = 190; g.fillStyle = g.strokeStyle = ln; g.lineWidth = 6;
    if (k === 'A') { g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, r = i % 2 ? 62 : 78; g.beginPath(); g.moveTo(cx + Math.cos(a - .1) * 44, cy + Math.sin(a - .1) * 44); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a + .1) * 44, cy + Math.sin(a + .1) * 44); g.fill(); } }
    else if (k === 'B') { g.beginPath(); g.arc(cx, cy, 66, 0, 7); g.fill(); g.fillStyle = dk; g.beginPath(); g.arc(cx + 16, cy - 6, 54, 0, 7); g.fill(); g.fillStyle = ln; for (let i = 0; i < 3; i++) { g.beginPath(); const x = cx + 6 + i * 20, y = cy + 14 - i * 22; for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283, r = q % 2 ? 3 : 9 - i; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } }
    else { g.beginPath(); g.moveTo(cx - 58, cy - 70); g.lineTo(cx - 24, cy - 40); g.lineTo(cx + 24, cy - 40); g.lineTo(cx + 58, cy - 70); g.quadraticCurveTo(cx + 74, cy + 10, cx + 40, cy + 44); g.quadraticCurveTo(cx, cy + 72, cx - 40, cy + 44); g.quadraticCurveTo(cx - 74, cy + 10, cx - 58, cy - 70); g.fill(); g.fillStyle = dk; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(cx + q * 25, cy, 14, 18, q * .25, 0, 7); g.fill(); } g.fillStyle = ln; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(cx + q * 25, cy, 4, 15, 0, 0, 7); g.fill(); } g.fillStyle = dk; g.beginPath(); g.moveTo(cx - 6, cy + 22); g.lineTo(cx + 6, cy + 22); g.lineTo(cx, cy + 30); g.fill(); }
    g.fillStyle = ln; for (let i = 0; i < 3; i++) { g.save(); g.translate(cx, 310 + i * 36); g.rotate(Math.PI / 4); const q = 12 - i * 3; g.fillRect(-q / 2, -q / 2, q, q); g.restore(); } g.restore(); }, 256); }
export function tapestries(root, spots, { h = 3.4, w = 1.5, mid = 12 } = {}) {
  const geo = new THREE.PlaneGeometry(1, 1, 6, 1); geo.translate(0, -.5, 0); { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .05 + Math.abs(Math.sin((p.getX(i) + .5) * 7.8)) * .05); geo.computeVertexNormals(); }
  const by = { A: [], B: [], N: [] }; for (const t of spots) by[t.x < -mid ? 'A' : t.x > mid ? 'B' : 'N'].push({ x: t.x + t.nx * .03, y: t.y, z: t.z + t.nz * .03, ry: t.ry, sx: w, sy: h, sz: 1 });
  for (const k in by) inst(root, geo, lam({ map: tapTex(k), alphaTest: .5, side: THREE.DoubleSide }), by[k], { noCast: true });
  const rod = new THREE.CylinderGeometry(.045, .045, w + .3, 6); rod.rotateZ(Math.PI / 2); rod.translate(0, .02, .1); const kn = [-1, 1].map(s => { const q = new THREE.SphereGeometry(.09, 8, 6); q.translate(s * (w / 2 + .17), .02, .1); return tint(q, 0xe0b04a); });
  inst(root, mergeGeometries([tint(rod, 0x5a3a22), ...kn]), lam({ vertexColors: true }), spots.map(t => ({ x: t.x, y: t.y, z: t.z, ry: t.ry })), { noCast: true });
}

/* ---------- ivy / frost / vines climbing the walls ---------- */
export function ivy(root, spots, { base = '#3c7a34', light = '#7cc04e', flower, h = 2.8, w = 2.4 } = {}) {
  const T = canvasTex(256, (g, S) => { g.clearRect(0, 0, S, S); for (let v = 0; v < 6; v++) { let x = 30 + v * 40, y = S; const top = 20 + rnd() * 130; g.strokeStyle = '#4a3420'; g.lineWidth = 3; while (y > top) { const nx = x + (rnd() - .5) * 26, ny = y - 14; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = Math.max(16, Math.min(S - 16, nx)); y = ny; const k = 1 + (y - top) / S * 2; for (let i = 0; i < 2 + k; i++) { const a = rnd() * 6.3, r = 6 + rnd() * 8, X = x + (rnd() - .5) * 26, Y = y + (rnd() - .5) * 16; g.save(); g.translate(X, Y); g.rotate(a); const c = new THREE.Color(rnd() < .45 ? light : base); c.multiplyScalar(.6 + rnd() * .55); g.fillStyle = '#' + c.getHexString(); g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r, r, 0); g.quadraticCurveTo(0, r, -r, 0); g.fill(); g.restore(); } if (flower && rnd() < .2) { g.fillStyle = flower; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 5, y + Math.sin(k * 1.257) * 5, 4, 0, 7); g.fill(); } g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } } } });
  const g = new THREE.PlaneGeometry(1, 1); g.translate(0, .5, .05); inst(root, g, lam({ map: T, alphaTest: .45, side: THREE.DoubleSide }), spots.map(t => ({ x: t.x, y: t.b.y0, z: t.z, ry: t.ry, sx: w * (.7 + rnd() * .5) * (rnd() < .5 ? -1 : 1), sy: Math.min(t.top - t.b.y0, h * (.7 + rnd() * .5)), sz: 1 })), { noCast: true });
}

/* ---------- grass, flowers, little mushrooms, rubble ---------- */
const scatter = (M, n, m, where, tries = 6) => { const l = []; for (let i = 0; i < n * tries && l.length < n; i++) { const x = (rnd() * 2 - 1) * (M.W - .6), z = (rnd() * 2 - 1) * (M.D - .6); if (where && !where(x, z)) continue; if (freeAt(M, x, z, m)) l.push({ x, z }); } return l; };
// clumps: groups of points around a few centres, denser near the walls
let density = 1; export const setDensity = k => { density = k; };
export function clumps(M, n, per, spread, m = .25, where) { n = Math.max(1, Math.round(n * density)); const out = []; for (const c of scatter(M, n, .4, where)) for (let k = 0; k < per; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * spread, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (freeAt(M, x, z, m)) out.push({ x, z, k: 1 - r / spread }); } return out; }
export function grass(root, M, list, { lo = 0x2f5a22, hi = 0x8ed04a, h = .42, y = 0 } = {}) {
  const parts = [], A = new THREE.Color(lo), B = new THREE.Color(hi); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + rnd(), r = .05 + rnd() * .16, H = .65 + rnd() * .5, w = .035 + rnd() * .025, le = .12 + rnd() * .22, bx = Math.cos(a) * r, bz = Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a);
    const P = [[bx - tx * w, 0, bz - tz * w], [bx + tx * w, 0, bz + tz * w], [bx + Math.cos(a) * le * .35 - tx * w * .8, H * .55, bz + Math.sin(a) * le * .35 - tz * w * .8], [bx + Math.cos(a) * le * .35 + tx * w * .8, H * .55, bz + Math.sin(a) * le * .35 + tz * w * .8], [bx + Math.cos(a) * le, H, bz + Math.sin(a) * le]]; const g = new THREE.BufferGeometry(), v = [], c = []; for (const q of [0, 1, 2, 1, 3, 2, 2, 3, 4]) { v.push(...P[q]); const t = P[q][1], C = A.clone().lerp(B, Math.min(1, t * 1.15)); c.push(C.r, C.g, C.b); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); parts.push(g); }
  const mat = lam({ vertexColors: true, side: THREE.DoubleSide }); mat.defines = { NBG_SWAY: 1 };
  return inst(root, mergeGeometries(parts), mat, list.map(p => { const s = h * (.65 + (p.k ?? .5) * .5 + rnd() * .3); return { x: p.x, y, z: p.z, ry: rnd() * 6.28, sx: s * 1.5, sy: s, sz: s * 1.5, c: new THREE.Color().setScalar(.8 + rnd() * .35) }; }), { noCast: true });
}
export function flowers(root, list, cols, { h = .34, y = 0 } = {}) {
  const st = new THREE.CylinderGeometry(.012, .016, 1, 4); st.translate(0, .5, 0); const pe = []; for (let i = 0; i < 5; i++) { const p = new THREE.CircleGeometry(.16, 6); p.scale(1, .62, 1); p.translate(.17, 0, 0); p.rotateX(-Math.PI / 2); p.rotateZ(.35); p.rotateY(i * 1.257); p.translate(0, 1, 0); pe.push(p); } const ey = new THREE.SphereGeometry(.09, 7, 5); ey.translate(0, 1.02, 0);
  const g = mergeGeometries([tint(st, 0x4a8a32), ...pe.map(p => tint(p, 0xffffff)), tint(ey, 0xffd040)]); const mat = lam({ vertexColors: true, side: THREE.DoubleSide }); mat.defines = { NBG_SWAY: 1 };
  return inst(root, g, mat, list.map((p, i) => { const s = h * (.8 + rnd() * .5); return { x: p.x, y, z: p.z, ry: rnd() * 6.28, sx: s * 1.15, sy: s, sz: s * 1.15, c: cols[i % cols.length] }; }), { noCast: true });
}
export function mushlets(root, P, list, col, { y = 0, light = 1.6 } = {}) { // small glowing mushrooms in groups; each group is a lamp
  const st = new THREE.CylinderGeometry(.05, .075, .6, 7); st.translate(0, .3, 0); const cap = new THREE.SphereGeometry(.24, 10, 5, 0, 6.283, 0, 1.6); cap.scale(1, .8, 1); cap.translate(0, .52, 0);
  inst(root, st, lam({ color: 0xf2e8dc }), list.map(p => p.o = { x: p.x, y, z: p.z, s: .4 + rnd() * .7, ry: rnd() * 6 }), { noCast: true }); inst(root, cap, lam({ color: col, emissive: col, emissiveIntensity: .75 }), list.map(p => p.o), { noCast: true });
  const seen = []; for (const p of list) if (!seen.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 2.5)) { seen.push(p); P.lamps.push({ x: p.x, z: p.z, col, i: light, r: 4.5 }); }
}
export function rubble(root, M, n, col, { kinds = ['wall', 'outer', 'rock', 'ruin', 'keep'], y = 0, s = .2 } = {}) {
  n = Math.round(n * density); const l = []; for (let i = 0; i < n * 8 && l.length < n; i++) { const b = M.BLOCKS[Math.floor(rnd() * M.BLOCKS.length)]; if (!kinds.includes(b.k) || b.y0 > .3) continue; const c = b.c ?? 1, sn = b.s ?? 0, sd = rnd() < .5 ? 1 : -1, v = rnd() < .5, lx = v ? sd * (b.w / 2 + .12 + rnd() * .3) : (rnd() - .5) * b.w, lz = v ? (rnd() - .5) * b.d : sd * (b.d / 2 + .12 + rnd() * .3), x = b.x + lx * c + lz * sn, z = b.z - lx * sn + lz * c; if (freeAt(M, x, z, .05)) { const q = s * (.35 + rnd() * rnd() * 1.2); l.push({ x, y: y + q * .25, z, ry: rnd() * 6, rx: rnd() * 3, sx: q * 1.3, sy: q * .8, sz: q, c: new THREE.Color(col).multiplyScalar(.75 + rnd() * .5) }); } }
  inst(root, new THREE.DodecahedronGeometry(.6, 0), lam({ flatShading: true }), l, { noCast: true });
}

/* ---------- stone trims: a plinth at the foot and a coping on top of the walls ---------- */
export function trims(root, M, boxGeo, kinds, mat, { plinth = .42, out = .07, cap = .26, capOut = .12, min = 1, tile = 3, when } = {}) {
  const l = []; for (const b of M.BLOCKS) { if (!kinds.includes(b.k) || Math.min(b.w, b.d) < .25 || b.y1 - b.y0 < 1.4 || Math.max(b.w, b.d) < min || (when && !when(b))) continue; const q = (o, y0, y1) => boxGeo(Object.assign({}, b, { w: b.w + o * 2, d: b.d + o * 2, y0, y1 }), tile, 1.4); if (plinth) l.push(q(out, b.y0, b.y0 + plinth)); if (cap) l.push(q(capOut, b.y1 - cap * .55, b.y1 + (b.walk ? .01 : cap * .45))); }
  if (l.length) { const m = new THREE.Mesh(mergeGeometries(l), mat); m.matrixAutoUpdate = false; root.add(m); }
}
/* ---------- rugs ---------- */
export function rug(root, x, z, w, d, k = 'N', y = .018) {
  const [a, b, c] = k === 'A' ? ['#10706c', '#0a3d44', '#ffe2a0'] : k === 'B' ? ['#9a2036', '#561022', '#ffd8a0'] : ['#5a2a86', '#2c1450', '#ffcf7a'], q = 256, L = Math.max(w, d), W = Math.min(w, d);
  const T = canvasTex(q, (g, S) => { g.fillStyle = b; g.fillRect(0, 0, S, S); g.fillStyle = a; g.fillRect(0, 34, S, S - 68); g.fillStyle = c; for (const Y of [20, 27, S - 30, S - 23]) g.fillRect(0, Y, S, 3); g.strokeStyle = c; g.lineWidth = 4; g.globalAlpha = .85; g.beginPath(); g.moveTo(S / 2, 56); g.lineTo(S - 56, S / 2); g.lineTo(S / 2, S - 56); g.lineTo(56, S / 2); g.closePath(); g.stroke(); g.beginPath(); g.arc(S / 2, S / 2, 26, 0, 7); g.stroke(); g.beginPath(); g.arc(0, S / 2, 20, 0, 7); g.arc(S, S / 2, 20, 0, 7); g.stroke(); g.globalAlpha = 1; for (let i = 0; i < S; i += 3) { g.fillStyle = `rgba(0,0,0,${.05 + (i % 2) * .05})`; g.fillRect(0, i, S, 1); } });
  const g = new THREE.PlaneGeometry(L, W); g.attributes.uv.array.forEach((v, i, r) => { if (!(i % 2)) r[i] = v * Math.max(1, Math.round(L / W)); }); g.rotateX(-Math.PI / 2); if (d > w) g.rotateY(Math.PI / 2); const m = new THREE.Mesh(g, lam({ map: T, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.userData.noCast = true; root.add(m); return m;
}
// soft slanted light shafts in one mesh
export function shafts(root, list, col, op = .07, lean = .35) {
  const T = canvasTex(64, (g, S) => { const v = g.createLinearGradient(0, 0, S, 0); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(.5, 'rgba(255,255,255,1)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'destination-in'; const h = g.createLinearGradient(0, 0, 0, S); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.45, 'rgba(0,0,0,.95)'); h.addColorStop(.8, 'rgba(0,0,0,.6)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, S, S); });
  const gs = []; for (const [x, z, w = 3, h = 20] of list) for (const a of [0, 1.05, 2.1]) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - .5, 0); g.rotateY(a + x); g.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, lean, 0, 0, 0).setPosition(x, 0, z)); gs.push(g); }
  const m = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshBasicMaterial({ map: T, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.userData.noCast = m.userData.live = true; m.renderOrder = 2; root.add(m); return m;
}

/* ---------- crates: textured boxes that match their collision exactly ---------- */
export function crates(root, M, styles = [['#a8703c', '#3c3a48'], ['#8a5a34', '#4a4658', '#ffcf6b']], kinds = ['crate']) {
  const by = styles.map(() => []); let i = 0; for (const b of M.BLOCKS) { if (!kinds.includes(b.k)) continue; const w = b.w, h = b.y1 - b.y0, d = b.d, g = new THREE.BoxGeometry(w - .02, h, d - .02), uv = g.attributes.uv, R = (a, c) => Math.max(1, Math.round(a / c)); for (let k = 0; k < uv.count; k++) { const f = k >> 2, [ru, rv] = f < 2 ? [R(d, h), 1] : f < 4 ? [R(w, Math.min(w, d)), R(d, Math.min(w, d))] : [R(w, h), 1]; uv.setXY(k, uv.getX(k) * ru, uv.getY(k) * rv); } if (b.a) g.rotateY(b.a); g.translate(b.x, b.y0 + h / 2, b.z); by[i++ % styles.length].push(g); }
  by.forEach((l, k) => { if (!l.length) return; const T = crateTex(...styles[k]); root.add(new THREE.Mesh(mergeGeometries(l), lam({ map: T, normalMap: T.userData.n || null }))); });
}
