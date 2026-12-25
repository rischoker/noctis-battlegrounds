// Noctis Battlegrounds — prototype server.
// Serves the projector screen (/) and the phone game (/play), runs the match (5 modes on 3 maps),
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
// Llave del Rischoker Arcade: la pantalla del profe solo abre con el pase que da el hub (celulares: /play, /practice, /get).
app.use(require('./arcade-pass')({ game: 'noctisbg', isTeacher: (p) => ['/', '/index', '/index.html'].includes(p) }));
app.disable('x-powered-by');
app.use(compression());
/* ---------- build fingerprint ----------
   Every file in public/ gets a content hash. The service worker caches each file under its hash, so after a deploy
   phones re-download only what changed, and every page knows which build it belongs to (pages and server compare). */
const fs = require('fs');
const sha = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 10);
const MANIFEST = {}, SIZE = {};
(function walk(dir, rel) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name), r = rel + '/' + f.name;
    if (f.isDirectory()) walk(full, r); else if (r !== '/sw.js') { const b = fs.readFileSync(full); MANIFEST[r] = sha(b); SIZE[r] = b.length; }
  }
})(PUB, '');
const BUILD = sha(JSON.stringify(MANIFEST));
const SW_SRC = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8').replace("'__MANIFEST__'", JSON.stringify(MANIFEST)).replace('__BUILD__', BUILD);
const PAGES = {};
for (const f of ['index.html', 'play.html', 'practice.html', 'get.html']) if (fs.existsSync(path.join(PUB, f))) PAGES[f] = fs.readFileSync(path.join(PUB, f), 'utf8').replace(/__BUILD__/g, BUILD);
const page = f => (_q, res) => { res.setHeader('Cache-Control', 'no-cache'); res.type('html').send(PAGES[f]); };
app.get(['/', '/index.html'], page('index.html'));
app.get(['/play', '/play.html'], page('play.html'));
app.get(['/practice', '/practice.html'], page('practice.html'));
// the "install the app" page the projector's second QR opens (one tap to install on Android, a guide on iPhone)
app.get(['/get', '/get.html'], page('get.html'));
// open rooms (a big screen is connected): the installed app opens without a code, so it offers today's room by itself
app.get('/rooms', (_q, res) => { res.setHeader('Cache-Control', 'no-store');
  res.json([...rooms.values()].filter(r => r.hostSid && io.sockets.sockets.get(r.hostSid)).sort((a, b) => b.last - a.last).slice(0, 6).map(r => ({ code: r.code, n: humans(r).length, phase: r.phase }))); });
app.get('/sw.js', (_q, res) => { res.setHeader('Cache-Control', 'no-cache'); res.type('application/javascript').send(SW_SRC); });
app.get('/build', (_q, res) => { res.setHeader('Cache-Control', 'no-store'); res.json({ build: BUILD }); });
// what a phone installs before it can play (the projector-only music, announcer and Noctis story lines stay out)
const PHONE_FILES = [/^\/(a_chibi|a_ual)\.js$/, /^\/assets\//, /^\/chibi\//, /^\/(lib|shared)\//, /^\/vendor\/(three\/|fonts\/|fonts\.css$)/,
  /^\/sfx\/vl\//, /^\/sfx\/ult\//, /^\/sfx\/fx\/(cast_|step_|impact|headshot|hurt|die|kill|blink|jump|land|respawn|tick|hit_|ui_|ready|heart|soul_|arrive_|ult_)/, /^\/sfx\/noctis\/(double|triple|ultra|rampage|spree|godlike|stolen|ours|firstblood)\.mp3$/,
  /^\/img\/medals\//, /^\/(manifest\.webmanifest|icon-192\.png|icon-512\.png)$/];
const INSTALL = (() => { const files = Object.keys(MANIFEST).filter(p => PHONE_FILES.some(re => re.test(p))).sort().map(p => [p, MANIFEST[p], SIZE[p]]);
  return JSON.stringify({ build: BUILD, total: files.reduce((a, f) => a + f[2], 0), files }); })();
app.get('/install.json', (_q, res) => { res.setHeader('Cache-Control', 'no-store'); res.type('json').send(INSTALL); });
console.log('build', BUILD, Object.keys(MANIFEST).length, 'files');
// the phone's installer downloads through /dl/… so an out-of-date service worker can never answer with an old copy
app.use('/dl', (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); }, express.static(PUB, { index: false }));
// everything else: a URL with its fingerprint (?h=…) never changes, so it is cached for good; a plain URL is always
// re-checked with the server (a cheap 304), so a phone can never mix an old file with a new page
app.use(express.static(PUB, {
  extensions: ['html'],
  setHeaders: (res) => res.setHeader('Cache-Control', res.req && res.req.query && res.req.query.h ? 'public, max-age=31536000, immutable' : 'no-cache'),
}));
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
  protect: 3.0, multiGap: 10,
  ult: { perSec: 100 / 150, perKill: 22, max: 2 },   // full by time in 2.5 min, faster with kills; two per match at most
  // (tests: ULT_FAST=1 charges in seconds)
  maxHumans: 12, maxTotal: 12,
  flagReturn: 15, roundPause: 4, introSec: 7,
};
if (typeof process !== 'undefined' && process.env && process.env.ULT_FAST) RULES.ult.perSec = 40;   // tests only
// game modes: sec = match (or round) length, goal = score that wins, respawn = seconds (0 = none)
const MODES = {
  tdm:  { id: 'tdm',  name: 'Team Deathmatch',      short: 'TDM',  sec: 240, goal: 25,  respawn: 4, team: true,  info: 'First team to 25 kills wins.' },
  ctf:  { id: 'ctf',  name: 'Capture the Grimoire', short: 'CTG',  sec: 360, goal: 3,   respawn: 5, team: true,  info: 'Steal the enemy grimoire and bring it to yours. 3 captures win.' },
  koth: { id: 'koth', name: 'King of the Hill',     short: 'KOTH', sec: 300, goal: 100, respawn: 4, team: true,  info: 'Hold the hill alone to score. First to 100 wins.' },
  elim: { id: 'elim', name: 'Elimination',          short: 'ELIM', sec: 90,  goal: 4,   respawn: 0, team: true,  info: 'One life per round. Win 4 rounds.' },
  ffa:  { id: 'ffa',  name: 'Free for All',         short: 'FFA',  sec: 240, goal: 15,  respawn: 3, team: false, info: 'Every wizard for himself. First to 15 kills.' },
};
const TICK = 1 / 30, SNAP_EVERY = 2; // simulate at 30 Hz, send snapshots at 15 Hz
// bot ranks (per bot, chosen on the projector): Archmage is the original bot; Grand Master is the hardest
const RANKS = [
  { id: 'novice',     name: 'Novice',       react: 1.0,  fire: 0.12, spread: [0.12, 0.08], hs: 0.05, sight: 22, speed: 0.72, team: 0 },
  { id: 'apprentice', name: 'Apprentice',   react: 0.7,  fire: 0.18, spread: [0.09, 0.06], hs: 0.10, sight: 26, speed: 0.78, team: 1 },
  { id: 'adept',      name: 'Adept',        react: 0.5,  fire: 0.24, spread: [0.065, 0.05], hs: 0.17, sight: 30, speed: 0.82, team: 2 },
  { id: 'archmage',   name: 'Archmage',     react: 0.35, fire: 0.30, spread: [0.045, 0.05], hs: 0.25, sight: 34, speed: 0.85, team: 3 },
  { id: 'grandmaster',name: 'Grand Master', react: 0.22, fire: 0.36, spread: [0.03, 0.03], hs: 0.35, sight: 38, speed: 0.90, team: 4 },
];
const BOT_RANK0 = 2; // new bots start as Adepts
// what the bots have learned about each map (where wizards die, where kills are made from); the projector keeps a copy between server restarts
const LEARN = {};
const cellOf = (x, z) => Math.floor(x / 2.5) + ',' + Math.floor(z / 2.5);
const learnOf = id => LEARN[id] || (LEARN[id] = { d: {}, k: {}, n: 0 });
function learnAdd(r, kind, x, z, w = 1) { const L = learnOf(r.mapId)[kind], c = cellOf(x, z); L[c] = Math.min(60, (L[c] || 0) + w); }
const learnAt = (r, kind, x, z) => (learnOf(r.mapId)[kind][cellOf(x, z)] || 0);
function learnImport(data) {
  if (!data || typeof data !== 'object') return;
  for (const id of Object.keys(data)) {
    if (!A.MAPS[id] || learnOf(id).n >= (data[id].n || 0)) continue;
    const src = data[id], dst = { d: {}, k: {}, n: Math.min(9999, Number(src.n) || 0) };
    for (const kind of ['d', 'k']) for (const [c, v] of Object.entries(src[kind] || {})) if (/^-?\d+,-?\d+$/.test(c) && Number.isFinite(+v)) dst[kind][c] = Math.min(60, Math.max(0, +v));
    LEARN[id] = dst;
  }
}
// after each match the memory fades a little, so the bots keep adapting to how this class plays
function learnSettle(id) { const L = learnOf(id); L.n++; for (const kind of ['d', 'k']) for (const c of Object.keys(L[kind])) { L[kind][c] = Math.round(L[kind][c] * 0.92 * 10) / 10; if (L[kind][c] < 0.3) delete L[kind][c]; } }
const BOT_NAMES = ['Ember', 'Frost', 'Gale', 'Thorn', 'Umbra', 'Volt', 'Sable', 'Quill', 'Rune', 'Wisp', 'Nova', 'Ash'];

