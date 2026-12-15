/*! Includes "Hash without Sine" (hash12) - MIT License
 * Copyright (c) 2014 David Hoskins
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
/* 배경 합성: 장면 그림 4겹 + 불(셰이더) + 불티·먼지(2D). 저사양에서는 <img> 겹치기로 대체 */
(()=>{
'use strict';
const G=window.G=window.G||{};
const $=s=>document.querySelector(s);
const A=(window.ASSETS&&window.ASSETS.img)||{};
const META=(window.ASSETS&&window.ASSETS.meta)||{w:1536,h:1024,hole:{cx:.4919,cy:.624,w:.2077,h:.3555}};
const IW=META.w,IH=META.h,HOLE=META.hole;
const KEYS=['exterior','back','backBlur','potters','front','interior','wall'];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 그림 놓는 자리: a = 그림 안 기준점, t = 화면에서 그 점이 올 곳(0~1), 'fx'/'base' = 그릇 자리 */
const FIT={
  land:{
    exterior:{ax:HOLE.cx,ay:HOLE.cy,tx:'fx',ty:'base'},
    potters:{ax:.5,ay:1,tx:.5,ty:1},
    interior:{ax:.5,ay:.8,tx:'fx',ty:'base'},
    wall:{ax:.5,ay:1,tx:.5,ty:1}
  },
  port:{
    exterior:{ax:HOLE.cx,ay:HOLE.cy,tx:'fx',ty:'base'},
    potters:{ax:.5,ay:1,tx:.5,ty:.70,wide:1.22},
    interior:{ax:.5,ay:.76,tx:'fx',ty:'base'},
    wall:{ax:.5,ay:1,tx:.5,ty:1}
  }
};
const fitOf=(k,g)=>Object.assign({ax:.5,ay:.5,tx:.5,ty:.5,s:1},(g.port?FIT.port:FIT.land)[k]);
const q=(n,d)=>d>1e-6?n/d:0;
function rect(k,g){
  const f=fitOf(k,g);
  const tx=f.tx==='fx'?g.focus[0]/g.W:f.tx, ty=f.ty==='base'?g.base[1]/g.H:f.ty;
  const sc=f.wide?g.W*f.wide/IW:Math.max(g.W/IW,g.H/IH,q(tx*g.W,f.ax*IW),q((1-tx)*g.W,(1-f.ax)*IW),q(ty*g.H,f.ay*IH),q((1-ty)*g.H,(1-f.ay)*IH))*f.s;
  return [tx*g.W-f.ax*IW*sc,ty*g.H-f.ay*IH*sc,IW*sc,IH*sc];
}
/* L = {k, z(확대), c(확대 중심), at(기준점을 여기에), op, dim, dx, dy, feather, clip(아궁이 안만)} */
function placeLayer(L,g){
  let r=rect(L.k,g), c=L.c||g.focus;
  if(L.at){const f=fitOf(L.k,g); r=[L.at[0]-f.ax*r[2],L.at[1]-f.ay*r[3],r[2],r[3]]; c=L.at;}
  const z=L.z==null?1:L.z;
  return [c[0]+(r[0]-c[0])*z+(L.dx||0),c[1]+(r[1]-c[1])*z+(L.dy||0),r[2]*z,r[3]*z];
}
const mouthOf=r=>({cx:r[0]+HOLE.cx*r[2],cy:r[1]+HOLE.cy*r[3],w:HOLE.w*r[2],h:HOLE.h*r[3]});

/* ── 그림이 없을 때 쓰는 대체 장면 ── */
function placeholder(k){
  const c=document.createElement('canvas');c.width=768;c.height=512;const x=c.getContext('2d');
  const grad=(a,b)=>{const g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,a);g.addColorStop(1,b);return g;};
  if(k==='exterior'){
    x.fillStyle=grad('#0d0a14','#2a1a12');x.fillRect(0,0,768,512);
    x.fillStyle='#4a2a1c';x.beginPath();x.moveTo(150,512);x.lineTo(150,300);x.quadraticCurveTo(384,30,618,300);x.lineTo(618,512);x.fill();
    const cx=HOLE.cx*768,cy=HOLE.cy*512,w=HOLE.w*768,h=HOLE.h*512;
    x.globalCompositeOperation='destination-out';x.beginPath();x.moveTo(cx-w/2,cy+h/2);x.lineTo(cx-w/2,cy);x.arc(cx,cy,w/2,Math.PI,0);x.lineTo(cx+w/2,cy+h/2);x.fill();
  }else if(k==='back'||k==='backBlur'){
    x.fillStyle=grad('#4b3524','#241810');x.fillRect(0,0,768,512);
    x.fillStyle='#8b6a48';for(let y=120;y<420;y+=100){x.fillRect(80,y,608,10);for(let i=0;i<8;i++){x.beginPath();x.ellipse(120+i*75,y-22,24,22,0,0,7);x.fill();}}
  }else if(k==='potters'){
    x.fillStyle='#20150f';for(const px of [200,568]){x.beginPath();x.arc(px,250,42,0,7);x.fill();x.beginPath();x.ellipse(px,400,90,120,0,0,7);x.fill();}
  }else if(k==='front'){
    x.fillStyle='rgba(18,10,6,.9)';x.fillRect(0,300,110,212);x.fillRect(660,260,108,252);
  }else if(k==='interior'){
    x.fillStyle=grad('#1a0906','#5a2012');x.fillRect(0,0,768,512);
    x.strokeStyle='#2c0f09';x.lineWidth=8;for(let r=130;r<420;r+=46){x.beginPath();x.arc(384,410,r,Math.PI,0);x.stroke();}
    x.fillStyle='#6b4636';x.fillRect(120,400,528,40);
  }else{x.fillStyle=grad('#eeeae2','#d9d3c8');x.fillRect(0,0,768,512);x.fillStyle='#b8a48a';x.fillRect(0,450,768,62);}
  return c;
}
const PH={};const phOf=k=>PH[k]||(PH[k]=placeholder(k));

/* ── WebGL ── */
const cv=$('#fx'),low=$('#low'),sp=$('#sparks'),sx=sp.getContext('2d');
const coarse=matchMedia('(pointer: coarse)').matches;
const weak=(coarse&&Math.min(innerWidth,innerHeight)<=820)||(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4);
let tier=calm?'low':weak?'mid':'high';
let gl=null,prog=null,U={},tex={},W=1,H=1,lastSig='',skip=false,imgs={};

const VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS=oct=>`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define OCT ${oct}
uniform vec2 uCan,uRes,uF;
uniform float uT,uFire,uPortal,uRush,uHaze,uChroma,uDim,uHeat,uFlame,uCircle,uRim,uVig,uWarm;
uniform sampler2D t0,t1,t2,t3;
uniform vec4 r0,r1,r2,r3,s0,s1,s2,s3,uM;
// hash(): "Hash without Sine" (c) 2014 David Hoskins, MIT License
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,289.),b=mod(i+1.,289.);
 return mix(mix(hash(a),hash(vec2(b.x,a.y)),f.x),mix(hash(vec2(a.x,b.y)),hash(b),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5,n=0.;for(int i=0;i<OCT;i++){v+=a*noise(p);n+=a;p=p*2.03+vec2(17.1,9.2);a*=.55;}return v/n;}
vec3 ramp(float v){vec3 c=mix(vec3(.07,.024,.016),vec3(.353,.071,.024),smoothstep(0.,.3,v));
 c=mix(c,vec3(.886,.341,.102),smoothstep(.26,.56,v));c=mix(c,vec3(1.,.702,.278),smoothstep(.52,.78,v));
 return mix(c,vec3(1.,.945,.788),smoothstep(.76,1.,v));}
vec4 lay(sampler2D t,vec4 r,vec4 s,vec2 p){
 vec2 uv=(p-r.xy)/r.zw;
 if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)return vec4(0.);
 vec4 c=texture2D(t,uv);
 if(uChroma>0.){vec2 o=(p-uF)/r.zw*uChroma*.014;c.r=texture2D(t,uv+o).r;c.b=texture2D(t,uv-o).b;}
 float a=c.a*s.x;
 if(s.z>0.){vec2 e=smoothstep(vec2(0.),vec2(s.z),uv)*smoothstep(vec2(0.),vec2(s.z),1.-uv);a*=e.x*e.y;}
 return vec4(c.rgb*(1.-s.y),a);
}
void main(){
 vec2 p=vec2(gl_FragCoord.x/uCan.x*uRes.x,(1.-gl_FragCoord.y/uCan.y)*uRes.y);
 vec2 w=p;
 if(uHaze>0.)w+=(vec2(noise(p*.017+vec2(0.,uT*2.7)),noise(p*.017+vec2(7.,uT*2.3)))-.5)*uHaze*11.;
 vec3 col=vec3(.027,.020,.035);vec4 c;
 if(s0.x>0.){c=lay(t0,r0,s0,w);col=mix(col,c.rgb,c.a);}
 vec2 md=abs(w-uM.xy)/max(uM.zw,vec2(1.));
 float arch=length(vec2(md.x, max(0., (uM.y-w.y)/max(uM.w*.5,1.)-.35)*1.35));
 float mm=(1.-smoothstep(.94,1.05,arch))*(1.-smoothstep(.47,.52,md.y));
 if(s1.x>0.){c=lay(t1,r1,s1,w);col=mix(col,c.rgb,c.a*mix(1.,mm,s1.w));}
 if(uFire>0.&&mm>0.){
  vec2 u=(w-uM.xy)/max(uM.w,1.);
  float a=fbm(u*2.3+vec2(0.,uT*.9));
  float n=fbm(vec2(u.x*3.6+a*1.1,u.y*2.1+uT*(2.1+uRush*3.))+a);
  float k=n*1.9-.72+u.y*.85+.12-abs(u.x)*.28+exp(-dot(u,u)*9.)*uRush*.9;
  col=mix(col,ramp(clamp(k,0.,1.)),mm*uFire);
 }
 if(s2.x>0.){c=lay(t2,r2,s2,w);col=mix(col,c.rgb,c.a);
  if(uWarm>0.){vec2 d=(w-uM.xy)/max(uM.w,1.);float gl=exp(-dot(d,d)*.9)*uWarm;col+=vec3(.55,.2,.04)*gl*(1.-mm)*(.82+.18*noise(vec2(uT*5.,1.)));}}
 if(uFlame>0.){
  float h=p.y/uRes.y,side=abs(p.x-uF.x)/uRes.x;
  float a=fbm(vec2(p.x*.009,uT*.8));
  float n=fbm(vec2(p.x*.015,p.y*.0075+uT*2.5)+a*1.6);
  float k=smoothstep(.72,1.22,h*.82+side*.7+(n-.5)*1.15);
  col+=ramp(clamp(n*1.45-.1,0.,1.))*k*uFlame;
 }
 if(uHeat>0.)col=mix(col,col*vec3(1.28,.82,.56)+vec3(.13,.026,0.),uHeat);
 if(s3.x>0.){c=lay(t3,r3,s3,p);float cm=1.-smoothstep(uCircle-90.,uCircle,length(p-uF));col=mix(col,c.rgb,c.a*cm);}
 if(uRim>0.){float k=(length(p-uF)-uCircle+45.)/75.;col+=vec3(1.,.78,.42)*exp(-k*k)*uRim;}
 if(uPortal>0.){
  vec2 d=(p-uF)/uRes.y;float r=length(d)+.001;vec2 u=d/r;
  float v=.34/(r+.06)+uT*(1.2+uRush*2.4);
  float a=fbm(u*1.7+vec2(v*.45,-v*.3));
  float n=fbm(u*2.9+vec2(v*.85,v*.55)+a*1.7);
  float core=smoothstep(.02,.32,r);
  float st=pow(noise(u*34.+vec2(v*.9,-v*.7)),5.)*uRush*core;
  float k=mix(.78,n*1.9-.55,core)+exp(-r*r*9.)*.5-r*.1+st*.4;
  float cover=smoothstep(0.,.35,uPortal*1.9-noise(u*3.+vec2(r*4.-uT*2.))*.55*core-r*.2)*smoothstep(0.,.5,uPortal);
  col=mix(col,ramp(clamp(k,0.,1.)),cover);
  col+=vec3(1.,.55,.2)*exp(-r*r*14.)*uPortal*.35;
 }
 col*=1.-uDim;
 vec2 vg=(p/uRes-.5)*1.55;
 col*=1.-uVig*smoothstep(.35,1.1,length(vg));
 gl_FragColor=vec4(col,1.);
}`;

function compile(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
function upload(k,source){
  const t=tex[k]||gl.createTexture();tex[k]=t;
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  for(const [a,b] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);
  lastSig='';
}
function initGL(){
  try{
    gl=cv.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
    if(!gl)throw 0;
    prog=gl.createProgram();
    gl.attachShader(prog,compile(gl.VERTEX_SHADER,VS));
    gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,FS(tier==='high'?5:3)));
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    for(const n of ['uCan','uRes','uF','uT','uFire','uPortal','uRush','uHaze','uChroma','uDim','uHeat','uFlame','uCircle','uRim','uVig','uWarm','uM','t0','t1','t2','t3','r0','r1','r2','r3','s0','s1','s2','s3'])U[n]=gl.getUniformLocation(prog,n);
    for(let i=0;i<4;i++)gl.uniform1i(U['t'+i],i);
    for(const k of KEYS)upload(k,imgs[k]||phOf(k));
    return true;
  }catch(e){gl=null;return false;}
}
function loadImages(){
  for(const k of KEYS){
    if(!A[k])continue;
    const im=new Image();
    im.onload=()=>{let source=im;if(k==='potters'){const c=document.createElement('canvas');c.width=IW;c.height=IH;const x=c.getContext('2d');x.drawImage(im,0,0,IW*.36,IH,IW*.10,0,IW*.36,IH);x.drawImage(im,IW*.62,0,IW*.38,IH,IW*.52,0,IW*.38,IH);source=c;}imgs[k]=source;if(gl)upload(k,source);lowSrc={};lastSig='';G.kick&&G.kick();G.loaded&&G.loaded(k);};
    im.src=A[k];
  }
}
function useLow(){
  tier='low';cv.hidden=true;low.hidden=false;lastSig='';
}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;useLow();G.kick&&G.kick();});

