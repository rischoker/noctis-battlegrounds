"""Builds the offline practice mode from the real game:
public/local-server.js  <- match core of server.js running in the browser
public/practice.html    <- play.html wired to the local server, with bot controls
Run after changing server.js or play.html:  python3 tools/make_practice.py"""
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P=lambda *a:os.path.join(ROOT,*a)
s=open(P('server.js')).read()
a=s.index('/* ---------------- rules ---------------- */');b=s.index('/* ---------------- sockets ---------------- */')
core=s[a:b]
for x,y in [("const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; };","const newCode = () => 'PRAC';"),
  ("crypto.randomBytes(12).toString('hex')","String(Math.random())"),("crypto.randomBytes(8).toString('hex')","String(Math.random()).slice(2)"),("crypto.randomInt(6)","Math.floor(Math.random()*6)"),
  ("function pushRoster(r) { io.to('room:' + r.code).emit('roster', { players: rosterOf(r), phase: r.phase, cfg: cfgOf(r) }); }","function pushRoster(r) { BUS('roster', { players: rosterOf(r), phase: r.phase, cfg: cfgOf(r) }); }"),
  ("const toRoom = (r, ev, d) => io.to('room:' + r.code).emit(ev, d);","const toRoom = (r, ev, d) => BUS(ev, d);"),
  ("const toPlayer = (p, ev, d) => { if (p.sid) io.to(p.sid).emit(ev, d); };","const toPlayer = (p, ev, d) => { if (p.sid) BUS(ev, d); };"),
  ("io.to(r.hostSid).emit(","BUS(")]:
    assert x in core,x; core=core.replace(x,y)
assert 'io.' not in core and 'crypto' not in core
open(P('public','local-server.js'),'w').write('''// Practice mode: the match server running inside the browser (generated from server.js by tools/make_practice.py).
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). All rights reserved.
export function createLocalSocket(){
const A = window.ARENA;
const L = {};
const BUS = (ev, d) => setTimeout(() => (L[ev] || []).forEach(f => f(d)), 0);
'''+core+'''
const r = makeRoom();
let me = null;
const H = {
  join(data, ack) {
    if (!me) { me = newPlayer(r, { name: cleanName(data.name) || 'Wizard', skin: 0, team: 'A' }); r.players.set(me.pid, me); }
    if (data.look) me.look = cleanLook(data.look);
    me.sid = 'local'; me.name = cleanName(data.name) || me.name;
    ack && setTimeout(() => ack({ ok: true, pid: me.pid, n: me.n, you: { name: me.name, skin: me.skin, look: me.look, team: me.team }, players: rosterOf(r), phase: r.phase, rules: publicRules(r), cfg: cfgOf(r), state: null, result: null }), 0);
    pushRoster(r);
  },
  look(l) { if (me) { me.look = cleanLook(l); pushRoster(r); } },
  robe(s) { s = Number(s); if (me && s >= 0 && s < 6) { me.skin = s; pushRoster(r); } },
  in(d) {
    if (!me || !me.alive || r.phase !== 'match' || !d) return;
    const M = MAP(r); const y = Math.max(M.BASE, Number(d.y) || 0); const p = M.collide({ x: Number(d.x), z: Number(d.z), y });
    me.x = p.x; me.z = p.z; me.y = y; me.ry = Number(d.ry) || 0; me.moving = !!d.m; me.air = !!d.a; me.crouch = !!d.c;
  },
  shoot(d) { if (me && d) shoot(r, me, Number(d.x), Number(d.y), Number(d.z), Number(d.lag) / 1000); },
  ping2(t, ack) { ack && setTimeout(() => ack(t), 0); },
  'host:bot'(d) {
    d = d || {};
    if (d.add) {
      if (r.players.size >= RULES.maxTotal) return;
      const used = new Set([...r.players.values()].map(p => p.name));
      const name = BOT_NAMES.find(n => !used.has('Bot ' + n)) || 'X';
      const b = newPlayer(r, { name: 'Bot ' + name, skin: freeSkin(r), look: randLook(), bot: true, sid: null, team: d.team || pickTeam(r) });
      r.players.set(b.pid, b); if (r.phase === 'match') spawn(r, b);
    } else {
      const bots = [...r.players.values()].filter(p => p.bot && (!d.team || p.team === d.team));
      const b = bots[bots.length - 1]; if (b) r.players.delete(b.pid);
    }
    pushRoster(r);
  },
  'host:config'(d) { if (!d || r.phase === 'match' || r.phase === 'countdown') return; if (MODES[d.mode]) r.mode = d.mode; if (A.MAPS[d.map]) r.mapId = d.map; pushRoster(r); },
  'host:team'(d) { const p = [...r.players.values()].find(q => q.n === (d && d.n)); if (!p || r.phase === 'match' || r.phase === 'countdown') return; p.team = d.team === 'A' || d.team === 'B' ? d.team : p.team === 'A' ? 'B' : 'A'; pushRoster(r); },
  'host:start'() { if (r.phase === 'lobby' || r.phase === 'end') startMatch(r); },
  'host:lobby'() { r.phase = 'lobby'; r.proj = []; for (const p of r.players.values()) p.alive = false; BUS('phase', { phase: 'lobby' }); pushRoster(r); },
  'host:end'() { if (r.phase === 'match' || r.phase === 'countdown') endMatch(r); },
};
const sock = { connected: true, on(ev, f) { (L[ev] = L[ev] || []).push(f); return sock; }, emit(ev, d, ack) { const h = H[ev]; if (h) h(d, ack); return sock; } };
return sock;
}
''')
s=open(P('public','play.html')).read()
def R(a,b):
    global s
    assert a in s,a
    s=s.replace(a,b,1)