const rooms = new Map();
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; };
const cleanName = n => String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 14);
const r2 = x => Math.round(x * 100) / 100;
const now = () => Date.now() / 1000;
const MAP = r => A.get(r.mapId);
const MODE = r => MODES[r.mode] || MODES.tdm;
const isEnemy = (r, p, q) => p !== q && (r.mode === 'ffa' || p.team !== q.team);
const cfgOf = r => ({ mode: r.mode, map: r.mapId, modes: Object.values(MODES).map(m => ({ id: m.id, name: m.name, short: m.short, info: m.info, goal: m.goal, sec: m.sec })), maps: A.list });

function makeRoom() {
  const r = { code: newCode(), hostKey: crypto.randomBytes(12).toString('hex'), hostSid: null, phase: 'lobby', players: new Map(), nextN: 1,
    mode: 'tdm', mapId: 'castle', proj: [], nextP: 1, score: { A: 0, B: 0 }, endsAt: 0, startsAt: 0, matchT0: 0, feed: [], last: Date.now(), tickN: 0, result: null,
    hill: null, flags: null, round: 0, roundEndAt: 0, intel: { A: null, B: null }, rec: null };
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
    look: { c: 0, h: 0, hc: 0 }, ready: false, rank: BOT_RANK0, medal: 0, cdBolt: 0, cdBlink: 0, hist: [], k: 0, d: 0, dmg: 0, shots: 0, hits: 0, hs: 0, caps: 0, hillT: 0, streak: 0, bestStreak: 0, multi: [], bestMulti: 0, bestMultiAt: null, ult: 0, ultUsed: 0, frozenT: 0 }, o);
}
const rosterOf = r => [...r.players.values()].map(p => ({ n: p.n, name: p.name, skin: p.skin, look: p.look, team: p.team, bot: p.bot, connected: p.connected,
  ready: p.bot ? true : !!p.ready, rank: p.bot ? p.rank : undefined, medal: p.medal || 0 }));
const notReady = r => humans(r).filter(p => p.connected && !p.ready).length;
// character: 0 mage, 1 monk, 2 necromancer · hair style 0-5 · hair colour 0-7 · skin tone 0-5
const cleanLook = l => { l = l || {}; const i = (v, n) => Math.max(0, Math.min(n, Math.floor(Number(v) || 0))); return { c: i(l.c, 2), h: i(l.h, 5), hc: i(l.hc, 7), st: i(l.st, 5), o: i(l.o, 3) }; };
const cleanMedal = v => Math.max(0, Math.min(7, Math.floor(Number(v) || 0)));
const randLook = () => ({ c: Math.floor(Math.random() * 3), h: Math.floor(Math.random() * 6), hc: Math.floor(Math.random() * 8), st: Math.floor(Math.random() * 6), o: Math.floor(Math.random() * 4) });
function pushRoster(r) { io.to('room:' + r.code).emit('roster', { players: rosterOf(r), phase: r.phase, cfg: cfgOf(r) }); }
const toRoom = (r, ev, d) => io.to('room:' + r.code).emit(ev, d);
const toPlayer = (p, ev, d) => { if (p.sid) io.to(p.sid).emit(ev, d); };

function spawn(r, p) {
  const M = MAP(r), ffa = r.mode === 'ffa';
  const pts = ffa ? M.FFA : M.SPAWNS[p.team];
  // choose the spawn point farthest from living enemies
  let best = pts[0], bestD = -1;
  for (const s of pts) {
    let m = 1e9; for (const q of r.players.values()) if (q.alive && isEnemy(r, p, q)) m = Math.min(m, Math.hypot(q.x - s[0], q.z - s[1]));
    m = Math.min(m, 60) + Math.random() * 3; if (m > bestD) { bestD = m; best = s; }
  }
  p.x = best[0]; p.z = best[1];
  p.ry = ffa ? Math.atan2(-p.x, -p.z) : p.team === 'A' ? Math.PI / 2 : -Math.PI / 2;
  p.hp = RULES.hp; p.y = M.groundAt(p.x, p.z, 0.2); p.vy = 0; p.onGround = true; p.air = false; p.crouch = false; p.alive = true; p.hist = [];
  if (p.ai) p.ai.path = []; p.protT = RULES.protect; p.lastIn = now(); p.burstT = 0.5; p.lowSaid = false;
  if (r.phase === 'match' && p.d > 0 && Math.random() < 0.6) vl(r, p, ['back', 'again']);
  toPlayer(p, 'spawn', { x: p.x, z: p.z, y: p.y, ry: p.ry, hp: p.hp });
}

function resetObjectives(r) {
  const M = MAP(r);
  r.hill = r.mode === 'koth' ? { o: '', c: 0, acc: 0 } : null;
  r.flags = null;
  if (r.mode === 'ctf') {
    r.flags = {};
    for (const T of ['A', 'B']) { const h = M.FLAGS[T]; r.flags[T] = { hx: h[0], hz: h[1], hy: M.groundAt(h[0], h[1], 0.2), x: h[0], z: h[1], y: M.groundAt(h[0], h[1], 0.2), st: 0, c: 0, ret: 0 }; }
  }
}
function startMatch(r) { r.sent = null;
  MAP(r).buildNav(); // bots' routes (built once per map)
  if (!MODES[r.mode]) r.mode = 'tdm';
  r.phase = 'countdown'; r.startsAt = now() + RULES.introSec; r.proj = []; r.intel = { A: null, B: null }; r.rec = { f: [], s: [], k: [] }; r.score = { A: 0, B: 0 }; r.feed = []; r.result = null; r.round = 1; r.roundEndAt = 0; r.firstBlood = false;
  resetObjectives(r);
  for (const p of r.players.values()) {
    p.ready = false;
    Object.assign(p, { hs: 0, hist: [], k: 0, d: 0, dmg: 0, shots: 0, hits: 0, caps: 0, hillT: 0, streak: 0, bestStreak: 0, multi: [], bestMulti: 0, bestMultiAt: null, cdBolt: 0, cdBlink: 0, respawnAt: 0, ult: 0, ultUsed: 0, frozenT: 0, ultSent: -1 });
    spawn(r, p); p.protT = 99;
  }
  toRoom(r, 'phase', { phase: 'countdown', in: RULES.introSec, rules: publicRules(r), cfg: cfgOf(r) });
  pushRoster(r);
}
const publicRules = r => { const m = MODE(r || {}); return { speed: RULES.speed, crouchSpeed: RULES.crouchSpeed, hp: RULES.hp, bolt: RULES.bolt, blink: RULES.blink, respawn: m.respawn, matchSec: m.sec, killGoal: m.goal, goal: m.goal, mode: m.id, map: r ? r.mapId : 'castle' }; };

