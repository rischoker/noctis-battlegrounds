// Noctis Battlegrounds — prototype server.
// Serves the projector screen (/) and the phone game (/play), runs the match (Team Deathmatch),
// validates movement, simulates spells and hits, and drives the bots.
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). All rights reserved.
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const compression = require('compression');
const { Server } = require('socket.io');
const A = require('./public/shared/arena.js');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const app = express();
app.disable('x-powered-by');
app.use(compression());
// html + service worker always fresh; everything else is versioned by the service worker and cached for 30 days
app.use(express.static(PUB, {
  extensions: ['html'],
  setHeaders: (res, file) => {
    if (/\.(html|webmanifest)$/.test(file) || /[\\/]sw\.js$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
    else res.setHeader('Cache-Control', 'public, max-age=2592000');
  },
}));
app.get('/healthz', (_q, res) => res.json({ ok: true, rooms: rooms.size, up: Math.round(process.uptime()) }));

const server = http.createServer(app);
const io = new Server(server, { transports: ['polling', 'websocket'], pingInterval: 10000, pingTimeout: 25000, maxHttpBufferSize: 1e5 });

/* ---------------- rules ---------------- */
const RULES = {
  speed: 6.2, crouchSpeed: 0.5, hp: 100,
  bolt: { dmg: 24, head: 55, range: 70, cd: 0.33, maxLag: 0.45 }, // instant-travel spell (like a bullet)
  blink: { dist: 5.5, cd: 5 },
  respawn: 4, protect: 1.6, multiGap: 10,
  matchSec: 240, killGoal: 25,
  maxHumans: 8, maxTotal: 10,
};
const TICK = 1 / 30, SNAP_EVERY = 2; // simulate at 30 Hz, send snapshots at 15 Hz
const BOT_NAMES = ['Ember', 'Frost', 'Gale', 'Thorn', 'Umbra', 'Volt', 'Sable', 'Quill'];

const rooms = new Map();
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; };
const cleanName = n => String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 14);
const r2 = x => Math.round(x * 100) / 100;
const now = () => Date.now() / 1000;

function makeRoom() {
  const r = { code: newCode(), hostKey: crypto.randomBytes(12).toString('hex'), hostSid: null, phase: 'lobby', players: new Map(), nextN: 1,
    proj: [], nextP: 1, score: { A: 0, B: 0 }, endsAt: 0, startsAt: 0, feed: [], last: Date.now(), tickN: 0, result: null };
  rooms.set(r.code, r);
  return r;
}
const humans = r => [...r.players.values()].filter(p => !p.bot);
const teamCount = (r, t) => [...r.players.values()].filter(p => p.team === t).length;
const pickTeam = r => (teamCount(r, 'A') <= teamCount(r, 'B') ? 'A' : 'B');
const freeSkin = r => { const used = new Set([...r.players.values()].map(p => p.skin)); return [0, 1, 2, 3, 4, 5].find(s => !used.has(s)) ?? crypto.randomInt(6); };

function newPlayer(r, o) {
  return Object.assign({ n: r.nextN++, pid: crypto.randomBytes(8).toString('hex'), name: 'Wizard', skin: 0, team: pickTeam(r), bot: false, sid: null, connected: true,
    x: 0, z: 0, y: 0, vy: 0, ry: 0, hp: RULES.hp, alive: false, moving: false, castT: 0, protT: 0, respawnAt: 0, lastIn: now(), burstT: 0,
    cdBolt: 0, cdBlink: 0, hist: [], k: 0, d: 0, dmg: 0, shots: 0, hits: 0, hs: 0, streak: 0, bestStreak: 0, multi: [], bestMulti: 0, bestMultiAt: null }, o);
}
const rosterOf = r => [...r.players.values()].map(p => ({ n: p.n, name: p.name, skin: p.skin, team: p.team, bot: p.bot, connected: p.connected }));
function pushRoster(r) { io.to('room:' + r.code).emit('roster', { players: rosterOf(r), phase: r.phase }); }
const toRoom = (r, ev, d) => io.to('room:' + r.code).emit(ev, d);
const toPlayer = (p, ev, d) => { if (p.sid) io.to(p.sid).emit(ev, d); };

