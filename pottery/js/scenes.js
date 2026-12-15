(()=>{'use strict';
const G=window.G,fx=G.fx,doc=document.querySelector('#doc'),hero=document.querySelector('#hero'),kiln=document.querySelector('#kiln');
const names=['가마 앞','공방','물레','초벌','유약','재벌','완성','내 선반','안내'],hash=['gate','studio','wheel','bisque','glaze','fire','done','shelf','info'],kp=[0,0,0,.4,.57,.79,1,1,1],dur=[800,800,800,1800,1200,1400,1600,600,600], labels=['들어가기','물레에 앉기','가마에 넣기','유약 입히기','다시 굽기','꺼내기','내 선반 보기','수업·예약 보기','처음으로'];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let seen=false;try{seen=localStorage.getItem('gongbang1250.seen')==='1'}catch{}
let raf=0,anchor=null,n=seen?2:0,queued=0,auto=false,autoTimer=0,transition=null,lastWheel=0,acc=0,wheelLocked=false,touch=null,prev=performance.now();
/* 2~6 은 코드 배경(#room)+빛, 0·1·7·8 은 멈춘 화면. shown = 지금 화면에 보이는 장면 */
const plain=s=>s>=2&&s<=6,C3=[200,72,24],C5=[255,150,60],C6=[255,226,190];
const REST=s=>{const [dark,heat,glow]=({3:[.55,.35,C3],4:[.15,0,C3],5:[.5,.6,C5],6:[0,.18,C6]})[s]||[0,0,C3],k=s>=3&&s<=6?1:0;
  return {dark,heat,glow,kp:kp[s],blend:k,disc:1-k,k,kin:s===3||s===5?1:0,veil:0,curve:s===2?{k:null,q:0}:k?{k:s,q:1}:null}};
const clamp=v=>v<0?0:v>1?1:v,smooth=v=>{v=clamp(v);return v*v*(3-2*v)},mix=(a,b,t)=>a+(b-a)*t;
let vs=REST(n),shown=n;
/* 물레(2) ↔ 가마(K) 한 줄 시간표. q 0=물레, 1=가마. 거꾸로·중간 되돌리기도 같은 줄 위에서 움직인다 */
function dip(K,q){const t=q*1800,end=REST(K),b=clamp((t-300)/1000),o=clamp((t-700)/1100),out=1-(1-o)*(1-o),dc=clamp(t/500);
  return {dark:t<700?.85*dc*dc:mix(.85,end.dark,out),heat:end.heat*out,glow:end.glow,kp:end.kp*smooth(o),
    blend:b<.5?4*b*b*b:1-Math.pow(-2*b+2,3)/2,disc:1-smooth((t-300)/400),k:smooth((t-1400)/400),kin:K===3||K===5?out:0,veil:0,curve:{k:K,q}}}
function blendState(a,to,p){const b=REST(to),e=smooth(p),v={veil:a.veil*(1-clamp(p*2)),curve:null};
  for(const key of ['dark','kp','blend','disc','k','kin'])v[key]=mix(a[key],b[key],e);
  v.heat=mix(a.heat,b.heat,e);v.glow=a.heat<.005?b.glow:b.heat<.005?a.glow:a.glow.map((c,i)=>mix(c,b.glow[i],e));
  if(to===6&&a.heat>.005&&a.glow!==C6){const h=.6;v.heat=p<h?a.heat*(1-smooth(p/h)):b.heat*smooth((p-h)/(1-h));v.glow=p<h?a.glow:b.glow}
  return v}
G.scene={n,kp:0,blend:0,disc:1,k:0,transition:false};
const intro=document.createElement('div');intro.className='intro';intro.innerHTML='<div class="intro-copy"><p class="intro-kicker">GONGBANG 1250</p><h1></h1><p class="intro-sub"></p><small>화면 속 그림: 예시 이미지(AI 제작)</small></div><button class="intro-skip">소개 건너뛰고 바로 물레로</button>';document.body.append(intro);intro.querySelector('button').onclick=()=>{stopAuto();queued=0;go(2)};
const room=document.querySelector('#room'),veil=document.querySelector('#veil'),stageEl=document.querySelector('#stage');
function stopAuto(){auto=false;clearTimeout(autoTimer)}
function wake(){if(!raf)raf=requestAnimationFrame(tick)}
function toAnchor(){const el=anchor&&document.getElementById(anchor);anchor=null;if(el)doc.scrollTop=Math.max(0,el.offsetTop-(innerWidth<=860?64:72))}
const automatic=document.createElement('button');automatic.className='auto-fire';automatic.textContent='자동으로 굽기';document.body.append(automatic);automatic.onclick=()=>{auto=true;go(4)};
const next=document.createElement('button');next.className='scene-next';document.body.append(next);
const dots=document.createElement('nav');dots.className='scene-dots';dots.setAttribute('aria-label','장면 이동');document.body.append(dots);
for(let i=0;i<=8;i++){const b=document.createElement('button');b.title=names[i];b.dataset.label=names[i];b.setAttribute('aria-label',(i+1)+'/9 '+names[i]);b.onclick=()=>{stopAuto();go(i)};dots.append(b)}
const shelf=document.createElement('section');shelf.className='shelf-scene';shelf.innerHTML='<h2>내 선반</h2><div class="shelf-rows"></div><div class="shelf-foot"><p class="shelf-empty"></p><button type="button">내 선반 열기</button></div>';document.body.append(shelf);shelf.querySelector('button').onclick=()=>document.querySelector('#openShelf').click();
const snapCache=new Map(),snapKey=i=>JSON.stringify(i);let shelfTok=0;
function renderShelfScene(){const rows=shelf.querySelector('.shelf-rows');rows.textContent='';const tok=++shelfTok,todo=[];const saved=G.pot.items();const base=G.pot.example();const ex=(name,glaze,h,rs)=>({...base,name:'예시 · '+name,glaze,h:base.h*h,r:base.r.map((v,i)=>v*rs(i/(base.r.length-1)))});const examples=[ex('달항아리',0,1,()=>1),ex('청자',1,1,()=>.8),ex('찻잔',2,.65,()=>.85),ex('청화 병',3,1.25,t=>t<.6?.82:Math.max(.42,.82-(t-.6)*2)),ex('백자 사발',0,.5,t=>.55+t*.55),ex('청자 호',1,.85,t=>1.05-Math.abs(t-.62)*.35)];const items=[...saved,...examples];for(let row=0;row<2;row++){const line=document.createElement('div');line.className='shelf-row';for(const item of items.slice(row*3,row*3+3)){const figure=document.createElement('figure'),img=document.createElement('img'),caption=document.createElement('figcaption');img.src=snapCache.get(snapKey(item))||G.pot.flat(item);img.alt=item.name;todo.push([img,item]);caption.textContent=item.name;figure.append(img,caption);line.append(figure)}rows.append(line)}shelf.querySelector('.shelf-empty').textContent=saved.length?'내 작품과 예시를 함께 보여드립니다.':'예시 작품입니다. 저장한 작품은 이 선반에 추가됩니다.';/* 무거운 그림은 장면이 열린 뒤 하나씩 (전환 막이 오래 닫혀 있지 않게) */const pump=()=>{if(tok!==shelfTok)return;const j=todo.shift();if(!j)return;const [im,it]=j,k=snapKey(it);let u=snapCache.get(k);if(!u){u=G.pot.snapshot(it,undefined,2);if(u)snapCache.set(k,u)}if(u&&im.isConnected)im.src=u;setTimeout(pump,40)};setTimeout(pump,transition?400:60)}
function renderUI(){const s=shown;document.body.dataset.scene=s;if(s===7)renderShelfScene();if(s<=1){if(!intro.contains(next))intro.querySelector('.intro-sub').after(next);next.after(intro.querySelector('.intro-skip'))}else if(next.parentNode!==document.body)document.body.append(next);intro.querySelector('h1').innerHTML=s===0?'흙은 불을 지나야<br>그릇이 됩니다':'한 타임에 네 명,<br>물레 하나에 한 사람';intro.querySelector('.intro-sub').textContent=s===0?'빚고, 말리고, 두 번 굽는 순서를 차례로 보여 드립니다':'처음이어도 두 시간이면 그릇 한 점을 빚습니다';next.textContent=labels[s];dots.querySelectorAll('button').forEach((b,i)=>{if(i===s)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});hero.classList.toggle('inactive',s!==2&&!transition);kiln.classList.toggle('active',(s>=3&&s<=6)||!!transition);G.pot.chrome();try{history.replaceState(null,'','#'+hash[s])}catch{}wake()}
function go(to){to=Math.max(0,Math.min(8,to));if(to===n&&!transition)return;const from=transition?(to===transition.to?transition.from:transition.to):n;
  const t={from,to,start:performance.now(),duration:dur[Math.max(n,to)]||600,a:vs};
  if(!(plain(shown)&&plain(to))){t.type='veil';if(to===shown){t.same=true;t.duration/=2}}
  else{const c=vs.curve,K=to===2?c&&c.k:to,q=to===2?0:1;
    if(!reduce&&c&&K&&(to===2||((c.k===null||c.k===K)&&c.q<1))){t.type='dip';t.K=K;t.q0=c.q;t.q1=q;t.duration=Math.max(1,Math.abs(q-c.q)*1800)}else t.type='blend'}
  if(reduce)t.duration=300;transition=t;G.scene.transition=true;renderUI();t.start=performance.now() /* 선반 그리기처럼 오래 걸리는 일은 시간에서 뺀다 */}
G.go=to=>{stopAuto();queued=0;go(to)};G.skip=()=>G.go(2);next.onclick=()=>{stopAuto();if(transition){input(1);return}go(n===8?2:n+1)};document.querySelector('.tofirst').onclick=()=>G.go(2);
function input(dir){stopAuto();if(transition){if(Math.sign(transition.to-transition.from)!==dir){queued=0;auto=false;go(transition.from)}else{queued=dir;/* 남은 시간을 절반으로(진행률은 그대로라 튀지 않는다) */const now=performance.now(),p=Math.min(1,(now-transition.start)/transition.duration);transition.duration=Math.max(1,transition.duration/2);transition.start=now-p*transition.duration}return}go(n+dir)}
addEventListener('wheel',e=>{const now=performance.now(),gap=now-lastWheel;lastWheel=now;if(n===8&&(doc.scrollTop>0||e.deltaY>0)){acc=0;return}e.preventDefault();if(transition){if(gap>120&&Math.abs(e.deltaY)>=60)input(Math.sign(e.deltaY));acc=0;return}if(wheelLocked){if(gap<120)return;wheelLocked=false}if(gap>120)acc=0;acc+=e.deltaY;if(Math.abs(acc)>=(n===8?80:60)){input(Math.sign(acc));acc=0;wheelLocked=true}},{passive:false});
addEventListener('touchstart',e=>{if(e.touches.length!==1)return;const t=e.touches[0];if(e.target.closest('button,a,dialog,input,textarea,select'))return;if(n===2&&G.pot.probe(t.clientX,t.clientY,true))return;touch={x:t.clientX,y:t.clientY,scroll:doc.scrollTop}},{passive:true});
addEventListener('touchend',e=>{if(!touch)return;const t=e.changedTouches[0],dy=t.clientY-touch.y;if(Math.abs(dy)>=56&&(n!==8||(touch.scroll<=0&&dy>70)))input(dy<0?1:-1);touch=null},{passive:true});
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,button'))return;let d=0;if(['ArrowDown','PageDown',' '].includes(e.key))d=1;if(['ArrowUp','PageUp'].includes(e.key))d=-1;if(n===8&&!transition&&e.key!=='Escape'&&!(d<0&&doc.scrollTop<=0))return;if(d){e.preventDefault();input(d)}else if(e.key==='Home'){e.preventDefault();G.go(0)}else if(e.key==='End'){e.preventDefault();G.go(8)}else if(e.key==='Escape')G.go(2)});
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const h=a.getAttribute('href').slice(1);if(a.classList.contains('mark')){e.preventDefault();G.go(0)}else if(['old','price','reserve'].includes(h)){e.preventDefault();G.go(8);anchor=h;if(n===8&&!transition)toAnchor()}else if(h==='hero'||h==='kiln'){e.preventDefault();G.go(h==='hero'?2:3)}},true);
/* 모바일 메뉴 */
{const hd=document.querySelector('#top'),mb=document.querySelector('#menuBtn'),setMenu=o=>{hd.classList.toggle('menu-open',o);mb.setAttribute('aria-expanded',o);mb.setAttribute('aria-label',o?'메뉴 닫기':'메뉴 열기')};
mb.onclick=e=>{e.stopPropagation();setMenu(!hd.classList.contains('menu-open'))};
document.addEventListener('click',e=>{if(hd.classList.contains('menu-open')&&(e.target.closest('#siteNav a')||!e.target.closest('#top')))setMenu(false)});
addEventListener('keydown',e=>{if(e.key==='Escape'&&hd.classList.contains('menu-open')){setMenu(false);mb.focus()}},true);
addEventListener('resize',()=>{if(innerWidth>860)setMenu(false)})}
/* 가마 안: 벽돌·바닥·내화판을 코드로 한 번만 그린다 */
const kbg=document.querySelector('#kilnbg'),kfire=document.querySelector('#kfire'),stopBtn=document.querySelector('#firestop');
let kkey='',kb=null,fireAt=-1e9,fireImg=null,fireKey='';
const hs=v=>{const x=Math.sin(v*127.1+31.7)*43758.5453;return x-Math.floor(x)};
function drawKiln(){const W=innerWidth,H=innerHeight,b=G.pot.kilnPlace(),port=W<=860,key=[W,H,b.x|0,b.y|0,b.s.toFixed(1)].join();if(key===kkey)return;kkey=key;kb=b;
  const d=Math.min(devicePixelRatio||1,2);kbg.width=W*d;kbg.height=H*d;const g=kbg.getContext('2d');g.setTransform(d,0,0,d,0,0);
  const yj=b.y-(port?.09:.11)*H,yv=yj-1.1*(H-yj),a=port?.7*W:Math.min(.4*W,.62*H),ys=yj-.28*H,rise=.14*H,hB=Math.max(18,.034*H),bw=3.1*hB,x0=b.x-a,x1=b.x+a,top=ys-rise;
  const away=(x,y,k)=>[b.x+(x-b.x)*k,yv+(y-yv)*k];
  g.fillStyle='#060404';g.fillRect(0,0,W,H);
  const arch=(grow)=>{g.beginPath();g.moveTo(x0-grow,yj);g.lineTo(x0-grow,ys);g.ellipse(b.x,ys,a+grow,rise+grow,0,Math.PI,Math.PI*2);g.lineTo(x1+grow,yj);g.closePath()};
  /* 옆벽 */
  for(const side of [-1,1]){const ex=b.x+side*a,k=14;g.beginPath();g.moveTo(ex,yj);g.lineTo(ex,ys);g.lineTo(...away(ex,ys,k));g.lineTo(...away(ex,yj,k));g.closePath();g.fillStyle='#1a1210';g.fill();
    g.strokeStyle='#0d0807';g.lineWidth=1.5;for(let i=0;i<4;i++){const y=ys+(yj-ys)*i/4;g.beginPath();g.moveTo(ex,y);g.lineTo(...away(ex,y,k));g.stroke()}}
  /* 뒷벽 벽돌 */
  g.save();arch(0);g.clip();g.fillStyle='#150f0c';g.fillRect(x0,top,2*a,yj-top);
  const cols=['#3b2a22','#33241d','#44312a'];let row=0;
  for(let y=yj-hB;y>top-hB;y-=hB,row++){let col=0;for(let x=x0-(row%2?bw/2:0);x<x1;x+=bw,col++){g.fillStyle=cols[hs(row*57+col)*3|0];g.fillRect(x+1,y+1,bw-2,hB-2)}}
  g.restore();
  /* 아치 테두리 한 줄 */
  const t=1.2*hB,n=Math.max(11,Math.round(Math.PI*(a+rise)/2/(hB*1.2)));
  for(let i=0;i<n;i++){const p=Math.PI+Math.PI*i/n,q=Math.PI+Math.PI*(i+1)/n,pt=(an,gr)=>[b.x+(a+gr)*Math.cos(an),ys+(rise+gr)*Math.sin(an)];
    g.beginPath();g.moveTo(...pt(p,0));g.lineTo(...pt(p,t));g.lineTo(...pt(q,t));g.lineTo(...pt(q,0));g.closePath();g.fillStyle=cols[hs(i+900)*3|0];g.fill();g.strokeStyle='#150f0c';g.lineWidth=2;g.stroke()}
  /* 바닥 */
  const k=(H-yv)/(yj-yv);g.beginPath();g.moveTo(x0,yj);g.lineTo(x1,yj);g.lineTo(b.x+Math.max(1.9,k)*a,H);g.lineTo(b.x-Math.max(1.9,k)*a,H);g.closePath();g.fillStyle='#241a15';g.fill();
  g.save();g.clip();g.strokeStyle='#120c0a';g.lineWidth=1.5;
  for(let i=1;i<=6;i++){const y=yj+(H-yj)*Math.pow(i/6,1.7);g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  for(let i=-4;i<=4;i++){const x=b.x+a*i/4;g.beginPath();g.moveTo(x,yj);g.lineTo(...away(x,yj,6));g.stroke()}
  g.restore();
  /* 내화판 */
  const yb=b.y-3*b.s,yf=b.y+3.4*b.s,hw=y=>16*b.s*(y-yv)/(b.y-yv),th=.9*b.s;
  g.beginPath();g.moveTo(b.x-hw(yb),yb);g.lineTo(b.x+hw(yb),yb);g.lineTo(b.x+hw(yf),yf);g.lineTo(b.x-hw(yf),yf);g.closePath();g.fillStyle='#4a3a31';g.fill();
  g.fillStyle='#231a16';g.fillRect(b.x-hw(yf),yf,2*hw(yf),th);g.fillStyle='rgba(255,200,160,.18)';g.fillRect(b.x-hw(yf),yf-1,2*hw(yf),1);
  /* 가장자리 어둠 */
  const D=port?Math.max(1.5*W,.7*H):Math.min(W,1.25*H),sh=g.createRadialGradient(b.x,yj,.12*D,b.x,yj,.5*D);sh.addColorStop(0,'rgba(6,4,4,0)');sh.addColorStop(1,'rgba(6,4,4,.96)');g.fillStyle=sh;g.fillRect(0,0,W,H)}
/* 벽에 어른거리는 불빛: 작은 화면에 그려 늘린다 */
function noise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),r=(a,b)=>hs(a*57.31+b*113.97);
  return mix(mix(r(xi,yi),r(xi+1,yi),u),mix(r(xi,yi+1),r(xi+1,yi+1),u),v)}
