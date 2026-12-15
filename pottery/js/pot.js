(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───── 그릇 모양: 높이(cm)와 아래→위 반지름 10점 ───── */
const SHAPES={
  moon:  {h:19,  r:[4.6,6.8,8.6,9.8,10.4,10.3,9.5,7.9,5.7,5.1], name:'달항아리'},
  bottle:{h:23,  r:[4.0,6.0,7.0,7.1,6.2,4.6,2.9,2.0,1.9,2.9], name:'병'},
  bowl:  {h:8.5, r:[3.2,4.3,5.6,6.6,7.4,8.0,8.5,8.9,9.2,9.5], name:'사발'},
  jar:   {h:21,  r:[4.8,5.4,6.2,7.2,8.2,9.0,9.1,7.8,4.9,4.9], name:'항아리'},
  lump:  {h:6,   r:[6.8,7.2,7.3,7.1,6.7,6.1,5.3,4.3,3.2,2.4]}
};
const N=10,pot={h:SHAPES.lump.h,r:[...SHAPES.lump.r]};
let goal={h:SHAPES.moon.h,r:[...SHAPES.moon.r]},dirty=true,shapeName='달항아리';
if(calm){pot.h=goal.h;pot.r=[...goal.r]}

function setShape(k){const s=SHAPES[k];goal={h:s.h,r:[...s.r]};shapeName=s.name;mk.fill(0);
  $$('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.shape===k));touched()}
function touched(){dirty=true;infoDirty=true;kick()}
function custom(){shapeName='내가 빚은 모양';$$('[data-shape]').forEach(b=>b.setAttribute('aria-pressed','false'))}

/* Catmull-Rom 으로 부드럽게 */
function radius(r,t){const x=clamp(t)*(N-1),i=Math.min(N-2,Math.floor(x)),f=x-i,
  p0=r[Math.max(0,i-1)],p1=r[i],p2=r[i+1],p3=r[Math.min(N-1,i+2)];
  return .5*(2*p1+(p2-p0)*f+(2*p0-5*p1+4*p2-p3)*f*f+(3*p1-p0-3*p2+p3)*f*f*f)}

/* 단면: [반지름, 높이, 안쪽여부] 바닥 중심 → 굽 → 바깥벽 → 입술 → 안벽 → 안바닥 */
const WALL=.55,FOOT=.55,K=128;
/* 손자국: 누르는 동안 패이는 홈(press) + 남는 자국(mk) */
const mk=new Float32Array(K+1);let tipOff=[-1.3,0,1.3],cT=.5,cDir=-1,press=0,pressV=0,lastPress=0,band=0,wob=0;
const relief=i=>{let v=mk[i];if(press>.004){const d=((i/K)-cT)*(pot.h-FOOT),lo=Math.min(tipOff[0],tipOff[2])-1.15,hi=Math.max(tipOff[0],tipOff[2])+1.15;let g=0;
  for(const o of tipOff)g+=Math.exp(-(((d-o)/.56)**2));
  v+=press*(cDir<0?cDir*(.52*Math.min(g,1.2)-.24*(Math.exp(-(((d-lo)/.5)**2))+Math.exp(-(((d-hi)/.5)**2)))):cDir*.2*Math.exp(-d*d/4.5))}return v};
const reliefAt=t=>{const x=clamp(t)*K,i=Math.min(K-1,Math.floor(x));return lerp(relief(i),relief(i+1),x-i)};
const rad=t=>radius(pot.r,t)+reliefAt(t);
function profile(){
  const H=pot.h,r0=radius(pot.r,0),p=[[0,.3,0],[r0*.66,.3,0],[r0*.72,0,0],[r0*.9,0,0],[r0*.93,FOOT*.8,0]];
  for(let i=0;i<=K;i++){const t=i/K;p.push([radius(pot.r,t)+relief(i),FOOT+(H-FOOT)*t,0])}
  const top=radius(pot.r,1)+relief(K);
  for(let i=1;i<6;i++){const a=Math.PI*i/6;p.push([top-WALL/2+Math.cos(a)*WALL/2,H+Math.sin(a)*WALL*.55,.5])}
  const floor=1.2;
  for(let i=K;i>=0;i--){const y=floor+(H-floor)*i/K,t=(y-FOOT)/(H-FOOT);p.push([Math.max(.5,rad(t)-WALL),y,1])}
  p.push([0,floor,1]);return p}

function metrics(o=pot){
  let vol=0,clay=0,max=0;const H=o.h,n=60,dy=H/n,floor=1.2,dv=(H-floor)/n;
  for(let i=0;i<n;i++){const R=radius(o.r,(i+.5)/n),r=Math.max(0,R-WALL);max=Math.max(max,R);clay+=Math.PI*(R*R-r*r)*dy;
    const y=floor+dv*(i+.5),ri=Math.max(0,radius(o.r,clamp((y-FOOT)/(H-FOOT)))-.6);vol+=Math.PI*ri*ri*dv}
  clay+=Math.PI*radius(o.r,0)**2*1.2;
  return {h:H,d:max*2,ml:Math.round(vol/10)*10,kg:clay*1.9/1000}}

/* ───── WebGL ───── */
const cv=$('#gl'),gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
if(!gl)document.documentElement.classList.add('nogl');
const VS=`attribute vec3 p,n;attribute float k;
uniform mat4 P;uniform float a,e,dist,sc,H,wob;
varying vec3 vO,vN,vW;varying float vK;
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
void main(){float hh=clamp(p.y/H,0.,1.);vec3 pp=p;pp.x+=wob*hh*hh;vec3 q=ry(a)*(pp*sc);float c=cos(e),s=sin(e);mat3 tilt=mat3(1.,0.,0.,0.,c,s,0.,-s,c);
vec3 v=tilt*q;v.z-=dist;vO=p;vN=tilt*(ry(a)*n);vW=v;vK=k;gl_Position=P*vec4(v,1.);}`;
const FS=`precision highp float;
varying vec3 vO,vN,vW;varying float vK;
uniform float H,wet,fired,coat,melt,glaze,glow,mode,baseR,lx,time,warmK,al,ground;uniform vec3 body;uniform vec2 tc;uniform vec4 hs[4];uniform float hsOn;
float h3(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*nz(p)+.3*nz(p*2.13)+.2*nz(p*4.31);}
float crack(vec3 x){vec3 i=floor(x),f=fract(x);float a=8.,b=8.;
for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int w=-1;w<=1;w++){vec3 g=vec3(w,y,z);vec3 o=vec3(h3(i+g),h3(i+g+7.1),h3(i+g+13.7));
float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
vec3 n3(vec3 p){return vec3(nz(p),nz(p+17.3),nz(p+41.7))-.5;}
float leaf(vec2 q,float ang,float len,float wid){float c=cos(ang),s=sin(ang);q=mat2(c,-s,s,c)*q;q.x-=len;
return 1.-smoothstep(.8,1.05,length(q/vec2(len,wid*(1.-.35*q.x/len))));}
float painting(vec3 o){float y=o.y/H,th=atan(o.z,o.x),R=length(o.xz);
float wob=(nz(o*2.)-.5)*.012;
float ink=0.;
ink=max(ink,1.-smoothstep(.006,.011,abs(y-.14+wob)));ink=max(ink,1.-smoothstep(.003,.007,abs(y-.175+wob)));
ink=max(ink,1.-smoothstep(.003,.007,abs(y-.80+wob)));ink=max(ink,1.-smoothstep(.006,.011,abs(y-.835+wob)));
float per=2.0944,u=(mod(th+per*.5,per)-per*.5)*max(R,4.);
vec2 q=vec2(u,o.y-H*.47);float s=H/19.;q/=s;
float stem=q.y-(sin(q.x*.55)*1.6+q.x*.12);ink=max(ink,(1.-smoothstep(.08,.2,abs(stem)))*step(abs(q.x),5.6));
ink=max(ink,leaf(q-vec2(-3.4,-1.9),-.7,1.15,.42));ink=max(ink,leaf(q-vec2(-1.6,-1.1),-2.2,1.,.38));
ink=max(ink,leaf(q-vec2(1.7,1.55),.9,1.2,.44));ink=max(ink,leaf(q-vec2(3.5,1.7),-.5,1.05,.4));ink=max(ink,leaf(q-vec2(4.9,1.),.4,.7,.3));
vec2 b=q-vec2(.2,.65);float an=atan(b.y,b.x),rr=length(b),pet=1.15+.34*cos(an*5.);
ink=max(ink,(1.-smoothstep(pet-.12,pet,rr))*(.45+.55*smoothstep(.35,pet,rr)));ink=max(ink,1.-smoothstep(.2,.34,rr));
return ink*(.68+.45*fbm(o*3.));}
void main(){
 vec3 V=normalize(-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 vec3 L=normalize(vec3(-.55+lx,.75,.55)),L2=normalize(vec3(.8,.15,-.35));
 vec3 col;float spec,gloss,refl=0.,rings0=0.;
 if(mode>.5){
   float R=length(vO.xz);float ring=.5+.5*sin(R*9.+nz(vO*1.7)*2.);
   col=mix(vec3(.16,.155,.15),vec3(.26,.25,.24),ring*.35+fbm(vO*.8)*.5);
   if(N.y>.5)col*=mix(.28,1.,smoothstep(baseR*.75,baseR*1.75,R+vO.x*.25*step(0.,vO.x)));
   col=mix(col,vec3(1.,.47,.16),warmK*.18);
   spec=.25;gloss=28.;
 }else{
   float y=vO.y;
   float rings=sin(y*5.6+fbm(vO*.55)*5.)*smoothstep(.25,.75,nz(vec3(vO.x*.3,y*1.3,vO.z*.3)));
   rings0=sin(y*5.6+fbm(vO*.55)*2.);
   vec3 bump=vec3(0.,rings*.12*(wet+.2*(1.-melt)),0.);
   bump+=(vec3(nz(vO*3.),nz(vO*3.+5.),nz(vO*3.+9.))-.5)*(.07*wet+.04);
   vec3 N0=N;N=normalize(N+bump);
   col=body*(.92+.16*fbm(vO*1.4))*(1.+rings*.09*wet);
   col=mix(col,col*.86,wet*smoothstep(.55,.75,fbm(vec3(vO.x*.6,vO.y*2.2,vO.z*.6))));
   col+=(step(.86,nz(vO*11.))*-.12)*fired;
   float tb=tc.y*exp(-pow((y-tc.x)/2.,2.));col*=1.-.3*tb;
   spec=wet*.14+.03+tb*.55;gloss=mix(mix(9.,18.,wet),64.,tb);refl=wet*.018+tb*.07;
   float g=smoothstep(-.02,.02,y/H-(1.-coat*1.04));
   if(coat>0.){
     vec3 matte=glaze<.5?vec3(.83,.82,.78):glaze<1.5?vec3(.66,.69,.62):glaze<2.5?vec3(.42,.32,.28):vec3(.82,.81,.78);
     vec3 gz;
     if(glaze<.5){gz=vec3(.83,.845,.80)+(fbm(vO*.5)-.5)*.09;gz=mix(gz,vec3(.72,.79,.78),smoothstep(.5,.9,fbm(vO*.28)));gz-=smoothstep(.84,.93,nz(vO*6.))*.13;gz=mix(gz,vec3(.66,.74,.76),(1.-smoothstep(0.,H*.22,y))*.45);}
     else if(glaze<1.5){
       /* 청자: 흐린 농담, 입술은 얇게 비치고 아래는 두껍게 고임, 쇳점, 가는 빙렬 */
       gz=mix(vec3(.36,.53,.44),vec3(.55,.69,.57),smoothstep(.2,.8,fbm(vO*.27+2.)));
       gz*=.94+.12*fbm(vO*1.7);
       gz=mix(gz,vec3(.24,.41,.34),(1.-smoothstep(0.,H*.3,y))*.55);
       gz=mix(gz,vec3(.66,.69,.55),smoothstep(H-.55,H+.15,y)*.7);
       gz=mix(gz,vec3(.25,.23,.15),smoothstep(.87,.95,nz(vO*5.3))*.3);
       vec3 q=vO+n3(vO*1.1)*.8+n3(vO*3.7)*.22;
       /* 금이 안 보이는 곳은 계산도 건너뛴다(휴대폰 발열) */
       float v1=smoothstep(.32,.68,fbm(vO*.33+5.)),v2=smoothstep(.45,.72,fbm(vO*.5+11.));
       if(v1>0.)gz=mix(gz,vec3(.2,.27,.19),(1.-smoothstep(0.,.034,crack(q*.5)))*v1*.3);
       if(v2>0.)gz=mix(gz,vec3(.2,.27,.19),(1.-smoothstep(0.,.045,crack(q*1.35+23.)))*v2*.14);}
     else if(glaze<2.5){float d=fbm(vec3(vO.x*1.6,vO.y*.22,vO.z*1.6));
       gz=mix(vec3(.055,.04,.037),vec3(.42,.19,.07),smoothstep(.66,.9,d+smoothstep(.6,1.,y/H)*.28));
       gz=mix(gz,vec3(.5,.27,.12),smoothstep(H-.45,H,y));
       gz=mix(gz,vec3(.4,.2,.08),smoothstep(.72,.92,nz(vec3(vO.x*5.,vO.y*1.1,vO.z*5.)))*smoothstep(H*.35,H*.9,y)*.55);}
     else{gz=vec3(.84,.855,.83)+(fbm(vO*.5)-.5)*.07;
       if(vK<.25)gz=mix(gz,mix(vec3(.2,.33,.68),vec3(.05,.09,.32),fbm(vO*1.2)),clamp(painting(vO),0.,1.));}
     vec3 gc=mix(matte,gz,melt);
     if(glaze>2.5&&vK<.25)gc=mix(mix(matte,vec3(.38,.36,.40),clamp(painting(vO),0.,1.)),gz,melt);
     col=mix(col,gc,g);
     N=normalize(mix(N,N0+n3(vO*.62)*.075+n3(vO*2.4)*.016+vec3(0.,rings0*.016,0.),melt*g));
     spec=mix(spec,mix(.02,.85,melt),g);gloss=mix(gloss,mix(8.,230.,melt),g);refl=mix(refl,melt*(glaze>1.5&&glaze<2.5?.16:.11),g);
   }
 }
 float dif=max(dot(N,L),0.),wrap=dot(N,L)*.5+.5;
 float occ=vK>.75?mix(.34,1.,smoothstep(H*.25,H*1.04,vO.y)):mix(.72,1.,smoothstep(0.,H*.35,vO.y));
 if(mode>.5)occ=1.;
 vec3 lin=col*col;
 vec3 c=lin*(vec3(1.2,1.14,1.06)*(dif*.8+wrap*wrap*.35)+vec3(.15,.16,.19)*(N.y*.4+.8)+vec3(.35,.4,.5)*max(dot(N,L2),0.)*.45)*occ;
 vec3 Hh=normalize(L+V);c+=spec*pow(max(dot(N,Hh),0.),gloss)*vec3(1.)*(gloss>60.?1.1:.4);
 vec3 R=reflect(-V,N);
 float wx=-R.x,box=smoothstep(.22,.29,wx)*smoothstep(.72,.62,wx)*smoothstep(-.14,.02,R.y)*smoothstep(.8,.68,R.y);
 box*=(.35+.65*smoothstep(.008,.032,abs(wx-.46)))*(.35+.65*smoothstep(.008,.032,abs(R.y-.34)))*(.7+.6*smoothstep(-.1,.7,R.y));
 float strip=smoothstep(.62,.7,R.x)*smoothstep(.86,.78,R.x)*smoothstep(-.4,0.,R.y);
 float fres=pow(1.-max(dot(N,V),0.),3.);
 c+=refl*(box*3.4+strip*1.2+mix(.1,.7,smoothstep(-.2,.9,R.y)))*(.55+fres*2.5)*occ;
 if(mode<.5){float low=max(-N.y,0.);c+=(lin*.55+refl*.5)*vec3(.55,.45,.36)*low*occ;} /* 바닥에서 올라오는 빛 */
 if(mode<.5&&glow>0.){
   vec3 hot=glow<.5?mix(vec3(.12,.006,0.),vec3(.75,.1,.003),glow*2.):mix(vec3(.75,.1,.003),vec3(1.,.62,.2),glow*2.-1.);
   float flick=.85+.3*fbm(vO*.6+vec3(0.,-time*1.4,time*.5));
   float tex=.55+.9*fbm(vO*2.2)+.1*rings0;
   float rim=.5+.75*pow(1.-max(dot(N,V),0.),1.5);
   c=mix(c,hot*flick*tex*rim*(vK>.75?1.35:.92)+c*.3,smoothstep(0.,.6,glow)*.9);
 }
 if(hsOn>0.){float ao=0.,sh=0.;
  for(int i=0;i<4;i++){vec3 d=hs[i].xyz-vW;float r=hs[i].w,l=length(d);
   ao+=max(dot(N,d/l),0.)*min(1.,r*r/(l*l));
   float t=dot(d,L);if(t>0.)sh=max(sh,(1.-smoothstep(r*.5,r*1.45,length(d-t*L)))*smoothstep(0.,r,t));}
  c*=(1.-min(.85,ao)*hsOn)*(1.-.45*sh*hsOn);}
 if(mode<.5&&vK<.75)c*=1.-ground*.34*(1.-smoothstep(0.,1.2,vO.y)); /* 바닥에 놓인 굽 둘레의 그늘 */
 c=c/(1.+c*.12);
 gl_FragColor=vec4(sqrt(clamp(c,0.,1.))*al,al);
}`;
let prog,U={},A={},potBuf,wheelBuf;
if(gl){
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));return o};
  prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);
  ['P','a','e','dist','sc','H','wet','fired','coat','melt','glaze','glow','mode','baseR','lx','time','body','wob','tc','hs','hsOn','warmK','al','ground'].forEach(n=>U[n]=gl.getUniformLocation(prog,n));
  ['p','n','k'].forEach(n=>{A[n]=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(A[n])});
  gl.enable(gl.DEPTH_TEST);
}
/* 단면을 한 바퀴 돌려 면 만들기 */
const SEG=128;
function lathe(prof,buf){
  const K2=prof.length,v=new Float32Array((SEG+1)*K2*7);let o=0;
  const nrm=prof.map((p,i)=>{const a=prof[Math.max(0,i-1)],b=prof[Math.min(K2-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [dy/l,-dx/l]});
  for(let s=0;s<=SEG;s++){const t=s/SEG*Math.PI*2,c=Math.cos(t),sn=Math.sin(t);
    for(let i=0;i<K2;i++){const [r,y,k]=prof[i],[nr,ny]=nrm[i];v[o++]=r*c;v[o++]=y;v[o++]=r*sn;v[o++]=nr*c;v[o++]=ny;v[o++]=nr*sn;v[o++]=k}}
  if(!buf){buf={v:gl.createBuffer(),i:gl.createBuffer()};
    const idx=[];for(let s=0;s<SEG;s++)for(let i=0;i<K2-1;i++){const a=s*K2+i,b=a+K2;idx.push(a,b,a+1,b,b+1,a+1)}
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf.i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);buf.n=idx.length}
  gl.bindBuffer(gl.ARRAY_BUFFER,buf.v);gl.bufferData(gl.ARRAY_BUFFER,v,gl.DYNAMIC_DRAW);return buf}
function draw(buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf.v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buf.i);
  gl.vertexAttribPointer(A.p,3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(A.n,3,gl.FLOAT,false,28,12);gl.vertexAttribPointer(A.k,1,gl.FLOAT,false,28,24);
  gl.drawElements(gl.TRIANGLES,buf.n,gl.UNSIGNED_SHORT,0)}
if(gl)wheelBuf=lathe([[0,-1.6,0],[12.3,-1.6,0],[12.6,-1.3,0],[12.6,-.3,0],[12.3,-.02,0],[12,0,0],[11.5,0,0],[8,0,0],[4,0,0],[0,0,0]]);

/* ───── 화면 배치 ───── */
const hero=$('#hero'),heroStage=$('#heroStage'),kilnStage=$('#kilnStage'),kiln=$('#kiln'),room=$('#room'),guide=heroStage.querySelector('.guide');
const E=.28,E_TOP=1.4,DIST=95,KILN_DROP=1.8;
/* 위에서 보기: eNow 는 화면에 그릴 때의 기울기. 저장 그림·선반·가마는 항상 E */
let eNow=E,topK=0,topGoal=0,topS=0,topHover=null,overBtn=false;
let W=0,Hh=0,dpr=1,view={x:0,y:0,s:10},blend=0,kp=0,spin=0,glaze=0,mouseX=0,lx=0,running=false,last=0,infoDirty=true,dragging=null;
const vis={hero:true,kiln:false};let fadeAt=0;
function resize(){if(dragging?.top)release();topS=0;dpr=Math.min(devicePixelRatio||1,2);W=cv.clientWidth;Hh=cv.clientHeight;cv.width=W*dpr;cv.height=Hh*dpr;hcv.width=W*dpr;hcv.height=Hh*dpr;hand.drawn=false;
  const e=$('#embers');e.width=e.clientWidth;e.height=e.clientHeight;kick()}
/* 무대 사각형 안에서 그릇 바닥 위치와 1cm 당 픽셀 */
function place(el){const b=heroStage.getBoundingClientRect(),s=Math.min(b.width/27,b.height/32); return {x:innerWidth*(innerWidth<=860?.5:.6),y:b.bottom-s*5.8,s,top:b.top,bottom:b.bottom}}
/* 월드 좌표 → 화면 픽셀 */
function project(x,y,z){const c=Math.cos(eNow),s=Math.sin(eNow),vy=y*c-z*s,vz=y*s+z*c-DIST,f=view.s*DIST;
  return [view.x+f*x/-vz,view.y-f*vy/-vz]}

/* ───── 가마 단계 ───── */
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const WET=[.44,.34,.27],DRY=[.70,.62,.54],BISQ=[.84,.60,.47],DONE=[.74,.62,.49];
function curve(p,pts){for(let i=1;i<pts.length;i++)if(p<=pts[i][0]){const [a,va]=pts[i-1],[b,vb]=pts[i];return lerp(va,vb,ss(a,b,p))}return pts[pts.length-1][1]}
function state(p){
  const T=curve(p,[[0,20],[.1,24],[.24,90],[.35,800],[.4,800],[.47,25],[.57,25],[.72,1250],[.79,1250],[.9,60],[1,24]]);
  const wet=1-ss(.1,.24,p),bis=ss(.28,.4,p),fin=ss(.65,.75,p);
  return {T,wet,body:mix3(mix3(mix3(WET,DRY,1-wet),BISQ,bis),DONE,fin),fired:bis,coat:ss(.46,.57,p),melt:ss(.66,.76,p),
    glow:T<500?0:clamp((T-500)/750),sc:1-.13*ss(.62,.8,p)}}
const steps=$$('.step'),STEP_AT=[0,.12,.28,.45,.61,.82],kText=$('#ktext'),kLabel=$('#kLabel'),railSpans=$$('#rail span'),
  KLABEL=['1/6 성형','2/6 건조','3/6 초벌','4/6 유약','5/6 재벌','6/6 완성'],
  RAIL=[[0,0],[.12,.2],[.4,.4],[.57,.6],[.79,.8],[1,1]],
  hintEl=$('#hint'),shadowEl=$('#plateShadow'),heroCopy=$('.hero-copy');
let fitK=1;
/* 그릇이 글 묶음에 닿지 않게 줄이는 배율. 물레 판 위치는 그대로 */
function fitTarget(a){if(dragging)return fitK;
  const ext=pot.h*.96+radius(pot.r,1)*.28+.6;let top=78;
  if(innerWidth<=860)top=lerp(heroCopy.getBoundingClientRect().bottom,kText.getBoundingClientRect().bottom,blend)+8;
  return Math.max(.45,Math.min(1,.92*(a.y-top)/(ext*a.s)))}
const heat=$('#heat'),degEl=$('#deg'),degNote=$('#degNote'),glz=$('#glazes'),railFill=$('#rail i');
let lastStep=-1,st=state(0);

/* 불티 */
const ec=$('#embers'),eg=ec.getContext('2d'),embers=Array.from({length:16},()=>({x:Math.random(),y:Math.random(),v:.04+Math.random()*.14,s:.6+Math.random()*2,p:Math.random()*7}));
function drawEmbers(dt,t){if(window.G?.fireStopped){dt=0;t=window.G.fireStopped}eg.clearRect(0,0,ec.width,ec.height);if(st.glow<=0||calm)return;
  for(const m of embers){m.y-=m.v*dt*(.5+st.glow);if(m.y<0){m.y=1.02;m.x=Math.random()}
    const x=(m.x+Math.sin(t*1.3+m.p)*.012)*ec.width,y=m.y*ec.height;
    eg.fillStyle=`rgba(255,${130+90*m.y|0},60,${st.glow*m.y*.7})`;eg.fillRect(x,y,m.s,m.s*2.2)}}

/* 줄어든 만큼 보여주는 점선 */
function ghost(){eg.save();const b=ec.getBoundingClientRect(),a=ss(.64,.72,kp)*(1-ss(.9,.97,kp));if(a<=0){eg.restore();return}
  eg.setLineDash([4,5]);eg.strokeStyle=`rgba(255,255,255,${a*.8})`;eg.lineWidth=1.2;
  for(const side of [-1,1]){eg.beginPath();for(let i=0;i<=40;i++){const t=i/40,[x,y]=project(side*radius(pot.r,t),FOOT+(pot.h-FOOT)*t,0);i?eg.lineTo(x-b.left,y-b.top):eg.moveTo(x-b.left,y-b.top)}eg.stroke()}
  eg.restore()}

/* ───── 그리기 ───── */
function build(){if(dirty){potBuf=lathe(profile(),potBuf);dirty=false}}
function paint(w,h,v,s,live,ang,tm){
  gl.uniform1f(U.hsOn,0); /* 손 그늘 없음 */
  gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const f=v.s*DIST,n=10,fa=300,ox=v.x/w*2-1,oy=1-v.y/h*2;
  gl.uniformMatrix4fv(U.P,false,[2*f/w,0,0,0, 0,2*f/h,0,0, -ox,-oy,-(fa+n)/(fa-n),-1, 0,0,-2*fa*n/(fa-n),0]);
  gl.uniform1f(U.e,live?eNow:E);gl.uniform1f(U.dist,DIST);gl.uniform1f(U.lx,live?lx:0);gl.uniform1f(U.time,tm);
  gl.uniform1f(U.H,pot.h);gl.uniform1f(U.baseR,radius(pot.r,0)*s.sc);gl.uniform1f(U.a,ang);
  gl.uniform1f(U.wob,0);gl.uniform2f(U.tc,0,0);gl.uniform1f(U.warmK,live?blend:0);
  const disc=live?window.G?.scene?.disc??1:0; /* 원반은 물레 장면에만 */
  if(disc>.001){gl.uniform1f(U.al,disc);gl.uniform1f(U.mode,1);gl.uniform1f(U.sc,1);gl.uniform1f(U.glow,0);draw(wheelBuf)}
  gl.uniform1f(U.al,1);gl.uniform1f(U.ground,live?1-disc:0);
  if(live){
    gl.uniform1f(U.wob,wob*(1-blend));gl.uniform2f(U.tc,FOOT+(pot.h-FOOT)*cT,band*s.wet)}
  gl.uniform1f(U.mode,0);gl.uniform1f(U.sc,s.sc);gl.uniform1f(U.wet,s.wet);gl.uniform1f(U.fired,s.fired);gl.uniform1f(U.coat,s.coat);
  gl.uniform1f(U.melt,s.melt);gl.uniform1f(U.glaze,glaze);gl.uniform1f(U.glow,s.glow);gl.uniform3fv(U.body,s.body);draw(potBuf)}

/* 위에서 볼 때의 배치: 무대 가운데에 원반까지 들어가게. 끄는 동안에는 크기를 바꾸지 않는다 */
function topView(a){
  const r=heroStage.getBoundingClientRect(),c=Math.cos(E_TOP),s=Math.sin(E_TOP),small=innerWidth<=860,room=small?LIFT*.5:0;
  if(!dragging||!topS){let R=12.8;for(let i=0;i<=20;i++){const t=i/20;R=Math.max(R,rad(t)*DIST/(DIST-yOf(t)*s))}
    const half=Math.min(a.x-r.left,r.right-a.x,(r.height-room)/2);topS=Math.max(3,(half-4)/R)}
  const yM=pot.h*.6;
  return {x:a.x,y:(r.top+r.bottom)/2-room*.5+topS*yM*c*DIST/(DIST-yM*s),s:topS}}
function setTop(on){
  on=+!!on;if(on===topGoal)return;
  if(dragging)release();
  topGoal=on;topS=0;topHover=null;ptr.side=0;setCursor('');showGuide(null);
  viewBtn.setAttribute('aria-pressed',!!on);viewBtn.textContent=on?'옆에서 보기':'위에서 보기';
  hintEl.textContent=on?'입구 둘레를 잡고 안팎으로':HINT;
  leadEl.innerHTML=on?'위에서는 <b>입구 둘레를 잡고 안팎으로 끌면</b> 넓어지고 좁아집니다.':LEAD;hintEl.classList.remove('gone');
  if(calm)topK=on;kick()}

/* ───── 루프 ───── */
function frame(now){
  const dt=Math.max(0,Math.min(.05,(now-last)/1000||.016));last=now;const t=now/1000;
  const scene=window.G?.scene||{n:2,kp:0,blend:0};
  const kpT=scene.kp,bT=scene.blend;
  kp=kpT;blend=bT;vis.hero=scene.n===2||scene.transition;vis.kiln=(scene.n>=3&&scene.n<=6)||scene.transition;
  hero.style.setProperty('--o',clamp(1-blend*4.5).toFixed(3));kiln.style.setProperty('--k',(scene.k??0).toFixed(3));
  if(topGoal&&(scene.n!==2||scene.transition))setTop(0);
  if(topK!==topGoal)topK=calm?topGoal:clamp(topK+(topGoal?dt:-dt)/.55);
  const tk=ss(0,1,topK)*(1-clamp(blend*6));eNow=lerp(E,E_TOP,tk);
  if(ptr.in&&!dragging)hover();
  handStep(dt);

  /* 모양이 목표를 따라감 */
  if(!dragging){let moving=0;const k=calm?1:1-Math.exp(-dt*(pot.h<7?2.6:7));
    moving+=Math.abs(goal.h-pot.h);pot.h=lerp(pot.h,goal.h,k);
    for(let i=0;i<N;i++){moving+=Math.abs(goal.r[i]-pot.r[i]);pot.r[i]=lerp(pot.r[i],goal.r[i],k)}
    if(moving>.01){dirty=true;infoDirty=true}}

  /* 손이 닿은 자리: 눌린 홈, 젖은 띠, 남는 자국, 흔들림 */
  const wall=!!dragging&&!dragging.rim;
  if(wall){cT=dragging.t;const d=dragging.inside?1:-1;cDir=calm?d:lerp(cDir,d,1-Math.exp(-dt*14));
    const q=1-Math.exp(-dt*4),H=pot.h-FOOT;for(let j=0;j<=K;j++){const d=((j/K)-cT)*H;let w=0;for(const o of tipOff)w+=Math.exp(-(((d-o)/.42)**2));
      if(w>.02)mk[j]=lerp(mk[j],cDir*.075,Math.min(1,w)*q)}}
  if(calm)press=+wall;else{pressV+=((+wall-press)*380-pressV*24)*dt;press+=pressV*dt;if(!wall&&Math.abs(press)<.004&&Math.abs(pressV)<.05)press=pressV=0}
  if(press!==lastPress||wall){dirty=true;lastPress=press}
  band=wall?Math.min(1,band+dt*7):calm?0:band*Math.exp(-dt*1.3);if(band<.004)band=0;
  wob*=Math.exp(-dt*(dragging?1.5:3.2));if(Math.abs(wob)<.002)wob=0;

  st=state(vis.kiln?kp:0);
  if(vis.kiln){
    degEl.textContent=Math.round(st.T).toLocaleString('ko-KR');
    degNote.textContent=kp>.8&&st.T<600?(st.T<60?'다 식었습니다':'식히는 중'):st.T<30?'작업실 온도':st.T<200?'말리는 중':st.T<600?'올라가는 중':st.T<900?'붉게 달아오름':st.T<1150?'주황빛':'흰빛에 가까움';
    let i=0;STEP_AT.forEach((v,j)=>{if(kp>=v)i=j});
    if(i!==lastStep){steps.forEach((s,j)=>s.classList.toggle('on',j===i));railSpans.forEach((s,j)=>{s.classList.toggle('on',j===i);s.classList.toggle('done',j<=i);j===i?s.setAttribute('aria-current','step'):s.removeAttribute('aria-current')});lastStep=i;
      kLabel.textContent=KLABEL[i];kText.dataset.step=i;kText.classList.remove('rise');void kText.offsetWidth;kText.classList.add('rise')}
    glz.classList.toggle('on',scene.n>=4&&scene.n<=6);let fi=1;while(fi<RAIL.length-1&&kp>RAIL[fi][0])fi++;const [ka,va]=RAIL[fi-1],[kb,vb]=RAIL[fi];railFill.style.transform=`scaleX(${va+(vb-va)*clamp((kp-ka)/(kb-ka))})`;
    const g=st.glow;heat.style.opacity=ss(0,.5,g);
    heat.style.background=`radial-gradient(ellipse at 50% 58%,rgba(190,${55+55*g|0},20,${.15+g*.3}) 0%,rgba(58,20,8,.8) 40%,#0f0705 78%)`;
  }else{heat.style.opacity=0;lastStep=-1}

  const covered=!vis.hero&&!vis.kiln;let fitting=false;
  if(gl&&!covered){
    /* 가마에는 원반이 없으니 그 두께만큼 아래에 앉힌다 */
    const a=place(heroStage),b={...a,y:a.y+a.s*KILN_DROP};
    view={x:lerp(a.x,b.x,blend),y:lerp(a.y,b.y,blend),s:lerp(a.s,b.s,blend)};
    const ft=fitTarget(view);fitK=calm?ft:lerp(fitK,ft,1-Math.exp(-dt*9));fitting=Math.abs(ft-fitK)>.003;view.s*=fitK;
    if(tk>0){const T=topView(a);view={x:view.x,y:lerp(view.y,T.y,tk),s:lerp(view.s,T.s,tk)}}
    /* 그림자: 원반 밑 큰 그림자 → 원반이 없으면 굽에 붙은 접지 그림자(가로 = 굽 지름 1.6배) */
    const disc=scene.disc??1,foot=radius(pot.r,0)*.93*st.sc*view.s,sw=lerp(foot*3.2,view.s*lerp(28,31,tk),disc),sh=lerp(foot*1.2,view.s*lerp(9,31,tk),disc),sy=lerp(view.y+foot*.12,view.y+view.s*lerp(3.4,.4,tk),disc);
    shadowEl.style.cssText=`width:${sw}px;height:${sh}px;transform:translate(${view.x-sw/2}px,${sy-sh/2}px)`;shadowEl.classList.toggle('contact',disc<.5);
    room.style.setProperty('--gx',view.x.toFixed(1)+'px');room.style.setProperty('--gy',view.y.toFixed(1)+'px');
    if(vis.hero){const hr=heroStage.getBoundingClientRect();hintEl.style.left=`${view.x-hr.left}px`;hintEl.style.top=`${Math.min(view.y+view.s*lerp(6.4,13.6,tk),hr.bottom-30)-hr.top}px`}
    if(!calm)spin+=dt*lerp(2.1*(dragging?.7:1),.35,blend);
    lx=lerp(lx,mouseX*.7,.06);
    build();paint(W,Hh,view,st,true,spin,calm?0:t);
  }
  if(gl)drawHand(dt);
  if(vis.kiln){drawEmbers(dt,t);ghost()}
  if(infoDirty)info();
  const settling=blend!==bT||kp!==kpT,busy=dragging||dirty||press!==0||band>0||wob!==0||drops.length||hand.busy||fitting||topK!==topGoal;
  if((!covered&&!document.hidden&&!calm)||settling||busy)requestAnimationFrame(frame);else running=false;
}
function kick(){if(!running){running=true;last=performance.now();requestAnimationFrame(frame)}}

/* ───── 손으로 빚기 ───── */
const ptr={x:0,y:0,in:false,side:0},LIFT=92,yOf=t=>FOOT+(pot.h-FOOT)*t; /* LIFT: 휴대폰에서 손(=흙에 닿는 점)이 손가락 위로 뜨는 높이 */
/* 방위 phi(0=옆 윤곽선, 90°=정면)에서 화면 y가 가장 가까운 높이 */
function tAt(y,phi){let bt=0,bd=1e9;const c=Math.cos(phi),s=Math.sin(phi);
  for(let i=0;i<=40;i++){const t=i/40,r=rad(t),d=Math.abs(project(r*c,yOf(t),r*s)[1]-y);if(d<bd){bd=d;bt=t}}return bt}
/* 포인터가 그릇의 어디에 닿는지: 높이(t), 방위(phi), 좌우(side), 입술인지(rim) */
function probe(x,y,touch){
  if(!gl||blend>.02)return null;
  if(topK>0||topGoal)return topK===1&&topGoal?probeTop(x,y,touch):null;
  let lift=0;
  if(touch){ /* 그릇을 바로 짚으면 짚은 자리가 눌리고, 그 아래를 짚으면 손가락 위 LIFT 자리가 눌린다 */
    const ty=project(0,pot.h,0)[1],by=project(0,FOOT,0)[1];let wide=0;
    for(let i=0;i<=20;i++)wide=Math.max(wide,project(rad(i/20),yOf(i/20),0)[0]-view.x);
    if(Math.abs(x-view.x)>wide+40||y<ty-30||y>by+LIFT+30)return null;
    lift=y>by+6?LIFT:0;y=clamp(y-lift,ty,by)}
  let best=null;
  for(let i=0;i<=40;i++){const t=i/40,[px,py]=project(rad(t),yOf(t),0),d=Math.abs(py-y);
    if(!best||d<best.d)best={d,t,half:px-view.x,py}}
  const dx=Math.abs(x-view.x);
  if(!touch&&(best.d>30||dx>best.half+38))return null;
  const rim=best.t>.96&&dx<best.half*.72;let t=best.t,phi=0;
  if(rim)phi=Math.acos(clamp(dx/best.half));
  else if(dx<best.half)for(let k=0;k<2;k++){ /* 앞면을 짚었을 때: 그 점을 지나는 높이와 방위 */
    const half=project(rad(t),yOf(t),0)[0]-view.x;phi=clamp(Math.acos(clamp(dx/Math.max(1,half))),0,1.2);t=tAt(y,phi)}
  else t=tAt(y,0); /* 옆 윤곽: 손끝 높이 = 패이는 높이 */
  return {...best,t,phi,rim,lift,side:x<view.x?-1:1}}
/* 위에서 볼 때: 입구 안쪽·둘레는 입구(t=1), 그 바깥은 보이는 어깨·배 */
function ring(t){const [cx,cy]=project(0,yOf(t),0);return {cx,cy,R:project(rad(t),yOf(t),0)[0]-cx}}
function probeTop(x,y,touch){
  const m=ring(1);let max=m.R,maxT=1;
  for(let i=0;i<40;i++){const q=ring(i/40);if(q.R>max){max=q.R;maxT=i/40}}
  const reach=max+(touch?20:34),lift=!touch||Math.hypot(x-m.cx,y-m.cy)<=reach?0:LIFT,py=y-lift,d0=Math.hypot(x-m.cx,py-m.cy); /* 그릇을 바로 짚으면 짚은 자리, 아래를 짚으면 LIFT 위 */
  if(d0>reach)return null;
  const rim=d0<=m.R+26;let t=1;
  if(!rim){t=maxT;for(let i=40;i>=0;i--){const q=ring(i/40);if(Math.hypot(x-q.cx,py-q.cy)<=q.R){t=i/40;break}}}
  const q=ring(t);
  return {top:true,lift,t,rim,phi:0,side:1,rho:Math.hypot(x-q.cx,py-q.cy),th:Math.atan2(py-q.cy,x-q.cx)}}
function showGuide(g){if(!g){guide.classList.remove('on');return}
  const b=heroStage.getBoundingClientRect(),[px,py]=project(radius(pot.r,g.t),yOf(g.t),0),half=px-view.x;
  guide.style.cssText=`width:${half*2+36}px;transform:translate(${view.x-b.left-half-18}px,${py-b.top}px)`;guide.classList.add('on')}
/* 손이 보이면 누를 수 있다. 중심선 근처에서는 6px 넘어가야 좌우가 바뀐다 */
function hover(){
  if(topK>0||topGoal){topHover=overBtn?null:probe(ptr.x,ptr.y,false);setCursor(topHover?'none':'');return}
  const g=overBtn?null:probe(ptr.x,ptr.y,false);showGuide(g);
  if(!g){ptr.side=0;setCursor('');return}
  if(!ptr.side)ptr.side=g.side;else if((ptr.x-view.x)*ptr.side<-6)ptr.side=-ptr.side;
  setCursor('open',handDir(ptr.side,g.rim))}
heroStage.addEventListener('pointerdown',e=>{
  if(dragging||e.button>0||e.target.closest('button'))return;
  const touch=e.pointerType!=='mouse',g=probe(e.clientX,e.clientY,touch);if(!g)return;
  if(!touch){ptr.x=e.clientX;ptr.y=e.clientY;ptr.in=true;if(!g.top){hover();g.side=ptr.side||g.side;setCursor('grab',handDir(g.side,g.rim))}else setCursor('none')}
  dragging={...g,id:e.pointerId,touch,y:e.clientY,lx:e.clientX,px:e.clientX,py:e.clientY,h:pot.h,acc:-13,inside:false};
  try{heroStage.setPointerCapture(e.pointerId)}catch{}
  hintEl.classList.add('gone');guide.classList.remove('on');custom();kick();if(!touch)e.preventDefault()});
heroStage.addEventListener('pointermove',e=>{
  const d=dragging;
  if(!d){if(e.pointerType==='mouse'){ptr.x=e.clientX;ptr.y=e.clientY;ptr.in=true;hover();kick()}return}
  if(e.pointerId!==d.id)return;
  d.px=e.clientX;d.py=e.clientY;
  if(!d.touch){ptr.x=e.clientX;ptr.y=e.clientY}
  const y=e.clientY-(d.touch?d.lift:0); /* 흙에 닿는 높이 */
  if(d.top){ /* 위에서: 중심에서 바깥으로 끌면 넓어지고 안으로 밀면 좁아진다 */
    const q=ring(d.t),rho=Math.hypot(e.clientX-q.cx,y-q.cy),per=view.s*DIST/(DIST-yOf(d.t)*Math.sin(eNow)),dr=(rho-d.rho)/per;
    d.rho=rho;if(rho>8)d.th=Math.atan2(y-q.cy,e.clientX-q.cx);
    for(let i=0;i<N;i++){const w=Math.exp(-(((i/(N-1))-d.t)**2)/(d.rim?.012:.028));pot.r[i]=clamp(pot.r[i]+dr*w,1.6,11.5)}
    d.acc=clamp(d.acc+dr*per,-15,15);if(d.acc>=13)d.inside=true;else if(d.acc<=-13)d.inside=false}
  else if(d.rim)pot.h=clamp(d.h+(d.y-e.clientY)/view.s,6,26);
  else{
    /* 손끝 높이는 포인터를 따라 미끄러지고, 좌우로 민 만큼 그 둘레의 흙이 움직인다 */
    d.t=tAt(y,d.phi);const ddx=(e.clientX-d.lx)*d.side/view.s;d.lx=e.clientX;
    for(let i=0;i<N;i++){const w=Math.exp(-(((i/(N-1))-d.t)**2)/.028);pot.r[i]=clamp(pot.r[i]+ddx*w,1.6,11.5)}
    /* 안으로 밀면 손끝 자리가 패이고, 바깥으로 넓히면(안쪽 손이 미는 셈) 살짝 부푼다 */
    d.acc=clamp(d.acc+ddx*view.s,-15,15);if(d.acc>=13)d.inside=true;else if(d.acc<=-13)d.inside=false;
    if(!calm){const push=Math.abs(ddx);wob=clamp(wob+ddx*.05*(Math.random()<.5?-1:1),-.4,.4);
      if(push*view.s>2.5&&drops.length<24&&Math.random()<.45)drops.push({x:d.touch?e.clientX:silAt(y,d.side),y,vx:d.side*(30+Math.random()*110),vy:-(30+Math.random()*150),l:.5+Math.random()*.25,r:.9+Math.random()*1.5})}}
  goal={h:pot.h,r:[...pot.r]};dirty=true;infoDirty=true});
const release=e=>{if(!dragging||(e&&e.pointerId!==dragging.id))return;const touch=dragging.touch;dragging=null;
  if(!touch){if(ptr.in)hover();else{setCursor('');showGuide(null)}}else showGuide(null);kick()};
heroStage.addEventListener('pointerup',release);heroStage.addEventListener('pointercancel',release);heroStage.addEventListener('lostpointercapture',release);
heroStage.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){ptr.x=e.clientX;ptr.y=e.clientY;ptr.in=true}});
heroStage.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;ptr.in=false;
  if(!dragging){ptr.side=0;topHover=null;setCursor('');showGuide(null);kick()}});
