// Golden Dragon — PixiJS / WebGL layered renderer (28 Dec 2026).
// Table depth follows the L0–L9 contract in build(). Pixi draws through L7,
// #field carries foreground results, and HTML holds the interactive controls.
// If PixiJS or WebGL is missing, or the URL has ?classic, the game keeps its original 2D renderer.
(function(root){
'use strict';
const GDPixi={active:false,layers:null};
let app,P,W,H,opt,L,dying=[],coins=[],fortune={level:0,clouds:[],tint:null,rays:null},cannonViews=[],shotPool=[],beamG,walkers={},lightPools=[],surface,causTop,flash,pointLights=[],waterFilter,edgeFilter,world,edgeSprite,bgSprite,tint,waterDisp,edgeDisp,caus1,caus2,rays=[],motes=[],bubbles=[],vignette;
let quality='high',frameTimes=[],qualityLocked=false;
let tex={},atlasCache={},fishViews=new Map(),fxSeen=new Map(),sparks=[],rings=[];
const SPARK_MAX=700;

function canvasTex(w,h,paint){const cv=document.createElement('canvas');cv.width=w;cv.height=h;paint(cv.getContext('2d'),w,h);return P.Texture.from(cv);}
function radial(size,stops){return canvasTex(size,size,(g,w)=>{const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);for(const [o,c] of stops)r.addColorStop(o,c);g.fillStyle=r;g.fillRect(0,0,w,w);});}
function smoothNoise(size,seed){// tileable value noise, used to warp the water
 return canvasTex(size,size,(g,w,h)=>{const img=g.createImageData(w,h),grid=8,v=[];let s=seed;const rnd=()=>((s=(s*16807)%2147483647)/2147483647);
  for(let i=0;i<grid*grid;i++)v.push(rnd());const at=(x,y)=>v[((y%grid+grid)%grid)*grid+((x%grid+grid)%grid)];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const fx=x/w*grid,fy=y/h*grid,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);
   const a=at(ix,iy)+(at(ix+1,iy)-at(ix,iy))*sx,b=at(ix,iy+1)+(at(ix+1,iy+1)-at(ix,iy+1))*sx,n=a+(b-a)*sy,
         a2=at(ix+3,iy+5)+(at(ix+4,iy+5)-at(ix+3,iy+5))*sy,b2=at(ix+3,iy+6)+(at(ix+4,iy+6)-at(ix+3,iy+6))*sy,n2=a2+(b2-a2)*sx,o=(y*w+x)*4;
   img.data[o]=n*255;img.data[o+1]=n2*255;img.data[o+2]=128;img.data[o+3]=255;}
  g.putImageData(img,0,0);});}
function causticTex(size){// bright web of light, tileable
 return canvasTex(size,size,(g,w,h)=>{const img=g.createImageData(w,h),T=Math.PI*2;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w*T,v=y/h*T;let c=0;
   c+=Math.sin(u*3+Math.sin(v*2)*1.6)+Math.sin(v*3+Math.sin(u*2)*1.6)+Math.sin((u+v)*2+Math.sin(u*4-v)*.9)+Math.sin((u-v)*3+Math.cos(v*2+u)*1.1);
   let k=1-Math.min(1,Math.abs(c)/1.25);k=Math.pow(k,5);const o=(y*w+x)*4;img.data[o]=255;img.data[o+1]=250;img.data[o+2]=220;img.data[o+3]=k*255;}
  g.putImageData(img,0,0);});}
function rayTex(){return canvasTex(128,512,(g,w,h)=>{const lg=g.createLinearGradient(0,0,0,h);lg.addColorStop(0,'rgba(255,240,200,.9)');lg.addColorStop(1,'rgba(255,240,200,0)');g.fillStyle=lg;g.beginPath();g.moveTo(w*.38,0);g.lineTo(w*.62,0);g.lineTo(w,h);g.lineTo(0,h);g.fill();});}
function edgeMaskTex(){// coral band: bottom and lower corners of the background
 return canvasTex(W/4,H/4,(g,w,h)=>{const lg=g.createLinearGradient(0,h*.58,0,h);lg.addColorStop(0,'rgba(255,255,255,0)');lg.addColorStop(1,'rgba(255,255,255,1)');g.fillStyle=lg;g.fillRect(0,0,w,h);
  for(const x of [0,w]){const r=g.createRadialGradient(x,h,0,x,h,w*.32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,h);}});}
function ready(img){return img&&img.complete&&img.naturalWidth>0}
function texOf(img){if(!ready(img))return null;if(!img.__pixiTex)img.__pixiTex=P.Texture.from(img);return img.__pixiTex}
function frames(key){if(atlasCache[key])return atlasCache[key];const img=opt.animArt[key],p=opt.profiles[key],base=texOf(img);if(!base||!p)return null;const out=[];
 for(let i=0;i<p.frames;i++)out.push(new P.Texture({source:base.source,frame:new P.Rectangle((i%p.columns)*p.width,Math.floor(i/p.columns)*p.height,p.width,p.height)}));return atlasCache[key]=out;}
function hexColor(s){return parseInt(String(s||'#ffffff').replace('#',''),16)}

async function init(o){
 opt=o;P=root.PIXI;W=o.W;H=o.H;
 if(!P||/[?&]classic\b/.test(location.search))return false;
 const cv=document.createElement('canvas');cv.id='pixiField';cv.setAttribute('aria-hidden','true');
 cv.style.cssText='position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0';
 o.field.style.position='relative';o.field.parentNode.insertBefore(cv,o.field);
 try{app=new P.Application();await app.init({canvas:cv,width:W,height:H,background:'#140726',antialias:true,resolution:Math.min(2,root.devicePixelRatio||1),autoDensity:false,preference:'webgl',autoStart:false,sharedTicker:false});}
 catch(e){cv.remove();app=null;return false}
 // No WebGL (no graphics chip, or it is switched off): Pixi falls back to a drawing mode that cannot do our bodies. Use the classic picture.
 if(!app.renderer.gl){try{app.destroy()}catch{}cv.remove();app=null;return false}
 try{build()}catch(e){console.warn('WebGL layers off:',e);cv.remove();app=null;return false}
 GDPixi.active=true;return true;
}

