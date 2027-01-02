'use strict';
const {Engine,W,H}=GDEngine, CX=W/2,game=new Engine(), canvas=document.querySelector('#field'), c=canvas.getContext('2d'), $=id=>document.getElementById(id);
// Rare big characters first appear 30 seconds or more into a table, so the table opens without waiting for them.
const LATE=/^(god\w+|monk|monk_gold|monkBig|monkCarp|monkGold|monkGoldBig|phoenix|phoenixJp|serpent|edragon|toad)$/,lateArt=new Set(),later=f=>document.readyState==='complete'?f():addEventListener('load',f,{once:true});   // bosses wait until the lobby and the fish are in
const art={}; for(const [key,path] of Object.entries({temple:'temple.webp',templeFloor:'temple-floor.png',godAnubis:'jackpots/anubis-boss.png',godFalcon:'jackpots/falcon-boss.png',godFalcon2:'jackpots/falcon-power.png',godCleopatra:'jackpots/cleopatra-boss.png',godScarab:'jackpots/scarab-boss.png',reefMandarinN:'sprites/reef_mandarin_n.png',reefTangN:'sprites/reef_tang_n.png',reefTriggerN:'sprites/reef_trigger_n.png',reefIdolN:'sprites/reef_idol_n.png',reefStripedN:'sprites/reef_striped_n.png',reefOctopusN:'sprites/reef_octopus_n.png',reefMandarin:'sprites/reef_mandarin.png',reefTang:'sprites/reef_tang.png',reefTrigger:'sprites/reef_trigger.png',reefIdol:'sprites/reef_idol.png',reefStriped:'sprites/reef_striped.png',reefOctopus:'sprites/reef_octopus.png',koi:'sprites/koi.png',ray:'sprites/ray.png',striped:'sprites/striped.png',silver:'sprites/silver.png',purple:'sprites/purple.png',golden:'sprites/golden.png',rose:'sprites/rose.png',turtle:'sprites/turtle.png',cannon:'sprites/cannon.png',cannon_blue:'sprites/cannon_blue.png',mummy:'sprites/mummy.png',cat:'sprites/cat.png',dark:'sprites/dark.png',puffer:'sprites/puffer.png',octopus:'sprites/octopus.png',pink_round:'sprites/pink_round.png',cyan:'sprites/cyan.png',mascot:'sprites/mascot_mummy.png',serpent:'sprites/serpent.png',phoenix:'sprites/phoenix.png',monk:'sprites/monk.png',monkBig:'sprites/monk_big.png',monkCarp:'sprites/monk_carp.png',phoenixJp:'sprites/phoenix_jp.png',monkGold:'sprites/monk_gold_mesh.png',monkGoldBig:'sprites/monk_gold_big.png',edragon:'sprites/edragon.png',toad:'animations/toad.png'})){let img=new Image();img.fetchPriority='low';art[key]=img;if(LATE.test(key)){lateArt.add(img);later(()=>{img.src='assets/'+path;});}else img.src='assets/'+path;}
const animArt={};for(const [key,p] of Object.entries(GDAnimation.profiles)){const img=new Image();img.fetchPriority='low';if(LATE.test(key)){lateArt.add(img);later(()=>{img.src='assets/animations/'+p.file;});}else img.src='assets/animations/'+p.file;animArt[key]=img;}
const ready=img=>img&&img.complete&&img.naturalWidth>0;window.GDArtReady=k=>!!ready(art[k]);
function sprite(img,w,h,x=0,y=0){if(!ready(img))return false;h=h??w*img.naturalHeight/img.naturalWidth;c.drawImage(img,x-w/2,y-h/2,w,h);return true;}
let characterClock=0,aim={x:CX,y:300}, auto=false, lock=false, laser=true, held=false, pendingTap=0, lockId=null, last=performance.now(), noticeUntil=0;
const sound=new GDAudio.Sound();let caught=0;function countCatch(kind,data){if((kind==='shot'||kind==='laser')&&data&&data.owner===currentSeat())ledgerShot(data.power);if(kind==='reward'&&data&&data.owner===currentSeat()){caught++;ledgerReward(data.points);missionCatch(data.name);}}
// Demo dollar balance, held in cents: loaded money only buys shots. Catches add to a points score; nothing returns to the balance, nothing is redeemable, no payments are taken.
const SHOT_COST=10,START_CENTS=1000,ledger={balance:START_CENTS,spent:0,won:0,last:0,lastAt:-1e9};
function ledgerShot(power){const cost=SHOT_COST*(power||1);const used=Math.min(cost,ledger.balance);ledger.balance-=used;ledger.spent+=used;}
function canShoot(tap){if(ledger.balance>=SHOT_COST*game.cannons[currentSeat()].power)return true;pendingTap=0;held=false;if(auto){auto=false;toggle('auto',false);}say('Load balance to keep playing');if(tap){purchaseStatus('');$('purchaseMenu').hidden=false;}return false}
function ledgerReward(points){const now=performance.now();ledger.last=now-ledger.lastAt<80?ledger.last+points:points;ledger.lastAt=now;ledger.won+=points;}
const live=()=>!!window.CW?.active,newShow=()=>live()&&!!window.GDEvents,amt=n=>{if(!live())return Math.round(n).toLocaleString('en-US');const v=Math.round(n*100)/100,c=v%1?2:0;return '$'+v.toLocaleString('en-US',{minimumFractionDigits:c,maximumFractionDigits:c})};
const fmt=n=>Math.round(n).toLocaleString('en-US');
const usd=cents=>'$'+(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const jackpotFish={minor:['Lucky monk','Golden lucky monk'],major:['Golden phoenix'],grand:['Nile serpent dragon'],mini:['Electric blue dragon']};
function setText(id,t){const e=$(id);if(e.textContent!==t)e.textContent=t;}
function moneyHud(){for(const [id,names] of Object.entries(jackpotFish)){const live=game.fish.find(f=>names.includes(f.name));setText(id,fmt(live?(live.pot||live.points):GDEngine.types.find(t=>t.name===names[0]).points));}
 setText('hudBalance',usd(ledger.balance));setText('hudCost',usd(SHOT_COST*game.cannons[currentSeat()].power));setText('hudLast',fmt(ledger.last));setText('hudWon',fmt(ledger.won));setText('hudSpent',usd(ledger.spent));setText('level',String(game.cannons[currentSeat()].power));}
game.onEvent=(kind,data)=>{countCatch(kind,data);sound.event(kind,data);if(kind==='school'&&live())window.GDEvents?.school()};if(!window.GDSound)window.GDDuck=on=>{if(sound.musicGain)sound.musicGain.gain.setTargetAtTime(on?0:sound.levels.music*.48,sound.ctx.currentTime,.12)};
// Music and effects come from gd-sound.js. This table's own sound engine stays for the water, soft hits and arrivals.
if(window.GDSound){const own={enable:sound.enable.bind(sound),event:sound.event.bind(sound),volume:sound.volume.bind(sound),load:sound.loadMusic.bind(sound)};sound.style=3;
sound.event=(k,d)=>{if(!GDSound.fish(k,d))own.event(k,d)};sound.enable=async on=>{await own.enable(on);if(GDSound.fx!==on)GDSound.setFx(on);window.GDSoundOff=!on;return on};sound.volume=(k,v)=>{own.volume(k,v);GDSound.volume(k,v)};sound.loadMusic=f=>{GDSound.setMusic(false);own.load(f)};
const start=()=>{if(!GDSound.live)return;clearInterval(waiting);if(GDSound.fx&&!sound.enabled)sound.enable(true).catch(()=>{})},waiting=setInterval(start,300);setInterval(()=>GDSound.scene(window.GDFront?.active===false?'table':'lobby'),400);}
let lastScene="idle";
const bubbles=Array.from({length:45},(_,i)=>({x:(i*197+53)%W,y:(i*131)%H,r:2+i%7}));
function ellipse(x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill()}
function poly(points,color,stroke){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke()}}
function grad(x,y,r,stops){let g=c.createRadialGradient(x,y,0,x,y,r);stops.forEach(([n,s])=>g.addColorStop(n,s));return g}
function oldBackground(){let g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#21122f');g.addColorStop(.52,['#5a344c','#492450','#514039'][game.room]);g.addColorStop(1,'#26152f');c.fillStyle=g;c.fillRect(0,0,W,H);c.fillStyle=grad(CX,280,560,[[0,'#c88b4c88'],[1,'#1b102000']]);c.fillRect(0,0,W,H);
 c.save();c.globalAlpha=.58;for(let i=0;i<6;i++){let x=300+i*125;c.fillStyle='#664447';c.fillRect(x,75,65,330);c.fillStyle='#ad7954';c.fillRect(x+6,75,10,330);c.fillStyle='#50313e';c.fillRect(x-12,70,88,24);c.fillRect(x-8,385,82,25);for(let j=0;j<6;j++){c.strokeStyle='#d4a06b36';c.strokeRect(x+15,100+j*45,36,28)}}c.fillStyle='#3b2837';c.fillRect(555,91,170,270);c.strokeStyle='#b68359';c.lineWidth=10;c.strokeRect(555,91,170,270);for(let i=0;i<7;i++){poly([[535-i*19,365+i*25],[745+i*19,365+i*25],[760+i*19,386+i*25],[520-i*19,386+i*25]],i%2?'#715048':'#8c604e')}c.restore();
 for(let i=0;i<9;i++){c.strokeStyle='#c2a4c415';c.lineWidth=1;c.beginPath();for(let x=0;x<W;x+=12){let y=430+i*31+Math.sin(x*.012+i+game.time*.3)*9;x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
 for(const b of bubbles){let y=(b.y-game.time*(8+b.r*2)%H+H)%H;c.strokeStyle='#b9e6ff66';c.lineWidth=1.4;c.beginPath();c.arc(b.x+Math.sin(y*.03)*8,y,b.r,0,Math.PI*2);c.stroke()}
 c.fillStyle=grad(CX,360,720,[[0,'#0000'],[.65,'#0000'],[1,'#120b25b0']]);c.fillRect(0,0,W,H);}
function background(){if(!ready(art.temple)){oldBackground();return}{const th=W*9/16;c.drawImage(art.temple,0,(H-th)/2,W,th)};c.save();c.fillStyle=['#240c2826','#42107542','#724c1230'][game.room];c.fillRect(0,0,W,H);for(let i=0;i<6;i++){let x=170+i*195+Math.sin(game.time*.22+i)*38;c.beginPath();c.moveTo(x-28,0);c.lineTo(x+110,H);c.lineTo(x+230,H);c.lineTo(x+20,0);c.fillStyle='#bda7ff06';c.fill();}for(const b of bubbles){let y=(b.y-game.time*(8+b.r*2)%H+H)%H;let x=b.x+Math.sin(y*.03)*8;c.strokeStyle='#d8d2ff60';c.lineWidth=1.3;c.beginPath();c.arc(x,y,b.r,0,Math.PI*2);c.stroke();ellipse(x-b.r*.32,y-b.r*.35,b.r*.2,b.r*.2,'#f5eaff99')}c.fillStyle=grad(CX,360,730,[[0,'#0000'],[.65,'#0000'],[1,'#0a061b90']]);c.fillRect(0,0,W,H);c.restore();}
const fishArt={'Golden toad':'toad','Koi':'koi','Azure ray':'ray','Striped fish':'striped','Blue shark':'silver','Golden fish':'purple','Golden shark':'golden','Red guardian':'rose','Jade turtle':'turtle','Fortune fish':'dark','Pink puffer':'puffer','Purple octopus':'octopus','Pink fish':'pink_round','Cyan school fish':'cyan','Nile serpent dragon':'serpent','Golden phoenix':'phoenix','Lucky monk':'monk','Gold ring shark':'g_golden','Silver glow shark':'g_silver','Violet shark':'g_rose','Abyss shark':'g_dark','Glow ray':'g_ray','Glow turtle':'g_turtle','Glow angelfish':'g_striped','Glow octopus':'g_octopus','Ember koi':'g_koi','Violet fish':'g_purple','Glow school fish':'g_cyan','Golden lucky monk':'monk_gold','Electric blue dragon':'edragon','Clownfish':'clownfish'};
// One anonymous boss-presentation profile for arrival, aura and confirmed catch.
// No payout, health or catch probability is derived from these display settings.
const bossLooks={
 'Nile serpent dragon':{key:'serpent',ink:'#70ffbc',col:['#1fb35a','#0e7a3a','#063d1d'],imgH:150},
 'Golden phoenix':{key:'phoenix',ink:'#ffc650',col:['#ff9a1f','#d4520b','#7a2200'],imgH:190},
 'Electric blue dragon':{key:'edragon',ink:'#76edff',col:['#2fa8ff','#0d5fc4','#05285e'],imgH:150},
 'Golden toad':{key:'toad',ink:'#ffd36b',col:['#ffba38','#b4751a','#633607'],imgH:150},
 'Lucky monk':{key:'monkBig',ink:'#ffc650',col:['#ffcc65','#b97918','#623500'],imgH:190},
 'Golden lucky monk':{key:'monkGoldBig',ink:'#ffc650',col:['#ffcc65','#b97918','#623500'],imgH:190}
};
const bossLook=name=>bossLooks[name]||{key:fishArt[name],ink:'#ffc650',col:['#ffb74a','#b4751a','#633607'],imgH:150};
function fish(f){let s=f.size;c.save();c.translate(f.x,f.y);if(f.decor)c.globalAlpha*=.5;
 if(f.god){const n=GDSwim.godFrame(f,f.godArt.length*24),k=f.godArt[Math.floor(n/24)],img=art[k],i=n%24,u=img&&img.naturalWidth/6,w=s*2.45*f.show;c.scale(f.dir,1);c.translate(0,-Math.abs(Math.sin(f.step*Math.PI*2))*8*f.walk);if(ready(img)&&w>1)c.drawImage(img,i%6*u,Math.floor(i/6)*u,u,u,-w/2,-w/2,w,w);c.restore();return;}
 if(f.special&&!f.giant&&!f.monk){c.save();c.rotate(game.time*.8);c.shadowBlur=18;c.shadowColor='#ff59de';c.strokeStyle='#ff7be7b0';c.lineWidth=3;for(let r of [s*1.02,s*1.18]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}c.beginPath();for(let i=0;i<=6;i++){let a=i*Math.PI/3;c.lineTo(Math.cos(a)*s*1.18,Math.sin(a)*s*1.18)}c.stroke();c.restore()}
 if(f.kind&&GDSwim.FREE.has(f.kind))c.rotate(f.h);else{c.scale(f.dir,1);c.rotate(f.kind?(f.pitch||0)*(GDSwim.UPRIGHT.has(f.kind)?.18:1):Math.atan2(f.vy??Math.sin(f.age*2+f.phase)*12,f.speed)*f.dir*.75);}let key=fishArt[f.name],img=art[f.look||key];c.shadowBlur=f.special?15:4;c.shadowColor=(f.giant||f.monk)?bossLook(f.name).ink:f.special?'#ff87ec':'#0009';if(!f.look&&GDAnimation.draw(c,animArt[key],GDAnimation.profiles[key],f.age,f.phase,s*2.45)){c.restore();return}if(ready(img)){sprite(img,s*2.45);c.restore();return}c.scale(s/42,s/42);let tail=Math.sin(f.age*8+f.phase)*8;c.shadowColor=f.color;c.shadowBlur=f.special?13:3;
 let g=c.createLinearGradient(0,-25,0,25);g.addColorStop(0,'#fff5cd');g.addColorStop(.32,f.color);g.addColorStop(1,'#392644');if(f.ray){poly([[-10,-5],[-32,-35],[7,-24],[35,0],[8,24],[-32,35],[-10,6],[-55,tail]],g,'#88d5ff');ellipse(13,-5,3,3,'#fff')}else if(f.turtle){ellipse(0,0,30,21,g);for(let a of [-1,1]){ellipse(-13,a*21,11,6,f.color);ellipse(17,a*17,10,6,f.color)}ellipse(34,0,11,8,f.color);ellipse(38,-2,2,2,'#17132e');c.strokeStyle='#d2d78b';c.strokeRect(-13,-11,24,22)}else{poly([[-27,0],[-48,-18+tail*.5],[-43,0],[-48,18+tail*.5]],g,'#d8a75c');poly([[-12,-13],[-5,-29],[14,-12]],g,'#d8a75c');poly([[-7,9],[4,25],[16,9]],f.color);c.beginPath();c.moveTo(-32,0);c.bezierCurveTo(-20,-22,20,-24,42,0);c.bezierCurveTo(20,21,-20,20,-32,0);c.fillStyle=g;c.fill();if(f.name==='Striped fish'){for(let x of [-15,1,17]){c.strokeStyle='#f9d25a';c.lineWidth=6;c.beginPath();c.moveTo(x,-15);c.lineTo(x+6,15);c.stroke()}}if(s>50){c.strokeStyle='#b5803d';c.lineWidth=2;for(let x of [-18,-4,10]){c.beginPath();c.moveTo(x,-14);c.quadraticCurveTo(x+12,0,x,14);c.stroke()}poly([[1,-12],[19,-7],[25,0],[19,7],[1,12]],'#b99048a0','#f3d688')};ellipse(28,-5,4,4,'#f7e8b2');ellipse(29,-5,2,2,'#17132e')};c.restore();}
function cannon(a,i){c.save();c.translate(a.x,a.y);const kick=GDVisual.recoil(game.time-a.last,a.power);ellipse(0,0,40,30,'#0a1028');ellipse(0,0,35,26,i===currentSeat()?'#247bb1':'#6c35a3');let img=art[i===currentSeat()?'cannon_blue':'cannon'];if(ready(img)){c.rotate(a.angle+Math.PI/2);c.shadowBlur=13;c.shadowColor=i===currentSeat()?'#37bfff':'#b36aff';sprite(img,96,99,0,-9+kick);if(kick>1){c.globalCompositeOperation='lighter';c.fillStyle=grad(0,-48+kick,24,[[0,'#fff'],[.23,'#ffccff'],[.58,'#a459ff99'],[1,'#a459ff00']]);c.fillRect(-24,-72+kick,48,48);}c.restore();return;}let gold='#daa348',violet=i===currentSeat()?'#2671a8':'#7436b4';ellipse(0,0,37,31,'#19132a');ellipse(0,0,32,27,gold);ellipse(0,0,26,22,violet);c.rotate(a.angle+Math.PI/2);poly([[-12,3],[-52,-15],[-40,17],[-20,20]],violet,gold);poly([[12,3],[52,-15],[40,17],[20,20]],violet,gold);let g=c.createLinearGradient(-14,0,14,0);g.addColorStop(0,'#7f501e');g.addColorStop(.48,'#ffe3a0');g.addColorStop(1,'#966029');poly([[-14,3],[-16,-45],[16,-45],[14,3]],g,'#ffdf91');ellipse(0,0,17,16,'#112b26');ellipse(0,0,12,11,grad(0,0,13,[[0,'#d5ffd2'],[.4,'#68c981'],[1,'#173c30']]));c.restore()}
function character(x,y,cat){c.save();c.translate(x,y);c.globalAlpha*=.9;c.fillStyle=grad(0,0,47,[[0,cat?'#bba45255':'#65bd6655'],[1,'#0000']]);c.fillRect(-50,-50,100,100);let swing=Math.sin(game.time*6)*6;let img=art[cat?'cat':'mummy'];if(cat){c.scale(-1,1);if(GDAnimation.draw(c,animArt.cat,GDAnimation.profiles.cat,characterClock,0,190,0,-12)){c.restore();return;}c.scale(-1,1);}if(!cat&&GDAnimation.draw(c,animArt.mummy,GDAnimation.profiles.mummy,characterClock,0,142,0,-12)){c.restore();return;}if(ready(img)){c.rotate(Math.sin(game.time*3)*.025);sprite(img,cat?100:115,undefined,0,swing*.3);c.restore();return;}if(cat){ellipse(0,15,15,25,'#171522');poly([[-15,-9],[-19,-34],[-3,-17],[6,-17],[20,-34],[16,-9]],'#171522','#d1a355');ellipse(0,-8,18,16,'#171522');ellipse(-6,-10,3,2,'#efce5e');ellipse(6,-10,3,2,'#efce5e');c.fillStyle='#d8aa47';c.fillRect(-13,3,26,5)}else{ellipse(0,-14,18,20,'#d8c7a6');ellipse(0,15,12,21,'#c8b798');c.strokeStyle='#746651';c.lineWidth=2;for(let y=-25;y<32;y+=6){c.beginPath();c.moveTo(-10,y);c.lineTo(11,y+3);c.stroke()}c.fillStyle='#292538';c.fillRect(-11,-17,22,6);ellipse(-5,-14,2,2,'#f4d978');ellipse(5,-14,2,2,'#f4d978')};ellipse(-7+swing,34,5,8,cat?'#171522':'#c8b798');ellipse(7-swing,34,5,8,cat?'#171522':'#c8b798');c.restore()}
// The player's win jumps out of the coins: bigger for bigger wins (in bets), then drifts up.
function popWin(e,u){if(live())return;const px=Math.min(74,30+Math.sqrt(e.show)*1.3),s=u<.14?u/.14*1.25:u<.24?1.25-(u-.14)*2.5:1,y=Math.max(60,e.y-24-u*70);c.save();c.globalAlpha=u>.75?(1-u)/.25:1;c.translate(e.x,y);c.scale(s,s);c.font='900 '+px+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=px/5;c.strokeStyle='#4a1400';c.strokeText('+'+amt(e.points),0,0);const g=c.createLinearGradient(0,-px/2,0,px/2);g.addColorStop(0,'#fffbd0');g.addColorStop(.55,'#ffd23a');g.addColorStop(1,'#ff9a1a');c.fillStyle=g;c.fillText('+'+amt(e.points),0,0);c.restore();}
function effects(){if(window.GDPixi?.active){for(const e of game.effects){if(e.kind!=='burst')continue;const a=e.life/e.max;if(e.show!==undefined){popWin(e,1-a);continue}if(live())continue;c.save();c.globalAlpha=Math.min(1,a*2);c.font='bold 24px system-ui';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#3a1500';c.strokeText('+'+amt(e.points),e.x,e.y-20-(1-a)*40);c.fillStyle='#ffe99a';c.fillText('+'+amt(e.points),e.x,e.y-20-(1-a)*40);c.restore();}return}for(let s of game.shots){c.fillStyle=grad(s.x,s.y,15,[[0,'#fff'],[.3,'#f1ceff'],[1,'#a259ff00']]);c.fillRect(s.x-15,s.y-15,30,30)}for(let e of game.effects){let a=e.life/e.max;c.save();c.globalAlpha=Math.min(1,a*2);if(e.kind==='beam'){const a=game.cannons[e.owner],t=game.fish.find(f=>f.id===e.targetId);let ex=t?t.x:e.ex,ey=t?t.y:e.ey;const dx=ex-a.x,dy=ey-a.y,len=Math.hypot(dx,dy)||1, muzzle=46-GDVisual.recoil(game.time-a.last,a.power),sx=a.x+dx/len*muzzle,sy=a.y+dy/len*muzzle;const paths=GDVisual.lightning(sx,sy,ex,ey,game.time,e.owner);c.globalCompositeOperation='lighter';function trace(points,width,color){c.beginPath();for(let j=0;j<points.length;j++){let p=points[j];j?c.lineTo(...p):c.moveTo(...p)}c.lineWidth=width;c.strokeStyle=color;c.stroke();}trace(paths.core,23,'#7d29d62b');trace(paths.core,11,'#9541ef80');trace(paths.core,5,'#e6a6ff');trace(paths.core,2,'#fff5ff');for(let branch of paths.branches)trace(branch,1.4,'#b29bffb0');for(const [px,py,r] of [[sx,sy,18],[ex,ey,27]]){c.fillStyle=grad(px,py,r,[[0,'#fff'],[.22,'#eed2ff'],[.55,'#b95dff88'],[1,'#9a4fff00']]);c.fillRect(px-r,py-r,r*2,r*2);} }else{let r=e.kind==='burst'?20+(1-a)*110:12+(1-a)*20;c.fillStyle=grad(e.x,e.y,r,[[0,'#fff6d5'],[.35,'#ffcb55aa'],[1,'#ff9e2100']]);c.fillRect(e.x-r,e.y-r,r*2,r*2);if(e.kind==='burst'){for(let j=0;j<12;j++){let t=j*.524,rr=(1-a)*100;ellipse(e.x+Math.cos(t)*rr,e.y+Math.sin(t)*rr,4+3*Math.abs(Math.sin(game.time*15+j)),7,'#f6c24a')};if(!live()){c.font='bold 24px system-ui';c.textAlign='center';c.fillStyle='#ffe99a';c.fillText('+'+amt(e.points),e.x,e.y-20-(1-a)*40)}}}c.restore()}}
// ---- V11 gameplay feel: value plaques, coin flights, BIG WIN, mummy bonus, lock reticle ----
const panelAt=[[105,48],[W-105,48],[105,672],[W-105,672]],coins=[],seenBursts=new Map(),seenLocal=new WeakSet();let bigWin=null,bonusShow=null;
function roundRect(x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function jackpotPlaque(f){// shared gold plaque for each legendary practice target
 const v=Math.round(f.pot||f.points).toLocaleString(),y=f.y+f.size>H-170?f.y-f.size*1.2:f.y+f.size,pulse=calmFX?.matches?1:1+.04*Math.sin(game.time*5);c.save();c.font='900 40px system-ui';const w=Math.max(150,c.measureText(v).width+70),h=56,x=Math.max(w/2+28,Math.min(W-w/2-28,f.x+f.dir*f.size*.35));c.translate(x,Math.max(40,Math.min(H-40,y)));c.scale(pulse,pulse);
 const tip=(d)=>{c.beginPath();c.moveTo(d*w/2,-h/2+6);c.lineTo(d*(w/2+22),0);c.lineTo(d*w/2,h/2-6);c.closePath();c.fill();c.stroke();};
 c.shadowColor='#ffb000';c.shadowBlur=22;c.fillStyle='#2a1706';c.strokeStyle='#ffd56a';c.lineWidth=4;roundRect(-w/2,-h/2,w,h,14);c.fill();c.stroke();c.shadowBlur=0;tip(-1);tip(1);
 c.lineWidth=2;c.strokeStyle='#a86a12';roundRect(-w/2+6,-h/2+6,w-12,h-12,10);c.stroke();
 const g=c.createLinearGradient(0,-18,0,18);g.addColorStop(0,'#fff6c0');g.addColorStop(.5,'#ffd24a');g.addColorStop(1,'#b8740a');c.textAlign='center';c.textBaseline='middle';c.lineWidth=6;c.strokeStyle='#2a1200';c.strokeText(v,0,2);c.fillStyle=g;c.fillText(v,0,2);c.restore();}
function plaque(f){if(f.monk||f.giant){jackpotPlaque(f);return}const v=(f.pot||f.points).toLocaleString(),y=f.y+f.size*1.35;c.save();c.font='900 17px system-ui';const w=Math.max(70,c.measureText(v).width+30);
 c.shadowColor='#000';c.shadowBlur=8;roundRect(f.x-w/2,y-13,w,26,9);c.fillStyle='#4b1d84e8';c.fill();c.lineWidth=2;c.strokeStyle='#f3cd73';c.stroke();
 c.shadowBlur=0;c.fillStyle='#fff3c4';c.textAlign='center';c.textBaseline='middle';c.fillText(v,f.x,y+1);c.restore();}
function reticle(t){const r=30,spin=game.time*2.2;c.save();c.translate(t.x,t.y);c.strokeStyle='#5dff6a';c.shadowColor='#5dff6a';c.shadowBlur=12;c.lineWidth=3;
 c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();c.rotate(spin);for(let k=0;k<4;k++){c.rotate(Math.PI/2);c.beginPath();c.moveTo(r-9,0);c.lineTo(r+9,0);c.stroke();}
 c.rotate(-spin*2);c.lineWidth=2;c.beginPath();c.arc(0,0,r*.55,.3,Math.PI-.3);c.stroke();c.beginPath();c.arc(0,0,r*.55,Math.PI+.3,-.3);c.stroke();c.restore();}
function spawnCoins(e){if(window.GDPixi?.active)return;const n=Math.min(24,10+Math.round(e.points/35),140-coins.length),[px,py]=panelAt[e.owner]||panelAt[2],now=performance.now();
 for(let k=0;k<n;k++){const a=k/n*Math.PI*2,sp=82+Math.random()*98;coins.push({x0:e.x,y0:e.y,mx:e.x+Math.cos(a)*sp,my:e.y+Math.sin(a)*sp-40,x1:px,y1:py,t0:now+k*9,dur:850+Math.random()*250});}}
function drawCoin(x,y,s,spin){c.save();c.translate(x,y);c.scale(Math.max(.15,Math.abs(Math.cos(spin))),1);const g=c.createRadialGradient(-s*.3,-s*.3,1,0,0,s);g.addColorStop(0,'#fff8c9');g.addColorStop(.45,'#f7c436');g.addColorStop(1,'#a0650a');
 c.fillStyle=g;c.beginPath();c.arc(0,0,s,0,Math.PI*2);c.fill();c.strokeStyle='#7a4a05';c.lineWidth=1.5;c.stroke();c.restore();}
// L8. The same foreground pass sits above WebGL and the classic renderer.
// Everything here samples existing game events. No clocks, bets or targets are changed.
const calmFX = window.matchMedia?.('(prefers-reduced-motion: reduce)');
function entranceScale(t) {
  if (calmFX?.matches) return 1;
  const u = Math.min(1, Math.max(0,t)) - 1;
  return 1 + 2.6*u*u*u + 1.6*u*u;
}
function crest(x,y,r,time,tint) {
  const phase = calmFX?.matches ? 0 : time/1000;
  c.save();
  c.translate(x,y);
  c.fillStyle=grad(0,0,r*1.6,[[0,'#fff8bacc'],[.42,tint+'88'],[1,tint+'00']]);
  c.fillRect(-2*r,-2*r,4*r,4*r);
  c.rotate(phase*.42);
  c.globalCompositeOperation='lighter';
  for(let i=0;i<16;i++){
    c.rotate(Math.PI/8);
    c.strokeStyle=i%2?'#ffdf7877':'#fff8bddd';
    c.lineWidth=i%2?1.5:3;
    c.beginPath();c.arc(0,0,r,0,.31);c.stroke();
    poly([[r*.92,0],[r*1.09,-4],[r*1.36,0],[r*1.09,4]],'#ffde8dc9');
    const d=r*(1.1+((phase*.54+i*.37)%1)*.45);
    const h=4+3*Math.cos(i+phase*4);
    poly([[d-h,0],[d-1,-1],[d,-h*1.55],[d+1,-1],[d+h,0],[d+1,1],[d,h*1.55],[d-1,1]],'#fff7c9');
  }
  c.restore();
}
function popArt(img,x,y,w,h,t,time,color) {
  if(!ready(img))return;
  const k=Math.min(w/img.naturalWidth,h/img.naturalHeight);
  const scale=entranceScale(t/.13);
  c.save();
  c.translate(x,y+(1-scale)*48+(calmFX?.matches?0:Math.sin(time/240)*5));
  c.scale(scale,scale);
  if(img===art.edragon&&!calmFX?.matches){
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=.69;
    for(const side of [-1,1])fork(0,0,side*w*.76,h*.27*Math.sin(time/250+side),time/1000,side,'#49cfff');
    c.restore();
  }
  crest(0,0,Math.min(w*.47,h*.55),time,color);
  c.shadowBlur=14;c.shadowColor='#120422';
  sprite(img,img.naturalWidth*k,img.naturalHeight*k);
  c.restore();
}
// Foreground weather is derived from visible actors, never from a timer that awards points.
const atmosphere={level:0,last:null,key:'',ink:'#ffbb4e'};
function skyEdges(now) {
  const s=atmosphere, actor=game.fish.find(f=>f.giant||f.monk);
  const dt=s.last===null?0:Math.max(0,Math.min(100,now-s.last));
  s.last=now;
  if(actor){
    s.key=fishArt[actor.name];
    s.ink=bossLook(actor.name).ink;
  }
  s.level=Math.max(0,Math.min(1,s.level+dt*(actor?1/850:-1/1350)));
  if(!s.level)return;
  const ease=s.level*s.level*(3-2*s.level);
  c.save();
  c.globalAlpha=ease;
  const edge=c.createLinearGradient(0,0,0,H);
  for(const [stop,alpha] of [[0,'77'],[.22,'00'],[.78,'00'],[1,'65']])
    edge.addColorStop(stop,s.ink+alpha);
  c.fillStyle=edge;c.fillRect(0,0,W,H);
  if(!calmFX?.matches){
    c.globalCompositeOperation='lighter';
    for(let i=0;i<32;i++){
      const u=(i*.618+now*(.00022+(i%4)*.000035))%1;
      const x=(i*317+now*.036)%(W+50)-25,y=(i%2?H:0)+(i%2?-1:1)*u*165;
      c.globalAlpha=ease*Math.sin(Math.PI*u)*.72;
      ellipse(x,y,1+i%3,1+i%3,i%3?s.ink:'#fff2a1');
    }
  }
  c.restore();
}
function fork(x,y,u,v,time,seed,ink) {
  const bolt=GDVisual.lightning(x,y,u,v,time*.32,seed);
  c.beginPath();
  for(const points of [bolt.core,...bolt.branches]){
    c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  }
  c.lineJoin='round';c.strokeStyle=ink+'66';c.lineWidth=9;c.stroke();
  c.strokeStyle=ink;c.lineWidth=3.5;c.stroke();
  c.strokeStyle='#e6ffff';c.lineWidth=1.4;c.stroke();
}
function breach(event,t,now) {
  if(calmFX?.matches||t>=.74)return;
  const f=game.fish.find(a=>a.id===event.id);
  if(!f)return;
  const age=t/.74,r=Math.min(185,f.size*.74),ink=event.ink;
  c.save();
  c.translate(f.x,f.y);
  c.globalCompositeOperation='lighter';
  c.globalAlpha=Math.min(1,age*9)*(1-age);
  if(event.key==='edragon'){
    for(const side of [-1,1])fork(side*r*.48,0,side*r*1.68,r*Math.sin(t*16+side),now/1000,side,ink);
  }
  for(let k=0;k<2;k++){
    const u=(age*1.4+k*.5)%1;
    c.strokeStyle=ink;c.lineWidth=5-4*u;
    c.globalAlpha=(1-age)*Math.sin(u*Math.PI)*.78;
    c.beginPath();c.ellipse(0,0,r*(.8+u),r*(.42+u*.76),-.14,0,2*Math.PI);c.stroke();
  }
  for(let i=0;i<22;i++){
    const a=i*2.4, v=(age*1.55+i*.19)%1, d=r*(.48+v*(1.1+i%3*.3));
    c.globalAlpha=Math.sin(Math.PI*v)*(1-age);
    c.save();c.rotate(a);
    poly([[d,0],[d+15,3],[d+28,0],[d+15,-3]],i%3?ink:'#fffac7');
    c.restore();
  }
  c.restore();
}
// A bounded silk banner keeps both sides of the playfield readable.
function silk(result,slide) {
  const col=result.col||['#de4835','#9b1010','#5c0606'];
  const half=result.title?335:505, h=59;
  const metal=c.createLinearGradient(0,-75,0,75);
  ['#924715','#fffec7','#ffc041','#ad5815','#ffed92'].forEach((s,i)=>metal.addColorStop(i/4,s));
  const silk=c.createLinearGradient(0,-h,0,h);
  [col[0],col[1],col[2],col[1]].forEach((s,i)=>silk.addColorStop(i/3,s));
  c.save();
  c.scale(calmFX?.matches?1:entranceScale(slide),1);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    poly([[half-70,-27],[half+93,-40],[half+62,6],[half+96,55],[half-80,65]],col[2],metal);
    poly([[half-54,28],[half+10,41],[half-80,65]],'#190d27');
    c.restore();
  }
  const border=[[-half+26,-h],[half-26,-h],[half,0],[half-26,h],[-half+26,h],[-half,0]];
  c.lineWidth=7;c.strokeStyle=metal;
  poly(border,silk);c.stroke();
  c.save();c.scale(.976,.89);poly(border,'#0000','#ffee9266');c.restore();
  for(const side of [-1,1]){
    c.save();c.translate(side*(half-38),0);
    poly([[-17,0],[0,-28],[17,0],[0,28]],metal);
    poly([[-10,0],[0,-19],[10,0],[0,19]],col[0]);
    poly([[-10,0],[0,-19],[0,3]],'#fffad9');
    c.restore();
  }
  c.font='900 74px system-ui';
  const title=result.title||'TREASURE';
  const fit=Math.min(1,(half*2-132)/(c.measureText(title)?.width||1));
  c.scale(fit,fit);
  banner(title,-2,74,'#fffbd1','#ffb015','#410d03');
  c.restore();
}

// Shared jackpot and catch 3D pass. Reuse one transparent surface and two immutable meshes.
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
function mintFlight(i,t){
  const age=t-i*.054;
  if(age<0)return;
  const u=(age%1.74)/1.74,dir=i%2?1:-1,paper=i%4===0;
  const z=40+u*(110+(i*97)%240);
  const x=-70+dir*(245+(i*137)%392)*u;
  const y=-215-(160+i%5*56)*u+1020*u*u;
  const size=(paper?40:21)*Math.min(1,u*13,(1-u)*6);
  return [x,y,z,size, .49*Math.sin(i+u*10),i*.8+u*(paper?6:15),i+u*10,Number(paper)];
}
// Use the jackpot's lit, beveled coin mesh for all confirmed catches.
// Compensate for depth so a burst starts exactly at its target on wide tables.
function catchFlight(e,i,u,width){
  const a=i*2.399963+e.x*.013;
  const radius=(80+(i*47)%116)*(e.big?1.38:1);
  const spread=1-Math.pow(1-u,3);
  const z=25+Math.sin(Math.PI*u)*(110+(i*73)%196);
  const inv=1-z/1000;
  const x=e.x-width/2+Math.cos(a)*radius*spread;
  const y=e.y-360+Math.sin(a)*radius*.71*spread-270*u+485*u*u;
  const size=(e.big?23:16)*Math.min(1,.24+u*10,(1-u)*5);
  return [x*inv,y*inv,z,size,.5*Math.sin(i+u*7),i*.84+u*13,a+u*6,0];
}
const catches3D=[];
function addCatch(e,now,big){
  if(calmFX?.matches||!Number.isFinite(e.x)||!Number.isFinite(e.y))return;
  if(catches3D.length>=36)catches3D.shift();
  catches3D.push({x:e.x,y:e.y,start:now,big,count:big?26:12});
}
function drawCatches(now){
  if(!catches3D.length)return;
  if(calmFX?.matches){catches3D.length=0;return}
  const poses=[];
  for(let j=catches3D.length-1;j>=0;j--){
    const e=catches3D[j];
    e.u=(now-e.start)/(e.big?1100:810);
    if(e.u>=1)catches3D.splice(j,1);
  }
  // Round robin keeps simultaneous sweep targets visible within one draw budget.
  for(let i=0;i<26&&poses.length<48;i++){
    for(let j=catches3D.length-1;j>=0&&poses.length<48;j--){
      const e=catches3D[j];
      if(i<e.count)poses.push(catchFlight(e,i,e.u,W));
    }
  }
  if(poses.length)throwGold(c,0,poses);
}
function makeMint(){
  const surface=document.createElement('canvas');
  surface.width=Math.max(1280,W);surface.height=720;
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
  return (ctx,t,poses)=>{
    if(gl.isContextLost())return false;
    const width=poses?W:1280;
    gl.viewport(0,0,width,720);
    gl.uniform1f(halfWidth,width/2);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(let k=0;k<(poses?1:2);k++){
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh[k].buffer);
      loc.forEach((l,j)=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,12*j)});
      for(let i=0;i<(poses?poses.length:36);i++){
        const p=poses?poses[i]:mintFlight(i,t);if(!p||p[7]!==k)continue;
        gl.uniform4f(pose,p[0],p[1],p[2],p[3]);gl.uniform4f(spin,p[4],p[5],p[6],p[7]);
        gl.drawArrays(gl.TRIANGLES,0,mesh[k].count);
      }
    }
    ctx.drawImage(surface,0,0,width,720,poses?0:-640,poses?0:-299,width,720);
    return true;
  };
}
let mintPass;
function throwGold(ctx,t,poses){
  try{
    if(mintPass===undefined)mintPass=makeMint();
    return mintPass&&mintPass(ctx,t,poses);
  }catch{mintPass=null;return false}
}

// Shared by practice jackpot scenes and the confirmed CashWorld table overlay.
// Coordinates below are in the original portrait's 400 × 398 design space.
function jackpotPortrait(ctx,img,seconds,reduced=false){
  if(!ready(img))return;
  const t=reduced?2.1:seconds;
  const beat=t*1.6, wave=Math.sin(beat*2*Math.PI);
  const rise=Math.min(1,t*3.6), scale=reduced?1:1-(1-rise)**3+.07*Math.sin(Math.PI*rise);
  ctx.save();ctx.scale(scale,scale);
  const halo=ctx.createRadialGradient(0,0,10,0,0,320);
  halo.addColorStop(0,'#fffbd0');halo.addColorStop(.44,'#ffb31699');halo.addColorStop(1,'#ff730000');
  ctx.fillStyle=halo;ctx.fillRect(-320,-320,640,640);
  ctx.save();ctx.rotate(t*.25);
  for(let i=0;i<18;i++){
    ctx.rotate(Math.PI/9);ctx.fillStyle='#ffc54233';
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(340,-24);ctx.lineTo(340,24);ctx.fill();
  }
  ctx.restore();
  const tilt=reduced?0:wave*.29;
  ctx.save();ctx.translate(-200,-192+wave*5);
  // Separate the wrist at the bracelet. The sleeve stays beneath the pivot.
  ctx.save();ctx.beginPath();ctx.rect(0,0,400,398);ctx.rect(92,0,73,56);ctx.clip('evenodd');
  ctx.drawImage(img,0,0,400,398);ctx.restore();
  ctx.save();ctx.translate(130,56);ctx.rotate(tilt);
  ctx.beginPath();ctx.rect(-38,-56,73,62);ctx.clip();ctx.drawImage(img,-130,-56,400,398);ctx.restore();
  ctx.restore();
  if(reduced||!throwGold(ctx,t))for(let i=0;i<30;i++){
    const flight=beat-i*.067;
    if(flight<0)continue;
    const u=(flight%2)/2, dir=i%2?1:-1;
    const x=-70+dir*(300+(i*73)%330)*u;
    const y=-158-(350+(i%5)*80)*u+1040*u*u;
    ctx.save();ctx.translate(x,y);ctx.rotate(4*u*dir+i);
    ctx.globalAlpha*=Math.min(1,u*12,(1-u)*5);
    if(i%3===0){
      ctx.scale(1,.42+.58*Math.abs(Math.cos(u*11+i)));
      ctx.fillStyle='#144e35';ctx.fillRect(-30,-15,60,30);
      ctx.fillStyle='#91efa0';ctx.fillRect(-28,-13,56,26);
      ctx.strokeStyle='#298356';ctx.lineWidth=2;ctx.strokeRect(-24,-10,48,20);
      ctx.fillStyle='#18653c';ctx.font='bold 18px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('$',0,1);
    }else{
      ctx.scale(.24+.76*Math.abs(Math.sin(13*u+i)),1);
      for(const [r,col] of [[14,'#ae5000'],[12,'#fff2a3'],[10,'#ffae08'],[7,'#ffdf49']]){
        ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fillStyle=col;ctx.fill();
      }
      ctx.fillStyle='#ae5900';ctx.fillRect(-3,-3,6,6);
    }
    ctx.restore();
  }
  for(const [x,y,i] of [[-90,-60,0],[104,-43,1],[80,65,2],[-151,107,3],[131,-103,4]]){
    const r=3+16*Math.pow(.5+.5*Math.sin(t*6+i*5),4);
    ctx.save();ctx.translate(x,y);ctx.rotate(t*.8);
    ctx.fillStyle='#fffde1';ctx.shadowColor='#fff169';ctx.shadowBlur=10;
    ctx.beginPath();for(let k=0;k<8;k++){let a=k*Math.PI/4,d=k%2?r*.16:r;ctx.lineTo(d*Math.cos(a),d*Math.sin(a))}ctx.fill();ctx.restore();
  }
  ctx.restore();
}
window.GDJackpotArt=function(host){
  const canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=720;canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none';
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  host.prepend(canvas);
  const start=performance.now();
  function paint(now){
    if(!host.isConnected)return;
    ctx.clearRect(0,0,1280,720);ctx.save();ctx.translate(640,299);
    jackpotPortrait(ctx,art.monkGoldBig,(now-start)/1000,calmFX?.matches);
    ctx.restore();
    if(now-start<5000&&(!calmFX?.matches||!ready(art.monkGoldBig)))requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
};

function arrivalCard(event,t,now) {
  const ink=event.ink, p=entranceScale(t/.16);
  c.save();
  c.translate(CX+(calmFX?.matches?0:420*(1-p)),160);
  c.globalAlpha=Math.min(1,t/.07,(1-t)/.16);
  const shape=[[-235,-46],[229,-46],[270,0],[229,46],[-235,46]];
  const metal=c.createLinearGradient(0,-46,0,46);
  ['#ffb736','#fff9be','#b46314','#ffcf5e'].forEach((v,i)=>metal.addColorStop(i/3,v));
  poly(shape,metal);
  poly([[-235,-42],[227,-42],[264,0],[227,42],[-235,42]],'#160c31');
  poly([[219,-35],[250,0],[219,35],[237,0]],ink);
  popArt(art[event.key],-198,0,218,148,t,now,ink);
  c.translate(58,0);
  c.textAlign='center';c.textBaseline='middle';
  
  c.font='900 31px system-ui';c.fillStyle='#fff2bc';c.fillText("FORTUNE ARRIVAL",0,0,308);
  c.restore();
}
function noteArrivals(now) {
  for(const id of seenGiants)if(!game.fish.some(f=>f.id===id))seenGiants.delete(id);
  for(const f of game.fish){
    if(!(f.giant||f.monk)||seenGiants.has(f.id))continue;
    seenGiants.add(f.id);
    const {key,ink}=bossLook(f.name);
    giantWarn={id:f.id,t0:now,key,ink};
  }
}
function freshEffect(e,key,expires){
  if(!window.GDOnline?.active){
    if(seenLocal.has(e))return false;
    seenLocal.add(e);
    return true;
  }
  // Multiplayer snapshots rebuild effects as new objects.
  if(seenBursts.has(key))return false;
  seenBursts.set(key,expires);
  return true;
}
function overlays(){if(window.GDFront?.active)catches3D.length=0;const now=performance.now(),me=currentSeat();features(now);skyEdges(now);
 if(giantWarn)breach(giantWarn,(now-giantWarn.t0)/2600,now);
 if(!live())for(const f of game.fish)if(f.special)plaque(f);
 if(lock){const t=target();if(t&&t.id!==undefined)reticle(t);else if(t){c.save();c.strokeStyle='#88dfff';c.lineWidth=2;c.beginPath();c.arc(t.x,t.y,26,0,Math.PI*2);c.stroke();c.restore();}}
 // new kills -> coin flights (and a BIG WIN / bonus banner for the player's own catches)
 for(const e of game.effects){if(e.kind!=='burst'&&e.kind!=='bonus')continue;const key=e.kind+':'+Math.round(e.x)+':'+Math.round(e.y)+':'+e.points+':'+e.owner;if(!freshEffect(e,key,now+4000))continue;
  if(e.kind==='burst'&&e.owner!==undefined){
    spawnCoins(e);
    addCatch(e,now,e.big??((e.show??e.points)>=150));
  }
  if(e.kind==='bonus'&&monkShow&&e.owner!==currentSeat()){}else if(e.kind==='bonus')bonusShow={t0:now,mult:e.mult,points:e.points,mine:e.owner===me};
  else if(!newShow()&&e.owner===me&&(e.show??e.points)>=150&&!(bonusShow&&now-bonusShow.t0<3300)&&!game.effects.some(x=>(x.kind==='giant'||x.kind==='treasure'||x.kind==='monk')&&Math.abs(x.x-e.x)<1&&Math.abs(x.y-e.y)<1))bigWin={t0:now,points:e.points};}
 for(const [k,exp] of seenBursts)if(exp<now)seenBursts.delete(k);
 for(let k=coins.length-1;k>=0;k--){const p=coins[k],t=(now-p.t0)/p.dur;if(t<0)continue;if(t>=1){coins.splice(k,1);continue;}
  const out=t<.3,u=out?1-(1-t/.3)**2:((t-.3)/.7)**2;
  const x=out?p.x0+(p.mx-p.x0)*u:p.mx+(p.x1-p.mx)*u;
  const y=out?p.y0+(p.my-p.y0)*u:p.my+(p.y1-p.my)*u;
  drawCoin(x,y,13-t*5,now/90+k);}
 if(sweepShow){const t=(now-sweepShow.t0)/2200,e=sweepShow.e;if(t>=1)sweepShow=null;else{const reach=Math.min(e.targets.length,Math.floor(t/.5*e.targets.length)+1);c.save();c.globalCompositeOperation='lighter';
  for(let k=0;k<reach;k++){const p=e.targets[k],a=Math.max(0,1-t);c.strokeStyle='rgba(255,210,90,'+(.85*a)+')';c.lineWidth=18;c.shadowColor='#ffb300';c.shadowBlur=30;c.beginPath();c.moveTo(e.x,e.y);c.lineTo(p.x,p.y);c.stroke();c.strokeStyle='rgba(255,255,240,'+a+')';c.lineWidth=5;c.stroke();}
  c.restore();c.save();c.globalAlpha=t>.85?(1-t)/.15:1;for(let k=0;k<reach;k++){const p=e.targets[k],rise=(t-k*.5/e.targets.length)*60;c.save();c.translate(p.x,p.y-20-rise);banner(String(p.points),0,30,'#fff6b0','#ffb000','#5a1500');c.restore();}
  const [px,py]=panelAt[e.owner]||panelAt[2],bx=Math.min(W-170,Math.max(170,px+(px<W/2?160:-160))),by=py<H/2?py+70:py-80;c.translate(bx,by);banner('LASER BEAM',-16,30,'#ffe9f5','#ff7ad1','#4a0a3a');banner('WON '+Math.round(e.points*Math.min(1,t/.6)).toLocaleString(),20,34,'#fff6b0','#ffb000','#5a1500');c.restore();}}
 if(flood){const t=(now-flood.t0)/2600;if(t>=1)flood=null;else{c.save();c.globalAlpha=t>.8?(1-t)/.2:1;for(const p of floodCoins){const y=-40+((t*1.6+p.d)%1)*(H+80);drawCoin(p.x,y,p.s,now/80+p.x);}c.restore();}}
 // Keep one central reveal. A new personal result takes precedence over a spectator event.
 const within=(v,ms)=>v && now-v.t0<ms ? v : null;
 monkShow=within(monkShow,5500);
 treasureShow=within(treasureShow,3400);
 bonusShow=within(bonusShow,3200);
 bigWin=within(bigWin,2300);
 congrats=within(congrats,2600);
 giantWarn=within(giantWarn,2600);
 let hero=null;
 for(const candidate of [monkShow,treasureShow,bonusShow]){
   if(!candidate)continue;
   if(!hero || (candidate.mine&&!hero.mine) ||
      (candidate.mine===hero.mine && candidate.t0>hero.t0)) hero=candidate;
 }
 if(hero){
   if(hero!==monkShow)monkShow=null;
   if(hero!==treasureShow)treasureShow=null;
   if(hero!==bonusShow)bonusShow=null;
   bigWin=giantWarn=null;
 }
 if(bigWin)giantWarn=null;
 if(giantWarn&&!newShow())arrivalCard(giantWarn,(now-giantWarn.t0)/2600,now);
 if(!hero&&!bigWin&&!giantWarn)drawMissionResult(now);
 drawLegendResult(now);
 if(bigWin){const t=(now-bigWin.t0)/2300;if(t>=1)bigWin=null;else{const pop=t<.15?t/.15:1,val=live()?bigWin.points:Math.round(bigWin.points*Math.min(1,t/.6));c.save();c.globalAlpha=t>.85?(1-t)/.15:1;popArt(art.cat,CX,197,204,164,t,now,"#b178ff");c.translate(CX,318);c.scale(.6+.4*pop,.6+.4*pop);
  c.textAlign='center';c.textBaseline='middle';c.font='900 78px system-ui';c.lineWidth=10;c.strokeStyle='#5a1500';c.strokeText('BIG WIN',0,0);
  const g=c.createLinearGradient(0,-40,0,40);g.addColorStop(0,'#fff6b0');g.addColorStop(.5,'#ffc531');g.addColorStop(1,'#e07b00');c.fillStyle=g;c.shadowColor='#ffb300';c.shadowBlur=25;c.fillText('BIG WIN',0,0);
  c.shadowBlur=0;if(!live()){c.font='900 38px system-ui';c.lineWidth=7;c.strokeText(amt(val),0,62);c.fillStyle='#fff';c.fillText(amt(val),0,62);}c.restore();}}
 const big=!!(giantWarn||bigWin||bonusShow||treasureShow||monkShow),bp=$('bossPanel');if(bp)bp.style.opacity=big?'0':'';$('cinematicLabel').style.visibility=big?'hidden':'';
 if(bonusShow){const t=(now-bonusShow.t0)/3200;if(t>=1)bonusShow=null;else{const fade=t<.08?t/.08:t>.88?(1-t)/.12:1;c.save();c.globalAlpha=fade;
  const g=c.createRadialGradient(CX,330,40,CX,330,520);g.addColorStop(0,'#2a0d4cdd');g.addColorStop(1,'#0a0414aa');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.translate(CX,330);c.rotate(now/900);for(let k=0;k<16;k++){c.rotate(Math.PI/8);c.fillStyle=k%2?'#ffcf4a22':'#ff7ad122';c.beginPath();c.moveTo(0,0);c.lineTo(420,-60);c.lineTo(420,60);c.closePath();c.fill();}c.rotate(-now/900);
  popArt(art.mascot,0,-55,285,240,t,now,"#ffaf25");
  c.textAlign='center';c.textBaseline='middle';c.font='900 46px system-ui';c.lineWidth=8;c.strokeStyle='#3d0a5c';c.strokeText('BONUS',0,-205);c.fillStyle='#ffe27a';c.fillText('BONUS',0,-205);
  const spinning=!live()&&t<.45,shown=spinning?bonusMults[Math.floor(now/70)%bonusMults.length]:bonusShow.mult,pop=spinning||live()?1:1+Math.max(0,.35-(t-.45)*3);
  c.save();c.translate(0,95);c.scale(pop,pop);c.font='900 92px system-ui';c.lineWidth=12;c.strokeStyle='#5a1500';c.strokeText('×'+shown,0,0);const gg=c.createLinearGradient(0,-45,0,45);gg.addColorStop(0,'#fff6b0');gg.addColorStop(1,'#ff9d00');c.fillStyle=gg;c.shadowColor='#ffb300';c.shadowBlur=28;c.fillText('×'+shown,0,0);c.restore();
  if(!spinning&&!live()){const val=Math.round(bonusShow.points*(live()?1:Math.min(1,(t-.45)/.35)));c.font='900 40px system-ui';c.lineWidth=7;c.strokeStyle='#2b0a3d';c.strokeText('+'+amt(val),0,170);c.fillStyle='#fff';c.fillText('+'+amt(val),0,170);}
  if(!bonusShow.mine){c.font='800 18px system-ui';c.fillStyle='#e9dcff';c.fillText('another player unlocked the bonus',0,212);}
  c.restore();}}
 drawCatches(now);
}
const bonusMults=GDEngine.bonusMults||[2,3,4,5];
// ---- Demo loop: open the game with ?demo to replay the feature scenes forever (practice only) ----
const demoMode=/[?&#]demo\b/.test(location.search+location.hash);let demoStep=0;
function demoScene(){if(window.GDFront?.active||window.GDOnline?.active)return;const me=2,step=demoStep++%6;
 const kill=(type,x,y)=>{const f=game.spawn(type,x);f.y=y;let n=0;while(game.fish.includes(f)&&n++<500)game.hit(f,me,2);};
 if(step===0){kill(1,700,300);}                       // laser beam sweep
 else if(step===1){const r=game.spawn(6,760);r.y=330;for(let k=0;k<12;k++)game.hit(r,me,1);setTimeout(()=>{let n=0;while(game.fish.includes(r)&&n++<500)game.hit(r,me,2);},1600);} // value grows, then treasure
 else if(step===2){kill(5,CX,320);}                  // mummy bonus
 else if(step===3){for(let k=0;k<6;k++)setTimeout(()=>kill(3+(k%2)*5,300+k*120,250+(k%3)*110),k*250);} // coin showers + big win
 else if(step===4){if(mission){mission.got=mission.n-1;missionCatch(mission.name);}else{startMission();}}         // mission complete
 else {const g=game.spawn(13+(Math.floor(demoStep/6)%2),-150);g.dir=1;g.x=-150;g.y=330;g.speed=60;setTimeout(()=>{let n=0;while(game.fish.includes(g)&&n++<800)game.hit(g,me,2);},6500);}}   // giant crossing, then caught
function demoStart(){if(!demoMode)return;const tryEnter=()=>{const s=$('startGame');if(window.GDFront?.active&&s&&!s.closest('[hidden]')){s.click();setTimeout(()=>{$('localMode').click();$('practiceId').value='DEMO';$('profileForm').requestSubmit();setTimeout(()=>{const r=document.querySelector('[data-enter="0"]');r&&r.click();},600);},500);}};
 setTimeout(tryEnter,800);setTimeout(()=>{if(!auto){auto=true;toggle('auto',true);}lock=true;toggle('lock',true);},6500);setInterval(demoScene,9000);}
window.addEventListener('load',demoStart);
// ---- Lock-on Setting popup: choose which fish the lock goes after ----
const lockPick=new Set((()=>{try{return JSON.parse(localStorage.getItem('gdLockPick')||'[]')}catch{return []}})());
function buildLockGrid(){const g=$('lockGrid');g.innerHTML='';for(const t of GDEngine.types){if(t.boss)continue;const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',lockPick.has(t.name));
 const img=document.createElement('img');img.alt='';const key=fishArt[t.name],icon=art[key]||animArt[key];
 b.setAttribute('aria-label','Target '+(GDEngine.types.indexOf(t)+1));
 if(art[key]){img.src=icon.src;b.append(img)}
 else if(icon){
   const tile=document.createElement('canvas');tile.width=100;tile.height=68;
   const draw=()=>{const p=GDAnimation.profiles[key],k=Math.min(100/p.width,68/p.height);
     tile.getContext('2d').drawImage(icon,0,0,p.width,p.height,(100-p.width*k)/2,(68-p.height*k)/2,p.width*k,p.height*k)};
   if(ready(icon))draw();else icon.addEventListener('load',draw,{once:true});
   tile.style.maxWidth='100%';b.append(tile);
 }b.onclick=()=>{lockPick.has(t.name)?lockPick.delete(t.name):lockPick.add(t.name);b.setAttribute('aria-pressed',lockPick.has(t.name));};g.append(b);}}
$('lockSettings').onclick=()=>{buildLockGrid();$('lockMenu').hidden=false;held=false};
// ---- Purchase Amount popup. The game never handles payment details: a button only asks the backend hook. ----
function purchaseStatus(t){$('purchaseStatus').textContent=t||''}
$('addFunds').onclick=()=>{purchaseStatus('');$('purchaseMenu').hidden=false;held=false};
$('purchaseClose').onclick=()=>{$('purchaseMenu').hidden=true};
$('purchaseMenu').addEventListener('click',e=>{if(e.target.id==='purchaseMenu')$('purchaseMenu').hidden=true});
for(const b of document.querySelectorAll('#purchaseMenu .buy'))b.onclick=()=>{const cents=Number(b.dataset.amount)*100;ledger.balance+=cents;purchaseStatus('Loaded '+usd(cents)+' (demo).');$('purchaseMenu').hidden=true;say('Loaded '+usd(cents))};
$('lockClear').onclick=()=>{lockPick.clear();buildLockGrid()};
$('lockOk').onclick=()=>{try{localStorage.setItem('gdLockPick',JSON.stringify([...lockPick]))}catch{};$('lockMenu').hidden=true;lockId=null;if(!lock){lock=true;toggle('lock',true);}say(lockPick.size?'Lock-on: '+lockPick.size+' fish types':'Lock-on: nearest fish')};
// ---- Missions: catch the target before the timer ends ----
const missions=[{name:'Koi',n:3,reward:120},{name:'Golden shark',n:1,reward:600},{name:'Cyan school fish',n:5,reward:200},{name:'Azure ray',n:1,reward:300},{name:'Jade turtle',n:2,reward:260},{name:'Red guardian',n:1,reward:500}];
let mission=null,missionIdx=0,congrats=null;
function startMission(){const m=missions[missionIdx++%missions.length];mission={...m,got:0,ends:performance.now()+120000};$('mission').hidden=false;renderMission();}
function renderMission(){if(!mission)return;const icon=document.createElement('img');icon.src=art[fishArt[mission.name]].src;icon.alt='Target';icon.style.cssText='width:42px;height:26px;object-fit:contain;vertical-align:middle';$('missionText').replaceChildren('Catch ',icon,' '+mission.got+'/'+mission.n);const s=Math.max(0,Math.ceil((mission.ends-performance.now())/1000));$('missionTime').textContent='Ends in '+String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')+' · reward '+mission.reward;}
function missionCatch(name){if(!mission||name!==mission.name)return;mission.got++;if(mission.got>=mission.n){const online=window.GDOnline?.active;if(!online){game.score[2]+=mission.reward;ledgerReward(mission.reward);}congrats={t0:performance.now(),text:online?'Mission complete':'+'+mission.reward+' practice points'};mission=null;$('mission').hidden=true;setTimeout(startMission,6000);}else renderMission();}
setInterval(()=>{if(window.GDFront?.active)return;if(!mission&&!congrats)startMission();else if(mission){if(performance.now()>mission.ends){mission=null;$('mission').hidden=true;say('Mission ended · new one soon');setTimeout(startMission,4000);}else renderMission();}},1000);
// ---- big feature banners: laser beam tally, treasure ribbon, coin flood, congratulations ----
let sweepShow=null,treasureShow=null,flood=null,giantWarn=null,monkShow=null;const seenGiants=new Set();const floodCoins=Array.from({length:90},(_,k)=>({x:(k*137)%W,d:(k*53)%100/100,s:7+(k%5)*2}));
function banner(text,y,size,fill1,fill2,stroke){c.font='900 '+size+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.lineWidth=Math.max(6,size/8);c.strokeStyle=stroke;c.strokeText(text,0,y);const g=c.createLinearGradient(0,y-size/2,0,y+size/2);g.addColorStop(0,fill1);g.addColorStop(1,fill2);c.fillStyle=g;c.fillText(text,0,y);}
function features(now){const me=currentSeat();
 for(const e of game.effects){if(e.kind!=='sweep'&&e.kind!=='treasure'&&e.kind!=='giant'&&e.kind!=='monk')continue;const key=e.kind+':'+e.owner+':'+e.points+':'+Math.round(e.x);if(!freshEffect(e,key,now+e.max*1000+3000))continue;
  if(newShow())continue;if(e.kind==='sweep')sweepShow={t0:now,e};else if(e.kind==='monk')monkShow={t0:now,e,mine:e.owner===me};else if(monkShow&&e.owner!==me)continue;else if(e.kind==='giant'){const look=bossLook(e.name);treasureShow={t0:now,mult:e.mult,points:e.points,mine:e.owner===me,title:live()?'BIG CATCH':'JACKPOT',img:art[look.key],col:look.col,imgH:look.imgH,bossKey:look.key};}else treasureShow={t0:now,mult:e.mult,points:e.points,mine:e.owner===me};
  if(e.owner===me&&(e.points>=800||e.kind==='giant'||e.kind==='monk'))flood={t0:now};}
 noteArrivals(now);
}
function drawLegendResult(now){
 if(monkShow){const t=(now-monkShow.t0)/5500,e=monkShow.e;if(t>=1)monkShow=null;else{const fade=t>.9?(1-t)/.1:Math.min(1,t/.06),cx=CX,cy=330,ease=x=>x<0?0:x>1?1:1-Math.pow(1-x,3);c.save();c.globalAlpha=fade;
  c.fillStyle='rgba(8,3,20,.55)';c.fillRect(0,0,W,H);
  c.save();c.translate(cx,cy);c.rotate(now/1600);c.globalCompositeOperation='lighter';for(let k=0;k<16;k++){c.rotate(Math.PI/8);const g=c.createLinearGradient(0,0,0,-420);g.addColorStop(0,'rgba(255,214,90,.55)');g.addColorStop(1,'rgba(255,214,90,0)');c.fillStyle=g;c.beginPath();c.moveTo(-18,0);c.lineTo(-60,-420);c.lineTo(60,-420);c.lineTo(18,0);c.fill();}
  const glow=c.createRadialGradient(0,0,10,0,0,230);glow.addColorStop(0,'rgba(255,240,170,.9)');glow.addColorStop(1,'rgba(255,190,40,0)');c.fillStyle=glow;c.beginPath();c.arc(0,0,230,0,7);c.fill();c.restore();
  let got=e.base,landed=0;e.targets.forEach((p,k)=>{const s0=.14+k*.045,u=(t-s0)/.12;if(u<0){return}if(u>=1){got+=p.points;landed++;return}const v=ease(u),x=p.x+(cx-p.x)*v,y=p.y+(cy-p.y)*v-Math.sin(v*Math.PI)*90;const im=art[fishArt[p.name]];c.save();c.translate(x,y);c.globalCompositeOperation='lighter';c.fillStyle='rgba(255,215,90,.8)';c.beginPath();c.arc(0,0,22*(1-v*.5),0,7);c.fill();c.globalCompositeOperation='source-over';if(im&&im.complete&&im.naturalWidth){const w=70*(1-v*.6),h=w*im.naturalHeight/im.naturalWidth;c.drawImage(im,-w/2,-h/2,w,h);}c.restore();});
  if(!live()&&ready(art.monkGoldBig)){
    c.save();c.translate(cx,cy);c.scale(.79,.79);jackpotPortrait(c,art.monkGoldBig,t*5.5,calmFX?.matches);c.restore();
  }else{
  const m=/golden/i.test(e.name||'')?art.monkGoldBig:art.monkBig,grow=ease(t/.09),mx=e.x+(cx-e.x)*grow,my=e.y+(cy-e.y)*grow,pulse=1+.05*Math.sin(now/110)+(landed?.04*Math.max(0,Math.sin(now/60)):0);if(m&&m.complete&&m.naturalWidth){const h=(135+200*grow)*pulse,w=h*m.naturalWidth/m.naturalHeight;c.drawImage(m,mx-w/2,my-h/2+Math.sin(now/260)*6,w,h);}
  }
  c.save();c.translate(cx,118);c.rotate(-.03);banner(live()?'BIG CATCH':'JACKPOT',0,64,'#fff6b0','#ffb000','#5a1500');c.restore();
  const total=live()?e.points:t<.86?got:e.points;
  c.save();c.translate(cx,520);if(live())c.translate(-150,0);else{roundRect(-210,-38,300,76,20);const pg=c.createLinearGradient(0,-38,0,38);pg.addColorStop(0,'#3a1c06');pg.addColorStop(1,'#140700');c.fillStyle=pg;c.fill();c.lineWidth=4;c.strokeStyle='#ffd56a';c.stroke();c.textAlign='center';c.textBaseline='middle';c.font='900 44px system-ui';c.lineWidth=6;c.strokeStyle='#000';const txt=amt(total);c.strokeText(txt,-60,2,274);c.fillStyle='#fff3b0';c.fillText(txt,-60,2,274);}
  c.translate(150,0);roundRect(-58,-38,116,76,20);c.fillStyle='#8c1010';c.fill();c.strokeStyle='#ffd56a';c.lineWidth=4;c.stroke();banner('×'+e.mult,2,46,'#fff6b0','#ffb000','#5a1500');c.restore();
  if(!monkShow.mine){c.font='800 20px system-ui';c.textAlign='center';c.fillStyle='#ffe9b0';c.fillText('another player made the catch',cx,585);}
  c.restore();}}




 if(treasureShow){const t=(now-treasureShow.t0)/3400;if(t>=1)treasureShow=null;else{const slide=t<.12?t/.12:1,fade=t>.88?(1-t)/.12:1;c.save();c.globalAlpha=fade;c.fillStyle='#09032880';c.fillRect(0,0,W,H);
  c.translate(CX,361);
  if(treasureShow.title==='JACKPOT'&&ready(art.monkGoldBig)){
    c.save();c.translate(0,-169);c.scale(.69,.69);jackpotPortrait(c,art.monkGoldBig,t*3.4,calmFX?.matches);c.restore();
    if(treasureShow.img&&ready(treasureShow.img))popArt(treasureShow.img,-245,-164,190,140,t,now,treasureShow.col?.[0]||'#ff9e27');
  }else popArt(treasureShow.img||art.mascot,0,-164,470,244,t,now,treasureShow.col?.[0]||'#ff9e27');
  c.rotate(-.065);
  silk(treasureShow,slide);
  c.rotate(.065);
  c.save();c.translate(0,112);roundRect(-110,-30,220,60,16);c.fillStyle='#2b0a3dee';c.fill();c.lineWidth=3;c.strokeStyle='#f3cd73';c.stroke();banner('×'+treasureShow.mult,0,46,'#fff6b0','#ffb000','#5a1500');c.restore();
  if(!live()){const val=Math.round(treasureShow.points*Math.min(1,Math.max(0,(t-.2)/.5)));c.save();c.translate(0,180);roundRect(-150,-26,300,52,14);c.fillStyle='#120a22ee';c.fill();c.strokeStyle='#d8b15e';c.lineWidth=2;c.stroke();banner(amt(val),0,38,'#fff','#ffe07a','#2b0a3d');c.restore();}
  if(!treasureShow.mine){c.font='800 18px system-ui';c.fillStyle='#e9dcff';c.textAlign='center';c.fillText(treasureShow.title?'another player caught it':'another player opened the treasure',0,222);}c.restore();}}
}
function drawMissionResult(now){
 if(congrats){const t=(now-congrats.t0)/2600;if(t>=1)congrats=null;else{const pop=t<.12?.6+.4*t/.12:1;c.save();c.globalAlpha=t>.85?(1-t)/.15:1;c.translate(CX,300);c.scale(pop,pop);roundRect(-260,-70,520,140,20);c.fillStyle='#1d0b33ee';c.fill();c.lineWidth=4;c.strokeStyle='#f3cd73';c.stroke();
  banner('CONGRATULATIONS!',-20,44,'#fff6b0','#ffb000','#5a1500');c.font='800 24px system-ui';c.fillStyle='#bff7c4';c.textAlign='center';c.fillText(congrats.text,0,34);c.restore();}}}
function target(){if(lock){let f=game.fish.find(f=>f.id===lockId);if(f&&lockPick.size&&!lockPick.has(f.name))f=null;if(!f){const pool=lockPick.size?game.fish.filter(x=>lockPick.has(x.name)&&!x.decor):game.fish.filter(x=>!x.decor);f=pool.reduce((a,x)=>!a||Math.hypot(x.x-aim.x,x.y-aim.y)<Math.hypot(a.x-aim.x,a.y-aim.y)?x:a,null);lockId=f?f.id:null}if(f)return f}
 // Mild aim assist inside a small margin around a visible target.
 if(live()){
   let selected=null,closest=Infinity;
   for(const f of game.fish){
     if(f.cwClaimed||f.decor||f.x<0||f.x>W||f.y<0||f.y>H)continue;
     const d=Math.hypot(f.x-aim.x,f.y-aim.y);
     if(d<closest&&d<=Math.min(80,f.size+16)){selected=f;closest=d}
   }
   if(selected)return selected;
 }
 return aim}
function point(ev){if(window.GDMobile)aim=GDMobile.toTable(ev,canvas,W,H);else{let r=canvas.getBoundingClientRect();aim={x:(ev.clientX-r.left)*W/r.width,y:(ev.clientY-r.top)*H/r.height};}if(lock)lockId=(window.CW?.touched?.(aim)||game.nearest(aim.x,aim.y))?.id;}
const roomNames=['SUNKEN TEMPLE','AMETHYST DEPTHS','IMPERIAL RUINS'];let hudRoom=-1;
function hud(){for(let i=0;i<4;i++)$('pow'+i).textContent=game.cannons[i].power;moneyHud();
 if(game.room!==hudRoom){hudRoom=game.room;$('roomBanner').textContent=roomNames[game.room]||'GOLDEN DRAGON';}
 $('bossCount').textContent=caught;}
function currentSeat(){return window.GDOnline?.active?window.GDOnline.seat:2}
function fire(tap){if(!canShoot(tap))return false;let t=target();if(window.GDOnline?.active){const now=performance.now();if(now-(window.GDOnline.lastFire||0)<170){if(tap)pendingTap=Math.min(pendingTap+1,3);return false}window.GDOnline.lastFire=now;window.GDOnline.command('fire',{x:t.x,y:t.y,laser});return true}const ok=game.fire(2,t.x,t.y,laser)!==false;if(!ok&&tap)pendingTap=Math.min(pendingTap+1,3);return ok}
// Tap game: each tap is one shot. Taps that arrive during the gun's reload are queued (up to 3) and fire as soon as it is ready.
function firePending(){if(pendingTap>0&&fire(false))pendingTap--;}
function changePower(delta){if(window.GDOnline?.active)window.GDOnline.command('power',{delta});else game.cannons[2].power=Math.max(1,Math.min(10,game.cannons[2].power+delta));}function toggle(id,v){$(id).setAttribute('aria-pressed',String(v))}function say(s){$('notice').textContent=s;noticeUntil=game.time+2.5}
canvas.addEventListener('pointerdown',e=>{point(e);held=true;canvas.setPointerCapture(e.pointerId);fire(true)});canvas.addEventListener('pointermove',e=>{if(held)point(e)});for(let k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,()=>held=false);
$('auto').onclick=()=>{auto=!auto;toggle('auto',auto)};$('lock').onclick=()=>{lock=!lock;lockId=null;toggle('lock',lock)};$('laser').onclick=()=>{laser=!laser;toggle('laser',laser)};$('freeze').onclick=()=>{if(window.GDOnline?.active)window.GDOnline.command('freeze');else{game.freeze();say('Freeze · 3 seconds')}};$('fire').onclick=()=>fire(true);$('down').onclick=()=>changePower(-1);$('up').onclick=()=>changePower(1);$('rooms').onclick=()=>{$('roomMenu').hidden=false;held=false};$('close').onclick=()=>$('roomMenu').hidden=true;document.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>{game.reset(+b.dataset.room);characterClock=0;lockId=null;$('roomMenu').hidden=true;lastScene='idle';say('Practice table changed')});window.addEventListener('keydown',e=>{if(!window.GDFront?.active&&e.code==='Space'&&e.target===document.body){e.preventDefault();fire()}});
$('audioButton').onclick=()=>{$('audioMenu').hidden=false;held=false};$('audioClose').onclick=()=>{$('audioMenu').hidden=true};$('soundToggle').onclick=async()=>{try{await sound.enable(!sound.enabled);toggle('soundToggle',sound.enabled);$('soundToggle').textContent='Sound: '+(sound.enabled?'ON':'OFF');$('audioStatus').textContent=sound.enabled?'Effects and underwater ambience enabled.':'Sound muted.'}catch(e){$('audioStatus').textContent='Unable to start audio: '+e.message}};for(const [id,k] of [['sfxVolume','effects'],['ambientVolume','ambience'],['musicVolume','music']]){$(id).oninput=()=>sound.volume(k,+$(id).value/100);}$('musicFile').onchange=()=>{const file=$('musicFile').files[0];if(file){sound.loadMusic(file);$('musicToggle').disabled=false;toggle('musicToggle',false);$('audioStatus').textContent='Loaded '+file.name+' — tap Play / pause music.'}};$('musicToggle').onclick=async()=>{try{const playing=await sound.toggleMusic();toggle('musicToggle',playing);$('audioStatus').textContent=playing?'Imported music playing.':'Music paused.'}catch(e){$('audioStatus').textContent='Music could not play: '+e.message}};document.addEventListener('visibilitychange',()=>{if(document.hidden){sound.suspend();held=false;}else sound.resume();});
function loop(now){let dt=(now-last)/1000;last=now;if(!window.GDFront?.active&&$('roomMenu').hidden&&$('audioMenu').hidden&&$('lockMenu').hidden&&$('purchaseMenu').hidden){if(window.GDOnline?.active){let frame=window.GDOnline.frame();if(frame){for(const k of ['room','time','freezeUntil','fish','shots','effects','cannons','score'])game[k]=frame[k];characterClock=frame.characterClock;}firePending();if(auto||held)fire();}else{game.step(dt);if(live())window.GDEvents?.look(game.fish);if(game.time>=game.freezeUntil)characterClock+=Math.max(0,Math.min(dt,.05));firePending();if(auto||held)fire();for(let i of (window.CW?.active?[]:[0,1,3])){let f=game.nearest(game.cannons[i].x,game.cannons[i].y);if(f&&game.time-game.cannons[i].last>.65+i*.14)game.fire(i,f.x,f.y,true)}}}const pixi=!!window.GDPixi?.active,scene=GDCinematic.state(characterClock);if(pixi){c.clearRect(0,0,W,H);GDPixi.render(game,{clock:characterClock,scene,me:currentSeat(),seatVisible:i=>!(live()&&i!==2)&&!(window.GDOnline?.active&&!window.GDOnline.snapshot?.players[i]),recoil:GDVisual.recoil,lightning:GDVisual.lightning});}else{background();for(let f of game.fish)if(!f.giant&&!f.monk&&!f.special)fish(f);}if(scene.stage!==lastScene){if(scene.stage==='transform')sound.event('transform');lastScene=scene.stage;}if(!pixi){if(scene.mummyAlpha>0){c.save();c.globalAlpha=scene.mummyAlpha;character(scene.x,scene.y,false);c.restore();}character(W+100-(characterClock*123)%(W+220),470,true);for(const f of game.fish)if(f.special&&!f.giant&&!f.monk)fish(f);for(const f of game.fish)if(f.giant||f.monk)fish(f);game.cannons.forEach((a,i)=>{if(live()&&i!==2)return;if(window.GDOnline?.active&&!window.GDOnline.snapshot?.players[i])return;cannon(a,i)});}GDCinematic.render(c,scene,game.cannons[2],art.cannon,game.time);if(live())scene.label='';$('cinematicLabel').textContent=scene.label;$('cinematicLabel').classList.toggle('visible',!!scene.label);effects();overlays();if(game.time>noticeUntil)$('notice').textContent='';$('score').textContent=game.score[2];$('bot0').textContent=game.score[0];$('bot1').textContent=game.score[1];$('bot2').textContent=game.score[3];$('grand').textContent=game.score.reduce((a,b)=>a+b,0);$('major').textContent=Math.max(...game.score);$('minor').textContent=game.fish.length;$('level').textContent=game.cannons[currentSeat()].power;hud();$('freeze').disabled=window.GDOnline?.active?(!window.GDOnline.connected||!window.GDOnline.snapshot?.freezeReady):game.time<game.freezeUntil;requestAnimationFrame(loop)}requestAnimationFrame(loop);
// Pixi L0–L7, canvas foreground L8, HTML controls L9. Classic mode uses the same foreground.
if(window.GDPixi)GDPixi.init({W,H,field:canvas,art,animArt,profiles:GDAnimation.profiles,frameAt:GDAnimation.frameAt,fishArt,swim:!!window.CWAuth&&!!window.GDSwim}).catch(()=>false);