/* 그릇에 손가락이 닿았을 때만 스크롤을 막고, 그릇 밖에서는 평소처럼 스크롤 */
heroStage.addEventListener('touchstart',e=>{const t=e.changedTouches[0];if(e.target.closest('button'))return;if(dragging||probe(t.clientX,t.clientY,true))e.preventDefault()},{passive:false});
const viewBtn=$('#viewBtn'),HINT=hintEl.textContent,leadEl=$('#lead'),LEAD=leadEl.innerHTML;
viewBtn.onclick=()=>setTop(!topGoal);
viewBtn.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')overBtn=true});
viewBtn.addEventListener('pointerleave',()=>{overBtn=false});
heroStage.addEventListener('touchmove',e=>{if(dragging&&e.cancelable)e.preventDefault()},{passive:false});

/* ───── 손: 직접 그린 작은 손 ─────
   PC 는 마우스 커서 자체가 손(SVG), 휴대폰은 누르는 동안만 #hand 캔버스에 같은 그림을 그린다.
   32×32 칸, 기본 방향은 손끝이 왼쪽(그릇 오른쪽에서 다가가는 손). 도형은 여기 한곳. */
const FILL='#f3e8d6',LINE='#2a1d14';
/* palm = 손바닥(둥근 사각형), caps = 손가락 캡슐 [x1,y1,x2,y2,굵기], lines = 손가락 사이 선, over = 쥔 손의 엄지 */
const ART={
  open:{tip:[4,16],
    palm:'M21.5 8A6.5 6.5 0 0 1 28 14.5V16.5A6.5 6.5 0 0 1 21.5 23A6.5 6.5 0 0 1 15 16.5V14.5A6.5 6.5 0 0 1 21.5 8Z',
    caps:[[22,10.5,14.5,4,4.4],[7,9.5,17,9.5,3.8],[5,13.8,17,13.8,3.8],[5.8,18.1,17,18.1,3.8],[9,22,17,22,3.4]],
    lines:'M6.5 11.65H16M5.5 15.95H16M8 20.1H16',over:''},
  grab:{tip:[10,16],
    palm:'M19 8H21A6 6 0 0 1 27 14V18A6 6 0 0 1 21 24H19A6 6 0 0 1 13 18V14A6 6 0 0 1 19 8Z',
    caps:[[13,10,15,10,4],[12,14,15,14,4],[12,18,15,18,4],[13,22,15,22,4]],
    lines:'M11.5 12H16.5M11 16H16.5M11.5 20H16.5',
    over:'M24 9C20 9 15.5 11 15 15.2C14.8 17.8 18.4 18.2 19.2 15.8C19.8 14 21 13.4 23 13.2'}};