function endMatch(r) {
  r.phase = 'end';
  const list = [...r.players.values()];
  const stats = list.map(p => ({ n: p.n, name: p.name, skin: p.skin, team: p.team, bot: p.bot, k: p.k, d: p.d, dmg: Math.round(p.dmg),
    acc: p.shots ? Math.round(p.hits / p.shots * 100) : 0, hs: p.hs, streak: p.bestStreak, multi: p.bestMulti, caps: p.caps, hill: Math.round(p.hillT) }));
  const ffa = r.mode === 'ffa';
  let win = r.score.A > r.score.B ? 'A' : r.score.B > r.score.A ? 'B' : 'draw', winner = 0;
  const score = s => s.k * 100 + s.dmg - s.d * 40 + s.caps * 300 + s.hill * 6;
  if (ffa) {
    const top = [...stats].sort((a, b) => b.k - a.k || a.d - b.d || b.dmg - a.dmg);
    winner = top[0] && top[0].k > 0 ? top[0].n : 0;
    win = winner ? 'ffa' : 'draw';
  }
  const pool = stats.filter(s => (s.k > 0 || s.dmg > 0 || s.caps > 0 || s.hill > 0) && (ffa || win === 'draw' || s.team === win));
  const mvp = ffa ? (winner || null) : ((pool.sort((a, b) => score(b) - score(a))[0] || stats.filter(s => s.k > 0 || s.dmg > 0).sort((a, b) => score(b) - score(a))[0] || {}).n || null);
  // play of the game: best multikill (ties → longest streak)
  let potg = null;
  for (const p of list) if (p.bestMulti >= 2 && (!potg || p.bestMulti > potg.multi || (p.bestMulti === potg.multi && p.bestStreak > potg.streak)))
    potg = { n: p.n, name: p.name, skin: p.skin, team: p.team, multi: p.bestMulti, streak: p.bestStreak, at: p.bestMultiAt };
  const timeUp = r.mode !== 'elim' && r.endsAt && now() >= r.endsAt - 0.05; // ended by the clock, not by reaching the goal
  r.result = { win, winner, mode: r.mode, map: r.mapId, score: r.score, stats, mvp, potg, timeUp, id: r.code + ':' + Math.round(r.matchT0 * 10) };
  learnSettle(r.mapId);
  if (r.hostSid) {
    const potm = playOfMatch(r);
    if (potm) io.to(r.hostSid).emit('potm', Object.assign(potm, { id: r.result.id }));   // the replay only goes to the projector
    io.to(r.hostSid).emit('learn', { [r.mapId]: learnOf(r.mapId) });
  }
  toRoom(r, 'end', r.result);
  // each phone says its own goodbye on the results screen
  for (const p of r.players.values()) if (!p.bot) { const won = ffa ? r.result.winner === p.n : win === p.team;
    vl(r, p, win === 'draw' ? 'gg' : won ? ['wedidit', 'gg'] : ['gg', 'nexttime'], { end: true }); }
  for (const p of list) p.alive = false;
}

// Play of the Match: the best 8-second burst of one wizard (kills, headshots, captures), cut from the recording
function playOfMatch(r) {
  const R0 = r.rec; if (!R0 || !R0.k.length) return null;
  let best = null;
  const evs = R0.k.filter(k => k.a && k.a !== k.v).map(k => ({ t: k.t, n: k.a, w: 100 + (k.hd ? 30 : 0) })).concat((R0.c || []).map(c => ({ t: c.t, n: c.n, w: 160 })));
  for (const e of evs) {
    const win = evs.filter(x => x.n === e.n && x.t >= e.t && x.t <= e.t + 8);
    const sc = win.reduce((a, x) => a + x.w, 0) + win.length * win.length * 20;
    if (!best || sc > best.sc) best = { sc, n: e.n, t0: e.t - 2.6, t1: Math.max(...win.map(x => x.t)) + 1.6 };
  }
  if (!best) return null;
  best.t0 = Math.max(best.t0, r.matchT0); best.t1 = Math.min(best.t1, best.t0 + 11);
  const inW = x => x.t >= best.t0 && x.t <= best.t1, rel = t => Math.round((t - best.t0) * 100) / 100;
  const p = [...r.players.values()].find(q => q.n === best.n);
  return {
    n: best.n, map: r.mapId, mode: r.mode, len: rel(best.t1),
    players: [...r.players.values()].map(q => ({ n: q.n, name: q.name, skin: q.skin, team: q.team, look: q.look, medal: q.medal || 0 })),
    f: R0.f.filter(inW).map(f => [rel(f.t), f.p]),
    s: R0.s.filter(inW).map(x => [rel(x.t), x.o, x.s, x.x0, x.y0, x.z0, x.x1, x.y1, x.z1, x.h || 0, x.hd || 0]),
    k: R0.k.filter(inW).map(x => [rel(x.t), x.a, x.v, x.hd]),
    name: p ? p.name : '', skin: p ? p.skin : 0, team: p ? p.team : 'A',
  };
}

