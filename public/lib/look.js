// The look of the battlegrounds: one shader patch shared by every lit (Lambert) material on phones and projector.
//  · baked light map seen from above (torches, lanterns, crystals… with real wall shadows) + ambient occlusion: 1 texture read
//  · 4 travelling lights: spells light up walls, floor and wizards as they fly past
//  · large-scale colour variation on the arena surfaces, rim light on the wizards, ground mist and a glow toward the sun
//  · painted sky domes, wind for grass, and static batching (fewer draw calls)
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* ---------- tileable value noise ---------- */
export function noiseGrid(n, seed = 1) { let s = seed * 7919 % 2147483647 || 1; const a = new Float32Array(n * n); for (let i = 0; i < n * n; i++) { s = s * 16807 % 2147483647; a[i] = s / 2147483647; } return a; }
export function noiseAt(a, n, x, y) { // smooth, wraps every n
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % n) + n) % n, y0 = ((yi % n) + n) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
  const p = a[y0 * n + x0], q = a[y0 * n + x1], r = a[y1 * n + x0], t = a[y1 * n + x1]; return p + (q - p) * fx + (r - p) * fy + (p - q - r + t) * fx * fy;
}
function noiseTexture() {
  const S = 128, d = new Uint8Array(S * S * 4), a = noiseGrid(64, 3), b = noiseGrid(64, 9);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, i = (y * S + x) * 4;
    d[i] = 255 * (noiseAt(a, 4, u * 4, v * 4) * .55 + noiseAt(b, 8, u * 8, v * 8) * .3 + noiseAt(a, 16, u * 16, v * 16) * .15);
    d[i + 1] = 255 * (noiseAt(b, 8, u * 8, v * 8) * .6 + noiseAt(a, 32, u * 32, v * 32) * .4); d[i + 2] = 128; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;

/* ---------- shared uniforms ---------- */
const V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
export const NL = 3;
export const U = {
  nbLm: { value: blank }, nbBox: { value: V4(1, 1, 0, 0) }, nbLk: { value: V4(0, 0, 0, 0) },      // light map · half size + floor height · (light, AO, macro variation, -)
  nbNs: { value: noiseTexture() }, nbT: { value: 0 },
  nbSunD: { value: new THREE.Vector3(0, 1, 0) }, nbSunC: { value: new THREE.Color(1, 1, 1) }, nbFog: { value: V4(0, 0, .5, 0) }, // (mist, floor, mist falloff, sun glow)
  nbRim: { value: new THREE.Color(0, 0, 0) },
  nbDp: { value: Array.from({ length: NL }, () => V4(0, -99, 0, 0)) }, nbDc: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
};
const OFF = { lm: blank, box: [1, 1, 0], light: 0, ao: 0, macro: 0, mist: 0, base: 0, mistK: .5, glow: 0, rim: 0x000000, rimK: 0 };
let cur = null;
// choose the look for the scene about to be rendered (null = a scene without an arena: lobby, chamber…)
export function useLook(L) {
  if (cur === L) return; cur = L; const l = Object.assign({}, OFF, L || {});
  U.nbLm.value = l.lm; U.nbBox.value.set(.5 / l.box[0], .5 / l.box[1], l.box[2], 0); U.nbLk.value.set(l.light, l.ao, l.macro, 0);
  U.nbFog.value.set(l.mist, l.base, l.mistK, l.glow); if (l.sunDir) U.nbSunD.value.copy(l.sunDir); if (l.sunCol != null) new THREE.Color(l.sunCol).getRGB(U.nbSunC.value, THREE.SRGBColorSpace);
  U.nbRim.value.set(l.rim).multiplyScalar(l.rimK);
}

/* ---------- the patch ---------- */
const VPARS = `varying vec3 vNbW;
#ifdef NBG_SWAY
uniform float nbT;
#endif
`;
const VMAIN = `#ifdef NBG_SWAY
{ vec3 ip=vec3(0.);
#ifdef USE_INSTANCING
ip=instanceMatrix[3].xyz;
#endif
float sw=max(transformed.y,0.); transformed.x+=(sin(nbT*1.7+ip.x*.6+ip.z*.35)*.16+sin(nbT*4.1+ip.z*1.7)*.05)*sw; transformed.z+=cos(nbT*1.3+ip.x*.4)*.08*sw; }
#endif
`;
const VWORLD = `{ vec4 nbw=vec4(transformed,1.);
#ifdef USE_INSTANCING
nbw=instanceMatrix*nbw;
#endif
vNbW=(modelMatrix*nbw).xyz; }
`;
const FPARS = `varying vec3 vNbW;
uniform sampler2D nbLm; uniform sampler2D nbNs; uniform vec4 nbBox; uniform vec4 nbLk; uniform vec3 nbSunD; uniform vec3 nbSunC; uniform vec4 nbFog; uniform vec3 nbRim;
uniform vec4 nbDp[${NL}]; uniform vec3 nbDc[${NL}];
`;
const FALBEDO = `#if defined(NBG_SURF) && !defined(NBG_LITE)
{ vec2 q=vNbW.xz*.041+vNbW.y*vec2(.029,.053); float n1=texture2D(nbNs,q).r; float n2=texture2D(nbNs,q*3.7+.37).g;
diffuseColor.rgb*=1.+(mix(n1,n2,.45)-.5)*nbLk.z; }
#endif
`;
const FLIGHT = `{ vec3 nW=inverseTransformDirection(normal,viewMatrix); float hy=vNbW.y-nbBox.z;
vec4 lm=texture2D(nbLm,(vNbW.xz+nW.xz*.5)*nbBox.xy+.5);
float hq=1.+max(0.,abs(hy-1.5)-1.3)*.34; vec3 irr=lm.rgb*lm.rgb*(nbLk.x*(.72+.28*nW.y)/(hq*hq));
float aq=1.+max(hy,0.)*.62; float ao=1.-(1.-lm.a)*nbLk.y/(aq*aq);
#ifndef NBG_LITE
for(int i=0;i<${NL};i++){ vec3 d=nbDp[i].xyz-vNbW; float dd=dot(d,d),at=max(0.,1.-dd*nbDp[i].w); irr+=nbDc[i]*(at*at*at*(.45+.55*clamp(dot(nW,d),-.4,1.))); }
#endif
irr/=1.+max(irr.r,max(irr.g,irr.b))*.16;
reflectedLight.indirectDiffuse*=ao; reflectedLight.directDiffuse*=.45+.55*ao;
reflectedLight.directDiffuse+=irr*diffuseColor.rgb*RECIPROCAL_PI;
#ifndef NBG_SURF
float rf=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); reflectedLight.directDiffuse+=nbRim*(rf*rf*rf)*(.55+.45*nW.y)*(.35+diffuseColor.rgb);
#endif
}
`;
const FFOG = `#ifdef USE_FOG
{
#ifdef FOG_EXP2
float ff=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
#else
float ff=smoothstep(fogNear,fogFar,vFogDepth);
#endif
vec3 fc=fogColor;
#ifndef NBG_LITE
float sg=max(dot(normalize(vNbW-cameraPosition),nbSunD),0.); sg*=sg; fc=mix(fc,nbSunC,sg*sg*nbFog.w);
#endif
float mh=1.+max(vNbW.y-nbFog.y,0.)*nbFog.z*.7,md=max(vFogDepth-7.,0.)*.035; ff=1.-(1.-ff)*(1.-nbFog.x/(mh*mh)*md/(1.+md));
gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,ff); }
#endif
`;
let lite = false; export const isLite = () => lite;
// the light version of the look for modest GPUs: no relief, no travelling lights, no colour variation (about 30% less work per pixel)
export function setLite(on, ...scenes) { lite = !!on; for (const s of scenes) if (s) s.traverse(o => { const m = o.material; if (m && m.isMeshLambertMaterial) { if (lite && m.normalMap) m.normalMap = null; m.needsUpdate = true; } }); }
function patch(sh) {
  for (const k in U) sh.uniforms[k] = U[k];
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VPARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VMAIN).replace('#include <project_vertex>', '#include <project_vertex>\n' + VWORLD);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', (lite ? '#define NBG_LITE\n' : '') + '#include <common>\n' + FPARS).replace('#include <color_fragment>', '#include <color_fragment>\n' + FALBEDO)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FLIGHT).replace('#include <fog_fragment>', FFOG);
}
THREE.MeshLambertMaterial.prototype.onBeforeCompile = patch;
THREE.MeshLambertMaterial.prototype.customProgramCacheKey = () => 'nbg-look-6' + (lite ? 'L' : '');
export const surf = m => { m.defines = Object.assign({}, m.defines, { NBG_SURF: 1 }); return m; };