function handSVG(pose,dir,size){
  const a=ART[pose],cap=([x1,y1,x2,y2,w],c,extra)=>`<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${c}" stroke-width="${w+extra}" stroke-linecap="round"/>`;
  const turn=dir==='L'?'matrix(-1 0 0 1 32 0)':dir==='D'?'rotate(-90 16 16)':'matrix(1 0 0 1 0 0)';
  return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32"><g transform="${turn}">`
    /* 테두리를 먼저 다 그리고 채움을 다시 덮어 한 덩어리 윤곽을 만든다 */
    +`<path d="${a.palm}" fill="${LINE}" stroke="${LINE}" stroke-width="3"/>`+a.caps.map(q=>cap(q,LINE,3)).join('')
    +`<path d="${a.palm}" fill="${FILL}"/>`+a.caps.map(q=>cap(q,FILL,0)).join('')
    +`<path d="${a.lines}" fill="none" stroke="${LINE}" stroke-width="1" stroke-opacity=".8" stroke-linecap="round"/>`
    +(a.over?`<path d="${a.over}" fill="${FILL}" stroke="${LINE}" stroke-width="1.3" stroke-linecap="round"/>`:'')+'</g></svg>')}
/* 흙에 닿는 점: R=손끝 왼쪽, L=좌우 뒤집기, D=손끝 아래(입술) */
const hotspot=(pose,dir)=>{const [x,y]=ART[pose].tip;return dir==='L'?[32-x,y]:dir==='D'?[y,32-x]:[x,y]};
const handDir=(side,rim)=>rim?'D':side<0?'L':'R';
const CURSOR={},TOUCH_IMG={},HAND_PX=54,TOP_PX=52,OPEN_IMG=new Image();
OPEN_IMG.src=handSVG('open','R',HAND_PX*3);
for(const dir of ['R','L','D']){
  for(const [pose,fallback] of [['open','grab'],['grab','grabbing']]){const [x,y]=hotspot(pose,dir);CURSOR[pose+dir]=`url("${handSVG(pose,dir,32)}") ${x} ${y}, ${fallback}`}
  TOUCH_IMG[dir]=new Image();TOUCH_IMG[dir].src=handSVG('grab',dir,HAND_PX*3)}
