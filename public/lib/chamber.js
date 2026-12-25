// The mystic chamber (projector lobby / intro / podium): a round magic library with shelves up to the ceiling,
// a spiral staircase, floating light orbs and a shaft of light falling on the summoning circle.
// Everything is procedural (canvas textures, a handful of meshes) so it stays light on the classroom PC.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade).
import * as THREE from 'three';
import { flames } from './look.js';

const R_WALL = 17, H_WALL = 18, LEVEL = 6;
const rnd = (a, b) => a + Math.random() * (b - a);
// tiny seeded random so the shelves look the same on every load
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = rep; } return t; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

/* ---------- bookshelf wall: 3 levels, darker the higher it goes ---------- */
function shelfTexture() {
  const W = 1024, LH = 512, [c, g] = canvas(W, LH * 3), r = rng(7);
  const PAL = ['#7a1f24', '#244a2f', '#1f3566', '#8a6420', '#5a3a1e', '#4b2a5e', '#1f5a5a', '#6b2b14', '#2d2d4a', '#7d5a3a', '#3e5a24', '#842e4e'];
  for (let L = 0; L < 3; L++) {
    const y0 = (2 - L) * LH; // canvas top = top of the wall
    g.fillStyle = '#20140c'; g.fillRect(0, y0, W, LH);
    const rows = 5, rh = (LH - 40) / rows;
    for (let k = 0; k < rows; k++) {
      const top = y0 + 14 + k * rh, bot = top + rh - 10;
      // back of the shelf + shadow under the board above
      const sg = g.createLinearGradient(0, top, 0, bot); sg.addColorStop(0, '#0b0604'); sg.addColorStop(.35, '#1a100a'); sg.addColorStop(1, '#24170e'); g.fillStyle = sg; g.fillRect(0, top, W, bot - top);
      let x = 6;
      while (x < W - 6) {
        if (r() < .05) { x += 10 + r() * 26; continue; } // a gap
        const bw = 9 + r() * 17, bh = (bot - top) * (.62 + r() * .34), col = PAL[Math.floor(r() * PAL.length)];
        const lean = r() < .06 ? (r() - .5) * .35 : 0;
        g.save(); g.translate(x + bw / 2, bot); g.rotate(lean);
        const bg = g.createLinearGradient(-bw / 2, 0, bw / 2, 0); bg.addColorStop(0, '#00000066'); bg.addColorStop(.35, '#ffffff14'); bg.addColorStop(1, '#00000088');
        g.fillStyle = col; g.fillRect(-bw / 2, -bh, bw, bh); g.fillStyle = bg; g.fillRect(-bw / 2, -bh, bw, bh);
        // gilded bands on the spine
        if (r() < .7) { g.fillStyle = r() < .5 ? '#d9b25a' : '#c9c3b0'; const n = 1 + Math.floor(r() * 3); for (let b = 0; b < n; b++) g.fillRect(-bw / 2 + 1, -bh + 6 + b * (bh * .28), bw - 2, 2); }
        if (r() < .25) { g.fillStyle = '#e8d9a8aa'; g.fillRect(-bw / 2 + 2, -bh * .62, bw - 4, bh * .14); }
        g.restore(); x += bw + (r() < .3 ? 1 : 0);
      }
      // shelf board
      g.fillStyle = '#4a2e18'; g.fillRect(0, bot, W, 10); g.fillStyle = '#6b4526'; g.fillRect(0, bot, W, 2); g.fillStyle = '#00000066'; g.fillRect(0, bot + 8, W, 2);
    }
    // carved uprights
    for (const ux of [0, W / 2]) { const ug = g.createLinearGradient(ux - 14, 0, ux + 14, 0); ug.addColorStop(0, '#2a180c'); ug.addColorStop(.5, '#6a4424'); ug.addColorStop(1, '#2a180c'); g.fillStyle = ug; g.fillRect(ux - 14 + (ux ? 0 : 14), y0, 28 - (ux ? 0 : 14), LH); if (!ux) { g.fillRect(W - 14, y0, 14, LH); } }
    // cornice + skirting
    g.fillStyle = '#3a2414'; g.fillRect(0, y0, W, 14); g.fillStyle = '#2a180c'; g.fillRect(0, y0 + LH - 26, W, 26); g.fillStyle = '#8a6a3a'; g.fillRect(0, y0 + LH - 26, W, 2);
    // fade upward into the dark
    g.fillStyle = `rgba(6,4,10,${[0, .35, .68][L]})`; g.fillRect(0, y0, W, LH);
  }
  return tex(c, 11);
}

