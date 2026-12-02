// "Castillo Noctis" arena: layout, physics (floors, stairs, walls) and line-of-fire tests.
// Shared by the server (Node) and the phones (browser). Units ≈ meters, y is up.
// Team Luna spawns west (x<0), Team Sol east. The map is mirrored on x=0 so both sides are fair.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). All rights reserved.
(function (root) {
  const W = 36, D = 24;                 // half sizes: x in [-W, W], z in [-D, D]
  const R = 0.45, BODY_H = 1.7, STEP = 0.45, G = 22;
  const BLOCKS = [], DOORS = []; let DOOR_H = 4.2;
  // box from y0 to y1; kinds: outer, wall, low, pillar, crate, plat (walkable slab), stair, parapet, roof
  const B = (x, z, w, d, y1, k, y0 = 0) => { const b = { x, z, w, d, y0, y1, h: y1, k }; BLOCKS.push(b); return b; };
  const both = (x, z, w, d, y1, k, y0 = 0) => { B(x, z, w, d, y1, k, y0); if (Math.abs(x) > 1e-6) B(-x, z, w, d, y1, k, y0); };
  // wall along x (constant z) from x0 to x1 with door gaps [[a,b],...]
  function wallX(z, x0, x1, gaps, y1, k = 'wall', t = 1, y0 = 0) {
    let cur = x0;
    for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (a > cur) B((cur + a) / 2, z, a - cur, t, y1, k, y0); cur = Math.max(cur, b); if (!y0) DOORS.push([(a + b) / 2, z, 'x']);
      if (!y0 && y1 > DOOR_H + 0.5) B((a + b) / 2, z, b - a, t, y1, k, DOOR_H); }
    if (x1 > cur) B((cur + x1) / 2, z, x1 - cur, t, y1, k, y0);
  }
  function wallZ(x, z0, z1, gaps, y1, k = 'wall', t = 1, y0 = 0) {
    let cur = z0;
    for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (a > cur) B(x, (cur + a) / 2, t, a - cur, y1, k, y0); cur = Math.max(cur, b); if (!y0) DOORS.push([x, (a + b) / 2, 'z']);
      if (!y0 && y1 > DOOR_H + 0.5) B(x, (a + b) / 2, t, b - a, y1, k, DOOR_H); }
    if (z1 > cur) B(x, (cur + z1) / 2, t, z1 - cur, y1, k, y0);
  }
  // solid stairs along x, mirrored to the other team's side
  function stairsX(x0, dir, z, width, n, rise, run) {
    for (let i = 0; i < n; i++) both(x0 + dir * (i + 0.5) * run, z, run, width, +(rise * (i + 1)).toFixed(3), 'stair');
  }

  /* ---------- outer castle walls ---------- */
  const T = 2, OH = 12;
  B(0, -D - T / 2, 2 * W + 2 * T, T, OH, 'outer'); B(0, D + T / 2, 2 * W + 2 * T, T, OH, 'outer');
  B(-W - T / 2, 0, T, 2 * D, OH, 'outer'); B(W + T / 2, 0, T, 2 * D, OH, 'outer');

  /* ---------- spawn gates: each base opens to the three lanes ---------- */
  for (const s of [-1, 1]) wallZ(s * 27, -D, D, [[-20, -14], [-3, 3], [14, 20]], 9, 'wall', 1.4);
  both(-31.5, -9, 1.6, 1.6, 1.4, 'crate'); both(-31.5, 9, 1.6, 1.6, 1.4, 'crate');

  /* ---------- north: the long courtyard with a balcony (Halo-style high ground) ---------- */
  B(0, -22.5, 40, 3, 3.0, 'plat', 2.6);                 // you can walk underneath it
  stairsX(-25, 1, -22.5, 3, 10, 0.3, 0.5);              // west stairs (+ mirrored east)
  wallX(-20.8, -20, 20, [[-1.2, 1.2]], 4.25, 'parapet', 0.4, 3.0);  // chest-high: crouch to hide
  both(-14, -22.5, 1, 1, 2.6, 'pillar'); both(-5, -22.5, 1, 1, 2.6, 'pillar');
  both(-20.5, -15.5, 0.8, 4, 1.2, 'low');
  both(-14, -17.5, 1.6, 1.6, 1.5, 'crate');
  both(-8, -14, 5, 0.8, 1.15, 'low');
  both(-6, -18.6, 1.4, 1.4, 1.4, 'crate');
  B(0, -16.5, 2.2, 2.2, 5, 'pillar');                   // obelisk
  wallX(-11, -27, 27, [[-22, -18], [-8, -4], [4, 8], [18, 22]], 7.5);

  /* ---------- mid: the two-floor keep (King of the Hill on its roof) ---------- */
  const KH = 4, KR = 4.4, KS = 6;
  wallX(-KS + 0.4, -KS, KS, [[-1.2, 1.2]], KH, 'wall', 0.8);
  wallX(KS - 0.4, -KS, KS, [[-1.2, 1.2]], KH, 'wall', 0.8);
  // east/west walls are solid: no straight view from one base to the other through the keep
  wallZ(-KS + 0.4, -KS + 0.8, KS - 0.8, [], KH, 'wall', 0.8);
  wallZ(KS - 0.4, -KS + 0.8, KS - 0.8, [], KH, 'wall', 0.8);
  // inner stairs run along the east and west walls (z from +4 up to the middle); the roof is open above them
  for (let i = 0; i < 15; i++) both(-4.5, 4.1 - (i + 0.5) * (4.1 / 15), 1.4, 4.1 / 15, +(KR / 15 * (i + 1)).toFixed(3), 'stair');
  B(0, 0, 2 * 3.8, 2 * KS, KR, 'roof', KH);                         // centre of the roof
  both(-5.6, 0, 0.8, 2 * KS, KR, 'roof', KH);                         // over the side walls
  both(-4.5, -3.1, 1.4, 5.8, KR, 'roof', KH);                        // beside the stair hole (north part)
  both(-4.5, 5.05, 1.4, 1.9, KR, 'roof', KH);                        // and the strip by the south wall
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(sx * KS, sz * KS, 2.2, 2.2, 12, 'tower'); // keep towers
  for (const s of [-1, 1]) {
    B(0, s * (KS - 0.2), 2 * KS - 3, 0.4, KR + 1.25, 'parapet', KR);
    B(s * (KS - 0.2), 0, 0.4, 2 * KS - 3, KR + 1.25, 'parapet', KR);
  }
  both(-20, -6, 1.4, 1.4, 6.5, 'pillar'); both(-20, 6, 1.4, 1.4, 6.5, 'pillar');
  both(-14, 0, 0.8, 5, 1.2, 'low');
  both(-10, -8, 1.4, 1.4, 1.4, 'crate'); both(-10.5, 8.2, 1.4, 1.4, 1.4, 'crate');
  wallX(11, -27, 27, [[-14, -10], [-2, 2], [10, 14]], 7.5);

  /* ---------- south: galleries (tight corridors, doors, blind corners) ---------- */
  DOOR_H = 3.4;
  wallX(17.5, -27, 27, [[-22, -20], [-8, -6], [6, 8], [20, 22]], 6);
  for (const s of [-1, 1]) { wallZ(s * 16, 11.5, 17, [[13, 15.5]], 6); wallZ(s * 12, 18, 24, [[20, 22.5]], 6); }
  both(-21, 14.5, 1.4, 1.4, 1.4, 'crate'); both(-4, 14, 1.4, 1.4, 1.4, 'crate');
  both(-17, 21, 2.2, 0.8, 1.15, 'low'); both(-3.5, 21.5, 1.4, 1.4, 1.4, 'crate');
  B(0, 20.8, 1.2, 1.2, 6, 'pillar');

  const SPAWNS = {
    A: [[-29.5, -4], [-29.5, 0], [-29.5, 4], [-31, -2], [-31, 2], [-29.5, -14], [-29.5, 14], [-31, 6]],
    B: [[29.5, 4], [29.5, 0], [29.5, -4], [31, 2], [31, -2], [29.5, 14], [29.5, -14], [31, -6]],
  };
  const ZONE = { x: 0, z: 0, r: 5, y: KR };

  /* ---------- physics ---------- */
  const inRect = (b, x, z, m) => Math.abs(x - b.x) <= b.w / 2 + m && Math.abs(z - b.z) <= b.d / 2 + m;
  // highest floor under (x,z) you can stand on from height y (step-up allowed)
  function groundAt(x, z, y = 0, m = 0.15) {
    let g = 0;
    for (const b of BLOCKS) if (b.y1 <= y + STEP && b.y1 > g && inRect(b, x, z, m)) g = b.y1;
    return g;
  }
  // push a body (circle, BODY_H tall, feet at p.y) out of every box it overlaps
  function collide(p, r = R) {
    const y = p.y || 0;
    for (let it = 0; it < 3; it++) {
      for (const b of BLOCKS) {
        if (b.y1 <= y + STEP || b.y0 >= y + BODY_H) continue;
        const hw = b.w / 2, hd = b.d / 2;
        const cx = Math.max(b.x - hw, Math.min(p.x, b.x + hw)), cz = Math.max(b.z - hd, Math.min(p.z, b.z + hd));
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else { const ox = hw + r - Math.abs(p.x - b.x), oz = hd + r - Math.abs(p.z - b.z); if (ox < oz) p.x += Math.sign(p.x - b.x || 1) * ox; else p.z += Math.sign(p.z - b.z || 1) * oz; }
      }
    }
    p.x = Math.max(-W + r, Math.min(W - r, p.x)); p.z = Math.max(-D + r, Math.min(D - r, p.z));
    return p;
  }
  // one physics step: horizontal move (mx,mz meters), gravity, floors, stairs, ceilings
  function step(p, mx, mz, dt) {
    p.y = p.y || 0; p.vy = p.vy || 0;
    p.x += mx; p.z += mz; collide(p);
    const wasGround = p.onGround !== false;
    p.vy -= G * dt; let ny = p.y + p.vy * dt;
    if (p.vy > 0) for (const b of BLOCKS) if (b.y0 >= p.y + BODY_H - 0.05 && b.y0 < ny + BODY_H && inRect(b, p.x, p.z, -0.1)) { ny = b.y0 - BODY_H; p.vy = 0; }
    const g = groundAt(p.x, p.z, Math.max(p.y, ny), 0.3); // generous footing so short, steep steps climb smoothly
    if (ny <= g || (wasGround && p.vy <= 0 && p.y - g < 0.5 && p.y - g >= 0)) { p.y = g; p.vy = 0; p.onGround = true; }
    else { p.y = ny; p.onGround = false; }
    return p;
  }

  /* ---------- line of fire ---------- */
  function ray3(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT;
    if (dy < -1e-6) { const t = -oy / dy; if (t >= 0 && t < best) best = t; }
    const o = [ox, oy, oz], d = [dx, dy, dz];
    for (const b of BLOCKS) {
      const mn = [b.x - b.w / 2, b.y0, b.z - b.d / 2], mx = [b.x + b.w / 2, b.y1, b.z + b.d / 2];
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
  function los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 1;
    return ray3(ax, ay, az, dx / L, dy / L, dz / L, L) >= L - 0.05;
  }
  // hitboxes (feet at y): body cylinder, and a "head" cylinder that covers the face and the hat
  const HB0 = { r: 0.44, bodyTop: 1.22, headR: 0.42, headTop: 2.2 }, HB = HB0, HBC = { r: 0.48, bodyTop: 0.88, headR: 0.42, headTop: 1.86 };
  function cyl(ox, oy, oz, dx, dy, dz, maxT, px, pz, r, y0, y1) { // entry distance into a vertical capped cylinder
    let best = null; const ex = ox - px, ez = oz - pz; const a = dx * dx + dz * dz, b = ex * dx + ez * dz, c = ex * ex + ez * ez - r * r;
    if (a > 1e-9) { const disc = b * b - a * c; if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / a; const y = oy + dy * t; if (t >= 0 && t < maxT && y >= y0 && y <= y1) best = t; } }
    for (const yc of [y1, y0]) if (Math.abs(dy) > 1e-6) { const t = (yc - oy) / dy; if (t >= 0 && t < maxT && (best === null || t < best)) { const x = ox + dx * t - px, z = oz + dz * t - pz; if (x * x + z * z <= r * r) best = t; } }
    return best;
  }
  function hitWizard(ox, oy, oz, dx, dy, dz, maxT, px, py, pz, crouch) {
    const H = crouch ? HBC : HB0;
    const tb = cyl(ox, oy, oz, dx, dy, dz, maxT, px, pz, H.r, py, py + H.bodyTop);
    const th = cyl(ox, oy, oz, dx, dy, dz, maxT, px, pz, H.headR, py + H.bodyTop, py + H.headTop);
    if (tb === null && th === null) return null;
    if (th !== null && (tb === null || th <= tb)) return { t: th, head: true };
    return { t: tb, head: false };
  }
  function rayT(x0, z0, x1, z1) { const L = Math.hypot(x1 - x0, z1 - z0) || 1; return Math.min(1, ray3(x0, 1.2, z0, (x1 - x0) / L, 0, (z1 - z0) / L, L) / L); }

  /* ---------- navigation for bots: walkable grid points on every floor, linked when walkable ---------- */
  let NAV = null;
  function standable(x, z, y) { const p = { x, z, y }; collide(p, R * 0.9); return Math.hypot(p.x - x, p.z - z) < 0.05; }
  function walkable(a, b) {
    const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25)); let y = a.y;
    for (let i = 1; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n;
      const g = groundAt(x, z, y, 0.05); if (y - g > 0.35) return false;
      y = g; if (!standable(x, z, y)) return false;
    }
    return Math.abs(y - b.y) < 0.1;
  }
  function buildNav() {
    if (NAV) return NAV;
    const nodes = []; const add = (x, z, y) => { if (standable(x, z, y)) nodes.push({ i: nodes.length, x, z, y, nb: [] }); };
    for (let x = -W + 2; x <= W - 2; x += 2) for (let z = -D + 2; z <= D - 2; z += 2) {
      const levels = new Set([0]); for (const b of BLOCKS) if ((b.k === 'plat' || b.k === 'roof') && inRect(b, x, z, -0.2)) levels.add(b.y1);
      for (const y0 of levels) if (Math.abs(groundAt(x, z, y0, 0.05) - y0) < 0.01) add(x, z, y0);
    }
    const n0 = nodes.length; for (const b of BLOCKS) if (b.k === 'stair') {
      add(b.x, b.z, b.y1);
      if (b.y1 <= 0.31) for (const ox of [-1.6, -0.8, 0, 0.8, 1.6]) for (const oz of [-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4]) if (ox || oz) add(b.x + ox, b.z + oz, 0); // around the foot of each flight
    }
    // doorways: a point in the gap and one on each side
    for (const [x, z, ax] of DOORS) for (const o of [0, -1.2, 1.2]) add(ax === 'x' ? x : x + o, ax === 'x' ? z + o : z, 0);
    for (let i = n0; i < nodes.length; i++) nodes[i].st = true;
    for (const a of nodes) for (const b of nodes) {
      if (a === b) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > (a.st || b.st ? 4.2 : 2.9) || Math.abs(a.y - b.y) > 1.2) continue;
      if (walkable(a, b)) a.nb.push(b.i);
    }
    NAV = nodes; return NAV;
  }
  function nearestNode(x, z, y) {
    const N = buildNav(); let best = null, bd = 1e9;
    for (const n of N) { if (!n.nb.length) continue; const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 3; if (d < bd) { bd = d; best = n; } }
    return best;
  }
  function path(from, to) { // A* over the nav nodes
    const N = buildNav(); if (!from || !to) return [];
    if (from === to) return [to];
    const g = new Map([[from.i, 0]]), prev = new Map(), open = new Set([from.i]); const h = n => Math.hypot(n.x - to.x, n.z - to.z) + Math.abs(n.y - to.y);
    let guard = 0;
    while (open.size && guard++ < 5000) {
      let cur = -1, cf = 1e9; for (const i of open) { const f = g.get(i) + h(N[i]); if (f < cf) { cf = f; cur = i; } }
      if (cur === to.i) break; open.delete(cur);
      for (const j of N[cur].nb) { const c = g.get(cur) + Math.hypot(N[j].x - N[cur].x, N[j].z - N[cur].z) + Math.abs(N[j].y - N[cur].y);
        if (c < (g.has(j) ? g.get(j) : 1e9)) { g.set(j, c); prev.set(j, cur); open.add(j); } }
    }
    if (!prev.has(to.i)) return [];
    const out = []; let c = to.i; while (c !== undefined && c !== from.i) { out.push(N[c]); c = prev.get(c); } return out.reverse();
  }

  const API = { name: 'Castillo Noctis', W, D, R, BODY_H, STEP, G, BLOCKS, SPAWNS, ZONE, HB,
    groundAt, collide, step, ray3, los, hitWizard, rayT, buildNav, nearestNode, path };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ARENA = API;
})(typeof self !== 'undefined' ? self : this);