let cursorNow='';
function setCursor(pose,dir){const v=pose==='none'?'none':pose?CURSOR[pose+dir]:'';if(v!==cursorNow){cursorNow=v;heroStage.style.cursor=v}}
const hcv=$('#hand'),hg=hcv.getContext('2d'),drops=[];
const hand={show:0,x:0,y:0,dir:'R',busy:false,drawn:false};
/* 화면 높이 y 에서 옆 윤곽선의 x (흙물이 튀는 자리) */
const silAt=(y,sd)=>{const t=tAt(y,0);return project(sd*rad(t),yOf(t),0)[0]};
/* 휴대폰: 누르는 동안만 손가락 위 LIFT 만큼 띄워 그린다. 나타남 80ms, 사라짐 120ms */
function handStep(dt){const d=dragging,on=!!(d&&d.touch&&!d.top);
  if(on){ /* 손끝 = 흙이 눌리는 점 */
    const t=d.rim?1:d.t,[sx,sy]=project(d.side*rad(t),yOf(t),0);
    hand.x=d.rim?view.x+d.side*Math.min(Math.abs(d.px-view.x),Math.abs(sx-view.x)):sx;hand.y=sy;hand.dir=handDir(d.side,d.rim);
    if(d.rim)showGuide(null);else showGuide({t})}
  hand.show=calm?+on:clamp(hand.show+(on?dt/.08:-dt/.12));
  hand.busy=hand.show!==+on}
