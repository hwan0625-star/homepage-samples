/* 효과음: 파일 없이 WebAudio 로 합성. 기본 꺼짐, 단추를 눌러야 켜짐 */
(()=>{
'use strict';
const AC=window.AudioContext||window.webkitAudioContext;
if(!AC)return;
const btn=document.createElement('button');
btn.type='button';btn.id='sound';btn.className='soundbtn';
const label=on=>{btn.innerHTML=on?'소리<span class="w"> 끄기</span>':'소리<span class="w"> 켜기</span>';btn.setAttribute('aria-pressed',on);};
label(false);document.querySelector('#openShelf').before(btn);
/* 폰: 소리 단추는 메뉴 안으로 (헤더가 좁아 잘리지 않게) */
{const mq=matchMedia('(max-width:860px)'),nav=document.querySelector('#siteNav'),place=()=>{if(mq.matches)nav.append(btn);else document.querySelector('#openShelf').before(btn)};place();mq.addEventListener?mq.addEventListener('change',place):mq.addListener(place)}

/* 장면별 크기: [불, 물레] */
const MIX=[[.5,0],[.16,.35],[0,.8],[.35,0],[.1,0],[1,0],[.14,0],[0,0],[0,0]];
let ctx,out,fire,wheel,noise,an,timer,on=false,last=-1;
const scene=()=>+document.body.dataset.scene||0;

function buffer(brown){
  const b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),d=b.getChannelData(0);
  let v=0;
  for(let i=0;i<d.length;i++){const w=Math.random()*2-1;v=brown?(v+.02*w)/1.02:w;d[i]=brown?v*3.2:v;}
  return b;
}
const gain=(v,to)=>{const g=ctx.createGain();g.gain.value=v;g.connect(to);return g;};
const filter=(type,f,q,to)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n;};
const loop=(buf,to)=>{const s=ctx.createBufferSource();s.buffer=buf;s.loop=true;s.connect(to);s.start();return s;};
const osc=(f,to,type='sine')=>{const o=ctx.createOscillator();o.type=type;o.frequency.value=f;o.connect(to);o.start();return o;};

function build(){
  ctx=new AC();
  an=ctx.createAnalyser();an.fftSize=1024;an.connect(ctx.destination);
  out=gain(.7,an);
  const brown=buffer(true);noise=buffer(false);
  fire=gain(0,out);
  loop(brown,filter('lowpass',420,.4,gain(.5,fire)));
  wheel=gain(0,out);
  osc(58,gain(.07,wheel));osc(116.5,gain(.025,wheel),'triangle');
  const swish=gain(.05,wheel);
  loop(noise,filter('bandpass',900,1.4,swish));
  const turn=ctx.createGain();turn.gain.value=.035;turn.connect(swish.gain);osc(1.25,turn);
}
/* 짧은 소리 한 번: 걸러 낸 잡음 */
function burst(type,f0,f1,dur,peak,q,to){
  const t=ctx.currentTime,s=ctx.createBufferSource(),g=gain(0,to),n=filter(type,f0,q,g);
  s.buffer=noise;s.connect(n);
  n.frequency.setValueAtTime(f0,t);n.frequency.exponentialRampToValueAtTime(f1,t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+Math.min(dur*.3,.25));g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.start(t,Math.random()*1.5,dur+.05);
}
/* 그릇 두드리는 맑은 소리 */
function chime(){
  const t=ctx.currentTime;
  [[1046,.16],[1573,.09],[2637,.04]].forEach(([f,p])=>{
    const g=gain(0,out),o=ctx.createOscillator();o.frequency.value=f;o.connect(g);
    g.gain.setValueAtTime(p,t);g.gain.exponentialRampToValueAtTime(.0001,t+1.4);
    o.start(t);o.stop(t+1.45);
  });
}
function apply(){
  const n=scene(),[f,w]=MIX[n]||[0,0],t=ctx.currentTime;
  fire.gain.setTargetAtTime(f,t,.5);wheel.gain.setTargetAtTime(w,t,.4);
  if(last>=0&&n!==last){
    burst('bandpass',200,n===5?1800:900,1.1,n===3||n===5?.5:.22,.8,out);
    if(n===6)setTimeout(()=>on&&chime(),500);
  }
  last=n;
}
function crackle(){
  const f=(MIX[scene()]||[0])[0];
  if(on&&f&&Math.random()<f*.55)burst('highpass',1500+Math.random()*3000,1200,.02+Math.random()*.05,.04+Math.random()*.22,1,fire);
}
function set(v){
  on=v;label(v);
  if(v){if(!ctx)build();ctx.resume();last=-1;apply();clearInterval(timer);timer=setInterval(crackle,90);}
  else{clearInterval(timer);ctx&&ctx.suspend();}
}
btn.addEventListener('click',()=>set(!on));
new MutationObserver(()=>on&&apply()).observe(document.body,{attributes:true,attributeFilter:['data-scene']});
document.addEventListener('click',e=>{if(on&&e.target.closest('[data-save],#save'))chime();},true);
document.addEventListener('visibilitychange',()=>{if(!on)return;document.hidden?ctx.suspend():ctx.resume();});
/* 확인용 */
window.G=window.G||{};
window.G.sound={get on(){return on;},get state(){return ctx?ctx.state:'none';},level(){if(!an)return 0;const d=new Float32Array(an.fftSize);an.getFloatTimeDomainData(d);return Math.sqrt(d.reduce((s,x)=>s+x*x,0)/d.length);}};
})();