R('<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png">\n','')
R('<title>Noctis Battlegrounds</title>','<title>Noctis Battlegrounds · Practice</title>')
R('<script src="/socket.io/socket.io.js"></script>\n','')
R("import {loadKit,V,C,clamp,MEDALS,medalOf,medalSVG,drawMedal} from './lib/kit.js';","import {loadKit,V,C,clamp,MEDALS,medalOf,medalSVG,drawMedal} from './lib/kit.js';\nimport {createLocalSocket} from './local-server.js';")
# practice: no READY (you start it yourself) and no experience (medals are earned in class matches)
R('<button class="btn rdy" id="readyBtn">READY</button>','<button class="btn rdy hidden" id="readyBtn">READY</button>')
R('<button class="btn rdy" id="readyBtn2" style="margin-top:8px">READY FOR NEXT</button>','<button class="btn rdy hidden" id="readyBtn2" style="margin-top:8px">READY FOR NEXT</button>')
R("showXP(award(r));","")
R("'Pick your wizard, then press READY.'","'Pick your wizard and start the practice.'")
# (the service worker is registered by the boot script, which skips itself outside the real server)
R("function installHint(){","function installHint(){return;")
R("const socket=io({transports:['polling','websocket']});","const socket=createLocalSocket();")
R('<div class="lbl">Room code</div><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters">','<div class="lbl">Practice arena · keyboard &amp; mouse</div><input id="code" type="hidden" value="PRAC">')
R("$('code').value=(qs.get('r')||localStorage.getItem('nbg_code')||'').toUpperCase();$('name').value=localStorage.getItem('nbg_name')||'';",
  "let saved='';try{saved=localStorage.getItem('nbg_name')||'';}catch(e){}$('name').value=saved||'Leo';$('code').value='PRAC';")