function spawn(r, p) {
  const pts = A.SPAWNS[p.team];
  // choose the spawn point farthest from living enemies
  let best = pts[0], bestD = -1;
  for (const s of pts) {
    let m = 1e9; for (const q of r.players.values()) if (q.alive && q.team !== p.team) m = Math.min(m, Math.hypot(q.x - s[0], q.z - s[1]));
    m += Math.random() * 3; if (m > bestD) { bestD = m; best = s; }
  }
  p.x = best[0]; p.z = best[1]; p.ry = p.team === 'A' ? Math.PI / 2 : -Math.PI / 2;
  p.hp = RULES.hp; p.y = A.groundAt(p.x, p.z, 0); p.vy = 0; p.onGround = true; p.air = false; p.crouch = false; p.alive = true; if (p.ai) p.ai.path = []; p.protT = RULES.protect; p.lastIn = now(); p.burstT = 0.5;
  toPlayer(p, 'spawn', { x: p.x, z: p.z, y: p.y, ry: p.ry, hp: p.hp });
}

function startMatch(r) {
  A.buildNav(); // bots' routes (built once)
  r.phase = 'countdown'; r.startsAt = now() + 4; r.proj = []; r.score = { A: 0, B: 0 }; r.feed = []; r.result = null;
  for (const p of r.players.values()) {
    Object.assign(p, { hs: 0, hist: [], k: 0, d: 0, dmg: 0, shots: 0, hits: 0, streak: 0, bestStreak: 0, multi: [], bestMulti: 0, bestMultiAt: null, cdBolt: 0, cdBlink: 0 });
    spawn(r, p); p.protT = 99;
  }
  toRoom(r, 'phase', { phase: 'countdown', in: 4, rules: publicRules() });
  pushRoster(r);
}
const publicRules = () => ({ speed: RULES.speed, crouchSpeed: RULES.crouchSpeed, hp: RULES.hp, bolt: RULES.bolt, blink: RULES.blink, respawn: RULES.respawn, matchSec: RULES.matchSec, killGoal: RULES.killGoal });

function endMatch(r) {
  r.phase = 'end';
  const list = [...r.players.values()];
  const stats = list.map(p => ({ n: p.n, name: p.name, skin: p.skin, team: p.team, bot: p.bot, k: p.k, d: p.d, dmg: Math.round(p.dmg),
    acc: p.shots ? Math.round(p.hits / p.shots * 100) : 0, hs: p.hs, streak: p.bestStreak, multi: p.bestMulti }));
  const win = r.score.A > r.score.B ? 'A' : r.score.B > r.score.A ? 'B' : 'draw';
  const score = s => s.k * 100 + s.dmg - s.d * 40;
  const mvp = stats.filter(s => s.k > 0 || s.dmg > 0).sort((a, b) => score(b) - score(a))[0] || null;
  // play of the game: best multikill (ties → longest streak)
  let potg = null;
  for (const p of list) if (p.bestMulti >= 2 && (!potg || p.bestMulti > potg.multi || (p.bestMulti === potg.multi && p.bestStreak > potg.streak)))
    potg = { n: p.n, name: p.name, skin: p.skin, team: p.team, multi: p.bestMulti, streak: p.bestStreak, at: p.bestMultiAt };
  r.result = { win, score: r.score, stats, mvp: mvp && mvp.n, potg };
  toRoom(r, 'end', r.result);
  for (const p of list) p.alive = false;
}

