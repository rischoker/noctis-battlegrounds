// Shared 3D kit: Noctis (the cat) and the auto-rigged wizards from "Noctis and the Lost Spell".
// © 2026 Leonardo Pérez Espinosa (Rischoker Arcade). Asset credits in README.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const EASE={io:t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,out:t=>1-Math.pow(1-t,3),in:t=>t*t*t,lin:t=>t,snap:t=>1-Math.pow(1-t,5)};
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const C=h=>new THREE.Color(h);
const loadScript=src=>new Promise((r,j)=>{if(document.querySelector(`script[data-k="${src}"]`))return r();const s=document.createElement('script');s.src=src;s.dataset.k=src;s.onload=r;s.onerror=j;document.head.appendChild(s);});

/* ---------- medals: earned with experience, kept on each phone; shown as a small badge next to the name ---------- */
export const MEDALS=[
  {name:'Initiate',xp:0,col:'#7d8894',gem:'#c9d1da'},{name:'Bronze',xp:600,col:'#a8682e',gem:'#f0a868'},
  {name:'Silver',xp:1800,col:'#8f9bab',gem:'#f2f6fa'},{name:'Gold',xp:4000,col:'#c9961a',gem:'#ffe27a'},
  {name:'Platinum',xp:7500,col:'#8f88c8',gem:'#e4e0ff'},{name:'Sapphire',xp:12500,col:'#2a5fd0',gem:'#a8c9ff'},
  {name:'Amethyst',xp:20000,col:'#7a3fd0',gem:'#e6c2ff'},{name:'Mythic',xp:32000,col:'#d8323f',gem:'#ffd36b'}];
export const medalOf=xp=>{let i=0;MEDALS.forEach((m,k)=>{if(xp>=m.xp)i=k;});return i;};
// medal emblems (drawn for the game, cut out in img/medals/0..7.webp); the old vector hexagon stays as a fallback
const MEDAL_URL=i=>new URL('../img/medals/'+i+'.webp',import.meta.url).href;
const MEDAL_IMG=MEDALS.map((_,i)=>{if(typeof Image==='undefined')return null;const im=new Image();im.decoding='async';im.src=MEDAL_URL(i);return im;});
export function medalSVG(tier,size=22){const M=MEDALS[tier]||MEDALS[0];return `<img class="medal" src="${MEDAL_URL(MEDALS[tier]?tier:0)}" width="${size}" height="${size}" alt="${M.name} medal" style="object-fit:contain;vertical-align:middle">`;}
export function medalSVGVector(tier,size=22){const M=MEDALS[tier]||MEDALS[0];const pts=[...Array(6)].map((_,i)=>{const a=Math.PI/3*i-Math.PI/2;return (12+10*Math.cos(a)).toFixed(1)+','+(12+10*Math.sin(a)).toFixed(1);}).join(' ');
  const wings=tier>=5?`<path d="M2 9 L-3 6 L0 12 L-3 18 L2 15Z M22 9 L27 6 L24 12 L27 18 L22 15Z" fill="${M.gem}" opacity=".85"/>`:'';
  const pips=tier>=3?[...Array(Math.min(3,tier-2))].map((_,i)=>`<circle cx="${12+(i-(Math.min(3,tier-2)-1)/2)*4}" cy="19.2" r="1.3" fill="#fff"/>`).join(''):'';
  return `<svg class="medal" width="${size}" height="${size}" viewBox="-4 0 32 24" aria-label="${M.name} medal"><polygon points="${pts}" fill="${M.col}" stroke="#0f1923" stroke-width="1.6"/>${wings}<path d="M12 5.5 L16.5 11 L12 16.5 L7.5 11Z" fill="${M.gem}"/>${pips}</svg>`;}
export function drawMedal(g,x,y,r,tier){const im=MEDAL_IMG[tier]||MEDAL_IMG[0];if(im&&im.complete&&im.naturalWidth){g.drawImage(im,x-r*1.25,y-r*1.25,r*2.5,r*2.5);return;}const M=MEDALS[tier]||MEDALS[0];g.save();g.translate(x,y);g.beginPath();for(let i=0;i<6;i++){const a=Math.PI/3*i-Math.PI/2;g[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a));}g.closePath();
  g.fillStyle=M.col;g.fill();g.lineWidth=r*.16;g.strokeStyle='#0f1923';g.stroke();g.beginPath();g.moveTo(0,-r*.6);g.lineTo(r*.45,-r*.05);g.lineTo(0,r*.5);g.lineTo(-r*.45,-r*.05);g.closePath();g.fillStyle=M.gem;g.fill();g.restore();}

export async function loadKit(opts={},onProg=()=>{}){
  const WIZ=!!opts.wizard; // the old wizard model is only loaded on request (saves ~170 KB per phone)
  const files=[...(WIZ?['a_wizard.js','a_staffs.js']:[]),'a_ual.js','a_chibi.js',...(opts.cat?['a_cat.js']:[])];
  const CHT=['skin','face','eyes','hair_short','hair_messy','hair_bob','mage_body','mage_cloak','mage_hat','mage_staff','monk_body','monk_cloak','monk_hat','monk_boots','monk_staff','necro_body','necro_hat','necro_staff'];
  const texs=[...(WIZ?['wiz0','wiz1','wiz2']:[]),...(opts.cat?['cat_book','cat_staff','magic_ring']:[])];
  const total=files.length+texs.length+CHT.length+(opts.cat?1:0)+2;let done=0;const prog=()=>onProg(++done/total);
  await Promise.all(files.map(f=>loadScript(f).then(prog)));
  const loader=new GLTFLoader();const tl=new THREE.TextureLoader();
  const b64buf=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer;};
  const glb=n=>loader.parseAsync(b64buf(window.NX[n]),'').then(g=>{prog();return g;});
  const tex=(u,srgb=true)=>new Promise((r,j)=>tl.load(u,t=>{t.flipY=false;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;prog();r(t);},undefined,j));
  const TX={};
  await Promise.all(texs.map(n=>tex(n+'.webp').then(t=>TX[n]=t)));
  const CTX={};await Promise.all(CHT.map(n=>tex('chibi/'+n+'.webp').then(t=>{t.flipY=true;t.needsUpdate=true;CTX[n]=t;})));
  TX.catBook=TX.cat_book;TX.catStaff=TX.cat_staff;TX.ring=TX.magic_ring;if(TX.ring)TX.ring.flipY=true,TX.ring.needsUpdate=true;
  if(opts.cat)TX.catImg=await new Promise((r,j)=>{const i=new Image();i.onload=()=>{prog();r(i);};i.onerror=j;i.src='cat_map1.webp';});
  const [G_WIZ,G_STAFF]=WIZ?await Promise.all(['wizard','staffs'].map(glb)):[null,null];
  const G_CAT=opts.cat?await glb('cat'):null;
/* glTF → world-space float geometry (so we can deform on the CPU) */
function bakeMeshes(scene){scene.updateMatrixWorld(true);const out={};
  scene.traverse(o=>{if(!o.isMesh)return;const g=new THREE.BufferGeometry();
    for(const n of ['position','normal','uv']){const a=o.geometry.attributes[n];if(!a)continue;const it=a.itemSize,arr=new Float32Array(a.count*it);
      for(let i=0;i<a.count;i++){arr[i*it]=a.getX(i);if(it>1)arr[i*it+1]=a.getY(i);if(it>2)arr[i*it+2]=a.getZ(i);}g.setAttribute(n,new THREE.BufferAttribute(arr,it));}
    if(o.geometry.index)g.setIndex(o.geometry.index.clone());g.applyMatrix4(o.matrixWorld);
    if(g.attributes.normal){const nn=g.attributes.normal,v=V();for(let i=0;i<nn.count;i++){v.fromBufferAttribute(nn,i).normalize();nn.setXYZ(i,v.x,v.y,v.z);}}
    let name=o.name;if(!/model_\d+/.test(name)&&o.parent)name=o.parent.name;const m=name.match(/model_(\d+)/);out[m?m[1]:String(Object.keys(out).length)]=g;});
  return out;}

/* ---------- shared fx textures ---------- */
function radial(stops,S=64){const c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d');const gr=g.createRadialGradient(S/2,S/2,0,S/2,S/2,S/2);
  stops.forEach(([o,col])=>gr.addColorStop(o,col));g.fillStyle=gr;g.fillRect(0,0,S,S);return new THREE.CanvasTexture(c);}
