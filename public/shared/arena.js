// Noctis Battlegrounds arenas: layouts, physics (floors, stairs, water, walls) and line-of-fire tests.
// Shared by the server (Node) and the phones (browser). Units ≈ meters, y is up.
// Team A (Order of Illumination) spawns west (x<0), team B (Coven of the Eclipse) east; every map is mirrored on x=0.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). All rights reserved.
(function (root) {
  const R = 0.45, BODY_H = 1.7, STEP = 0.45, G = 22;
  const WALK = new Set(['plat', 'roof', 'dock', 'hull', 'dais', 'stump', 'cap', 'button', 'porch', 'cup', 'cupx']);
  // leaf curtains: you walk and shoot through them, but they block the view (bots and name tags too)
  const SOFT = new Set(['leaf']);

  function makeMap(def) {
    const BASE = def.base || 0;
    const BLOCKS = [], DOORS = []; let DOOR_H = def.doorH || 4.2;
    // a = rotation about y (radians) for diagonal pieces; most blocks are axis-aligned
    const B = (x, z, w, d, y1, k, y0 = BASE, a = 0) => { const b = { x, z, w, d, y0, y1, h: y1, k }; if (a) { b.a = a; b.c = Math.cos(a); b.s = Math.sin(a); } BLOCKS.push(b); return b; };
    const both = (x, z, w, d, y1, k, y0 = BASE) => { const b = B(x, z, w, d, y1, k, y0); if (Math.abs(x) > 1e-6) B(-x, z, w, d, y1, k, y0); return b; };
    function wallX(z, x0, x1, gaps, y1, k = 'wall', t = 1, y0 = BASE) {
      let cur = x0;
      for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (a > cur) B((cur + a) / 2, z, a - cur, t, y1, k, y0); cur = Math.max(cur, b);
        if (y0 < 1) { DOORS.push([(a + b) / 2, z, 'x']); if (y1 > DOOR_H + 0.5) B((a + b) / 2, z, b - a, t, y1, k, DOOR_H); } }
      if (x1 > cur) B((cur + x1) / 2, z, x1 - cur, t, y1, k, y0);
    }
    function wallZ(x, z0, z1, gaps, y1, k = 'wall', t = 1, y0 = BASE) {
      let cur = z0;
      for (const [a, b] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (a > cur) B(x, (cur + a) / 2, t, a - cur, y1, k, y0); cur = Math.max(cur, b);
        if (y0 < 1) { DOORS.push([x, (a + b) / 2, 'z']); if (y1 > DOOR_H + 0.5) B(x, (a + b) / 2, t, b - a, y1, k, DOOR_H); } }
      if (z1 > cur) B(x, (cur + z1) / 2, t, z1 - cur, y1, k, y0);
    }
    // solid stairs (from the floor at yStart up), mirrored to the other team's side unless mirror=false
    function stairsX(x0, dir, z, width, n, rise, run, yStart = 0, mirror = true) {
      for (let i = 0; i < n; i++) { const b = (mirror ? both : B)(x0 + dir * (i + 0.5) * run, z, run, width, +(yStart + rise * (i + 1)).toFixed(3), 'stair');
        if (i === 0) { b.foot = yStart; if (mirror) BLOCKS[BLOCKS.length - 1].foot = yStart; } }
    }
    function stairsZ(z0, dir, x, width, n, rise, run, yStart = 0, mirror = true) {
      for (let i = 0; i < n; i++) { const b = (mirror ? both : B)(x, z0 + dir * (i + 0.5) * run, width, run, +(yStart + rise * (i + 1)).toFixed(3), 'stair');
        if (i === 0) { b.foot = yStart; if (mirror) BLOCKS[BLOCKS.length - 1].foot = yStart; } }
    }
    // rotational twin: the same piece turned 180° about the centre (maps that are fair by rotation, not by mirror)
    const twin = (x, z, w, d, y1, k, y0 = BASE, a = 0) => { const b = B(x, z, w, d, y1, k, y0, a); if (Math.abs(x) > 1e-6 || Math.abs(z) > 1e-6) b.tw = B(-x, -z, w, d, y1, k, y0, a); return b; };
    def.build({ B, both, twin, wallX, wallZ, stairsX, stairsZ, setDoorH: h => { DOOR_H = h; } });
    const W = def.W, D = def.D;
    const PADS = []; for (const [x1, z1, x2, z2] of def.TP || []) { const i = PADS.length; PADS.push({ x: x1, z: z1, y: BASE, to: i + 1 }, { x: x2, z: z2, y: BASE, to: i }); }

    /* ---------- physics ---------- */
    const inRect = (b, x, z, m) => { if (!b.a) return Math.abs(x - b.x) <= b.w / 2 + m && Math.abs(z - b.z) <= b.d / 2 + m;
      const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c - dz * b.s) <= b.w / 2 + m && Math.abs(dx * b.s + dz * b.c) <= b.d / 2 + m; };
    // highest floor under (x,z) you can stand on from height y (step-up allowed)
    function groundAt(x, z, y = BASE, m = 0.15) {
      let g = BASE;
      for (const b of BLOCKS) if (b.y1 <= y + STEP && b.y1 > g && !SOFT.has(b.k) && inRect(b, x, z, m)) g = b.y1;
      return g;
    }
    // push a body (circle, BODY_H tall, feet at p.y) out of every box it overlaps
    function collide(p, r = R) {
      const y = p.y == null ? BASE : p.y;
      for (let it = 0; it < 3; it++) {
        for (const b of BLOCKS) {
          if (b.y1 <= y + STEP || b.y0 >= y + BODY_H || SOFT.has(b.k)) continue;
          const hw = b.w / 2, hd = b.d / 2;
          if (b.a) { // rotated box: push out in its own frame, then turn the push back
            const ox = p.x - b.x, oz = p.z - b.z, lx = ox * b.c - oz * b.s, lz = ox * b.s + oz * b.c;
            const cx = Math.max(-hw, Math.min(lx, hw)), cz = Math.max(-hd, Math.min(lz, hd)); let ex = lx - cx, ez = lz - cz; const d2 = ex * ex + ez * ez;
            if (d2 >= r * r) continue;
            let px, pz; if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; px = ex * k; pz = ez * k; }
            else { const qx = hw + r - Math.abs(lx), qz = hd + r - Math.abs(lz); if (qx < qz) { px = Math.sign(lx || 1) * qx; pz = 0; } else { px = 0; pz = Math.sign(lz || 1) * qz; } }
            p.x += px * b.c + pz * b.s; p.z += -px * b.s + pz * b.c; continue;
          }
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
      if (p.y == null) p.y = BASE; p.vy = p.vy || 0;
      p.x += mx; p.z += mz; collide(p);
      const wasGround = p.onGround !== false;
      p.vy -= G * dt; let ny = p.y + p.vy * dt;
      if (p.vy > 0) for (const b of BLOCKS) if (!SOFT.has(b.k) && b.y0 >= p.y + BODY_H - 0.05 && b.y0 < ny + BODY_H && inRect(b, p.x, p.z, -0.1)) { ny = b.y0 - BODY_H; p.vy = 0; }
      const g = groundAt(p.x, p.z, Math.max(p.y, ny), 0.3); // generous footing so short, steep steps climb smoothly
      if (ny <= g || (wasGround && p.vy <= 0 && p.y - g < 0.5 && p.y - g >= 0)) { p.y = g; p.vy = 0; p.onGround = true; }
      else { p.y = ny; p.onGround = false; }
      // teleport pads (fairy rings): stepping in sends you to the linked ring; you must leave the arrival ring before it works again
      if (PADS.length) {
        if (p.tpLock != null && Math.hypot(p.x - PADS[p.tpLock].x, p.z - PADS[p.tpLock].z) > 1.5) p.tpLock = null;
        for (let i = 0; i < PADS.length; i++) { const q = PADS[i]; if (p.tpLock === i || Math.abs(p.y - q.y) > 0.6 || Math.hypot(p.x - q.x, p.z - q.z) > 0.9) continue;
          const t = PADS[q.to]; p.x = t.x; p.z = t.z; p.y = t.y; p.vy = 0; p.onGround = true; p.tpLock = q.to; p.tpEv = (p.tpEv || 0) + 1; break; }
      }
      return p;
    }
    // the server accepts a jump from one ring to its partner
    function tpOK(x0, z0, x1, z1) { for (const q of PADS) { const t = PADS[q.to]; if (Math.hypot(x0 - q.x, z0 - q.z) < 3 && Math.hypot(x1 - t.x, z1 - t.z) < 3) return true; } return false; }

    /* ---------- line of fire ---------- */
    // sight = true: leaf curtains block (vision); false: spells pass through them
    function ray3(ox, oy, oz, dx, dy, dz, maxT, sight = false) {
      let best = maxT;
      if (dy < -1e-6) { const t = (BASE - oy) / dy; if (t >= 0 && t < best) best = t; }
      for (const b of BLOCKS) {
        if (!sight && SOFT.has(b.k)) continue;
        let o, d, mn, mx;
        if (b.a) { const rx = ox - b.x, rz = oz - b.z; o = [rx * b.c - rz * b.s, oy, rx * b.s + rz * b.c]; d = [dx * b.c - dz * b.s, dy, dx * b.s + dz * b.c]; mn = [-b.w / 2, b.y0, -b.d / 2]; mx = [b.w / 2, b.y1, b.d / 2]; }
        else { o = [ox, oy, oz]; d = [dx, dy, dz]; mn = [b.x - b.w / 2, b.y0, b.z - b.d / 2]; mx = [b.x + b.w / 2, b.y1, b.z + b.d / 2]; }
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
      return ray3(ax, ay, az, dx / L, dy / L, dz / L, L, true) >= L - 0.05;
    }
    // hitboxes (feet at y): body cylinder, and a "head" cylinder that covers the face and the hat
    const HB0 = { r: 0.44, bodyTop: 1.22, headR: 0.42, headTop: 2.2 }, HB = HB0, HBC = { r: 0.48, bodyTop: 0.88, headR: 0.42, headTop: 1.86 };
    // chibi heroes: same overall height and the same head share (top ~45%, hat included) as the wizards
    const HBK = { r: 0.46, bodyTop: 1.0, headR: 0.46, headTop: 2.0 }, HBKC = { r: 0.48, bodyTop: 0.8, headR: 0.46, headTop: 1.75 };
    function cyl(ox, oy, oz, dx, dy, dz, maxT, px, pz, r, y0, y1) { // entry distance into a vertical capped cylinder
      let best = null; const ex = ox - px, ez = oz - pz; const a = dx * dx + dz * dz, b = ex * dx + ez * dz, c = ex * ex + ez * ez - r * r;
      if (a > 1e-9) { const disc = b * b - a * c; if (disc >= 0) { const t = (-b - Math.sqrt(disc)) / a; const y = oy + dy * t; if (t >= 0 && t < maxT && y >= y0 && y <= y1) best = t; } }
      for (const yc of [y1, y0]) if (Math.abs(dy) > 1e-6) { const t = (yc - oy) / dy; if (t >= 0 && t < maxT && (best === null || t < best)) { const x = ox + dx * t - px, z = oz + dz * t - pz; if (x * x + z * z <= r * r) best = t; } }
      return best;
    }
    function hitWizard(ox, oy, oz, dx, dy, dz, maxT, px, py, pz, crouch, chibi) {
      const H = chibi ? (crouch ? HBKC : HBK) : crouch ? HBC : HB0;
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
        const levels = new Set([BASE]); for (const b of BLOCKS) if (WALK.has(b.k) && inRect(b, x, z, 0)) levels.add(b.y1);
        for (const y0 of levels) if (Math.abs(groundAt(x, z, y0, 0.05) - y0) < 0.01) add(x, z, y0);
      }
      const n0 = nodes.length; for (const b of BLOCKS) if (b.k === 'stair') {
        add(b.x, b.z, b.y1);
        if (b.foot !== undefined || b.y1 - BASE <= 0.31) for (const ox of [-1.6, -0.8, 0, 0.8, 1.6]) for (const oz of [-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4]) if (ox || oz) add(b.x + ox, b.z + oz, b.foot !== undefined ? b.foot : BASE); // around the foot of each flight
      }
      // doorways: a point in the gap and one on each side
      for (const [x, z, ax] of DOORS) for (const o of [0, -1.2, 1.2]) { const px = ax === 'x' ? x : x + o, pz = ax === 'x' ? z + o : z; add(px, pz, groundAt(px, pz, BASE + 1.3, 0.05)); }
      for (let i = n0; i < nodes.length; i++) nodes[i].st = true;
      for (const a of nodes) for (const b of nodes) {
        if (a === b) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > (a.st || b.st ? 4.2 : 2.9) || Math.abs(a.y - b.y) > 1.2) continue;
        if (walkable(a, b)) a.nb.push(b.i);
      }
      for (const q of PADS) { const t = PADS[q.to]; let a = null, b = null, da = 9, db = 9;
        for (const n of nodes) { const d1 = Math.hypot(n.x - q.x, n.z - q.z) + Math.abs(n.y - q.y), d2 = Math.hypot(n.x - t.x, n.z - t.z) + Math.abs(n.y - t.y); if (d1 < da) { da = d1; a = n; } if (d2 < db) { db = d2; b = n; } }
        if (a && b) { a.nb.push(b.i); (a.tp = a.tp || new Set()).add(b.i); } }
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
        for (const j of N[cur].nb) { const c = g.get(cur) + (N[cur].tp && N[cur].tp.has(j) ? 1.5 : Math.hypot(N[j].x - N[cur].x, N[j].z - N[cur].z) + Math.abs(N[j].y - N[cur].y));
          if (c < (g.has(j) ? g.get(j) : 1e9)) { g.set(j, c); prev.set(j, cur); open.add(j); } }
      }
      if (!prev.has(to.i)) return [];
      const out = []; let c = to.i; while (c !== undefined && c !== from.i) { out.push(N[c]); c = prev.get(c); } return out.reverse();
    }


    for (const q of PADS) q.y = groundAt(q.x, q.z, BASE + 0.3);
    const slowAt = p => (BASE < 0 && p.y < BASE + 0.5 ? 0.6 : 1); // wading through the harbour water
    const FFA = def.SPAWNS.A.concat(def.SPAWNS.B, def.ffa || []);
    return { id: def.id, name: def.name, theme: def.theme, W, D, BASE, R, BODY_H, STEP, G, BLOCKS, SPAWNS: def.SPAWNS, FFA, ZONE: def.ZONE, FLAGS: def.FLAGS, POI: def.POI,
      groundAt, collide, step, ray3, los, hitWizard, rayT, buildNav, nearestNode, path, slowAt, PADS, tpOK, HITBOX: { HB0, HBC, HBK, HBKC } };
  }

  /* =================== MAP 1 · CASTILLO NOCTIS =================== */
  const castle = makeMap({ id: 'castle', name: 'Noctis Castle', theme: 'castle', W: 36, D: 24, base: 0,
    build({ B, both, wallX, wallZ, stairsX, setDoorH }) {
      let DOOR_H = 4.2; const set = h => { DOOR_H = h; setDoorH(h); };
  /* ---------- outer castle walls ---------- */
      const T = 2, OH = 12, W = 36, D = 24;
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
      set(3.4);
      wallX(17.5, -27, 27, [[-22, -20], [-8, -6], [6, 8], [20, 22]], 6);
      for (const s of [-1, 1]) { wallZ(s * 16, 11.5, 17, [[13, 15.5]], 6); wallZ(s * 12, 18, 24, [[20, 22.5]], 6); }
      both(-21, 14.5, 1.4, 1.4, 1.4, 'crate'); both(-4, 14, 1.4, 1.4, 1.4, 'crate');
      both(-17, 21, 2.2, 0.8, 1.15, 'low'); both(-3.5, 21.5, 1.4, 1.4, 1.4, 'crate');
      B(0, 20.8, 1.2, 1.2, 6, 'pillar');
    
    
    },
    SPAWNS: { A: [[-29.5, -4], [-29.5, 0], [-29.5, 4], [-31, -2], [-31, 2], [-29.5, -14], [-29.5, 14], [-31, 6]],
              B: [[29.5, 4], [29.5, 0], [29.5, -4], [31, 2], [31, -2], [29.5, 14], [29.5, -14], [31, -6]] },
    ffa: [[-18, -17], [18, -17], [-12, -22.5], [12, -22.5], [-16, 3], [16, -3], [0, 3], [-20, 21], [20, 21], [-6, 14], [6, 14], [0, -14]],
    ZONE: { x: 0, z: 0, r: 5, y: 4.4 }, FLAGS: { A: [-32.5, 0], B: [32.5, 0] },
    POI: [[0, 2, 4.4], [-10, -23, 3], [10, -23, 3], [0, -14, 0], [-20, 0, 0], [20, 0, 0], [-18, 14, 0], [18, 14, 0], [0, 21, 0], [-6, 21, 0], [6, 21, 0]],
  });

  /* =================== MAP 2 · BIBLIOTECA ARCANA =================== */
  const library = makeMap({ id: 'library', name: 'Arcane Library', theme: 'library', W: 32, D: 22, base: 0, doorH: 4.4,
    build({ B, both, wallX, wallZ, stairsX }) {
      const W = 32, D = 22, T = 2, OH = 11;
      B(0, -D - T / 2, 2 * W + 2 * T, T, OH, 'outer'); B(0, D + T / 2, 2 * W + 2 * T, T, OH, 'outer');
      B(-W - T / 2, 0, T, 2 * D, OH, 'outer'); B(W + T / 2, 0, T, 2 * D, OH, 'outer');
      for (const s of [-1, 1]) wallZ(s * 24, -D, D, [[-14, -10], [-2, 2], [10, 14]], 8, 'wall', 1.2);
      both(-28, -8, 1.4, 1.4, 1.3, 'crate'); both(-28, 8, 1.4, 1.4, 1.3, 'crate');
      // mezzanines along the north and south walls (reading galleries), stairs by each spawn
      for (const s of [-1, 1]) {
        B(0, s * 20.5, 36, 3, 3.2, 'plat', 2.8);
        stairsX(-22.2, 1, s * 20.5, 3, 11, 3.2 / 11, 4.2 / 11);
        wallX(s * 18.8, -18, 18, [[-7, -5], [5, 7]], 4.45, 'parapet', 0.3, 3.2);
        both(-12, s * 20.5, 0.8, 0.8, 2.8, 'pillar'); both(-4, s * 20.5, 0.8, 0.8, 2.8, 'pillar');
      }
      // north reading room: bookshelf aisles
      both(-17, -14.5, 5, 0.8, 3, 'shelf'); both(-9.5, -16, 4, 0.8, 3, 'shelf'); both(-9.5, -11.5, 4, 0.8, 3, 'shelf'); both(-3, -14, 0.8, 4, 3, 'shelf');
      // dividers with wide arches
      for (const s of [-1, 1]) wallX(s * 8.5, -24, 24, [[-20, -16], [-10, -6], [-2, 2], [6, 10], [16, 20]], 4.5);
      // the rotunda: a ring of columns around the great orb pedestal
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; B(+(Math.cos(a) * 6.3).toFixed(2), +(Math.sin(a) * 5.2).toFixed(2), 1.2, 1.2, 7, 'column'); }
      B(0, 0, 2.6, 2.6, 3.2, 'pedestal');
      both(-17, -4, 3, 1.4, 0.95, 'table'); both(-17, 4, 3, 1.4, 0.95, 'table'); both(-11.5, -2.8, 1.4, 3, 0.95, 'table'); both(-11.5, 4.2, 1.4, 2.4, 0.95, 'table');
      both(-20.5, 0, 1.2, 1.2, 1.3, 'crate');
      // south archive: tighter shelves
      both(-17, 14, 5, 0.8, 3, 'shelf'); both(-10.5, 12, 0.8, 4, 3, 'shelf'); both(-5.5, 15.5, 5, 0.8, 3, 'shelf'); B(0, 12.5, 3, 0.8, 3, 'shelf');
    },
    SPAWNS: { A: [[-27.5, -4], [-27.5, 0], [-27.5, 4], [-29, -2], [-29, 2], [-27.5, -12], [-27.5, 12], [-29, 6]],
              B: [[27.5, 4], [27.5, 0], [27.5, -4], [29, 2], [29, -2], [27.5, 12], [27.5, -12], [29, -6]] },
    ffa: [[-14, -12.5], [14, -12.5], [-8, -20.5], [8, 20.5], [-14, 0], [14, 0], [0, 6], [0, -6], [-14, 16], [14, 16]],
    ZONE: { x: 0, z: 0, r: 5.5, y: 0 }, FLAGS: { A: [-30, 0], B: [30, 0] },
    POI: [[0, -20.5, 3.2], [0, 20.5, 3.2], [0, 4, 0], [0, -4, 0], [-12, -14, 0], [12, -14, 0], [-12, 14, 0], [12, 14, 0], [-16, 0, 0], [16, 0, 0]],
  });

  /* =================== MAP 3 · PUERTO NOCTURNO =================== */
  const harbor = makeMap({ id: 'harbor', name: 'Night Harbor', theme: 'harbor', W: 36, D: 24, base: -1.2,
    build({ B, both, wallX, wallZ, stairsX, stairsZ }) {
      const W = 36, D = 24, T = 2, OH = 7, BASE = -1.2;
      B(0, -D - T / 2, 2 * W + 2 * T, T, OH, 'outer'); B(0, D + T / 2, 2 * W + 2 * T, T, OH, 'outer');
      B(-W - T / 2, 0, T, 2 * D, OH, 'outer'); B(W + T / 2, 0, T, 2 * D, OH, 'outer');
      // wooden docks on both sides of the canal, two bridges across
      both(-21, 0, 30, 48, 0, 'dock'); B(0, -14, 12, 4, 0, 'dock'); B(0, 14, 12, 4, 0, 'dock');
      for (const s of [-1, 1]) wallZ(s * 30, -D, D, [[-14, -10], [-2, 2], [10, 14]], 7, 'wall', 1.2);
      // ladders up from the water
      for (const z of [-20, -7, 7, 20]) stairsX(-4.2, -1, z, 1.8, 4, 0.3, 0.45, BASE);
      // the moored ship: hull deck at 1.4, gangplanks from both docks, rails, cabin and mast
      B(0, 0, 7, 13, 1.4, 'hull');
      stairsX(-6, 1, 0, 2, 5, 0.28, 0.5, 0);
      both(-3.35, -3.85, 0.3, 5.3, 2.4, 'rail', 1.4); both(-3.35, 3.85, 0.3, 5.3, 2.4, 'rail', 1.4);
      B(0, -6.35, 7, 0.3, 2.4, 'rail', 1.4); B(0, 6.35, 7, 0.3, 2.4, 'rail', 1.4);
      B(0, 3.3, 3.4, 3, 3.8, 'cabin', 1.4); B(0, -3, 0.5, 0.5, 11, 'mast', 1.4);
      // warehouses (two per side), open to the sky
      for (const s of [-1, 1]) {
        wallX(s * 12, -26, -14, [[-22, -19]], 5, 'shed'); wallX(s * 12, 14, 26, [[19, 22]], 5, 'shed');
        wallZ(-14, s < 0 ? -22 : 12, s < 0 ? -12 : 22, [s < 0 ? [-18, -15] : [15, 18]], 5, 'shed'); wallZ(14, s < 0 ? -22 : 12, s < 0 ? -12 : 22, [s < 0 ? [-18, -15] : [15, 18]], 5, 'shed');
        wallZ(-26, s < 0 ? -24 : 12, s < 0 ? -12 : 24, [], 5, 'shed'); wallZ(26, s < 0 ? -24 : 12, s < 0 ? -12 : 24, [], 5, 'shed');
        both(-20, s * 17, 1.4, 1.4, 1.4, 'crate', 0); both(-17, s * 20, 1.2, 1.2, 1.2, 'barrel', 0);
      }
      // watchtowers on the quays (high ground with a chest-high rail)
      both(-11, 0, 3, 3, 4.2, 'plat', 3.8);
      for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) both(-11 + dx, dz, 0.3, 0.3, 3.8, 'pillar', 0);
      stairsZ(6.2, -1, -11, 1.6, 14, 0.3, 0.33, 0);
      both(-11, -1.35, 3, 0.3, 5.45, 'parapet', 4.2); both(-12.35, 0, 0.3, 3, 5.45, 'parapet', 4.2); both(-9.65, -0.4, 0.3, 2.2, 5.45, 'parapet', 4.2);
      // cargo cover
      both(-20, -6, 1.4, 1.4, 1.4, 'crate', 0); both(-17, 6, 1.4, 1.4, 1.4, 'crate', 0); both(-22, 0, 2.8, 1.4, 1.4, 'crate', 0);
      both(-8, -9, 1.1, 1.1, 1.2, 'barrel', 0); both(-8, 9.5, 1.1, 1.1, 1.2, 'barrel', 0); both(-8, -20, 1.4, 1.4, 1.4, 'crate', 0); both(-8.5, 20, 1.4, 1.4, 1.4, 'crate', 0);
      both(-26.5, -6, 1.2, 1.2, 1.2, 'barrel', 0); both(-26.5, 6, 1.2, 1.2, 1.2, 'barrel', 0);
    },
    SPAWNS: { A: [[-32.5, -4], [-32.5, 0], [-32.5, 4], [-34, -2], [-34, 2], [-32.5, -12], [-32.5, 12], [-34, 6]],
              B: [[32.5, 4], [32.5, 0], [32.5, -4], [34, 2], [34, -2], [32.5, 12], [32.5, -12], [34, -6]] },
    ffa: [[-20, -17], [20, 17], [-20, 17], [20, -17], [-11, 0], [11, 0], [0, -14], [0, 14], [-16, 0], [16, 0], [-8, -15], [8, 15]],
    ZONE: { x: 0, z: -1, r: 3.6, y: 1.4 }, FLAGS: { A: [-34, 0], B: [34, 0] },
    POI: [[0, -1, 1.4], [-11, 0, 4.2], [11, 0, 4.2], [-20, -17, 0], [20, 17, 0], [0, -14, 0], [0, 14, 0], [-16, 0, 0], [16, 0, 0], [-5, -20, -1.2], [5, 20, -1.2]],
  });


  /* =================== MAP 4 · FAIRY GROVE (Kokiri-style forest village) =================== */
  const grove = makeMap({ id: 'grove', name: 'Fairy Grove', theme: 'grove', W: 34, D: 24, base: 0,
    build({ B, both, wallZ, stairsX, stairsZ }) {
      const W = 34, D = 24, T = 2, OH = 9;
      B(0, -D - T / 2, 2 * W + 2 * T, T, OH, 'outer'); B(0, D + T / 2, 2 * W + 2 * T, T, OH, 'outer');
      B(-W - T / 2, 0, T, 2 * D, OH, 'outer'); B(W + T / 2, 0, T, 2 * D, OH, 'outer');
      for (const s of [-1, 1]) wallZ(s * 26, -D, D, [[-14, -10], [-2, 2], [10, 14]], 4, 'wall', 1.2);   // living hedges
      both(-30, -8, 1.4, 1.4, 1.3, 'crate'); both(-30, 8, 1.4, 1.4, 1.3, 'crate');
      // the great stump in the middle (King of the Hill on top), root steps north and south
      B(0, 0, 8, 8, 2.4, 'stump');
      stairsZ(-7.6, 1, 0, 2.4, 8, 0.3, 0.45, 0, false); stairsZ(7.6, -1, 0, 2.4, 8, 0.3, 0.45, 0, false);
      // four tree houses: a deck on a trunk, a ramp toward the middle, two hut walls for cover
      for (const sz of [-1, 1]) {
        both(-14, sz * 13, 2.4, 2.4, 2.6, 'trunk'); both(-14, sz * 13, 6, 6, 3.0, 'plat', 2.6);
        stairsX(-6.5, -1, sz * 13, 1.8, 10, 0.3, 0.45);
        both(-14, sz * 15.8, 5.4, 0.35, 4.6, 'hut', 3.0); both(-16.8, sz * 13, 0.35, 5.4, 4.6, 'hut', 3.0);
      }
      // fallen logs, mossy rocks and bushes
      both(-8, -6, 4, 1, 1.0, 'log'); both(-8, 6, 4, 1, 1.0, 'log');
      both(-20, 0, 1.6, 4, 1.3, 'rock'); both(-4, -17.5, 2, 2, 1.6, 'rock'); both(-4, 17.5, 2, 2, 1.6, 'rock');
      both(-20, -18, 3, 1, 1.0, 'log'); both(-20, 18, 3, 1, 1.0, 'log');
      both(-11, -3, 1.6, 1.6, 1.4, 'bush'); both(-11, 3.2, 1.6, 1.6, 1.4, 'bush'); both(-22, -8, 1.6, 1.6, 1.4, 'bush'); both(-22, 8, 1.6, 1.6, 1.4, 'bush');
      B(0, -17, 6, 1.2, 1.1, 'log'); B(0, 17, 6, 1.2, 1.1, 'log');
      both(-9, -21, 1.6, 1.6, 10, 'tree'); both(-9, 21, 1.6, 1.6, 10, 'tree'); both(-21, -12, 1.6, 1.6, 10, 'tree'); both(-21, 12, 1.6, 1.6, 10, 'tree');
      both(-4.6, -10, 1.4, 1.4, 10, 'tree'); both(-4.6, 10, 1.4, 1.4, 10, 'tree');
    },
    SPAWNS: { A: [[-29.5, -4], [-29.5, 0], [-29.5, 4], [-31, -2], [-31, 2], [-29.5, -14], [-29.5, 14], [-31, 6]],
              B: [[29.5, 4], [29.5, 0], [29.5, -4], [31, 2], [31, -2], [29.5, 14], [29.5, -14], [31, -6]] },
    ffa: [[-14, -13], [14, 13], [-14, 13], [14, -13], [0, -12], [0, 12], [-8, 0], [8, 0], [-18, -21], [18, 21], [-17, 4], [17, -4]],
    ZONE: { x: 0, z: 0, r: 3.6, y: 2.4 }, FLAGS: { A: [-31.5, 0], B: [31.5, 0] },
    POI: [[0, 0, 2.4], [-14, -13, 3], [14, -13, 3], [-14, 13, 3], [14, 13, 3], [0, -14, 0], [0, 14, 0], [-8, 0, 0], [8, 0, 0], [-18, 0, 0], [18, 0, 0]],
  });

  /* =================== MAP 5 · HAUNTED HOLLOW (a cabin in a cursed wood) =================== */
  const hollow = makeMap({ id: 'hollow', name: 'Haunted Hollow', theme: 'hollow', W: 34, D: 24, base: 0,
    build({ B, both, wallZ, stairsX }) {
      const W = 34, D = 24, T = 2, OH = 8;
      B(0, -D - T / 2, 2 * W + 2 * T, T, OH, 'outer'); B(0, D + T / 2, 2 * W + 2 * T, T, OH, 'outer');
      B(-W - T / 2, 0, T, 2 * D, OH, 'outer'); B(W + T / 2, 0, T, 2 * D, OH, 'outer');
      for (const s of [-1, 1]) wallZ(s * 26, -D, D, [[-14, -10], [-2, 2], [10, 14]], 4.2, 'wall', 1.2);   // old graveyard walls
      both(-30, -8, 1.4, 1.4, 1.3, 'crate'); both(-30, 8, 1.4, 1.4, 1.3, 'crate');
      // the haunted cabin blocks the middle; its porch faces the hill (south)
      B(0, -3, 13, 8.4, 7, 'cabin'); B(0, 2.0, 7, 1.6, 0.45, 'porch');
      // graveyard north: headstones and a crypt
      for (const [x, z] of [[-4, -13], [-7, -15.5], [-3, -18], [-9, -19], [-11, -13.5]]) both(x, z, 1.1, 0.4, 1.2, 'grave');
      B(0, -17, 4.6, 3.4, 3.6, 'crypt');
      // pumpkin patch south (around the hill) and fences
      for (const [x, z] of [[-6, 12.5], [-9, 15.5], [-4, 17], [-11, 11], [-7, 20]]) both(x, z, 1, 1, 0.9, 'pumpkin');
      both(-13, 8.5, 0.3, 6, 1.0, 'fence'); both(-13, -9, 0.3, 6, 1.0, 'fence'); both(-18, 15, 6, 0.3, 1.0, 'fence');
      // crooked dead trees
      both(-16, -3, 1.4, 1.4, 8, 'tree'); both(-17, 5, 1.4, 1.4, 8, 'tree'); both(-8, -22, 1.4, 1.4, 8, 'tree'); both(-21, -18, 1.4, 1.4, 8, 'tree'); both(-15, 21, 1.4, 1.4, 8, 'tree');
      // the old well and hay bales
      both(-9, 3.5, 1.8, 1.8, 1.0, 'well'); both(-21, -5, 1.6, 1.6, 1.2, 'crate'); both(-20, 10, 2.4, 1.2, 1.2, 'crate');
      // lookouts in the north corners (high ground), reached by a ramp
      both(-17, -14, 4, 4, 3.2, 'plat', 2.8);
      stairsX(-10.6, -1, -15, 1.6, 11, 0.2909, 0.4);
      both(-17, -16.1, 4, 0.25, 4.3, 'rail', 3.2); both(-19.1, -14, 0.25, 4, 4.3, 'rail', 3.2);
    },
    SPAWNS: { A: [[-29.5, -4], [-29.5, 0], [-29.5, 4], [-31, -2], [-31, 2], [-29.5, -14], [-29.5, 14], [-31, 6]],
              B: [[29.5, 4], [29.5, 0], [29.5, -4], [31, 2], [31, -2], [29.5, 14], [29.5, -14], [31, -6]] },
    ffa: [[-17, -14], [17, -14], [0, 12], [0, -21], [-9, 8], [9, 8], [-12, -2], [12, -2], [-6, 19], [6, 19], [-20, 1], [20, 1]],
    ZONE: { x: 0, z: 8, r: 3.6, y: 0 }, FLAGS: { A: [-31.5, 0], B: [31.5, 0] },
    POI: [[0, 8, 0], [-17, -14, 3.2], [17, -14, 3.2], [0, -13, 0], [-9, 0, 0], [9, 0, 0], [-8, 16, 0], [8, 16, 0], [-18, 4, 0], [18, 4, 0], [0, 20, 0]],
  });

  /* =================== MAP 6 · MOSS SHRINE (ruins of an old forest temple) =================== */
  const shrine = makeMap({ id: 'shrine', name: 'Moss Shrine', theme: 'shrine', W: 32, D: 24, base: 0,
    build({ B, both, wallZ, stairsX, stairsZ }) {
      const W = 32, D = 24, T = 2, OH = 9;
      B(0, -D - T / 2, 2 * W + 2 * T, T, OH, 'outer'); B(0, D + T / 2, 2 * W + 2 * T, T, OH, 'outer');
      B(-W - T / 2, 0, T, 2 * D, OH, 'outer'); B(W + T / 2, 0, T, 2 * D, OH, 'outer');
      for (const s of [-1, 1]) wallZ(s * 24.5, -D, D, [[-14, -10], [-2, 2], [10, 14]], 5, 'wall', 1.2);
      both(-28.5, -8, 1.4, 1.4, 1.3, 'crate'); both(-28.5, 8, 1.4, 1.4, 1.3, 'crate');
      // the dais: three low tiers (step up anywhere), King of the Hill on top
      B(0, 0, 11, 11, 0.4, 'dais'); B(0, 0, 8.6, 8.6, 0.8, 'dais'); B(0, 0, 6.2, 6.2, 1.2, 'dais');
      // broken colonnade around it (some short enough to hide behind)
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; B(+(Math.cos(a) * 8.2).toFixed(2), +(Math.sin(a) * 7.6).toFixed(2), 1.1, 1.1, i % 2 ? 1.5 : 6, 'column'); }
      // four ruined temples with an upper floor (stairs on the inner side)
      for (const sz of [-1, 1]) {
        both(-15, sz * 14, 6, 6, 3.2, 'plat', 2.8);
        for (const [dx, dz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) both(-15 + dx, sz * 14 + dz, 0.8, 0.8, 2.8, 'column');
        stairsX(-7.6, -1, sz * 14, 1.8, 11, 3.2 / 11, 0.4);
        both(-15, sz * 17.1, 6, 0.6, 4.6, 'ruin', 3.2); both(-18.1, sz * 14, 0.6, 3.5, 4.6, 'ruin', 3.2);
      }
      // fallen walls and mossy boulders
      both(-8, -19.5, 5, 0.8, 2.2, 'ruin'); both(-8, 19.5, 5, 0.8, 2.2, 'ruin'); both(-19.5, 0, 0.8, 5, 2.2, 'ruin');
      both(-5.5, -11.5, 1.8, 1.8, 1.4, 'rock'); both(-5.5, 11.5, 1.8, 1.8, 1.4, 'rock'); both(-21, -7, 2.2, 2.2, 1.6, 'rock'); both(-21, 7, 2.2, 2.2, 1.6, 'rock');
      B(0, -15, 4, 1.2, 1.1, 'rock'); B(0, 15, 4, 1.2, 1.1, 'rock');
      both(-11, -5, 1.2, 3, 1.1, 'low'); both(-11, 5, 1.2, 3, 1.1, 'low');
    },
    SPAWNS: { A: [[-27.5, -4], [-27.5, 0], [-27.5, 4], [-29, -2], [-29, 2], [-27.5, -14], [-27.5, 14], [-29, 6]],
              B: [[27.5, 4], [27.5, 0], [27.5, -4], [29, 2], [29, -2], [27.5, 14], [27.5, -14], [29, -6]] },
    ffa: [[-15, -14], [15, 14], [-15, 14], [15, -14], [0, -11], [0, 11], [-11, 0], [11, 0], [-8, -22], [8, 22], [-19, -3], [19, 3]],
    ZONE: { x: 0, z: 0, r: 3, y: 1.2 }, FLAGS: { A: [-29.5, 0], B: [29.5, 0] },
    POI: [[0, 0, 1.2], [-15, -14, 3.2], [15, -14, 3.2], [-15, 14, 3.2], [15, 14, 3.2], [0, -18, 0], [0, 18, 0], [-11, 0, 0], [11, 0, 0], [-17, -5, 0], [17, 5, 0]],
  });

  /* =================== MAP 7 · MUSHROOM HOLLOW (you are tiny: giant mushrooms, acorns and buttons) =================== */
  const mushroom = makeMap({ id: 'mushroom', name: 'Mushroom Hollow', theme: 'mushroom', W: 50, D: 36, base: 0,
    // Valorant-style layout, fair by 180° rotation: three routes from each base (north / mid / south), two raised rooms
    // (the teacup in the north, the flowerpot in the south) each with three doors, the sunken hollow in the middle with the
    // giant mushroom (hill on its cap), fairy-ring teleports and leaf curtains (shoot through, can't see through).
    build({ B, twin }) {
      const W = 50, D = 36, OH = 10, RK = 7, RH = 1.6, Q = Math.PI / 4, foot = b => { b.foot = 0; if (b.tw) b.tw.foot = 0; };
      B(0, -D - 1, 2 * W + 4, 2, OH, 'outer'); B(0, D + 1, 2 * W + 4, 2, OH, 'outer'); B(-W - 1, 0, 2, 2 * D + 4, OH, 'outer'); B(W + 1, 0, 2, 2 * D + 4, OH, 'outer');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(sx * W, sz * D, 11.31, 11.31, RK, 'rock', 0, Q);          // cut corners
      twin(-47, -23, 6, 26, RK, 'rock'); twin(-47, 23, 6, 26, RK, 'rock');                                          // around the bases
      // the two big root masses on each side (with 45° faces toward the hollow)
      twin(-25, -16, 22, 20, RK, 'rock'); twin(-13, -19, 2, 14, RK, 'rock'); twin(-5, -15, 14, 6, RK, 'rock'); twin(-12.5, -10.5, 8.49, 4.24, RK, 'rock', 0, Q);
      twin(-25, 16, 22, 20, RK, 'rock'); twin(-13, 19, 2, 14, RK, 'rock'); twin(-10, 15, 4, 6, RK, 'rock'); twin(-12.5, 10.5, 8.49, 4.24, RK, 'rock', 0, -Q);
      twin(-12, -33.5, 2, 5, RK, 'rock'); twin(-12, 33.5, 2, 5, RK, 'rock');                                        // door jambs
      // the rooms: raised floors, stairs up from the routes and from the hollow, a leaf curtain over each hollow door
      twin(0, -27, 24, 18, RH, 'plat');
      for (let i = 0; i < 6; i++) { const y = +(RH * (i + 1) / 6).toFixed(3);
        const s1 = twin(-17.5 + i, -28.5, 1, 5, y, 'stair'), s2 = twin(-17.5 + i, 28.5, 1, 5, y, 'stair'), s3 = twin(5, -12.5 - i, 6, 1, y, 'stair');
        if (i === 0) for (const b of [s1, s2, s3]) foot(b); }
      twin(5, -12, 6, 0.3, 3.6, 'leaf');
      // the giant mushroom: a flat cap on a stem, two fungus flights climb to its rim
      B(0, 0, 3.2, 3.2, 4.0, 'stem'); B(0, 0, 10, 6, 4.4, 'cap', 4.0); B(0, 0, 6, 10, 4.4, 'cap', 4.0); B(0, 0, 8.4, 8.4, 4.4, 'cap', 4.0);
      for (let i = 0; i < 11; i++) { const b = twin(-2.4 + (i + 0.5) * 0.45, -6.3, 0.45, 2.6, +(0.4 * (i + 1)).toFixed(2), 'stair'); if (i === 0) foot(b); }
      // cover: acorns, chestnuts, pebbles (some turned), a button step; the teacup / the upturned pot to jump on in the rooms
      twin(-40, -20, 1.6, 1.6, 1.9, 'acorn'); twin(-40, 18, 2.6, 2.6, 2.4, 'nut');
      twin(-32, -31, 1.6, 1.6, 1.9, 'acorn'); twin(-19, -34, 1.8, 1.2, 1.1, 'pebble', 0, 0.5);
      twin(-30, 3, 1.6, 1.6, 1.9, 'acorn'); twin(-19, 3.5, 2.6, 2.6, 0.4, 'button'); twin(-33, -3, 1.8, 1.2, 1.2, 'pebble', 0, -0.6);
      twin(-28, 31, 2.6, 2.6, 2.4, 'nut'); twin(-22, 28, 1.6, 1.6, 1.9, 'acorn');
      twin(-9, -2, 1.6, 1.6, 1.9, 'acorn'); twin(-6, -8.5, 2, 1.2, 1.2, 'pebble', 0, 0.6);
      twin(-3, -28, 5, 5, RH + 1.1, 'cup', RH); twin(-3, -28, 6.4, 3.4, RH + 1.1, 'cupx', RH); twin(-3, -28, 3.4, 6.4, RH + 1.1, 'cupx', RH); twin(8, -31, 1.6, 1.6, RH + 1.9, 'acorn', RH); twin(-8, -21, 2.6, 2.6, RH + 2.4, 'nut', RH); twin(-2, -20.6, 1.8, 1.2, RH + 1.2, 'pebble', RH, 0.4);
    },
    TP: [[-24, -29, -24, -3], [24, 29, 24, 3]],
    SPAWNS: { A: [[-47, -6], [-47, -2], [-47, 2], [-47, 6], [-45.5, -4], [-45.5, 0], [-45.5, 4], [-48.5, 0]],
              B: [[47, 6], [47, 2], [47, -2], [47, -6], [45.5, 4], [45.5, 0], [45.5, -4], [48.5, 0]] },
    ffa: [[-40, -30], [40, 30], [-29, -30], [29, 30], [-28, 1], [28, -1], [-30, 31], [30, -31], [-9, 5], [9, -5], [-40, 8], [40, -8]],
    ZONE: { x: 0, z: 0, r: 4.5, y: 4.4 }, FLAGS: { A: [-47, 0], B: [47, 0] },
    POI: [[0, 0, 4.4], [0, -27, 1.6], [0, 27, 1.6], [-24, -29, 0], [24, 29, 0], [-25, 0, 0], [25, 0, 0], [-28, -31, 0], [28, 31, 0], [-28, 31, 0], [28, -31, 0], [-8, -6, 0], [8, 6, 0]],
  });

  /* =================== MAP 8 · FROSTSPIRE (an icy pass under the aurora) =================== */
  const frost = makeMap({ id: 'frost', name: 'Frostspire', theme: 'frost', W: 34, D: 24, base: 0,
    build({ B, both, wallX, wallZ, stairsX }) {
      const W = 34, D = 24, T = 2, OH = 10;
      B(0, -D - T / 2, 2 * W + 2 * T, T, OH, 'outer'); B(0, D + T / 2, 2 * W + 2 * T, T, OH, 'outer');
      B(-W - T / 2, 0, T, 2 * D, OH, 'outer'); B(W + T / 2, 0, T, 2 * D, OH, 'outer');
      for (const s of [-1, 1]) wallZ(s * 26, -D, D, [[-14, -10], [-2, 2], [10, 14]], 5, 'wall', 1.2);
      both(-30, -8, 1.4, 1.4, 1.3, 'crate'); both(-30, 8, 1.4, 1.4, 1.3, 'crate');
      // the frozen pond (King of the Hill) ringed by ice spires
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; B(+(Math.cos(a) * 6.8).toFixed(2), +(Math.sin(a) * 6.2).toFixed(2), 1.3, 1.3, i % 3 === 1 ? 2 : 5.5, 'crystal'); }
      // north ridge: a long rock ledge with snow walls (high ground), stairs at both ends
      B(0, -19.5, 26, 4, 2.8, 'plat', 2.4);
      stairsX(-18.4, 1, -19.5, 3, 9, 2.8 / 9, 0.6);
      wallX(-17.4, -13, 13, [[-1.2, 1.2]], 3.9, 'snowwall', 0.5, 2.8);
      both(-8, -19.5, 1, 1, 2.4, 'pillar'); both(-3, -19.5, 1, 1, 2.4, 'pillar');
      // south: a ruined watch hut and a broken bridge rail
      both(-9, 16, 5, 0.8, 3, 'ruin'); both(-11.1, 18.6, 0.8, 4.4, 3, 'ruin'); B(0, 19.5, 5, 1.2, 1.2, 'ice');
      // ice blocks, snow drifts and pines
      both(-12, -5, 1.6, 1.6, 1.3, 'ice'); both(-12, 5, 1.6, 1.6, 1.3, 'ice'); both(-19, 0, 1.4, 4.4, 1.1, 'snow');
      both(-5, -12, 3, 1.2, 1.0, 'snow'); both(-5, 12, 3, 1.2, 1.0, 'snow'); both(-20, -12, 1.6, 1.6, 1.4, 'ice'); both(-17, 11, 1.6, 1.6, 1.4, 'ice');
      both(-15, -6, 1.4, 1.4, 9, 'pine'); both(-16, 6.5, 1.4, 1.4, 9, 'pine'); both(-22, 19, 1.4, 1.4, 9, 'pine'); both(-6, 21, 1.4, 1.4, 9, 'pine'); both(-22, -21.5, 1.4, 1.4, 9, 'pine');
    },
    SPAWNS: { A: [[-29.5, -4], [-29.5, 0], [-29.5, 4], [-31, -2], [-31, 2], [-29.5, -14], [-29.5, 14], [-31, 6]],
              B: [[29.5, 4], [29.5, 0], [29.5, -4], [31, 2], [31, -2], [29.5, 14], [29.5, -14], [31, -6]] },
    ffa: [[-10, -19.5], [10, -19.5], [0, -10], [0, 10], [-12, 0], [12, 0], [-8, 13], [8, 13], [-20, 7], [20, -7], [-20, -17], [20, 17]],
    ZONE: { x: 0, z: 0, r: 4.2, y: 0 }, FLAGS: { A: [-31.5, 0], B: [31.5, 0] },
    POI: [[0, 0, 0], [-10, -19.5, 2.8], [10, -19.5, 2.8], [0, -19.5, 2.8], [-12, 0, 0], [12, 0, 0], [-8, 13, 0], [8, 13, 0], [-19, -6, 0], [19, 6, 0], [0, 16, 0]],
  });

  const MAPS = { castle, library, harbor, grove, hollow, shrine, mushroom, frost };
  const API = Object.assign({ MAPS, list: Object.values(MAPS).map(m => ({ id: m.id, name: m.name })), get: id => MAPS[id] || castle, R, BODY_H, STEP, G }, castle);
  API.MAPS = MAPS; API.get = id => MAPS[id] || castle;
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ARENA = API;
})(typeof self !== 'undefined' ? self : this);