/* ---------------- combat ---------------- */
// where was this wizard `back` seconds ago? (lag compensation: we hit what the shooter saw)
function posAt(q, t) {
  const h = q.hist; if (!h.length) return q;
  for (let i = h.length - 1; i > 0; i--) {
    const a = h[i - 1], b = h[i];
    if (a[0] <= t && t <= b[0]) { const k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]); return { x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, z: a[3] + (b[3] - a[3]) * k, c: k < 0.5 ? a[4] : b[4] }; }
  }
  const f = h[0]; return t < f[0] ? { x: f[1], y: f[2], z: f[3], c: f[4] } : { x: q.x, y: q.y, z: q.z, c: q.crouch };
}
// a spell is a straight line from the caster's chest to the point under the crosshair
function shoot(r, p, ax, ay, az, lagSec) {
  const t = now();
  if (!p.alive || r.phase !== 'match' || t < p.cdBolt) return;
  if (![ax, ay, az].every(Number.isFinite)) return;
  const ox = p.x, oy = p.y + (p.crouch ? 0.95 : 1.35), oz = p.z;
  let dx = ax - ox, dy = ay - oy, dz = az - oz; const L = Math.hypot(dx, dy, dz);
  if (!(L > 0.3)) { dx = Math.sin(p.ry); dy = 0; dz = Math.cos(p.ry); } else { dx /= L; dy /= L; dz /= L; }
  p.cdBolt = t + RULES.bolt.cd; p.castT = 0.3; p.protT = 0; p.shots++;
  p.ry = Math.atan2(dx, dz);
  const back = t - Math.max(0, Math.min(RULES.bolt.maxLag, lagSec || 0));
  let tEnd = A.ray3(ox, oy, oz, dx, dy, dz, RULES.bolt.range), hit = null, head = false;
  for (const q of r.players.values()) {
    if (!q.alive || q.team === p.team) continue;
    const at = posAt(q, back);
    const h = A.hitWizard(ox, oy, oz, dx, dy, dz, tEnd, at.x, at.y || 0, at.z, !!at.c);
    if (h && h.t < tEnd) { tEnd = h.t; hit = q; head = h.head; }
  }
  const ev = { o: p.n, s: p.skin, x0: r2(ox), y0: r2(oy), z0: r2(oz), x1: r2(ox + dx * tEnd), y1: r2(oy + dy * tEnd), z1: r2(oz + dz * tEnd), h: 0 };
  if (hit) {
    let dmg = hit.protT > 0 ? 0 : head ? RULES.bolt.head : RULES.bolt.dmg;
    dmg = Math.min(dmg, hit.hp); hit.hp -= dmg; p.hits++; p.dmg += dmg; if (head) p.hs++;
    Object.assign(ev, { h: hit.n, hd: head ? 1 : 0, hp: hit.hp });
    toRoom(r, 'shot', ev);
    if (hit.hp <= 0) kill(r, p, hit, head);
  } else toRoom(r, 'shot', ev);
}
function blink(r, p, dx, dz) {
  const t = now();
  if (!p.alive || r.phase !== 'match' || t < p.cdBlink) return false;
  p.cdBlink = t + RULES.blink.cd; p.burstT = 0.6; return true;
}
function kill(r, killer, victim, head = false) {
  victim.alive = false; victim.d++; victim.streak = 0; victim.multi = []; victim.respawnAt = now() + RULES.respawn; victim.hp = 0;
  let multi = 1;
  if (killer && killer !== victim) {
    killer.k++; killer.streak++; killer.bestStreak = Math.max(killer.bestStreak, killer.streak);
    // multi-kill chain: each kill within RULES.multiGap s of the previous one keeps it going (Double → Triple → Monster → Rampage)
    const t = now(); const last = killer.multi[killer.multi.length - 1];
    if (!(last && t - last <= RULES.multiGap)) killer.multi = [];
    killer.multi.push(t); multi = killer.multi.length;
    if (multi > killer.bestMulti) { killer.bestMulti = multi; killer.bestMultiAt = Math.round((t - (r.endsAt - RULES.matchSec)) * 10) / 10; }
    r.score[killer.team]++;
  }
  const ev = { a: killer ? killer.n : 0, v: victim.n, hd: head ? 1 : 0, ax: killer ? r2(killer.x) : 0, az: killer ? r2(killer.z) : 0, vx: r2(victim.x), vz: r2(victim.z), multi, streak: killer ? killer.streak : 0, score: r.score };
  toRoom(r, 'k', ev);
  if (r.score.A >= RULES.killGoal || r.score.B >= RULES.killGoal) endMatch(r);
}

