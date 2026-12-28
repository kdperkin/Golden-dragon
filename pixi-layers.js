// Golden Dragon — PixiJS / WebGL layered renderer (28 Dec 2026).
// Draws the table in the owner's six-layer plan. Gameplay, multiplayer and the HTML HUD are unchanged:
//   Layer 1  Ocean background      temple art, room tint, slow breathing
//   Layer 2  Coral & scenery       swaying edge coral (its own water warp) + rising bubbles
//   Layer 3  Water & lighting      moving water warp, two scrolling caustic sheets, god rays, light motes, vignette
//   Layer 4  Animated fish/bosses  16-frame atlases, soft depth shadow, colour glow, rotating magic ring on specials
//   Layer 5  Cannons & explosions  catch sparks, shockwaves and flashes here; cannons, shots, laser, banners stay on
//                                  the 2D canvas (#field) that sits directly above this one
//   Layer 6  Player interface      the existing HTML HUD on top of everything
// If PixiJS or WebGL is missing, or the URL has ?classic, the game keeps its original 2D renderer.
(function(root){
'use strict';
const GDPixi={active:false,layers:null};
let app,P,W,H,opt,L,waterFilter,edgeFilter,world,edgeSprite,bgSprite,tint,waterDisp,edgeDisp,caus1,caus2,rays=[],motes=[],bubbles=[],vignette;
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
 build();GDPixi.active=true;return true;
}

function build(){
 const stage=app.stage;L={};
 for(const n of ['ocean','scenery','water','fish','fx'])L[n]=new P.Container({label:'layer-'+n});
 world=new P.Container({label:'world'});world.addChild(L.ocean,L.scenery);stage.addChild(world,L.water,L.fish,L.fx);
 // Layer 1 — ocean background
 bgSprite=new P.Sprite();bgSprite.anchor.set(.5);bgSprite.position.set(W/2,H/2);L.ocean.addChild(bgSprite);
 tint=new P.Graphics();L.ocean.addChild(tint);
 // Layer 2 — coral & scenery: the background's coral edges on their own layer, swaying, plus bubbles
 edgeSprite=new P.Sprite();edgeSprite.anchor.set(.5);edgeSprite.position.set(W/2,H/2);
 const edgeMask=new P.Sprite(edgeMaskTex());edgeMask.width=W;edgeMask.height=H;edgeSprite.mask=edgeMask;L.scenery.addChild(edgeMask,edgeSprite);
 const n2=smoothNoise(256,77);n2.source.addressMode='repeat';edgeDisp=new P.Sprite(n2);edgeDisp.renderable=false;edgeDisp.scale.set(2.2);L.scenery.addChild(edgeDisp);
 edgeFilter=new P.DisplacementFilter({sprite:edgeDisp,scale:{x:14,y:6}});edgeSprite.filters=[edgeFilter];
 const bubble=radial(32,[[0,'rgba(255,255,255,.0)'],[.55,'rgba(210,240,255,.15)'],[.8,'rgba(230,250,255,.85)'],[1,'rgba(255,255,255,0)']]);
 for(let i=0;i<46;i++){const b=new P.Sprite(bubble);b.anchor.set(.5);b.blendMode='add';resetBubble(b,true);bubbles.push(b);L.scenery.addChild(b);}
 // Layer 3 — water & lighting
 const n1=smoothNoise(256,19);n1.source.addressMode='repeat';waterDisp=new P.Sprite(n1);waterDisp.renderable=false;waterDisp.scale.set(3);stage.addChild(waterDisp);
 waterFilter=new P.DisplacementFilter({sprite:waterDisp,scale:{x:9,y:7}});world.filters=[waterFilter];
 const ct=causticTex(256);ct.source.addressMode='repeat';
 caus1=new P.TilingSprite({texture:ct,width:W,height:H});caus1.tileScale.set(1.6);caus1.alpha=.16;caus1.blendMode='add';
 caus2=new P.TilingSprite({texture:ct,width:W,height:H});caus2.tileScale.set(2.3);caus2.alpha=.11;caus2.blendMode='add';caus2.tint=0xbfe8ff;
 L.water.addChild(caus1,caus2);
 const rt=rayTex();for(let i=0;i<6;i++){const r=new P.Sprite(rt);r.anchor.set(.5,0);r.blendMode='add';r.alpha=.09;r.x=140+i*205;r.y=-30;r.width=170+(i%3)*60;r.height=H*1.05;r.rotation=-.18+i*.03;rays.push(r);L.water.addChild(r);}
 const mote=radial(32,[[0,'rgba(255,245,210,1)'],[.4,'rgba(255,235,170,.35)'],[1,'rgba(255,235,170,0)']]);
 for(let i=0;i<60;i++){const m=new P.Sprite(mote);m.anchor.set(.5);m.blendMode='add';m.x=Math.random()*W;m.y=Math.random()*H;m.scale.set(.15+Math.random()*.35);m.alpha=.25+Math.random()*.4;m.vx=(Math.random()-.5)*8;m.vy=-4-Math.random()*10;m.ph=Math.random()*7;motes.push(m);L.water.addChild(m);}
 vignette=new P.Sprite(canvasTex(512,288,(g,w,h)=>{const r=g.createRadialGradient(w/2,h/2,h*.35,w/2,h/2,w*.62);r.addColorStop(0,'rgba(10,0,25,0)');r.addColorStop(1,'rgba(10,0,25,.62)');g.fillStyle=r;g.fillRect(0,0,w,h);}));
 vignette.width=W;vignette.height=H;L.water.addChild(vignette);
 // shared textures for layers 4 and 5
 tex.glow=radial(128,[[0,'rgba(255,255,255,.95)'],[.35,'rgba(255,255,255,.45)'],[1,'rgba(255,255,255,0)']]);
 tex.shadow=radial(128,[[0,'rgba(0,0,12,.85)'],[.6,'rgba(0,0,12,.35)'],[1,'rgba(0,0,12,0)']]);
 tex.spark=radial(32,[[0,'rgba(255,255,255,1)'],[.35,'rgba(255,230,150,.8)'],[1,'rgba(255,200,80,0)']]);
 tex.flame=radial(64,[[0,'rgba(255,255,255,1)'],[.3,'rgba(255,220,140,.85)'],[.65,'rgba(255,120,30,.35)'],[1,'rgba(255,60,0,0)']]);tex.ray=rt;
 tex.ring=canvasTex(256,256,(g,w)=>{g.strokeStyle='rgba(255,255,255,1)';g.lineWidth=10;g.shadowColor='#fff';g.shadowBlur=18;g.beginPath();g.arc(w/2,w/2,w/2-20,0,Math.PI*2);g.stroke();});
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
 const buf=m.geometry.getBuffer?m.geometry.getBuffer('aPosition'):m.geometry.attributes.aPosition.buffer;m.__buf=buf;m.__rest=Float32Array.from(buf.data);m.__w=t.width;m.__h=t.height;m.pivot.set(t.width/2,t.height/2);return m;}
const clamp01=x=>x<0?0:x>1?1:x,bump=(x,a,b)=>clamp01(Math.min((x-a)/((b-a)*.3),(b-x)/((b-a)*.3)));
function animateMonk(m,t){const R=m.__rest,D=m.__buf.data,W0=m.__w,H0=m.__h,ex=.34*W0,ey=.32*H0;
 for(let i=0;i<R.length;i+=2){const x0=R[i],y0=R[i+1],u=x0/W0,v=y0/H0;let x=x0,y=y0;
  const wt=Math.pow(clamp01((.30-u)/.30),1.5);y+=Math.sin(t*5.5+u*7)*H0*.055*wt;x+=Math.sin(t*5.5)*W0*.012*wt;          // tail sweep
  if(v>.5)y+=Math.sin(t*3+u*5)*H0*.008;                                                                                 // body ripple
  const wf=clamp01((v-.80)/.15)*bump(u,.28,.68);y+=Math.sin(t*7+u*4)*H0*.03*wf;x+=Math.cos(t*7)*W0*.01*wf;               // fins flap
  const wm=clamp01((.56-v)/.56)*bump(u,.12,.92);y-=Math.abs(Math.sin(t*2.4))*H0*.012*wm;x+=Math.sin(t*1.2)*W0*.006*wm;    // rider breathing + sway
  const d=Math.hypot(u-.30,v-.10),wh=Math.pow(clamp01(1-d/.2),1.2);if(wh>0){const a=Math.sin(t*4.5)*.12*wh,cx=x-ex,cy=y-ey;x=ex+cx*Math.cos(a)-cy*Math.sin(a);y=ey+cx*Math.sin(a)+cy*Math.cos(a);} // waving hand
  D[i]=x;D[i+1]=y;}
 m.__buf.update();}
// ---- Phoenix that leads the Lucky Monk jackpot: flapping mesh + fire halo, sunburst, aura and flame trail ----
// Art faces right. Body line v≈.48; upper wing v<.44, lower wing v>.56 (u .30–.86); tail u<.42; head u>.82.
function meshFrom(img,n){const t=texOf(img);if(!t||!P.MeshPlane)return null;const m=new P.MeshPlane({texture:t,verticesX:n,verticesY:n});
 const buf=m.geometry.getBuffer?m.geometry.getBuffer('aPosition'):m.geometry.attributes.aPosition.buffer;m.__buf=buf;m.__rest=Float32Array.from(buf.data);m.__w=t.width;m.__h=t.height;m.pivot.set(t.width/2,t.height/2);return m;}
function animatePhoenix(m,t){const R=m.__rest,D=m.__buf.data,W0=m.__w,H0=m.__h,cy=.48*H0,flap=.5+.5*Math.sin(t*4.2);
 for(let i=0;i<R.length;i+=2){const x0=R[i],y0=R[i+1],u=x0/W0,v=y0/H0;let x=x0,y=y0;
  const wu=clamp01((.44-v)/.44)*bump(u,.30,.86),wl=clamp01((v-.56)/.44)*bump(u,.30,.86);
  y+=(cy-y)*(.42*wu+.36*wl)*flap;x+=(wu+wl)*flap*W0*.025;                                   // wings beat toward the body
  const wt=Math.pow(clamp01((.42-u)/.42),1.3);y+=Math.sin(t*4.2-u*6)*H0*.05*wt;x-=wt*W0*.01*Math.cos(t*4.2); // tail streams
  y+=Math.sin(t*4.2+1)*H0*.015*clamp01((u-.82)/.18);                                          // head bob
  D[i]=x;D[i+1]=y;}
 m.__buf.update();}
function phoenixRig(){const mesh=meshFrom(opt.art.phoenixJp,28);if(!mesh)return null;const g=new P.Container(),rays=new P.Container();
 for(let i=0;i<12;i++){const r=new P.Sprite(tex.ray);r.anchor.set(.5,0);r.rotation=i*Math.PI/6;r.blendMode='add';r.tint=i%2?0xffb347:0xff6a1a;r.alpha=.22;r.width=150;r.height=420;rays.addChild(r);}
 const aura=new P.Sprite(tex.glow),core=new P.Sprite(tex.glow),ring=new P.Sprite(tex.ring),ring2=new P.Sprite(tex.ring),shadow=new P.Sprite(tex.shadow);
 for(const x of [aura,core,ring,ring2,shadow])x.anchor.set(.5);for(const x of [aura,core,ring,ring2])x.blendMode='add';
 aura.tint=0xff4a00;core.tint=0xffd27a;ring.tint=0xffa030;ring2.tint=0xff5a1a;
 const halo=new P.Mesh({geometry:mesh.geometry,texture:mesh.texture});halo.pivot.copyFrom(mesh.pivot);halo.blendMode='add';halo.tint=0xff7a00;halo.alpha=.55;
 g.addChild(shadow,rays,aura,ring,ring2,core,halo,mesh);return {g,rays,aura,core,ring,ring2,halo,mesh,shadow};}
function flames(f,ph,game){// fire shed from the tail and both wing tips
 if(sparks.length>=SPARK_MAX-8)return;const n=quality==='low'?2:4,pw=ph.mesh.__w*Math.abs(ph.mesh.scale.y),phh=ph.mesh.__h*Math.abs(ph.mesh.scale.y),gx=f.x+ph.g.x,gy=f.y+ph.g.y;
 const spots=[[.04,.55],[.12,.62],[.55,.06],[.55,.95],[.25,.5]];
 for(let i=0;i<n;i++){const [u,v]=spots[(Math.random()*spots.length)|0],s=new P.Sprite(tex.flame);s.anchor.set(.5);s.blendMode='add';s.tint=[0xffe08a,0xffa030,0xff5a14,0xff3a0a][(Math.random()*4)|0];
  s.x=gx+f.dir*(u-.5)*pw+(Math.random()-.5)*20;s.y=gy+(v-.5)*phh+(Math.random()-.5)*20;s.vx=-f.dir*(50+Math.random()*90)-f.dir*f.speed*.3;s.vy=-25-Math.random()*55;s.life=s.max=.6+Math.random()*.7;s.size=.35+Math.random()*.55;s.flame=true;L.fx.addChild(s);sparks.push(s);}
 if(Math.random()<.5){const e=new P.Sprite(tex.spark);e.anchor.set(.5);e.blendMode='add';e.tint=0xfff3c0;e.x=gx+(Math.random()-.5)*pw*.8;e.y=gy+(Math.random()-.5)*phh*.8;e.vx=(Math.random()-.5)*60;e.vy=-40-Math.random()*50;e.life=e.max=.9;e.size=.3+Math.random()*.3;L.fx.addChild(e);sparks.push(e);}}
let trailAcc=0;
function fishView(f){let v=fishViews.get(f.id);if(v)return v;
 const t=v={id:f.id,root:new P.Container(),shadow:new P.Sprite(tex.shadow),glow:new P.Sprite(tex.glow),body:new P.Sprite(),ring:null,ring2:null};
 for(const s of [t.shadow,t.glow,t.body])s.anchor.set(.5);
 t.glow.blendMode='add';t.glow.tint=hexColor(f.color);
 if(f.monk){const m=monkMesh();if(m){t.body.destroy();t.body=m;t.mesh=true;t.phx=phoenixRig();}}
 if(f.special&&!f.giant&&!f.monk){t.ring=new P.Graphics();const s=f.size;t.ring.circle(0,0,s*1.02).stroke({width:3,color:0xff7be7,alpha:.75}).circle(0,0,s*1.18).stroke({width:3,color:0xff7be7,alpha:.75});
  const pts=[];for(let i=0;i<=6;i++){const a=i*Math.PI/3;pts.push(Math.cos(a)*s*1.18,Math.sin(a)*s*1.18)}t.ring.poly(pts).stroke({width:2.5,color:0xffa6f1,alpha:.7});
  t.ring2=new P.Sprite(tex.ring);t.ring2.anchor.set(.5);t.ring2.blendMode='add';t.ring2.tint=0xff59de;t.ring2.width=t.ring2.height=s*2.7;t.ring.blendMode='add';}
 if(t.ring){t.root.addChild(t.ring2,t.ring)}t.root.addChild(t.shadow,t.glow,t.body);if(t.phx)t.root.addChild(t.phx.g);L.fish.addChild(t.root);fishViews.set(f.id,t);return t;}

function drawFish(game){const seen=new Set();
 for(const f of game.fish){const key=opt.fishArt[f.name],p=opt.profiles[key],fr=key&&frames(key);if(!fr){continue}seen.add(f.id);const v=fishView(f),s=f.size,disp=s*2.45,scale=disp/p.baseWidth;
  if(v.mesh){const k=s*2.45*1.15/(v.body.__w*.97);animateMonk(v.body,game.time+f.phase);v.body.scale.set(f.dir*k,k);v.body.y=Math.sin(game.time*2+f.phase)*6;trail(f,game);
   const ph=v.phx;if(ph){const tt=game.time+f.phase,pw=s*2.45*1.104,pk=pw/ph.mesh.__w,pulse=.5+.5*Math.sin(tt*3);animatePhoenix(ph.mesh,tt);
    ph.mesh.scale.set(f.dir*pk,pk);ph.halo.scale.set(f.dir*pk*1.07,pk*1.07);ph.halo.alpha=.38+.25*pulse;ph.g.position.set(f.dir*s*2.3,-s*.15+Math.sin(tt*2.1)*10);
    ph.rays.rotation=tt*.35;ph.rays.alpha=.75+.25*pulse;ph.rays.scale.set(1+.08*pulse);
    ph.aura.width=pw*1.9;ph.aura.height=pw*1.5;ph.aura.alpha=.5+.25*pulse;ph.core.width=ph.core.height=pw*.75;ph.core.alpha=.55+.3*pulse;
    ph.ring.width=ph.ring.height=pw*(1.05+.08*pulse);ph.ring.rotation=tt*.8;ph.ring.alpha=.45+.3*pulse;ph.ring2.width=ph.ring2.height=pw*1.35;ph.ring2.rotation=-tt*.5;ph.ring2.alpha=.25+.2*(1-pulse);
    ph.shadow.position.set(s*.3,s*.9);ph.shadow.width=pw*.8;ph.shadow.height=pw*.25;ph.shadow.alpha=.22;flames(f,ph,game);}}
  else{const i=opt.frameAt(f.age,f.phase,p);v.body.texture=fr[i];v.body.scale.set(f.dir*scale,scale);}
  const tilt=Math.atan2(f.vy??Math.sin(f.age*2+f.phase)*12,f.speed)*.75;v.root.position.set(f.x,f.y);
  v.body.rotation=tilt;v.glow.rotation=tilt;v.shadow.rotation=tilt;
  const bw=v.mesh?v.body.__w*Math.abs(v.body.scale.y):p.width*scale,bh=v.mesh?v.body.__h*Math.abs(v.body.scale.y)*.8:p.height*scale;v.shadow.position.set(s*.22,s*.34);v.shadow.width=bw*.9;v.shadow.height=bh*.55;v.shadow.alpha=f.giant?.28:.38;
  const pulse=.5+.5*Math.sin(game.time*3+f.phase);v.glow.width=bw*(f.special?1.35:1.12);v.glow.height=bh*(f.special?1.35:1.05);v.glow.alpha=f.special?.30+.18*pulse:.12+.05*pulse;
  if(v.ring){v.ring.rotation=game.time*.8;v.ring2.rotation=-game.time*.5;v.ring2.alpha=.55+.25*pulse;}
  v.root.zIndex=f.giant||f.monk?1:f.special?3:2;}
 L.fish.sortableChildren=true;
 for(const [id,v] of fishViews)if(!seen.has(id)){v.root.destroy({children:true});fishViews.delete(id);}}

function trail(f,game){// gold sparkles shed by the Lucky Monk as he crosses
 trailAcc+=1;if(trailAcc%3||sparks.length>=SPARK_MAX)return;const s=new P.Sprite(tex.spark);s.anchor.set(.5);s.blendMode='add';s.tint=Math.random()<.5?0xffd04a:0xfff3c0;
 s.x=f.x-f.dir*(f.size*.9)+(Math.random()-.5)*f.size*.8;s.y=f.y+(Math.random()-.5)*f.size*1.2;s.vx=-f.dir*(20+Math.random()*30);s.vy=-10-Math.random()*25;s.life=s.max=.7+Math.random()*.6;s.size=.35+Math.random()*.5;L.fx.addChild(s);sparks.push(s);}
function burst(x,y,points,color,big){const n=Math.min(big?60:26,SPARK_MAX-sparks.length);for(let i=0;i<n;i++){const s=new P.Sprite(tex.spark);s.anchor.set(.5);s.blendMode='add';s.tint=i%3?color:0xffffff;const a=Math.random()*Math.PI*2,sp=(big?260:150)*(.35+Math.random());
  s.x=x;s.y=y;s.vx=Math.cos(a)*sp;s.vy=Math.sin(a)*sp-40;s.life=s.max=.55+Math.random()*(big?.7:.4);s.size=(big?.9:.6)*(.5+Math.random());L.fx.addChild(s);sparks.push(s);}
 const r=new P.Sprite(tex.ring);r.anchor.set(.5);r.blendMode='add';r.tint=color;r.x=x;r.y=y;r.life=r.max=big?.8:.45;r.grow=big?520:240;L.fx.addChild(r);rings.push(r);
 const fl=new P.Sprite(tex.glow);fl.anchor.set(.5);fl.blendMode='add';fl.tint=0xfff2c0;fl.x=x;fl.y=y;fl.life=fl.max=.3;fl.grow=big?420:200;fl.flash=true;L.fx.addChild(fl);rings.push(fl);}

function effects(game,dt){const now=performance.now();
 for(const e of game.effects){if(e.kind!=='burst'&&e.kind!=='hit')continue;const k=e.kind+(e.x|0)+','+(e.y|0)+','+(e.points||0);if(fxSeen.has(k))continue;fxSeen.set(k,now+4000);
  if(e.kind==='burst'&&(e.points||0)>=1000){burst(e.x,e.y,e.points,0xff7a1a,true);burst(e.x,e.y,e.points,0xffd04a,true);}
  if(e.kind==='burst')burst(e.x,e.y,e.points,(e.points||0)>=150?0xffd04a:0xffe9a0,(e.points||0)>=150);else if(sparks.length<SPARK_MAX-40)burst(e.x,e.y,0,0x9fe6ff,false);}
 for(const [k,t] of fxSeen)if(t<now)fxSeen.delete(k);
 for(let i=sparks.length-1;i>=0;i--){const s=sparks[i];s.life-=dt;if(s.life<=0){s.destroy();sparks.splice(i,1);continue}s.vx*=.96;s.vy=s.vy*.96+220*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;const u=s.life/s.max;s.alpha=s.flame?u*.9:u;s.scale.set(s.flame?s.size*(.5+(1-u)*1.6):s.size*(.4+u*.6));}
 for(let i=rings.length-1;i>=0;i--){const r=rings[i];r.life-=dt;if(r.life<=0){r.destroy();rings.splice(i,1);continue}const u=1-r.life/r.max;r.width=r.height=20+r.grow*u;r.alpha=(r.flash?.9:.8)*(1-u);}}

let lastT=0;
function render(game){if(!GDPixi.active)return;const now=performance.now()/1000,raw=lastT?now-lastT:.016,dt=Math.min(.05,raw);lastT=now;if(document.visibilityState==='visible')trackQuality(raw*1000);const frozen=game.time<game.freezeUntil;
 // Layer 1
 const bt=texOf(opt.art.temple);if(bt&&bgSprite.texture!==bt){bgSprite.texture=bt;edgeSprite.texture=bt;}
 const br=1.015+.008*Math.sin(now*.25);bgSprite.width=W*br;bgSprite.height=H*br;edgeSprite.width=W*br;edgeSprite.height=H*br;
 tint.clear().rect(0,0,W,H).fill({color:[0x240c28,0x421075,0x724c12][game.room]??0x240c28,alpha:[.15,.26,.19][game.room]??.15});
 // Layer 2
 edgeDisp.x=(now*14)%512;edgeDisp.y=Math.sin(now*.6)*30;
 for(const b of bubbles){b.y+=b.vy*dt;b.x+=Math.sin(now*1.7+b.ph)*12*dt;if(b.y<-30)resetBubble(b,false);}
 // Layer 3
 waterDisp.x=(now*22)%768;waterDisp.y=(now*15)%768;
 caus1.tilePosition.set(now*18,now*11);caus2.tilePosition.set(-now*13,now*16);
 const ice=frozen?.6:0;caus1.tint=frozen?0x9fdcff:0xffffff;
 rays.forEach((r,i)=>{r.alpha=.06+.05*(.5+.5*Math.sin(now*.5+i*1.3));r.rotation=-.18+i*.03+Math.sin(now*.2+i)*.04;});
 for(const m of motes){m.x+=m.vx*dt;m.y+=m.vy*dt;m.alpha=.15+.3*(.5+.5*Math.sin(now*1.3+m.ph));if(m.y<-10){m.y=H+10;m.x=Math.random()*W}if(m.x<-10)m.x=W+10;if(m.x>W+10)m.x=-10;}
 waterFilter.scale.x=frozen?2:9;waterFilter.scale.y=frozen?1.5:7;vignette.tint=ice?0xbfe6ff:0xffffff;
 // Layer 4
 drawFish(game);
 // Layer 5
 effects(game,dt);
 app.render();}

GDPixi.init=init;GDPixi.setQuality=q=>{qualityLocked=true;setQuality(q)};GDPixi.render=render;GDPixi.counts=()=>({fish:fishViews.size,sparks:sparks.length,rings:rings.length,layers:L?Object.keys(L):[]});
root.GDPixi=GDPixi;
})(typeof window!=='undefined'?window:globalThis);