/* ---------- floor: flagstones with an inlaid brass ring pattern ---------- */
function floorTexture() {
  const N = 2048, [c, g] = canvas(N, N), r = rng(11), m = N / 2, s = N / (2 * R_WALL); // px per unit
  g.fillStyle = '#1b1620'; g.fillRect(0, 0, N, N);
  // radial flagstones
  for (let ring = 0; ring < 9; ring++) {
    const r0 = (1 + ring * 1.85) * s, r1 = r0 + 1.85 * s, n = 8 + ring * 6;
    for (let k = 0; k < n; k++) {
      const a0 = k / n * Math.PI * 2 + ring * .2, a1 = (k + 1) / n * Math.PI * 2 + ring * .2, l = 20 + r() * 14;
      g.beginPath(); g.arc(m, m, r1 - 2, a0 + .004, a1 - .004); g.arc(m, m, r0 + 2, a1 - .004, a0 + .004, true); g.closePath();
      g.fillStyle = `hsl(${252 + r() * 30},${16 + r() * 12}%,${l * .92}%)`; g.fill();
      // worn stone: a light bevel, veins and stains
      g.save(); g.clip(); const am = (a0 + a1) / 2, rm = (r0 + r1) / 2, x = m + Math.cos(am) * rm, y = m + Math.sin(am) * rm, sg = g.createRadialGradient(x - 16, y - 20, 6, x, y, r1 - r0); sg.addColorStop(0, 'rgba(255,235,255,.13)'); sg.addColorStop(.7, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = sg; g.fill(); g.strokeStyle = `rgba(210,190,255,${.05 + r() * .1})`; g.lineWidth = 1 + r() * 2; for (let v = 0; v < 3; v++) { let px = x + (r() - .5) * 120, py = y - 90; g.beginPath(); g.moveTo(px, py); for (let q = 0; q < 6; q++) { px += (r() - .5) * 60; py += 34; g.lineTo(px, py); } g.stroke(); } g.restore();
      g.strokeStyle = 'rgba(255,240,255,.12)'; g.lineWidth = 2.5; g.beginPath(); g.arc(m, m, r1 - 5, a0 + .008, a1 - .008); g.stroke();
    }
  }
  g.strokeStyle = '#e0ae52'; g.globalAlpha = .85;
  for (const rr of [2.9, 3.15, 8.4, 8.6, 12.3]) { g.lineWidth = rr > 8 ? 7 : 5; g.beginPath(); g.arc(m, m, rr * s, 0, Math.PI * 2); g.stroke(); }
  // an 8-point star between the inner rings
  g.lineWidth = 5; g.beginPath(); for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI * 2, rr = (k % 2 ? 4.6 : 8.4) * s; g[k ? 'lineTo' : 'moveTo'](m + Math.cos(a) * rr, m + Math.sin(a) * rr); } g.stroke();
  g.globalAlpha = 1;
  const t = tex(c); return t;
}