function build(){
 const stage=app.stage;L={};
 for(const n of ['ocean','scenery','water','fish','fx'])L[n]=new P.Container({label:'layer-'+n});
 // Render stack (handoff L0–L9, back to front):
 //  L0 temple background (+ swaying coral edges, water warp)   L1 ambient bubbles, caustics, light, fortune clouds
 //  L2 shadows, magic rings, auras                            L3 regular fish and walking characters
 //  L4 legendary characters and bosses                        L5 cannons and special overlays
 //  L6 shots, lasers, lightning                               L7 coins, explosions, sparks, flames, lights
 //  L8 floating scores and multiplier badges (2D canvas #field above this WebGL canvas)   L9 HTML HUD
 L.under=new P.Container({label:'L2-shadows-rings-auras'});L.legend=new P.Container({label:'L4-legendary-bosses'});L.legend.sortableChildren=true;
 L.cannons=new P.Container({label:'L5-cannons'});L.shots=new P.Container({label:'L6-shots-lasers'});
 world=new P.Container({label:'L0-background'});world.addChild(L.ocean,L.scenery);L.water.label='L1-ambient-water-light';L.fish.label='L3-regular-fish-walkers';L.fx.label='L7-coins-explosions-particles';
 stage.addChild(world,L.water,L.under,L.fish,L.legend,L.cannons,L.shots,L.fx);
 // Layer 1 — ocean background
 bgSprite=new P.Sprite();bgSprite.anchor.set(.5);bgSprite.position.set(W/2,H/2);L.ocean.addChild(bgSprite);
 tint=new P.Graphics();L.ocean.addChild(tint);
 // Layer 2 — coral & scenery: the background's coral edges on their own layer, swaying, plus bubbles
 edgeSprite=new P.Sprite();edgeSprite.anchor.set(.5);edgeSprite.position.set(W/2,H/2);
 const edgeMask=new P.Sprite(edgeMaskTex());edgeMask.width=W;edgeMask.height=H;edgeSprite.mask=edgeMask;L.scenery.addChild(edgeMask,edgeSprite);
 const n2=smoothNoise(256,77);n2.source.addressMode='repeat';edgeDisp=new P.Sprite(n2);edgeDisp.renderable=false;edgeDisp.scale.set(2.2);L.scenery.addChild(edgeDisp);
 edgeFilter=new P.DisplacementFilter({sprite:edgeDisp,scale:{x:14,y:6}});edgeSprite.filters=[edgeFilter];
 const bubble=radial(32,[[0,'rgba(255,255,255,.0)'],[.55,'rgba(210,240,255,.15)'],[.8,'rgba(230,250,255,.85)'],[1,'rgba(255,255,255,0)']]);
 for(let i=0;i<46;i++){const b=new P.Sprite(bubble);b.anchor.set(.5);b.blendMode='add';resetBubble(b,true);bubbles.push(b);L.water.addChild(b);}
 // Layer 3 — water & lighting
 const n1=smoothNoise(256,19);n1.source.addressMode='repeat';waterDisp=new P.Sprite(n1);waterDisp.renderable=false;waterDisp.scale.set(3);stage.addChild(waterDisp);
 waterFilter=new P.DisplacementFilter({sprite:waterDisp,scale:{x:9,y:7}});world.filters=[waterFilter];
 const ct=causticTex(256);ct.source.addressMode='repeat';
 caus1=new P.TilingSprite({texture:ct,width:W,height:H});caus1.tileScale.set(1.6);caus1.alpha=.24;caus1.blendMode='add';
 caus2=new P.TilingSprite({texture:ct,width:W,height:H});caus2.tileScale.set(2.3);caus2.alpha=.16;caus2.blendMode='add';caus2.tint=0xbfe8ff;
 L.water.addChild(caus1,caus2);
 // roaming pools of light over the floor
 const pool=radial(256,[[0,'rgba(255,255,255,.9)'],[.45,'rgba(255,255,255,.3)'],[1,'rgba(255,255,255,0)']]);
 for(const [c,a,sz] of [[0x7fe6ff,.16,700],[0xffd27a,.14,620],[0xc58aff,.12,760]]){const l=new P.Sprite(pool);l.anchor.set(.5);l.blendMode='add';l.tint=c;l.alpha=a;l.width=l.height=sz;l.ph=Math.random()*7;l.base=a;lightPools.push(l);L.water.addChild(l);}
 // bright rippling band where the light enters at the surface
 surface=new P.TilingSprite({texture:canvasTex(256,64,(g,w,h)=>{const lg=g.createLinearGradient(0,0,0,h);lg.addColorStop(0,'rgba(220,250,255,.9)');lg.addColorStop(1,'rgba(220,250,255,0)');g.fillStyle=lg;for(let x=0;x<w;x+=2){const y=h*(.35+.25*Math.sin(x/w*Math.PI*6)+.1*Math.sin(x/w*Math.PI*14));g.fillRect(x,0,2,y);}}),width:W,height:90});
 surface.texture.source.addressMode='repeat';surface.blendMode='add';surface.alpha=.32;L.water.addChild(surface);
 const rt=rayTex();for(let i=0;i<7;i++){const r=new P.Sprite(rt);r.anchor.set(.5,0);r.blendMode='add';r.alpha=.12;r.x=(110+i*180)*W/1280;r.y=-30;r.width=170+(i%3)*60;r.height=H*1.05;r.rotation=-.18+i*.03;rays.push(r);L.water.addChild(r);}
 const mote=radial(32,[[0,'rgba(255,245,210,1)'],[.4,'rgba(255,235,170,.35)'],[1,'rgba(255,235,170,0)']]);
 for(let i=0;i<60;i++){const m=new P.Sprite(mote);m.anchor.set(.5);m.blendMode='add';m.x=Math.random()*W;m.y=Math.random()*H;m.scale.set(.15+Math.random()*.35);m.alpha=.25+Math.random()*.4;m.vx=(Math.random()-.5)*8;m.vy=-4-Math.random()*10;m.ph=Math.random()*7;motes.push(m);L.water.addChild(m);}
 vignette=new P.Sprite(canvasTex(512,288,(g,w,h)=>{const r=g.createRadialGradient(w/2,h/2,h*.35,w/2,h/2,w*.62);r.addColorStop(0,'rgba(10,0,25,0)');r.addColorStop(1,'rgba(10,0,25,.62)');g.fillStyle=r;g.fillRect(0,0,w,h);}));
 vignette.width=W;vignette.height=H;L.water.addChild(vignette);
 // shared textures for layers 4 and 5
 tex.glow=radial(128,[[0,'rgba(255,255,255,.95)'],[.35,'rgba(255,255,255,.45)'],[1,'rgba(255,255,255,0)']]);
 tex.shadow=radial(128,[[0,'rgba(0,0,12,.85)'],[.6,'rgba(0,0,12,.35)'],[1,'rgba(0,0,12,0)']]);
 tex.spark=radial(32,[[0,'rgba(255,255,255,1)'],[.35,'rgba(255,230,150,.8)'],[1,'rgba(255,200,80,0)']]);
 tex.flame=radial(64,[[0,'rgba(255,255,255,1)'],[.3,'rgba(255,220,140,.85)'],[.65,'rgba(255,120,30,.35)'],[1,'rgba(255,60,0,0)']]);tex.ray=rt;
 tex.spike=canvasTex(256,256,(g,w)=>{g.translate(w/2,w/2);for(let i=0;i<12;i++){const l=(i%3?.6:1)*w*.48,q=g.createLinearGradient(0,0,l,0);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.4,'rgba(255,255,255,.7)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.moveTo(0,-w*.035);g.lineTo(l,0);g.lineTo(0,w*.035);g.fill();g.rotate(Math.PI/6);}});
 tex.ring=canvasTex(256,256,(g,w)=>{g.strokeStyle='rgba(255,255,255,1)';g.lineWidth=10;g.shadowColor='#fff';g.shadowBlur=18;g.beginPath();g.arc(w/2,w/2,w/2-20,0,Math.PI*2);g.stroke();});
 causTop=new P.TilingSprite({texture:ct,width:W,height:H});causTop.tileScale.set(1.9);causTop.alpha=.08;causTop.blendMode='add';
 causTop.alpha=.06;L.lights=new P.Container({label:'L4-top-water-light'});stage.addChildAt(L.lights,root.GDSwim&&opt.swim?stage.getChildIndex(L.fish):stage.getChildIndex(L.cannons));L.lights.addChild(causTop);
 if(root.GDSwim&&opt.swim){// Fish go behind the scenery: this group only shows where the floor and open water are (tools/make-scenery-mask.py)
  L.behind=new P.Container({label:'L3-behind-scenery'});stage.addChildAt(L.behind,stage.getChildIndex(L.under));L.behind.addChild(L.under,L.lights,L.fish);
  L.near=new P.Container({label:'L3b-near-fish'});L.near.sortableChildren=true;stage.addChildAt(L.near,stage.getChildIndex(L.legend));}
 // Bosses (owner, 2026-12-31): their own layer above the water light, ripples, clouds and scenery, so nothing watery is drawn over them.
 L.boss=new P.Container({label:'L4b-bosses-above-water'});L.boss.sortableChildren=true;stage.addChildAt(L.boss,stage.getChildIndex(L.legend)+1);
 flash=new P.Sprite(P.Texture.WHITE);flash.width=W;flash.height=H;flash.blendMode='add';flash.tint=0xffe2a0;flash.alpha=0;L.fx.addChild(flash);
 // layer 5 pieces: cannons, shots, laser
 beamG=new P.Graphics();beamG.blendMode='add';L.shots.addChild(beamG);
 buildFortune();tex.coin=coinTex();
 GDPixi.layers=L;
 const q=(location.search.match(/[?&]quality=(high|low)/)||[])[1];if(q){qualityLocked=true;setQuality(q)}else setQuality('high');
}

// Quality: 'high' = full water warp + swaying coral layer; 'low' = same layers without the two full-screen warp passes.
// The renderer measures itself for the first few seconds and steps down on slow devices (?quality=high|low forces it).
function setQuality(q){quality=q==='low'?'low':'high';const hi=quality==='high';world.filters=hi?[waterFilter]:null;edgeSprite.filters=hi?[edgeFilter]:null;edgeSprite.visible=hi;
 bubbles.forEach((b,i)=>b.visible=hi||i%2===0);motes.forEach((m,i)=>m.visible=hi||i%2===0);GDPixi.quality=quality;}
let lowChecks=0;
function trackQuality(ms){if(qualityLocked)return;frameTimes.push(ms);if(frameTimes.length<90)return;const sorted=frameTimes.slice().sort((a,b)=>a-b),med=sorted[sorted.length>>1];frameTimes=[];
 if(quality==='high'){if(med>26)setQuality('low');else if(++lowChecks>=3)qualityLocked=true;return}
 // still too slow on the lighter setting: hand the table back to the classic 2D renderer
 if(med>40){GDPixi.active=false;app.canvas.style.display='none';GDPixi.fellBack=true;qualityLocked=true;}else qualityLocked=true;}
function resetBubble(b,anywhere){b.x=Math.random()*W;b.y=anywhere?Math.random()*H:H+20+Math.random()*80;const s=.18+Math.random()*.5;b.scale.set(s);b.vy=-(18+Math.random()*40);b.ph=Math.random()*7;b.alpha=.35+Math.random()*.45;}

// ---- Lucky Monk boss: the owner's monk-on-golden-carp art, mesh-warped so it moves like a 3D character ----
// Art faces right (head at u≈1). Regions in texture space (u,v 0..1): tail u<.30, fins v>.82, rider v<.55, waving hand near (.33,.08).
function monkMesh(){const t=texOf(opt.art.monkCarp);if(!t||!P.MeshPlane)return null;const m=new P.MeshPlane({texture:t,verticesX:26,verticesY:26});
 const buf=m.geometry.getBuffer?m.geometry.getBuffer('aPosition'):m.geometry.attributes.aPosition.buffer;m.__buf=buf;m.__rest=Float32Array.from(buf.data);m.__w=t.width;m.__h=t.height;m.__tx=t;m.__nx=m.__ny=n;m.pivot.set(t.width/2,t.height/2);return m;}
const clamp01=x=>x<0?0:x>1?1:x,bump=(x,a,b)=>clamp01(Math.min((x-a)/((b-a)*.3),(b-x)/((b-a)*.3)));
function animateMonk(m,t,style,steady){const R=m.__rest,D=m.__buf.data,W0=m.__w,H0=m.__h,ex=.34*W0,ey=.32*H0,wave=style==='wave',hx=wave?.33:.30,hy=wave?.08:.10,hr=wave?.18:.2,ha=wave?.24:.12,hf=wave?6:4.5,bounce=wave?.022:.012,bf=wave?3.2:2.4;
 for(let i=0;i<R.length;i+=2){const x0=R[i],y0=R[i+1],u=x0/W0,v=y0/H0;let x=x0,y=y0;
  const wt=Math.pow(clamp01((.30-u)/.30),1.5);const ts=clamp01((.31-u)/.2),ta=ts*.5*Math.sin(t*3.6+u*5),tdx=x-.3*W0,tdy=y-.55*H0;x=.3*W0+(tdx*Math.cos(ta)-tdy*Math.sin(ta))*(1-.16*ts*(.5+.5*Math.cos(t*3.6)));y=.55*H0+tdx*Math.sin(ta)+tdy*Math.cos(ta);          // tail sweep
  if(v>.45&&!steady)y+=Math.sin(t*3.2+u*5)*H0*.02*clamp01((v-.45)/.2);                                                                                 // body ripple
  const wf=clamp01((v-.80)/.15)*bump(u,.28,.68);y+=Math.sin(t*7+u*4)*H0*.03*wf;x+=Math.cos(t*7)*W0*.01*wf;               // fins flap
  const wm=clamp01((.56-v)/.56)*bump(u,.12,.92);y-=Math.abs(Math.sin(t*bf))*H0*bounce*wm;if(!steady)x+=Math.sin(t*bf/2)*W0*.008*wm;    // rider bounce (gold) / breathing (red)
  const d=Math.hypot(u-hx,v-hy),wh=Math.pow(clamp01(1-d/hr),1.2);if(wh>0){const a=Math.sin(t*hf)*ha*wh,cx=x-ex,cy=y-ey;x=ex+cx*Math.cos(a)-cy*Math.sin(a);y=ey+cx*Math.sin(a)+cy*Math.cos(a);} // waving hand
  D[i]=x;D[i+1]=y;}
 m.__buf.update();}
// ---- Phoenix that leads the Lucky Monk jackpot: flapping mesh + fire halo, sunburst, aura and flame trail ----
// Art faces right. Body line v≈.48; upper wing v<.44, lower wing v>.56 (u .30–.86); tail u<.42; head u>.82.
function meshFrom(img,n){const t=texOf(img);if(!t||!P.MeshPlane)return null;const m=new P.MeshPlane({texture:t,verticesX:n,verticesY:n});
 const buf=m.geometry.getBuffer?m.geometry.getBuffer('aPosition'):m.geometry.attributes.aPosition.buffer;m.__buf=buf;m.__rest=Float32Array.from(buf.data);m.__w=t.width;m.__h=t.height;m.__tx=t;m.__nx=m.__ny=n;m.pivot.set(t.width/2,t.height/2);return m;}
// Wing beat seen from above (swim.js wing): the wings sweep from swept back, through straight, to curled forward.
const quietBird=root.matchMedia?.('(prefers-reduced-motion: reduce)');
const wingPose=(u,v,t,out)=>root.GDSwim?root.GDSwim.wing(u,v,t,out):(out[0]=u,out[1]=v);
function animatePhoenix(m,t){
 const R=m.__rest,D=m.__buf.data,pt=[0,0];
 for(let i=0;i<R.length;i+=2){
   wingPose(R[i]/m.__w,R[i+1]/m.__h,t,pt);
   D[i]=pt[0]*m.__w;D[i+1]=pt[1]*m.__h;
 }
 m.__buf.update();
}
// Fire around a bird: two soft glows and a hot highlight that share its moving feathers.
function fireTwins(m){const mk=(tint,alpha,blur)=>{const x=new P.Mesh({geometry:m.geometry,texture:m.texture});x.pivot.copyFrom(m.pivot);x.blendMode='add';x.tint=tint;x.alpha=alpha;if(blur&&P.BlurFilter&&quality==='high')x.filters=[new P.BlurFilter({strength:blur,quality:3,resolution:.5})];return x;};
 return {outer:mk(0xff3c00,1,30),inner:mk(0xffa826,1,9),hot:mk(0xffe9a8,.5,0)};}
function fireDraw(tw,m,t,low){const p=.5+.5*Math.sin(t*7.3)*Math.sin(t*3.1);if(low)for(const x of [tw.outer,tw.inner])if(x.filters?.length)x.filters=null;
 tw.outer.scale.set(m.scale.x*(low?1.1:1.05),m.scale.y*(low?1.1:1.05));tw.inner.scale.set(m.scale.x*1.02,m.scale.y*1.02);tw.hot.scale.copyFrom(m.scale);
 tw.outer.alpha=low?.45:.9+.1*p;tw.inner.alpha=low?.5:.85+.15*p;tw.hot.alpha=.34+.2*p;for(const x of [tw.outer,tw.inner,tw.hot])x.rotation=m.rotation;}
// The firebird's fire (owner, 2026-12-31: "bright fire, flame effects, super bright"). A WebGL shader: every point looks
// ahead of and below itself for the bird's feathers, and burns if it finds them, so flames stream up and back off the whole
// moving bird, white-hot at the feathers, through yellow and orange to red at the tips.
const FIRE_V=`in vec2 aPosition;out vec2 vTextureCoord;uniform vec4 uInputSize;uniform vec4 uOutputFrame;uniform vec4 uOutputTexture;
void main(void){vec2 p=aPosition*uOutputFrame.zw+uOutputFrame.xy;p.x=p.x*(2.0/uOutputTexture.x)-1.0;p.y=p.y*(2.0*uOutputTexture.z/uOutputTexture.y)-uOutputTexture.z;gl_Position=vec4(p,0.0,1.0);vTextureCoord=aPosition*(uOutputFrame.zw*uInputSize.zw);}`;
const FIRE_F=`precision highp float;in vec2 vTextureCoord;out vec4 finalColor;uniform sampler2D uTexture;uniform vec4 uInputSize;uniform vec4 uInputClamp;uniform float uTime;uniform float uDir;uniform float uPower;uniform float uSteps;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p){float a=0.5,s=0.0;for(int i=0;i<3;i++){s+=a*noise(p);p=p*2.03+vec2(17.0,9.0);a*=0.5;}return s;}
void main(void){vec2 px=vTextureCoord*uInputSize.xy;vec2 flow=vec2(uDir*0.62,1.0);float heat=0.0;
 float sway=fbm(vec2(px.x*0.011,px.y*0.008+uTime*1.5))-0.5;
 for(int i=0;i<12;i++){if(float(i)>=uSteps)break;float t=float(i)/(uSteps-1.0);float reach=t*uPower;
  vec2 q=(px+flow*reach+vec2(sway*90.0*t,0.0))*uInputSize.zw;float a=texture(uTexture,clamp(q,uInputClamp.xy,uInputClamp.zw)).a;
  float lick=fbm(vec2(px.x*0.021-uDir*uTime*1.2,px.y*0.017+uTime*3.4)+t*1.9);
  heat=max(heat,a*pow(1.0-t,1.4)*clamp(lick*2.5-0.55,0.0,1.5));}
 float inside=texture(uTexture,clamp(vTextureCoord,uInputClamp.xy,uInputClamp.zw)).a;
 heat=heat*1.1;
 vec3 col=mix(vec3(1.0,0.13,0.0),vec3(1.0,0.5,0.03),smoothstep(0.12,0.5,heat));col=mix(col,vec3(1.0,0.86,0.36),smoothstep(0.45,0.85,heat));col=mix(col,vec3(1.0,1.0,0.9),smoothstep(0.85,1.25,heat));
 float al=smoothstep(0.1,0.5,heat)*(1.0-inside*0.55);finalColor=vec4(col*al*min(0.55+heat*0.7,1.3),al);}`;
let fireProgram=null;
function fireCloak(mesh){if(quality==='low'||!P.Filter||!P.GlProgram)return null;try{fireProgram=fireProgram||P.GlProgram.from({vertex:FIRE_V,fragment:FIRE_F,name:'phoenix-fire'});
  const src=new P.Mesh({geometry:mesh.geometry,texture:mesh.texture});src.pivot.copyFrom(mesh.pivot);
  const f=new P.Filter({glProgram:fireProgram,resources:{fire:{uTime:{value:0,type:'f32'},uDir:{value:1,type:'f32'},uPower:{value:170,type:'f32'},uSteps:{value:quality==='high'?12:8,type:'f32'}}},padding:190,resolution:quality==='high'?.75:.5,antialias:'off'});
  f.blendMode='add';src.filters=[f];src.__fire=f;return src;}catch(e){console.warn('phoenix fire',e);return null;}}
function phoenixRig(){const mesh=meshFrom(opt.art.phoenixJp,40);if(!mesh)return null;const g=new P.Container();
 const aura=new P.Sprite(tex.glow),core=new P.Sprite(tex.glow),shadow=new P.Mesh({geometry:mesh.geometry,texture:mesh.texture}),reins=new P.Graphics();
 for(const x of [aura,core]){x.anchor.set(.5);x.blendMode='add';}aura.tint=0xff5200;core.tint=0xffe08a;shadow.pivot.copyFrom(mesh.pivot);shadow.tint=0x05000f;shadow.alpha=.34;
 const tw=fireTwins(mesh),cloak=fireCloak(mesh);g.addChild(shadow,aura,tw.outer,tw.inner);if(cloak)g.addChild(cloak);g.addChild(mesh,tw.hot,core);
 return {g,aura,core,mesh,shadow,tw,cloak,reins,emission:0};}
// Two burning gold ropes from the bird's body to the coin chain on the koi's collar.
function reins(g,d,s,px,py,pw,t){g.clear();const ends=[[s*.86,s*.10],[s*.72,s*.62]];ends.forEach(([ex,ey],i)=>{const x0=px-d*pw*.03,y0=py+(i?1:-1)*pw*.035,x1=d*ex,y1=ey,mx=(x0+x1)/2,my=(y0+y1)/2+14;
 for(const [w,c,a] of [[17,0xff5a00,.3],[8,0xffa41c,.75],[3,0xfff4c4,1]])g.moveTo(x0,y0).quadraticCurveTo(mx,my,x1,y1).stroke({width:w,color:c,alpha:a,cap:'round'});
 for(let k=0;k<5;k++){const u=(k/5+t*.35+i*.1)%1,q=1-u,x=q*q*x0+2*q*u*mx+u*u*x1,y=q*q*y0+2*q*u*my+u*u*y1;g.circle(x,y,4+3*Math.sin(t*9+k*2)).fill({color:0xfff7d6,alpha:.95});}});}
function flames(f,ph,game,dt){// fire shed from the tail and both wing tips
 if(sparks.length>=SPARK_MAX-8)return;ph.emission+=dt*(quality==='low'?38:150);
 const n=Math.floor(ph.emission);ph.emission-=n;if(!n)return;
 const pw=ph.mesh.__w*Math.abs(ph.mesh.scale.y),phh=ph.mesh.__h*Math.abs(ph.mesh.scale.y),gx=f.x+ph.g.x,gy=f.y+ph.g.y;
 const spots=[[.05,.55],[.14,.59],[.5,.04],[.5,.95],[.28,.5],[.66,.05],[.66,.94],[.46,.2],[.46,.8],[.52,.3],[.52,.7]];
 const pt=[0,0];
 for(let i=0;i<n;i++){const [u,v]=spots[(Math.random()*spots.length)|0],s=new P.Sprite(tex.flame);s.anchor.set(.5);s.blendMode='add';s.tint=[0xffe08a,0xffa030,0xff5a14,0xff3a0a][(Math.random()*4)|0];
  wingPose(u,v,ph.t,pt);const lx=(ph.free?1:f.dir)*(pt[0]-.5)*pw+(Math.random()-.5)*22,ly=(pt[1]-.5)*phh+(Math.random()-.5)*22,ca=Math.cos(ph.rot||0),sa=Math.sin(ph.rot||0),bk=70+Math.random()*120,hx=(ph.free?1:f.dir)*ca,hy=(ph.free?1:f.dir)*sa;
  s.x=gx+lx*ca-ly*sa;s.y=gy+lx*sa+ly*ca;s.vx=-hx*bk;s.vy=-hy*bk-20-Math.random()*45;s.life=s.max=.6+Math.random()*.7;s.size=.35+Math.random()*.55;s.flame=true;L.fx.addChild(s);sparks.push(s);}
 if(Math.random()<.5){const e=new P.Sprite(tex.spark);e.anchor.set(.5);e.blendMode='add';e.tint=0xfff3c0;e.x=gx+(Math.random()-.5)*pw*.8;e.y=gy+(Math.random()-.5)*phh*.8;e.vx=(Math.random()-.5)*60;e.vy=-40-Math.random()*50;e.life=e.max=.9;e.size=.3+Math.random()*.3;L.fx.addChild(e);sparks.push(e);}}
// ---- Electric blue dragon: crackling lightning over the body (L4) and a blue aura (L2) ----
function zigzag(g,x0,y0,x1,y1,j){const n=9,pts=[[x0,y0]];for(let i=1;i<n;i++){const t=i/n,nx=-(y1-y0),ny=x1-x0,l=Math.hypot(nx,ny)||1,o=(Math.random()-.5)*j;pts.push([x0+(x1-x0)*t+nx/l*o,y0+(y1-y0)*t+ny/l*o]);}pts.push([x1,y1]);
 const tr=(w,c,a)=>{g.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);g.stroke({width:w,color:c,alpha:a,cap:'round',join:'round'});};tr(7,0x2f9bff,.35);tr(2.2,0xe8fbff,.95);}
function electric(v,f,bw,bh,game,pulse){v.eaura.position.set(0,0);v.eaura.width=bw*1.5;v.eaura.height=bh*1.6;v.eaura.alpha=.35+.25*pulse;
 if(game.time-v.zapAt>.07){v.zapAt=game.time;v.zap.clear();const n=2+((Math.random()*3)|0);for(let i=0;i<n;i++){const ax=(Math.random()-.5)*bw*.85,ay=(Math.random()-.5)*bh*.6,bx=ax+(Math.random()-.5)*bw*.5,by=ay+(Math.random()-.5)*bh*.5;zigzag(v.zap,ax,ay,bx,by,26);}
  if(Math.random()<.25)lightAt(f.x+(Math.random()-.5)*bw*.6,f.y+(Math.random()-.5)*bh*.4,0x4fb8ff,340,.12);}}
// ---- Defeat: caught creatures flash white, spin and shrink away (L3/L4) ----
// ---- Victory pass (owner, 2026-12-31): every time a 3D boss is beaten it does not just vanish. It flashes and spins where it
// was caught, swells up, then charges right across the screen in gold light, trailing coins and afterimages, and off the far side.
const passes=[];
function victory(v,r,id){const B=root.GDBoss3D;if(!B||B.off||!B.has(v.d3name)||passes.length>1)return false;
 const s=new P.Sprite(P.Texture.EMPTY);s.anchor.set(.5);s.zIndex=40;const glow=new P.Sprite(tex.glow);glow.anchor.set(.5);glow.blendMode='add';glow.tint=0xffc43a;glow.zIndex=39;
 const ghosts=[0,1,2].map(()=>{const g=new P.Sprite(P.Texture.EMPTY);g.anchor.set(.5);g.blendMode='add';g.tint=0xffb21e;g.zIndex=38;g.visible=false;return g;});
 L.boss.addChild(glow,...ghosts,s);const dir=r.x<W/2?1:-1;
 passes.push({name:v.d3name,key:'win'+id,s,glow,ghosts,x:r.x,y:r.y,x0:r.x,y0:r.y,dir,w:v.d3.width||300,t:0,hist:[],at:0,coin:0,tx:null});lightAt(r.x,r.y,0xfff2b0,520,.45);return true;}
function passDraw(dt){const B=root.GDBoss3D,calm=!!calmHit?.matches;for(let i=passes.length-1;i>=0;i--){const p=passes[i];p.t+=dt;const HOLD=calm?.3:.75,RUN=calm?1.1:1.7,u=Math.min(1,p.t/HOLD),k=Math.max(0,(p.t-HOLD)/RUN);
  const done=k>=1||!B||B.off,cv=done?null:B.frame(p.name,p.key,{t:p.t*2.4,dir:p.dir,flash:Math.max(0,1-p.t*2.2)*3,spin:calm||B.BOSSES[p.name].flip?0:(1-(1-u)*(1-u))*Math.PI*2,lag:k>0?-p.dir*.8:0});
  if(!cv){B?.drop(p.key);for(const x of [p.s,p.glow,...p.ghosts])x.destroy();if(p.tx)p.tx.destroy(true);passes.splice(i,1);continue;}
  if(!p.tx){p.tx=P.Texture.from(cv);p.s.texture=p.tx;p.ghosts.forEach(g=>g.texture=p.tx);}p.tx.source.update();
  const e=k*k*(.6+.4*k),far=p.dir>0?W+p.w*1.1:-p.w*1.1;p.x=p.x0+(far-p.x0)*e;p.y=p.y0+(H*.5-p.y0)*Math.min(1,k*2.2)-Math.sin(k*Math.PI)*H*.1+Math.sin(p.t*9)*6*(1-k);
  const big=p.w*(1+.16*u*(2-u))*(1+.1*Math.sin(p.t*16)*(1-u));p.s.position.set(p.x,p.y);p.s.width=p.s.height=big;p.s.rotation=-p.dir*.16*Math.sin(Math.min(1,k*1.6)*Math.PI)+(B.BOSSES[p.name].flip?Math.sin(u*Math.PI*3)*.22*(1-u):0);
  p.glow.position.set(p.x,p.y);p.glow.width=p.glow.height=big*1.05;p.glow.alpha=.26+.1*Math.sin(p.t*11);
  if(quality!=='low'&&p.t-p.at>.05){p.at=p.t;p.hist.unshift([p.x,p.y,big,p.s.rotation]);p.hist.length=Math.min(p.hist.length,8);}
  p.ghosts.forEach((g,j)=>{const h=p.hist[(j+1)*2];g.visible=k>0&&!!h&&!calm;if(!g.visible)return;g.position.set(h[0],h[1]);g.width=g.height=h[2];g.rotation=h[3];g.alpha=[.2,.12,.07][j];});
  p.coin-=dt;if(p.coin<=0&&p.x>-40&&p.x<W+40){p.coin=k>0?.07:.16;burst(p.x-p.dir*big*.18,p.y+(Math.random()-.5)*big*.25,0,0xffd24a,k===0&&p.t<.2);}}}
function defeats(dt){for(let i=dying.length-1;i>=0;i--){const d=dying[i];d.t+=dt;
 if(root.CW?.active){const u=d.t/.17;if(u>=1){d.r.destroy({children:true});dying.splice(i,1);continue}d.r.scale.set(1+.38*u);d.r.rotation=Math.sin(d.t*90)*.07;if(d.v.flash&&!d.v.mesh)d.v.flash.alpha=u;continue}// CashWorld: swells, flashes, then pops into coins
 const u=d.t/.45;if(u>=1){d.r.destroy({children:true});dying.splice(i,1);continue}
 d.r.rotation+=dt*7*d.dir;d.r.scale.set(1-u*.75);d.r.alpha=1-u*u;if(d.v.flash&&!d.v.mesh)d.v.flash.alpha=.9*(1-u);}}
// ---- 3D-style spinning coins that fly to the catcher's seat (L7) ----
function coinTex(){return canvasTex(96,96,(g,w)=>{const c=w/2;let r=g.createRadialGradient(c*.8,c*.7,4,c,c,c);r.addColorStop(0,'#fff6c0');r.addColorStop(.45,'#ffd24a');r.addColorStop(.85,'#c7860c');r.addColorStop(1,'#7a4a00');g.fillStyle=r;g.beginPath();g.arc(c,c,c-2,0,7);g.fill();
 g.lineWidth=5;g.strokeStyle='#8a5200';g.beginPath();g.arc(c,c,c-6,0,7);g.stroke();g.lineWidth=2;g.strokeStyle='#fff0a0';g.beginPath();g.arc(c,c,c-11,0,7);g.stroke();
 g.fillStyle='#7a4a00';g.fillRect(c-11,c-11,22,22);g.strokeStyle='#ffe58a';g.lineWidth=2;g.strokeRect(c-11,c-11,22,22);});}
const SEATS=[[105,48],[(root.GD_W||1280)-105,48],[105,672],[(root.GD_W||1280)-105,672]];
function spawnCoins(e){const pop=e.show!==undefined,size=e.size||50,n=pop?Math.round(Math.min(48,8+size*.22+Math.sqrt(e.show)*1.6)):Math.min(24,10+Math.round((e.points||0)/35)),seat=SEATS[e.owner]||SEATS[2];for(let k=0;k<n&&coins.length<(pop?240:140);k++){const s=new P.Sprite(tex.coin);s.anchor.set(.5);const a=k/n*Math.PI*2+Math.random()*.4,sp=pop?size*(.7+Math.random()*1.7)+30:82+Math.random()*98;
 coins.push({s,x0:e.x,y0:e.y,mx:e.x+Math.cos(a)*sp,my:e.y+Math.sin(a)*sp-50,x1:seat[0],y1:seat[1],t:pop?-.13-Math.random()*.12:-k*.009,dur:1.05+Math.random()*.25,ph:Math.random()*7,sz:.26+Math.random()*.08});L.fx.addChild(s);}}
function stepCoins(dt){for(let i=coins.length-1;i>=0;i--){const c=coins[i];c.t+=dt;const u=c.t/c.dur;if(u<0){c.s.visible=false;continue}c.s.visible=true;if(u>=1){c.s.destroy();coins.splice(i,1);continue}
 let x,y;if(u<.3){const k=1-Math.pow(1-u/.3,2);x=c.x0+(c.mx-c.x0)*k;y=c.y0+(c.my-c.y0)*k;}else{const k=(u-.3)/.7,e=k*k;x=c.mx+(c.x1-c.mx)*e;y=c.my+(c.y1-c.my)*e-Math.sin(k*Math.PI)*40;}
 c.s.position.set(x,y);const spin=Math.cos(c.t*14+c.ph);c.s.scale.set(c.sz*(.18+.82*Math.abs(spin)),c.sz);c.s.tint=spin>0?0xffffff:0xe0b050;c.s.alpha=u>.9?(1-u)/.1:1;}}
// ---- Fortune event: golden clouds roll in while a jackpot is on the table (normal → entrance → event → exit → normal) ----
GDPixi.config={fortuneIn:1.5,fortuneOut:1.5};
function cloudTex(){return canvasTex(512,220,(g,w,h)=>{for(let i=0;i<26;i++){const r=28+Math.random()*48,x=r+Math.random()*(w-2*r),y=r+Math.random()*(h-2*r),rg=g.createRadialGradient(x,y-r*.2,r*.1,x,y,r);rg.addColorStop(0,'rgba(255,252,235,.95)');rg.addColorStop(.6,'rgba(255,232,170,.75)');rg.addColorStop(1,'rgba(255,210,120,0)');g.fillStyle=rg;g.beginPath();g.arc(x,y,r,0,7);g.fill();}});}
function buildFortune(){const ct=cloudTex();fortune.tint=new P.Graphics();fortune.tint.rect(0,0,W,H).fill({color:0xffb52a});fortune.tint.blendMode='add';fortune.tint.alpha=0;
 fortune.rays=new P.Container();for(let i=0;i<16;i++){const r=new P.Sprite(tex.ray);r.anchor.set(.5,0);r.rotation=i*Math.PI/8;r.blendMode='add';r.tint=0xffd27a;r.width=260;r.height=900;fortune.rays.addChild(r);}fortune.rays.position.set(W/2,H/2);fortune.rays.alpha=0;
 L.water.addChild(fortune.tint,fortune.rays);
 for(let i=0;i<12;i++){const top=i<6,c=new P.Sprite(ct);c.anchor.set(.5);const k=i%6;c.home={x:(k+.5)*W/6+(Math.random()-.5)*60,y:top?20+Math.random()*40:H-20-Math.random()*40};c.side=c.home.x<W/2?-1:1;c.width=360+Math.random()*120;c.height=c.width*.43;if(!top)c.scale.y*=-1;c.alpha=0;c.drift=Math.random()*7;fortune.clouds.push(c);L.water.addChild(c);}}
function stepFortune(game,dt,now){const on=game.fish.some(f=>f.giant||f.monk),cfg=GDPixi.config;fortune.level=Math.max(0,Math.min(1,fortune.level+(on?dt/cfg.fortuneIn:-dt/cfg.fortuneOut)));
 const lv=fortune.level,e=lv*lv*(3-2*lv);GDPixi.fortuneState=lv<=0?'normal':lv>=1?'event':on?'entrance':'exit';
 fortune.tint.alpha=.045*e;fortune.rays.alpha=.07*e;fortune.rays.rotation=now*.05;
 for(const c of fortune.clouds){c.visible=e>0;c.alpha=.85*e;c.x=c.home.x+c.side*(1-e)*760+Math.sin(now*.2+c.drift)*25;c.y=c.home.y+Math.sin(now*.3+c.drift)*6;}}
let trailAcc=0;
// ---- 3D bosses (vendor/boss3d.js): only the ones listed in assets/models/index.json; the rest keep the flat art ----
let models=null;
function bossModels(){if(models||!opt.swim)return;models=new Set();fetch('assets/models/index.json').then(r=>r.ok?r.json():[]).then(list=>{if(!list.length)return;const s=document.createElement('script');s.src='vendor/boss3d.js';s.onload=()=>{list.forEach(n=>{models.add(n);root.GDBoss3D?.load(n);});};document.head.appendChild(s);}).catch(()=>{});}
function flat3D(v){if(v.d3on){v.d3on=false;v.d3.visible=v.d3s.visible=false;v.body.visible=true;}return false;}
function wait3D(v,f){if(f.age>8)return false;for(const x of [v.body,v.flash,v.cast])if(x&&!x.destroyed)x.visible=false;return true;}
// ---- Each 3D boss crosses the screen in its own style (owner, 2026-12-31). Blue dragon: the loudest. It surges like a wave,
// glows electric blue, streams long fluid tails of light behind it, throws forked lightning and sends out charge rings.
// Monks: a turning fan of gold light and a sprinkle of gold. Toad: every landing thumps out a gold ring and sparks.
function style3D(v,f,s,w,game){const t=game.time,calm=!!calmHit?.matches,low=quality==='low',el=/electric/i.test(f.name),toad=/toad/i.test(f.name);
 let q=v.st;if(!q){q=v.st={out:[],glow:[],at:0,bolt:0,ring:t+2.5,hopC:0};
  const n=el?2:1;for(let i=0;i<n;i++){const g=new P.Sprite(v.d3.texture);g.anchor.set(.5);g.blendMode='add';g.tint=el?(i?0x2a6bff:0x7fe0ff):0xffc94a;v.root.addChildAt(g,v.root.getChildIndex(v.d3));q.glow.push(g);}
  q.halo=new P.Sprite(tex.glow);q.halo.anchor.set(.5);q.halo.blendMode='add';q.halo.tint=el?0x2f8bff:0xffc43a;v.root.addChildAt(q.halo,0);
  if(f.monk){q.fan=new P.Container();for(let i=0;i<10;i++){const r=new P.Sprite(tex.ray);r.anchor.set(.5,0);r.rotation=i*Math.PI/5;r.blendMode='add';r.tint=0xffd27a;q.fan.addChild(r);}v.root.addChildAt(q.fan,1);}
  if(el){q.tail=new P.Graphics();q.tail.blendMode='add';q.tail.zIndex=4.5;q.zap=new P.Graphics();q.zap.blendMode='add';q.zap.zIndex=6;L.boss.addChild(q.tail,q.zap);q.out.push(q.tail,q.zap);}}
 const beat=.5+.5*Math.sin(t*5.2),hot=v.flashT*5;
 q.halo.width=w*(el?.95:.8);q.halo.height=w*(el?.6:.7);q.halo.alpha=(el?.4:.26)+.14*beat+hot*.2;
 if(el&&!calm){const wave=Math.sin(t*2.3+f.id);v.d3.y=wave*s*.13;v.d3.rotation+=Math.cos(t*2.3+f.id)*.075*f.dir;v.d3.width=v.d3.height=v.d3.width*(1+.035*Math.sin(t*4.6));}// rides like a wave: fluid, never a straight slide
 else if(f.monk&&!calm){v.d3.y=Math.sin(t*1.7)*s*.05;v.d3.rotation+=Math.sin(t*1.3)*.035;}
 q.glow.forEach((g,i)=>{g.texture=v.d3.texture;g.position.copyFrom(v.d3.position);g.rotation=v.d3.rotation;const k=el?1.05+i*.08+.03*beat:1.05+.02*beat;g.width=g.height=v.d3.width*k;g.alpha=low?0:el?(i?.16:.3)+.18*beat+hot*.3:.1+.1*beat+hot*.3;g.visible=g.alpha>0;});
 if(q.fan){q.fan.rotation=t*.35;q.fan.alpha=low?0:.13+.05*beat;for(const r of q.fan.children){r.width=w*.13;r.height=w*.62;}}
 const bx=f.x+v.d3.x,by=f.y+v.d3.y;
 if(f.monk&&!low&&t-q.at>.42){q.at=t;burst(bx-f.dir*w*.22,by+w*.08,0,0xffd24a,false);}
 if(toad){const c=(f.age/1.7)%1;if(c>=.7&&q.hopC<.7&&f.age>1){const g=new P.Sprite(tex.ring);g.anchor.set(.5);g.blendMode='add';g.tint=0xffd86a;g.x=bx;g.y=by+w*.2;g.life=g.max=.6;g.grow=w*1.5;g.flat=.38;L.fx.addChild(g);rings.push(g);if(!low)burst(bx,by+w*.2,0,0xffd24a,false);lightAt(bx,by,0xffc43a,w*.9,.3);}q.hopC=c;}
 if(!el)return;
 // fluid tails: ribbons of light streaming out behind, each a travelling wave that widens toward its tip
 const T=q.tail;T.clear();const N=low?0:22,len=w*.46,ax=bx-f.dir*w*.13,ay=by,strands=calm?1:3;
 for(let j=0;j<strands&&N;j++){const amp=w*(.075+.03*j),sp=6.5-j*1.1,off=(j-1)*w*.06,pt=i=>{const u=i/N;return [ax-f.dir*u*len*(1-.12*j),ay+off*(.3+u)+Math.sin(u*(6+j*1.7)-t*sp+j*2.1)*amp*Math.sqrt(u)+Math.sin(t*2.3+f.id-u*2.2)*s*.13*u];};
  for(let i=0;i<N;i++){const a=pt(i),b=pt(i+1),u=i/N;T.moveTo(a[0],a[1]).lineTo(b[0],b[1]).stroke({width:(1-u)*w*.034+2,color:0x2f8bff,alpha:.30*(1-u)+.03,cap:'round'});T.moveTo(a[0],a[1]).lineTo(b[0],b[1]).stroke({width:(1-u)*w*.011+1,color:0xd8f6ff,alpha:.8*(1-u)+.05,cap:'round'});}
  if(!calm&&Math.random()<.16){const e=pt(N*(.4+Math.random()*.6)|0);if(sparks.length<SPARK_MAX-40)burst(e[0],e[1],0,0x7fd4ff,false);}}
 // forked lightning thrown from the dragon, and a charge ring every few seconds
 const Z=q.zap;if(t-q.bolt>.16)Z.clear();
 if(!calm&&t-q.bolt>(low?.9:.45)+Math.random()*.25){q.bolt=t;Z.clear();const n=low?1:2;for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,d=w*(.38+Math.random()*.3),sx=bx+Math.cos(a)*w*.16,sy=by+Math.sin(a)*w*.1,ex=bx+Math.cos(a)*d,ey=by+Math.sin(a)*d*.62;zigzag(Z,sx,sy,ex,ey,w*.09);
   const a2=a+(Math.random()-.5)*1.2,mx=(sx+ex)/2,my=(sy+ey)/2;zigzag(Z,mx,my,mx+Math.cos(a2)*d*.45,my+Math.sin(a2)*d*.3,w*.05);if(!i)lightAt(ex,ey,0x8fd8ff,w*.42,.18);}}
 if(!calm&&t>q.ring){q.ring=t+3.4;for(let i=0;i<2;i++){const g=new P.Sprite(tex.ring);g.anchor.set(.5);g.blendMode='add';g.tint=i?0xe8fbff:0x3fa8ff;g.x=bx;g.y=by;g.life=g.max=.55+i*.2;g.grow=w*(1.25+i*.5);g.flat=.62;L.fx.addChild(g);rings.push(g);}lightAt(bx,by,0x6fc4ff,w*1.2,.35);burst(bx,by,0,0x9fe0ff,!low);}}
function boss3D(v,f,s,game){const B=root.GDBoss3D;if(!B||!models.has(f.name)||B.off)return flat3D(v);if(!B.has(f.name)){B.load(f.name);return wait3D(v,f);}
 const cv=B.frame(f.name,f.id,{t:f.swim??game.time,dir:f.dir,flash:v.flashT*4,hop:f.kind==='toad'?root.GDSwim.hop(f.age):null,lag:Math.max(-1,Math.min(1,-(f.turn||0)*2))});if(!cv)return false;
 if(!v.d3){const tx=P.Texture.from(cv);v.d3=new P.Sprite(tx);v.d3s=new P.Sprite(tx);for(const x of [v.d3s,v.d3]){x.anchor.set(.5);}v.d3s.tint=0x05000f;v.d3s.alpha=.36;v.root.addChildAt(v.d3s,0);v.root.addChildAt(v.d3,v.root.getChildIndex(v.body)+1);}
 v.d3on=true;v.d3name=f.name;v.d3cv=cv;v.d3box=B.box(f.name);v.d3.texture.source.update();const free=root.GDSwim.FREE.has(f.kind),w=s*B.size(f.name),hit=1+v.flashT*.5;v.d3.width=v.d3.height=w*hit;v.d3s.width=v.d3s.height=w;
 const tilt=free?0:f.dir*(f.pitch||0);v.d3.rotation=tilt;v.d3s.rotation=tilt;v.d3s.position.set(20,s*.12+30);v.d3.position.set(0,0);
 style3D(v,f,s,w,game);
 for(const x of [v.body,v.flash,v.cast,v.tw?.outer,v.tw?.inner,v.tw?.hot])if(x&&!x.destroyed)x.visible=false;return true;}
// The character's own outline in solid white, drawn over it while a hit burns.
const calmHit=root.matchMedia?.('(prefers-reduced-motion: reduce)'),whites=new Map();let whiteFx=null;
function whiteOf(t){let w=whites.get(t);if(w)return w;try{if(!whiteFx){whiteFx=new P.ColorMatrixFilter();whiteFx.matrix=[0,0,0,0,1, 0,0,0,0,.97, 0,0,0,0,.86, 0,0,0,1,0];}
 const s=new P.Sprite(t),k=Math.min(1,320/Math.max(t.width,t.height));s.scale.set(k);s.filters=[whiteFx];const c=new P.Container();c.addChild(s);w=P.RenderTexture.create({width:Math.ceil(t.width*k),height:Math.ceil(t.height*k)});app.renderer.render({container:c,target:w,clear:true});c.destroy({children:true});}catch(e){w=P.Texture.EMPTY;}
 whites.set(t,w);return w;}
function whiteHot(v){const F=v.flashT/.12;if(F<=0){if(v.white)for(const w of v.white)w.visible=false;return;}
 const bodies=[v.body];if(v.phx)bodies.push(v.phx.mesh);
 if(!v.white)v.white=bodies.map(b=>{const t=b.__tx||b.texture,w=b.__buf?new P.Mesh({geometry:b.geometry,texture:whiteOf(t)}):new P.Sprite(whiteOf(t));if(!b.__buf)w.anchor.set(.5);w.blendMode='add';b.parent.addChildAt(w,b.parent.getChildIndex(b)+1);return w;});
 v.white.forEach((w,i)=>{const b=bodies[i];w.visible=b.visible;if(b.__buf)w.pivot.copyFrom(b.pivot);else{const t=b.texture;w.texture=whiteOf(t);}w.position.copyFrom(b.position);w.rotation=b.rotation;if(b.__live)w.texture=whiteOf(b.texture);w.alpha=F*F*(v.god?.2:v.legend?.8:.75);
  if(b.__buf)w.scale.copyFrom(b.scale);else w.scale.set(b.scale.x*b.texture.width/w.texture.width,b.scale.y*b.texture.height/w.texture.height);});}
// ---- The gods (owner's animated bosses, assets/jackpots/*-boss.png): 6 x 4 frames of 384 px, one action every 1.12 s ----
const GODP={baseWidth:384,width:300,height:330},godSheets=new Map();
function godFrames(f){let g=godSheets.get(f.god);if(g)return g;g=[];for(const k of f.godArt){const t=texOf(opt.art[k]);if(!t)return null;const u=t.source.width/6;for(let i=0;i<24;i++)g.push(new P.Texture({source:t.source,frame:new P.Rectangle(i%6*u,Math.floor(i/6)*u,u,u)}));}godSheets.set(f.god,g);return g;}
// The body is a mesh so the legs can walk (swim.js godPose); every frame of the action plays on the same mesh.
function godMesh(t,tx){if(!P.MeshPlane||!P.Mesh)return;const N=25,m=new P.MeshPlane({texture:tx,verticesX:N,verticesY:N}),buf=m.geometry.getBuffer?m.geometry.getBuffer('aPosition'):m.geometry.attributes.aPosition.buffer;
 const twin=()=>{const x=new P.Mesh({geometry:m.geometry,texture:tx});x.pivot.set(tx.width/2,tx.height/2);return x;};
 const at=t.body.parent,i=at.getChildIndex(t.body),b=twin(),fl=twin();t.body.destroy();t.flash.destroy();b.__buf=buf;b.__rest=Float32Array.from(buf.data);b.__w=tx.width;b.__h=tx.height;b.__live=true;b.__plane=m;fl.blendMode='add';fl.alpha=0;at.addChildAt(b,i);at.addChildAt(fl,i+1);t.body=b;t.flash=fl;}
function godWalk(m,f){const R=m.__rest,D=m.__buf.data,o=[0,0];for(let i=0;i<R.length;i+=2){root.GDSwim.godPose(f,R[i]/m.__w,R[i+1]/m.__h,o);D[i]=R[i]+o[0]*m.__w/384;D[i+1]=R[i+1]+o[1]*m.__h/384;}m.__buf.update();}
// the height of the action: a ring and a glow in the god's colour from the floor
function godPower(f){const c=hexColor(f.color);for(let i=0;i<2;i++){const r=new P.Sprite(tex.ring);r.anchor.set(.5);r.blendMode='add';r.tint=i?0xffe28a:c;r.x=f.x;r.y=f.y+f.size*.55;r.life=r.max=.6+i*.2;r.grow=420+i*160;r.flat=.36;L.under.addChild(r);rings.push(r);}lightAt(f.x,f.y,c,560,.6);}
function fishView(f){let v=fishViews.get(f.id);if(v)return v;
 const t=v={id:f.id,root:new P.Container(),under:new P.Container(),shadow:new P.Sprite(tex.shadow),glow:new P.Sprite(tex.glow),body:new P.Sprite(),flash:new P.Sprite(),ring:null,ring2:null,hp:f.health,flashT:0,legend:!!(f.special||f.giant||f.monk)};
 for(const s of [t.shadow,t.glow,t.body,t.flash])s.anchor.set(.5);t.flash.blendMode='add';t.flash.alpha=0;
 t.glow.blendMode='add';t.glow.tint=/toad/i.test(f.name)?0xffb020:hexColor(f.color);
 if(f.monk){const m=meshFrom(f.phoenix?opt.art.monkCarp:opt.art.monkGold,26);if(m){t.body.destroy();t.body=m;t.mesh=true;t.style=f.phoenix?'recline':'wave';if(f.phoenix)t.phx=phoenixRig();}}
 else if(opt.swim&&f.kind&&!f.god){const own=f.look?texOf(opt.art[f.look]):f.kind==='bird'&&texOf(opt.art.phoenix),fr=own?null:frames(opt.fishArt[f.name]),p=lookProfile(f)||opt.profiles[opt.fishArt[f.name]];if(own||fr)swimMesh(t,own||fr[0],p,f);}
 if(/electric/i.test(f.name)&&!f.god){t.zap=new P.Graphics();t.zap.blendMode='add';t.zapAt=0;t.eaura=new P.Sprite(tex.glow);t.eaura.anchor.set(.5);t.eaura.blendMode='add';t.eaura.tint=0x3fa8ff;}
 if(f.special&&!f.giant&&!f.monk){t.ring=new P.Graphics();const s=f.size;t.ring.circle(0,0,s*1.02).stroke({width:3,color:0xff7be7,alpha:.75}).circle(0,0,s*1.18).stroke({width:3,color:0xff7be7,alpha:.75});
  const pts=[];for(let i=0;i<=6;i++){const a=i*Math.PI/3;pts.push(Math.cos(a)*s*1.18,Math.sin(a)*s*1.18)}t.ring.poly(pts).stroke({width:2.5,color:0xffa6f1,alpha:.7});
  t.ring2=new P.Sprite(tex.ring);t.ring2.anchor.set(.5);t.ring2.blendMode='add';t.ring2.tint=0xff59de;t.ring2.width=t.ring2.height=s*2.7;t.ring.blendMode='add';}
 if(t.eaura)t.under.addChild(t.eaura);if(t.swim)t.shadow.visible=false;t.under.addChild(t.shadow,t.glow);if(t.swim)t.root.addChild(t.cast);if(t.ring)t.under.addChild(t.ring2,t.ring);t.root.addChild(t.body);if(t.tw)t.root.addChild(t.tw.hot);if(!t.mesh||t.swim)t.root.addChild(t.flash);if(t.zap)t.root.addChild(t.zap);if(t.phx)t.root.addChild(t.phx.reins,t.phx.g);
 L.under.addChild(t.under);(f.giant||f.monk?L.boss:t.legend?L.legend:L.near&&f.near?L.near:L.fish).addChild(t.root);fishViews.set(f.id,t);if(f.god){const g=godFrames(f);if(g){alphaOf({__tx:g[0]});alphaOf({__tx:g[12]});godMesh(t,g[0]);}}if(t.body.__tx)alphaOf(t.body);if(t.phx)alphaOf(t.phx.mesh);return t;}

function drawFish(game,dt){const seen=new Set();
 for(const f of game.fish){const key=opt.fishArt[f.name],gd=f.god?godFrames(f):null,lp=gd?GODP:lookProfile(f),p=lp||opt.profiles[key],fr=gd||(lp?[texOf(opt.art[f.look])]:key&&frames(key));// Late atlases must not leave an invisible target in the arena.
  const still=fr?null:texOf(opt.art[key]);
  if(!fr&&!still&&!(P.MeshPlane&&f.monk&&ready(f.phoenix?opt.art.monkCarp:opt.art.monkGold)))continue;
  // A placeholder can arrive before the reclining monk artwork.
  const old=fishViews.get(f.id);
  if(old&&!old.swim&&!f.monk&&opt.swim&&f.kind&&fr){old.root.destroy({children:true});old.under.destroy({children:true});fishViews.delete(f.id);}
  if(f.monk&&old&&!old.mesh&&P.MeshPlane&&ready(f.phoenix?opt.art.monkCarp:opt.art.monkGold)){
    old.root.destroy({children:true});old.under.destroy({children:true});fishViews.delete(f.id);
  }
  seen.add(f.id);
  const v=fishView(f),s=f.size,disp=s*2.45,scale=v.mesh?1:disp/(still?still.width:p.baseWidth);
  if(v.mesh&&f.phoenix&&!v.phx&&ready(opt.art.phoenixJp)){v.phx=phoenixRig();if(v.phx)v.root.addChild(v.phx.reins,v.phx.g);}
  if(v.swim)swimDraw(v,f,p,s,game,dt);
  else if(v.mesh){const tow=!!f.phoenix,k=s*2.45*(tow?1:1.1)/(v.body.__w*.97),hit=1+v.flashT*.45;animateMonk(v.body,game.time+f.phase,v.style,tow);v.body.scale.set(f.dir*k*hit,k*hit);v.body.y=tow?0:Math.sin(game.time*2+f.phase)*6;
   v.body.tint=v.flashT>.03?0xff7a55:0xffffff;trail(f,game);
   const ph=v.phx;if(ph){const tt=quietBird?.matches?1.2:game.time+f.phase,pw=s*3.05,pk=pw/ph.mesh.__w,beat=Math.sin(tt*root.GDSwim.BEAT);ph.t=tt;animatePhoenix(ph.mesh,tt);
    // one rigid pair, level and steady: only the wings, the fire and the koi's tail move
    const px=f.dir*s*(v.d3on?2.95:2.3),py=-s*.08;ph.g.position.set(px,py);ph.rot=0;ph.mesh.rotation=ph.rot;
    ph.mesh.scale.set(f.dir*pk,pk);ph.shadow.scale.copyFrom(ph.mesh.scale);ph.shadow.rotation=ph.rot;ph.shadow.position.set(26,44);fireDraw(ph.tw,ph.mesh,tt,quality==='low');
    if(ph.cloak){const c=ph.cloak,u=c.__fire.resources.fire.uniforms,big=app.stage.scale.x||1;c.scale.copyFrom(ph.mesh.scale);c.rotation=ph.rot;u.uTime=tt;u.uDir=f.dir;u.uPower=pw*.36*big*(1+.12*beat);c.visible=!quietBird?.matches;}
    ph.aura.width=pw*1.9;ph.aura.height=pw*1.7;ph.aura.alpha=.55+.15*beat;ph.core.position.set(f.dir*pw*.1,0);ph.core.width=pw*.62;ph.core.height=pw*.3;ph.core.alpha=.5+.15*beat;
    reins(ph.reins,f.dir,s,px,py,pw,tt);if(!quietBird?.matches)flames(f,ph,game,dt);}}
  else if(gd){const i=root.GDSwim.godFrame(f,gd.length),n=f.beat,k=scale*Math.max(.01,f.show),hit=1+v.flashT*.3;v.body.texture=v.flash.texture=gd[i];if(v.body.__live)godWalk(v.body,f);v.body.scale.set(f.dir*k*hit,k*hit);v.flash.scale.copyFrom(v.body.scale);
   if(f.act>=0&&i%24===10){const c=n*10+Math.floor(f.act/root.GDSwim.LOOP);if(v.beat!==c){v.beat=c;godPower(f);}}}
  else{const frame=still||fr[opt.frameAt(f.age,f.phase,p)];v.body.texture=frame;v.body.scale.set(f.dir*scale,scale);v.flash.texture=frame;v.flash.scale.copyFrom(v.body.scale);
   if(/toad/i.test(f.name)){const br=1+.025*Math.sin(game.time*3+f.phase);v.body.scale.set(f.dir*scale*br,scale*br);v.flash.scale.copyFrom(v.body.scale);}}
  // The Egyptian characters borrow a boss's name for its price: never let that boss's 3D model cover them.
  bossModels();if(v.legend&&opt.swim&&!f.path&&!f.god)boss3D(v,f,s,game);
  // The moment a shot lands: a white-hot flash in the character's own shape. Bosses burn brighter, longer, and shudder.
  if(f.health<v.hp||(f.struck||0)!==(v.struck||0))v.flashT=.12;v.hp=f.health;v.struck=f.struck;v.flashT=Math.max(0,v.flashT-dt*.12/(v.legend?.34:.2));
  const tilt=v.swim?v.rot:f.steady?0:f.kind?f.dir*(f.pitch||0)*.6:Math.atan2(f.vy??Math.sin(f.age*2+f.phase)*12,f.speed)*.75;{const q=v.legend&&!calmHit?.matches?v.flashT/.12*7:0;v.root.position.set(f.x+Math.sin(game.time*95)*q,f.y+Math.cos(game.time*83)*q*.6);}v.under.position.set(f.x,f.y);
  v.body.rotation=tilt;v.flash.rotation=tilt;v.god=!!f.god;v.flash.alpha=v.flashT/.12*(f.god?.22:.85);whiteHot(v);if(v.cast)v.cast.rotation=tilt;v.glow.rotation=tilt;v.shadow.rotation=tilt;
  const bw=v.swim?p.baseWidth*scale*.95:v.mesh?v.body.__w*Math.abs(v.body.scale.y):(still||p).width*scale,bh=v.swim?p.height*scale*.7:v.mesh?v.body.__h*Math.abs(v.body.scale.y)*.8:(still||p).height*scale;v.shadow.position.set(s*.22,s*.34);v.shadow.width=bw*.9;v.shadow.height=bh*.55;v.shadow.alpha=f.giant?.28:.38;
  const pulse=.5+.5*Math.sin(game.time*3+f.phase);v.glow.width=bw*(f.special?1.35:1.12);v.glow.height=bh*(f.special?1.35:1.05);v.glow.alpha=(f.special?.30+.18*pulse:.12+.05*pulse)+(v.mesh?v.flashT*3:0);
  if(gd){v.shadow.position.set(0,s*1.02);v.shadow.width=s*1.7*f.show;v.shadow.height=s*.3;v.shadow.alpha=.55*f.show;v.glow.alpha*=1.5*f.show;}
  if(f.decor)v.root.alpha=v.under.alpha=.5;
  if(f.path){v.shadow.visible=false;v.glow.alpha=0;if(!calmHit?.matches&&f.roar>.4&&f.roar<1.1){v.root.x+=Math.sin(game.time*90)*4*(1.1-f.roar);v.root.y+=Math.cos(game.time*77)*4*(1.1-f.roar);}}
  if(v.zap)electric(v,f,bw,bh,game,pulse);
  if(v.ring){v.ring.rotation=game.time*.8;v.ring2.rotation=-game.time*.5;v.ring2.alpha=.55+.25*pulse;}
  v.root.zIndex=f.giant||f.monk?5:f.kind?(f.special?3.5:1+(f.depth||0)):f.special?3:2;}
 L.fish.sortableChildren=true;
 for(const [id,v] of fishViews)if(!seen.has(id)){if(v.d3)root.GDBoss3D?.drop(id);if(v.st){for(const x of v.st.out)x.destroy();v.st=null;}v.under.destroy({children:true});const r=v.root;fishViews.delete(id);
  if(v.d3on&&r.x>-60&&r.x<W+60&&r.y>-60&&r.y<H+60&&victory(v,r,id)){r.destroy({children:true});}
  else if(r.x>-60&&r.x<W+60&&r.y>-60&&r.y<H+60){dying.push({r,v,t:0,dir:Math.sign(v.body.scale.x)||1});v.flashT=.12;}else r.destroy({children:true});}
 defeats(dt);passDraw(dt);}

// ---- Bending characters (swim.js): body, white hit flash and cast shadow share one moving mesh ----
const lookProfile=f=>{const t=f.look&&texOf(opt.art[f.look]);return t?{baseWidth:t.width,width:t.width,height:t.height,frames:1,fps:1}:null;};
// ---- Lit fish: the picture gives the colour, its depth map (tools/make-fish-depth.py) gives the shape. The light stays
// put while the fish turns and bends, so the shine slides over the body. Thin fins let light through.
const LIT_V=`#version 300 es
precision highp float;in vec2 aPosition;in vec2 aUV;out vec2 vUV;uniform mat3 uProjectionMatrix,uWorldTransformMatrix,uTransformMatrix;out vec2 vW;
void main(){mat3 w=uWorldTransformMatrix*uTransformMatrix;vec3 p=w*vec3(aPosition,1.);vW=p.xy;gl_Position=vec4((uProjectionMatrix*p).xy,0.,1.);vUV=aUV;}`;
const LIT_F=`#version 300 es
precision highp float;in vec2 vUV;in vec2 vW;out vec4 o;uniform sampler2D uTexture,uNormal;uniform float uTime,uFlash,uRoll,uDeep;uniform vec2 uSize;uniform vec3 uRim;uniform vec4 uWorldColorAlpha;
float web(vec2 p){float t=uTime*.9;p+=vec2(sin(p.y*1.3+t),cos(p.x*1.1-t*.8))*.9;p+=vec2(sin(p.y*2.1-t*.7),cos(p.x*1.9+t))*.45;float a=abs(sin(p.x*1.6)+cos(p.y*1.5));return pow(1.-clamp(a*.75,0.,1.),3.);}
void main(){vec4 c=texture(uTexture,vUV);if(c.a<.01)discard;vec3 col=c.rgb/c.a,m=texture(uNormal,vUV).rgb;float body=m.b;vec2 n=m.rg*2.-1.;float nz=sqrt(max(.02,1.-dot(n,n)));
 vec2 P=vUV*uSize,dx=dFdx(P),dy=dFdy(P),wx=vec2(dFdx(vW.x),dFdy(vW.y));vec2 g=vec2(dot(n,dx)*sign(wx.x),dot(n,dy)*sign(wx.y))/max(1e-4,.5*(length(dx)+length(dy)));
 vec3 N=normalize(vec3(g+vec2(0.,uRoll*.18),nz)),L=normalize(vec3(-.42,-.62,.72)),V=vec3(0.,0.,1.),Hv=normalize(L+V);
 float lum=dot(col,vec3(.3,.59,.11));col=max(vec3(0.),mix(vec3(lum),col,1.22));
 float d=clamp(dot(N,L)*.72+.28,0.,1.),nh=max(0.,dot(N,Hv)),edge=pow(1.-N.z,2.4)*body;
 vec3 amb=mix(vec3(.30,.24,.52),vec3(.62,.60,.78),N.z*.5+.5);
 vec3 lit=col*(amb*.62+vec3(1.12,1.06,.96)*d*1.02);
 lit+=vec3(1.,.97,.88)*(pow(nh,46.)*.62+pow(nh,9.)*.13)*body;                       // wet shine
 lit+=uRim*edge*(.55+.45*clamp(dot(N.xy,vec2(.6,.7)),0.,1.));                          // coloured light from below around the edge
 lit+=(col*.7+.2)*web(vW*.028)*max(0.,N.z)*.5*(.35+.65*body);                         // sunlight rippling over the back
 float thin=1.-body;lit+=col*thin*.24*(.7+.3*sin(uTime*3.+vUV.x*20.));float a=c.a*mix(.8,1.,smoothstep(0.,.35,body));
 lit=mix(lit,lit*vec3(.66,.72,1.),uDeep);lit=mix(lit,vec3(1.,.55,.42)*1.25,clamp(uFlash,0.,1.)*.6);
 o=vec4(min(lit,vec3(1.))*a,a)*uWorldColorAlpha.a;}`;
const RIMS={reefMandarin:[.1,.85,1],reefTang:[1,.62,.1],reefTrigger:[.35,.7,1],reefIdol:[.6,.75,1],reefStriped:[1,.5,.2],reefOctopus:[1,.35,.5]};let litProgram=null,litOk=null;
// Compile once by hand first: a phone that can't run it keeps the plain picture, never an invisible fish.
function litSupported(){if(litOk!==null)return litOk;litOk=false;try{const g=app.renderer.gl;if(!(g instanceof WebGL2RenderingContext))return false;const mk=(t,src)=>{const x=g.createShader(t);g.shaderSource(x,src);g.compileShader(x);return x;},p=g.createProgram(),a=mk(g.VERTEX_SHADER,LIT_V),b=mk(g.FRAGMENT_SHADER,LIT_F);g.attachShader(p,a);g.attachShader(p,b);g.linkProgram(p);litOk=!!g.getProgramParameter(p,g.LINK_STATUS);if(!litOk)console.warn('lit fish off',g.getShaderInfoLog(b)||g.getShaderInfoLog(a));g.deleteShader(a);g.deleteShader(b);g.deleteProgram(p);}catch{}return litOk;}
function litFish(m,texture,normal,f){if(!normal||!P.Shader||!P.UniformGroup||!litSupported())return null;try{
 const u=new P.UniformGroup({uTime:{value:0,type:'f32'},uFlash:{value:0,type:'f32'},uRoll:{value:0,type:'f32'},uDeep:{value:[.75,.3,0][f.depth]||0,type:'f32'},uSize:{value:[texture.width,texture.height],type:'vec2<f32>'},uRim:{value:RIMS[f.look]||[.5,.8,1],type:'vec3<f32>'}});
 litProgram=litProgram||P.GlProgram.from({vertex:LIT_V,fragment:LIT_F,name:'lit-fish'});const x=new P.Mesh({geometry:m.geometry,shader:new P.Shader({glProgram:litProgram,resources:{lit:u,uTexture:texture.source,uNormal:normal.source}})});x.pivot.copyFrom(m.pivot);x.__u=u;return x;}catch(e){console.warn('lit fish',e);return null;}}
function swimMesh(t,texture,p,f){if(!P.MeshPlane||!P.Mesh)return;const S=root.GDSwim,NX=f.path?S.SHOW_NX:S.NX,NY=f.path?S.SHOW_NY:S.NY,m=new P.MeshPlane({texture,verticesX:NX,verticesY:NY});
 const buf=m.geometry.getBuffer?m.geometry.getBuffer('aPosition'):m.geometry.attributes.aPosition.buffer;m.__buf=buf;m.__rest=Float32Array.from(buf.data);m.__w=texture.width;m.__h=texture.height;m.__tx=texture;m.__nx=NX;m.__ny=NY;m.pivot.set(texture.width/2,texture.height/2);
 const twin=()=>{const x=new P.Mesh({geometry:m.geometry,texture});x.pivot.copyFrom(m.pivot);return x;};
 t.body.destroy();t.flash.destroy();t.body=m;t.flash=twin();t.flash.blendMode='add';t.flash.alpha=0;t.cast=twin();t.cast.tint=0x05000f;t.cast.alpha=f.giant?.36:.3;t.mesh=true;t.swim=true;if(f.kind==='bird'){t.tw=fireTwins(m);t.root.addChild(t.tw.outer,t.tw.inner);t.bird={mesh:m,g:{x:0,y:0},free:true,emission:0};}
 if(f.look){const lit=litFish(m,texture,texOf(opt.art[f.look+'N']),f);if(lit){t.body=lit;lit.__buf=buf;lit.__rest=m.__rest;lit.__w=m.__w;lit.__h=m.__h;lit.__tx=texture;lit.__nx=m.__nx;lit.__ny=m.__ny;}else m.tint=f.depth===0?0xd6deff:0xffffff;}
 else if(f.depth===0)m.tint=0xa9b6ea;else if(f.depth===1)m.tint=0xe2e6ff;}
// ---- The Nile serpent's show: an old console's mosaic reveal, colour cycling and glowing afterimages ----
let mosaics=null;
function mosaicOf(tx){if(mosaics)return mosaics;mosaics=[];try{const im=tx.source.resource,W0=tx.frame.width,H0=tx.frame.height;for(const b of [34,22,14,8]){const w=Math.max(1,Math.round(W0/b)),h=Math.max(1,Math.round(H0/b)),a=document.createElement('canvas'),c=document.createElement('canvas');a.width=w;a.height=h;c.width=W0;c.height=H0;
   const g=a.getContext('2d',{willReadFrequently:true});g.drawImage(im,tx.frame.x,tx.frame.y,W0,H0,0,0,w,h);const d=g.getImageData(0,0,w,h);for(let i=0;i<d.data.length;i+=4){for(let j=0;j<3;j++)d.data[i+j]=Math.min(255,Math.round(d.data[i+j]/42)*42+8);d.data[i+3]=d.data[i+3]>95?255:0;}g.putImageData(d,0,0);
   const q=c.getContext('2d');q.imageSmoothingEnabled=false;q.drawImage(a,0,0,W0,H0);const t=P.Texture.from(c);t.source.scaleMode='nearest';mosaics.push(t);}}catch(e){mosaics=[];}return mosaics;}
const CYCLE=[0xffffff,0x8dffb0,0xfff08a,0x6affe0,0xffc94a,0xb6ff7a];
function showFx(v,f,q,calm){
 if(!q.in){q.in=true;const a=f.path[0],y=Math.max(20,Math.min(H-20,a[1])),x=Math.max(20,Math.min(W-20,a[0]));lightAt(x,y,0x6affc0,760,.9);burst(x,y,0,0x6affc0,true);if(f.portal)for(let i=0;i<3;i++){const g=new P.Sprite(tex.ring);g.anchor.set(.5);g.blendMode='add';g.tint=i%2?0xffe28a:0x5affc0;g.x=x;g.y=y;g.life=g.max=1.1+i*.35;g.grow=300+i*120;L.under.addChild(g);rings.push(g);}}
 if(f.roar>=.4&&!q.roared){q.roared=true;const a=[];for(let i=0;i<4;i++){const g=new P.Sprite(tex.ring);g.anchor.set(.5);g.blendMode='add';g.tint=i%2?0xfff0a0:0x4dffb0;g.x=v.headX;g.y=v.headY;g.life=g.max=.55+i*.18;g.grow=620+i*170;L.fx.addChild(g);rings.push(g);}burst(v.headX,v.headY,0,0x7dffb8,true);lightAt(v.headX,v.headY,0xc8ffd8,900,.7);if(!calm)flashScene(.16);root.GDSound?.play('burst');}
}
// The Nile serpent as the owner's 3D model (Meshy): the same five entrances. The model follows its path, turns around in 3D
// when it doubles back, rears up for the roar, and keeps the old-console reveal: chunky pixels, colour cycling, afterimages.
function show3D(v,f,s,game,dt){const B=root.GDBoss3D,S=root.GDSwim;if(!B||!models||!models.has(f.name)||B.off)return flat3D(v);if(!B.has(f.name)){B.load(f.name);return wait3D(v,f);}
 const q=v.show||(v.show={hist:[],at:0,ghosts:[],roared:false,in:false}),calm=!!calmHit?.matches,cs=Math.cos(f.h);q.face=cs>.3?1:cs<-.3?-1:(q.face||f.dir);
 const cv=B.frame(f.name,f.id,{t:f.swim,dir:q.face,flash:v.flashT*4,lag:0});if(!cv)return false;
 if(!v.d3){const tx=P.Texture.from(cv);q.tx=tx;v.d3=new P.Sprite(tx);v.d3s=new P.Sprite(tx);q.g3=[0x2dff9a,0x18b8ff,0xffb21e].map(t=>{const g=new P.Sprite(tx);g.anchor.set(.5);g.blendMode='add';g.tint=t;g.visible=false;return g;});
  for(const x of [v.d3s,v.d3])x.anchor.set(.5);v.d3s.tint=0x05000f;v.d3s.alpha=.36;v.root.addChildAt(v.d3s,0);q.g3.forEach(g=>v.root.addChild(g));v.root.addChild(v.d3);
  q.pix=[26,40,64,104].map(d=>{const c=document.createElement('canvas');c.width=c.height=d;const t=P.Texture.from(c);t.source.scaleMode='nearest';return {c,g:c.getContext('2d'),t,d};});}
 v.d3on=true;v.d3name=f.name;v.d3cv=cv;v.d3box=B.box(f.name);q.tx.source.update();v.rot=0;
 let rot=q.face>0?f.h:f.h-Math.PI;rot=Math.atan2(Math.sin(rot),Math.cos(rot));rot=Math.max(-1.1,Math.min(1.1,rot));const up=S.rearUp(f);rot-=q.face*up*.34;q.rot=q.rot===undefined?rot:q.rot+(rot-q.rot)*Math.min(1,dt*7);
 const u=Math.min(1,Math.max(0,f.d/(f.poseD*.9))),grow=f.portal?.3+.7*u*u*(3-2*u):1,w=s*B.size(f.name)*grow*(1+.13*up),hit=1+v.flashT*.5;
 const shown=f.portal?1.5:1.25,step=Math.floor(f.age/shown*5),px=!calm&&step<q.pix.length?q.pix[step]:null;
 if(px){px.g.clearRect(0,0,px.d,px.d);px.g.drawImage(cv,0,0,px.d,px.d);px.t.source.update();}const tx=px?px.t:q.tx;if(v.d3.texture!==tx)v.d3.texture=v.d3s.texture=tx;
 v.d3.visible=v.d3s.visible=true;v.d3.width=v.d3.height=w*hit;v.d3s.width=v.d3s.height=w;v.d3.rotation=v.d3s.rotation=q.rot;v.d3s.position.set(20,s*.12+30);
 const busy=!calm&&(f.d<f.poseD||f.roar<S.ROAR);v.d3.tint=!calm&&(f.age<shown||f.roar>=0&&f.roar<.7)?CYCLE[Math.floor(game.time*11)%CYCLE.length]:0xffffff;v.root.alpha=v.under.alpha=Math.min(1,f.age*6);
 if(busy&&quality!=='low'&&game.time-q.at>.085){q.at=game.time;q.hist.unshift([f.x,f.y,q.rot,w]);q.hist.length=Math.min(q.hist.length,7);}
 q.g3.forEach((g,i)=>{const h=q.hist[(i+1)*2];g.visible=busy&&!!h&&quality!=='low';if(!g.visible)return;g.texture=tx;g.position.set(h[0]-f.x,h[1]-f.y);g.rotation=h[2];g.width=g.height=h[3];g.alpha=[.34,.24,.16][i];});
 showFx(v,f,q,calm);const reach=w*B.box(f.name).w*.42;v.headX=f.x+Math.cos(f.h)*reach;v.headY=f.y+Math.sin(f.h)*reach;
 for(const x of [v.body,v.flash,v.cast,...q.ghosts])if(x&&!x.destroyed)x.visible=false;return true;}
function showDraw(v,f,p,s,game,dt){if(show3D(v,f,s,game,dt))return;const S=root.GDSwim,k=s*2.45/p.baseWidth,m=v.body,calm=!!calmHit?.matches,q=v.show||(v.show={hist:[],at:0,ghosts:[],roared:false,in:false});
 S.bendShow(m.__rest,m.__buf.data,m.__w,m.__h,f,k);m.__buf.update();v.rot=0;const hit=1+v.flashT*.25;m.scale.set(k*hit);v.flash.scale.set(k*hit);v.cast.scale.set(k);v.cast.position.set(20,s*.1+34);
 const shown=f.portal?1.5:1.25,step=Math.floor(f.age/shown*5),mz=calm?[]:mosaicOf(m.__tx),tx=step<mz.length?mz[step]:m.__tx;if(m.texture!==tx){m.texture=tx;v.cast.texture=tx;}
 const busy=!calm&&(f.d<f.poseD||f.roar<S.ROAR);m.tint=!calm&&(f.age<shown||f.roar>=0&&f.roar<.7)?CYCLE[Math.floor(game.time*11)%CYCLE.length]:0xffffff;v.root.alpha=v.under.alpha=Math.min(1,f.age*6);
 // afterimages: where the whole body was a moment ago, stepped like old hardware
 if(busy&&quality!=='low'){if(game.time-q.at>.085){q.at=game.time;const c=Float32Array.from(m.__buf.data);for(let i=0;i<c.length;i+=2){c[i]=c[i]*k+f.x;c[i+1]=c[i+1]*k+f.y;}q.hist.unshift(c);q.hist.length=Math.min(q.hist.length,7);}
  while(q.ghosts.length<3){const g=new P.MeshPlane({texture:m.__tx,verticesX:m.__nx,verticesY:m.__ny});g.__b=g.geometry.getBuffer?g.geometry.getBuffer('aPosition'):g.geometry.attributes.aPosition.buffer;g.blendMode='add';v.root.addChildAt(g,v.root.getChildIndex(m));q.ghosts.push(g);}}
 q.ghosts.forEach((g,i)=>{const h=q.hist[(i+1)*2];g.visible=busy&&!!h;if(!g.visible)return;g.pivot.set(m.pivot.x*k+v.root.x,m.pivot.y*k+v.root.y);g.__b.data.set(h);g.__b.update();g.tint=[0x2dff9a,0x18b8ff,0xffb21e][i];g.alpha=[.34,.24,.16][i];});
 showFx(v,f,q,calm);
 const n=m.__nx*Math.floor(m.__ny/2)+Math.round(m.__nx*.86);v.headX=f.x+(m.__buf.data[n*2]-m.pivot.x)*k;v.headY=f.y+(m.__buf.data[n*2+1]-m.pivot.y)*k;}
function swimDraw(v,f,p,s,game,dt){if(f.path)return showDraw(v,f,p,s,game,dt);const S=root.GDSwim,k=s*2.45/p.baseWidth,free=S.FREE.has(f.kind),m=v.body;
 S.bend(m.__rest,m.__buf.data,m.__w,m.__h,p.baseWidth,f,k);m.__buf.update();
 v.rot=free?f.h:S.UPRIGHT.has(f.kind)?f.dir*(f.pitch||0)*.18:f.dir*(f.pitch||0);
 const hit=1+v.flashT*.5,kx=(free?1:f.dir)*k*hit;m.scale.set(kx,k*hit);v.flash.scale.set(kx,k*hit);v.cast.scale.set(kx*1.01,k*1.01);
 m.rotation=v.rot;if(m.__u){const u=m.__u.uniforms;u.uTime=game.time;u.uFlash=v.flashT/.12;u.uRoll+=(Math.max(-1,Math.min(1,(f.turn||0)*1.3))-u.uRoll)*.1;}if(v.tw){fireDraw(v.tw,m,f.swim,quality==='low');v.bird.t=f.swim;v.bird.rot=v.rot;if(!quietBird?.matches)flames(f,v.bird,game,dt*.8);}
 const up=8+(f.depth||0)*9+(f.giant?14:0);v.cast.position.set(up*.6,up+s*.1);}

function trail(f,game){// gold sparkles shed by the Lucky Monk as he crosses
 trailAcc+=1;if(trailAcc%3||sparks.length>=SPARK_MAX)return;const s=new P.Sprite(tex.spark);s.anchor.set(.5);s.blendMode='add';s.tint=Math.random()<.5?0xffd04a:0xfff3c0;
 s.x=f.x-f.dir*(f.size*.9)+(Math.random()-.5)*f.size*.8;s.y=f.y+(Math.random()-.5)*f.size*1.2;s.vx=-f.dir*(20+Math.random()*30);s.vy=-10-Math.random()*25;s.life=s.max=.7+Math.random()*.6;s.size=.35+Math.random()*.5;L.fx.addChild(s);sparks.push(s);}
// Where the shot lands: a spiked star of light, a ring and sparks in the character's colour; twice the size on a boss.
function impact(e){const c=hexColor(e.color||'#9fe6ff'),b=e.boss;burst(e.x,e.y,0,b?0xffd04a:c,!!b);
 for(let i=0;i<(b?2:1);i++){const s=new P.Sprite(tex.spike);s.anchor.set(.5);s.blendMode='add';s.tint=i?c:0xffffff;s.x=e.x;s.y=e.y;s.rotation=Math.random()*6;s.life=s.max=b?.34:.2;s.grow=(b?430:190)*(i?1.35:1);s.flash=true;L.fx.addChild(s);rings.push(s);}
 lightAt(e.x,e.y,b?0xffe0a0:c,b?520:240,b?.34:.2);}
function burst(x,y,points,color,big){const n=Math.min(big?60:26,SPARK_MAX-sparks.length);for(let i=0;i<n;i++){const s=new P.Sprite(tex.spark);s.anchor.set(.5);s.blendMode='add';s.tint=i%3?color:0xffffff;const a=Math.random()*Math.PI*2,sp=(big?260:150)*(.35+Math.random());
  s.x=x;s.y=y;s.vx=Math.cos(a)*sp;s.vy=Math.sin(a)*sp-40;s.life=s.max=.55+Math.random()*(big?.7:.4);s.size=(big?.9:.6)*(.5+Math.random());L.fx.addChild(s);sparks.push(s);}
 const r=new P.Sprite(tex.ring);r.anchor.set(.5);r.blendMode='add';r.tint=color;r.x=x;r.y=y;r.life=r.max=big?.8:.45;r.grow=big?520:240;L.fx.addChild(r);rings.push(r);
 const fl=new P.Sprite(tex.glow);fl.anchor.set(.5);fl.blendMode='add';fl.tint=0xfff2c0;fl.x=x;fl.y=y;fl.life=fl.max=.3;fl.grow=big?420:200;fl.flash=true;L.fx.addChild(fl);rings.push(fl);}

function effects(game,dt){const now=performance.now();
 for(const e of game.effects){if(e.kind!=='burst'&&e.kind!=='hit')continue;const k=e.kind+(e.x|0)+','+(e.y|0)+','+(e.points||0)+','+(e.n||'');if(fxSeen.has(k))continue;fxSeen.set(k,now+4000);
  const pts=e.show??e.points??0;if(e.show!==undefined){burst(e.x,e.y,pts,hexColor(e.color),true);lightAt(e.x,e.y,0xffd04a,Math.max(260,(e.size||50)*5),.45);}
  if(e.kind==='burst'&&pts>=1000){burst(e.x,e.y,e.points,0xff7a1a,true);burst(e.x,e.y,e.points,0xffd04a,true);}
  if(e.kind==='burst'){const big=pts>=150;lightAt(e.x,e.y,big?0xffc04a:0xffe6a8,big?520:300,big?.7:.4);if(big)flashScene(Math.min(.35,pts/2500));}
  if(e.kind==='burst')spawnCoins(e);
  if(e.kind==='burst')burst(e.x,e.y,pts,pts>=150?0xffd04a:0xffe9a0,pts>=150);else if(sparks.length<SPARK_MAX-40)impact(e);}
 for(const [k,t] of fxSeen)if(t<now)fxSeen.delete(k);
 for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.life-=dt;if(s.life<=0){s.destroy();sparks.splice(i,1);continue}s.vx*=.96;s.vy=s.vy*.96+220*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;const u=s.life/s.max;s.alpha=s.flame?u*.9:u;s.scale.set(s.flame?s.size*(.5+(1-u)*1.6):s.size*(.4+u*.6));}
 for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.life-=dt;if(r.life<=0){r.destroy();rings.splice(i,1);continue}const u=1-r.life/r.max;r.width=r.height=20+r.grow*u;if(r.flat)r.height*=r.flat;r.alpha=(r.flash?.9:.8)*(1-u);}}