function drawHand(dt){const g=hg;
  g.setTransform(1,0,0,1,0,0);
  if(hand.drawn){g.clearRect(0,0,hcv.width,hcv.height);hand.drawn=false}
  const th=topK===1&&topGoal?(dragging?.top?dragging:topHover):null; /* 위에서: 양손 */
  if(hand.show<=0&&!drops.length&&!th)return;
  hand.drawn=true;g.setTransform(dpr,0,0,dpr,0,0);
  const img=TOUCH_IMG[hand.dir];
  if(!th&&!topGoal&&hand.show>0&&img.complete){ /* 화면 밖으로 나가면 그림만 안으로 민다(흙이 눌리는 점은 그대로) */
    const [hx,hy]=hotspot('grab',hand.dir),k=HAND_PX/32;
    g.globalAlpha=hand.show;g.drawImage(img,clamp(hand.x-hx*k,4,W-HAND_PX-4),clamp(hand.y-hy*k,4,Hh-HAND_PX-4),HAND_PX,HAND_PX);
    g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.arc(hand.x,hand.y,5,0,7);g.stroke()}
  if(th){ /* 두 손이 마주 보고 같은 둘레를 잡는다 */
    const pic=dragging?TOUCH_IMG.R:OPEN_IMG,pose=dragging?'grab':'open',px=dragging?.touch?HAND_PX:TOP_PX,k=px/32,[tx,ty]=ART[pose].tip,q=ring(th.t);
    g.globalAlpha=1;
    if(pic.complete)for(const a of [th.th,th.th+Math.PI]){
      g.save();g.translate(q.cx+q.R*Math.cos(a),q.cy+q.R*Math.sin(a));g.rotate(a);g.drawImage(pic,-tx*k,-ty*k,px,px);g.restore()}
    g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=1;g.setLineDash([4,5]);g.beginPath();g.arc(q.cx,q.cy,q.R,0,7);g.stroke();g.setLineDash([])}
  /* 튀는 흙물 */
  for(let i=drops.length-1;i>=0;i--){const o=drops[i];o.l-=dt;if(o.l<=0){drops.splice(i,1);continue}
    o.vy+=900*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;g.globalAlpha=Math.min(1,o.l*4);g.fillStyle='#8f7460';g.beginPath();g.arc(o.x,o.y,o.r,0,7);g.fill()}
  g.globalAlpha=1}