/* ---------------- voice lines: short English call-outs the wizards say by themselves ---------------- */
// one line per wizard every 7 s and never two at the same moment; bots talk a bit less than students
function vl(r, p, keys, opt = {}) {
  if (!p || (r.phase !== 'match' && !opt.end)) return;
  const t = now();
  if (!opt.end) { if ((p.vlT || 0) > t || (r.vlT || 0) > t) return; if (p.bot && !opt.must && Math.random() < 0.45) return; p.vlT = t + 7; r.vlT = t + 1.1; }
  const k = Array.isArray(keys) ? keys[Math.floor(Math.random() * keys.length)] : keys;
  toRoom(r, 'vl', { n: p.n, k, o: (p.look && p.look.o) | 0, e: opt.end ? 1 : 0 });
}
const mateNear = (r, p, d, not) => [...r.players.values()].filter(q => q !== p && q !== not && q.alive && !isEnemy(r, p, q) && Math.hypot(q.x - p.x, q.z - p.z) < d)[0];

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
const canFight = (r, t) => r.phase === 'match' && !(r.roundEndAt && t < r.roundEndAt);
// a spell is a straight line from the caster's chest to the point under the crosshair
function shoot(r, p, ax, ay, az, lagSec) {
  const t = now();
  if (!p.alive || !canFight(r, t) || t < p.cdBolt || p.frozenT > 0) return;
  if (![ax, ay, az].every(Number.isFinite)) return;
  const M = MAP(r);
  const ox = p.x, oy = p.y + (p.crouch ? 0.95 : 1.35), oz = p.z;
  let dx = ax - ox, dy = ay - oy, dz = az - oz; const L = Math.hypot(dx, dy, dz);
  if (!(L > 0.3)) { dx = Math.sin(p.ry); dy = 0; dz = Math.cos(p.ry); } else { dx /= L; dy /= L; dz /= L; }
  p.cdBolt = t + RULES.bolt.cd; p.castT = 0.3; p.protT = 0; p.shots++;
  p.ry = Math.atan2(dx, dz);
  const back = t - Math.max(0, Math.min(RULES.bolt.maxLag, lagSec || 0));
  let tEnd = M.ray3(ox, oy, oz, dx, dy, dz, RULES.bolt.range), hit = null, head = false;
  for (const q of r.players.values()) {
    if (!q.alive || !isEnemy(r, p, q)) continue;
    const at = posAt(q, back);
    const h = M.hitWizard(ox, oy, oz, dx, dy, dz, tEnd, at.x, at.y || 0, at.z, !!at.c, true);
    if (h && h.t < tEnd) { tEnd = h.t; hit = q; head = h.head; }
  }
  const ev = { o: p.n, s: p.skin, x0: r2(ox), y0: r2(oy), z0: r2(oz), x1: r2(ox + dx * tEnd), y1: r2(oy + dy * tEnd), z1: r2(oz + dz * tEnd), h: 0 };
  if (hit) {
    // just-respawned wizards are shielded: the spell bounces off (no damage, no hit counted)
    if (hit.protT > 0) Object.assign(ev, { h: hit.n, pr: 1, hp: hit.hp });
    else {
      const dmg = Math.min(head ? RULES.bolt.head : RULES.bolt.dmg, hit.hp); hit.hp -= dmg; p.hits++; p.dmg += dmg; if (head) p.hs++;
      hit.lastHitBy = p.n; hit.lastHitT = t;
      if (hit.hp > 0 && hit.hp < 35 && !hit.lowSaid) { hit.lowSaid = true; vl(r, hit, ['needhelp', 'hurt'], { must: true }); }
      else if (hit.hp > 0) {
        let a = Math.atan2(p.x - hit.x, p.z - hit.z) - hit.ry; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
        const m = mateNear(r, hit, 14); if (m) vl(r, m, a > 2.0 ? 'behind' : 'watchout');
      }
      Object.assign(ev, { h: hit.n, hd: head ? 1 : 0, hp: hit.hp });
    }
    toRoom(r, 'shot', ev); if (r.rec) r.rec.s.push(Object.assign({ t }, ev));
    if (hit.hp <= 0) kill(r, p, hit, head);
  } else { toRoom(r, 'shot', ev); if (r.rec) r.rec.s.push(Object.assign({ t }, ev)); }
  if (r.rec && r.rec.s.length > 6000) r.rec.s.splice(0, 1000);
}
/* ---------------- ultimates: one per robe, charged by time and kills, at most RULES.ult.max per match ---------------- */
const ULT_KIND = ['nature', 'fire', 'arcane', 'ice', 'lightning', 'star'];
// one hit of ultimate damage (or healing when dmg < 0); returns the hit for the event list
function ultHurt(r, p, q, dmg, t, extra = {}) {
  if (!q.alive) return null;
  if (dmg < 0) { q.hp = Math.min(RULES.hp, q.hp - dmg); return Object.assign({ n: q.n, hp: Math.round(q.hp), heal: 1 }, extra); }
  if (q.protT > 0) return { n: q.n, hp: Math.round(q.hp), pr: 1 };
  const d = Math.min(Math.round(dmg), q.hp); q.hp -= d; p.dmg += d; p.hits++; q.lastHitBy = p.n; q.lastHitT = t;
  const h = Object.assign({ n: q.n, hp: Math.round(Math.max(0, q.hp)) }, extra);
  if (q.hp <= 0) kill(r, p, q, false);
  else if (q.hp < 35 && !q.lowSaid) { q.lowSaid = true; vl(r, q, ['needhelp', 'hurt'], { must: true }); }
  return h;
}
const losTo = (M, a, b) => { const dx = b.x - a.x, dy = (b.y || 0) + 1.2 - ((a.y || 0) + 1.35), dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1; return M.ray3(a.x, (a.y || 0) + 1.35, a.z, dx / L, dy / L, dz / L, L) >= L - 0.3; };
function ult(r, p, ax, ay, az) {
  const t = now();
  if (!p.alive || !canFight(r, t) || p.ult < 100 || p.ultUsed >= RULES.ult.max || p.frozenT > 0) return false;
  if (![ax, ay, az].every(Number.isFinite)) return false;
  const M = MAP(r), kind = ULT_KIND[p.skin] || 'arcane';
  p.ult = 0; p.ultUsed++; p.protT = 0; p.castT = 0.6; sendUlt(p, true);
  const ox = p.x, oy = (p.y || 0) + 1.35, oz = p.z;
  let dx = ax - ox, dy = ay - oy, dz = az - oz; const L = Math.hypot(dx, dy, dz);
  if (!(L > 0.3)) { dx = Math.sin(p.ry); dy = 0; dz = Math.cos(p.ry); } else { dx /= L; dy /= L; dz /= L; }
  p.ry = Math.atan2(dx, dz);
  const foes = () => [...r.players.values()].filter(q => q.alive && isEnemy(r, p, q));
  const ev = { o: p.n, s: p.skin, k: kind, x0: r2(ox), y0: r2(oy), z0: r2(oz), hits: [] };
  // the shout: in Latin, in English or both, picked at random (everyone hears the same one)
  { const pk = a => a[Math.floor(Math.random() * a.length)], q = Math.random(); ev.v = (p.look && p.look.o) | 0; ev.vl = q < 0.4 ? [pk(['l1', 'l2'])] : q < 0.75 ? [pk(['e1', 'e2'])] : [pk(['l1', 'l2']), pk(['e1', 'e2'])]; }
  const push = h => { if (h) ev.hits.push(h); };
  const groundHit = (range) => { const tt = M.ray3(ox, oy, oz, dx, dy, dz, range); const x = ox + dx * tt, z = oz + dz * tt; let y = oy + dy * tt; const g = M.groundAt(x, z, y + 0.5); if (y - g < 1.2 || tt >= range - 0.1) y = g; return { x, y, z }; };
  if (kind === 'fire') {                     // Meteor: falls on the crosshair point after a second, huge blast
    const P = groundHit(45); Object.assign(ev, { x: r2(P.x), y: r2(P.y), z: r2(P.z), delay: 1.0 }); toRoom(r, 'ult', ev);
    setTimeout(() => { if (r.phase !== 'match') return; const tt = now(), hits = [];
      for (const q of foes()) { const d = Math.hypot(q.x - P.x, (q.y || 0) + 0.8 - P.y, q.z - P.z); if (d < 5.2) { const h = ultHurt(r, p, q, 125 - d / 5.2 * 80, tt); if (h) hits.push(h); } }
      toRoom(r, 'ulth', { o: p.n, s: p.skin, k: kind, x: r2(P.x), y: r2(P.y), z: r2(P.z), r: 5.2, hits }); }, 1000);
  } else if (kind === 'star') {              // Starfall: six stars rain around the crosshair point
    const P = groundHit(40); Object.assign(ev, { x: r2(P.x), y: r2(P.y), z: r2(P.z) }); toRoom(r, 'ult', ev);
    for (let i = 0; i < 6; i++) setTimeout(() => { if (r.phase !== 'match') return; const a = Math.random() * Math.PI * 2, rr = i ? 1 + Math.random() * 3.2 : 0;
      const S = { x: P.x + Math.cos(a) * rr, z: P.z + Math.sin(a) * rr }; S.y = M.groundAt(S.x, S.z, P.y + 2); const tt = now(), hits = [];
      for (const q of foes()) { const d = Math.hypot(q.x - S.x, (q.y || 0) + 0.8 - S.y, q.z - S.z); if (d < 2.4) { const h = ultHurt(r, p, q, 44, tt); if (h) hits.push(h); } }
      toRoom(r, 'ulth', { o: p.n, s: p.skin, k: kind, x: r2(S.x), y: r2(S.y), z: r2(S.z), r: 2.4, hits }); }, 450 + i * 300);
  } else if (kind === 'ice') {               // Frost Nova: freezes and hurts every enemy around you
    Object.assign(ev, { x: r2(ox), y: r2(p.y || 0), z: r2(oz), r: 8 });
    for (const q of foes()) { const d = Math.hypot(q.x - ox, q.z - oz); if (d < 8 && losTo(M, p, q)) { const h = ultHurt(r, p, q, 55, t, { frz: 2.5 }); if (h && !h.pr && q.alive) { q.frozenT = 2.5; toPlayer(q, 'frz', 2.5); } push(h); } }
    toRoom(r, 'ult', ev);
  } else if (kind === 'lightning') {         // Chain Lightning: strikes the enemy nearest your crosshair and jumps to three more
    let first = null, bestA = 0.26;
    for (const q of foes()) { const vx = q.x - ox, vy = (q.y || 0) + 1.1 - oy, vz = q.z - oz, d = Math.hypot(vx, vy, vz); if (d > 42 || d < 0.5) continue;
      const a = Math.acos(Math.max(-1, Math.min(1, (vx * dx + vy * dy + vz * dz) / d))); if (a < bestA && losTo(M, p, q)) { bestA = a; first = q; } }
    const chain = [[r2(ox), r2(oy), r2(oz)]], dmg = [85, 65, 50, 40];
    if (first) { let cur = first; const seen = new Set();
      for (let i = 0; i < 4 && cur; i++) { seen.add(cur); chain.push([r2(cur.x), r2((cur.y || 0) + 1.1), r2(cur.z)]); push(ultHurt(r, p, cur, dmg[i], t));
        let nx = null, nd = 9; for (const q of foes()) if (!seen.has(q)) { const d = Math.hypot(q.x - cur.x, q.z - cur.z); if (d < nd && losTo(M, cur, q)) { nd = d; nx = q; } } cur = nx; } }
    else { const P = groundHit(30); chain.push([r2(P.x), r2(P.y), r2(P.z)]); }
    ev.chain = chain; toRoom(r, 'ult', ev);
  } else if (kind === 'arcane') {            // Arcane Beam: a thick ray that pierces every enemy in its path
    const tEnd = M.ray3(ox, oy, oz, dx, dy, dz, 60);
    Object.assign(ev, { x1: r2(ox + dx * tEnd), y1: r2(oy + dy * tEnd), z1: r2(oz + dz * tEnd) });
    const hl = Math.hypot(dx, dz) || 1, px = -dz / hl, pz = dx / hl;   // three parallel rays: a thick beam
    for (const q of foes()) { const h = [0, 0.45, -0.45].map(o => M.hitWizard(ox + px * o, oy, oz + pz * o, dx, dy, dz, tEnd, q.x, q.y || 0, q.z, !!q.crouch, true)).find(Boolean);
      if (h) push(ultHurt(r, p, q, h.head ? 130 : 95, t, h.head ? { hd: 1 } : {})); }
    toRoom(r, 'ult', ev);
  } else {                                   // Wild Growth (nature): heals your team around you, thorns hurt nearby enemies
    Object.assign(ev, { x: r2(ox), y: r2(p.y || 0), z: r2(oz), r: 10 });
    for (const q of r.players.values()) if (q.alive && !isEnemy(r, p, q) && Math.hypot(q.x - ox, q.z - oz) < 10) push(ultHurt(r, p, q, -100, t));
    for (const q of foes()) if (Math.hypot(q.x - ox, q.z - oz) < 7 && losTo(M, p, q)) push(ultHurt(r, p, q, 45, t));
    toRoom(r, 'ult', ev);
  }
  if (r.rec) { if (!r.rec.u) r.rec.u = []; r.rec.u.push(Object.assign({ t }, ev)); }
  return true;
}
// each wizard's charge, sent to its own phone (only when it changes)
function sendUlt(p, force) { if (p.bot || !p.sid) return; const c = Math.floor(p.ult), left = RULES.ult.max - p.ultUsed; if (force || c !== p.ultSent || left !== p.ultLeftSent) { p.ultSent = c; p.ultLeftSent = left; toPlayer(p, 'u', [c, left]); } }
function blink(r, p) {
  const t = now();
  if (!p.alive || !canFight(r, t) || t < p.cdBlink) return false;
  p.cdBlink = t + RULES.blink.cd; p.burstT = 0.6; return true;
}
function kill(r, killer, victim, head = false) {
  const m = MODE(r), t = now();
  victim.alive = false; victim.d++; victim.streak = 0; victim.multi = []; victim.respawnAt = m.respawn ? t + m.respawn : 0; victim.hp = 0;
  dropFlag(r, victim);
  let multi = 1;
  if (killer && killer !== victim) {
    killer.k++; killer.streak++; killer.bestStreak = Math.max(killer.bestStreak, killer.streak);
    // multi-kill chain: each kill within RULES.multiGap s of the previous one keeps it going (Double → Triple → Ultra → Rampage)
    const last = killer.multi[killer.multi.length - 1];
    if (!(last && t - last <= RULES.multiGap)) killer.multi = [];
    killer.multi.push(t); multi = killer.multi.length;
    if (multi > killer.bestMulti) { killer.bestMulti = multi; killer.bestMultiAt = Math.round((t - r.matchT0) * 10) / 10; }
    if (r.mode === 'tdm') r.score[killer.team]++;
    if (killer.ultUsed < RULES.ult.max) { killer.ult = Math.min(100, killer.ult + RULES.ult.perKill); sendUlt(killer); }
  }
  const ev = { a: killer ? killer.n : 0, v: victim.n, hd: head ? 1 : 0, ax: killer ? r2(killer.x) : 0, az: killer ? r2(killer.z) : 0, vx: r2(victim.x), vz: r2(victim.z),
    multi, streak: killer ? killer.streak : 0, k: killer ? killer.k : 0, score: r.score, rs: victim.respawnAt ? m.respawn : 0 };
  if (killer && killer !== victim && !r.firstBlood) { r.firstBlood = true; ev.fb = 1; }
  if (r.rec) r.rec.k.push({ t, a: ev.a, v: ev.v, hd: ev.hd });
  if (killer && killer !== victim) {
    // a teammate this enemy was hurting says thanks; otherwise the killer (or a teammate nearby) comments
    const saved = [...r.players.values()].find(q => q !== killer && q.alive && !isEnemy(r, killer, q) && q.lastHitBy === victim.n && t - (q.lastHitT || 0) < 4);
    if (saved) vl(r, saved, ['thanks', 'thankyou'], { must: true });
    else if (multi >= 2) vl(r, killer, ['onfire', 'whosnext']);
    else { const m = Math.random() < 0.35 && mateNear(r, killer, 14, victim); if (m) vl(r, m, 'niceshot'); else vl(r, killer, 'gotone'); }
  }
  // the bots remember: dangerous spots (deaths) and strong spots (where kills come from)
  learnAdd(r, 'd', victim.x, victim.z); if (killer && killer !== victim) learnAdd(r, 'k', killer.x, killer.z);
  if (killer && killer.bot && killer !== victim && victim.ai) victim.ai.hurtBy = killer.n;
  toRoom(r, 'k', ev);
  if (r.mode === 'tdm' && (r.score.A >= m.goal || r.score.B >= m.goal)) endMatch(r);
  else if (r.mode === 'ffa' && killer && killer.k >= m.goal) endMatch(r);
}