function lightAt(x,y,color,size,life){if(pointLights.length>14)return;const l=new P.Sprite(tex.glow);l.anchor.set(.5);l.blendMode='add';l.tint=color;l.x=x;l.y=y;l.width=l.height=size;l.life=l.max=life;L.fx.addChild(l);pointLights.push(l);}
function flashScene(a){flash.alpha=Math.max(flash.alpha,a)}
// ---- Layer 4 walkers (mummy, cat) ----
// The cat's ground speed matches her stride (tools/make-cat-walk.py: 28 degrees each way, 1.1 steps a second), so her paws stay where they land.
const CAT_SPEED=123;
function walker(key,x,y,width,flip,alpha,clock,glowColor){const p=opt.profiles[key],fr=frames(key);let w=walkers[key];if(!fr)return;
 if(!w){w=walkers[key]={root:new P.Container(),shadow:new P.Sprite(tex.shadow),glow:new P.Sprite(tex.glow),body:new P.Sprite()};for(const s of [w.shadow,w.glow,w.body])s.anchor.set(.5);w.glow.blendMode='add';w.glow.tint=glowColor;w.root.addChild(w.shadow,w.glow,w.body);w.root.zIndex=4;L.fish.addChild(w.root);}
 w.root.visible=alpha>0;if(!alpha)return;const sc=width/p.baseWidth;w.root.alpha=alpha;w.root.position.set(x,y-12);w.body.texture=fr[opt.frameAt(clock,0,p)];w.body.scale.set((flip?-1:1)*sc,sc);
 w.shadow.position.set(0,p.height*sc*.42);w.shadow.width=width*.9;w.shadow.height=width*.22;w.shadow.alpha=.45;w.glow.width=width*1.5;w.glow.height=p.height*sc*1.3;w.glow.alpha=.18+.06*Math.sin(clock*4);}