function resize(w,h){
  W=w;H=h;lastSig='';
  const res=tier==='high'?.75:.5;
  cv.width=Math.max(1,Math.round(w*res));cv.height=Math.max(1,Math.round(h*res));
  const d=Math.min(devicePixelRatio||1,1.5);
  sp.width=Math.round(w*d);sp.height=Math.round(h*d);sx.setTransform(d,0,0,d,0,0);
}

/* ── <img> 대체 합성 ── */
let lowSrc={},lowEl=null;
function lowInit(){
  low.textContent='';
  const mk=(t,c)=>{const e=document.createElement(t);e.className=c;if(t==='img')e.alt='';low.appendChild(e);return e;};
  lowEl={a:mk('img','lw'),b:mk('img','lw'),fire:mk('div','lw lw-fire'),c:mk('img','lw'),d:mk('img','lw'),portal:mk('div','lw lw-portal'),shade:mk('div','lw lw-shade')};
}
const srcOf=k=>(k==='potters'&&imgs[k]&&imgs[k].toDataURL?imgs[k].toDataURL():A[k])||(lowSrc[k]||(lowSrc[k]=phOf(k).toDataURL()));
function drawLow(S,g){
  if(!lowEl)lowInit();
  const els=[lowEl.a,lowEl.b,lowEl.c,lowEl.d];
  let mouth=S.mouth;
  const f=S.f||g.focus;
  els.forEach((el,i)=>{
    const L=S.L[i];
    if(!L||(L.op!=null&&L.op<=.002)){el.style.opacity=0;return;}
    const r=placeLayer(L,g);
    if(L.k==='exterior')mouth=mouthOf(r);
    if(el.dataset.k!==L.k){el.dataset.k=L.k;el.src=srcOf(L.k);}
    el.style.width=r[2]+'px';el.style.height=r[3]+'px';
    el.style.transform=`translate(${r[0]}px,${r[1]}px)`;
    el.style.opacity=L.op==null?1:L.op;
    el.style.filter=L.dim?`brightness(${1-L.dim})`:'';
    let clip='';
    if(i===3&&S.circle<9e4)clip=`circle(${Math.max(0,S.circle-40)}px at ${f[0]-r[0]}px ${f[1]-r[1]}px)`;
    if(i===1&&L.clip&&mouth)clip=`inset(${mouth.cy-mouth.h/2-r[1]}px ${r[0]+r[2]-mouth.cx-mouth.w/2}px ${r[1]+r[3]-mouth.cy-mouth.h/2}px ${mouth.cx-mouth.w/2-r[0]}px)`;
    el.style.clipPath=clip;
  });
  const L2=S.L[2];
  if(L2&&L2.k==='exterior')mouth=mouthOf(placeLayer(L2,g));
  const fe=lowEl.fire;
  if(mouth&&S.fire>0){
    fe.style.opacity=S.fire;fe.style.width=mouth.w*1.12+'px';fe.style.height=mouth.h*1.12+'px';
    fe.style.transform=`translate(${mouth.cx-mouth.w*.56}px,${mouth.cy-mouth.h*.56}px)`;
  }else fe.style.opacity=0;
  lowEl.portal.style.opacity=S.portal;
  lowEl.portal.style.background=`radial-gradient(circle at ${f[0]}px ${f[1]}px,#fff1c9 0,#ffb347 12%,#e2571a 30%,#5a1206 62%,#120604 100%)`;
  const heat=S.heat*.7+S.flame*.25;
  lowEl.shade.style.background=`linear-gradient(0deg,rgba(255,110,30,${heat}) 0,rgba(255,90,20,0) 55%),rgba(7,5,9,${S.dim})`;
}