/* ---------- travelling lights (spells) ---------- */
const DL = Array.from({ length: NL }, () => ({ t: 1, life: 0 }));
// a light that follows `at` ({x,y,z}) for `life` seconds and fades out. Takes the slot closest to finishing.
export function spellLight(at, col, power = 9, radius = 9, life = .35) {
  let b = 0, w = 1e9; for (let i = 0; i < NL; i++) { const l = DL[i], left = (l.life - l.t) * (l.p || 0); if (left < w) { w = left; b = i; } }
  const c = new THREE.Color(col); DL[b] = { t: 0, life, at, p: power, r: radius, c }; return DL[b];
}
export function lightsTick(dt) { U.nbT.value += dt; for (let i = 0; i < NL; i++) { const l = DL[i], p = U.nbDp.value[i], c = U.nbDc.value[i]; if (l.t >= l.life || !l.at) { if (p.w) { p.set(0, -99, 0, 0); c.set(0, 0, 0); } continue; }
  l.t += dt; const k = Math.max(0, 1 - l.t / l.life), a = l.p * .62 * Math.min(1, k * 1.8); p.set(l.at.x, l.at.y, l.at.z, 1 / (l.r * l.r)); c.set(l.c.r * a, l.c.g * a, l.c.b * a); } }

/* ---------- the light map: coloured lamps with wall shadows + ambient occlusion, computed once per map ---------- */
export function bakeLight(M, lamps) {
  const W = M.W + 1.5, D = M.D + 1.5, N = 256, H = Math.max(64, Math.round(N * D / W)), sx = 2 * W / N, sz = 2 * D / H;
  const solid = new Uint8Array(N * H), occ = new Float32Array(N * H);
  for (const b of M.BLOCKS) { if (b.k === 'leaf') continue; const h = b.y1 - b.y0, low = b.y0 < M.BASE + 1.2 || b.y0 < .6; const c = b.c ?? 1, s = b.s ?? 0, r = Math.hypot(b.w, b.d) / 2;
    const tall = low && b.y1 > 1.7, k = low ? Math.min(1, .35 + h * .35) : .3;
    for (let j = Math.max(0, Math.floor((b.z - r + D) / sz)); j <= Math.min(H - 1, Math.ceil((b.z + r + D) / sz)); j++) for (let i = Math.max(0, Math.floor((b.x - r + W) / sx)); i <= Math.min(N - 1, Math.ceil((b.x + r + W) / sx)); i++) {
      const px = (i + .5) * sx - W - b.x, pz = (j + .5) * sz - D - b.z, lx = px * c - pz * s, lz = px * s + pz * c; if (Math.abs(lx) > b.w / 2 || Math.abs(lz) > b.d / 2) continue;
      const q = j * N + i; if (tall) solid[q] = 1; occ[q] = Math.max(occ[q], k); } }
  const box = (a, rx, rz) => { const t = new Float32Array(a.length); for (let j = 0; j < H; j++) { let s = 0; for (let i = -rx; i <= rx; i++) s += a[j * N + Math.min(N - 1, Math.max(0, i))]; for (let i = 0; i < N; i++) { t[j * N + i] = s / (2 * rx + 1); s += a[j * N + Math.min(N - 1, i + rx + 1)] - a[j * N + Math.max(0, i - rx)]; } }
    const o = new Float32Array(a.length); for (let i = 0; i < N; i++) { let s = 0; for (let j = -rz; j <= rz; j++) s += t[Math.min(H - 1, Math.max(0, j)) * N + i]; for (let j = 0; j < H; j++) { o[j * N + i] = s / (2 * rz + 1); s += t[Math.min(H - 1, j + rz + 1) * N + i] - t[Math.max(0, j - rz) * N + i]; } } return o; };
  const rx = Math.max(1, Math.round(.7 / sx)), rz = Math.max(1, Math.round(.7 / sz)); const near = box(box(occ, rx, rz), rx, rz), wide = box(box(occ, rx * 3, rz * 3), rx * 3, rz * 3);
  const L = new Float32Array(N * H * 3), C = new THREE.Color();
  for (const l of lamps) { C.set(l.col); const R = l.r, li = (l.x + W) / sx, lj = (l.z + D) / sz;
    for (let j = Math.max(0, Math.floor(lj - R / sz)); j <= Math.min(H - 1, lj + R / sz); j++) for (let i = Math.max(0, Math.floor(li - R / sx)); i <= Math.min(N - 1, li + R / sx); i++) {
      const dx = (i + .5 - li) * sx, dz = (j + .5 - lj) * sz, d = Math.hypot(dx, dz); if (d > R) continue; let f = 1 - d / R; f = f * f * l.i; if (f < .004) continue;
      const n = Math.ceil(d / (sx * 1.3)); let bl = 0; for (let s = 1; s < n; s++) { const t = s / n; if (solid[Math.floor(lj + (j + .5 - lj) * t) * N + Math.floor(li + (i + .5 - li) * t)]) { if (++bl > 1) break; } } if (bl > 1) f *= .06;
      const q = (j * N + i) * 3; L[q] += C.r * f; L[q + 1] += C.g * f; L[q + 2] += C.b * f; } }
  const d = new Uint8Array(N * H * 4), ch = [0, 1, 2].map(k => { const a = new Float32Array(N * H); for (let q = 0; q < N * H; q++) a[q] = L[q * 3 + k]; return box(a, 1, 1); });
  for (let q = 0; q < N * H; q++) { for (let k = 0; k < 3; k++) d[q * 4 + k] = 255 * Math.sqrt(Math.min(1, ch[k][q] / 4)); d[q * 4 + 3] = 255 * Math.max(.12, 1 - Math.min(1, near[q] * 1.15) * .72 - wide[q] * .45); }
  const t = new THREE.DataTexture(d, N, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { lm: t, box: [W, D, M.BASE < 0 ? M.BASE : 0] };
}

/* ---------- painted sky dome ---------- */
// stops: vertical gradient (0 = zenith … 1 = horizon); clouds: {col, shade, cover, soft, y0, y1, scale}; sun: {dir, col, size, halo}; stars: n
export function skyDome(stops, o = {}) {
  const W = o.w || 1024, H = W / 4, c = cv(W, H), g = c.getContext('2d'); // upper half of the sphere + a little below the horizon
  const gr = g.createLinearGradient(0, 0, 0, H * .92); stops.forEach(([k, col]) => gr.addColorStop(k, col)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const TOP = Math.PI * .56, px = d => { const n = d.clone().normalize(); return [((Math.atan2(n.z, -n.x) / (2 * Math.PI)) + 1) % 1 * W, Math.acos(n.y) / TOP * H]; };
  if (o.stars) { let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < o.stars; i++) { const y = r() * H * .85, a = (.25 + r() * .75) * (1 - y / H); g.fillStyle = `rgba(${220 + r() * 35},${225 + r() * 30},255,${a})`; const z = r() < .06 ? 2.2 : 1.1; g.fillRect(r() * W, y, z, z); } }
  if (o.sun) { const [x, y] = px(o.sun.dir), col = o.sun.col, R = o.sun.halo || 200; const rgba = (k) => { const q = new THREE.Color(col).getStyle().replace('rgb', 'rgba').replace(')', ',' + k + ')'); return q; };
    for (const ox of [0, -W, W]) { g.globalCompositeOperation = 'lighter'; const h = g.createRadialGradient(x + ox, y, 0, x + ox, y, R); h.addColorStop(0, rgba(.9)); h.addColorStop(.12, rgba(.5)); h.addColorStop(.4, rgba(.16)); h.addColorStop(1, rgba(0)); g.fillStyle = h; g.fillRect(x + ox - R, y - R, 2 * R, 2 * R);
      g.globalCompositeOperation = 'source-over'; if (o.sun.size) { g.fillStyle = o.sun.disc || '#fff8e8'; g.beginPath(); g.ellipse(x + ox, y, o.sun.size / Math.max(.4, Math.sin(y / H * TOP)), o.sun.size, 0, 0, 7); g.fill(); if (o.sun.moon) { g.fillStyle = 'rgba(150,160,200,.35)'; for (const [a, b, q] of [[-.3, -.2, .28], [.25, .3, .2], [.3, -.35, .14], [-.15, .45, .12]]) { g.beginPath(); g.arc(x + ox + a * o.sun.size, y + b * o.sun.size, q * o.sun.size, 0, 7); g.fill(); } } } } }
  if (o.clouds) { const k = o.clouds, w = W / 2, h = H / 2, cc = cv(w, h), q = cc.getContext('2d'), im = q.createImageData(w, h), D = im.data, a = noiseGrid(64, k.seed || 5), b = noiseGrid(64, 21); const A = new THREE.Color(k.col), B = new THREE.Color(k.shade), hex = z => { const r = {}; z.getRGB(r, THREE.SRGBColorSpace); return [r.r * 255, r.g * 255, r.b * 255]; }, ca = hex(A), cb = hex(B); const sc = k.scale || 1;
    const f = (u, v) => noiseAt(a, 8, u * 8, v * 3 * sc) * .5 + noiseAt(b, 16, u * 16, v * 6 * sc) * .26 + noiseAt(a, 32, u * 32, v * 13 * sc) * .14 + noiseAt(b, 64, u * 64, v * 26 * sc) * .1;
    for (let y = 0; y < h; y++) { const v = y / h, band = Math.min(1, Math.max(0, (v - (k.y0 ?? .1)) / .25)) * Math.min(1, Math.max(0, ((k.y1 ?? .95) - v) / .12)); if (band <= 0) continue;
      for (let x = 0; x < w; x++) { const u = x / w, n = f(u, v), e = Math.min(1, Math.max(0, (n - (1 - (k.cover ?? .5))) / (k.soft ?? .16))) * band; if (e <= 0) continue; const lit = Math.min(1, Math.max(0, .5 + (n - f(u, v - .035)) * 5)); const i = (y * w + x) * 4;
        for (let z = 0; z < 3; z++) D[i + z] = cb[z] + (ca[z] - cb[z]) * lit; D[i + 3] = 255 * e * (k.op ?? .92); } }
    q.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(cc, 0, 0, W, H); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 2;
  const m = new THREE.Mesh(new THREE.SphereGeometry(200, 40, 14, 0, Math.PI * 2, 0, TOP), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  m.renderOrder = -20; m.frustumCulled = false; m.userData.noCast = m.userData.live = true; m.onBeforeRender = (r, s, cam) => { const e = cam.matrixWorld.elements; m.matrixWorld.elements[12] = e[12]; m.matrixWorld.elements[13] = e[13] - 6; m.matrixWorld.elements[14] = e[14]; };
  return m;
}

/* ---------- flames: every torch, candle and brazier of a map in one draw call ---------- */
export function flames(list) { // {x,y,z,s,col}
  const n = list.length, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2), C = new THREE.Color();
  list.forEach((f, i) => { p.set([f.x, f.y, f.z], i * 3); C.set(f.col || 0xffa040); c.set([C.r, C.g, C.b], i * 3); s.set([f.s || .8, f.ph ?? (i * 2.399) % 6.28], i * 2); });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('col', new THREE.BufferAttribute(c, 3)); g.setAttribute('sz', new THREE.BufferAttribute(s, 2));
  const m = new THREE.ShaderMaterial({ uniforms: { nbT: U.nbT, h: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float h;attribute vec3 col;attribute vec2 sz;varying vec3 vc;varying float ph;varying float vf;void main(){vc=col;ph=sz.y;vec4 mv=modelViewMatrix*vec4(position,1.);vf=smoothstep(95.,30.,-mv.z);gl_PointSize=min(h,sz.x*4.2*h*projectionMatrix[1][1]/max(.2,-mv.z));gl_Position=projectionMatrix*mv;}',
    fragmentShader: `uniform float nbT;varying vec3 vc;varying float ph;varying float vf;void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;float t=nbT*7.+ph*9.;
      float fl=.88+.12*sin(t*1.3)*sin(t*.7+1.);float halo=max(0.,1.-length(q));halo=halo*halo*halo*.55*fl;
      vec2 f=q*3.6;f.y+=.25;f.x+=sin(f.y*3.-t)*.13*max(0.,f.y+.4);float w=mix(.62,.05,clamp((f.y+.6)/1.7,0.,1.));float b=smoothstep(w,w*.25,abs(f.x))*smoothstep(-.75,-.35,f.y)*smoothstep(1.15,.5,f.y);
      float core=smoothstep(w*.55,0.,abs(f.x))*smoothstep(.6,-.3,f.y)*b;vec3 c=vc*halo+mix(vc,vec3(1.,.93,.7),core)*b*1.3;gl_FragColor=vec4(c*vf,1.);}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.userData.live = true; o.renderOrder = 3; const sz = new THREE.Vector2(); o.onBeforeRender = r => { r.getDrawingBufferSize(sz); m.uniforms.h.value = (r.getRenderTarget() ? r.getRenderTarget().height : sz.y) * .5; }; return o;
}

/* ---------- static batching ---------- */
const FL = (a, n, def) => { const o = new Float32Array(n * a.itemSize); for (let i = 0; i < n; i++) for (let k = 0; k < a.itemSize; k++) o[i * a.itemSize + k] = a.getComponent(i, k); return new THREE.BufferAttribute(o, a.itemSize); };
// joins every mesh that never moves and shares the same kind of material. `tick(t)` advances the theme so moving parts are detected and left alone.
export function batchStatic(root, tick) {
  root.updateMatrixWorld(true); const all = []; const bb = new THREE.Box3();
  root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !o.userData.live) all.push(o); });
  const snap = o => [...o.matrixWorld.elements.map(v => Math.round(v * 1e4)), o.visible, o.material.opacity, o.material.color && o.material.color.getHex(), o.geometry.attributes.position.version].join();
  const vis = o => { for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false; return true; };
  if (tick) { const s0 = all.map(snap); const moved = new Set(); for (const t of [.6, 1.7, 3.1]) { tick(t); root.updateMatrixWorld(true); all.forEach((o, i) => { if (snap(o) !== s0[i]) moved.add(o); }); } for (const o of moved) o.userData.live = true; }
  const groups = new Map();
  for (const o of all) { const m = o.material; if (o.userData.live || m.transparent || m.isShaderMaterial || !vis(o) || m.wireframe) continue; bb.setFromObject(o); if (bb.isEmpty()) continue;
    const over = bb.min.y >= 3 && bb.max.y - bb.min.y <= 16, g = o.geometry;
    const key = [m.type, m.map ? m.map.uuid : '-', m.normalMap ? m.normalMap.uuid : '-', m.color ? m.color.getHex() : '', m.emissive ? m.emissive.getHex() + ':' + m.emissiveIntensity : '', m.side, m.vertexColors, m.flatShading, m.alphaTest, m.fog, JSON.stringify(m.defines || 0), o.castShadow, o.receiveShadow, o.renderOrder, over].join('|');
    let G = groups.get(key); if (!G) groups.set(key, G = { m, over, o, list: [] }); G.list.push(o); }
  let saved = 0;
  for (const G of groups.values()) { if (G.list.length < 2) continue; const geos = [];
    for (const o of G.list) { const s = o.geometry, n = s.attributes.position.count, g = new THREE.BufferGeometry(); g.setAttribute('position', FL(s.attributes.position, n)); if (s.attributes.normal) g.setAttribute('normal', FL(s.attributes.normal, n));
      if (s.index) g.setIndex(Array.from(s.index.array)); else g.setIndex(Array.from({ length: n }, (_, i) => i)); if (!s.attributes.normal) g.computeVertexNormals();
      const uv = new Float32Array(n * 2); if (s.attributes.uv) for (let i = 0; i < n; i++) { uv[i * 2] = s.attributes.uv.getX(i); uv[i * 2 + 1] = s.attributes.uv.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (G.m.vertexColors) { const c = new Float32Array(n * 3).fill(1), a = s.attributes.color; if (a) for (let i = 0; i < n; i++) { c[i * 3] = a.getX(i); c[i * 3 + 1] = a.getY(i); c[i * 3 + 2] = a.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      g.applyMatrix4(o.matrixWorld); if (o.matrixWorld.determinant() < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } geos.push(g); }
    const mg = mergeGeometries(geos); if (!mg) { console.warn('batch', G.m.type); continue; } geos.forEach(g => g.dispose());
    const mesh = new THREE.Mesh(mg, G.m.clone()); mesh.material.defines = G.m.defines; mesh.castShadow = G.o.castShadow; mesh.receiveShadow = G.o.receiveShadow; mesh.renderOrder = G.o.renderOrder; mesh.matrixAutoUpdate = false; mesh.userData.batch = G.list.length; saved += G.list.length - 1;
    for (const o of G.list) { if (o.children.length) { o.geometry = new THREE.BufferGeometry(); o.visible = true; o.layers.disableAll(); } else o.removeFromParent(); if (!o.userData.prop) o.geometry.dispose(); }
    root.add(mesh); }
  // empty groups left behind by the props
  const empty = []; root.traverse(o => { if (o !== root && (o.type === 'Group' || o.type === 'Object3D') && !o.children.length) empty.push(o); }); empty.forEach(o => { let p = o; while (p && p !== root && !p.children.length) { const q = p.parent; p.removeFromParent(); p = q; } });
  return saved;
}

// frees what one wizard owns on the GPU when he leaves or changes (his cached body parts and textures stay for the others)
export function freeWizard(g, body) { for (const c of g.children) { if (c === body) continue; c.traverse(o => { if (o.isMesh && o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.material) { if (o.isSprite && o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose(); o.material.dispose(); } }); }
  if (body) body.traverse(o => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); if (o.material) { if (o.material.alphaMap) o.material.alphaMap.dispose(); o.material.dispose(); } }); g.removeFromParent(); }