$$('[data-shape]').forEach(b=>b.onclick=()=>setShape(b.dataset.shape));
function nudge(dh,dr){custom();goal={h:clamp(goal.h+dh,6,26),r:goal.r.map((r,i)=>clamp(r+dr*(i?1:.4),1.6,11.5))};touched()}
$('#taller').onclick=()=>nudge(1.5,0);$('#shorter').onclick=()=>nudge(-1.5,0);$('#wider').onclick=()=>nudge(0,.7);$('#narrower').onclick=()=>nudge(0,-.7);
$$('[data-take]').forEach(b=>b.onclick=()=>{setShape(b.dataset.take);if(b.dataset.take==='jar')setGlaze(3);toTop()});
function toTop(){calm?scrollTo(0,0):scrollTo({top:0,behavior:'smooth'})}
function setGlaze(g){glaze=g;$$('#glazes button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.g===g));infoDirty=true;kick()}
$$('#glazes button').forEach(b=>b.onclick=()=>setGlaze(+b.dataset.g));

/* ───── 예약 전표 ───── */
const CLS=[['처음 물레',55000],['4주 기초반',220000]],GL=['백자','청자','흑유','청화'],WD='일월화수목금토';
const form={cls:0,day:0,time:1,n:1};
const days=[];for(let d=new Date(),i=1;days.length<8;i++){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i);if(x.getDay()!==1)days.push(`${x.getMonth()+1}/${x.getDate()} (${WD[x.getDay()]})`)}
const times=['11:00','14:00','17:30'];
function chips(id,list,key){const el=$(id);list.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v;b.setAttribute('aria-pressed',i===form[key]);
  b.onclick=()=>{form[key]=i;[...el.children].forEach((c,j)=>c.setAttribute('aria-pressed',j===i));slip()};el.append(b)})}
chips('#cls',CLS.map(c=>c[0]),'cls');chips('#days',days,'day');chips('#times',times,'time');
const setN=d=>{form.n=clamp(form.n+d,1,4);$('#people').textContent=form.n+'명';slip()};
$('#minus').onclick=()=>setN(-1);$('#plus').onclick=()=>setN(1);
let message='';
function slip(){const m=metrics(),[c,price]=CLS[form.cls],sum=(price*form.n).toLocaleString('ko-KR')+'원';
  const when=`${days[form.day]} ${times[form.time]}`,shape=`${shapeName} · 높이 ${m.h.toFixed(1)}cm · 폭 ${m.d.toFixed(1)}cm · ${GL[glaze]}`;
  $('#sCls').textContent=c;$('#sWhen').textContent=when;$('#sSum').textContent=`${form.n}명 · ${sum}`;$('#sShape').textContent=shape;
  message=`[공방 1250 예약 문의]\n수업: ${c}\n일시: ${when}\n인원: ${form.n}명 (${sum})\n만들 모양: ${shape}`;
  $('#sms').href='sms:010-0000-0000?&body='+encodeURIComponent(message)}
$('#copy').onclick=async()=>{let ok=true;try{await navigator.clipboard.writeText(message)}catch{const a=document.createElement('textarea');a.value=message;document.body.append(a);a.select();ok=document.execCommand('copy');a.remove()}
  const msg=ok?'복사했습니다. 문자나 메신저에 붙여넣으세요.':'복사가 안 됩니다. 전표 내용을 직접 옮겨 주세요.';$('#copied').textContent=msg;toast(msg);const cb=$('#copy');cb.textContent=ok?'복사됨 ✓':'복사 안 됨';clearTimeout(cb._t);cb._t=setTimeout(()=>cb.textContent='내용 복사',2400)};

/* 도면: 왼쪽은 겉모습, 오른쪽은 단면 */
function drawing(m){
  const s=Math.min(150/pot.h,200/23),cx=150,base=185,pts=(side,off)=>Array.from({length:41},(_,i)=>{const t=i/40;return `${(cx+side*Math.max(.3,radius(pot.r,t)-off)*s).toFixed(1)},${(base-(FOOT+(pot.h-FOOT)*t)*s).toFixed(1)}`}).join(' ');
  const top=base-pot.h*s,half=m.d/2*s,tr=radius(pot.r,1)*s,br=radius(pot.r,0)*s*.9;
  $('#drawing').innerHTML=`<g fill="none" stroke="#17151a" stroke-width="1.4">
  <polyline points="${pts(-1,0)}"/><polyline points="${pts(1,0)}"/><polyline points="${pts(1,WALL*1.3)}" stroke="#2743a6" stroke-width=".9"/>
  <path d="M${cx-tr} ${top}H${cx+tr}M${cx-br} ${base}H${cx+br}"/>
  <path d="M${cx} ${top-9}V${base+7}" stroke-dasharray="9 3 2 3" stroke-width=".7"/>
  <g stroke-width=".8" stroke="#2743a6"><path d="M${cx+half+16} ${top}V${base}M${cx+half+11} ${top}h10M${cx+half+11} ${base}h10M${cx-half} ${base+14}H${cx+half}M${cx-half} ${base+9}v10M${cx+half} ${base+9}v10"/></g></g>
  <g fill="#2743a6" font-size="11"><text x="${cx+half+22>276?cx+half+16:cx+half+22}" y="${cx+half+22>276?top-8:(top+base)/2+4}" text-anchor="${cx+half+22>276?'end':'start'}">${m.h.toFixed(1)} cm</text><text x="${cx}" y="${base+24}" text-anchor="middle">${m.d.toFixed(1)} cm</text></g>`}
function info(){infoDirty=false;const m=metrics();
  $('#dH').textContent=m.h.toFixed(1);$('#dD').textContent=m.d.toFixed(1);$('#dV').textContent=m.ml.toLocaleString('ko-KR');$('#dW').textContent=m.kg.toFixed(1);
  $$('.vH').forEach(e=>e.textContent=m.h.toFixed(1));$('.vH2').textContent=(m.h*.87).toFixed(1);
  $('#fireFee').textContent=(Math.round(m.kg*120)*100).toLocaleString('ko-KR');
  drawing(m);slip()}

/* ───── 다시 빚기 · 처음 모양 ───── */
let toastT;
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),3400)}
/* 모양(goal·자국)은 그대로 두고 물레로 돌아간다. 굽기 상태는 스크롤 위치로만 정해지므로 맨 위에서는 다시 젖은 흙이다 */
function again(){if(dlg.open)dlg.close();toTop();window.G.go&&window.G.go(2);toast('모양은 그대로 물레에 올렸습니다. 이어서 손으로 고쳐 보세요.')}
$$('[data-again]').forEach(b=>b.onclick=again);
$('#reset').onclick=()=>{setShape('moon');setGlaze(0);if(shelf.cur){shelf.cur=null;persist()}toast('처음 모양으로 되돌렸습니다.')};

/* ───── 저장: 내 선반(이 브라우저에 남김) + 그림 한 장 ───── */
const KEY='gongbang1250.shelf.v1',MAXS=12,GZC=['#e4e5dc','#86a790','#2a1f1b','#e4e5dc'];
const INK='#17151a',SERIF='Hahmlet,"Nanum Myeongjo",serif',SANS='Pretendard,"Malgun Gothic",system-ui,sans-serif';
const okItem=o=>o&&typeof o.id==='string'&&Number.isFinite(o.h)&&Array.isArray(o.r)&&o.r.length===N&&o.r.every(Number.isFinite);
const fix=o=>({id:o.id,name:String(o.name||'내가 빚은 모양').slice(0,20),h:clamp(o.h,6,26),r:o.r.map(v=>clamp(v,1.6,11.5)),
  mk:Array.isArray(o.mk)&&o.mk.length===K+1?o.mk.map(v=>clamp(+v||0,-.12,.12)):null,glaze:clamp(Math.round(+o.glaze||0),0,3),at:+o.at||0});
const shelf={items:[],cur:null};let canStore=true;
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&Array.isArray(o.items)){shelf.items=o.items.filter(okItem).map(fix).slice(0,MAXS);shelf.cur=typeof o.cur==='string'?o.cur:null}}catch{canStore=false}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(shelf));canStore=true}catch{canStore=false}return canStore}
const snap=()=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:shapeName,h:+goal.h.toFixed(2),r:goal.r.map(v=>+v.toFixed(2)),mk:Array.from(mk,v=>+v.toFixed(3)),glaze,at:Date.now()});
const sig=o=>JSON.stringify([o.h,o.r,o.mk&&o.mk.some(v=>v)?o.mk:0,o.glaze]);
const count=()=>{const e=$('#shelfN'),v=String(shelf.items.length);if(e.textContent!==v){const first=!count.ready;e.textContent=v;if(!first){e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}}count.ready=true};
function saveNow(){const d=snap(),sg=sig(d),i=shelf.items.findIndex(o=>sig(o)===sg);let dropped=false;
  if(i>=0){const o=shelf.items.splice(i,1)[0];o.at=d.at;shelf.items.unshift(o)}
  else{shelf.items.unshift(d);if(shelf.items.length>MAXS){shelf.items.length=MAXS;dropped=true}}
  shelf.cur=shelf.items[0].id;const ok=persist();count();return {ok,dropped,again:i>=0}}