/* ---------- summoning circle (glows, slowly turns) ---------- */
function runeTexture() {
  const N = 512, [c, g] = canvas(N, N), m = N / 2;
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 8;
  const ring = (rr, w) => { g.lineWidth = w; g.beginPath(); g.arc(m, m, rr, 0, Math.PI * 2); g.stroke(); };
  ring(248, 5); ring(226, 2); ring(150, 3); ring(132, 1.5);
  g.font = 'bold 22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; g.save(); g.translate(m + Math.cos(a) * 237, m + Math.sin(a) * 237); g.rotate(a + Math.PI / 2); g.fillText(RUNES[k % RUNES.length], 0, 0); g.restore(); }
  g.lineWidth = 2.5; for (const off of [0, Math.PI / 3]) { g.beginPath(); for (let k = 0; k <= 3; k++) { const a = off + k / 3 * Math.PI * 2 - Math.PI / 2; g[k ? 'lineTo' : 'moveTo'](m + Math.cos(a) * 224, m + Math.sin(a) * 224); } g.stroke(); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(m + Math.cos(a) * 190, m + Math.sin(a) * 190, 16, 0, Math.PI * 2); g.lineWidth = 2; g.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
}
function glowTexture() {
  const N = 128, [c, g] = canvas(N, N), gr = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,255,255,.85)'); gr.addColorStop(.45, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N); return new THREE.CanvasTexture(c);
}

// a soft volumetric beam: bright where the view grazes its side, fading at both ends
function beamMaterial(color, opacity) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color(color) }, op: { value: opacity }, top: { value: .55 } },
    vertexShader: 'varying vec3 vN;varying vec3 vV;varying float vY;void main(){vec4 w=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-w.xyz);vY=uv.y;gl_Position=projectionMatrix*w;}',
    fragmentShader: 'uniform vec3 col;uniform float op;uniform float top;varying vec3 vN;varying vec3 vV;varying float vY;void main(){float f=pow(abs(dot(normalize(vN),normalize(vV))),1.6);float e=smoothstep(0.,.18,vY)*smoothstep(1.,top,vY);gl_FragColor=vec4(col*f*e*op,1.);}'
  });
}