// ---- Layer 5 cannons, shots and laser ----
function drawCannons(game,x){const me=x.me;for(let i=0;i<game.cannons.length;i++){const a=game.cannons[i];let v=cannonViews[i];
  if(!v){v=cannonViews[i]={root:new P.Container(),base:new P.Graphics(),ring:new P.Sprite(tex.ring),halo:new P.Sprite(tex.glow),gun:new P.Sprite(),muzzle:new P.Sprite(tex.glow),pivot:new P.Container()};
   for(const s of [v.ring,v.halo,v.gun,v.muzzle])s.anchor.set(.5);v.ring.blendMode=v.halo.blendMode=v.muzzle.blendMode='add';v.muzzle.tint=0xffccff;
   v.pivot.addChild(v.gun,v.muzzle);v.root.addChild(v.halo,v.base,v.ring,v.pivot);L.cannons.addChild(v.root);}
  const show=x.seatVisible(i);v.root.visible=show;if(!show)continue;const mine=i===me,col=mine?0x37bfff:0xb36aff,kick=x.recoil(game.time-a.last,a.power),pulse=.5+.5*Math.sin(game.time*3+i);
  v.root.position.set(a.x,a.y);v.base.clear().ellipse(0,0,40,30).fill(0x0a1028).ellipse(0,0,35,26).fill(mine?0x247bb1:0x6c35a3);
  v.ring.tint=col;v.ring.width=96+8*pulse;v.ring.height=74+6*pulse;v.ring.alpha=.45+.25*pulse;v.ring.rotation=game.time*(mine?.9:.6);
  v.halo.tint=col;v.halo.width=170;v.halo.height=130;v.halo.alpha=.22+.12*pulse+(kick>1?.25:0);
  const img=opt.art[mine?'cannon_blue':'cannon'],t=texOf(img);if(t&&v.gun.texture!==t)v.gun.texture=t;v.gun.width=96;v.gun.height=99;v.gun.y=-9+kick;
  v.pivot.rotation=a.angle+Math.PI/2;v.muzzle.y=-48+kick;v.muzzle.visible=kick>1;v.muzzle.width=v.muzzle.height=48+kick*4;v.muzzle.alpha=Math.min(1,kick/6);}}
