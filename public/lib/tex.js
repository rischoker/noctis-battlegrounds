// Procedural materials (no downloads): every texture is painted together with its height, which becomes a normal map,
// so stones, planks, bark and book spines catch the sun, the torches and the spells.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade)
import * as THREE from 'three';

let seed = 7; export const reseed = n => { seed = n; }; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cfg = { relief: true, nSize: 512 }; export const setRelief = (on, n = 512) => { cfg.relief = on; cfg.nSize = n; };
const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const C3 = new THREE.Color(), hsl = {};
export const shade = (hex, k) => { C3.set(hex); C3.multiplyScalar(k); return '#' + C3.getHexString(); };
// lighter/darker + a little hue and saturation drift: hand-painted feel
const vary = (hex, k = .1, hue = .012) => { C3.set(hex).getHSL(hsl, THREE.SRGBColorSpace); C3.setHSL((hsl.h + (rnd() - .5) * 2 * hue + 1) % 1, Math.min(1, hsl.s * (.88 + rnd() * .28)), Math.min(1, Math.max(0, hsl.l * (1 + (rnd() - .5) * 2 * k))), THREE.SRGBColorSpace); return '#' + C3.getHexString(); };
const G = v => { v = Math.max(0, Math.min(255, v | 0)); return `rgb(${v},${v},${v})`; };