/* ---------------- bots ---------------- */
// places worth going to when no enemy is around (high ground, lanes, the hill)
const POI = [[0, 2, 3.6], [-10, -23, 3], [10, -23, 3], [0, -14, 0], [-20, 0, 0], [20, 0, 0], [-18, 14, 0], [18, 14, 0], [0, 21, 0], [-6, 21, 0], [6, 21, 0]];
function botThink(r, b, dt) {
  if (!b.alive) return;
  const ai = b.ai || (b.ai = { react: 0, repath: 0, path: [], strafe: 1, strafeT: 0, stuckT: 0 });
  // closest enemy in clear line of fire
  let target = null, td = 1e9;
  for (const q of r.players.values()) {
    if (!q.alive || q.team === b.team) continue;
    const d = Math.hypot(q.x - b.x, q.z - b.z, (q.y || 0) - b.y);
    if (d < 34 && d < td && A.los(b.x, b.y + 1.35, b.z, q.x, (q.y || 0) + 1.0, q.z)) { td = d; target = q; }
  }
  ai.repath -= dt;
  if (ai.repath <= 0) {
    ai.repath = 0.9 + Math.random() * 0.6;
    let goal = null;
    if (target) { if (td > 13) goal = target; }
    else {
      let e = null, ed = 1e9;
      for (const q of r.players.values()) if (q.alive && q.team !== b.team) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < ed) { ed = d; e = q; } }
      if (e && Math.random() < 0.75) goal = e;
      else { if (!ai.poi || Math.random() < 0.3) { const p = POI[Math.floor(Math.random() * POI.length)]; ai.poi = { x: p[0], z: p[1], y: p[2] }; } goal = ai.poi; }
    }
    ai.path = goal ? A.path(A.nearestNode(b.x, b.z, b.y), A.nearestNode(goal.x, goal.z, goal.y || 0)) : [];
  }
  while (ai.path.length && Math.hypot(ai.path[0].x - b.x, ai.path[0].z - b.z) < 0.8 && Math.abs(ai.path[0].y - b.y) < 1.2) ai.path.shift();
  let mx = 0, mz = 0;
  if (ai.path.length) { const n = ai.path[0]; const dx = n.x - b.x, dz = n.z - b.z, L = Math.hypot(dx, dz) || 1; mx = dx / L; mz = dz / L; }
  ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafe = Math.random() < 0.5 ? -1 : 1; ai.strafeT = 0.7 + Math.random() * 1.3; }
  if (target) {
    ai.react += dt;
    const dx = target.x - b.x, dz = target.z - b.z, L = Math.hypot(dx, dz) || 1;
    if (!ai.path.length) { const back = td < 6 ? -0.5 : 0; mx = dx / L * back - dz / L * ai.strafe * 0.8; mz = dz / L * back + dx / L * ai.strafe * 0.8; }
    b.ry = Math.atan2(dx, dz);
    if (ai.react > 0.35 && Math.random() < 0.3) {
      const spread = 0.045 + Math.random() * 0.05, dist = Math.max(1, td);
      const aimY = (target.y || 0) + (Math.random() < 0.25 ? 1.5 : 0.75) + (Math.random() - 0.5) * dist * spread;
      const side = (Math.random() - 0.5) * 2 * dist * spread;
      shoot(r, b, target.x - dz / L * side, aimY, target.z + dx / L * side, 0);
    }
    if (b.onGround && Math.random() < 0.008) b.vy = 7.4;
    ai.crouchT = (ai.crouchT || 0) - dt; if (ai.crouchT <= 0) { b.crouch = Math.random() < 0.3; ai.crouchT = 1.2 + Math.random() * 1.8; }
  } else { ai.react = 0; b.crouch = false; if (mx || mz) b.ry = Math.atan2(mx, mz); }
  const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
  const sp = RULES.speed * 0.85 * (b.crouch ? RULES.crouchSpeed : 1) * dt, ox = b.x, oz = b.z;
  A.step(b, mx * sp, mz * sp, dt);
  b.moving = L > 0.1; b.air = !b.onGround;
  // stuck on something: pick a new route and hop
  if (b.moving && Math.hypot(b.x - ox, b.z - oz) < sp * 0.25) { ai.stuckT += dt; if (ai.stuckT > 0.5) { ai.stuckT = 0; ai.repath = 0; ai.path = []; if (b.onGround) b.vy = 7.4; } } else ai.stuckT = 0;
}