/* ---------------- objectives ---------------- */
function flagHome(r, T) { const f = r.flags[T]; Object.assign(f, { x: f.hx, z: f.hz, y: f.hy, st: 0, c: 0, ret: 0 }); }
function dropFlag(r, p) {
  if (!r.flags) return;
  for (const T of ['A', 'B']) {
    const f = r.flags[T]; if (f.st !== 1 || f.c !== p.n) continue;
    const M = MAP(r); Object.assign(f, { st: 2, c: 0, x: p.x, z: p.z, y: M.groundAt(p.x, p.z, (p.y || 0) + 0.2), ret: now() + RULES.flagReturn });
    toRoom(r, 'obj', { e: 'drop', t: T, n: p.n });
  }
}
function tickObjectives(r, t) {
  const m = MODE(r);
  if (r.hill) {
    const Z = MAP(r).ZONE, inside = { A: [], B: [] };
    for (const p of r.players.values()) if (p.alive && Math.hypot(p.x - Z.x, p.z - Z.z) < Z.r && Math.abs((p.y || 0) - Z.y) < 1.6) inside[p.team].push(p);
    const a = inside.A.length, b = inside.B.length, o = a && !b ? 'A' : b && !a ? 'B' : '', c = a && b ? 1 : 0;
    if (o !== r.hill.o || c !== r.hill.c) {
      if (o && o !== r.hill.o) { r.hill.acc = 0; toRoom(r, 'obj', { e: 'hill', t: o }); vl(r, inside[o][0], 'onpoint', { must: true }); }
      else if (c && !r.hill.c) toRoom(r, 'obj', { e: 'contest' });
      r.hill.o = o; r.hill.c = c;
    }
    if (o) {
      for (const p of inside[o]) p.hillT += TICK;
      r.hill.acc += TICK;
      while (r.hill.acc >= 1) { r.hill.acc -= 1; r.score[o]++; }
      if (r.score[o] >= m.goal) return endMatch(r);
    }
  }
  if (r.flags) {
    for (const T of ['A', 'B']) {
      const f = r.flags[T];
      if (f.st === 1) {
        const c = [...r.players.values()].find(p => p.n === f.c);
        if (!c || !c.alive) { if (c) dropFlag(r, c); else flagHome(r, T); continue; }
        f.x = c.x; f.z = c.z; f.y = c.y || 0;
        const mine = r.flags[c.team];
        if (mine.st === 0 && Math.hypot(c.x - mine.hx, c.z - mine.hz) < 1.9 && Math.abs((c.y || 0) - mine.hy) < 1.8) {
          r.score[c.team]++; c.caps++; flagHome(r, T); if (r.rec) (r.rec.c || (r.rec.c = [])).push({ t, n: c.n });
          toRoom(r, 'obj', { e: 'cap', t: T, n: c.n, score: r.score }); c.vlT = 0; vl(r, c, 'point', { must: true });
          if (r.score[c.team] >= m.goal) return endMatch(r);
        }
        continue;
      }
      if (f.st === 2 && t >= f.ret) { flagHome(r, T); toRoom(r, 'obj', { e: 'return', t: T, n: 0 }); continue; }
      for (const p of r.players.values()) {
        if (!p.alive || Math.hypot(p.x - f.x, p.z - f.z) > 1.4 || Math.abs((p.y || 0) - f.y) > 1.8) continue;
        if (p.team !== T) {
          if ([...Object.values(r.flags)].some(g => g.st === 1 && g.c === p.n)) continue;
          f.st = 1; f.c = p.n; p.protT = 0; toRoom(r, 'obj', { e: 'take', t: T, n: p.n }); vl(r, p, 'gotit', { must: true }); break;
        } else if (f.st === 2) { flagHome(r, T); toRoom(r, 'obj', { e: 'return', t: T, n: p.n }); break; }
      }
    }
  }
}
// elimination: a round ends when one side has nobody standing (or the clock runs out)
function tickRounds(r, t) {
  const m = MODE(r);
  if (r.roundEndAt) {
    if (t < r.roundEndAt) return;
    r.roundEndAt = 0;
    if (r.score.A >= m.goal || r.score.B >= m.goal) return endMatch(r);
    r.round++; r.endsAt = t + m.sec;
    for (const p of r.players.values()) { spawn(r, p); p.streak = 0; }
    toRoom(r, 'round', { e: 'start', round: r.round, score: r.score, left: m.sec });
    return;
  }
  const alive = { A: 0, B: 0 }, hp = { A: 0, B: 0 };
  for (const p of r.players.values()) if (p.alive) { alive[p.team]++; hp[p.team] += p.hp; }
  let win = null;
  if (!alive.A || !alive.B) win = alive.A ? 'A' : alive.B ? 'B' : 'draw';
  else if (t >= r.endsAt) win = alive.A !== alive.B ? (alive.A > alive.B ? 'A' : 'B') : hp.A !== hp.B ? (hp.A > hp.B ? 'A' : 'B') : 'draw';
  if (!win) return;
  if (win !== 'draw') r.score[win]++;
  r.roundEndAt = t + RULES.roundPause;
  toRoom(r, 'round', { e: 'end', win, round: r.round, score: r.score, last: r.score.A >= m.goal || r.score.B >= m.goal });
}