export function buildChamber(scene) {
  const root = new THREE.Group(); scene.add(root);
  scene.fog = new THREE.FogExp2(0x120c1c, .016);
  {const [c, g] = canvas(2, 256); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#05030a'); gr.addColorStop(.7, '#120c1c'); gr.addColorStop(1, '#1d1328'); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); scene.background = tex(c);}
  const wood = new THREE.MeshLambertMaterial({ color: 0x5a3820 }), woodL = new THREE.MeshLambertMaterial({ color: 0x7a5030 }), stone = new THREE.MeshLambertMaterial({ color: 0x2b2533 }), brass = new THREE.MeshLambertMaterial({ color: 0xb08a46, emissive: 0x2a1c08 });

  // wall of books (open toward the camera)
  const wallG = new THREE.CylinderGeometry(R_WALL, R_WALL, H_WALL, 72, 1, true, Math.PI * .5 - .25, Math.PI + .5);
  const wall = new THREE.Mesh(wallG, new THREE.MeshLambertMaterial({ map: shelfTexture(), side: THREE.BackSide })); wall.position.y = H_WALL / 2; root.add(wall);
  // gallery balconies at each level + brass rails + posts
  for (const y of [LEVEL, LEVEL * 2]) {
    const ledge = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(R_WALL - 1.7, -.35), new THREE.Vector2(R_WALL - 1.7, .05), new THREE.Vector2(R_WALL, .05), new THREE.Vector2(R_WALL, -.35), new THREE.Vector2(R_WALL - 1.7, -.35)], 72, Math.PI * .5 - .25, Math.PI + .5), wood);
    ledge.position.y = y; root.add(ledge);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(R_WALL - 1.6, .045, 5, 96, Math.PI + .5), brass); rail.rotation.x = Math.PI / 2; rail.rotation.z = -Math.PI - .25; rail.position.y = y + .95; root.add(rail);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .04, .95, 5), brass, 70); const m4 = new THREE.Matrix4();
    for (let k = 0; k < 70; k++) { const a = Math.PI * .5 - .25 + (k + .5) / 70 * (Math.PI + .5); m4.makeTranslation(Math.sin(a) * (R_WALL - 1.6), y + .5, Math.cos(a) * (R_WALL - 1.6)); posts.setMatrixAt(k, m4); }
    root.add(posts);
  }
  // tall wooden pillars between the bays
  {const n = 14, pil = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, H_WALL, .5), woodL, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let k = 0; k < n; k++) { const a = Math.PI * .5 - .25 + (k + .5) / n * (Math.PI + .5); e.set(0, a, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(Math.sin(a) * (R_WALL - .25), H_WALL / 2, Math.cos(a) * (R_WALL - .25)), q, new THREE.Vector3(1, 1, 1)); pil.setMatrixAt(k, m4); }
    root.add(pil);}

  // floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R_WALL, 72), new THREE.MeshLambertMaterial({ map: floorTexture() })); floor.rotation.x = -Math.PI / 2; root.add(floor);

  // spiral staircase up to the galleries (back left)
  {const cx = -11.2, cz = -9.6, steps = 64, turns = 2, top = LEVEL * 2, sr = 2.1;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, top + 1.2, 10), woodL); col.position.set(cx, (top + 1.2) / 2, cz); root.add(col);
    const st = new THREE.InstancedMesh(new THREE.BoxGeometry(sr, .14, .62), wood, steps), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const pts = [];
    for (let k = 0; k < steps; k++) { const a = k / steps * turns * Math.PI * 2, y = (k + 1) / steps * top; e.set(0, -a, 0); q.setFromEuler(e); const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); m4.compose(new THREE.Vector3(cx + d.x * sr / 2, y, cz + d.z * sr / 2), q, new THREE.Vector3(1, 1, 1)); st.setMatrixAt(k, m4); }
    for (let k = 0; k <= 96; k++) { const a = k / 96 * turns * Math.PI * 2, y = k / 96 * top + .95; pts.push(new THREE.Vector3(cx + Math.cos(a) * sr, y, cz + Math.sin(a) * sr)); }
    root.add(st);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .05, 5), brass));}

  // reading desks with candles near the walls (silhouettes that sell the scale)
  {const desk = new THREE.BoxGeometry(2.4, .9, 1.1);
    for (const [x, z, a] of [[9.5, -10.2, .7], [-6.5, -13.2, -.3], [12.6, -4.2, 1.2]]) {
      const d = new THREE.Mesh(desk, wood); d.position.set(x, .45, z); d.rotation.y = a; root.add(d);
      const book = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, .5), new THREE.MeshLambertMaterial({ color: 0xe8dcc0 })); book.position.set(x, .95, z); book.rotation.y = a + .3; root.add(book);
    }}

  // the shaft of light from the oculus onto the summoning circle
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 3.1, 20, 40, 1, true), beamMaterial(0xffe2a8, .32)); shaft.position.y = 10; shaft.material.uniforms.top.value = .42; root.add(shaft);
  const shaftCore = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.8, 20, 32, 1, true), beamMaterial(0xfff4d8, .16)); shaftCore.position.y = 10; shaftCore.material.uniforms.top.value = .38; root.add(shaftCore);
  const glow = glowTexture();
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: glow, color: 0xffd9a0, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); pool.rotation.x = -Math.PI / 2; pool.position.y = .015; root.add(pool);
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: runeTexture(), color: 0xc9a8ff, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending })); rune.rotation.x = -Math.PI / 2; rune.position.y = .03; root.add(rune);
  const warm = new THREE.PointLight(0xffd59a, 26, 22, 1.4); warm.position.set(0, 9, 0); root.add(warm);

  // dust in the light
  const DN = 260, dpos = new Float32Array(DN * 3), dsp = [];
  for (let i = 0; i < DN; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 2.6; dpos[i * 3] = Math.cos(a) * r; dpos[i * 3 + 1] = Math.random() * 14; dpos[i * 3 + 2] = Math.sin(a) * r; dsp.push(.08 + Math.random() * .18); }
  const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({ size: .07, map: glow, color: 0xffe9c0, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending })); root.add(dust);

  // floating light orbs (kept out of the way of the line-up)
  const ORBS = [], OC = [0xffd27a, 0xb79cff, 0x7fdcff, 0xffb070];
  for (let i = 0; i < 26; i++) {
    let x, z, y; do { const a = Math.PI * (.55 + Math.random() * .9) + Math.PI / 2, r = 6 + Math.random() * 9.5; x = Math.cos(a) * r; z = -Math.abs(Math.sin(a) * r); y = 2.5 + Math.random() * 12; } while (z > -3.5 && Math.abs(x) < 9 && y < 5);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: OC[i % OC.length], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const k = .45 + Math.random() * .7; s.scale.setScalar(k); s.position.set(x, y, z); root.add(s); ORBS.push({ s, x, y, z, k, ph: Math.random() * 6.283, sp: .3 + Math.random() * .5 });
  }
  // floating candles over the galleries, and tall ones along the walls: one draw call for the wax, one for all the flames
  {const F = [], Wx = []; for (let i = 0; i < 64; i++) { const a = Math.PI * (.52 + ((i * .618) % 1) * .96) + Math.PI / 2, r = 7.5 + ((i * .377) % 1) * 8, y = 6 + ((i * .271) % 1) * 9, x = Math.cos(a) * r, z = -Math.abs(Math.sin(a) * r); Wx.push([x, y, z, .55]); F.push({ x, y: y + .42, z, s: .5, col: 0xffa84e }); }
    for (let i = 0; i < 26; i++) { const a = Math.PI * (.5 + (i + .5) / 26) + Math.PI / 2, r = 14.4 - (i % 3) * .5, h = .7 + (i % 4) * .3, x = Math.cos(a) * r, z = -Math.abs(Math.sin(a) * r); Wx.push([x, h / 2, z, h]); F.push({ x, y: h + .16, z, s: .5, col: 0xff9a40 }); }
    const w = new THREE.InstancedMesh(new THREE.CylinderGeometry(.075, .085, 1, 7), new THREE.MeshLambertMaterial({ color: 0xf6ead0, emissive: 0x6a4a20 }), Wx.length), M = new THREE.Matrix4(); Wx.forEach(([x, y, z, h], i) => { M.makeScale(1, h, 1).setPosition(x, y, z); w.setMatrixAt(i, M); }); root.add(w, flames(F));
    for (const [x, z] of [[-9.5, -8.5], [9.5, -8.5]]) { const l = new THREE.PointLight(0xffa050, 46, 17, 1.3); l.position.set(x, 4.6, z); root.add(l); }}
  // a few books drifting in the air
  const FLY = []; {const BC = [0x7a1f24, 0x1f3566, 0x244a2f, 0x4b2a5e];
    for (let i = 0; i < 7; i++) { const b = new THREE.Group(), cm = new THREE.MeshLambertMaterial({ color: BC[i % 4] }); const cov = new THREE.Mesh(new THREE.BoxGeometry(.62, .14, .46), cm); const pg = new THREE.Mesh(new THREE.BoxGeometry(.58, .1, .42), new THREE.MeshLambertMaterial({ color: 0xe8dcc0 })); pg.position.x = .03; b.add(cov, pg);
      const a = Math.PI * (.62 + i / 7 * .76) + Math.PI / 2, r = 9 + (i % 3) * 2; b.position.set(Math.cos(a) * r, 4 + (i % 4) * 2.2, -Math.abs(Math.sin(a) * r)); root.add(b); FLY.push({ b, y: b.position.y, ph: i * 1.7 }); }}

  // raised tier where the back row stands (arcs around a point in front of the circle)
  const TIER_O = new THREE.Vector3(0, 0, 5), TIER_H = 1.3, tiers = [];
  for (const s of [-1, 1]) {
    const a0 = 14 * Math.PI / 180, a1 = 62 * Math.PI / 180;
    const prof = [new THREE.Vector2(9.9, 0), new THREE.Vector2(9.9, TIER_H), new THREE.Vector2(11.9, TIER_H), new THREE.Vector2(11.9, 0)];
    // lathe angle φ: x=r·sinφ, z=r·cosφ → the back arc is around φ=π
    const t = new THREE.Mesh(new THREE.LatheGeometry(prof, 24, s < 0 ? Math.PI + a0 : Math.PI - a1, a1 - a0), stone); t.position.copy(TIER_O); root.add(t);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(9.92, .035, 4, 40, a1 - a0), new THREE.MeshBasicMaterial({ color: s < 0 ? 0x2ee6d6 : 0xff4655 }));
    trim.rotation.x = Math.PI / 2; trim.rotation.z = s < 0 ? -Math.PI / 2 - a1 : -Math.PI / 2 + a0; trim.position.set(0, TIER_H + .01, 5); root.add(trim);
    tiers.push(t, trim);
  }

  /* ---------- teleport: each wizard becomes a beam of light that shoots up through the oculus ---------- */
  const BEAMS = [];
  function beamUp(list) {
    list.forEach(({ g, w, col }, i) => {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 26, 24, 1, true), beamMaterial(col, 0)); beam.position.set(g.position.x, 13, g.position.z); root.add(beam);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 26, 12, 1, true), beamMaterial(0xffffff, 0)); core.position.copy(beam.position); root.add(core);
      const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); flash.position.set(g.position.x, g.position.y + 1, g.position.z); flash.scale.setScalar(.1); root.add(flash);
      BEAMS.push({ g, w, beam, core, flash, t: -i * .05 - Math.random() * .04, by: g.position.y });
    });
  }
  function clearBeams() { for (const b of BEAMS) { root.remove(b.beam, b.core, b.flash); b.beam.geometry.dispose(); b.core.geometry.dispose(); b.g.scale.set(1, 1, 1); b.w.root.position.y = 0; b.g.visible = true; } BEAMS.length = 0; }

  function update(dt, t) {
    rune.rotation.z += dt * .12; rune.material.opacity = .62 + Math.sin(t * 1.7) * .14;
    shaft.material.uniforms.op.value = .3 + Math.sin(t * .6) * .04; pool.material.opacity = .5 + Math.sin(t * .6) * .06;
    for (let i = 0; i < DN; i++) { let y = dpos[i * 3 + 1] + dsp[i] * dt; if (y > 14) y = 0; dpos[i * 3 + 1] = y; dpos[i * 3] += Math.sin(t * .5 + i) * .002; }
    dgeo.attributes.position.needsUpdate = true;
    for (const o of ORBS) { o.s.position.set(o.x + Math.sin(t * o.sp + o.ph) * .35, o.y + Math.sin(t * o.sp * 1.3 + o.ph) * .45, o.z + Math.cos(t * o.sp + o.ph) * .35); o.s.scale.setScalar(o.k * (1 + Math.sin(t * 2.2 + o.ph) * .12)); }
    for (const f of FLY) { f.b.position.y = f.y + Math.sin(t * .7 + f.ph) * .35; f.b.rotation.set(Math.sin(t * .5 + f.ph) * .3, t * .25 + f.ph, Math.cos(t * .4 + f.ph) * .2); }
    for (const b of BEAMS) {
      b.t += dt; const T = b.t; if (T < 0) continue;
      const on = Math.min(1, T / .25), up = Math.max(0, T - .35);
      // 1) a column of light lands on the wizard  2) the wizard stretches into it and rises  3) the light shoots up and thins out
      b.beam.material.uniforms.op.value = 1.4 * on * (1 - Math.min(1, up / .7)); b.core.material.uniforms.op.value = 2.2 * on * (1 - Math.min(1, up / .55));
      const th = 1 - Math.min(1, up / .7) * .85; b.beam.scale.set(th, 1, th); b.core.scale.set(th, 1, th); b.beam.position.y = b.core.position.y = 13 + up * 18;
      const k = Math.min(1, Math.max(0, (T - .2) / .45)), ke = k * k;
      b.g.scale.set(1 - ke * .92, 1 + ke * 2.2, 1 - ke * .92); b.w.root.position.y = ke * 2.5; b.g.visible = k < 1;
      const fk = Math.max(0, 1 - Math.abs(T - .55) / .3); b.flash.material.opacity = fk; b.flash.scale.setScalar(.3 + fk * 3.2);
    }
  }
  return { root, tiers, rune, update, beamUp, clearBeams, setPhase(p) { for (const m of tiers) m.visible = p === 'lobby' || p === 'countdown'; } };
}
