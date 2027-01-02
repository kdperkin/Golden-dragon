// Presentation only. The spin engine and CashWorld supply all outcomes.
(function(){
'use strict';
const ways=!!document.getElementById('cab');
const stage=document.getElementById(ways?'cab':'stage');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const profiles={
 dragon:[0,0x401426,0xffca85],monk:[1,0x531531,0xffa694],mummy:[2,0x083d42,0x80e6cc],
 phoenix:[0,0x581b12,0xff9243],lion:[1,0x391449,0xfa92d3],serpent:[2,0x073c38,0x64ffd2],
 ocean:[2,0x082756,0x7dc8ff],ways:[0,0x4a0b10,0xffb243]
};
let key=ways?'ways':'dragon',hero='electric_blue_dragon';
const toggle=document.getElementById('slotMusic'),next=document.getElementById('slotNext'),S=window.GDSound;
// Music and effects: gd-sound.js. These are only its buttons.
const fx=document.createElement('button');fx.id='slotFx';fx.type='button';toggle.after(fx);
function label(){
 toggle.textContent=S.music?'♫ Music on':'♫ Music off';toggle.setAttribute('aria-pressed',String(S.music));
 fx.textContent=S.fx?'🔊 Sound on':'🔇 Sound off';fx.setAttribute('aria-pressed',String(S.fx));
 next.textContent=S.songName+'  ▸';
}
toggle.onclick=()=>S.setMusic(!S.music);fx.onclick=()=>S.setFx(!S.fx);next.onclick=()=>S.next();
S.onchange(label);
if(ways)S.scene('ways');
function select(theme){
 key=theme.id;hero=theme.symbols[0][1];
 const [,panel,light]=profiles[key];
 document.body.dataset.cabinet=key;
 document.body.style.setProperty('--cabinet','#'+panel.toString(16).padStart(6,'0'));
 S.scene(key);
 return {panel,light};
}
// The same bevel geometry and lighting as the Golden Dragon monk.
function mintGeometry(){
  const coins=[],notes=[];
  function quad(out,a,b,c,d){out.push(...a,...b,...c,...a,...c,...d)}
  const circle=(a,r,z,n,h)=>[r*Math.cos(a),r*Math.sin(a),z,n*Math.cos(a),n*Math.sin(a),h];
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,b=(i+1)*Math.PI/18;
    for(const sign of [-1,1]){
      const rings=[[0,.11,0,1],[.82,.11,0,1],[.86,.16,-.7,.7],[.94,.16,0,1],[1,.1,.7,.7]];
      const pt=(angle,j)=>{const [r,z,n,h]=rings[j];return circle(angle,r,z*sign,n,h*sign)};
      for(let j=0;j<4;j++)quad(coins,pt(a,j),pt(b,j),pt(b,j+1),pt(a,j+1));
    }
    quad(coins,circle(a,1,-.1,1,0),circle(b,1,-.1,1,0),circle(b,1,.1,1,0),circle(a,1,.1,1,0));
  }
  for(let i=0;i<16;i++){
    const x=i/8-1,X=x+.125;
    quad(notes,[x,-.48,0,0,0,1],[X,-.48,0,0,0,1],[X,.48,0,0,0,1],[x,.48,0,0,0,1]);
  }
  return [new Float32Array(coins),new Float32Array(notes)];
}
const mintVS=`
precision highp float;
attribute vec3 point,normal;
uniform vec4 pose,spin;
uniform float halfWidth;
varying mediump vec3 N;
varying mediump vec2 uv;
varying mediump float paper;
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  vec3 p=point,n=normal;
  uv=p.xy;paper=spin.w;
  if(paper>.5){
    float f=p.x*4.+spin.z;
    p.z=.19*sin(f)+p.y*p.x*.22;
    n=vec3(-.76*cos(f)-p.y*.22,-.22*p.x,1.);
  }
  p.yz=rot(spin.x)*p.yz;n.yz=rot(spin.x)*n.yz;
  p.xz=rot(spin.y)*p.xz;n.xz=rot(spin.y)*n.xz;
  p.xy=rot(spin.z*.38)*p.xy;n.xy=rot(spin.z*.38)*n.xy;
  N=n;
  p=p*pose.w+pose.xyz;
  gl_Position=vec4(p.x/halfWidth,-p.y/360.,-p.z/850.,1.-p.z/1000.);
}`;
const mintFS=`
precision mediump float;
varying mediump vec3 N;
varying mediump vec2 uv;
varying mediump float paper;
void main(){
  vec3 n=normalize(N);if(n.z<0.)n=-n;
  float r=length(uv),light=dot(n,normalize(vec3(-.42,-.7,.7)));
  float shine=pow(max(0.,dot(n,normalize(vec3(-.24,-.37,1.)))),14.);
  vec3 col;
  if(paper>.5){
    vec2 a=abs(uv);
    float edge=max(a.x,a.y*2.12);
    col=vec3(.60,.95,.65);
    if(edge>.94||abs(edge-.83)<.027||abs(r-.31)<.032||length(a-vec2(.68,.23))<.095)col=vec3(.03,.36,.23);
    if(a.x>.42&&a.x<.74&&a.y<.105)col=vec3(.12,.54,.31);
    if(max(a.x,a.y)<.16)col=vec3(.99,.85,.32);
    col*=.83+.34*light;
  }else{
    col=mix(vec3(.65,.23,.012),vec3(1.,.73,.09),.5+.5*light);
    if(r>.84)col*=1.22;
    if(abs(r-.68)<.035||max(abs(uv.x),abs(uv.y))<.23)col*=.54;
    float glint=max(0.,1.-abs(dot(uv,vec2(.82,.55))+n.x*2.)*3.);
    col+=vec3(1.,.88,.52)*(shine+.48*glint);
  }
  gl_FragColor=vec4(col,1.);
}`;
function createPass(){
 const surface=document.createElement('canvas');
 surface.width=960;surface.height=540;surface.className='coinRain';surface.setAttribute('aria-hidden','true');
 const gl=surface.getContext('webgl',{alpha:true,antialias:true,depth:true});
 if(!gl)return null;
  const prog=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,mintVS],[gl.FRAGMENT_SHADER,mintFS]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,code);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return null;
    gl.attachShader(prog,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
  gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);
  const loc=['point','normal'].map(name=>gl.getAttribLocation(prog,name));
  const pose=gl.getUniformLocation(prog,'pose'),spin=gl.getUniformLocation(prog,'spin');
  const mesh=mintGeometry().map(data=>{
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return {buffer,count:data.length/6};
  });
  const halfWidth=gl.getUniformLocation(prog,'halfWidth');
 gl.uniform1f(halfWidth,640);
 gl.bindBuffer(gl.ARRAY_BUFFER,mesh[0].buffer);
 loc.forEach((l,j)=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,12*j)});
 return {surface,gl,draw(t,jackpot){
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   for(let i=0;i<(jackpot?48:20);i++){
     const u=(t-(i%8)*.035)/(jackpot?1.65:1.05);
     if(u<0||u>1)continue;
     const side=i%2?1:-1,depth=60+Math.sin(u*Math.PI)*(100+i%5*35);
     const x=side*(90+(190+i*71%435)*u);
     const y=15-(650+i%7*96)*u+1410*u*u;
     gl.uniform4f(pose,x,y,depth,(jackpot?26:17)*Math.min(1,u*11,(1-u)*5));
     gl.uniform4f(spin,.52*Math.sin(i+u*8),i+u*14,i*.6+u*8,0);
     gl.drawArrays(gl.TRIANGLES,0,mesh[0].count);
   }
 }};
}
let pass,frame;
function clear(){
 cancelAnimationFrame(frame);
 pass?.surface.remove();
}
function shower(host,jackpot){
 clear();
 if(reduce.matches||document.hidden)return;
 try{
   if(!pass||pass.gl.isContextLost())pass=createPass();
   if(!pass)return;
   host.appendChild(pass.surface);
   const start=performance.now();
   function paint(now){
     if(!host.isConnected||document.hidden||reduce.matches||now-start>(jackpot?1940:1310)){clear();return}
     pass.draw((now-start)/1000,jackpot);
     frame=requestAnimationFrame(paint);
   }
   frame=requestAnimationFrame(paint);
 }catch{clear()}
}
// times = how many times the bet came back; it picks the sound
// words: the amount as the page shows it; without it, the points.
function win(points,times,words){
 if(points>0)S.win(times??points);
 if(points>0&&!document.getElementById('cwJackpot')){shower(stage,false);return !!window.SlotWins?.show(times??points,words||'+'+points);}
 return false;
}
// CWLive invokes this hook only after the server returns jackpot awards.
function jackpot(host){
 window.SlotWins?.clear();
 host.classList.add('slotPrize');
 const img=new Image();img.alt='';img.className='prizeHero';
 img.src=ways?'slots-web/fortune-pack/dragon.webp':GDSlots.artPath(hero);
 img.onerror=()=>img.remove();
 host.appendChild(img);
 shower(host,true);
}
window.SlotShow={select,win,clear:()=>{clear();window.SlotWins?.clear()},jackpot,left:()=>window.SlotWins?.left()||0};
})();

// Amounts always fit their gold plates: a long balance gets smaller letters instead of being cut off.
(function () {
  function fit() {
    document.querySelectorAll('.meter b').forEach(function (b) {
      b.style.fontSize = ''; var m = b.parentElement, c = getComputedStyle(m), room = m.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), w = document.createRange(); w.selectNodeContents(b);
      var need = w.getBoundingClientRect().width; if (need > room && room > 20) b.style.fontSize = Math.max(8, Math.floor(parseFloat(getComputedStyle(b).fontSize) * room / need * 10) / 10) + 'px';
    });
  }
  var due = 0, soon = function () { if (!due) due = requestAnimationFrame(function () { due = 0; fit(); }); };
  document.querySelectorAll('.meter b').forEach(function (b) { new MutationObserver(soon).observe(b, { childList: true, characterData: true, subtree: true }); });
  addEventListener('resize', soon); soon();
})();