/* ---------------- bots ---------------- */
// what the mode wants this bot to do when it is not busy fighting
function modeGoal(r, b) {
  const M = MAP(r);
  if (r.mode === 'koth') {
    const Z = M.ZONE; if ((b.n % 3) === 0 && Math.random() < 0.3) return null;
    const a = Math.random() * 6.283, d = Math.random() * Z.r * 0.6; return { x: Z.x + Math.sin(a) * d, z: Z.z + Math.cos(a) * d, y: Z.y };
  }
  if (r.flags) {
    const mine = r.flags[b.team], theirs = r.flags[b.team === 'A' ? 'B' : 'A'];
    if (theirs.st === 1 && theirs.c === b.n) return { x: mine.hx, z: mine.hz, y: mine.hy, carry: 1 };
    if (mine.st === 1) { const c = [...r.players.values()].find(p => p.n === mine.c); if (c) return { x: c.x, z: c.z, y: c.y || 0 }; }
    if (mine.st === 2) return { x: mine.x, z: mine.z, y: mine.y };
    if (b.ai && b.ai.role === undefined) b.ai.role = Math.random() < 0.6 ? 1 : 0;
    if ((b.ai && b.ai.role) || theirs.st === 2) return { x: theirs.x, z: theirs.z, y: theirs.y };
    if (Math.random() < 0.5) return { x: mine.hx + (b.team === 'A' ? 7 : -7), z: mine.hz + (Math.random() - 0.5) * 10, y: 0 };
  }
  return null;
}
// Bot brain. Rank sets reflexes and aim; from Adept up the bots play as a team: they share sightings, focus the same
// target, fall back to an ally when hurt, flank (Archmage+), and pick their spots from what they learned on this map.
function botThink(r, b, dt) {
  if (!b.alive || b.frozenT > 0) return;
  const M = MAP(r), t = now(), K = RANKS[b.rank] || RANKS[BOT_RANK0];
  const ai = b.ai || (b.ai = { react: 0, repath: 0, path: [], strafe: 1, strafeT: 0, stuckT: 0, lane: (b.n % 3) - 1, tgt: 0, dash: 0 });
  const mates = [...r.players.values()].filter(q => q !== b && q.alive && !isEnemy(r, b, q));
  // pick a target in clear line of fire: close ones, wounded ones and the one the team is already shooting
  let target = null, td = 1e9, best = 1e9;
  for (const q of r.players.values()) {
    if (!q.alive || !isEnemy(r, b, q) || q.protT > 0) continue;
    const d = Math.hypot(q.x - b.x, q.z - b.z, (q.y || 0) - b.y);
    if (d > K.sight || !M.los(b.x, b.y + 1.35, b.z, q.x, (q.y || 0) + 1.0, q.z)) continue;
    let sc = d;
    if (K.team >= 2) { sc -= mates.filter(m => m.ai && m.ai.tgt === q.n).length * 6; sc -= (100 - q.hp) * 0.08; if (ai.hurtBy === q.n) sc -= 5; }
    if (sc < best) { best = sc; td = d; target = q; }
  }
  ai.tgt = target ? target.n : 0;
  if (target && K.team >= 1) r.intel[b.team] = { x: target.x, z: target.z, y: target.y || 0, t };      // call it out to the team
  const hurt = K.team >= 2 && b.hp < 38;
  ai.repath -= dt;
  if (ai.repath <= 0) {
    ai.repath = 0.8 + Math.random() * 0.6;
    const mg = modeGoal(r, b);
    let goal = null;
    if (hurt && target && mates.length) {            // fall back to the closest ally
      let a = null, ad = 1e9; for (const m of mates) { const d = Math.hypot(m.x - b.x, m.z - b.z); if (d < ad) { ad = d; a = m; } }
      if (a && ad > 3) goal = { x: a.x, z: a.z, y: a.y || 0 };
    }
    if (!goal) {
      if (target) { if (mg && (mg.carry || Math.random() < 0.45)) goal = mg; else if (td > 13) goal = flank(target); }
      else if (mg) goal = mg;
      else {
        const intel = r.intel[b.team];
        if (intel && t - intel.t < 6 && K.team >= 1) goal = flank(intel);                 // a teammate saw someone: go there
        else {
          let e = null, ed = 1e9;
          for (const q of r.players.values()) if (q.alive && isEnemy(r, b, q)) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < ed) { ed = d; e = q; } }
          if (e && Math.random() < 0.6) goal = flank(e);
          else { if (!ai.poi || Math.random() < 0.3) ai.poi = pickSpot(r, b, K); goal = ai.poi; }
        }
      }
    }
    ai.path = goal ? M.path(M.nearestNode(b.x, b.z, b.y), M.nearestNode(goal.x, goal.z, goal.y || 0)) : [];
    ai.goal = goal;
  }
  // Archmage and Grand Master come in from the side (each bot has its own lane)
  function flank(e) {
    if (K.team < 3 || !ai.lane) return { x: e.x, z: e.z, y: e.y || 0 };
    const dx = e.x - b.x, dz = e.z - b.z, L = Math.hypot(dx, dz) || 1; if (L < 10) return { x: e.x, z: e.z, y: e.y || 0 };
    return { x: e.x - dz / L * ai.lane * 7, z: e.z + dx / L * ai.lane * 7, y: e.y || 0 };
  }
  while (ai.path.length && Math.hypot(ai.path[0].x - b.x, ai.path[0].z - b.z) < 0.8 && Math.abs(ai.path[0].y - b.y) < 1.2) ai.path.shift();
  let mx = 0, mz = 0;
  if (ai.path.length) { const n = ai.path[0]; const dx = n.x - b.x, dz = n.z - b.z, L = Math.hypot(dx, dz) || 1; mx = dx / L; mz = dz / L; }
  else if (ai.goal && Math.hypot(ai.goal.x - b.x, ai.goal.z - b.z) > 0.6) { const dx = ai.goal.x - b.x, dz = ai.goal.z - b.z, L = Math.hypot(dx, dz) || 1; mx = dx / L; mz = dz / L; }
  ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafe = Math.random() < 0.5 ? -1 : 1; ai.strafeT = (K.team >= 3 ? 0.45 : 0.7) + Math.random() * 1.2; }
  if (target) {
    ai.react += dt;
    const dx = target.x - b.x, dz = target.z - b.z, L = Math.hypot(dx, dz) || 1;
    if (!ai.path.length) { const back = td < 6 || hurt ? -0.5 : 0; const st = K.team ? 0.8 : 0.3; mx = dx / L * back - dz / L * ai.strafe * st; mz = dz / L * back + dx / L * ai.strafe * st; }
    b.ry = Math.atan2(dx, dz);
    if (ai.react > K.react && Math.random() < K.fire && canFight(r, t)) {
      const spread = K.spread[0] + Math.random() * K.spread[1], dist = Math.max(1, td);
      const aimY = (target.y || 0) + (Math.random() < K.hs ? 1.5 : 0.75) + (Math.random() - 0.5) * dist * spread;
      const side = (Math.random() - 0.5) * 2 * dist * spread;
      shoot(r, b, target.x - dz / L * side, aimY, target.z + dx / L * side, 0);
    }
    if (b.ult >= 100 && b.ultUsed < RULES.ult.max && Math.random() < 0.03 && canFight(r, t)) {
      const k = ULT_KIND[b.skin], near = td < 7, hurtMates = mates.filter(m => m.hp < 50 && Math.hypot(m.x - b.x, m.z - b.z) < 10).length;
      if ((k === 'ice' && near) || (k === 'nature' && (near || hurtMates)) || (k !== 'ice' && k !== 'nature' && td < 32)) ult(r, b, target.x, (target.y || 0) + 1.1, target.z);
    }
    // Grand Master: dodge sideways (blink) when hurt in a duel
    if (K.team >= 4 && b.hp < 55 && ai.dash <= 0 && blink(r, b)) { ai.dash = 0.22; ai.dashX = -dz / L * ai.strafe; ai.dashZ = dx / L * ai.strafe; }
    if (K.team >= 1 && b.onGround && Math.random() < 0.008) b.vy = 7.4;
    ai.crouchT = (ai.crouchT || 0) - dt; if (ai.crouchT <= 0) { b.crouch = K.team >= 1 && Math.random() < 0.3; ai.crouchT = 1.2 + Math.random() * 1.8; }
  } else { ai.react = Math.max(0, ai.react - dt); b.crouch = false; if (mx || mz) b.ry = Math.atan2(mx, mz); }
  if (r.roundEndAt) { mx = mz = 0; }
  const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
  let sp = RULES.speed * K.speed * (b.crouch ? RULES.crouchSpeed : 1) * M.slowAt(b) * dt; const ox = b.x, oz = b.z;
  if (ai.dash > 0) { ai.dash -= dt; mx = ai.dashX; mz = ai.dashZ; sp = RULES.blink.dist / 0.22 * dt; }
  M.step(b, mx * sp, mz * sp, dt);
  b.moving = L > 0.1 || ai.dash > 0; b.air = !b.onGround;
  // stuck on something: pick a new route and hop
  if (b.moving && Math.hypot(b.x - ox, b.z - oz) < sp * 0.25) { ai.stuckT += dt; if (ai.stuckT > 0.5) { ai.stuckT = 0; ai.repath = 0; ai.path = []; if (b.onGround) b.vy = 7.4; } } else ai.stuckT = 0;
}
// where to go when nobody is in sight: the learned strong spots, away from the learned death traps (Novices just wander)
function pickSpot(r, b, K) {
  const M = MAP(r); let best = null, bs = -1e9;
  for (const p of M.POI) {
    let sc = Math.random() * 3;
    if (K.team >= 2) sc += learnAt(r, 'k', p[0], p[1]) * 0.6 - learnAt(r, 'd', p[0], p[1]) * (b.hp < 60 ? 0.7 : 0.35);
    if (sc > bs) { bs = sc; best = p; }
  }
  return best ? { x: best[0], z: best[1], y: best[2] } : null;
}

