// Arena layout + collision, shared by the server (Node) and the phones (browser).
// Units ≈ meters. Ground is y=0. Team A spawns on the west (x<0), team B on the east.
(function (root) {
  const W = 34, D = 22; // half sizes: x in [-W, W], z in [-D, D]
  // Cover blocks for team A's half; team B's half is the same layout rotated 180°.
  const HALF = [
    { x: -26, z: -8, w: 1.2, d: 5, h: 2.6, k: 'wall' },    // spawn shields (spawn lane stays open)
    { x: -22, z: -12, w: 5, d: 1.2, h: 1.6, k: 'low' },
    { x: -22, z: 12, w: 5, d: 1.2, h: 1.6, k: 'low' },
    { x: -16, z: -4, w: 1.2, d: 7, h: 2.8, k: 'wall' },
    { x: -15, z: 8, w: 2.2, d: 2.2, h: 1.4, k: 'crate' },
    { x: -11, z: -16, w: 7, d: 1.2, h: 3.2, k: 'wall' },
    { x: -10, z: 3, w: 2, d: 2, h: 1.4, k: 'crate' },
    { x: -8, z: 14, w: 1.2, d: 6, h: 2.8, k: 'wall' },
    { x: -6, z: -7, w: 2.4, d: 2.4, h: 1.5, k: 'crate' },
    { x: -3, z: -15, w: 1.2, d: 5, h: 3, k: 'wall' },
  ];
  const BLOCKS = [{ x: 0, z: 0, w: 3.4, d: 3.4, h: 2.4, k: 'core' }];
  for (const b of HALF) { BLOCKS.push(b); BLOCKS.push({ ...b, x: -b.x, z: -b.z }); }
  // outer walls
  const T = 1.5, H = 4.5;
  BLOCKS.push({ x: 0, z: -D - T / 2, w: 2 * W + 2 * T, d: T, h: H, k: 'outer' });
  BLOCKS.push({ x: 0, z: D + T / 2, w: 2 * W + 2 * T, d: T, h: H, k: 'outer' });
  BLOCKS.push({ x: -W - T / 2, z: 0, w: T, d: 2 * D, h: H, k: 'outer' });
  BLOCKS.push({ x: W + T / 2, z: 0, w: T, d: 2 * D, h: H, k: 'outer' });

  const SPAWNS = {
    A: [[-29, -5], [-29, 0], [-29, 5], [-28, -2.5], [-28, 2.5], [-29, -11], [-29, 11], [-27.5, 0]],
    B: [[29, 5], [29, 0], [29, -5], [28, 2.5], [28, -2.5], [29, 11], [29, -11], [27.5, 0]],
  };
  const R = 0.45; // wizard radius

  // push a circle out of every block (2D, XZ plane)
  function collide(p, r = R) {
    for (let it = 0; it < 2; it++) {
      for (const b of BLOCKS) {
        const hw = b.w / 2, hd = b.d / 2;
        const cx = Math.max(b.x - hw, Math.min(p.x, b.x + hw));
        const cz = Math.max(b.z - hd, Math.min(p.z, b.z + hd));
        let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else { // centre inside the box: push out along the shallowest side
          const ox = hw + r - Math.abs(p.x - b.x), oz = hd + r - Math.abs(p.z - b.z);
          if (ox < oz) p.x += Math.sign(p.x - b.x || 1) * ox; else p.z += Math.sign(p.z - b.z || 1) * oz;
        }
      }
    }
    p.x = Math.max(-W + r, Math.min(W - r, p.x));
    p.z = Math.max(-D + r, Math.min(D - r, p.z));
    return p;
  }
  // is the point inside any block (with margin)?
  function solidAt(x, z, m = 0) {
    for (const b of BLOCKS) if (Math.abs(x - b.x) <= b.w / 2 + m && Math.abs(z - b.z) <= b.d / 2 + m) return b;
    return null;
  }
  // segment vs blocks: returns t in [0,1] of the first hit, or 1
  function rayT(x0, z0, x1, z1, m = 0) {
    let best = 1; const dx = x1 - x0, dz = z1 - z0;
    for (const b of BLOCKS) {
      const minx = b.x - b.w / 2 - m, maxx = b.x + b.w / 2 + m, minz = b.z - b.d / 2 - m, maxz = b.z + b.d / 2 + m;
      let t0 = 0, t1 = best;
      if (Math.abs(dx) < 1e-9) { if (x0 < minx || x0 > maxx) continue; }
      else { let a = (minx - x0) / dx, c = (maxx - x0) / dx; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) continue; }
      if (Math.abs(dz) < 1e-9) { if (z0 < minz || z0 > maxz) continue; }
      else { let a = (minz - z0) / dz, c = (maxz - z0) / dz; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) continue; }
      if (t0 < best) best = t0;
    }
    return best;
  }
  // ---- 3D: spells fly like bullets (straight line, hit where the crosshair points) ----
  const HB = { r: 0.42, bodyTop: 1.25, headY: 1.5, headR: 0.36 }; // wizard hitbox (feet at y)
  // ray vs arena (blocks are boxes from the ground up to h, plus the ground plane). Returns distance.
  function ray3(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT;
    if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best) best = t; }
    for (const b of BLOCKS) {
      const mn = [b.x - b.w / 2, 0, b.z - b.d / 2], mx = [b.x + b.w / 2, b.h, b.z + b.d / 2], o = [ox, oy, oz], d = [dx, dy, dz];
      let t0 = 0, t1 = best, ok = true;
      for (let i = 0; i < 3 && ok; i++) {
        if (Math.abs(d[i]) < 1e-9) { if (o[i] < mn[i] || o[i] > mx[i]) ok = false; continue; }
        let a = (mn[i] - o[i]) / d[i], c = (mx[i] - o[i]) / d[i]; if (a > c) [a, c] = [c, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) ok = false;
      }
      if (ok && t0 < best) best = t0;
    }
    return best;
  }
  // ray vs one wizard (body cylinder + head sphere). Returns {t, head} or null.
  function hitWizard(ox, oy, oz, dx, dy, dz, maxT, px, py, pz) {
    let best = null;
    // head sphere
    { const cx = ox - px, cy = oy - (py + HB.headY), cz = oz - pz; const b = cx * dx + cy * dy + cz * dz, c = cx * cx + cy * cy + cz * cz - HB.headR * HB.headR;
      const disc = b * b - c; if (disc >= 0) { const t = -b - Math.sqrt(disc); if (t >= 0 && t < maxT) best = { t, head: true }; } }
    // body cylinder (vertical)
    { const ex = ox - px, ez = oz - pz; const a = dx * dx + dz * dz, b = ex * dx + ez * dz, c = ex * ex + ez * ez - HB.r * HB.r;
      if (a > 1e-9) { const disc = b * b - a * c; if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / a; const y = oy + dy * t;
        if (t >= 0 && t < maxT && y >= py && y <= py + HB.bodyTop && (!best || t < best.t)) best = { t, head: false }; } } }
    return best;
  }
  const API = { W, D, BLOCKS, SPAWNS, R, HB, collide, solidAt, rayT, ray3, hitWizard, ZONE: { x: 0, z: 0, r: 6 } };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ARENA = API;
})(typeof self !== 'undefined' ? self : this);