/* ---------------- main loop ---------------- */
setInterval(() => {
  const t = now();
  for (const r of rooms.values()) {
    if (r.phase === 'countdown' && t >= r.startsAt) {
      r.phase = 'match'; r.endsAt = t + RULES.matchSec;
      for (const p of r.players.values()) p.protT = RULES.protect;
      toRoom(r, 'phase', { phase: 'match', left: RULES.matchSec, rules: publicRules() });
    }
    if (r.phase !== 'match') continue;
    for (const p of r.players.values()) {
      p.castT = Math.max(0, p.castT - TICK); p.protT = Math.max(0, p.protT - TICK); p.burstT = Math.max(0, p.burstT - TICK);
      if (!p.alive && p.respawnAt && t >= p.respawnAt) { p.respawnAt = 0; spawn(r, p); }
      if (p.bot) botThink(r, p, TICK);
    }
    for (const p of r.players.values()) { p.hist.push([t, p.x, p.y || 0, p.z, p.crouch ? 1 : 0]); if (p.hist.length > 40) p.hist.shift(); }
    if (r.phase === 'match' && t >= r.endsAt) endMatch(r);
    if (++r.tickN % SNAP_EVERY === 0 && r.phase === 'match') {
      const ps = [...r.players.values()].map(p => [p.n, r2(p.x), r2(p.z), r2(p.ry), Math.round(p.hp), (p.alive ? 1 : 0) | (p.moving ? 2 : 0) | (p.castT > 0 ? 4 : 0) | (p.protT > 0 ? 8 : 0) | (p.air ? 16 : 0) | (p.crouch ? 32 : 0), r2(p.y)]);
      toRoom(r, 's', { l: Math.max(0, Math.round(r.endsAt - t)), p: ps });
    }
  }
}, TICK * 1000);