R("localStorage.setItem('nbg_code',code);localStorage.setItem('nbg_name',name);localStorage.setItem('nbg_pid_'+code,res.pid);","try{localStorage.setItem('nbg_name',name);}catch(e){}")
R("const pid=localStorage.getItem('nbg_pid_'+code);","const pid=null;")
R("socket.on('connect',()=>{if(S.code&&S.phase!=='join')doJoin(true);else if(AUTO&&AUTO===$('code').value.trim().toUpperCase()&&$('name').value.trim()){S.code=AUTO;doJoin(true);}});","")
R("let AUTO=sessionStorage.getItem('nbg_live');","let AUTO=null;")
R("sessionStorage.setItem('nbg_live',code);","")
R('<div id="lobbyMsg" class="mn">Waiting for the host to start…</div>',
'''<div class="botrow mn"><span class="lbl">Allies</span><button class="arrow sm" data-b="A-">−</button><b id="nA">0</b><button class="arrow sm" data-b="A+">+</button>
  <span class="lbl" style="margin-left:14px">Enemies</span><button class="arrow sm" data-b="B-">−</button><b id="nB">0</b><button class="arrow sm" data-b="B+">+</button></div>
  <div class="chips mn" id="pModes"></div><div class="chips mn" id="pMaps"></div><button class="arrow sm mn" id="swap" style="width:auto;padding:0 12px;font-size:18px">⇄ SWITCH ORDER</button>
  <button class="btn mn" id="go">START MATCH</button>
  <div id="lobbyMsg" class="mn">WASD move · Mouse aim · Right click zoom · Click cast · Q ultimate · Space jump · C crouch · Esc frees the mouse</div>''')
R('#lobbyMsg{color:var(--dim);font-size:17px;text-align:center}','''#lobbyMsg{color:var(--dim);font-size:17px;text-align:center}
body.playing #quit{display:block}
@media (hover:hover) and (pointer:fine){.abtn{display:none!important}}
.chips{display:flex;flex-wrap:wrap;gap:5px;justify-content:flex-end;max-width:min(520px,90vw)}.chip{font-family:var(--head);font-size:17px;letter-spacing:.05em;padding:4px 10px;background:#ffffff14;color:var(--ink);border:1px solid var(--line);cursor:pointer}.chip.on{background:var(--ink);color:var(--bg)}
.botrow{display:flex;align-items:center;gap:8px}.botrow b{font-family:var(--head);font-size:30px;min-width:22px;text-align:center}.arrow.sm{width:40px;height:40px;font-size:24px}
#endBtns{display:flex;gap:10px;margin-top:8px}#quit{display:none;z-index:8;position:fixed;top:calc(8px + env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));pointer-events:auto;font-family:var(--head);font-size:18px;letter-spacing:.06em;background:var(--panel);color:var(--ink);border:1px solid var(--line);padding:4px 12px;cursor:pointer}''')
R('<div id="endMsg" class="lbl" style="margin-top:10px">Look at the big screen!</div>','<div id="endMsg" class="lbl" style="margin-top:10px"></div><div id="endBtns"><button class="btn" id="again">PLAY AGAIN</button><button class="btn ghost" id="back">LOBBY</button></div>')
R('<div id="dead" class="hidden">','<button id="quit">END</button>\n<div id="dead" class="hidden">')
R("$('endMsg').textContent=r.mvp===S.n?'★ YOU ARE THE MVP ★':'Look at the big screen!';","$('endMsg').textContent=r.mvp===S.n?'★ YOU ARE THE MVP ★':'MVP: '+((r.stats.find(x=>x.n===r.mvp)||{}).name||'—');")
R("function applyCfg(cfg){if(!cfg)return;","function applyCfg(cfg){if(!cfg)return;$('pModes').innerHTML=cfg.modes.map(m=>'<button class=\"chip'+(m.id===cfg.mode?' on':'')+'\" data-mode=\"'+m.id+'\">'+m.name.toUpperCase()+'</button>').join('');$('pMaps').innerHTML=cfg.maps.map(m=>'<button class=\"chip'+(m.id===cfg.map?' on':'')+'\" data-map=\"'+m.id+'\">'+m.name.toUpperCase()+'</button>').join('');")
R("function updateLobbyUI(){","function updateLobbyUI(){$('nA').textContent=S.roster.filter(p=>p.bot&&p.team==='A').length;$('nB').textContent=S.roster.filter(p=>p.bot&&p.team==='B').length;")
R("$('prev').onclick=","""document.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{const [t,op]=[b.dataset.b[0],b.dataset.b[1]];socket.emit('host:bot',op==='+'?{add:true,team:t}:{team:t});});
$('go').onclick=()=>{ac();socket.emit('host:start');};
$('pModes').onclick=e=>{const b=e.target.closest('[data-mode]');if(b)socket.emit('host:config',{mode:b.dataset.mode});};$('pMaps').onclick=e=>{const b=e.target.closest('[data-map]');if(b)socket.emit('host:config',{map:b.dataset.map});};
$('swap').onclick=()=>socket.emit('host:team',{n:S.n});$('again').onclick=()=>socket.emit('host:start');$('back').onclick=()=>socket.emit('host:lobby');
$('quit').onclick=()=>{try{document.exitPointerLock&&document.exitPointerLock();}catch(e){}socket.emit('host:end');};
$('prev').onclick=""")
R("setLobbyWizard(S.skin,S.team);applyCfg(res.cfg);syncRoster(res.players);show('join',false);","setLobbyWizard(S.skin,S.team);applyCfg(res.cfg);syncRoster(res.players);show('join',false);if(!S.botsSeeded){S.botsSeeded=1;['A','A','B','B','B'].forEach(t=>socket.emit('host:bot',{add:true,team:t}));}")
R("ctrl.addEventListener('mousedown',e=>{if(e.button===2){setZoom(true);return;}if(e.button===0){if(document.pointerLockElement!==ctrl){ctrl.requestPointerLock&&ctrl.requestPointerLock();}IN.fire=true;tryCast();}});",
  "ctrl.addEventListener('mousedown',e=>{if(e.button===2){setZoom(true);return;}IN.mouseDown=true;if(e.button===0){if(document.pointerLockElement!==ctrl){try{const p=ctrl.requestPointerLock&&ctrl.requestPointerLock();p&&p.catch&&p.catch(()=>{});}catch(err){}}IN.fire=true;tryCast();}});")