function drawShots(game){const shots=game.shots;while(shotPool.length<shots.length){const g=new P.Container(),trail=new P.Sprite(tex.glow),orb=new P.Sprite(tex.glow),core=new P.Sprite(tex.spark);for(const s of [trail,orb,core]){s.anchor.set(.5);s.blendMode='add';}
  trail.tint=0xa259ff;orb.tint=0xf1ceff;trail.width=46;trail.height=18;orb.width=orb.height=34;core.width=core.height=14;g.addChild(trail,orb,core);g.trail=trail;L.shots.addChild(g);shotPool.push(g);}
 shotPool.forEach((g,i)=>{const s=shots[i];g.visible=!!s;if(!s)return;g.position.set(s.x,s.y);const ang=Math.atan2(s.vy,s.vx);g.trail.rotation=ang;g.trail.x=-Math.cos(ang)*16;g.trail.y=-Math.sin(ang)*16;g.trail.alpha=.7;});}
function drawBeams(game,x){beamG.clear();for(const e of game.effects){if(e.kind!=='beam')continue;const a=game.cannons[e.owner],t=game.fish.find(f=>f.id===e.targetId),ex=t?t.x+(e.ox||0):e.ex,ey=t?t.y+(e.oy||0):e.ey,dx=ex-a.x,dy=ey-a.y,len=Math.hypot(dx,dy)||1,
  muzzle=46-x.recoil(game.time-a.last,a.power),sx=a.x+dx/len*muzzle,sy=a.y+dy/len*muzzle,paths=x.lightning(sx,sy,ex,ey,game.time,e.owner),fade=Math.min(1,(e.life/e.max)*2);
  const trace=(pts,width,color,alpha)=>{beamG.moveTo(pts[0][0],pts[0][1]);for(let j=1;j<pts.length;j++)beamG.lineTo(pts[j][0],pts[j][1]);beamG.stroke({width,color,alpha:alpha*fade,cap:'round',join:'round'});};
  trace(paths.core,26,0x7d29d6,.25);trace(paths.core,12,0x9541ef,.55);trace(paths.core,5,0xe6a6ff,1);trace(paths.core,2,0xfff5ff,1);for(const b of paths.branches)trace(b,1.5,0xb29bff,.7);
  beamG.circle(sx,sy,10).fill({color:0xffffff,alpha:.8*fade});beamG.circle(ex,ey,16).fill({color:0xeed2ff,alpha:.6*fade});
  if(Math.random()<.35)lightAt(ex,ey,0xb070ff,260,.18);if(Math.random()<.2)lightAt((sx+ex)/2,(sy+ey)/2,0x9a5cff,360,.15);}}