let grainC = null; function grain() { // soft tileable grain, multiplied over everything
  if (grainC) return grainC; const S = 256; grainC = mk(S); const g = grainC.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); let s = 99; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { const x = r() * S, y = r() * S, q = 10 + r() * 34, a = .02 + r() * .05, d = r() < .5; for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) { if (x + ox + q < 0 || x + ox - q > S || y + oy + q < 0 || y + oy - q > S) continue; const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); gr.addColorStop(0, d ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + ox - q, y + oy - q, 2 * q, 2 * q); } }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${r() * .09})`; const z = 1 + r() * 2; g.fillRect(r() * S, r() * S, z, z); } return grainC;
}
function normalFrom(h, S, k) {
  const N = Math.min(S, cfg.nSize), c = mk(N), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(h, 0, 0, N, N); const s = g.getImageData(0, 0, N, N).data, o = g.createImageData(N, N), d = o.data, K = k * N / 512;
  for (let y = 0; y < N; y++) { const yu = ((y + N - 1) % N) * N, yd = ((y + 1) % N) * N, y0 = y * N; for (let x = 0; x < N; x++) { const xl = (x + N - 1) % N, xr = (x + 1) % N;
    const l = s[(y0 + xl) * 4] * 2 + s[(yu + xl) * 4] + s[(yd + xl) * 4], r = s[(y0 + xr) * 4] * 2 + s[(yu + xr) * 4] + s[(yd + xr) * 4], t = s[(yu + x) * 4] * 2 + s[(yu + xl) * 4] + s[(yu + xr) * 4], b = s[(yd + x) * 4] * 2 + s[(yd + xl) * 4] + s[(yd + xr) * 4];
    let nx = (l - r) / 1020 * K, ny = (b - t) / 1020 * K; const q = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (y0 + x) * 4; d[i] = 127.5 + nx * q * 127.5; d[i + 1] = 127.5 + ny * q * 127.5; d[i + 2] = 127.5 + q * 127.5; d[i + 3] = 255; } }
  g.putImageData(o, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
export function canvasTex(size, draw, w = size) { const c = mk(w, size); draw(c.getContext('2d'), size, w); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
// paint(g colour, h height, S) → texture with its normal map in userData.n; k = relief strength
export function relief(size, k, paint, gr = 1) {
  const c = mk(size), hc = mk(size), g = c.getContext('2d'), h = hc.getContext('2d'); h.fillStyle = '#808080'; h.fillRect(0, 0, size, size); paint(g, h, size);
  if (gr) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = gr; for (let x = 0; x < size; x += 256) for (let y = 0; y < size; y += 256) g.drawImage(grain(), x, y); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (cfg.relief) t.userData = { n: normalFrom(hc, size, k) }; return t;
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
// one hewn stone: body, light on the upper edge, shadow on the lower one, chips and cracks; mirrored across the tile border
function stone(g, h, S, x, y, w, ht, col, o = {}) {
  const c = vary(col, o.k ?? .13), lift = 150 + rnd() * 70, r = Math.min(w, ht) * (o.round ?? .14), crack = rnd() < (o.crack ?? .12), chip = rnd() < .25, cx = rnd(), cy = rnd(), a0 = rnd() * 6, st = rnd() < .3, sx = rnd();
  for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) { const X = x + ox, Y = y + oy; if (X + w < 0 || X > S || Y + ht < 0 || Y > S) continue;
    rr(g, X, Y, w, ht, r); g.fillStyle = c; g.fill(); g.save(); g.clip();
    const v = g.createLinearGradient(0, Y, 0, Y + ht); v.addColorStop(0, 'rgba(255,250,235,.2)'); v.addColorStop(.22, 'rgba(255,250,235,.03)'); v.addColorStop(.75, 'rgba(20,10,30,0)'); v.addColorStop(1, 'rgba(20,10,30,.26)'); g.fillStyle = v; g.fillRect(X, Y, w, ht);
    if (st) { const q = g.createLinearGradient(0, Y, 0, Y + ht); q.addColorStop(0, 'rgba(30,25,35,.16)'); q.addColorStop(1, 'rgba(30,25,35,0)'); g.fillStyle = q; g.fillRect(X + w * sx * .6, Y, w * .3, ht); }
    if (chip) { g.fillStyle = 'rgba(20,12,24,.16)'; g.beginPath(); g.arc(X + (cx < .5 ? 0 : w), Y + (cy < .5 ? 0 : ht), 5 + ht * .16, 0, 7); g.fill(); } g.restore();
    for (let i = 0; i < 4; i++) { rr(h, X + i * 1.5, Y + i * 1.5, w - i * 3, ht - i * 3, r); h.fillStyle = G(60 + (lift - 60) * (i + 1) / 4); h.fill(); }
    if (chip) { h.fillStyle = G(lift * .6); h.beginPath(); h.arc(X + (cx < .5 ? 2 : w - 2), Y + (cy < .5 ? 2 : ht - 2), 4 + ht * .14, 0, 7); h.fill(); }
    if (crack) { let px = X + w * (.2 + cx * .6), py = Y; g.strokeStyle = 'rgba(25,14,28,.42)'; h.strokeStyle = G(70); g.lineWidth = 1.6; h.lineWidth = 2.4; g.beginPath(); h.beginPath(); g.moveTo(px, py); h.moveTo(px, py); for (let i = 1; i <= 5; i++) { px += Math.sin(a0 + i * 2.3) * w * .08; py = Y + ht * i / 5 * (.55 + cy * .45); g.lineTo(px, py); h.lineTo(px, py); } g.stroke(); h.stroke(); } }
}
// coursed masonry: rows of different heights, blocks of different lengths (rows≈courses per tile, cols≈blocks per course)
export function bricks(base, mortar, rows = 7, cols = 3, o = {}) {
  return relief(512, 5, (g, h, S) => {
    g.fillStyle = shade(mortar, .82); g.fillRect(0, 0, S, S); h.fillStyle = G(46); h.fillRect(0, 0, S, S); const hs = []; let sum = 0; for (let r = 0; r < rows; r++) { const v = .78 + rnd() * .5; hs.push(v); sum += v; } let y = 0;
    for (let r = 0; r < rows; r++) { const ht = hs[r] / sum * S, ws = []; let q = 0; const n = Math.max(2, cols + (rnd() < .4 ? (rnd() < .5 ? -1 : 1) : 0)); for (let c = 0; c < n; c++) { const v = .65 + rnd() * .75; ws.push(v); q += v; } let x = rnd() * S; for (let c = 0; c < n; c++) { const w = ws[c] / q * S; stone(g, h, S, x % S + 2.5, y + 2.5, w - 5, ht - 5, base, o); x += w; } y += ht; }
    // moss: dense little tufts creeping out of the joints
    if (o.moss) { let yy = 0; const seams = hs.map(v => yy += v / sum * S); for (let i = 0; i < 26; i++) { const x = rnd() * S, y = seams[Math.floor(rnd() * seams.length)], L = 14 + rnd() * 46; for (let k = 0; k < 90; k++) { const u = (rnd() + rnd() - 1), X = (x + u * L + S) % S, Y = (y + (rnd() - .35) * 26 * (1 - Math.abs(u)) + S) % S, z = 1.5 + rnd() * 2.6; g.fillStyle = vary(o.moss, .42, .03); g.beginPath(); g.arc(X, Y, z, 0, 7); g.fill(); if (k % 3 === 0) { h.fillStyle = G(170 + rnd() * 80); h.beginPath(); h.arc(X, Y, z, 0, 7); h.fill(); } } } }
  });
}
export function flagstones(base, gap, o = {}) {
  return relief(512, 4, (g, h, S) => {
    g.fillStyle = shade(gap, .8); g.fillRect(0, 0, S, S); h.fillStyle = G(50); h.fillRect(0, 0, S, S); const n = 4, c = S / n, used = new Uint8Array(n * n);
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) { if (used[r * n + q]) continue; const right = q < n - 1 && !used[r * n + q + 1], down = r < n - 1; let w = 1, d = 1; const k = rnd(); if (k < .28 && right) w = 2; else if (k < .5 && down) d = 2; for (let a = 0; a < d; a++) for (let b = 0; b < w; b++) used[(r + a) * n + q + b] = 1;
      if (w === 1 && d === 1 && k > .85) { stone(g, h, S, q * c + 3, r * c + 3, c / 2 - 5, c - 6, base, { k: .1, round: .1, crack: .1 }); stone(g, h, S, q * c + c / 2 + 1, r * c + 3, c / 2 - 4, c - 6, base, { k: .1, round: .1, crack: .1 }); } else stone(g, h, S, q * c + 3, r * c + 3, w * c - 6, d * c - 6, base, { k: .1, round: .09, crack: .22 }); }
    if (o.moss) for (let i = 0; i < 60; i++) { const v = rnd() < .5, p = Math.floor(rnd() * n) * c, x = v ? p : rnd() * S, y = v ? rnd() * S : p; for (let k = 0; k < 7; k++) { g.fillStyle = vary(o.moss, .3) + 'cc'; g.beginPath(); g.arc(x + (rnd() - .5) * 22, y + (rnd() - .5) * 22, 2 + rnd() * 5, 0, 7); g.fill(); } }
  });
}
export function planks(base, n = 6) {
  return relief(512, 4, (g, h, S) => {
    const ht = S / n; for (let i = 0; i < n; i++) { const y = i * ht, cut = rnd() * S; for (const [x0, x1] of [[cut - S, cut], [cut, cut + S]]) { const c = vary(base, .16, .008); g.fillStyle = c; g.fillRect(x0, y, x1 - x0, ht); h.fillStyle = G(150 + rnd() * 60); h.fillRect(x0, y, x1 - x0, ht); }
      for (let k = 0; k < 16; k++) { const yy = y + 4 + rnd() * (ht - 8), a = .05 + rnd() * .12, ph = rnd() * 6, am = 1 + rnd() * 4; g.strokeStyle = rnd() < .7 ? `rgba(30,14,8,${a})` : `rgba(255,225,180,${a * .7})`; h.strokeStyle = `rgba(60,60,60,${a * 2})`; g.lineWidth = h.lineWidth = 1 + rnd() * 2; g.beginPath(); h.beginPath(); for (let x = 0; x <= S; x += 32) { const q = yy + Math.sin(x / S * 6.283 * 2 + ph) * am; x ? (g.lineTo(x, q), h.lineTo(x, q)) : (g.moveTo(x, q), h.moveTo(x, q)); } g.stroke(); h.stroke(); }
      if (rnd() < .6) { const x = rnd() * S, yy = y + ht * (.3 + rnd() * .4); for (let q = 4; q > 0; q--) { g.strokeStyle = 'rgba(40,18,10,.3)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, yy, q * 4, q * 2.4, 0, 0, 7); g.stroke(); } g.fillStyle = 'rgba(40,18,10,.5)'; g.beginPath(); g.ellipse(x, yy, 4, 2.4, 0, 0, 7); g.fill(); h.fillStyle = G(110); h.beginPath(); h.ellipse(x, yy, 6, 4, 0, 0, 7); h.fill(); }
      const v = g.createLinearGradient(0, y, 0, y + ht); v.addColorStop(0, 'rgba(255,235,200,.16)'); v.addColorStop(.2, 'rgba(255,235,200,0)'); v.addColorStop(.8, 'rgba(20,8,10,0)'); v.addColorStop(1, 'rgba(20,8,10,.3)'); g.fillStyle = v; g.fillRect(0, y, S, ht);
      g.fillStyle = 'rgba(18,8,8,.75)'; g.fillRect(0, y + ht - 4, S, 4); g.fillRect(cut, y, 4, ht); h.fillStyle = G(30); h.fillRect(0, y + ht - 5, S, 5); h.fillRect(cut, y, 5, ht);
      for (const x of [cut - 14, cut + 18]) for (const q of [.25, .75]) { const X = (x + S) % S; g.fillStyle = 'rgba(20,16,22,.7)'; g.beginPath(); g.arc(X, y + ht * q, 3.6, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(X - 1.5, y + ht * q - 2, 2, 2); h.fillStyle = G(240); h.beginPath(); h.arc(X, y + ht * q, 4, 0, 7); h.fill(); } }
  });
}
// checkered marble with veins and a thin gold inlay
export function marble(a, b, o = {}) {
  return relief(512, 2.4, (g, h, S) => { const c = S / 2; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const col = (i + j) % 2 ? b : a; g.save(); g.beginPath(); g.rect(i * c, j * c, c, c); g.clip(); g.fillStyle = col; g.fillRect(i * c, j * c, c, c); const dark = (i + j) % 2;
      for (let k = 0; k < 9; k++) { const x = i * c + rnd() * c, y = j * c + rnd() * c, q = 30 + rnd() * 70, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, dark ? 'rgba(255,255,255,.08)' : 'rgba(120,100,130,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(i * c, j * c, c, c); }
      for (let k = 0; k < 7; k++) { let x = i * c + rnd() * c, y = j * c; g.strokeStyle = dark ? `rgba(220,230,255,${.08 + rnd() * .16})` : `rgba(90,75,100,${.08 + rnd() * .16})`; g.lineWidth = .7 + rnd() * 2; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 9; s++) { x += (rnd() - .5) * 60; y += c / 8; g.lineTo(x, y); } g.stroke(); } g.restore(); }
    h.fillStyle = G(200); h.fillRect(0, 0, S, S); h.fillStyle = G(90); g.fillStyle = o.inlay || 'rgba(20,14,28,.5)'; for (let i = 0; i <= 2; i++) { g.fillRect(i * c - 2.5, 0, 5, S); g.fillRect(0, i * c - 2.5, S, 5); h.fillRect(i * c - 3, 0, 6, S); h.fillRect(0, i * c - 3, S, 6); }
  }, .7);
}
export function books() {
  const pal = ['#8f2632', '#28509a', '#37813f', '#8a5f24', '#5f3590', '#b08a2e', '#2f7488', '#7a2a66', '#b9612f', '#42426a', '#d8c7a0'];
  return relief(512, 5, (g, h, S) => { g.fillStyle = '#1c100c'; g.fillRect(0, 0, S, S); h.fillStyle = G(20); h.fillRect(0, 0, S, S); const rows = 4, ht = S / rows;
    for (let r = 0; r < rows; r++) { const y0 = r * ht, fl = y0 + ht - 16; g.fillStyle = vary('#6a4224', .08); g.fillRect(0, fl, S, 16); g.fillStyle = 'rgba(255,220,160,.28)'; g.fillRect(0, fl, S, 3); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, fl + 13, S, 3); h.fillStyle = G(235); h.fillRect(0, fl, S, 16); let x = 3;
      while (x < S - 10) { const k = rnd(); if (k < .05) { x += 14 + rnd() * 18; continue; } const w = Math.min(S - x - 2, 13 + rnd() * 22), bh = ht * (.56 + rnd() * .27), col = vary(pal[Math.floor(rnd() * pal.length)], .16), y = fl - bh, lean = k > .93 ? .14 : 0; g.save(); h.save(); if (lean) { for (const q of [g, h]) { q.translate(x + w, fl); q.rotate(-lean); q.translate(-x - w, -fl); } }
        const v = g.createLinearGradient(x, 0, x + w, 0); v.addColorStop(0, shade(col, .55)); v.addColorStop(.35, shade(col, 1.25)); v.addColorStop(1, shade(col, .5)); g.fillStyle = v; rr(g, x, y, w - 1.5, bh, 3); g.fill(); for (let i = 0; i < 4; i++) { h.fillStyle = G(90 + i * 32); rr(h, x + i * w * .09, y, w - 1.5 - i * w * .18, bh, 3); h.fill(); }
        g.fillStyle = 'rgba(255,214,120,.8)'; g.fillRect(x + 1.5, y + bh * .13, w - 4.5, 2.5); g.fillRect(x + 1.5, y + bh * .8, w - 4.5, 2.5); if (w > 22) { g.fillRect(x + 1.5, y + bh * .19, w - 4.5, 1.2); g.beginPath(); g.arc(x + w / 2 - .7, y + bh * .46, Math.min(6, w * .2), 0, 7); g.fill(); } g.restore(); h.restore(); x += w; } 
      const v = g.createLinearGradient(0, y0, 0, y0 + ht * .4); v.addColorStop(0, 'rgba(8,2,10,.62)'); v.addColorStop(1, 'rgba(8,2,10,0)'); g.fillStyle = v; g.fillRect(0, y0, S, ht * .4); } }, .5);
}
export function water(deep = '#0d3566', lite = '#5fb0ff') {
  return canvasTex(512, (g, S) => { g.fillStyle = deep; g.fillRect(0, 0, S, S); for (let i = 0; i < 80; i++) { const x = rnd() * S, y = rnd() * S, q = 20 + rnd() * 60; for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); gr.addColorStop(0, i % 2 ? 'rgba(90,170,255,.13)' : 'rgba(0,5,30,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + ox - q, y + oy - q, 2 * q, 2 * q); } }
    g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const x = rnd() * S, y = rnd() * S, w = 14 + rnd() * 46, b = 2 + rnd() * 6; g.strokeStyle = lite; g.globalAlpha = .1 + rnd() * .3; g.lineWidth = 1 + rnd() * 2.4; for (const ox of [0, -S]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + w / 2, y - b, x + ox + w, y); g.stroke(); } } g.globalAlpha = 1; });
}
// ground: soft blotches, thousands of short blades / flecks in the strokes' colours, pebbles and tiny flowers
export function groundTex(base, blot, strokes, n = 900, o = {}) {
  return relief(512, o.k ?? 3, (g, h, S) => { g.fillStyle = base; g.fillRect(0, 0, S, S); const wrap = (x, y, r, f) => { for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) if (x + ox + r > 0 && x + ox - r < S && y + oy + r > 0 && y + oy - r < S) f(x + ox, y + oy); };
    for (let i = 0; i < 46; i++) { const x = rnd() * S, y = rnd() * S, r = 34 + rnd() * 76, d = i % 3 === 0; wrap(x, y, r, (X, Y) => { const q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, d ? 'rgba(10,8,22,.2)' : blot); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X - r, Y - r, 2 * r, 2 * r); const z = h.createRadialGradient(X, Y, 0, X, Y, r); z.addColorStop(0, d ? 'rgba(60,60,60,.5)' : 'rgba(210,210,210,.4)'); z.addColorStop(1, 'rgba(128,128,128,0)'); h.fillStyle = z; h.fillRect(X - r, Y - r, 2 * r, 2 * r); }); }
    const N = Math.round(n * 2.6), len = o.len ?? 11; g.lineCap = h.lineCap = 'round'; for (let i = 0; i < N; i++) { const x = rnd() * S, y = rnd() * S, dx = (rnd() - .5) * len * .9, l = len * (.45 + rnd() * .8), c = vary(strokes[Math.floor(rnd() * strokes.length)], .14), w = 1 + rnd() * 2.2; wrap(x, y, len * 1.5, (X, Y) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + dx * .2, Y - l * .6, X + dx, Y - l); g.stroke(); if (i % 2) { h.strokeStyle = G(120 + (i * 37) % 120); h.lineWidth = w + .6; h.beginPath(); h.moveTo(X, Y); h.lineTo(X + dx, Y - l); h.stroke(); } }); }
    for (let i = 0; i < (o.stones ?? 0); i++) { const x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 9, c = vary(o.stoneCol || '#8f8a80', .2), e = .6 + rnd() * .3, a = rnd() * 3; wrap(x, y, r * 2, (X, Y) => { g.fillStyle = 'rgba(12,8,20,.35)'; g.beginPath(); g.ellipse(X + 1, Y + 3, r * 1.1, r * e, a, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(X, Y, r, r * e, a, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(X - r * .2, Y - r * .25, r * .5, r * e * .4, a, 0, 7); g.fill(); h.fillStyle = G(200); h.beginPath(); h.ellipse(X, Y, r, r * e, a, 0, 7); h.fill(); h.fillStyle = G(245); h.beginPath(); h.ellipse(X, Y, r * .6, r * e * .6, a, 0, 7); h.fill(); }); }
    for (let i = 0; i < (o.flowers ?? 0); i++) { const x = rnd() * S, y = rnd() * S, c = (o.flowerCols || ['#ffffff', '#ffe27a', '#ffb0d8'])[i % 3]; wrap(x, y, 8, (X, Y) => { g.fillStyle = c; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(X + Math.cos(k * 1.257) * 3, Y + Math.sin(k * 1.257) * 3, 2.1, 0, 7); g.fill(); } g.fillStyle = '#f2b020'; g.beginPath(); g.arc(X, Y, 1.7, 0, 7); g.fill(); }); } }, .8);
}
export function barkTex(base) {
  return relief(512, 6, (g, h, S) => { g.fillStyle = shade(base, .62); g.fillRect(0, 0, S, S); h.fillStyle = G(40); h.fillRect(0, 0, S, S); const n = 17; for (let i = 0; i < n; i++) { let y = -rnd() * 260; const x0 = (i + .5) / n * S; while (y < S) { const l = 230 + rnd() * 260, w = S / n * (.8 + rnd() * .5), c = vary(base, .2), ph = rnd() * 6, L = 160 + rnd() * 80; for (const ox of [0, S, -S]) for (const oy of [0, -S]) { const path = (q, k) => { q.beginPath(); for (let s = 0; s <= 8; s++) { const t = s / 8, e = Math.sin(t * Math.PI) ** .28 * w / 2 * k; const X = x0 + ox + Math.sin(t * 5 + ph) * 7 - e, Y = y + oy + t * l; s ? q.lineTo(X, Y) : q.moveTo(X, Y); } for (let s = 8; s >= 0; s--) { const t = s / 8, e = Math.sin(t * Math.PI) ** .28 * w / 2 * k; q.lineTo(x0 + ox + Math.sin(t * 5 + ph) * 7 + e, y + oy + t * l); } q.closePath(); }; path(g, 1); g.fillStyle = c; g.fill(); path(g, .55); g.fillStyle = 'rgba(255,225,180,.09)'; g.fill(); for (const [k, v] of [[1, .5], [.75, .8], [.45, 1]]) { path(h, k); h.fillStyle = G(L * v); h.fill(); } } y += l + 5; } } 
    for (let i = 0; i < 60; i++) { const x = rnd() * S, y = rnd() * S; g.strokeStyle = 'rgba(20,8,6,.25)'; g.lineWidth = 1 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 8, y + 20 + rnd() * 50); g.stroke(); } });
}
export function leafTex(base, light) {
  return relief(512, 4, (g, h, S) => { g.fillStyle = shade(base, .4); g.fillRect(0, 0, S, S); h.fillStyle = G(20); h.fillRect(0, 0, S, S); const N = 620; for (let i = 0; i < N; i++) { const k = i / N, x = rnd() * S, y = rnd() * S, r = 11 + rnd() * 15, a = rnd() * 6.3, c = vary(k > .6 && rnd() < .55 ? light : base, .22, .02); C3.set(c).multiplyScalar(.55 + k * .6); const col = '#' + C3.getHexString();
      for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { const X = x + ox, Y = y + oy; if (X + r < 0 || X - r > S || Y + r < 0 || Y - r > S) continue; for (const [q, t] of [[g, col], [h, G(50 + k * 170)]]) { q.save(); q.translate(X, Y); q.rotate(a); q.fillStyle = t; q.beginPath(); q.moveTo(-r, 0); q.quadraticCurveTo(0, -r * .85, r, 0); q.quadraticCurveTo(0, r * .85, -r, 0); q.fill(); if (q === g) { q.strokeStyle = 'rgba(255,255,220,.16)'; q.lineWidth = 1.4; q.beginPath(); q.moveTo(-r * .8, 0); q.lineTo(r * .8, 0); q.stroke(); } else { q.fillStyle = G(80 + k * 175); q.beginPath(); q.ellipse(0, -r * .12, r * .6, r * .2, 0, 0, 7); q.fill(); } q.restore(); } } } }, .4);
}
// cliffs, snow banks and rough plaster: overlapping soft facets
export function rockTex(base, hi, o = {}) {
  return relief(512, o.k ?? 6, (g, h, S) => { g.fillStyle = base; g.fillRect(0, 0, S, S); for (let i = 0; i < 90; i++) { const x = rnd() * S, y = rnd() * S, r = 26 + rnd() * 70, n = 5 + Math.floor(rnd() * 3), a = rnd() * 6, pts = Array.from({ length: n }, (_, k) => [Math.cos(a + k / n * 6.283) * r * (.7 + rnd() * .5), Math.sin(a + k / n * 6.283) * r * (.5 + rnd() * .4)]), c = vary(rnd() < .3 ? hi : base, .16), L = 60 + rnd() * 180;
      for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { const X = x + ox, Y = y + oy; if (X + r * 1.3 < 0 || X - r * 1.3 > S || Y + r < 0 || Y - r > S) continue; for (const q of [g, h]) { q.beginPath(); pts.forEach(([a, b], k) => k ? q.lineTo(X + a, Y + b) : q.moveTo(X + a, Y + b)); q.closePath(); } const v = g.createLinearGradient(0, Y - r, 0, Y + r); v.addColorStop(0, hi); v.addColorStop(.35, c); v.addColorStop(1, shade(base, .72)); g.globalAlpha = .7; g.fillStyle = v; g.fill(); g.globalAlpha = 1; const z = h.createLinearGradient(0, Y - r, 0, Y + r); z.addColorStop(0, G(L)); z.addColorStop(1, G(L * .45)); h.globalAlpha = .75; h.fillStyle = z; h.fill(); h.globalAlpha = 1; } } });
}

// one face of a crate: planks, a frame, a brace and iron corners
export function crateTex(wood = '#a06a3a', iron = '#3c3a48', rune) {
  return relief(256, 3, (g, h, S) => { const B = 34, n = 4; for (let i = 0; i < n; i++) { const y = i * S / n; g.fillStyle = vary(wood, .1); g.fillRect(0, y, S, S / n); h.fillStyle = G(95); h.fillRect(0, y, S, S / n); g.fillStyle = 'rgba(15,6,6,.6)'; g.fillRect(0, y, S, 3); h.fillStyle = G(20); h.fillRect(0, y, S, 4); for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(30,12,6,${.05 + rnd() * .12})`; g.fillRect(0, y + 4 + rnd() * (S / n - 8), S, 1 + rnd() * 1.5); } }
    const board = (x, y, w, d, a) => { for (const q of [g, h]) { q.save(); q.translate(x, y); q.rotate(a || 0); } g.fillStyle = 'rgba(10,4,8,.45)'; g.fillRect(-w / 2 - 3, -d / 2 - 1, w + 6, d + 7); g.fillStyle = vary(shade(wood, 1.22), .07); g.fillRect(-w / 2, -d / 2, w, d); const v = g.createLinearGradient(0, -d / 2, 0, d / 2); v.addColorStop(0, 'rgba(255,235,190,.32)'); v.addColorStop(.25, 'rgba(255,235,190,0)'); v.addColorStop(1, 'rgba(20,6,10,.34)'); g.fillStyle = v; g.fillRect(-w / 2, -d / 2, w, d); for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(40,16,8,.16)'; g.fillRect(-w / 2, -d / 2 + rnd() * d, w, 1.4); } h.fillStyle = G(150); h.fillRect(-w / 2, -d / 2, w, d); h.fillStyle = G(205); h.fillRect(-w / 2 + 3, -d / 2 + 3, w - 6, d - 6); for (const q of [g, h]) q.restore(); };
    if (rune) { g.fillStyle = shade(wood, .8); g.beginPath(); g.arc(S / 2, S / 2, 52, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = rune; g.lineWidth = 6; g.beginPath(); g.arc(S / 2, S / 2, 44, 0, 7); g.stroke(); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 - .785, r = i % 2 ? 12 : 34; g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); } g.fill(); } else board(S / 2, S / 2, S * 1.18, 30, -.785);
    board(S / 2, B / 2, S, B); board(S / 2, S - B / 2, S, B); board(B / 2, S / 2, S - B * 2, B, Math.PI / 2); board(S - B / 2, S / 2, S - B * 2, B, Math.PI / 2);
    for (const [x, y] of [[0, 0], [S - 44, 0], [0, S - 44], [S - 44, S - 44]]) { g.fillStyle = iron; g.fillRect(x, y, 44, 44); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x, y, 44, 4); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + 40, 44, 4); h.fillStyle = G(225); h.fillRect(x + 1, y + 1, 42, 42); for (const [a, b] of [[12, 12], [32, 12], [12, 32], [32, 32]]) { g.fillStyle = '#d0c8dc'; g.beginPath(); g.arc(x + a, y + b, 3.4, 0, 7); g.fill(); h.fillStyle = G(255); h.beginPath(); h.arc(x + a, y + b, 4, 0, 7); h.fill(); } } }, .5);
}