function applyItem(o){goal={h:o.h,r:[...o.r]};mk.fill(0);if(o.mk)mk.set(o.mk);shapeName=o.name;
  $$('[data-shape]').forEach(b=>{const s=SHAPES[b.dataset.shape];b.setAttribute('aria-pressed',s.name===o.name&&s.h===o.h&&s.r.every((v,i)=>v===o.r[i]))});
  setGlaze(o.glaze);touched()}
const maxR=r=>{let m=0;for(let i=0;i<=30;i++)m=Math.max(m,radius(r,i/30));return m};
function thumb(o){const s=Math.min(42/o.h,22/maxR(o.r)),b=46;let L='',R='';
  for(let i=0;i<=20;i++){const t=i/20,x=radius(o.r,t)*s,y=(b-o.h*t*s).toFixed(1);L+=`${(24-x).toFixed(1)},${y} `;R=`${(24+x).toFixed(1)},${y} `+R}
  const bx=radius(o.r,.5)*s,by=b-o.h*.5*s,blue=o.glaze===3?`<path d="M${24-bx} ${by}H${24+bx}" stroke="#2743a6" stroke-width="2.4"/>`:'';
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="${L}${R}" fill="${GZC[o.glaze]}" stroke="#17151a" stroke-width="1.1" stroke-linejoin="round"/>${blue}</svg>`}
const dlg=$('#shelf');
/* 두 점 나란히 비교: 같은 축척으로 그려 크기 차이가 그대로 보인다 */
let picks=[];
function flatSvg(o,s){let L='',R='';for(let i=0;i<=30;i++){const t=i/30,x=radius(o.r,t)*s,y=(180-o.h*t*s).toFixed(1);L+=`${(120-x).toFixed(1)},${y} `;R=`${(120+x).toFixed(1)},${y} `+R}
  return 'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200" width="480" height="400"><polygon points="${L}${R}" fill="${GZC[o.glaze]}" stroke="#17151a"/></svg>`)}
function renderCmp(){const box=$('#cmp'),two=picks.map(id=>shelf.items.find(o=>o.id===id)).filter(Boolean);
  $('#cmpHint').hidden=shelf.items.length<2||two.length===2;
  $('#cmpHint').textContent=two.length?'한 점 더 「비교」를 누르면 나란히 놓입니다.':'두 점에서 「비교」를 누르면 같은 크기 기준으로 나란히 볼 수 있습니다.';
  box.hidden=two.length<2;if(box.hidden)return;
  const sc=Math.min(...two.map(o=>Math.min(145/o.h,95/maxR(o.r)))),ms=two.map(o=>metrics(o)),wrap=$('#cmpGrid');wrap.textContent='';
  two.forEach((o,i)=>{const f=document.createElement('figure'),img=new Image(),cap=document.createElement('figcaption'),m=ms[i];
    img.src=(gl&&window.G.pot.snapshot(o,sc,2))||flatSvg(o,sc);img.alt=`${o.name}, ${GL[o.glaze]}`;
    const b=document.createElement('b');b.textContent=o.name;cap.append(b);
    const dl=document.createElement('dl');
    [['유약',GL[o.glaze]],['높이',`${m.h.toFixed(1)}cm`],['가장 넓은 곳',`${m.d.toFixed(1)}cm`],['담기는 물',`${m.ml.toLocaleString('ko-KR')}mL`],['흙 무게',`${m.kg.toFixed(2)}kg`]].forEach(([k,v])=>{
      const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;dl.append(dt,dd)});
    cap.append(dl);f.append(img,cap);wrap.append(f)});
  const dh=ms[1].h-ms[0].h,dv=ms[1].ml-ms[0].ml;
  $('#cmpNote').textContent=Math.abs(dh)<.05&&!dv?'두 그릇의 높이와 용량이 같습니다.'
    :`오른쪽 그릇은 ${Math.abs(dh)<.05?'높이가 같고':`${Math.abs(dh).toFixed(1)}cm 더 ${dh>0?'높고':'낮고'}`}, 물은 ${dv?`${Math.abs(dv).toLocaleString('ko-KR')}mL ${dv>0?'더':'덜'} 담깁니다.`:'똑같이 담깁니다.'}`}
function renderShelf(){const ul=$('#shelfList'),now=sig(snap());ul.textContent='';
  $('#shelfCnt').textContent=`${shelf.items.length} / ${MAXS}점`;$('#keep').hidden=shelf.items.some(o=>sig(o)===now);
  picks=picks.filter(id=>shelf.items.some(o=>o.id===id));renderCmp();
  if(!shelf.items.length){const li=document.createElement('li');li.className='empty';li.textContent='아직 없습니다. 그릇을 빚고 「저장」을 누르면 여기에 놓입니다.';ul.append(li);return}
  for(const o of shelf.items){const li=document.createElement('li'),d=new Date(o.at);
    const pic=gl&&window.G.pot.snapshot(o,null,1);
    li.innerHTML=(pic?`<img class="pic" alt="" src="${pic}">`:thumb(o))+'<div><b></b><small></small></div><div class="ops"><button>물레에 올리기</button><button class="pick">비교</button><button class="del">지우기</button></div>';
    li.querySelector('b').textContent=o.name;
    li.querySelector('small').textContent=`높이 ${o.h.toFixed(1)} · 폭 ${(maxR(o.r)*2).toFixed(1)}cm · ${GL[o.glaze]} · ${d.getMonth()+1}/${d.getDate()}${sig(o)===now?' · 지금 물레 위':''}`;
    const [ld,pk,del]=li.querySelectorAll('button');
    pk.dataset.id=o.id;pk.setAttribute('aria-pressed',picks.includes(o.id));pk.setAttribute('aria-label',`${o.name} 비교에 넣기`);pk.hidden=shelf.items.length<2;
    pk.onclick=()=>{picks=picks.includes(o.id)?picks.filter(x=>x!==o.id):[...picks,o.id].slice(-2);renderShelf();
      if(picks.length===2)$('#cmp').scrollIntoView({block:'nearest',behavior:calm?'auto':'smooth'});
      else $(`#shelfList .pick[data-id="${o.id}"]`)?.focus({preventScroll:true})};
    ld.onclick=()=>{applyItem(o);shelf.cur=o.id;persist();dlg.close();toTop();window.G.go&&window.G.go(2);toast(`물레에 올렸습니다: ${o.name}`)};
    del.onclick=()=>{if(!del.dataset.sure){del.dataset.sure=1;del.textContent='정말 지우기';setTimeout(()=>{if(del.isConnected){delete del.dataset.sure;del.textContent='지우기'}},3000);return}
      shelf.items=shelf.items.filter(x=>x!==o);if(shelf.cur===o.id)shelf.cur=null;persist();count();renderShelf();$('#saveMsg').textContent=`선반에서 내렸습니다: ${o.name}`};
    ul.append(li)}}

/* 그림 한 장: 구운 모습(고른 유약) + 도면 + 높이·폭·용량 */
function flatPot(g,cx,by,s){const col=GZC[glaze];g.beginPath();
  for(let i=0;i<=40;i++){const t=i/40;g.lineTo(cx-radius(pot.r,t)*s,by-pot.h*t*s)}for(let i=40;i>=0;i--){const t=i/40;g.lineTo(cx+radius(pot.r,t)*s,by-pot.h*t*s)}g.closePath();
  const w=maxR(pot.r)*s,gr=g.createLinearGradient(cx-w,0,cx+w,0);gr.addColorStop(0,'#0008');gr.addColorStop(.35,'#0000');gr.addColorStop(1,'#000a');g.fillStyle=col;g.fill();g.fillStyle=gr;g.fill()}