let lastT=0,floorMask=null;const stageOf=()=>app.stage;
function render(game,x={}){if(!GDPixi.active)return;const now=performance.now()/1000,raw=lastT?now-lastT:.016,dt=Math.min(.05,raw);lastT=now;if(document.visibilityState==='visible')trackQuality(raw*1000);const frozen=game.time<game.freezeUntil;
 // Layer 1
 const bt=texOf(opt.art.temple);if(bt&&bgSprite.texture!==bt){bgSprite.texture=bt;edgeSprite.texture=bt;}
 const br=1.015+.008*Math.sin(now*.25);const bh=Math.max(H,W*9/16)*br;bgSprite.width=W*br;bgSprite.height=bh;edgeSprite.width=W*br;edgeSprite.height=bh;
 if(L.behind){const ft=floorMask?null:texOf(opt.art.templeFloor);if(ft&&!floorMask){floorMask=new P.Sprite(ft);floorMask.anchor.set(.5);floorMask.position.set(W/2,H/2);stageOf().addChild(floorMask);L.behind.mask=floorMask;}if(floorMask){floorMask.width=W*br;floorMask.height=bh;}}
 tint.clear().rect(0,0,W,H).fill({color:[0x240c28,0x421075,0x724c12][game.room]??0x240c28,alpha:[.15,.26,.19][game.room]??.15});
 // Layer 2
 edgeDisp.x=(now*14)%512;edgeDisp.y=Math.sin(now*.6)*30;
 for(const b of bubbles){b.y+=b.vy*dt;b.x+=Math.sin(now*1.7+b.ph)*12*dt;if(b.y<-30)resetBubble(b,false);}
 // Layer 3
 waterDisp.x=(now*22)%768;waterDisp.y=(now*15)%768;
 caus1.tilePosition.set(now*18,now*11);caus2.tilePosition.set(-now*13,now*16);causTop.tilePosition.set(now*15,-now*9);
 lightPools.forEach((l,i)=>{l.x=W*(.5+.38*Math.sin(now*(.07+i*.03)+l.ph));l.y=H*(.5+.32*Math.cos(now*(.05+i*.025)+l.ph*1.3));l.alpha=l.base*(.75+.25*Math.sin(now*.9+i));});
 surface.tilePosition.x=now*35;surface.alpha=.26+.08*Math.sin(now*1.7);
 const ice=frozen?.6:0;caus1.tint=frozen?0x9fdcff:0xffffff;
 rays.forEach((r,i)=>{r.alpha=.07+.07*(.5+.5*Math.sin(now*.5+i*1.3))*(.85+.15*Math.sin(now*7+i*2));r.rotation=-.18+i*.03+Math.sin(now*.2+i)*.04;});
 for(const m of motes){m.x+=m.vx*dt;m.y+=m.vy*dt;m.alpha=.15+.3*(.5+.5*Math.sin(now*1.3+m.ph));if(m.y<-10){m.y=H+10;m.x=Math.random()*W}if(m.x<-10)m.x=W+10;if(m.x>W+10)m.x=-10;}
 waterFilter.scale.x=frozen?2:9;waterFilter.scale.y=frozen?1.5:7;vignette.tint=ice?0xbfe6ff:0xffffff;
 // Layer 4
 drawFish(game,dt);
 if(x.clock!==undefined){const sc=x.scene||{};walker('mummy',sc.x??-999,sc.y??470,142,false,sc.mummyAlpha||0,x.clock,0x65bd66);walker('cat',W+100-(x.clock*CAT_SPEED)%(W+220),478,190,true,1,x.clock,0xbba452);}
 // Layer 5
 if(x.recoil){drawShots(game);drawCannons(game,x);drawBeams(game,x);}
 effects(game,dt);stepCoins(dt);stepFortune(game,dt,now);
 flash.alpha*=Math.pow(.02,dt);for(let i=pointLights.length-1;i>=0;i--){const l=pointLights[i];l.life-=dt;if(l.life<=0){l.destroy();pointLights.splice(i,1);continue}l.alpha=.8*l.life/l.max;}
 app.render();}