/* ---------------- main loop ---------------- */
function objState(r, t) {
  const o = { sc: r.score };
  if (r.hill) { o.h = r.hill.o; o.c = r.hill.c; }
  if (r.flags) o.f = ['A', 'B'].map(T => { const f = r.flags[T]; return [r2(f.x), r2(f.z), r2(f.y), f.st, f.c, f.st === 2 ? Math.max(0, Math.round(f.ret - t)) : 0]; });
  if (r.mode === 'elim') { o.rd = r.round; o.al = { A: 0, B: 0 }; for (const p of r.players.values()) if (p.alive) o.al[p.team]++; if (r.roundEndAt) o.pause = 1; }
  return o;
}
function roomTick(r, t) {
  if (r.phase === 'countdown' && t >= r.startsAt) {
    const m = MODE(r);
    r.phase = 'match'; r.endsAt = t + m.sec; r.matchT0 = t;
    { const ps = [...r.players.values()].sort((a, b) => (a.bot - b.bot) || Math.random() - 0.5); if (ps[0]) vl(r, ps[0], 'hello', { must: true });
      if (ps[1]) setTimeout(() => { if (r.phase === 'match') { r.vlT = 0; vl(r, ps[1], 'letsgo', { must: true }); } }, 1500); }
    for (const p of r.players.values()) p.protT = RULES.protect;
    toRoom(r, 'phase', { phase: 'match', left: m.sec, rules: publicRules(r), cfg: cfgOf(r) });
  }
  if (r.phase !== 'match') return;
  const m = MODE(r);
  for (const p of r.players.values()) {
    p.castT = Math.max(0, p.castT - TICK); p.protT = Math.max(0, p.protT - TICK); p.burstT = Math.max(0, p.burstT - TICK); p.frozenT = Math.max(0, (p.frozenT || 0) - TICK);
    if (p.alive && p.ultUsed < RULES.ult.max && p.ult < 100) { p.ult = Math.min(100, p.ult + RULES.ult.perSec * TICK); sendUlt(p); }
    if (!p.alive && p.respawnAt && t >= p.respawnAt) { p.respawnAt = 0; spawn(r, p); }
    if (p.bot) botThink(r, p, TICK);
  }
  for (const p of r.players.values()) { p.hist.push([t, p.x, p.y || 0, p.z, p.crouch ? 1 : 0]); if (p.hist.length > 40) p.hist.shift(); }
  tickObjectives(r, t); if (r.phase !== 'match') return;
  if (m.id === 'elim') { tickRounds(r, t); if (r.phase !== 'match') return; }
  else if (t >= r.endsAt) return endMatch(r);
  if (++r.tickN % SNAP_EVERY === 0) {
    const ps = [...r.players.values()].map(p => [p.n, r2(p.x), r2(p.z), r2(p.ry), Math.round(p.hp), (p.alive ? 1 : 0) | (p.moving ? 2 : 0) | (p.castT > 0 ? 4 : 0) | (p.protT > 0 ? 8 : 0) | (p.air ? 16 : 0) | (p.crouch ? 32 : 0), r2(p.y), p.k]);
    // only what changed since the last snapshot (wizards standing still or eliminated cost nothing); everything once per second
    const full = r.tickN % (SNAP_EVERY * 15) === 0 || !r.sent, m = objState(r, t), mj = JSON.stringify(m), out = { l: Math.max(0, Math.round(r.endsAt - t)), p: ps }; if (full) r.sent = { p: new Map(), m: '' };
    out.p = ps.filter(a => { const k = a.join(); if (r.sent.p.get(a[0]) === k) return false; r.sent.p.set(a[0], k); return true; });
    if (r.sent.m !== mj) { out.m = m; r.sent.m = mj; }
    toRoom(r, 's', out);
    if (r.rec) { r.rec.f.push({ t, p: ps.map(a => a.slice(0, 7)) }); if (r.rec.f.length > 5400) r.rec.f.splice(0, 600); }
  }
}
setInterval(() => { const t = now(); for (const r of rooms.values()) roomTick(r, t); }, TICK * 1000);