const fbm=(x,y)=>noise(x,y)*.57+noise(x*2.03,y*2.03)*.29+noise(x*4.01,y*4.01)*.14;
function drawFire(sec,glow){const port=innerHeight>innerWidth,w=port?45:80,h=port?80:45;if(kfire.width!==w){kfire.width=w;kfire.height=h;fireImg=null}
  const g=kfire.getContext('2d');fireImg=fireImg||g.createImageData(w,h);const px=fireImg.data,W=innerWidth,H=innerHeight,yj=kb.y-(W<=860?.09:.11)*H,R=Math.hypot(W,H)*.55;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=i/w*3,y=j/h*2,q=fbm(x,y-.12*sec),v=fbm(x+1.6*q,y+1.6*q-.2*sec),d=Math.max(0,1-Math.hypot(i/w*W-kb.x,j/h*H-yj)/R),o=(i+j*w)*4;
    px[o]=glow[0];px[o+1]=glow[1];px[o+2]=glow[2];px[o+3]=255*smooth((v-.45)/.4)*d*.55}
  g.putImageData(fireImg,0,0)}
if(reduce)stopBtn.hidden=true;
stopBtn.onclick=()=>{const on=!G.fireStopped;G.fireStopped=on?performance.now()/1000:0;stopBtn.setAttribute('aria-pressed',on);stopBtn.textContent=on?'불빛 켜기':'불빛 멈춤';wake()};
function kilnStep(now){room.style.setProperty('--kin',vs.kin.toFixed(3));if(vs.kin<=0)return;drawKiln();
  const s=shown;if(s!==3&&s!==5&&!transition)return;const key=kkey+'|'+(s===5?5:3);
  if((reduce||G.fireStopped)&&key===fireKey)return;if(key===fireKey&&now-fireAt<83)return;fireAt=now;fireKey=key;
  drawFire(reduce?4:(G.fireStopped||now/1000),vs.glow.map(Math.round))}