// ---- What is under the finger: distance from a table point to the character as drawn, bends and all. 0 = on it. ----
const A=128,alphas=new Map();
// Read off the main thread, small, as soon as a character is made: never a pause when the player shoots. Until it is ready the whole piece counts.
function alphaOf(m){const k=m.__tx;let s=alphas.get(k);if(s)return s;s=new Uint8Array(A*A).fill(255);alphas.set(k,s);
 const read=b=>{const c=document.createElement('canvas');c.width=c.height=A;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(b,0,0,A,A);b.close?.();const d=g.getImageData(0,0,A,A).data;for(let i=0;i<s.length;i++)s[i]=d[i*4+3];};
 try{const fr=k.frame;createImageBitmap(k.source.resource,fr.x,fr.y,fr.width,fr.height,{resizeWidth:A,resizeHeight:A}).then(read).catch(()=>{});}catch{}return s;}
function meshDistance(m,ox,oy,x,y){const D=(m.__buf||m.geometry.attributes.aPosition.buffer).data,R=m.__rest,al=alphaOf(m),c=Math.cos(m.rotation),n=Math.sin(m.rotation),kx=m.scale.x,ky=m.scale.y,nx=m.__nx,ny=m.__ny;
 const at=(X,Y)=>al[Math.min(A-1,Math.max(0,Y/m.__h*A|0))*A+Math.min(A-1,Math.max(0,X/m.__w*A|0))];
 // the finger in the mesh's own space, then the piece of the picture it falls on
 const dx=x-ox,dy=y-oy,px=(dx*c+dy*n)/kx+m.pivot.x,py=(-dx*n+dy*c)/ky+m.pivot.y;let best=1e9;
 const tri=(a,b,q)=>{const ax=D[a*2],ay=D[a*2+1],bx=D[b*2]-ax,by=D[b*2+1]-ay,qx=D[q*2]-ax,qy=D[q*2+1]-ay,det=bx*qy-qx*by;if(!det)return false;const u=((px-ax)*qy-qx*(py-ay))/det,v=(bx*(py-ay)-(px-ax)*by)/det;if(u<0||v<0||u+v>1)return false;
  return at(R[a*2]+u*(R[b*2]-R[a*2])+v*(R[q*2]-R[a*2]),R[a*2+1]+u*(R[b*2+1]-R[a*2+1])+v*(R[q*2+1]-R[a*2+1]))>90;};
 for(let r=0;r<ny;r++)for(let q=0;q<nx;q++){const i=r*nx+q;if(q<nx-1&&r<ny-1&&(tri(i,i+1,i+nx)||tri(i+1,i+nx+1,i+nx)))return 0;
  if(at(R[i*2],R[i*2+1])>110){const u=(D[i*2]-px)*kx,v=(D[i*2+1]-py)*ky,d=u*u+v*v;if(d<best)best=d;}}
 return Math.max(1,Math.sqrt(best));}