R("addEventListener('mouseup',e=>{if(e.button===2){setZoom(false);return;}if(IN.fireId===null)IN.fire=false;});","addEventListener('mouseup',e=>{if(e.button===2){setZoom(false);return;}IN.mouseDown=false;if(IN.fireId===null)IN.fire=false;});")
R("addEventListener('mousemove',e=>{if(document.pointerLockElement===ctrl)look(e.movementX,e.movementY,true);});","addEventListener('mousemove',e=>{if(document.pointerLockElement===ctrl||(IN.mouseDown&&S.phase==='match'))look(e.movementX,e.movementY,true);});")
R("    if(IN.fire||IN.holdFire)tryCast();","    if(IN.fire||IN.holdFire)tryCast();if(IN.keys.ArrowLeft)S.yawT=(S.yawT??S.yaw)+2.4*dt;if(IN.keys.ArrowRight)S.yawT=(S.yawT??S.yaw)-2.4*dt;")
R("const ENT=new Map(); // n -> entity","const ENT=new Map(); // n -> entity\nwindow.__nbg={S,ENT,get BEAMS(){return BEAMS},get camera(){return camera},get AST(){return AST}};")
open(P('public','practice.html'),'w').write(s)
# artifact copy: three.js and fonts from CDNs, assets beside the page
art=s.replace('<link rel="stylesheet" href="vendor/fonts.css">','<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Bebas+Neue&display=swap">')
art=art.replace('{"imports":{"three":"./vendor/three/three.module.min.js","three/addons/":"./vendor/three/addons/"}}','{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/"}}')
assert 'jsdelivr' in art and 'googleapis' in art
art=art.replace('<script src="shared/arena.js"></script>','<script>window.NBG_PROPS_JS=1</script>\n<script src="shared/arena.js"></script>')
os.makedirs(P('artifact','assets'),exist_ok=True)
import base64,glob,json
props={}
for f in sorted(glob.glob(P('public','assets','*','*.glb'))):
    key=os.path.relpath(f,P('public','assets'))[:-4].replace(os.sep,'/')
    props[key]=base64.b64encode(open(f,'rb').read()).decode()
open(P('artifact','assets','props.js'),'w').write('// KayKit (Kay Lousberg, CC0) + Kenney (CC0) props as base64 GLB\nwindow.NXP='+json.dumps(props)+';\n')
os.makedirs(P('artifact'),exist_ok=True)
open(P('artifact','index.html'),'w').write(art)
print('practice built')