/* ---------------- sockets ---------------- */
io.on('connection', socket => {
  let role = null, room = null, me = null;

  socket.on('host:create', (data, ack) => {
    data = data || {};
    let r = data.code && rooms.get(String(data.code).toUpperCase());
    if (!r || r.hostKey !== data.hostKey) r = makeRoom();
    r.hostSid = socket.id; r.last = Date.now(); role = 'host'; room = r;
    socket.join('room:' + r.code);
    if (typeof ack === 'function') ack({ code: r.code, hostKey: r.hostKey, players: rosterOf(r), phase: r.phase, rules: publicRules(), result: r.result });
  });
  const hostOnly = fn => (...a) => { if (role === 'host' && room) { room.last = Date.now(); fn(...a); } };
  socket.on('host:start', hostOnly(() => { if (room.phase === 'lobby' || room.phase === 'end') { if (room.players.size) startMatch(room); } }));
  socket.on('host:lobby', hostOnly(() => { room.phase = 'lobby'; room.proj = []; for (const p of room.players.values()) p.alive = false; toRoom(room, 'phase', { phase: 'lobby' }); pushRoster(room); }));
  socket.on('host:end', hostOnly(() => { if (room.phase === 'match' || room.phase === 'countdown') endMatch(room); }));
  socket.on('host:bot', hostOnly(d => {
    d = d || {};
    if (d.add) {
      if (room.players.size >= RULES.maxTotal) return;
      const used = new Set([...room.players.values()].map(p => p.name));
      const name = BOT_NAMES.find(n => !used.has('Bot ' + n)) || 'X';
      const b = newPlayer(room, { name: 'Bot ' + name, skin: freeSkin(room), bot: true, sid: null, team: d.team || pickTeam(room) });
      room.players.set(b.pid, b);
      if (room.phase === 'match') spawn(room, b);
    } else {
      const bots = [...room.players.values()].filter(p => p.bot);
      const b = d.n ? bots.find(p => p.n === d.n) : bots[bots.length - 1];
      if (b) room.players.delete(b.pid);
    }
    pushRoster(room);
  }));
  socket.on('host:team', hostOnly(d => {
    const p = [...room.players.values()].find(q => q.n === (d && d.n)); if (!p || room.phase === 'match') return;
    p.team = p.team === 'A' ? 'B' : 'A'; pushRoster(room);
  }));
  socket.on('host:shuffle', hostOnly(() => {
    if (room.phase === 'match') return;
    const list = [...room.players.values()].sort(() => Math.random() - 0.5);
    list.forEach((p, i) => p.team = i % 2 ? 'B' : 'A'); pushRoster(room);
  }));
  socket.on('host:kick', hostOnly(d => {
    const p = [...room.players.values()].find(q => q.n === (d && d.n)); if (!p) return;
    toPlayer(p, 'removed', {}); room.players.delete(p.pid); pushRoster(room);
  }));

  socket.on('join', (data, ack) => {
    data = data || {};
    const reply = x => typeof ack === 'function' && ack(x);
    const r = rooms.get(String(data.code || '').toUpperCase());
    if (!r) return reply({ ok: false, error: 'Room not found. Check the code on the big screen.' });
    let p = data.pid && r.players.get(String(data.pid));
    if (!p) {
      if (humans(r).length >= RULES.maxHumans || r.players.size >= RULES.maxTotal) {
        // make room by removing a bot, if any
        const bot = [...r.players.values()].find(q => q.bot);
        if (bot && humans(r).length < RULES.maxHumans) r.players.delete(bot.pid); else return reply({ ok: false, error: 'The arena is full. Wait for the next match!' });
      }
      const name = cleanName(data.name); if (!name) return reply({ ok: false, error: 'Write your name first.' });
      p = newPlayer(r, { name, skin: freeSkin(r) });
      r.players.set(p.pid, p);
      if (r.phase === 'match') spawn(r, p);
    } else if (data.name) p.name = cleanName(data.name) || p.name;
    role = 'phone'; room = r; me = p; p.sid = socket.id; p.connected = true; r.last = Date.now();
    socket.join('room:' + r.code);
    reply({ ok: true, pid: p.pid, n: p.n, you: { name: p.name, skin: p.skin, team: p.team }, players: rosterOf(r), phase: r.phase, rules: publicRules(),
      state: p.alive ? { x: p.x, z: p.z, ry: p.ry, hp: p.hp } : null, result: r.phase === 'end' ? r.result : null });
    pushRoster(r);
  });
  socket.on('robe', s => {
    if (role !== 'phone' || !me) return; s = Number(s);
    if (Number.isInteger(s) && s >= 0 && s < 6) { me.skin = s; pushRoster(room); }
  });
  // movement report: {x,z,ry,m}. Server checks speed and walls, corrects cheaters / desyncs.
  socket.on('in', d => {
    if (role !== 'phone' || !me || !me.alive || room.phase !== 'match' || !d) return;
    const t = now(); const dt = Math.min(0.5, Math.max(0.02, t - me.lastIn)); me.lastIn = t;
    let x = Number(d.x), z = Number(d.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const allowed = RULES.speed * dt * 1.5 + 0.4 + (me.burstT > 0 ? RULES.blink.dist + 0.5 : 0);
    const dist = Math.hypot(x - me.x, z - me.z);
    let corr = false;
    if (dist > allowed) { const k = allowed / dist; x = me.x + (x - me.x) * k; z = me.z + (z - me.z) * k; corr = true; }
    let y = Math.max(0, Number(d.y) || 0);
    const p = A.collide({ x, z, y });
    if (Math.hypot(p.x - x, p.z - z) > 0.25) corr = true;
    const g = A.groundAt(p.x, p.z, y);
    if (y < g - 0.3 || y > g + 2.2) { y = g; corr = true; }   // inside a floor / flying
    me.x = p.x; me.z = p.z; me.y = y; me.ry = Number(d.ry) || 0; me.moving = !!d.m; me.air = !!d.a; me.crouch = !!d.c;
    if (corr) socket.emit('corr', { x: r2(me.x), z: r2(me.z), y: r2(me.y) });
  });
  socket.on('shoot', d => { if (role === 'phone' && me && d) shoot(room, me, Number(d.x), Number(d.y), Number(d.z), Number(d.lag) / 1000); });
  socket.on('ping2', (t, ack) => { if (typeof ack === 'function') ack(t); });
  socket.on('blink', (d, ack) => { if (role === 'phone' && me) { const ok = blink(room, me); if (typeof ack === 'function') ack({ ok }); } });

  socket.on('disconnect', () => {
    if (!room) return;
    if (role === 'host' && room.hostSid === socket.id) room.hostSid = null;
    if (role === 'phone' && me && me.sid === socket.id) { me.connected = false; me.sid = null; pushRoster(room); }
  });
});

// forget idle rooms; drop phones that left the lobby for good
setInterval(() => {
  const t = Date.now();
  for (const [code, r] of rooms) {
    if (t - r.last > 3 * 3600e3 && !r.hostSid) { rooms.delete(code); continue; }
  }
}, 10 * 60e3).unref();

server.listen(PORT, () => console.log(`Noctis Battlegrounds on :${PORT}`));