function draw(S,g,t,busy){
  if(tier==='low'||!gl){
    const sig=JSON.stringify([S.L,S.fire,S.portal,S.dim,S.heat,S.flame,S.circle,g.W,g.H,g.focus,g.base]);
    if(sig!==lastSig){lastSig=sig;drawLow(S,g);}
    return;
  }
  const animated=!calm&&(S.fire>0||S.portal>0||S.haze>0||S.flame>0||S.warm>0);
  if(!animated){
    const sig=JSON.stringify([S.L,S.dim,S.heat,S.circle,S.rim,S.vig,g.W,g.H,g.focus,g.base]);
    if(sig===lastSig)return;
    lastSig=sig;
  }else{
    lastSig='';
    if(tier==='mid'&&!busy){skip=!skip;if(skip)return;}
  }
  gl.viewport(0,0,cv.width,cv.height);
  let mouth=S.mouth;
  const f=S.f||g.focus;
  for(let i=0;i<4;i++){
    const L=S.L[i], op=L?(L.op==null?1:L.op):0;
    if(op<=.002){gl.uniform4f(U['s'+i],0,0,0,0);continue;}
    const r=placeLayer(L,g);
    if(L.k==='exterior')mouth=mouthOf(r);
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[L.k]);
    gl.uniform4f(U['r'+i],r[0],r[1],r[2],r[3]);
    gl.uniform4f(U['s'+i],op,L.dim||0,L.feather||0,L.clip?1:0);
  }
  const L2=S.L[2];
  if(L2&&L2.k==='exterior')mouth=mouthOf(placeLayer(L2,g));
  if(mouth)gl.uniform4f(U.uM,mouth.cx,mouth.cy,mouth.w,mouth.h);else gl.uniform4f(U.uM,-9999,-9999,1,1);
  gl.uniform2f(U.uCan,cv.width,cv.height);gl.uniform2f(U.uRes,W,H);gl.uniform2f(U.uF,f[0],f[1]);
  gl.uniform1f(U.uT,calm?1:t%600);
  const hi=tier==='high';
  gl.uniform1f(U.uFire,S.fire);gl.uniform1f(U.uPortal,S.portal);gl.uniform1f(U.uRush,S.rush);
  gl.uniform1f(U.uHaze,S.haze);gl.uniform1f(U.uChroma,hi?S.chroma:0);gl.uniform1f(U.uDim,S.dim);
  gl.uniform1f(U.uHeat,S.heat);gl.uniform1f(U.uFlame,S.flame);gl.uniform1f(U.uCircle,S.circle);
  gl.uniform1f(U.uRim,S.rim);gl.uniform1f(U.uVig,S.vig);gl.uniform1f(U.uWarm,S.warm||0);
  gl.drawArrays(gl.TRIANGLES,0,3);
}