function resize(){kkey='';fx.resize(innerWidth,innerHeight);wake()}addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});G.kick=wake;doc.tabIndex=-1;fx.init();resize();
function tick(now){raf=0;
if(transition){const t=transition,{to}=t,p=clamp((now-t.start)/t.duration);
  if(t.type==='dip')vs={...dip(t.K,mix(t.q0,t.q1,p)),veil:t.a.veil*(1-clamp(p*2))};
  else if(t.type==='blend')vs=blendState(t.a,to,p);
  else if(t.same)vs=blendState(t.a,to,p);
  else if(p<.5)vs={...vs,veil:mix(t.a.veil,1,smooth(p*2))};
  else if(shown!==to){shown=to;vs={...REST(to),veil:1};G.scene.n=shown;Object.assign(G.scene,{kp:vs.kp,blend:vs.blend,disc:vs.disc,k:vs.k});renderUI();t.start=performance.now()-t.duration*.5}
  else vs={...vs,veil:smooth((1-p)*2)};
  if(p>=1){n=shown=to;transition=null;vs=REST(n);G.scene.n=n;G.scene.transition=false;renderUI();if(n===8){doc.focus({preventScroll:true});toAnchor()}else anchor=null;if(n===2)try{localStorage.setItem('gongbang1250.seen','1')}catch{};if(queued){const d=queued;queued=0;setTimeout(()=>go(n+d),0)}else if(auto&&n>=3&&n<6){autoTimer=setTimeout(()=>go(n+1),700)}else if(n>=6)auto=false}}
G.scene.n=shown;Object.assign(G.scene,{kp:vs.kp,blend:vs.blend,disc:vs.disc,k:vs.k});
veil.style.opacity=vs.veil.toFixed(3);automatic.style.opacity=vs.k.toFixed(3);
const flat=plain(shown);room.style.opacity=+flat;stageEl.classList.toggle('plain',flat);stageEl.classList.toggle('warm',shown===7);
if(flat)kilnStep(now);
if(flat){room.style.setProperty('--dark',vs.dark.toFixed(3));room.style.setProperty('--heat',vs.heat.toFixed(3));room.style.setProperty('--glow',vs.glow.map(Math.round).join(','))}
else{const place=G.pot.place(),focus=[place.x,place.y],geom={W:innerWidth,H:innerHeight,port:innerWidth<=860,focus,base:focus};
  const L=shown===0?[{k:'back'},null,{k:'exterior',z:1,at:focus},null]:shown===1?[{k:'back',z:1},{k:'potters',z:1},null,null]:[{k:'wall'},null,null,null];
  fx.draw({L,fire:0,portal:0,rush:0,haze:0,chroma:0,dim:shown===0?.08:shown===1?.2:.12,heat:0,flame:0,circle:100000,rim:0,vig:.35,warm:0,embers:0,dust:0,streak:0,f:focus},geom,now/1000,!!transition)}
G.pot.kick();if(transition||(!reduce&&!document.hidden&&n<7))wake()}
renderUI();if(location.hash==='#reserve'){anchor='reserve';if(n===8)toAnchor();else go(8)}
})();