async function makeCard(){
  try{await Promise.race([Promise.all([document.fonts.load('300 80px Hahmlet','가1'),document.fonts.load('600 34px Hahmlet','가1'),document.fonts.load('500 26px Pretendard','가1')]),new Promise(r=>setTimeout(r,900))])}catch{}
  const CW=1080,CH=1350,PH=900,c=document.createElement('canvas');c.width=CW;c.height=CH;
  const g=c.getContext('2d'),m=metrics(),SC=.87,bg=g.createLinearGradient(0,0,0,PH);
  bg.addColorStop(0,'#151312');bg.addColorStop(.52,'#2a2724');bg.addColorStop(.8,'#57514a');bg.addColorStop(1,'#2f2b28');g.fillStyle=bg;g.fillRect(0,0,CW,PH);
  const s=Math.min(CW*.56/(m.d*SC),PH*.64/(m.h*SC)),by=PH*.86,r0=radius(pot.r,0)*SC*s;
  g.save();g.translate(CW/2+r0*.3,by+r0*.1);g.scale(1,.3);const sh=g.createRadialGradient(0,0,r0*.4,0,0,r0*2.4);
  sh.addColorStop(0,'rgba(0,0,0,.62)');sh.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=sh;g.beginPath();g.arc(0,0,r0*2.4,0,7);g.fill();g.restore();
  if(gl){build();cv.width=CW*2;cv.height=PH*2;paint(CW*2,PH*2,{x:CW,y:by*2,s:s*2},state(1),false,spin,0);g.imageSmoothingQuality='high';g.drawImage(cv,0,0,CW,PH);
    cv.width=W*dpr;cv.height=Hh*dpr;paint(W,Hh,view,st,true,spin,calm?0:last/1000)}
  else flatPot(g,CW/2,by,s*SC);
  /* 왼쪽 위 상호, 오른쪽 위 도면 */
  g.textBaseline='alphabetic';g.fillStyle='#e7e4dc';g.font='600 34px '+SERIF;g.fillText('공방',64,92);const mw=g.measureText('공방').width;
  g.font='200 34px '+SERIF;g.fillText('1250',64+mw+3,92);const nw=g.measureText('1250').width;
  g.font='400 19px '+SANS;g.globalAlpha=.7;g.strokeStyle='#e7e4dc';g.lineWidth=1;g.strokeRect(64+mw+nw+18.5,66.5,56,32);g.fillText('예시',64+mw+nw+29,90);g.globalAlpha=1;
  { const bw=210,bh=200,x0=CW-64-bw,y0=58,ds=Math.min((bh-44)/pot.h,(bw-70)/m.d),cx=x0+bw/2-16,base=y0+bh-30,top=base-pot.h*ds,half=m.d/2*ds;
    g.strokeStyle='rgba(231,228,220,.85)';g.lineWidth=1.5;
    for(const sd of[-1,1]){g.beginPath();for(let i=0;i<=40;i++){const t=i/40;g.lineTo(cx+sd*radius(pot.r,t)*ds,base-(FOOT+(pot.h-FOOT)*t)*ds)}g.stroke()}
    const tr=radius(pot.r,1)*ds,br=radius(pot.r,0)*ds*.9;g.beginPath();g.moveTo(cx-tr,top);g.lineTo(cx+tr,top);g.moveTo(cx-br,base);g.lineTo(cx+br,base);g.stroke();
    g.lineWidth=1;g.strokeStyle='rgba(231,228,220,.5)';g.beginPath();g.moveTo(cx+half+16,top);g.lineTo(cx+half+16,base);g.moveTo(cx+half+10,top);g.lineTo(cx+half+22,top);g.moveTo(cx+half+10,base);g.lineTo(cx+half+22,base);
    g.moveTo(cx-half,base+15);g.lineTo(cx+half,base+15);g.moveTo(cx-half,base+9);g.lineTo(cx-half,base+21);g.moveTo(cx+half,base+9);g.lineTo(cx+half,base+21);g.stroke();
    g.fillStyle='rgba(231,228,220,.85)';g.font='400 17px '+SANS;g.fillText(m.h.toFixed(1),cx+half+26,(top+base)/2+6);g.textAlign='center';g.fillText(m.d.toFixed(1)+' cm',cx,base+40);g.textAlign='left'}
  /* 아래 종이 */
  g.fillStyle='#f4f1e9';g.fillRect(0,PH,CW,CH-PH);
  const X0=64,XW=CW-128,now=new Date(),ymd=`${now.getFullYear()}.${String(now.getMonth()+1).padStart(2,'0')}.${String(now.getDate()).padStart(2,'0')}`;
  g.fillStyle='#66616a';g.font='500 23px '+SANS;g.fillText('화면 물레에서 빚은 그릇',X0,PH+74);g.textAlign='right';g.fillText(ymd,X0+XW,PH+74);g.textAlign='left';
  g.fillStyle=INK;g.font='300 78px '+SERIF;try{g.letterSpacing='-3px'}catch{}g.fillText(shapeName,X0-3,PH+172);try{g.letterSpacing='0px'}catch{}
  g.fillRect(X0,PH+208,XW,3);
  [['높이',m.h.toFixed(1),'cm'],['가장 넓은 곳',m.d.toFixed(1),'cm'],['담기는 물',m.ml.toLocaleString('ko-KR'),'mL'],['유약',GL[glaze],'']].forEach(([lb,v,u],i)=>{
    const x=X0+i*XW/4;g.fillStyle='#66616a';g.font='400 22px '+SANS;g.fillText(lb,x,PH+262);
    g.fillStyle=INK;g.font='300 56px '+SERIF;g.fillText(v,x-2,PH+334);
    if(u){const w=g.measureText(v).width;g.font='300 25px '+SERIF;g.fillText(u,x+w+4,PH+334)}
    else{const w=g.measureText(v).width;g.beginPath();g.arc(x+w+34,PH+314,17,0,7);g.fillStyle=GZC[glaze];g.fill();g.lineWidth=1.5;g.strokeStyle=INK;g.stroke();
      if(glaze===3){g.beginPath();g.arc(x+w+34,PH+314,6,0,7);g.fillStyle='#2743a6';g.fill()}}});
  g.fillStyle='#17151a44';g.fillRect(X0,PH+368,XW,1);
  g.fillStyle='#66616a';g.font='400 21px '+SANS;g.fillText(`가마에서 구우면 13%쯤 줄어 높이 ${(m.h*.87).toFixed(1)}cm가 됩니다. 실제 가게가 아닌 예시 화면에서 만든 그림입니다.`,X0,PH+410);
  return c}
let cardURL='',cardBlob=null,framed=false;try{framed=self!==top}catch{framed=true}
async function refreshCard(){const img=$('#cardImg'),a=$('#dl'),d=new Date(),
    name=`공방1250-${shapeName.replace(/\s+/g,'')}-${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.png`;
  $('#cardNote').textContent='';
  try{const c=await makeCard(),url=c.toDataURL('image/png');img.src=url;a.href=url;a.download=name;
    c.toBlob(b=>{if(!b)return;cardBlob=b;try{if(cardURL)URL.revokeObjectURL(cardURL);cardURL=URL.createObjectURL(b);a.href=cardURL}catch{}},'image/png');
    $('#cardNote').textContent='그림을 길게 누르거나 마우스 오른쪽 버튼으로도 저장할 수 있습니다.'}
  catch{$('#cardNote').textContent='이 브라우저에서는 그림을 만들지 못했습니다. 선반 저장은 그대로 됩니다.'}}
async function openShelf(save){const r=save?saveNow():null;
  $('#saveMsg').textContent=!r?'왼쪽은 지금 물레 위에 있는 그릇입니다.':!r.ok?'이 브라우저는 저장 공간을 쓸 수 없어, 창을 닫으면 선반이 비워집니다. 그림 파일로 받아 두세요.'
    :(r.again?'이미 선반에 있는 그릇이라 날짜만 새로 적었습니다.':'선반에 올려 두었습니다. 새로고침해도 남아 있습니다.')+(r.dropped?' 선반은 12점까지라 가장 오래된 한 점을 내렸습니다.':'');
  $('#dlNote').textContent=framed&&!hostSave?'이 화면이 다른 페이지 안에 들어가 있으면 「그림 파일로 받기」가 막힐 수 있습니다. 그럴 때는 그림을 길게 누르거나 마우스 오른쪽 버튼 → 「이미지를 다른 이름으로 저장」을 쓰세요.':'';
  renderShelf();if(!dlg.open){dlg.showModal?dlg.showModal():dlg.setAttribute('open','')}document.documentElement.classList.add('lock');
  await refreshCard()}
/* claude.ai 에 올린 화면에서는 일반 내려받기가 막혀, 제공되는 저장 기능으로 바꿔 쓴다 */
let hostSave=null;
if(window.claude&&claude.use)claude.use('downloads').then(d=>{if(d){hostSave=d;$('#dlNote').textContent=''}},()=>{});
$('#dl').addEventListener('click',async e=>{if(!hostSave)return;e.preventDefault();
  if(!cardBlob){$('#cardNote').textContent='그림을 아직 만들고 있습니다. 잠시 뒤 다시 눌러 주세요.';return}
  try{await hostSave.save({filename:$('#dl').getAttribute('download'),data:cardBlob});$('#cardNote').textContent='저장을 요청했습니다.'}
  catch{$('#cardNote').textContent='저장하지 않았습니다. 그림을 길게 누르거나 마우스 오른쪽 버튼으로도 저장할 수 있습니다.'}});
dlg.addEventListener('close',()=>document.documentElement.classList.remove('lock'));
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
$('#closeShelf').onclick=()=>dlg.close();
$('#openShelf').onclick=()=>openShelf(false);
$('#keep').onclick=()=>openShelf(true);
$$('[data-save]').forEach(b=>b.onclick=()=>openShelf(true));
$('#dl').addEventListener('click',()=>{$('#dlNote').textContent='내려받기를 시작했습니다. 파일이 안 생기면 그림을 길게 누르거나 마우스 오른쪽 버튼 → 「이미지를 다른 이름으로 저장」을 쓰세요.'});
if(!window.ClipboardItem||!navigator.clipboard)$('#cp').hidden=true;
$('#cp').onclick=async()=>{let ok=false;try{if(cardBlob){await navigator.clipboard.write([new ClipboardItem({'image/png':cardBlob})]);ok=true}}catch{}
  $('#dlNote').textContent=ok?'그림을 복사했습니다. 메신저나 메모에 붙여넣으세요.':'이 브라우저에서는 그림 복사가 안 됩니다. 그림을 길게 눌러 저장해 주세요.'};
/* 새로고침: 마지막으로 저장하거나 올려 둔 그릇을 다시 물레에 */
count();
{const o=shelf.items.find(x=>x.id===shelf.cur);if(o){applyItem(o);if(calm){pot.h=goal.h;pot.r=[...goal.r]}setTimeout(()=>toast(`저장해 둔 그릇을 물레에 올렸습니다: ${o.name}`),700)}}

addEventListener('keydown',e=>{if(!['Shift','Control','Alt','Meta'].includes(e.key))document.documentElement.classList.add('kbd')},true);
addEventListener('pointerdown',()=>document.documentElement.classList.remove('kbd'),true);

/* ───── 글자 두께가 커서를 따라감 ───── */
const letters=[];if(!calm&&matchMedia('(hover:hover)').matches){$$('#h1 span').forEach((line,li)=>{const txt=line.textContent;line.setAttribute('aria-label',txt);line.textContent='';
  for(const ch of txt){const s=document.createElement('span');s.textContent=ch===' '?' ':ch;s.setAttribute('aria-hidden','true');line.append(s);letters.push({s,base:li?600:220})}})}
addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;mouseX=e.clientX/innerWidth-.5;
  if(scrollY<innerHeight)for(const l of letters){const b=l.s.getBoundingClientRect(),d=Math.hypot(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2),k=Math.exp(-d*d/18000);
    l.s.style.setProperty('--w',Math.round(lerp(l.base,l.base>400?200:800,k)))}},{passive:true});

/* ───── 머리글·하단 버튼 ───── */
const bar=$('#top');
function chrome(){const n=window.G?.scene?.n??2;bar.classList.toggle('light',n>=7);bar.classList.toggle('solid',false);kick()}
window.G=window.G||{};window.G.pot={kilnPlace:()=>{const a=place(heroStage);return{x:a.x,y:a.y+a.s*KILN_DROP,s:a.s}},kick,probe,place:()=>place(heroStage),chrome,flat:o=>flatSvg(o,Math.min(145/o.h,95/maxR(o.r))),example:snap,items:()=>shelf.items.slice(),snapshot:(o,sc,hi=1)=>{if(!gl)return null;const old={h:pot.h,r:pot.r.slice(),g:glaze,m:Array.from(mk)};try{pot.h=o.h;pot.r=[...o.r];glaze=o.glaze;mk.fill(0);if(o.mk)mk.set(o.mk);dirty=true;build();cv.width=240*hi;cv.height=200*hi;paint(240*hi,200*hi,{x:120*hi,y:180*hi,s:(sc||Math.min(145/o.h,95/maxR(o.r)))*hi},state(1),false,spin,0);return cv.toDataURL('image/png')}finally{pot.h=old.h;pot.r=old.r;glaze=old.g;mk.set(old.m);dirty=true;build();cv.width=W*dpr;cv.height=Hh*dpr;paint(W,Hh,view,st,true,spin,0);kick()}}};
addEventListener('scroll',chrome,{passive:true});addEventListener('resize',resize);
document.addEventListener('visibilitychange',kick);
resize();chrome();info();
document.fonts?.ready.then(kick);
})();