const TEX_GLOW=radial([[0,'#fff'],[.25,'rgba(255,255,255,.45)'],[1,'rgba(255,255,255,0)']]);
const TEX_SMOKE=radial([[0,'rgba(255,255,255,.55)'],[.5,'rgba(255,255,255,.2)'],[1,'rgba(255,255,255,0)']]);
function starTex(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.translate(32,32);
  const gr=g.createRadialGradient(0,0,0,0,0,30);gr.addColorStop(0,'#fff');gr.addColorStop(.3,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.beginPath();for(let i=0;i<8;i++){const r=i%2?7:30,a=i*Math.PI/4;g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.fill();return new THREE.CanvasTexture(c);}
const TEX_STAR=starTex();
const kit={};
if(opts.cat){
/* =========================================================
   NOCTIS (the cat) — region rig from the "Gato Mago" lab
   ========================================================= */
const EYE={cx:981,cy:47,rx:25,ry:29};
function makeEyeVariants(img){
  const W=img.width,H=img.height,sx=W/1024,sy=H/1024;const base=document.createElement('canvas');base.width=W;base.height=H;const bg=base.getContext('2d');bg.drawImage(img,0,0);
  const cx=EYE.cx*sx,cy=EYE.cy*sy,rx=EYE.rx*sx,ry=EYE.ry*sy;const data=bg.getImageData(0,0,W,H).data;
  const px=(x,y)=>{x=clamp(x|0,0,W-1);y=clamp(y|0,0,H-1);const i=(y*W+x)*4;return [data[i],data[i+1],data[i+2]];};
  function lidFill(ctx,cover){const id=ctx.getImageData(0,0,W,H),d=id.data;const R=1.35;
    for(let y=Math.floor(cy-ry*R);y<=cy+ry*R;y++)for(let x=Math.floor(cx-rx*R);x<=cx+rx*R;x++){const nx=(x-cx)/rx,ny=(y-cy)/ry,r=Math.hypot(nx,ny);if(r>R)continue;
      let m=cover(nx,ny);if(m<=0)continue;m*=Math.min(1,(R-r)/.3);const L=px(cx-rx*R-2,y),Rr=px(cx+rx*R+2,y),T=px(x,cy-ry*R-2),B=px(x,cy+ry*R+2);const tx=(nx+R)/(2*R),ty=(ny+R)/(2*R);const i=(y*W+x)*4;
      for(let k=0;k<3;k++){const c=(L[k]*(1-tx)+Rr[k]*tx)*.5+(T[k]*(1-ty)+B[k]*ty)*.5;d[i+k]=d[i+k]*(1-m)+c*m;}}ctx.putImageData(id,0,0);}
  function variant(fn){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.drawImage(base,0,0);fn(g);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=4;return t;}
  const line=(g,w=3.2)=>{g.strokeStyle='#160c22';g.lineWidth=w*sx;g.lineCap='round';};const Vv={};
  Vv.open=variant(()=>{});
  Vv.closed=variant(g=>{lidFill(g,()=>1);line(g);g.beginPath();g.ellipse(cx,cy-ry*.25,rx*.95,ry*.55,0,Math.PI*.12,Math.PI*.88);g.stroke();});
  Vv.half=variant(g=>{lidFill(g,(nx,ny)=>ny<.05?1:Math.max(0,1-(ny-.05)*8));line(g,2.6);g.beginPath();g.moveTo(cx-rx*1.05,cy+ry*.05);g.quadraticCurveTo(cx,cy+ry*.18,cx+rx*1.05,cy+ry*.05);g.stroke();});
  Vv.angry=variant(g=>{lidFill(g,(nx,ny)=>clamp((-.15+nx*.55-ny)*4,0,1));line(g,3.6);g.beginPath();g.moveTo(cx-rx*1.1,cy-ry*.75);g.lineTo(cx+rx*1.05,cy-ry*.05);g.stroke();});
  Vv.happy=variant(g=>{lidFill(g,()=>1);line(g,3.6);g.beginPath();g.ellipse(cx,cy+ry*.35,rx*.9,ry*.6,0,Math.PI*1.1,Math.PI*1.9);g.stroke();});
  Vv.surprised=variant(g=>{g.save();g.beginPath();g.ellipse(cx,cy,rx*.8,ry*.85,0,0,Math.PI*2);g.clip();g.fillStyle='#fff6ee';g.fillRect(cx-rx,cy-ry,rx*2,ry*2);
    g.fillStyle='#3a0a0a';g.beginPath();g.ellipse(cx+rx*.05,cy+ry*.05,rx*.24,ry*.28,0,0,Math.PI*2);g.fill();g.restore();g.strokeStyle='#160c22';g.lineWidth=2.5*sx;g.beginPath();g.ellipse(cx,cy,rx*.8,ry*.85,0,0,Math.PI*2);g.stroke();});
  Vv.glow=variant(g=>{g.save();g.beginPath();g.ellipse(cx,cy,rx*.72,ry*.78,0,0,Math.PI*2);g.clip();const gr=g.createRadialGradient(cx,cy,0,cx,cy,ry);gr.addColorStop(0,'#fff');gr.addColorStop(.35,'#bff8ff');gr.addColorStop(1,'#25b7ff');g.fillStyle=gr;g.fillRect(cx-rx,cy-ry,rx*2,ry*2);g.restore();});
  return Vv;}
const CAT_EYES=makeEyeVariants(TX.catImg);
const CAT_RAW=bakeMeshes(G_CAT.scene); // keys '0'..'3' in node order: body, book, staff, island
function rotMat(ax,ay,az,m=new Float32Array(9)){const cx=Math.cos(ax),sx=Math.sin(ax),cy=Math.cos(ay),sy=Math.sin(ay),cz=Math.cos(az),sz=Math.sin(az);
  m[0]=cy*cz;m[1]=sx*sy*cz-cx*sz;m[2]=cx*sy*cz+sx*sz;m[3]=cy*sz;m[4]=sx*sy*sz+cx*cz;m[5]=cx*sy*sz-sx*cz;m[6]=-sy;m[7]=sx*cy;m[8]=cx*cy;return m;}
const _m=new Float32Array(9);
function rotate(pos,nor,i,pv,ax,ay,az,w){if(w<=.001)return;if(Math.abs(ax)+Math.abs(ay)+Math.abs(az)<1e-5)return;const m=rotMat(ax*w,ay*w,az*w,_m);const j=i*3;
  const x=pos[j]-pv.x,y=pos[j+1]-pv.y,z=pos[j+2]-pv.z;pos[j]=pv.x+m[0]*x+m[1]*y+m[2]*z;pos[j+1]=pv.y+m[3]*x+m[4]*y+m[5]*z;pos[j+2]=pv.z+m[6]*x+m[7]*y+m[8]*z;
  if(nor){const a=nor[j],b=nor[j+1],c=nor[j+2];nor[j]=m[0]*a+m[1]*b+m[2]*c;nor[j+1]=m[3]*a+m[4]*b+m[5]*c;nor[j+2]=m[6]*a+m[7]*b+m[8]*c;}}
function rotatePoint(v,pv,ax,ay,az){const m=rotMat(ax,ay,az,_m);const x=v.x-pv.x,y=v.y-pv.y,z=v.z-pv.z;v.set(pv.x+m[0]*x+m[1]*y+m[2]*z,pv.y+m[3]*x+m[4]*y+m[5]*z,pv.z+m[6]*x+m[7]*y+m[8]*z);return v;}
function capsuleW(p,a,b,r0,r1){const ab=b.clone().sub(a),t=clamp(p.clone().sub(a).dot(ab)/ab.lengthSq(),0,1);const d=p.distanceTo(a.clone().addScaledVector(ab,t));return {t,d,w:1-ss(r0,r1,d)};}
const CPIV={chest:V(0,2.05,.3),tip2:V(-.2,5.0,-.25),neck:V(0,3.2,.25),tip:V(-.15,4.55,-.15),tail:V(-.15,1.75,-.4),lSh:V(-.5,3,.35),lHand:V(-1.08,2.22,.35),rSh:V(.5,3.05,.45),rHand:V(1.12,2.78,.85),earL:V(-.62,4.45,.1),earR:V(.62,4.45,.1),bookTop:V(-.45,2.55,.75),
  lHip:V(-.36,1.55,.4),rHip:V(.36,1.55,.25),lAnk:V(-.4,.86,.48),rAnk:V(.42,.84,.02)};
// Noctis' feet (under the robe) for the extra leg/toe weights
const CFOOT={l:V(-.4,.82,.62),r:V(.42,.8,.16)};
function makeCat(){
  const lam=map=>new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide});
  const matBody=lam(CAT_EYES.open);const root=new THREE.Group();const inner=new THREE.Group();const FEET=V(0,.72,.3);inner.position.copy(FEET).multiplyScalar(-1);root.add(inner);
  const body=new THREE.Mesh(CAT_RAW['0'].clone(),matBody),book=new THREE.Mesh(CAT_RAW['1'].clone(),lam(TX.catBook)),staff=new THREE.Mesh(CAT_RAW['2'].clone(),lam(TX.catStaff));
  inner.add(body,book,staff);[body,book,staff].forEach(m=>m.castShadow=true);
  function rig(mesh,kind){const P=mesh.geometry.attributes.position,N=mesh.geometry.attributes.normal,n=P.count;const rest=Float32Array.from(P.array),restN=Float32Array.from(N.array);
    const W={tailM:new Float32Array(n),tailT:new Float32Array(n),lFore:new Float32Array(n),rFore:new Float32Array(n),chest:new Float32Array(n),tip2:new Float32Array(n),head:new Float32Array(n),tip:new Float32Array(n),tail:new Float32Array(n),lArm:new Float32Array(n),rArm:new Float32Array(n),earL:new Float32Array(n),earR:new Float32Array(n),breath:new Float32Array(n),book:new Float32Array(n)};const p=V();for(const k of ['lLeg','rLeg','lToe','rToe','lPaw','rPaw'])W[k]=new Float32Array(n);
    for(let i=0;i<n;i++){p.fromArray(rest,i*3);const {x,y,z}=p;
      if(kind==='body'){const tail=ss(-.42,-1.05,z)*(1-ss(3.4,3.8,y))*(1-ss(.6,.9,x));W.tail[i]=tail;
        if(tail<.5){W.head[i]=ss(3.08,3.45,y);W.tip[i]=ss(4.55,5.3,y)*(1-ss(.4,.6,Math.abs(x)));
          W.earL[i]=ss(4.35,4.8,y)*ss(.5,.72,-x)*(1-ss(.1,.3,-z));W.earR[i]=ss(4.35,4.8,y)*ss(.5,.72,x)*(1-ss(.1,.3,-z));
          const la=capsuleW(p,CPIV.lSh,CPIV.lHand,.26,.42);{const g=.16*ss(.55,.85,la.t);la.w=1-ss(.26+g,.42+g,la.d);}W.lArm[i]=la.w*ss(.02,.3,la.t)*(1-W.head[i]);const ra=capsuleW(p,CPIV.rSh,CPIV.rHand,.26,.42);{const g=.16*ss(.55,.85,ra.t);ra.w=1-ss(.26+g,.42+g,ra.d);}W.rArm[i]=ra.w*ss(.02,.3,ra.t)*(1-W.head[i]);
          W.lFore[i]=W.lArm[i]*ss(.48,.66,la.t);W.rFore[i]=W.rArm[i]*ss(.48,.66,ra.t);W.tip2[i]=ss(4.95,5.4,y)*(1-ss(.4,.6,Math.abs(x)));W.chest[i]=ss(1.85,2.55,y);
          W.breath[i]=ss(1.4,2.2,y)*(1-ss(3,3.4,y));
          W.lPaw[i]=W.lArm[i]*ss(.74,.95,la.t);W.rPaw[i]=W.rArm[i]*ss(.74,.95,ra.t);
          // legs hide under the robe: the lower robe follows each leg a little, the paws poke out at the hem
          const legW=(c,sx)=>(1-ss(1.0,1.55,y))*(1-ss(.16,.42,Math.abs(x-c.x)))*(1-ss(.35,.7,Math.abs(z-c.z)))*(sx*x>0?1:1-ss(0,.12,Math.abs(x)));
          W.lLeg[i]=legW(CFOOT.l,-1);W.rLeg[i]=legW(CFOOT.r,1);
          W.lToe[i]=(1-ss(.12,.3,p.distanceTo(CFOOT.l)))*(1-ss(.95,1.05,y));W.rToe[i]=(1-ss(.12,.3,p.distanceTo(CFOOT.r)))*(1-ss(.95,1.05,y));}}
      else{W.book[i]=1-ss(2.15,2.6,y);W.breath[i]=ss(1.4,2.2,y)*(1-ss(3,3.4,y));}}
    if(kind==='body'){ // tail chain: base → middle → tip, measured along the tail
      let L=0,far=V();for(let i=0;i<n;i++)if(W.tail[i]>.5){p.fromArray(rest,i*3);const d=p.distanceTo(CPIV.tail);if(d>L){L=d;far.copy(p);}}
      const dir=far.clone().sub(CPIV.tail);CPIV.tailMid=CPIV.tail.clone().addScaledVector(dir,.36);CPIV.tailTip=CPIV.tail.clone().addScaledVector(dir,.68);
      for(let i=0;i<n;i++)if(W.tail[i]>0){p.fromArray(rest,i*3);const t=p.distanceTo(CPIV.tail)/(L||1);W.tailM[i]=W.tail[i]*ss(.3,.44,t);W.tailT[i]=W.tail[i]*ss(.6,.76,t);}
      CPIV.lEl=CPIV.lSh.clone().lerp(CPIV.lHand,.55);CPIV.rEl=CPIV.rSh.clone().lerp(CPIV.rHand,.55);CPIV.lWr=CPIV.lSh.clone().lerp(CPIV.lHand,.86);CPIV.rWr=CPIV.rSh.clone().lerp(CPIV.rHand,.86);}
    return {P,N,rest,restN,W,n,mesh};}
  const rB=rig(body,'body'),rK=rig(book,'book');const sRest=Float32Array.from(staff.geometry.attributes.position.array),sRestN=Float32Array.from(staff.geometry.attributes.normal.array);
  const crystal=(()=>{let m=-1e9;for(let i=1;i<sRest.length;i+=3)m=Math.max(m,sRest[i]);const c=V();let k=0;for(let i=0;i<sRest.length;i+=3)if(sRest[i+1]>m-.45){c.x+=sRest[i];c.y+=sRest[i+1];c.z+=sRest[i+2];k++;}return c.multiplyScalar(1/k);})();
  const glowSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX_GLOW,color:0xffa04a,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));glowSprite.scale.setScalar(1.2);inner.add(glowSprite);
  const light=new THREE.PointLight(0xffa04a,0,6,1.6);inner.add(light);
  let act=null,T=0,blinkT=2,blink=0,curEye='open',talkT=0,idleT=6;
  const add=(a,b,k=1)=>{for(let i=0;i<a.length;i++)a[i]+=b[i]*k;};const env=(t,a,b,c,d)=>t<a?0:t<b?ss(a,b,t):t<c?1:t<d?1-ss(c,d,t):0;
  // Noctis moves with the calm of an old master: slow arcs, no hops, focused half-closed eyes while casting
  const ACT={
    cast:{dur:2.6,pose(t,S){const up=env(t,0,.7,1.8,2.6);add(S.rArm,[-1.15,.1,.45],up);add(S.lArm,[-.7,0,-.8],up*.8);add(S.head,[-.12,0,0],up);S.glow=Math.max(S.glow,up);S.aura=Math.max(S.aura,up);}},
    channel:{dur:Infinity,pose(t,S){const up=ss(0,1.4,t);add(S.rArm,[-1.05,.1,.4],up);add(S.lArm,[-1.0,.2,-.85],up);S.lArm[2]+=Math.sin(t*1.3)*.06*up;add(S.head,[-.08,0,0],up);
      S.glow=Math.max(S.glow,.55+Math.sin(t*2.2)*.25);S.aura=Math.max(S.aura,up);S.off[1]+=up*.55+Math.sin(t*1.4)*.06*up;S.tail[1]+=Math.sin(t*.9)*.2*up;}},
    nod:{dur:2.4,pose(t,S){const e=env(t,0,.6,1.5,2.4);add(S.head,[.32,0,0],e);add(S.lean,[.08,0,0],e);add(S.rArm,[-.5,0,.2],e);if(t>.5&&t<1.7)S.eye='happy';S.glow=Math.max(S.glow,e*.6);}},
    worried:{dur:2.4,pose(t,S){const e=env(t,0,.5,1.9,2.4);add(S.head,[-.1,.3,.08],e);add(S.lArm,[-1.0,.3,-.5],e);S.earL+=-.45*e;S.earR+=-.45*e;}},
    hit:{dur:1.8,pose(t,S){const k=t<.12?t/.12:Math.exp(-(t-.12)*3)*Math.cos((t-.12)*9);add(S.lean,[-.22,0,.08],k);if(t<.6)S.eye='closed';S.earL-=.4*Math.abs(k);S.earR-=.4*Math.abs(k);}},
    faint:{dur:Infinity,pose(t,S){const e=ss(0,1.4,t);S.eye='closed';add(S.lean,[0,0,1.2],EASE.io(e));S.off[1]-=.3*e;add(S.head,[.3,0,.2],e);}},
    think:{dur:2.8,pose(t,S){const e=env(t,0,.6,2.2,2.8);add(S.head,[-.1,.22,.2],e);add(S.lArm,[-1.4,.3,-.55],e);}},
    present:{dur:3.2,pose(t,S){const e=env(t,0,.7,2.4,3.2);add(S.lArm,[-.35,0,-1.25],e);add(S.lFore,[-.55,0,-.2],e);add(S.rArm,[-.45,0,.55],e);add(S.chest,[-.07,0,0],e);add(S.head,[.08,0,0],e);S.glow=Math.max(S.glow,e*.5);}},
    point:{dur:2.6,pose(t,S){const e=env(t,0,.45,1.9,2.6);add(S.rArm,[-1.45,.15,.25],e);add(S.rFore,[-.25,0,0],e);add(S.chest,[0,-.22,0],e);add(S.head,[-.05,.12,0],e);add(S.lArm,[.1,0,-.25],e);S.glow=Math.max(S.glow,e);}},
    triumph:{dur:3.4,pose(t,S){const e=env(t,0,.6,2.6,3.4);add(S.lArm,[-.55,0,-2.2],e);add(S.lFore,[-.5,0,0],e);add(S.rArm,[-.6,0,1.9],e);add(S.rFore,[-.4,0,0],e);add(S.chest,[-.12,Math.sin(t*3)*.08,0],e);add(S.head,[-.2,0,0],e);
      S.off[1]+=e*.35;if(t>.4&&t<2.8)S.eye='happy';S.glow=Math.max(S.glow,e);S.aura=Math.max(S.aura,e);}},
    laugh:{dur:2.4,pose(t,S){const e=env(t,0,.3,1.9,2.4);add(S.head,[-.18+Math.sin(t*16)*.05,0,0],e);add(S.chest,[-.06+Math.sin(t*16)*.04,0,0],e);add(S.lFore,[-.4,0,0],e);if(t<2)S.eye='happy';S.earL+=.2*e;S.earR+=.2*e;}},
    greet:{dur:2.8,pose(t,S){const e=env(t,0,.7,2.0,2.8);add(S.lArm,[-.5,0,-1.7],e);add(S.lPaw,[0,0,Math.sin(t*8)*.35],e);add(S.head,[.22,0,0],env(t,.9,1.3,1.8,2.4));add(S.lean,[.06,0,0],env(t,.9,1.3,1.8,2.4));S.glow=Math.max(S.glow,e*.5);}},
    // --- emotions and reactions (legs, paws and toes too) ---
    surprise:{dur:2.4,pose(t,S){const jolt=env(t,0,.12,.35,.7),e=env(t,0,.15,1.7,2.4);add(S.lean,[-.16,0,0],jolt);S.off[1]+=jolt*.28;add(S.lArm,[-.9,.2,-1.1],e);add(S.lFore,[-.7,0,0],e);add(S.lPaw,[-.5,0,-.4],e);
      add(S.rArm,[-.35,0,.35],e);add(S.rPaw,[0,0,-.3],e);add(S.head,[-.18,0,0],e);add(S.chest,[-.1,0,0],e);S.earL+=.45*e;S.earR+=.45*e;add(S.tail,[-.35,0,0],e);add(S.lLeg,[.25,0,-.1],jolt);add(S.rLeg,[.2,0,.1],jolt);
      if(t<1.9)S.eye='surprised';}},
    cheer:{dur:3.2,pose(t,S){const e=env(t,0,.35,2.6,3.2),b=Math.abs(Math.sin(t*7));add(S.lArm,[-.55,0,-1.15-Math.sin(t*7)*.12],e);add(S.lFore,[-.7,0,-.55-Math.sin(t*7)*.3],e);add(S.lPaw,[-.3,0,-.2],e);
      add(S.rArm,[-.6,0,.75+Math.sin(t*7)*.1],e);add(S.rPaw,[0,0,-.65],e);S.off[1]+=b*.16*e;S.squash=1-b*.04*e;add(S.head,[-.18+Math.sin(t*14)*.05,0,Math.sin(t*3.5)*.1],e);
      add(S.lLeg,[-.25*Math.max(0,Math.sin(t*7)),0,0],e);add(S.rLeg,[-.25*Math.max(0,-Math.sin(t*7)),0,0],e);S.earL+=.3*e;S.earR+=.3*e;add(S.tail,[-.2,Math.sin(t*10)*.4,0],e);
      S.glow=Math.max(S.glow,e*.7);if(t>.2&&t<2.9)S.eye='happy';}},
    sad:{dur:3.4,pose(t,S){const e=env(t,0,.9,2.6,3.4);add(S.head,[.42,0,.08],e);add(S.chest,[.14,0,0],e);add(S.lean,[.05,0,0],e);add(S.lArm,[.2,0,.18],e);add(S.rArm,[.15,0,-.12],e);add(S.lPaw,[.3,0,0],e);
      S.earL-=.7*e;S.earR-=.7*e;add(S.tail,[.35,0,0],e);add(S.tip,[.25,0,0],e);S.off[1]-=.06*e;if(t>.5&&t<3)S.eye='half';}},
    angry:{dur:2.8,pose(t,S){const e=env(t,0,.3,2.2,2.8),st=env(t,.15,.4,.45,.6);add(S.rLeg,[-.4,0,0],st);if(t>.55&&t<.75)S.squash=.94;add(S.lean,[.1,0,0],e);add(S.head,[-.06,0,0],e);
      add(S.lArm,[-.85,0,-.55],e);add(S.lFore,[-.8+Math.sin(t*22)*.12*(t>.6?1:0),0,0],e);add(S.lPaw,[-.4,0,0],e);add(S.chest,[.06,0,0],e);S.earL-=.55*e;S.earR-=.55*e;add(S.tail,[-.25,Math.sin(t*16)*.25,0],e);
      if(t<2.4)S.eye='angry';S.glow=Math.max(S.glow,e*.5);}},
    shrug:{dur:2.6,pose(t,S){const e=env(t,0,.45,1.8,2.6);add(S.lArm,[-.35,.3,-.8],e);add(S.lFore,[-.9,0,0],e);add(S.lPaw,[-.3,0,-.6],e);add(S.rArm,[-.2,0,.35],e);add(S.rPaw,[0,0,-.3],e);
      add(S.head,[0,0,.22],e);add(S.chest,[-.04,0,0],e);S.off[1]+=.05*e;S.earL+=.15*e;S.earR-=.2*e;if(t>.4&&t<2.2)S.eye='half';}},
    wave:{dur:3,pose(t,S){const e=env(t,0,.5,2.4,3);add(S.lArm,[-.45,0,-1.1],e);add(S.lFore,[-.35,0,-.75+Math.sin(t*9)*.35],e);add(S.lPaw,[0,0,Math.sin(t*9-.8)*.5],e);add(S.head,[.05,0,.15],e);
      add(S.chest,[0,0,-.05],e);add(S.tail,[0,Math.sin(t*6)*.3,0],e);if(t>.4&&t<2.6)S.eye='happy';}},
    dance:{dur:6,pose(t,S){const e=env(t,0,.5,5.4,6),w=Math.sin(t*4.2);add(S.lean,[0,0,w*.1],e);S.off[1]+=Math.abs(Math.cos(t*4.2))*.14*e;add(S.head,[Math.sin(t*8.4)*.08,0,-w*.12],e);
      add(S.lLeg,[-.3*Math.max(0,w),0,-.08],e);add(S.rLeg,[-.3*Math.max(0,-w),0,.08],e);add(S.lArm,[-.6,0,-1.4+w*.4],e);add(S.lFore,[-.6,0,0],e);add(S.lPaw,[0,0,w*.5],e);
      add(S.rArm,[-.7,0,.6-w*.25],e);add(S.rPaw,[.3,0,-.45+w*.2],e);add(S.rPaw,[0,t*2.5%(Math.PI*2)>Math.PI?w*.5:0,0],e);add(S.tail,[-.15,w*.5,0],e);S.earL+=w*.2*e;S.earR-=w*.2*e;if(t>.3&&t<5.6)S.eye='happy';S.glow=Math.max(S.glow,.4*e);}},
    // --- idle fidgets (played on their own when Noctis has nothing to say) ---
    look:{dur:4,pose(t,S){const e=env(t,0,.6,3.4,4);add(S.head,[0,Math.sin(t*1.6)*.45,0],e);add(S.chest,[0,Math.sin(t*1.6)*.12,0],e);S.earL+=Math.max(0,Math.sin(t*1.6))*.25*e;S.earR+=Math.max(0,-Math.sin(t*1.6))*.25*e;}},
    tap:{dur:3.4,pose(t,S){const e=env(t,0,.3,2.9,3.4);S.rToe-=Math.max(0,Math.sin(t*9))*.45*e;add(S.head,[Math.max(0,Math.sin(t*9))*.04,0,.06],e);add(S.lPaw,[0,0,Math.sin(t*4.5)*.2],e);if(t>.4&&t<3)S.eye='half';}},
    hatfix:{dur:3,pose(t,S){const e=env(t,0,.7,2.1,3),tug=env(t,.8,1.1,1.5,1.9);add(S.lArm,[-1.25,.2,-1.55],e);add(S.lFore,[-1.0,0,0],e);add(S.lPaw,[-.4,0,0],e);add(S.head,[-.05,0,.12],e);add(S.tip,[.15*tug,0,-.15*tug],1);add(S.tip2,[0,0,.2*tug],1);if(t>.9&&t<1.6)S.eye='closed';}},
    stretch:{dur:3.8,pose(t,S){const e=env(t,0,1.0,2.6,3.8);add(S.lArm,[-.15,0,-1.25],e);add(S.lFore,[0,0,-.35],e);add(S.lPaw,[0,0,-.4],e);add(S.rArm,[-.3,0,.6],e);add(S.rPaw,[0,0,-.5],e);add(S.head,[-.3,0,0],e);add(S.chest,[-.12,0,0],e);add(S.lean,[-.05,0,0],e);
      S.lToe-=.25*e;S.rToe-=.25*e;S.off[1]+=.08*e;add(S.tail,[-.4,0,0],e);S.earL-=.2*e;S.earR-=.2*e;if(t>.6&&t<3.2)S.eye='closed';}},
  };
  // energy aura (rune disc, orbiting rings, light column)
  const aura=new THREE.Group();root.add(aura);
  const auraDisc=new THREE.Mesh(new THREE.PlaneGeometry(7.5,7.5),new THREE.MeshBasicMaterial({map:TX.ring,color:0xbfeaff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));auraDisc.rotation.x=-Math.PI/2;auraDisc.position.y=.08;aura.add(auraDisc);
  const ringM=new THREE.MeshBasicMaterial({color:0x7fe9ff,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
  const ring1=new THREE.Mesh(new THREE.TorusGeometry(2.4,.035,6,64),ringM),ring2=new THREE.Mesh(new THREE.TorusGeometry(2.0,.03,6,64),ringM.clone());aura.add(ring1,ring2);
  const colM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:2,uniforms:{t:{value:0},k:{value:0}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float t;uniform float k;void main(){float s=sin(vUv.x*40.+vUv.y*6.-t*3.)*.5+.5;float a=(1.-vUv.y)*pow(s,3.)*.8+(1.-vUv.y)*.25;gl_FragColor=vec4(vec3(.35,.95,1.)*a*k,a*k);}`});
  const column=new THREE.Mesh(new THREE.CylinderGeometry(1.6,2.2,9,32,1,true),colM);column.position.y=4.5;aura.add(column);
  let auraK=0;  function base(){return {lLeg:[0,0,0],rLeg:[0,0,0],lToe:0,rToe:0,lPaw:[0,0,0],rPaw:[0,0,0],tailM:[0,0,0],tailT:[0,0,0],lFore:[0,0,0],rFore:[0,0,0],chest:[0,0,0],tip2:[0,0,0],head:[0,0,0],tip:[0,0,0],tail:[0,0,0],lArm:[0,0,0],rArm:[0,0,0],earL:0,earR:0,breath:0,book:[0,0],off:[0,0,0],lean:[0,0,0],squash:1,eye:'open',glow:0,aura:0};}
  function apply(S){
    {const r=rB,pos=r.P.array,nor=r.N.array;pos.set(r.rest);nor.set(r.restN);const W=r.W;
      for(let i=0;i<r.n;i++){const j=i*3;if(W.breath[i]>0){const k=1+S.breath*W.breath[i];pos[j]*=k;pos[j+2]=(pos[j+2]-.25)*k+.25;}
        // children first, then their parents (hat tip → hat → head → chest; forearm → arm → chest; tail tip → middle → base)
        rotate(pos,nor,i,CPIV.tip2,S.tip2[0],S.tip2[1],S.tip2[2],W.tip2[i]);
        rotate(pos,nor,i,CPIV.tip,S.tip[0],S.tip[1],S.tip[2],W.tip[i]);rotate(pos,nor,i,CPIV.earL,S.earL,0,S.earL*.4,W.earL[i]);rotate(pos,nor,i,CPIV.earR,S.earR,0,-S.earR*.4,W.earR[i]);
        rotate(pos,nor,i,CPIV.neck,S.head[0],S.head[1],S.head[2],W.head[i]);
        rotate(pos,nor,i,CPIV.lWr,S.lPaw[0],S.lPaw[1],S.lPaw[2],W.lPaw[i]);rotate(pos,nor,i,CPIV.lEl,S.lFore[0],S.lFore[1],S.lFore[2],W.lFore[i]);rotate(pos,nor,i,CPIV.lSh,S.lArm[0],S.lArm[1],S.lArm[2],W.lArm[i]);
        rotate(pos,nor,i,CPIV.rWr,S.rPaw[0],S.rPaw[1],S.rPaw[2],W.rPaw[i]);rotate(pos,nor,i,CPIV.rEl,S.rFore[0],S.rFore[1],S.rFore[2],W.rFore[i]);rotate(pos,nor,i,CPIV.rSh,S.rArm[0],S.rArm[1],S.rArm[2],W.rArm[i]);
        if(W.lLeg[i]+W.rLeg[i]+W.lToe[i]+W.rToe[i]>0){rotate(pos,nor,i,CPIV.lAnk,S.lToe,0,0,W.lToe[i]);rotate(pos,nor,i,CPIV.rAnk,S.rToe,0,0,W.rToe[i]);rotate(pos,nor,i,CPIV.lHip,S.lLeg[0],S.lLeg[1],S.lLeg[2],W.lLeg[i]);rotate(pos,nor,i,CPIV.rHip,S.rLeg[0],S.rLeg[1],S.rLeg[2],W.rLeg[i]);}
        rotate(pos,nor,i,CPIV.chest,S.chest[0],S.chest[1],S.chest[2],W.chest[i]);
        if(W.tail[i]>0){rotate(pos,nor,i,CPIV.tailTip,S.tailT[0],S.tailT[1],S.tailT[2],W.tailT[i]);rotate(pos,nor,i,CPIV.tailMid,S.tailM[0],S.tailM[1],S.tailM[2],W.tailM[i]);rotate(pos,nor,i,CPIV.tail,S.tail[0],S.tail[1],S.tail[2],W.tail[i]);}}
      r.P.needsUpdate=r.N.needsUpdate=true;}
    {const r=rK,pos=r.P.array,nor=r.N.array;pos.set(r.rest);nor.set(r.restN);const W=r.W;
      for(let i=0;i<r.n;i++){const j=i*3;if(W.breath[i]>0){const k=1+S.breath*W.breath[i];pos[j]*=k;pos[j+2]=(pos[j+2]-.25)*k+.25;}rotate(pos,nor,i,CPIV.bookTop,S.book[0],0,S.book[1],W.book[i]);rotate(pos,nor,i,CPIV.chest,S.chest[0]*.6,S.chest[1]*.6,S.chest[2]*.6,1);}
      r.P.needsUpdate=r.N.needsUpdate=true;}
    {const g=staff.geometry,pos=g.attributes.position.array,nor=g.attributes.normal.array;pos.set(sRest);nor.set(sRestN);const n=pos.length/3;for(let i=0;i<n;i++){rotate(pos,nor,i,CPIV.rWr,S.rPaw[0],S.rPaw[1],S.rPaw[2],1);rotate(pos,nor,i,CPIV.rEl,S.rFore[0],S.rFore[1],S.rFore[2],1);rotate(pos,nor,i,CPIV.rSh,S.rArm[0],S.rArm[1],S.rArm[2],1);rotate(pos,nor,i,CPIV.chest,S.chest[0],S.chest[1],S.chest[2],1);}g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true;}
    inner.position.set(-FEET.x+S.off[0],-FEET.y+S.off[1],-FEET.z+S.off[2]);
    root.children[0].rotation.set(0,0,0);
    rootPose.rotation.set(S.lean[0],S.lean[1],S.lean[2]);
  }
  // extra pivot for leaning (at feet)
  const rootPose=new THREE.Group();root.remove(inner);rootPose.add(inner);root.add(rootPose);
  const crystalWorld=(S,out=V())=>{out.copy(crystal);rotatePoint(out,CPIV.rWr,S.rPaw[0],S.rPaw[1],S.rPaw[2]);rotatePoint(out,CPIV.rEl,S.rFore[0],S.rFore[1],S.rFore[2]);rotatePoint(out,CPIV.rSh,S.rArm[0],S.rArm[1],S.rArm[2]);rotatePoint(out,CPIV.chest,S.chest[0],S.chest[1],S.chest[2]);inner.localToWorld(out);return out;};
  let lastS=base();
  return {root,
    play(n){act={n,a:ACT[n],t:0};},stop(){act=null;},
    talk(sec){talkT=sec;},
    get acting(){return act&&act.n;},
    crystal:()=>crystalWorld(lastS),
    head:()=>{const v=V(0,5,.3);inner.localToWorld(v);return v;},
    update(dt){T+=dt;const S=base();
      if(act){act.t+=dt;act.a.pose(act.t,S);if(act.t>=act.a.dur)act=null;}
      // idle fidgets every 7-13 s when he is quiet (look around, tap a toe, fix the hat, stretch)
      if(act||talkT>0)idleT=Math.max(idleT,4);else if((idleT-=dt)<0&&this.fidget!==false){idleT=7+Math.random()*6;const F=['look','tap','hatfix','look','stretch','tap'];const n=F[Math.floor(Math.random()*F.length)];act={n,a:ACT[n],t:0};}
      // always alive: weight shifts from paw to paw, the free paw and the toes never fully still
      {const sh=Math.sin(T*.42);S.lean[2]+=sh*.025;S.lLeg[0]+=Math.max(0,sh)*-.06;S.rLeg[0]+=Math.max(0,-sh)*-.06;S.lLeg[2]+=sh*.03;S.rLeg[2]+=sh*.03;
        S.lPaw[0]+=Math.sin(T*.9+1)*.08;S.lPaw[2]+=Math.sin(T*.63)*.1;S.rPaw[2]+=Math.sin(T*.71+2)*.05;S.lArm[0]+=Math.sin(T*.5)*.04;S.lFore[0]+=Math.sin(T*.77)*.06;S.off[1]+=(1-S.squash)*-.6;}
      S.off[1]+=(this.hover||0)+Math.sin(T*1.2)*.08*(this.hover?1:0);
      if(talkT>0){talkT-=dt;S.head[0]+=Math.sin(T*13)*.05;S.head[2]+=Math.sin(T*7)*.04;S.earL+=Math.sin(T*9)*.08;
        // talking with the paws: forearm beats and a little chest turn
        S.lFore[0]+=(Math.sin(T*3.1)*.22-.15);S.lArm[2]+=-.18+Math.sin(T*1.7)*.1;S.chest[1]+=Math.sin(T*1.1)*.07;S.rFore[0]+=Math.sin(T*2.3+1)*.06;}
      // follow-through: the tail ripples base→tip, the hat tip lags behind the head, the chest breathes and sways
      S.tailM[1]+=Math.sin(T*1.4-.9)*.34;S.tailT[1]+=Math.sin(T*1.4-1.8)*.5;S.tailT[0]+=Math.sin(T*1.1-1.4)*.16;
      S.tip2[2]+=Math.sin(T*1.3-1.5)*.2;S.tip2[0]+=Math.sin(T*.9-1.2)*.1;
      S.chest[1]+=Math.sin(T*.55)*.05;S.chest[0]+=Math.sin(T*2.1)*.012;S.rFore[0]+=Math.sin(T*.8)*.04;
      S.breath+=Math.sin(T*2.1)*.018;S.head[0]+=Math.sin(T*1.05)*.03;S.head[2]+=Math.sin(T*.7)*.05;S.head[1]+=Math.sin(T*.43)*.08;
      S.tip[2]+=Math.sin(T*1.3-.6)*.12;S.tail[1]+=Math.sin(T*1.4)*.32;S.tail[0]+=Math.sin(T*.9)*.08;S.book[0]+=Math.sin(T*1.6)*.04-S.off[1]*.25;
      blinkT-=dt;if(blinkT<0){blink=.09;blinkT=2.5+Math.random()*3.5;}if(blink>0){blink-=dt;if(S.eye==='open')S.eye='closed';}
      if(S.eye!==curEye){matBody.map=CAT_EYES[S.eye];curEye=S.eye;}
      apply(S);lastS=S;
      glowSprite.position.copy(crystal);rotatePoint(glowSprite.position,CPIV.rWr,S.rPaw[0],S.rPaw[1],S.rPaw[2]);rotatePoint(glowSprite.position,CPIV.rEl,S.rFore[0],S.rFore[1],S.rFore[2]);rotatePoint(glowSprite.position,CPIV.rSh,S.rArm[0],S.rArm[1],S.rArm[2]);rotatePoint(glowSprite.position,CPIV.chest,S.chest[0],S.chest[1],S.chest[2]);glowSprite.material.opacity=.35+S.glow*.65;glowSprite.scale.setScalar(1+S.glow*1.6);
      light.position.copy(glowSprite.position);light.intensity=1+S.glow*6;
      S.aura=Math.max(S.aura,this.auraHold||0);auraK+=(S.aura-auraK)*Math.min(1,dt*1.5);auraDisc.material.opacity=auraK*.85;auraDisc.rotation.z+=dt*.25;ring1.material.opacity=ring2.material.opacity=auraK*.8;
      ring1.position.y=2.2+Math.sin(T*.8)*.6;ring2.position.y=3.4+Math.sin(T*.8+2)*.5;ring1.rotation.set(Math.PI/2+Math.sin(T*.6)*.25,0,T*.5);ring2.rotation.set(Math.PI/2+Math.cos(T*.5)*.3,0,-T*.7);
      colM.uniforms.t.value=T;colM.uniforms.k.value=auraK*.55;
      if(this.emit&&auraK>.05){for(let i=0;i<2;i++){if(Math.random()>auraK)continue;const a=Math.random()*6.28,r=1.2+Math.random()*1.6;const v=V(Math.cos(a)*r,.2,Math.sin(a)*r);root.localToWorld(v);
        this.emit({x:v.x,y:v.y,z:v.z,vx:0,vy:1.2+Math.random()*1.4,vz:0,life:1.6,size:.14+Math.random()*.1,color:C(Math.random()<.6?0x7fe9ff:0xffd27a),drag:1,spin:1});}}}};
}
kit.makeCat=makeCat;}
const WIZ_RAW=WIZ?(bakeMeshes(G_WIZ.scene)['0']||Object.values(bakeMeshes(G_WIZ.scene))[0]):null;
function hueShift(t,center,width,shift,satMul=1,lightMul=1){const im=t.image;const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
  const id=g.getImageData(0,0,c.width,c.height),d=id.data;
  for(let i=0;i<d.length;i+=4){const r=d[i]/255,gg=d[i+1]/255,b=d[i+2]/255;const mx=Math.max(r,gg,b),mn=Math.min(r,gg,b),l=(mx+mn)/2,dl=mx-mn;if(dl<.12)continue;
    const sat=dl/(1-Math.abs(2*l-1));let h=mx===r?((gg-b)/dl)%6:mx===gg?(b-r)/dl+2:(r-gg)/dl+4;h*=60;if(h<0)h+=360;
    let dh=Math.abs(h-center);dh=Math.min(dh,360-dh);if(dh>width||sat<.3)continue;
    const k=1-ss(width*.7,width,dh);const nh=(h+shift*k+360)%360,ns=clamp(sat*(1+(satMul-1)*k),0,1),nl=clamp(l*(1+(lightMul-1)*k),0,1);
    const C2=(1-Math.abs(2*nl-1))*ns,X=C2*(1-Math.abs((nh/60)%2-1)),m=nl-C2/2;const sct=Math.floor(nh/60);
    const [rr,g2,bb]=sct===0?[C2,X,0]:sct===1?[X,C2,0]:sct===2?[0,C2,X]:sct===3?[0,X,C2]:sct===4?[X,0,C2]:[C2,0,X];
    d[i]=(rr+m)*255;d[i+1]=(g2+m)*255;d[i+2]=(bb+m)*255;}
  g.putImageData(id,0,0);const out=new THREE.CanvasTexture(c);out.flipY=false;out.colorSpace=THREE.SRGBColorSpace;return out;}
const SKINS=[
  {name:'Emerald',tex:TX.wiz0,color:'#2fbf5a',spell:'nature',spellName:'Thorn Bolt'},{name:'Crimson',tex:TX.wiz1,color:'#d8333f',spell:'fire',spellName:'Pyroblast'},{name:'Violet',tex:TX.wiz2,color:'#6a4cff',spell:'arcane',spellName:'Arcane Missiles'},
  {name:'Azure',tex:WIZ&&hueShift(TX.wiz0,130,45,72,1.05,1.05),color:'#2aa8e0',spell:'ice',spellName:'Ice Lance'},{name:'Amber',tex:WIZ&&hueShift(TX.wiz2,255,40,150,1.1,1.25),color:'#f0a020',spell:'lightning',spellName:'Chain Lightning'},{name:'Rose',tex:WIZ&&hueShift(TX.wiz2,255,40,65,1.0,1.2),color:'#e04aa8',spell:'star',spellName:'Starfall'}];
/* ---------- auto-rig: Quaternius UAL skeleton fitted to the chibi wizard ---------- */
const UAL=window.NX.ual;
const LAND={pelvis:[0,.5,0],spine_01:[0,.62,0],spine_02:[0,.77,0],spine_03:[0,.92,0],neck_01:[0,1.07,0],Head:[0,1.15,0],
  clavicle_l:[.07,1.02,0],upperarm_l:[.3,1.03,0],lowerarm_l:[.45,.8,.03],hand_l:[.58,.6,.06],
  clavicle_r:[-.07,1.02,0],upperarm_r:[-.3,1.03,0],lowerarm_r:[-.45,.8,.03],hand_r:[-.58,.6,.06],
  thigh_l:[.14,.46,0],calf_l:[.15,.26,0],foot_l:[.15,.08,0],ball_l:[.15,.02,.13],
  thigh_r:[-.14,.46,0],calf_r:[-.15,.26,0],foot_r:[-.15,.08,0],ball_r:[-.15,.02,.13]};
const AIM={upperarm_l:'lowerarm_l',lowerarm_l:'hand_l',upperarm_r:'lowerarm_r',lowerarm_r:'hand_r',thigh_l:'calf_l',calf_l:'foot_l',thigh_r:'calf_r',calf_r:'foot_r',
  pelvis:'spine_01',spine_01:'spine_02',spine_02:'spine_03',spine_03:'neck_01',neck_01:'Head'};
function buildSkeleton(){const bones={},list=[];
  for(const s of UAL.skel){const b=new THREE.Bone();b.name=s.n;b.position.fromArray(s.t);b.quaternion.fromArray(s.r);bones[s.n]=b;list.push(b);if(s.p)bones[s.p].add(b);}
  // two extra bones for capes (chibi heroes): one at the back of the neck, one half way down
  for(const [n,par] of [['cape_1','spine_03'],['cape_2','cape_1']]){const b=new THREE.Bone();b.name=n;bones[n]=b;list.push(b);bones[par].add(b);}
  return {bones,list,root:bones.root};}
const RIG=!WIZ?null:(()=>{
  const {bones,list,root}=buildSkeleton();root.updateMatrixWorld(true);
  const Wq=new THREE.Quaternion(),Pq=new THREE.Quaternion(),sw=new THREE.Quaternion();
  for(const b of list){const L=LAND[b.name];if(!L||!b.parent||b.name==='root')continue;
    b.parent.updateMatrixWorld(true);b.position.copy(b.parent.worldToLocal(V(...L)));b.updateMatrixWorld(true);
    const aim=AIM[b.name];if(aim&&LAND[aim]){b.getWorldQuaternion(Wq);const cur=V(0,1,0).applyQuaternion(Wq);const want=V(...LAND[aim]).sub(V(...L)).normalize();
      sw.setFromUnitVectors(cur,want);Wq.premultiply(sw);b.parent.getWorldQuaternion(Pq);b.quaternion.copy(Pq.invert().multiply(Wq));b.updateMatrixWorld(true);}
    if(b.name==='hand_l'||b.name==='hand_r'){const lo=bones[b.name.replace('hand','lowerarm')];lo.getWorldQuaternion(Wq);b.parent.getWorldQuaternion(Pq);b.quaternion.copy(Pq.invert().multiply(Wq));b.updateMatrixWorld(true);}}
  root.updateMatrixWorld(true);
  const pelvisK=bones.pelvis.position.length()/V(...UAL.skel.find(s=>s.n==='pelvis').t).length();
  // skin weights by body region
  const geo=WIZ_RAW.clone();const P=geo.attributes.position,n=P.count;const SI=new Uint16Array(n*4),SW=new Float32Array(n*4);const idx={};list.forEach((b,i)=>idx[b.name]=i);
  const seg=(p,a,b)=>{const A=V(...LAND[a]),B=V(...LAND[b]);const ab=B.clone().sub(A);return clamp(p.clone().sub(A).dot(ab)/ab.lengthSq(),0,1);};
  const p=V();
  for(let i=0;i<n;i++){p.fromBufferAttribute(P,i);const w={};const addw=(name,v)=>{if(v>0)w[name]=(w[name]||0)+v;};
    const side=p.x>=0?'l':'r';
    const torso=(k)=>{const y=p.y;const chain=[['pelvis',.5],['spine_01',.62],['spine_02',.77],['spine_03',.92],['neck_01',1.07],['Head',1.15]];
      if(y<=chain[0][1]){addw('pelvis',k);return;}for(let c=0;c<chain.length-1;c++){const [a,ya]=chain[c],[b,yb]=chain[c+1];if(y<=yb){const t=(y-ya)/(yb-ya);addw(a,k*(1-t));addw(b,k*t);return;}}addw('Head',k);};
    if(p.y>1.13){addw('Head',1);}
    else{const arm=ss(.22,.34,Math.abs(p.x))*(1-ss(1.06,1.2,p.y))*ss(.36,.46,p.y);
      const leg=(1-ss(.36,.46,p.y))*(1-arm);
      if(arm>0){const t=seg(p,'upperarm_'+side,'hand_'+side);const up=1-ss(.38,.55,t),lo=ss(.38,.55,t)*(1-ss(.78,.92,t)),ha=ss(.78,.92,t);
        addw('upperarm_'+side,arm*up);addw('lowerarm_'+side,arm*lo);addw('hand_'+side,arm*ha);}
      if(leg>0){const y=p.y;const th=ss(.12,.3,y),ca=(1-ss(.12,.3,y))*ss(.04,.12,y),fo=1-ss(.04,.12,y);const hip=ss(.34,.46,y);
        addw('pelvis',leg*hip);addw('thigh_'+side,leg*(1-hip)*th);addw('calf_'+side,leg*(1-hip)*ca);addw('foot_'+side,leg*(1-hip)*fo);}
      const rest=1-arm-leg;if(rest>0)torso(rest);}
    const top=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4);const sum=top.reduce((s,x)=>s+x[1],0)||1;
    top.forEach(([nm,v],k)=>{SI[i*4+k]=idx[nm];SW[i*4+k]=v/sum;});}
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(SI,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(SW,4));
  const bindPose=list.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));
  // animation clips (rotation tracks + scaled pelvis motion)
  const clips={};
  for(const [name,a] of Object.entries(UAL.anims)){const tracks=[];const times=Float32Array.from({length:a.n},(_,i)=>Math.min(a.d,i/UAL.fps));
    for(const [bn,kind,b64] of a.tr){const raw=Int16Array.from(new Int16Array(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer));
      if(kind==='q'){const nk=raw.length/4;const v=new Float32Array(nk*4);for(let k=0;k<v.length;k++)v[k]=raw[k]/32767;tracks.push(new THREE.QuaternionKeyframeTrack(bn+'.quaternion',nk===1?[0]:times,v));}
      else{const nk=raw.length/3;const v=new Float32Array(nk*3);for(let k=0;k<v.length;k++)v[k]=raw[k]/1000*pelvisK;tracks.push(new THREE.VectorKeyframeTrack(bn+'.position',nk===1?[0]:times,v));}}
    clips[name]=new THREE.AnimationClip(name,a.d,tracks);}
  return {geo,bindPose,clips};
})();
const STAFFS=!WIZ?{}:(()=>{const out={};G_STAFF.scene.updateMatrixWorld(true);G_STAFF.scene.traverse(o=>{if(o.isMesh){const g=new THREE.BufferGeometry();for(const n of ['position','normal','uv']){const at=o.geometry.attributes[n];if(!at)continue;const arr=new Float32Array(at.count*at.itemSize);for(let i=0;i<at.count;i++){const it=at.itemSize;arr[i*it]=at.getX(i);if(it>1)arr[i*it+1]=at.getY(i);if(it>2)arr[i*it+2]=at.getZ(i);}g.setAttribute(n,new THREE.BufferAttribute(arr,at.itemSize));}if(o.geometry.index)g.setIndex(o.geometry.index.clone());g.applyMatrix4(o.matrixWorld);g.computeBoundingBox();out[o.name.replace(/_\d+$/,'')||o.parent.name]={g,mat:new THREE.MeshLambertMaterial({map:o.material.map,color:0xffffff}),top:g.boundingBox.max.y};}});return out;})();
const STAFF_OF=['staff_B','staff_A','staff_B','staff_A','wand_A','staff_B'];
function makeWizard(skin){
  const {bones,list,root}=buildSkeleton();list.forEach((b,i)=>{b.position.copy(RIG.bindPose[i].p);b.quaternion.copy(RIG.bindPose[i].q);});
  const mat=new THREE.MeshLambertMaterial({map:SKINS[skin].tex,side:THREE.DoubleSide});
  const mesh=new THREE.SkinnedMesh(RIG.geo,mat);mesh.frustumCulled=false;mesh.castShadow=true;mesh.add(root);mesh.updateMatrixWorld(true);mesh.bind(new THREE.Skeleton(list));
  const sk=STAFFS[STAFF_OF[skin]]||Object.values(STAFFS)[0];
  return makeChar({skin,bones,list,mesh,mats:[mat],bindPose:RIG.bindPose,clips:RIG.clips,staff:sk,SL:1.25,headTilt:-.38,armSpread:.32,legK:1});
}
// everything a character does (animation layers, poses, staff, gem), shared by the wizards and the chibi heroes
function makeChar(K){
  const {skin,bones,list,mesh,mats}=K;const RIG={bindPose:K.bindPose,clips:K.clips};const LK=K.legK||1;
  const rootG=new THREE.Group();rootG.add(mesh);
  // staff: stays upright in the world, gripped by the right hand (no wild spinning with the wrist), with a glowing gem in the robe colour
  const sk=K.staff;
  const staffPivot=new THREE.Group();rootG.add(staffPivot);
  const SL=K.SL,sScale=SL/(sk.g.boundingBox.max.y-sk.g.boundingBox.min.y);
  const staff=new THREE.Mesh(sk.g,sk.mat);staff.castShadow=true;staff.scale.setScalar(sScale);staff.position.y=-sk.g.boundingBox.min.y*sScale-SL*.42;staffPivot.add(staff);
  const gemC=C(SKINS[skin].color).lerp(C(0xffffff),.35);
  const gem=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX_GLOW,color:gemC,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.8}));gem.scale.setScalar(.45);gem.position.y=SL*.58+.02;staffPivot.add(gem);
  const hv=V();let tilt=0;
  const mixer=new THREE.AnimationMixer(mesh);const A={};for(const [n,c] of Object.entries(RIG.clips))A[n]=mixer.clipAction(c);
  const once=['Spell_Simple_Shoot','Hit_Chest','Spell_Simple_Enter','Spell_Simple_Exit','Death01'];
  once.forEach(n=>{A[n].setLoop(THREE.LoopOnce,1);A[n].clampWhenFinished=true;});
  let cur=null,base='Idle_Loop',flash=0,dead=false;
  function to(name,fade=.2){const nx=A[name];if(cur===nx&&!once.includes(name))return;nx.reset().setEffectiveWeight(1).play();if(cur)cur.crossFadeTo(nx,fade,false);cur=nx;}
  mixer.addEventListener('finished',e=>{if(e.action===cur&&!dead)to(base,.25);});
  to('Idle_Loop',0);mixer.update(Math.random()*2);
  let glowK=0,glowT=0,cheerT=0;
  // procedural layers for the arena: run cycle synced to distance, jump tuck, staff swing, clean fall on death
  let poseName=null,poseK=0,poseT=0;
  let walkW=0,walkTarget=0,phase=0,airK=0,air=false,crouchK=0,crouchOn=false,castT=-1,castDir=1,dieT=-1,landT=0;
  const qL=new THREE.Quaternion(),UP=V(0,1,0),LAT=V(),FWD=V();
  const OVB=['thigh_l','thigh_r','calf_l','calf_r','upperarm_l','upperarm_r','lowerarm_r','spine_02','spine_03','Head'].map(n=>[bones[n],RIG.bindPose[list.indexOf(bones[n])].q]);
  function rotW(b,axis,a){if(!a)return;b.parent.getWorldQuaternion(qp);qa.copy(qp).multiply(b.quaternion);qr.setFromAxisAngle(axis,a);qa.premultiply(qr);b.quaternion.copy(qp.invert().multiply(qa));b.updateMatrixWorld(true);}
  const e3=t=>{t=clamp(t,0,1);return 1-Math.pow(1-t,3);};
  function overlays(dt){
    rootG.getWorldQuaternion(qL);LAT.set(1,0,0).applyQuaternion(qL);FWD.set(0,0,1).applyQuaternion(qL);UP.set(0,1,0).applyQuaternion(qL);
    walkW+=(walkTarget-walkW)*Math.min(1,dt*10);crouchK+=((crouchOn?1:0)-crouchK)*Math.min(1,dt*12);const ck=crouchK*(1-airK);airK+=((air?1:0)-airK)*Math.min(1,dt*14);
    const sw=Math.sin(phase),w=walkW*(1-airK);
    // legs: stride + knee bend; in the air: tucked
    rotW(bones.thigh_l,LAT,-sw*1.0*w*(1-ck*.5)-.75*airK-1.05*ck);rotW(bones.thigh_r,LAT,sw*1.0*w*(1-ck*.5)-.55*airK-.85*ck);
    rotW(bones.calf_l,LAT,Math.max(0,sw)*1.0*w+1.1*airK+1.5*ck);rotW(bones.calf_r,LAT,Math.max(0,-sw)*1.0*w+.9*airK+1.5*ck);
    rotW(bones.upperarm_l,LAT,sw*.55*w-.5*airK);
    // body: bob, forward lean, landing squash
    landT=Math.max(0,landT-dt*5);
    mesh.position.y=Math.abs(Math.cos(phase))*.07*LK*w*(1-ck)-.3*LK*ck;mesh.rotation.x=.14*w+.1*airK+.18*ck;mesh.scale.set(1+landT*.12,1-landT*.15,1+landT*.12);
    // staff swing (Hogwarts-style slash, alternating left→right / right→left)
    let twist=0,raise=0,point=0;
    if(castT>=0){castT+=dt;const T=castT/.42;
      if(T<.28){const k=e3(T/.28);twist=.55*k;raise=.5*k;point=-.35*k;}
      else if(T<.55){const k=e3((T-.28)/.27);twist=.55-1.25*k;raise=.5+.5*k;point=-.35+1.55*k;}
      else if(T<1){const k=e3((T-.55)/.45);twist=-.7*(1-k);raise=1*(1-k);point=1.2*(1-k);}
      else castT=-1;
      twist*=castDir;}
    rotW(bones.spine_02,UP,twist*.6);rotW(bones.spine_03,UP,twist*.4);
    rotW(bones.upperarm_r,LAT,-raise*1.1);rotW(bones.upperarm_r,UP,twist*.5);rotW(bones.lowerarm_r,LAT,-raise*.5);
    // held poses for the intro line-up and the victory screen
    {const want=poseName&&poseName!=='idle'?1:0;poseK+=(want-poseK)*Math.min(1,dt*5);poseT+=dt;const k=EASE.out(poseK),PT=poseT;
     if(poseK>.01&&poseName){const P=POSES[poseName]||POSES.ready;const r=P(PT);
       for(const [bn,ax,a] of r.b){const axis=ax==='x'?LAT:ax==='y'?UP:FWD;rotW(bones[bn],axis,a*k);}
       mesh.position.y+=(r.y||0)*(r.y<0?LK:1)*k;point+=(r.point||0)*k;twist+=(r.twist||0)*k;if(r.glow)glowT=Math.max(glowT,.3);}}
    staffPivot.userData.swing=[point,twist*.9];
    // death: fall backwards, staff drops, then sink
    if(dieT>=0){dieT+=dt;const k=e3(dieT/.5);rootG.rotation.x=-k*1.45;rootG.position.y=-clamp((dieT-1.5)/.7,0,1)*.7;}
  }
  // poses: list of [bone, axis (x = side axis, y = up, z = forward), angle]
  const POSES={
    ready:t=>({b:[['thigh_l','x',-.35],['thigh_r','x',.25],['calf_l','x',.5],['calf_r','x',.35],['spine_02','y',-.35],['spine_03','x',.12],['upperarm_r','x',-.9],['lowerarm_r','x',-.6],['upperarm_l','z',-.5],['upperarm_l','x',-.35],['Head','y',.25]],y:-.1,point:.4,twist:-.2}),
    kneel:t=>({b:[['thigh_l','x',-1.45],['calf_l','x',1.6],['thigh_r','x',.25],['calf_r','x',2.1],['spine_02','x',.18],['upperarm_r','x',-.5],['upperarm_l','x',.3],['Head','x',-.12]],y:-.55,point:-.1}),
    victory:t=>({b:[['upperarm_r','x',-2.5],['lowerarm_r','x',-.2],['upperarm_l','z',-1.0],['upperarm_l','x',-.4],['spine_03','x',-.12],['Head','x',-.25],['thigh_l','x',-.2],['thigh_r','x',.2]],y:Math.abs(Math.sin(t*3))*.05,point:-.6,glow:1}),
    mvp:t=>({b:[['upperarm_r','x',-1.2-Math.sin(t*2)*.15],['upperarm_r','z',.9],['upperarm_l','z',-1.4],['upperarm_l','x',-.2],['lowerarm_l','x',-.3],['spine_03','x',-.2],['Head','x',-.22],['thigh_l','x',-.3],['calf_l','x',.6]],y:.35+Math.sin(t*1.6)*.08,point:.9,twist:Math.sin(t*1.2)*.15,glow:1}),
    point:t=>({b:[['upperarm_r','x',-1.5],['lowerarm_r','x',-.1],['spine_02','y',-.3],['upperarm_l','z',-.3],['Head','y',.15]],point:1.3,glow:1}),
    defeat:t=>({b:[['spine_02','x',.35],['spine_03','x',.2],['Head','x',.45],['upperarm_r','x',.2],['upperarm_l','x',.2]],y:-.05,point:-.3}),
    idle:t=>({b:[]})};
  const qa=new THREE.Quaternion(),qp=new THREE.Quaternion(),qr=new THREE.Quaternion(),fw=V();
  // chubby sleeves: push the arms slightly away from the robe after the animation is applied
  function armFix(){mesh.getWorldDirection(fw);{const h=bones.Head,rt=V(1,0,0);h.parent.getWorldQuaternion(qp);qa.copy(qp).multiply(h.quaternion);qr.setFromAxisAngle(rt.applyQuaternion(rootG.getWorldQuaternion(new THREE.Quaternion())),K.headTilt);qa.premultiply(qr);h.quaternion.copy(qp.invert().multiply(qa));}for(const [nm,sg] of [['upperarm_l',1],['upperarm_r',-1]]){const b=bones[nm];b.parent.getWorldQuaternion(qp);qa.copy(qp).multiply(b.quaternion);
      qr.setFromAxisAngle(fw,K.armSpread*sg);qa.premultiply(qr);b.quaternion.copy(qp.invert().multiply(qa));}}
  const face=K.face||null;let faceT=0,faceCur='normal';
  /* ---------- chibi animator: fully procedural on top of the model's own rest pose ----------
     (the human mocap clips made the big-headed chibis hunch and drag their arms) */
  let pT=Math.random()*10,hitT=0,partyOn=false,cheerK=0,swayV=0,capeA=0,capeV=0,airT=0,prevY=null,vyS=0;const wp=V();
  const ALLB=list.map((b,i)=>[b,RIG.bindPose[i]]);
  function chibiAnim(dt){
    rootG.getWorldQuaternion(qL);LAT.set(1,0,0).applyQuaternion(qL);FWD.set(0,0,1).applyQuaternion(qL);UP.set(0,1,0).applyQuaternion(qL);
    pT+=dt;walkW+=(walkTarget-walkW)*Math.min(1,dt*9);airK+=((air?1:0)-airK)*Math.min(1,dt*12);crouchK+=((crouchOn?1:0)-crouchK)*Math.min(1,dt*12);
    const ck=crouchK*(1-airK),w=walkW*(1-airK),idle=(1-walkW)*(1-airK),sw=Math.sin(phase),cw=Math.cos(phase);
    hitT=Math.max(0,hitT-dt);const hk=e3(hitT/.35)*(hitT>0?1:0);landT=Math.max(0,landT-dt*4);
    // --- jump phases from the real vertical speed (works for remote players too): take-off stretch → tuck → reach down → landing squash
    rootG.getWorldPosition(wp);if(prevY!==null&&dt>0){const vy=clamp((wp.y-prevY)/dt,-12,12);vyS+=(vy-vyS)*Math.min(1,dt*14);}prevY=wp.y;
    airT=air?airT+dt:0;const up=airK*ss(.2,2.2,vyS),dn=airK*ss(.2,2.4,-vyS),st=airK*(1-ss(0,.16,airT)),tk=airK*ss(.06,.28,airT)*(1-.75*dn),lk=e3(landT),flap=Math.sin(pT*15)*dn;
    cheerK+=((cheerT>0?1:0)-cheerK)*Math.min(1,dt*6);if(cheerT>0)cheerT-=dt;const hopK=Math.max(cheerK,partyOn?1:0);
    // --- cast: wind-up → slash across → staff points at the target → settle (alternating sides)
    let aL=0,aU=0,eL=0,tU=0,point=0,twist=0,lOut=0;
    if(castT>=0){castT+=dt;const T=castT/.5,d=castDir;
      if(T<.22){const k=e3(T/.22);aL=-.8*k;aU=.55*k*d;eL=-.5*k;tU=.22*k*d;point=-.3*k;lOut=.3*k;}
      else if(T<.46){const k=e3((T-.22)/.24);aL=-.8-.6*k;aU=(.55-1.0*k)*d;eL=-.5+.45*k;tU=(.22-.5*k)*d;point=-.3+1.6*k;lOut=.3+.15*k;}
      else if(T<1){const k=e3((T-.46)/.54);aL=-1.4*(1-k);aU=-.45*d*(1-k);eL=-.05*(1-k);tU=-.28*d*(1-k);point=1.3*(1-k);lOut=.45*(1-k);}
      else castT=-1;
      twist=tU*1.4;}
    // --- legs: stride, knee lift, jump tuck, crouch
    rotW(bones.thigh_l,LAT,-sw*.85*w+.25*st-1.15*tk-.35*dn-1.0*ck-.75*lk);rotW(bones.thigh_r,LAT,sw*.85*w+.15*st-.75*tk+.15*dn-1.0*ck-.6*lk);
    rotW(bones.calf_l,LAT,Math.max(0,sw)*1.0*w+1.7*tk+.45*dn+1.6*ck+1.1*lk);rotW(bones.calf_r,LAT,Math.max(0,-sw)*1.0*w+1.3*tk+.25*dn+1.6*ck+.9*lk);
    rotW(bones.foot_l,LAT,.35*st-.3*tk-.5*ck-.3*lk);rotW(bones.foot_r,LAT,.35*st-.3*tk-.5*ck-.3*lk);
    // --- body: bounce, a little hip sway, upright chest (no hunch), breathing when still
    const breath=Math.sin(pT*2.3);
    mesh.position.y=Math.abs(cw)*.045*w+breath*.006*idle-.07*ck+Math.abs(Math.sin(pT*7))*.05*hopK+.05*tk-.07*lk;
    mesh.rotation.x=.12*tk-.06*dn+.1*lk;mesh.rotation.z=sw*.04*w;mesh.scale.set(1+lk*.12-st*.06,1-lk*.15+st*.12-.06*ck,1+lk*.12-st*.06);
    rotW(bones.pelvis,UP,-sw*.08*w);
    rotW(bones.spine_01,LAT,.05*w+.22*ck-.25*hk+.15*tk-.1*st+.2*lk);rotW(bones.spine_02,UP,sw*.12*w+tU);rotW(bones.spine_03,LAT,breath*.02*idle-.12*hk);
    rotW(bones.Head,LAT,-.05*w-.18*ck-.15*st-.12*dn-.1*lk+Math.sin(pT*.7)*.03*idle-.15*hk+Math.sin(pT*9)*.04*cheerK);rotW(bones.Head,UP,-sw*.1*w-tU*.6+Math.sin(pT*.45)*.08*idle);rotW(bones.Head,FWD,Math.sin(pT*4)*.12*cheerK);
    // --- cape: a damped spring; lifts back with speed and jumps, flutters with each step, settles when still
    if(bones.cape_1){const tgt=.5*w+.45*airK+.5*up+.9*dn+.25*ck-.35*lk+Math.sin(pT*1.6)*.03*idle+.25*hk;capeV+=((tgt-capeA)*38-capeV*7)*dt;capeA+=capeV*dt;
      const fl=Math.sin(phase*2)*.07*w;rotW(bones.cape_1,LAT,capeA*.7+fl);rotW(bones.cape_2,LAT,capeA*.45+Math.sin(phase*2-1.2)*.12*w+Math.sin(pT*2.1)*.025*idle);}
    // --- arms: relaxed (down from the T-ish rest pose, elbows soft), swing opposite to the legs; the staff hand stays in front
    const air2=airK*.25+1.0*st+.35*tk+.85*dn+.1*flap-.2*lk;
    rotW(bones.upperarm_l,FWD,-.38+breath*.03*idle+air2+lOut+1.25*cheerK+Math.sin(pT*9)*.25*cheerK);rotW(bones.upperarm_l,LAT,-.12+sw*.6*w+.2*lOut);
    rotW(bones.lowerarm_l,LAT,-.35-.25*w-.3*tk+.25*st);
    rotW(bones.upperarm_r,FWD,.32-breath*.03*idle-air2*.55-1.1*cheerK);rotW(bones.upperarm_r,LAT,-.4-sw*.18*w+aL-.3*cheerK);rotW(bones.upperarm_r,UP,aU);
    rotW(bones.lowerarm_r,LAT,-.55+eL);
    // hit: a quick flinch back; death: fall on the back with the arms out
    if(dieT>=0){dieT+=dt;const k=e3(dieT/.5);rootG.rotation.x=-k*1.45;rootG.position.y=-clamp((dieT-1.5)/.7,0,1)*.7;rotW(bones.upperarm_l,FWD,.9*k);rotW(bones.upperarm_r,FWD,-.9*k);}
    // held poses (intro line-up, victory, MVP)
    {const want=poseName&&poseName!=='idle'?1:0;poseK+=(want-poseK)*Math.min(1,dt*5);poseT+=dt;const k=EASE.out(poseK);
     if(poseK>.01&&poseName){const P=CPOSES[poseName]||CPOSES.ready;const r=P(poseT);
       for(const [bn,ax,a] of r.b){const axis=ax==='x'?LAT:ax==='y'?UP:FWD;rotW(bones[bn],axis,a*k);}
       mesh.position.y+=(r.y||0)*k;point+=(r.point||0)*k;twist+=(r.twist||0)*k;if(r.glow)glowT=Math.max(glowT,.3);}}
    staffPivot.userData.swing=[point,twist*.9];}
  // chibi poses (on top of the relaxed stance above)
  const CPOSES={
    ready:t=>({b:[['thigh_l','x',-.3],['calf_l','x',.35],['thigh_r','x',.2],['spine_02','y',-.3],['upperarm_r','x',-.7],['lowerarm_r','x',-.3],['upperarm_l','z',.35],['Head','y',.2]],y:-.02,point:.5,twist:-.15}),
    kneel:t=>({b:[['thigh_l','x',-1.5],['calf_l','x',1.5],['thigh_r','x',.5],['calf_r','x',1.9],['spine_01','x',.15],['upperarm_r','x',-.4],['Head','x',-.1]],y:-.09,point:-.1}),
    victory:t=>({b:[['upperarm_r','z',-1.15],['upperarm_r','x',-.45],['lowerarm_r','x',.2],['upperarm_l','z',1.35+Math.sin(t*7)*.22],['lowerarm_l','x',-.3],['spine_03','x',-.08],['Head','x',-.12],['Head','z',Math.sin(t*3)*.1]],y:Math.abs(Math.sin(t*4))*.06,point:-.15,glow:1}),
    mvp:t=>({b:[['upperarm_r','x',-1.3-Math.sin(t*2)*.15],['upperarm_r','z',-.5],['upperarm_l','z',1.3],['lowerarm_l','x',-.3],['spine_03','x',-.12],['Head','x',-.18],['thigh_l','x',-.35],['calf_l','x',.7]],y:.32+Math.sin(t*1.6)*.06,point:.3,twist:Math.sin(t*1.2)*.15,glow:1}),
    point:t=>({b:[['upperarm_r','x',-1.4],['lowerarm_r','x',.4],['spine_02','y',-.3],['upperarm_l','z',.3],['Head','y',.15]],point:1.3,glow:1}),
    defeat:t=>({b:[['spine_01','x',.25],['Head','x',.4],['upperarm_l','z',-.2],['upperarm_r','z',.2]],y:-.02,point:-.3}),
    idle:t=>({b:[]})};
  return {root:rootG,skin,kind:K.kind||'wizard',
    stride(dist,dt,inAir=false){phase+=dist/(.95*(K.strideK||1))*Math.PI;walkTarget=dist/Math.max(dt,1e-3)>.6?1:0;if(air&&!inAir)landT=1;air=inAir;},
    crouch(on){crouchOn=!!on;},
    pose(nm){if(nm!==poseName){poseName=nm;poseT=0;}if(K.proc){partyOn=nm==='victory';return;}if(nm==='victory'||nm==='mvp')to('Dance_Loop',.3),setTimeout(()=>{if(poseName===nm&&!dead)to('Idle_Loop',.4);},900);},
    play(nm){if(dead&&nm!=='revive')return;
      if(K.proc){
        if(nm==='walk'||nm==='run'){walkTarget=1;return;}if(nm==='stop'){walkTarget=0;return;}
        if(nm==='swing'||nm==='cast'){castT=0;castDir*=-1;glowT=.5;if(face)faceT=.45;return;}
        if(nm==='hit'){hitT=.35;flash=1;return;}
        if(nm==='cheer'){cheerT=1.8;return;}if(nm==='party'){partyOn=true;return;}
        if(nm==='none'||nm==='sad'||nm==='idle'){partyOn=false;cheerT=0;return;}
        if(nm==='die'){dead=true;dieT=0;flash=1;castT=-1;return;}
        if(nm==='revive'){dead=false;dieT=-1;rootG.rotation.x=0;rootG.position.y=0;}return;}
      if(nm==='walk'||nm==='run'){walkTarget=1;return;}
      if(nm==='stop'){walkTarget=0;return;}
      if(nm==='swing'){castT=0;castDir*=-1;glowT=.5;if(face)faceT=.45;return;}
      if(nm==='listen'){base='Spell_Simple_Idle_Loop';to('Spell_Simple_Enter',.2);glowT=99;return;}
      if(nm==='none'||nm==='sad'||nm==='idle'){base='Idle_Loop';to('Idle_Loop',.35);glowT=0;return;}
      if(nm==='cheer'){base='Idle_Loop';to('Dance_Loop',.25);cheerT=1.8;glowT=0;return;}
      if(nm==='party'){base='Dance_Loop';to('Dance_Loop',.3);return;}
      if(nm==='cast'){base='Idle_Loop';to('Spell_Simple_Shoot',.12);glowT=.8;return;}
      if(nm==='hit'){base='Idle_Loop';to('Hit_Chest',.08);flash=1;glowT=0;return;}
      if(nm==='walk'){base='Walk_Loop';to('Walk_Loop',.25);return;}
      if(nm==='die'){dead=true;dieT=0;to('Hit_Chest',.08);flash=1;glowT=0;castT=-1;return;}
      if(nm==='revive'){dead=false;dieT=-1;rootG.rotation.x=0;rootG.position.y=0;base='Idle_Loop';to('Idle_Loop',.3);}},
    handWorld(){const v=V();gem.getWorldPosition(v);return v;},
    chest(){const v=V();bones.spine_03.getWorldPosition(v);return v;},
    update(dt){if(K.proc){for(const [b,bp] of ALLB){b.position.copy(bp.p);b.quaternion.copy(bp.q);}mesh.updateMatrixWorld(true);chibiAnim(dt);}
      else{for(const [b,q] of OVB)b.quaternion.copy(q);mixer.update(dt);armFix();mesh.updateMatrixWorld(true);overlays(dt);}mesh.updateMatrixWorld(true);bones.hand_r.getWorldPosition(hv);rootG.worldToLocal(hv);staffPivot.position.lerp(hv,staffPivot.userData.init?Math.min(1,dt*18):1);staffPivot.userData.init=1;
      const want=(glowT>0&&base!=='Spell_Simple_Idle_Loop')?.55:.08;tilt+=(want-tilt)*Math.min(1,dt*8);{const swg=staffPivot.userData.swing||[0,0];const fall=dieT>=0?e3(dieT/.6)*1.3:0;staffPivot.rotation.set(tilt+swg[0]+fall,swg[1]*.6,-.12-swg[1]*.9);}if(!K.proc&&cheerT>0){cheerT-=dt;if(cheerT<=0&&!dead)to('Idle_Loop',.4);}
      glowT-=dt;glowK+=((glowT>0?1:0)-glowK)*Math.min(1,dt*8);gem.material.opacity=.55+glowK*.45;gem.scale.setScalar(.45+glowK*.55+Math.sin(performance.now()*.012)*.06*glowK);
      flash=Math.max(0,flash-dt*2.5);for(const m of mats)m.emissive.setRGB(flash*.38,flash*.04,flash*.04);
      if(K.tick)K.tick(dt,{walk:walkW,air:airK,dead});
      // chibi faces: angry while casting, worried when hit, eyes shut when knocked out, happy in the victory poses
      if(face){faceT-=dt;const want=dead?'sad':flash>.3?'worried':faceT>0?'angry':(poseName==='victory'||poseName==='mvp')?'happy':poseName==='defeat'?'sad':face.blink()?'happy':'normal';if(want!==faceCur){faceCur=want;face.set(want);}}}};
}

/* =========================================================
   CHIBI HEROES — "Cute RPG Character" by José Saavedra
   One shared body + head; outfits, hats and hair are interchangeable.
   ========================================================= */
const CHIBI_K=1.1;   // model units → wizard units (similar overall height to the wizards)
const CHI=window.NX.chibi;
function chibiGeo(name){const d=CHI[name];const dec=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
  const q=new Uint16Array(dec(d.p)),u=new Int16Array(dec(d.u)),nr=new Int8Array(dec(d.nr)),ix=new Uint16Array(dec(d.i));
  const P=new Float32Array(d.n*3),U=new Float32Array(d.n*2),N=new Float32Array(d.n*3);
  for(let i=0;i<d.n;i++){for(let k=0;k<3;k++){P[i*3+k]=(d.lo[k]+q[i*3+k]/65535*d.sc[k])*CHIBI_K;N[i*3+k]=nr[i*3+k]/127;}U[i*2]=u[i*2]/16384;U[i*2+1]=u[i*2+1]/16384;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setIndex(new THREE.BufferAttribute(ix,1));g.computeBoundingBox();return g;}
const CG={};const cgeo=n=>CG[n]||(CG[n]=chibiGeo(n));
// skeleton landmarks in chibi model units (facing +z, left = +x)
const CL0={pelvis:[0,.17,0],spine_01:[0,.215,0],spine_02:[0,.27,0],spine_03:[0,.33,0],neck_01:[0,.44,0],Head:[0,.49,0],
  clavicle_l:[.03,.41,0],upperarm_l:[.1,.405,0],lowerarm_l:[.215,.33,0],hand_l:[.315,.255,0],
  clavicle_r:[-.03,.41,0],upperarm_r:[-.1,.405,0],lowerarm_r:[-.215,.33,0],hand_r:[-.315,.255,0],
  thigh_l:[.07,.15,0],calf_l:[.075,.085,0],foot_l:[.08,.035,0],ball_l:[.08,.012,.06],
  thigh_r:[-.07,.15,0],calf_r:[-.075,.085,0],foot_r:[-.08,.035,0],ball_r:[-.08,.012,.06]};
const CLAND=Object.fromEntries(Object.entries(CL0).map(([k,v])=>[k,v.map(x=>x*CHIBI_K)]));
// cape fold: collar radius/height, how far to fold down at the sides and at the back (radians), how short the back gets
const CAPE={p1:[0,.43,-.17],p2:[0,.3,-.2],drape:{mage_cloak:{r0:.165,yc:.43,ramp:.07,side:.62,back:1.0,len:.85,wrap:.55,puff:.035},monk_cloak:{r0:.13,yc:.45,ramp:.08,side:.1,back:1.25,len:.8,wrap:.2,puff:.02}}};
const CRIG=(()=>{
  const {bones,list,root}=buildSkeleton();root.updateMatrixWorld(true);
  const Wq=new THREE.Quaternion(),Pq=new THREE.Quaternion(),sw=new THREE.Quaternion();
  for(const b of list){const L=CLAND[b.name];if(!L||!b.parent||b.name==='root')continue;
    b.parent.updateMatrixWorld(true);b.position.copy(b.parent.worldToLocal(V(...L)));b.updateMatrixWorld(true);
    const aim=AIM[b.name];if(aim&&CLAND[aim]){b.getWorldQuaternion(Wq);const cur=V(0,1,0).applyQuaternion(Wq);const want=V(...CLAND[aim]).sub(V(...L)).normalize();
      sw.setFromUnitVectors(cur,want);Wq.premultiply(sw);b.parent.getWorldQuaternion(Pq);b.quaternion.copy(Pq.invert().multiply(Wq));b.updateMatrixWorld(true);}
    if(b.name==='hand_l'||b.name==='hand_r'){const lo=bones[b.name.replace('hand','lowerarm')];lo.getWorldQuaternion(Wq);b.parent.getWorldQuaternion(Pq);b.quaternion.copy(Pq.invert().multiply(Wq));b.updateMatrixWorld(true);}}
  root.updateMatrixWorld(true);
  for(const [n,L] of [['cape_1',CAPE.p1],['cape_2',CAPE.p2]]){const b=bones[n];b.parent.updateMatrixWorld(true);b.position.copy(b.parent.worldToLocal(V(...L).multiplyScalar(CHIBI_K)));b.quaternion.identity();b.updateMatrixWorld(true);}
  const pelvisK=bones.pelvis.position.length()/V(...UAL.skel.find(s=>s.n==='pelvis').t).length();
  const bindPose=list.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));
  const idx={};list.forEach((b,i)=>idx[b.name]=i);
  const clips={};
  for(const [name,a] of Object.entries(UAL.anims)){const tracks=[];const times=Float32Array.from({length:a.n},(_,i)=>Math.min(a.d,i/UAL.fps));
    for(const [bn,kind,b64] of a.tr){const raw=Int16Array.from(new Int16Array(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer));
      if(kind==='q'){const nk=raw.length/4;const v=new Float32Array(nk*4);for(let k=0;k<v.length;k++)v[k]=raw[k]/32767;tracks.push(new THREE.QuaternionKeyframeTrack(bn+'.quaternion',nk===1?[0]:times,v));}
      else{const nk=raw.length/3;const v=new Float32Array(nk*3);for(let k=0;k<v.length;k++)v[k]=raw[k]/1000*pelvisK;tracks.push(new THREE.VectorKeyframeTrack(bn+'.position',nk===1?[0]:times,v));}}
    clips[name]=new THREE.AnimationClip(name,a.d,tracks);}
  // skin weights by region (cloth: skirts follow the legs only half way)
  const seg=(p,a,b)=>{const A=V(...CL0[a]),B=V(...CL0[b]);const ab=B.clone().sub(A);return clamp(p.clone().sub(A).dot(ab)/ab.lengthSq(),0,1);};
  // capes are modelled flying out behind (as if in the wind): fold them down around the collar so they hang over the back
  function drape(geo,name){const D=CAPE.drape[name];if(!D)return null;const P=geo.attributes.position,N=geo.attributes.normal,n=P.count,S=new Float32Array(n),B=new Float32Array(n).fill(1);const p=V(),q=V();
    for(let i=0;i<n;i++){p.fromBufferAttribute(P,i).multiplyScalar(1/CHIBI_K);const r=Math.hypot(p.x,p.z);if(r<1e-4)continue;const dx=p.x/r,dz=p.z/r;
      const e=r-D.r0,dy=p.y-D.yc;if(e<=0)continue;const back=Math.max(0,-dz),rho=(D.side+(D.back-D.side)*back)*ss(0,D.ramp,e),c=Math.cos(rho),sn=Math.sin(rho),L=1-(1-D.len)*ss(0,D.ramp,e)*back;
      const e2=(e*c+dy*sn)*L,y2=(dy*c-e*sn)*L,r2=D.r0+Math.max(0,e2);S[i]=Math.hypot(e2,Math.min(0,y2));
      // wrap the hanging part behind the body: the lower it hangs, the more the sides are pulled toward the back (no flaps crossing the hips)
      const a0=Math.atan2(dx,-dz),pull=1-(D.wrap||0)*ss(0,.16,-y2),a=a0*pull,ex=Math.sin(a),ez=-Math.cos(a),r3=r2+(D.puff||0)*ss(0,.16,-y2)*(1-Math.abs(ez));B[i]=ss(-.25,.6,-ez);
      P.setXYZ(i,ex*r3*CHIBI_K,(D.yc+y2)*CHIBI_K,ez*r3*CHIBI_K);
      q.fromBufferAttribute(N,i);const nr=q.x*dx+q.z*dz,ny=q.y,nt=q.x*dz-q.z*dx;const nr2=nr*c+ny*sn,ny2=ny*c-nr*sn;N.setXYZ(i,ex*nr2+ez*nt,ny2,ez*nr2-ex*nt);}
    P.needsUpdate=N.needsUpdate=true;geo.computeBoundingBox();return {S,B};}
  function weigh(src,kind,name){const geo=src.clone();geo.attributes.position=geo.attributes.position.clone();geo.attributes.normal=geo.attributes.normal.clone();const SD=kind==='cape'?drape(geo,name):null;const P=geo.attributes.position,n=P.count;const SI=new Uint16Array(n*4),SW=new Float32Array(n*4);const p=V();
    for(let i=0;i<n;i++){p.fromBufferAttribute(P,i).multiplyScalar(1/CHIBI_K);const w={};const addw=(nm,v)=>{if(v>0)w[nm]=(w[nm]||0)+v;};const side=p.x>=0?'l':'r';const y=p.y;
      const torso=k=>{const chain=[['pelvis',.17],['spine_01',.215],['spine_02',.27],['spine_03',.33],['neck_01',.44],['Head',.49]];
        if(y<=chain[0][1]){addw('pelvis',k);return;}for(let c=0;c<chain.length-1;c++){const [a,ya]=chain[c],[b,yb]=chain[c+1];if(y<=yb){const t=(y-ya)/(yb-ya);addw(a,k*(1-t));addw(b,k*t);return;}}addw('Head',k);};
      if(kind==='cape'){const d=SD?SD.S[i]:0,bk=SD?.25+.75*SD.B[i]:1,w2=ss(.12,.24,d)*bk,w1=ss(.015,.1,d)*(1-ss(.12,.24,d))*bk,top=1-w1-w2;addw('spine_03',.6*top);addw('neck_01',.4*top);addw('cape_1',w1);addw('cape_2',w2);}
      else if(y>.47)addw('Head',1);
      else{const ta=seg(p,'upperarm_'+side,'hand_'+side),A=V(...CL0['upperarm_'+side]),B=V(...CL0['hand_'+side]),dA=p.distanceTo(A.lerp(B,ta));
        // arm weight by distance to the arm bone line (not by height), so the robe's sides and belt stay on the body when the arms move
        const r0=.05+.09*ss(.7,1,ta),arm=ss(.095,.125,Math.abs(p.x))*(1-ss(r0,r0+.03,dA))*(1-ss(.46,.5,y));
        const leg=(1-ss(.13,.19,y))*(1-arm)*(kind==='cloth'?.55:1);
        if(arm>0){const t=ta;const up=1-ss(.38,.55,t),lo=ss(.38,.55,t)*(1-ss(.8,.92,t)),ha=ss(.8,.92,t);addw('upperarm_'+side,arm*up);addw('lowerarm_'+side,arm*lo);addw('hand_'+side,arm*ha);}
        if(leg>0){const th=ss(.06,.11,y),ca=(1-ss(.06,.11,y))*ss(.025,.05,y),fo=1-ss(.025,.05,y);const hip=ss(.14,.19,y);
          addw('pelvis',leg*hip);addw('thigh_'+side,leg*(1-hip)*th);addw('calf_'+side,leg*(1-hip)*ca);addw('foot_'+side,leg*(1-hip)*fo);}
        const rest=1-arm-leg;if(rest>0)torso(rest);}
      const top=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4);const sum=top.reduce((s,x)=>s+x[1],0)||1;top.forEach(([nm,v],k)=>{SI[i*4+k]=idx[nm];SW[i*4+k]=v/sum;});}
    geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(SI,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(SW,4));return geo;}
  const WG={};const wgeo=(n,kind)=>WG[n]||(WG[n]=weigh(cgeo(n),kind,n));
  return {bindPose,clips,wgeo,legK:CLAND.pelvis[1]/.5};
})();
// recolouring: hue-rotate a texture on a canvas (cached)
const HUE={};
function hueTex(t,deg,sat=1,light=1,key){const k=key+'|'+deg+'|'+sat+'|'+light;if(HUE[k])return HUE[k];if(!deg&&sat===1&&light===1)return t;
  const im=t.image;const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.filter=`hue-rotate(${deg}deg) saturate(${sat}) brightness(${light})`;g.drawImage(im,0,0);
  const o=new THREE.CanvasTexture(c);o.colorSpace=THREE.SRGBColorSpace;o.flipY=t.flipY;o.anisotropy=4;return HUE[k]=o;}
// outfit hue per robe colour (Emerald, Crimson, Violet, Azure, Amber, Rose); [mage shift, monk shift, saturation]
const ROBE_HUE=[[-70,140,1.3,-120],[150,-110,1.5,110],[60,-20,1.3,15],[0,0,1,-50],[-170,-150,1.4,150],[110,-70,1.3,70]];
const HAIR_COLORS=[['Brown',0x7a4a2e],['Black',0x2a2228],['Blonde',0xf3d27a],['Copper',0xd8642c],['Silver',0xe4e4ee],['Pink',0xff8fc8],['Blue',0x5fa6ff],['Violet',0xa06cff]];
const HAIR_STYLES=['Short','Messy','Bob','Pigtails','Ponytail','Long'];
// skin tones: multiplied over the painted (light) skin
const SKIN_TONES=[['Porcelain',0xffffff],['Light',0xf6dcc6],['Tan',0xe6b892],['Olive',0xcf9a6c],['Brown',0xa86c46],['Deep',0x7a4a30]];
const CHARS=[{id:'mage',name:'Mage'},{id:'monk',name:'Monk'},{id:'necro',name:'Necromancer'}];
const CHSTAFF={};function chStaff(cls){if(CHSTAFF[cls])return CHSTAFF[cls];const g=cgeo(cls+'_staff').clone();
  // the staff is modelled at the origin: keep it as is, makeChar grips it upright
  g.computeBoundingBox();return CHSTAFF[cls]={g,mat:new THREE.MeshLambertMaterial({map:CTX[cls+'_staff'],side:THREE.DoubleSide})};}
// procedural hair pieces (tails, ponytail, long back) so every hero can have long hair
function lathe(len,r0,r1){const pts=[];for(let i=0;i<=10;i++){const t=i/10;const r=Math.max(.004,(r0*(1-t)+r1*t)*Math.sin(Math.min(1,t*4+.15)*Math.PI/2)*(1-Math.pow(t,6)));pts.push(new THREE.Vector2(r,-t*len));}return new THREE.LatheGeometry(pts,10);}
function hairExtras(style,mat){const g=new THREE.Group();const K=CHIBI_K;const tie=new THREE.MeshLambertMaterial({color:0xffffff});const ties=[];
  const add=(geo,x,y,z,rz,rx=0,swing=1)=>{const piv=new THREE.Group();piv.position.set(x*K,y*K,z*K);const m=new THREE.Mesh(geo,mat);m.rotation.set(rx,0,rz);piv.add(m);
    const b=new THREE.Mesh(new THREE.SphereGeometry(.03*K,8,6),tie);piv.add(b);ties.push(b);piv.userData.swing=swing;g.add(piv);return piv;};
  if(style===3){add(lathe(.42*K,.11*K,.06*K),.38,.78,-.12,.4);add(lathe(.42*K,.11*K,.06*K),-.38,.78,-.12,-.4);}
  if(style===4){add(lathe(.52*K,.11*K,.05*K),0,.92,-.38,0,.55);}
  if(style===5){const back=new THREE.Mesh(new THREE.SphereGeometry(.34*K,16,12),mat);back.scale.set(1.08,1.25,.42);back.position.set(0,.6*K,-.27*K);g.add(back);
    for(const s of [-1,1])add(lathe(.26*K,.07*K,.05*K),s*.22,.62,-.12,s*.08,.1,.5);ties.forEach(t=>t.visible=false);}
  g.userData.ties=ties;return g;}
// look = {c: character (0 mage, 1 monk, 2 necromancer), h: hair style, hc: hair colour}; skin = robe colour (and spell)
function makeChibi(skin,look={}){
  const cls=CHARS[clamp(look.c|0,0,2)].id;const hs=clamp(look.h|0,0,HAIR_STYLES.length-1),hc=HAIR_COLORS[clamp(look.hc|0,0,HAIR_COLORS.length-1)][1];
  const {bones,list,root}=buildSkeleton();list.forEach((b,i)=>{b.position.copy(CRIG.bindPose[i].p);b.quaternion.copy(CRIG.bindPose[i].q);});
  const skel=new THREE.Skeleton(list);const body=new THREE.Group();body.add(root);body.updateMatrixWorld(true);
  const [hm,hk,sat,hn]=ROBE_HUE[skin]||[0,0,1,0];const hue=cls==='mage'?hm:cls==='monk'?hk:hn;
  const lam=(map,o={})=>new THREE.MeshLambertMaterial(Object.assign({map,side:THREE.DoubleSide},o));
  const mats=[];
  const skinned=(part,map,kind)=>{const m=lam(map);mats.push(m);const sm=new THREE.SkinnedMesh(CRIG.wgeo(part,kind),m);sm.frustumCulled=false;sm.castShadow=true;body.add(sm);sm.bind(skel);return sm;};
  const tone=SKIN_TONES[clamp(look.st|0,0,SKIN_TONES.length-1)][1];
  const bodyM=skinned('body',CTX.skin).material;bodyM.color.setHex(tone);
  if(cls==='mage'){skinned('mage_feet',hueTex(CTX.mage_body,hue,sat,1,'mb'));skinned('mage_robe',hueTex(CTX.mage_body,hue,sat,1,'mb'),'cloth');skinned('mage_cloak',hueTex(CTX.mage_cloak,hue,sat,1,'mc'),'cape');}
  else if(cls==='necro'){skinned('necro_feet',hueTex(CTX.necro_body,hue,sat*1.2,1.1,'nb'));skinned('necro_robe',hueTex(CTX.necro_body,hue,sat*1.2,1.1,'nb'),'cloth');}
  else{skinned('monk_boots',CTX.monk_boots);skinned('monk_robe',hueTex(CTX.monk_body,hue,sat,1,'kb'),'cloth');skinned('monk_cloak',hueTex(CTX.monk_cloak,hue,sat,1,'kc'),'cape');}
  // rigid pieces ride on the head bone
  const head=new THREE.Group();const hb=bones.Head;hb.updateMatrixWorld(true);
  const faceM=lam(CTX.face,{color:tone});mats.push(faceM);head.add(new THREE.Mesh(cgeo('head'),faceM));
  const eyeMap=CTX.eyes.clone();eyeMap.needsUpdate=true;const eyeM=new THREE.MeshBasicMaterial({color:0x24182c,alphaMap:eyeMap,transparent:true,alphaTest:.5,side:THREE.DoubleSide});
  head.add(new THREE.Mesh(cgeo('eyes'),eyeM));const featM=new THREE.MeshBasicMaterial({color:0x5a3428,alphaMap:CTX.eyes,transparent:true,alphaTest:.5,side:THREE.DoubleSide});head.add(new THREE.Mesh(cgeo('brows'),featM),new THREE.Mesh(cgeo('mouth'),featM));
  const hairMesh=hs===0?'hair_short':hs===1?'hair_messy':'hair_bob';const hairM=lam(CTX[hairMesh],{color:hc});head.add(new THREE.Mesh(cgeo(hairMesh),hairM));
  const extras=hairExtras(hs,hairM);head.add(extras);extras.userData.ties.forEach(t=>t.material.color.set(SKINS[skin].color));
  if(!look.nh){const hatM=lam(hueTex(CTX[cls+'_hat'],hue,cls==='necro'?sat*1.2:sat,cls==='necro'?1.1:1,cls+'h'));mats.push(hatM);head.add(new THREE.Mesh(cgeo(cls+'_hat'),hatM));}
  if(cls==='mage'){const gm=lam(hueTex(CTX.mage_body,hue,sat,1,'mb'));const gem=new THREE.Mesh(cgeo('mage_gem'),gm);const sp=bones.spine_03;sp.updateMatrixWorld(true);gem.applyMatrix4(sp.matrixWorld.clone().invert());sp.add(gem);}
  head.applyMatrix4(hb.matrixWorld.clone().invert());hb.add(head);
  // eyes: an atlas of expressions (two cells per pair of eyes)
  const FACES={normal:[0,0],shy:[.5,0],happy:[0,.333],sad:[.5,.333],angry:[0,.667],worried:[.5,.667]};let blinkT=2+Math.random()*3;
  const face={set(n){const f=FACES[n]||FACES.normal;eyeMap.offset.set(f[0],f[1]);},blink(){blinkT-=1/60;if(blinkT<-.12){blinkT=2.5+Math.random()*3.5;}return blinkT<0;}};
  // hair tails swing with the steps
  let T=Math.random()*5;const piv=extras.children.filter(o=>o.userData.swing);
  const ch=makeChar({skin,bones,list,mesh:body,mats,bindPose:CRIG.bindPose,clips:CRIG.clips,staff:chStaff(cls),SL:.95,headTilt:0,armSpread:.12,legK:CRIG.legK,strideK:.85,face,kind:'chibi',proc:true,
    tick(dt,s){T+=dt*(4+s.walk*6);for(const [i,p] of piv.entries()){const k=p.userData.swing;p.rotation.z=Math.sin(T+i*1.7)*.12*k*(.4+s.walk);p.rotation.x=.25*s.walk*k+Math.sin(T*.5+i)*.05+s.air*.4*k;}}});
  return ch;}
function makeAvatar(skin,look){return makeChibi(skin,look||{});}
  Object.assign(kit,{THREE,makeWizard,makeChibi,makeAvatar,SKINS,TEX_GLOW,TEX_STAR,HAIR_COLORS,HAIR_STYLES,SKIN_TONES,CHARS});
  return kit;
}