function touch3D(v,f,x,y){const d=v.d3,c=Math.cos(-d.rotation),n=Math.sin(-d.rotation),dx=x-f.x-d.x,dy=y-f.y-d.y,u=(dx*c-dy*n)/d.width+.5,w=(dx*n+dy*c)/d.height+.5,b=v.d3box||{w:.7,h:.4},M=48;
 let m=v.d3mask;if(!m){const k=document.createElement('canvas');k.width=k.height=M;m=v.d3mask={g:k.getContext('2d',{willReadFrequently:true}),at:-1e9,a:null};}
 const now=performance.now();if(now-m.at>300){m.at=now;try{m.g.clearRect(0,0,M,M);m.g.drawImage(v.d3cv,0,0,M,M);m.a=m.g.getImageData(0,0,M,M).data;}catch(e){m.a=null;}}
 if(u>0&&u<1&&w>0&&w<1){if(m.a?m.a[((w*M|0)*M+(u*M|0))*4+3]>60:Math.abs(u-.5)<b.w/2&&Math.abs(w-.5)<b.h/2)return 0;}
 return Math.max(1,Math.hypot(Math.max(0,Math.abs(u-.5)-b.w/2)*d.width,Math.max(0,Math.abs(w-.5)-b.h/2)*d.height));}
GDPixi.is3D=f=>!!fishViews.get(f.id)?.d3on;
GDPixi.touch=(f,x,y)=>{const v=fishViews.get(f.id);
 if(v&&v.d3on&&v.d3cv)return touch3D(v,f,x,y);
 if(v&&f.god){const g=godFrames(f),k=Math.abs(v.body.scale.y)*g[0].width,u=(x-f.x)*f.dir/k+.5,w=(y-f.y)/k+.5;if(u>0&&u<1&&w>0&&w<1){const i=(w*A|0)*A+(u*A|0);if(alphaOf({__tx:g[0]})[i]>90||alphaOf({__tx:g[12]})[i]>90)return 0;}return Math.max(1,Math.hypot((f.x-x)/.8,(f.y-y)/1.05)-f.size);}
 if(!v)return Math.max(0,Math.hypot(f.x-x,f.y-y)-f.size*.8);
 if(!v.body||!v.body.__rest)return Math.max(0,Math.hypot((f.x-x)/1.15,(f.y-y)/.75)-f.size);let d=meshDistance(v.body,f.x+v.body.x,f.y+v.body.y,x,y);if(v.phx)d=Math.min(d,meshDistance(v.phx.mesh,f.x+v.phx.g.x,f.y+v.phx.g.y,x,y));return d;};
// True when a is drawn over b (their real order in the scene).
GDPixi.over=(a,b)=>{const path=f=>{const p=[];let o=fishViews.get(f.id)?.root;while(o&&o.parent){p.unshift(o.parent.getChildIndex(o));o=o.parent;}return p;},p=path(a),q=path(b);for(let i=0;i<p.length&&i<q.length;i++)if(p[i]!==q[i])return p[i]>q[i];return p.length>q.length;};
GDPixi.init=init;GDPixi.setQuality=q=>{qualityLocked=true;setQuality(q)};let failed=0;GDPixi.render=(...a)=>{try{const v=render(...a);failed=0;return v}catch(e){if(++failed>=5){console.warn('WebGL layers off:',e);GDPixi.active=false;document.getElementById('pixiField')?.remove();}}};GDPixi.counts=()=>({fish:fishViews.size,sparks:sparks.length,rings:rings.length,coins:coins.length,dying:dying.length,fortune:GDPixi.fortuneState,stack:app?app.stage.children.map(c=>c.label).filter(Boolean):[]});
root.GDPixi=GDPixi;
})(typeof window!=='undefined'?window:globalThis);