/* ── 불티 · 먼지 · 속도선 (2D) ── */
let embers=[],dust=[],streaks=[],dirtySp=false;
const rnd=(a,b)=>a+Math.random()*(b-a);
function sparks(dt,t,S,g){
  const on=!calm&&(S.embers>.01||S.dust>.01||S.streak>.01);
  if(!on){if(dirtySp){sx.clearRect(0,0,W,H);dirtySp=false;embers.length=0;streaks.length=0;}return;}
  dirtySp=true;sx.clearRect(0,0,W,H);
  const few=tier!=='high', f=S.f||g.focus;
  /* 불티 */
  const nE=few?(g.port?14:20):70;
  if(S.embers>.01)while(embers.length<nE*S.embers){
    const gate=S.emberAt;
    embers.push({x:gate?gate.cx+rnd(-.34,.34)*gate.w:rnd(0,W),y:gate?gate.cy+rnd(.1,.42)*gate.h:H+rnd(0,40),vx:rnd(-14,14),vy:rnd(-110,-36),life:0,max:rnd(1.2,3.4),r:rnd(.7,2.3)});
  }
  sx.globalCompositeOperation='lighter';
  for(let i=embers.length-1;i>=0;i--){
    const e=embers[i];e.life+=dt;
    if(e.life>e.max){embers.splice(i,1);continue;}
    e.x+=(e.vx+Math.sin(t*3+e.max*9)*16)*dt;e.y+=e.vy*dt;
    const a=(1-e.life/e.max)*Math.min(1,e.life*4)*Math.min(1,S.embers*1.5);
    sx.fillStyle=`rgba(255,${150+(e.r*40|0)},70,${a*.28})`;sx.beginPath();sx.arc(e.x,e.y,e.r*3.2,0,7);sx.fill();
    sx.fillStyle=`rgba(255,226,170,${a})`;sx.beginPath();sx.arc(e.x,e.y,e.r,0,7);sx.fill();
  }
  /* 공방 먼지 */
  if(S.dust>.01){
    while(dust.length<(few?26:60))dust.push({x:rnd(0,1),y:rnd(0,1),r:rnd(.6,2),p:rnd(0,6.3),v:rnd(.004,.016)});
    for(const d of dust){
      const x=((d.x+Math.sin(t*.22+d.p)*.02+t*d.v*.4)%1)*W, y=((d.y-t*d.v*.6)%1+1)%1*H;
      sx.fillStyle=`rgba(255,226,180,${S.dust*(.18+.18*Math.sin(t*1.3+d.p))})`;
      sx.beginPath();sx.arc(x,y,d.r,0,7);sx.fill();
    }
  }
  /* 빨려드는 속도선 */
  if(S.streak>.01){
    const n=few?18:70, R=Math.hypot(W,H)*.62;
    while(streaks.length<n)streaks.push({a:rnd(0,6.283),d:rnd(.05,1),v:rnd(.7,1.8),w:rnd(.6,2.4)});
    sx.lineCap='round';
    for(const s of streaks){
      s.d+=dt*s.v*(.4+s.d*1.6);if(s.d>1.05){s.d=rnd(.04,.25);s.a=rnd(0,6.283);}
      const c=Math.cos(s.a),n2=Math.sin(s.a),r1=s.d*R,r0=r1*(.68);
      sx.strokeStyle=`rgba(255,${190+(s.w*20|0)},120,${S.streak*Math.min(1,s.d*1.8)*.7})`;sx.lineWidth=s.w*(.4+s.d);
      sx.beginPath();sx.moveTo(f[0]+c*r0,f[1]+n2*r0);sx.lineTo(f[0]+c*r1,f[1]+n2*r1);sx.stroke();
    }
  }
  sx.globalCompositeOperation='source-over';
}

function init(){
  if(tier==='low'||!initGL())useLow();
  loadImages();
}
G.fx={
  init,resize,draw,sparks,sctx:sx,
  mouth:(L,g)=>mouthOf(placeLayer(L,g)),
  lower(){ if(tier==='high'){tier='mid';resize(W,H);} else if(tier==='mid'){useLow();} },
  get tier(){return tier;},
  clearSparks(){sx.clearRect(0,0,W,H);}
};
})();