/* ---------------- sockets ---------------- */
io.on('connection', socket => {
  let role = null, room = null, me = null;
  socket.emit('build', BUILD); // pages from an older build reload themselves when it is safe

  socket.on('host:create', (data, ack) => {
    data = data || {};
    const want = String(data.code || '').toUpperCase();
    let r = want && rooms.get(want);
    if (!r || r.hostKey !== data.hostKey) {
      // after a server restart (a new version) the old room is gone: rebuild it with the same code so phones find it again
      const reuse = /^[A-Z]{4}$/.test(want) && !rooms.has(want) && typeof data.hostKey === 'string' && data.hostKey.length >= 16;
      r = makeRoom();
      if (reuse) { rooms.delete(r.code); r.code = want; r.hostKey = data.hostKey; rooms.set(want, r); }
    }
    r.hostSid = socket.id; r.last = Date.now(); role = 'host'; room = r; learnImport(data.learn);
    socket.join('room:' + r.code);
    if (typeof ack === 'function') ack({ code: r.code, hostKey: r.hostKey, players: rosterOf(r), phase: r.phase, rules: publicRules(r), cfg: cfgOf(r), result: r.result, build: BUILD,
      left: r.phase === 'match' ? Math.max(0, Math.round(r.endsAt - now())) : 0, ranks: RANKS.map(k => k.name), learned: learnOf(r.mapId).n, startsIn: r.phase === 'countdown' ? Math.max(0, r.startsAt - now()) : 0, score: r.score });
  });
  const hostOnly = fn => (...a) => { if (role === 'host' && room) { room.last = Date.now(); fn(...a); } };
  // START only works once every connected student pressed READY (bots are always ready)
  socket.on('host:start', hostOnly(() => { if (room.phase === 'lobby' || room.phase === 'end') { if (room.players.size && !notReady(room)) startMatch(room); } }));
  socket.on('host:lobby', hostOnly(() => { room.phase = 'lobby'; room.proj = []; for (const p of room.players.values()) { p.alive = false; p.ready = false; } toRoom(room, 'phase', { phase: 'lobby' }); pushRoster(room); }));
  socket.on('host:end', hostOnly(() => { if (room.phase === 'match' || room.phase === 'countdown') endMatch(room); }));
  socket.on('host:bot', hostOnly(d => {
    d = d || {};
    if (d.add) {
      if (room.players.size >= RULES.maxTotal) return;
      const used = new Set([...room.players.values()].map(p => p.name));
      const name = BOT_NAMES.find(n => !used.has('Bot ' + n)) || 'X';
      const rank = Number.isInteger(d.rank) && RANKS[d.rank] ? d.rank : BOT_RANK0;
      const b = newPlayer(room, { name: 'Bot ' + name, skin: freeSkin(room), look: randLook(), bot: true, sid: null, team: d.team || pickTeam(room), rank });
      room.players.set(b.pid, b);
      if (room.phase === 'match' && MODE(room).respawn) spawn(room, b);
    } else {
      const bots = [...room.players.values()].filter(p => p.bot);
      const b = d.n ? bots.find(p => p.n === d.n) : bots[bots.length - 1];
      if (b) room.players.delete(b.pid);
    }
    pushRoster(room);
  }));
  socket.on('host:botrank', hostOnly(d => {
    const b = [...room.players.values()].find(q => q.bot && q.n === (d && d.n)); if (!b) return;
    b.rank = Number.isInteger(d.rank) && RANKS[d.rank] ? d.rank : (b.rank + 1) % RANKS.length; pushRoster(room);
  }));
  // remove a player (the projector's ✕): the phone is told and goes back to the join screen
  socket.on('host:kick', hostOnly(d => {
    const p = [...room.players.values()].find(q => q.n === (d && d.n)); if (!p) return;
    room.players.delete(p.pid);
    if (p.sid) { toPlayer(p, 'kicked', {}); const s = io.sockets.sockets.get(p.sid); if (s) { s.leave('room:' + room.code); setTimeout(() => s.disconnect(true), 400); } }
    p.sid = null; p.connected = false; p.kicked = true;
    pushRoster(room);
  }));
  socket.on('host:team', hostOnly(d => {
    const p = [...room.players.values()].find(q => q.n === (d && d.n)); if (!p || room.phase === 'match' || room.phase === 'countdown') return;
    p.team = d.team === 'A' || d.team === 'B' ? d.team : p.team === 'A' ? 'B' : 'A'; pushRoster(room);
  }));
  socket.on('host:config', hostOnly(d => {
    if (!d || room.phase === 'match' || room.phase === 'countdown') return;
    if (MODES[d.mode]) room.mode = d.mode;
    if (A.MAPS[d.map]) room.mapId = d.map;
    pushRoster(room);
  }));
  socket.on('host:balance', hostOnly(() => {
    if (room.phase === 'match' || room.phase === 'countdown') return;
    const list = [...room.players.values()].sort((a, b) => (a.bot - b.bot) || (a.n - b.n));
    list.forEach((p, i) => p.team = i % 2 ? 'B' : 'A'); pushRoster(room);
  }));
  socket.on('host:shuffle', hostOnly(() => {
    if (room.phase === 'match') return;
    const list = [...room.players.values()].sort(() => Math.random() - 0.5);
    list.forEach((p, i) => p.team = i % 2 ? 'B' : 'A'); pushRoster(room);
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
      p = newPlayer(r, { name, skin: freeSkin(r), look: cleanLook(data.look), medal: cleanMedal(data.medal) });
      r.players.set(p.pid, p);
      if (r.phase === 'match' && MODE(r).respawn) spawn(r, p);
    } else { if (data.name) p.name = cleanName(data.name) || p.name; if (data.look) p.look = cleanLook(data.look); if (data.medal != null) p.medal = cleanMedal(data.medal); }
    role = 'phone'; room = r; me = p; p.sid = socket.id; p.connected = true; r.last = Date.now();
    socket.join('room:' + r.code);
    reply({ ok: true, pid: p.pid, n: p.n, you: { name: p.name, skin: p.skin, look: p.look, team: p.team }, players: rosterOf(r), phase: r.phase, rules: publicRules(r), cfg: cfgOf(r),
      state: p.alive ? { x: p.x, z: p.z, ry: p.ry, hp: p.hp } : null, result: r.phase === 'end' ? r.result : null });
    pushRoster(r);
  });
  socket.on('ready', v => { if (role === 'phone' && me && (room.phase === 'lobby' || room.phase === 'end')) { me.ready = !!v; pushRoster(room); } });
  socket.on('medal', v => { if (role === 'phone' && me) { me.medal = cleanMedal(v); pushRoster(room); } });
  socket.on('look', l => { if (role === 'phone' && me) { me.look = cleanLook(l); pushRoster(room); } });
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
    if (me.frozenT > 0) { x = me.x; z = me.z; }
    const allowed = RULES.speed * dt * 1.5 + 0.4 + (me.burstT > 0 ? RULES.blink.dist + 0.5 : 0);
    const dist = Math.hypot(x - me.x, z - me.z);
    let corr = false;
    if (dist > allowed && MAP(room).tpOK(me.x, me.z, x, z)) { /* stepped into a fairy ring */ }
    else if (dist > allowed) { const k = allowed / dist; x = me.x + (x - me.x) * k; z = me.z + (z - me.z) * k; corr = true; }
    const M = MAP(room);
    let y = Math.max(M.BASE, Number(d.y) || 0);
    const p = M.collide({ x, z, y });
    if (Math.hypot(p.x - x, p.z - z) > 0.25) corr = true;
    const g = M.groundAt(p.x, p.z, y);
    if (y < g - 0.3 || y > g + 2.2) { y = g; corr = true; }   // inside a floor / flying
    me.x = p.x; me.z = p.z; me.y = y; me.ry = Number(d.ry) || 0; me.moving = !!d.m; me.air = !!d.a; me.crouch = !!d.c;
    if (corr) socket.emit('corr', { x: r2(me.x), z: r2(me.z), y: r2(me.y) });
  });
  socket.on('shoot', d => { if (role === 'phone' && me && d) shoot(room, me, Number(d.x), Number(d.y), Number(d.z), Number(d.lag) / 1000); });
  socket.on('ult', d => { if (role === 'phone' && me && d) ult(room, me, Number(d.x), Number(d.y), Number(d.z)); });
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

// a match nobody is watching (projector closed and not back, or every phone gone) is stopped and the room
// goes back to the lobby, so no match is left running forever in the background
setInterval(() => {
  const t = Date.now();
  for (const r of rooms.values()) {
    if (r.phase !== 'match' && r.phase !== 'countdown') { r.orphan = 0; continue; }
    const humans = [...r.players.values()].some(p => !p.bot && p.connected);
    if (r.hostSid && humans) { r.orphan = 0; continue; }
    if (!r.orphan) { r.orphan = t; continue; }
    if (t - r.orphan > 60e3) {
      r.orphan = 0; r.phase = 'lobby'; r.proj = [];
      for (const p of r.players.values()) p.alive = false;
      toRoom(r, 'phase', { phase: 'lobby' }); pushRoster(r);
      console.log('stopped unattended match in', r.code);
    }
  }
}, 5e3).unref();

server.listen(PORT, () => console.log(`Noctis Battlegrounds on :${PORT}`));
