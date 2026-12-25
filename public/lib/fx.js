// Spell effects shared by the phones and the projector broadcast. Everything is pooled: all the sparks are one draw call and all
// the spell trails another one. Each cast reads as: rune circle at the staff → a head with its own shape and a tapering trail that
// lights the walls it passes → impact in the spell's style → glow that lingers.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade)
import * as THREE from 'three';
import { spellLight } from './look.js';

export const KINDS = ['nature', 'fire', 'arcane', 'ice', 'lightning', 'star'];
const cv = S => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
let TX = null; function tex() {
  if (TX) return TX; const mk = (S, f) => { const c = cv(S); f(c.getContext('2d'), S); return new THREE.CanvasTexture(c); };
  return TX = { ring: mk(256, (g, S) => { const r = g.createRadialGradient(S / 2, S / 2, S * .3, S / 2, S / 2, S * .5); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.62, 'rgba(255,255,255,.22)'); r.addColorStop(.8, 'rgba(255,255,255,1)'); r.addColorStop(.9, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); }),
    rune: mk(256, (g, S) => { const c = S / 2; g.strokeStyle = g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 8; g.lineWidth = 4; for (const r of [116, 96]) { g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); } g.lineWidth = 3; for (const o of [0, Math.PI]) { g.beginPath(); for (let i = 0; i < 4; i++) { const a = o + i / 3 * 6.283 - 1.57; g.lineTo(c + Math.cos(a) * 94, c + Math.sin(a) * 94); } g.stroke(); } g.beginPath(); g.arc(c, c, 40, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.save(); g.translate(c + Math.cos(a) * 106, c + Math.sin(a) * 106); g.rotate(a); g.fillRect(-4, -3 - (i % 3), 8, 2); g.fillRect(-3, 2, 6 - (i % 2) * 3, 2); g.restore(); } }) };
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createFx(scene, { glow, star, max = 900, onImpact } = {}) {
  const T = tex(), N = max, geo = new THREE.BufferGeometry(), at = {}; for (const [k, s] of [['position', 3], ['fcol', 3], ['size', 1], ['alpha', 1], ['shape', 1]]) { at[k] = new THREE.BufferAttribute(new Float32Array((N + 64) * s), s); at[k].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, at[k]); }
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: glow }, star: { value: star || glow }, scale: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float scale;attribute vec3 fcol;attribute float size;attribute float alpha;attribute float shape;varying vec3 vC;varying float vA;varying float vS;void main(){vC=fcol;vA=alpha;vS=shape;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/max(.1,-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform sampler2D map;uniform sampler2D star;varying vec3 vC;varying float vA;varying float vS;void main(){vec4 t=vS>.5?texture2D(star,gl_PointCoord):texture2D(map,gl_PointCoord);float a=t.a*vA;if(a<.01)discard;gl_FragColor=vec4(vC*a*1.4+vec3(a*a*.35),a);}' });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5; pts.visible = false; scene.add(pts); const sz = new THREE.Vector2();
  pts.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(sz); mat.uniforms.scale.value = sz.y * .5 * cam.projectionMatrix.elements[5]; };
  const P = Array.from({ length: N }, () => ({ age: 1, life: 0 })); let pi = 0; const C = new THREE.Color(), CC = new Map(); const col = c => { let q = CC.get(c); if (!q) { C.set(c); CC.set(c, q = [C.r, C.g, C.b]); if (CC.size > 200) CC.clear(); } return q; };
  // one particle: position, velocity, life, size, colour · grav, drag, grow, star, flick
  function emit(x, y, z, vx, vy, vz, life, size, c, o) { const p = P[pi]; pi = (pi + 1) % N; const q = col(c); p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = life; p.age = 0; p.size = size; p.r = q[0]; p.g = q[1]; p.b = q[2]; p.grav = o && o.grav || 0; p.drag = o && o.drag != null ? o.drag : 2; p.grow = o && o.grow || 0; p.shape = o && o.star ? 1 : 0; p.flick = o && o.flick || 0; }
  const R = () => Math.random() - .5;
  function puff(x, y, z, c, n = 8, sp = 3, life = .45, size = .35, o) { for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u), v = sp * (.4 + Math.random() * .8); emit(x, y, z, Math.cos(a) * q * v, u * v + (o && o.up || 0), Math.sin(a) * q * v, life * (.6 + Math.random() * .6), size * (.7 + Math.random() * .6), c, o); } }

  /* trails: camera-facing ribbons from a to b, bright at the head */
  const TN = 72, tg = new THREE.InstancedBufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); tg.setIndex([0, 1, 2, 0, 2, 3]); const ta = {}; for (const [k, s] of [['iA', 3], ['iB', 3], ['iC', 4], ['iW', 2]]) { ta[k] = new THREE.InstancedBufferAttribute(new Float32Array(TN * s), s); ta[k].setUsage(THREE.DynamicDrawUsage); tg.setAttribute(k, ta[k]); }
  const tm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 iA;attribute vec3 iB;attribute vec4 iC;attribute vec2 iW;varying vec2 q;varying vec4 c;varying float m;void main(){q=position.xy;c=iC;m=iW.y;vec3 p=mix(iA,iB,q.y);vec3 d=iB-iA;vec3 s=cross(d,cameraPosition-p);float l=length(s);s=l>1e-4?s/l:vec3(1.,0.,0.);p+=s*q.x*iW.x*(m>.5?1.:mix(.35,1.,q.y));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying vec2 q;varying vec4 c;varying float m;void main(){float x=abs(q.x),g=exp(-x*x*5.)*(1.-x*x),k=exp(-x*x*60.);float l=m>.5?(1.-q.y)*smoothstep(0.,.04,q.y):q.y*q.y;gl_FragColor=vec4((c.rgb*g+vec3(k)*.9)*l*c.a,1.);}' });
  const trails = new THREE.Mesh(tg, tm); trails.frustumCulled = false; trails.renderOrder = 4; trails.visible = false; scene.add(trails); const PIL = []; let tn = 0;
  const trail = (a, b, c, al, w, m = 0) => { if (tn >= TN) return; const i = tn++, q = col(c); ta.iA.setXYZ(i, a.x, a.y, a.z); ta.iB.setXYZ(i, b.x, b.y, b.z); ta.iC.setXYZW(i, q[0], q[1], q[2], al); ta.iW.setXY(i, w, m); };

  /* flat textured rings: shockwaves (face the camera), ground rings and rune circles */
  const quad = new THREE.PlaneGeometry(2, 2), RP = []; function plate(map, c, life, f) { let r = RP.find(q => q.t >= q.life); if (!r) { if (RP.length >= 26) return null; r = { m: new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })) }; r.m.renderOrder = 4; scene.add(r.m); RP.push(r); } if (r.m.material.map !== map) { r.m.material.map = map; r.m.material.needsUpdate = true; } r.m.material.color.set(c); r.t = 0; r.life = life; r.f = f; r.m.rotation.set(0, 0, 0); r.m.visible = true; f(r.m, 0); return r; }
  let cam = null; const out = k => 1 - (1 - k) * (1 - k) * (1 - k);
  function shock(p, c, size = 1.2, life = .35) { const x = p.x, y = p.y, z = p.z; plate(T.ring, c, life, (m, k) => { m.position.set(x, y, z); if (cam) m.quaternion.copy(cam.quaternion); m.scale.setScalar((.15 + size * out(k)) * 1.25); m.material.opacity = (1 - k) * .95; }); }
  function ring(x, y, z, c, r0, r1, life, op = .8) { plate(T.ring, c, life, (m, k) => { m.position.set(x, y + .06, z); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.setScalar((r0 + (r1 - r0) * out(k)) * 1.25); m.material.opacity = op * (1 - k); }); }
  const _q = V(); function runes(p, dir, c, size = .75, life = .28) { const x = p.x, y = p.y, z = p.z, dx = dir.x, dy = dir.y, dz = dir.z, s = Math.random() * 6; plate(T.rune, c, life, (m, k) => { m.position.set(x + dx * .15, y + dy * .15, z + dz * .15); m.lookAt(_q.set(x + dx * 5, y + dy * 5, z + dz * 5)); m.rotateZ(s + k * 2.4); m.scale.setScalar(size * (.45 + .75 * out(k))); m.material.opacity = 1.1 * (1 - k * k); }); }
  function groundRunes(x, y, z, c, r, life) { plate(T.rune, c, life, (m, k) => { m.position.set(x, y + .07, z); m.rotation.set(-Math.PI / 2, 0, k * 2.5); m.scale.setScalar(r * Math.min(1, out(Math.min(1, k * 5)))); m.material.opacity = Math.min(1, (1 - k) * 3) * .7; }); }

  /* spell heads */
  const HG = { ice: (() => { const g = new THREE.OctahedronGeometry(1, 0); g.scale(.11, .11, .52); return g; })(), nature: (() => { const g = new THREE.ConeGeometry(.13, .75, 5); g.rotateX(Math.PI / 2); return g; })(), arcane: new THREE.TorusGeometry(.26, .035, 6, 18), fire: new THREE.IcosahedronGeometry(.17, 0) };
  const HM = { ice: new THREE.MeshBasicMaterial({ color: 0xd8f6ff }), nature: new THREE.MeshBasicMaterial({ color: 0x7dffa0 }), arcane: new THREE.MeshBasicMaterial({ color: 0xe0c0ff }), fire: new THREE.MeshBasicMaterial({ color: 0xffe08a }) }; const HP = { ice: [], nature: [], arcane: [], fire: [] };
  const head = k => { if (!HG[k]) return null; let m = HP[k].pop(); if (!m) { m = new THREE.Mesh(HG[k], HM[k]); scene.add(m); } m.visible = true; return m; };

  const B = [], SPEED = 110, TAIL = 13;
  function beam(from, to, c, skin = 0, hd = false, o = {}) { const L = from.distanceTo(to); if (L < .05) return; const kind = KINDS[skin] || 'arcane', dir = to.clone().sub(from).divideScalar(L), b = { from: from.clone(), to: to.clone(), at: from.clone(), tail: from.clone(), dir, L, t: 0, col: c, kind, head: hd, done: false, trT: 0, big: o.big || 1, h: head(kind), sp: Math.random() * 6 };
    if (b.h) { b.h.position.copy(from); b.h.lookAt(to); b.h.scale.setScalar(b.big); }
    // muzzle: the rune circle opens at the staff, a flash and sparks thrown forward
    if (!o.silent) { runes(from, dir, c, .62 * b.big); emit(from.x, from.y, from.z, 0, 0, 0, .13, 1.5 * b.big, '#ffffff', { grow: 1.1 }); for (let i = 0; i < 7; i++) emit(from.x, from.y, from.z, dir.x * 5 + R() * 4, dir.y * 5 + R() * 4 + .5, dir.z * 5 + R() * 4, .24 + Math.random() * .12, .26, c, { drag: 4, star: kind === 'ice' || kind === 'star' }); }
    b.light = spellLight(b.at, c, 10 * Math.min(1.25, b.big), 9, L / SPEED + .16);
    if (kind === 'lightning') { let px = from.x, py = from.y, pz = from.z; b.seg = []; const n = Math.min(22, Math.ceil(L * .9) + 1); for (let i = 1; i <= n; i++) { const k = i / n, j = i < n ? .55 : 0, x = from.x + (to.x - from.x) * k + R() * j, y = from.y + (to.y - from.y) * k + R() * j, z = from.z + (to.z - from.z) * k + R() * j; b.seg.push([V(px, py, pz), V(x, y, z)]); px = x; py = y; pz = z; } }
    B.push(b); }
  function impact(b) { const p = b.to, c = b.col, d = b.dir, x = p.x - d.x * .08, y = p.y - d.y * .08, z = p.z - d.z * .08, s = b.big; spellLight({ x: x - d.x * .5, y: y - d.y * .5 + .1, z: z - d.z * .5 }, c, (b.head ? 18 : 12) * Math.min(1.2, s), 9, .38);
    shock(p, c, (b.head ? 1.7 : 1) * s); emit(x, y, z, 0, 0, 0, .16, (b.head ? 2.6 : 1.7) * s, '#ffffff', { grow: .7 }); emit(x, y, z, 0, 0, 0, 1.3, .55, c, { drag: 0 });
    const back = (n, sp, life, sz, f, o) => { for (let i = 0; i < n; i++) { const q = sp * (.4 + Math.random() * .8); emit(x, y, z, (-d.x * .7 + R() * 1.7) * q, (-d.y * .7 + R() * 1.7) * q + (o && o.up || 0), (-d.z * .7 + R() * 1.7) * q, life * (.6 + Math.random() * .6), sz * (.6 + Math.random() * .7), typeof f === 'function' ? f(i) : f, o); } };
    if (b.kind === 'fire') { back(12, 4.5, .5, .5, '#ffd27a', { grav: -2 }); back(12, 3, .8, .75, c, { grav: -3, drag: 3, grow: .8 }); back(8, 7, .7, .14, '#fff0b0', { grav: 9, drag: .8 }); }
    else if (b.kind === 'ice') { back(16, 6, .75, .26, i => i % 2 ? '#ffffff' : c, { grav: 12, drag: 1, star: 1, up: 1.5 }); back(6, 1.4, 1, .9, '#bfeaff', { grav: -.4, drag: 2, grow: .8 }); }
    else if (b.kind === 'lightning') { back(18, 9, .28, .2, i => i % 2 ? '#ffffff' : c, { drag: 6, flick: 1 }); for (let i = 0; i < 4; i++) PIL.push({ a: V(x, y, z), b: V(x - d.x + R() * 2.4, y - d.y + R() * 2.4, z - d.z + R() * 2.4), c, w: .07, t: 0, life: .16 }); }
    else if (b.kind === 'nature') { back(14, 4, 1, .3, i => i % 3 ? c : '#d8ff7a', { grav: 5, drag: 2.4, up: 1.6 }); for (let i = 0; i < 5; i++) emit(x + R() * .5, y, z + R() * .5, R() * .6, 1.4 + Math.random(), R() * .6, 1.2, .2, '#d8ff7a', { grav: -.6, star: 1, flick: 1 }); }
    else if (b.kind === 'star') { back(14, 4.5, .9, .42, i => i % 2 ? '#ffffff' : c, { grav: 3, drag: 2, star: 1, flick: 1, up: 1 }); }
    else { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, u = -d.z, w = d.x; emit(x, y, z, u * Math.cos(a) * 5, Math.sin(a) * 5, w * Math.cos(a) * 5, .42, .3, c, { drag: 5 }); } runes(V(x, y, z), V(-d.x, -d.y, -d.z), c, .9 * s, .4); }
    if (b.head) back(12, 6, .4, .34, '#ffcf6b', { star: 1 }); if (onImpact) onImpact(b); }
  // an elimination: the wizard's magic leaves the body
  function kill(x, y, z, c) { spellLight({ x, y: y + 1.2, z }, c, 20, 11, .7); ring(x, y, z, c, .4, 3.4, .7, 1); groundRunes(x, y, z, c, 1.5, 1.3); PIL.push({ a: V(x, y, z), b: V(x, y + 7, z), c, w: .6, t: 0, life: .8, up: 1 }); emit(x, y + 1.1, z, 0, 0, 0, .22, 4, '#ffffff', { grow: .6 });
    for (let i = 0; i < 30; i++) { const a = i / 30 * 12.566, r = .25 + Math.random() * .5; emit(x + Math.cos(a) * r, y + .2 + Math.random() * 1.5, z + Math.sin(a) * r, Math.cos(a) * 1.4, 1.6 + Math.random() * 3.2, Math.sin(a) * 1.4, .9 + Math.random() * .7, .22 + Math.random() * .2, i % 3 ? c : '#ffffff', { drag: 1.2, grav: -.8, star: i % 4 === 0, flick: i % 4 === 0 ? 1 : 0 }); } }
  // respawn / teleport: a column of light closes around the wizard
  function arrive(x, y, z, c) { spellLight({ x, y: y + 1, z }, c, 12, 9, .7); groundRunes(x, y, z, c, 1.7, 1.1); PIL.push({ a: V(x, y, z), b: V(x, y + 9, z), c, w: .6, t: 0, life: .55, up: 1 }); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; emit(x + Math.cos(a) * 1.1, y + .1, z + Math.sin(a) * 1.1, -Math.sin(a) * 1.5, 2 + Math.random() * 2, Math.cos(a) * 1.5, .8, .2, c, { drag: 1 }); } }

  let live = 0; function tick(dt, camera) { cam = camera; tn = 0;
    for (let i = B.length - 1; i >= 0; i--) { const b = B[i]; b.t += dt; const k = Math.min(1, b.t * SPEED / b.L), tk = Math.min(1, Math.max(0, (b.t * SPEED - TAIL * b.big) / b.L)), p = b.at.lerpVectors(b.from, b.to, k); b.tail.lerpVectors(b.from, b.to, tk);
      if (b.seg) { const o = Math.max(0, 1 - b.t / .2); if (o > 0) for (const s of b.seg) { trail(s[0], s[1], b.col, o * 1.1, .13, 0); trail(s[1], s[0], b.col, o * .9, .1, 0); } }
      else if (tk < 1) { trail(b.tail, p, b.col, 1, .17 * b.big, 0); }
      if (b.h) { b.h.position.copy(p); b.h.rotateZ(dt * (b.kind === 'arcane' ? 14 : 9)); if (b.kind === 'arcane') b.h.scale.setScalar(b.big * (1 + Math.sin(b.t * 60) * .2)); }
      if (!b.done) { const q = b.big; emit(p.x, p.y, p.z, 0, 0, 0, .045, 1.25 * q, b.col); emit(p.x, p.y, p.z, 0, 0, 0, .04, .5 * q, '#ffffff');
        b.trT += dt * k; const steps = Math.min(9, Math.ceil(dt * SPEED / 1.1)); for (let s = 0; s < steps; s++) { const u = Math.max(0, b.t * SPEED - s * dt * SPEED / steps); if (u > b.L) continue; const x = b.from.x + b.dir.x * u, y = b.from.y + b.dir.y * u, z = b.from.z + b.dir.z * u;
          if (b.kind === 'fire') emit(x + R() * .15, y, z + R() * .15, R(), Math.random() * 1.5, R(), .42, .42, Math.random() < .4 ? '#ffd27a' : b.col, { grav: -2, grow: .5 });
          else if (b.kind === 'arcane') { const a = u * 2.2 + b.sp; for (const o of [0, 3.14]) emit(x - b.dir.z * Math.cos(a + o) * .3, y + Math.sin(a + o) * .3, z + b.dir.x * Math.cos(a + o) * .3, 0, 0, 0, .36, .2, o ? '#f0d8ff' : b.col); }
          else if (b.kind === 'ice') emit(x + R() * .2, y + R() * .2, z + R() * .2, R() * .4, -.3, R() * .4, .5, .2, Math.random() < .5 ? '#ffffff' : b.col, { star: 1 });
          else if (b.kind === 'star') emit(x + R() * .35, y + R() * .35, z + R() * .35, 0, -.6, 0, .6, .32, Math.random() < .5 ? '#ffffff' : b.col, { star: 1, flick: 1 });
          else if (b.kind === 'nature') { const a = u * 1.6 + b.sp; emit(x - b.dir.z * Math.cos(a) * .22, y + Math.sin(a) * .22, z + b.dir.x * Math.cos(a) * .22, R() * .5, R() * .5, R() * .5, .55, .22, Math.random() < .3 ? '#d8ff7a' : b.col, { grav: 1.5 }); } } }
      if (k >= 1 && !b.done) { b.done = true; if (b.h) { b.h.visible = false; HP[b.kind].push(b.h); b.h = null; } impact(b); }
      if (b.done && tk >= 1 && (!b.seg || b.t > .2)) B.splice(i, 1); }
    for (let i = PIL.length - 1; i >= 0; i--) { const q = PIL[i]; q.t += dt; const k = q.t / q.life; if (k >= 1) { PIL.splice(i, 1); continue; } trail(q.a, q.b, q.c, (1 - k) * (q.up ? 1.1 : 1), q.w * (q.up ? 1 - k * .75 : 1), q.up ? 1 : 0); }
    trails.visible = tn > 0; if (tn) { tg.instanceCount = tn; for (const k in ta) { ta[k].clearUpdateRanges(); ta[k].addUpdateRange(0, tn * ta[k].itemSize); ta[k].needsUpdate = true; } }
    for (const r of RP) { if (r.t >= r.life) { r.m.visible = false; continue; } r.t += dt; r.f(r.m, Math.min(1, r.t / r.life)); }
    // live particles are packed at the front of the buffers: idle frames cost nothing
    let n = 0; const A = at.position.array, F = at.fcol.array, S = at.size.array, L = at.alpha.array, H = at.shape.array;
    for (let i = 0; i < N; i++) { const p = P[i]; if (p.age >= p.life) continue; const k = Math.max(0, 1 - p.age / p.life); p.age += dt; p.vy -= p.grav * dt; const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy *= dr; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const j = n * 3; A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; F[j] = p.r; F[j + 1] = p.g; F[j + 2] = p.b; S[n] = p.size * (p.grow ? 1 + p.grow * (1 - k) : (.4 + .6 * k)); L[n] = k * (p.flick ? .55 + .45 * Math.sin(p.age * 40 + i) : 1); H[n] = p.shape; n++; }
    pts.visible = n > 0; live = n; if (n) { geo.setDrawRange(0, n); for (const k in at) { at[k].clearUpdateRanges(); at[k].addUpdateRange(0, n * at[k].itemSize); at[k].needsUpdate = true; } } }
  function clear() { for (const b of B) if (b.h) { b.h.visible = false; HP[b.kind].push(b.h); } B.length = 0; PIL.length = 0; for (const p of P) p.age = p.life = 0; for (const r of RP) { r.t = r.life; r.m.visible = false; } trails.visible = pts.visible = false; }
  return { emit, puff, shock, ring, runes, groundRunes, beam, kill, arrive, tick, clear, B, stats: () => ({ particles: live, trails: tn, beams: B.length }) };
}
