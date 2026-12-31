'use strict';
// V11 gameplay feel (from the owner's reference video): curving paths, growing value on
// special fish, mummy bonus multiplier on the golden shark. All server-authoritative.
const assert=require('node:assert/strict');const {Engine,types,bonusMults}=require('./engine.js');
let seq=3;const rnd=()=>((seq=(seq*9301+49297)%233280)/233280);
const g=new Engine(rnd);
// Curving paths: regular fish move vertically by more than the old gentle bob, and stay on the table.
const f=g.fish.find(x=>!x.school&&!x.special);const y0=f.y;let minY=1e9,maxY=-1e9;
for(let i=0;i<200;i++){g.step(.05);if(g.fish.includes(f)){minY=Math.min(minY,f.y);maxY=Math.max(maxY,f.y);}}
assert(maxY-minY>20,'fish curve vertically ('+Math.round(maxY-minY)+' px)');
for(let i=0;i<2000;i++){g.step(.05);for(const x of g.fish)if(!x.school)assert(x.y>60&&x.y<670,'fish stays on table: '+x.y);}
// Special fish carry a value that grows with each hit and is paid on the kill.
const h=new Engine(rnd);const rose=h.spawn(6,640);assert.equal(rose.pot,types[6].points);
for(let k=0;k<5;k++)h.hit(rose,1,1);assert(rose.pot>types[6].points,'value grows: '+rose.pot);
const pot=rose.pot,before=h.score[1];while(h.fish.includes(rose))h.hit(rose,1,1);assert(h.score[1]-before>=pot,'pays the grown value');
// Golden shark: mummy bonus multiplies the payout and emits a bonus event + effect.
const b=new Engine(rnd);let ev=null;b.onEvent=(k,d)=>{if(k==='bonus')ev=d;};const gs=b.spawn(5,640);
const s0=b.score[2];while(b.fish.includes(gs))b.hit(gs,2,3);
assert(ev&&bonusMults.includes(ev.mult)&&ev.mult>1,'bonus multiplier');assert.equal(b.score[2]-s0,ev.points);
assert(b.effects.some(e=>e.kind==='bonus'&&e.mult===ev.mult&&e.owner===2));
assert(b.effects.some(e=>e.kind==='burst'&&e.owner===2&&e.points===ev.points),'burst carries owner and points');
// Regular fish pay their listed points, unchanged.
const c=new Engine(rnd);const koi=c.spawn(0,640);while(c.fish.includes(koi))c.hit(koi,0,1);assert.equal(c.score[0],types[0].points);
// Laser beam: catching the ray sweeps a line of regular fish, all credited to the catcher.
const L=new Engine(rnd);let sw=null;L.onEvent=(k,d)=>{if(k==='sweep')sw=d;};const ray=L.spawn(1,640);const n0=L.fish.length,l0=L.score[3];
while(L.fish.includes(ray))L.hit(ray,3,1);
assert(sw&&sw.count>=2&&sw.count<=1+require('./engine.js').sweepMax,'sweep count '+(sw&&sw.count));
assert.equal(L.score[3]-l0,sw.points,'sweep points go to the catcher');const se=L.effects.find(e=>e.kind==='sweep');assert(se&&se.targets.length===sw.count);
assert(L.fish.length<=n0-sw.count,'swept fish removed');assert(!se.targets.slice(1).some(t=>t.points>=180),'specials are not swept');
// Treasure: the rose guardian pays its grown value times a treasure multiplier.
const T=new Engine(rnd);let tr=null;T.onEvent=(k,d)=>{if(k==='treasure')tr=d;};const rg=T.spawn(6,640);const tp=rg.pot;while(T.fish.includes(rg))T.hit(rg,0,2);
assert(tr&&require('./engine.js').treasureMults.includes(tr.mult),'treasure multiplier');assert.equal(T.score[0],tr.points);assert(T.effects.some(e=>e.kind==='treasure'&&e.mult===tr.mult));
// Reward events carry the fish name (missions use it).
let named=false;const N=new Engine(rnd);N.onEvent=(k,d)=>{if(k==='reward'&&d.name==='Koi')named=true;};const kk=N.spawn(0,640);while(N.fish.includes(kk))N.hit(kk,2,1);assert(named);
console.log('Gameplay checks passed: laser beam swept '+sw.count+' fish for '+sw.points+', treasure x'+tr.mult+', named rewards, curving paths stay on the table, special value grows and pays, golden shark mummy bonus x'+ev.mult+', regular payouts unchanged');
// Giants: the serpent dragon and the phoenix cross the table on a schedule and pay value x a giant multiplier.
{const {Engine:E2,types:T2,giants,giantMults}=require('./engine.js');assert.deepEqual(giants.map(i=>T2[i].name).slice(0,2),['Nile serpent dragon','Electric blue dragon']);
 let q=7;const G=new E2(()=>((q=(q*9301+49297)%233280)/233280));const seen=[];G.onEvent=(k,d)=>{if(k==='entrance'&&d.giant)seen.push(d.name);};
 for(let i=0;i<20*71;i++)G.step(.05);assert.deepEqual(seen,['Nile serpent dragon','Electric blue dragon'],'giants at 30 s and 70 s');
 const d=G.spawn(13,640);let gv=null;G.onEvent=(k,x)=>{if(k==='giant')gv=x;};const s0=G.score[1];let hits=0;while(G.fish.includes(d)&&hits<200){G.hit(d,1,1);hits++;}
 assert.equal(hits,T2[13].hp);assert(gv&&giantMults.includes(gv.mult)&&gv.name==='Nile serpent dragon');assert.equal(G.score[1]-s0,gv.points);
 console.log('Giant checks passed: dragon at 30 s, phoenix at 70 s, '+T2[13].hp+' hits, x'+gv.mult+' = '+gv.points);}
// Lucky monk: arrives at 50 s, then every 45 s; catching him pulls in up to 10 regular fish and pays value x multiplier plus their points.
{const {Engine:E3,types:T3,MONK,monkMults,monkPull}=require('./engine.js');assert.equal(T3[MONK].name,'Lucky monk');
 let q=11;const G=new E3(()=>((q=(q*9301+49297)%233280)/233280));const seen=[];G.onEvent=(k,d)=>{if(k==='entrance'&&d.monk)seen.push(+G.time.toFixed(1));};
 for(let i=0;i<20*96;i++)G.step(.05);assert.equal(seen.length,2);assert(Math.abs(seen[0]-50)<.1&&Math.abs(seen[1]-95)<.15);
 const m=G.spawn(MONK,640);let ev=null;G.onEvent=(k,d)=>{if(k==='monk')ev=d;};const s0=G.score[0],before=G.fish.filter(f=>!f.special).length;let n=0;while(G.fish.includes(m)&&n<300){G.hit(m,0,1);n++;}
 assert.equal(n,T3[MONK].hp);assert(ev&&monkMults.includes(ev.mult));assert.equal(ev.count,Math.min(monkPull,before));assert.equal(G.score[0]-s0,ev.points);
 const eff=G.effects.filter(e=>e.kind==='monk');assert.equal(eff.length,1);assert.equal(eff[0].targets.length,ev.count);
 console.log('Monk checks passed: at 50 s and 95 s, '+n+' hits, x'+ev.mult+', pulled '+ev.count+' fish, total '+ev.points);}
// Handoff batch (28 Dec 2026): gold and red monks alternate, the electric dragon joins the jackpot rotation, clownfish swim in the regular pool.
{const {Engine:E4,types:T4,giants:G4,MONK:M4,GOLD_MONK:GM}=require('./engine.js');assert.deepEqual(G4.map(i=>T4[i].name),['Nile serpent dragon','Golden phoenix','Electric blue dragon','Golden toad']);
 assert.equal(T4[GM].name,'Golden lucky monk');assert(T4[M4].phoenix&&!T4[GM].phoenix);assert(T4.some(t=>t.name==='Clownfish'));
 let q=5;const G=new E4(()=>((q=(q*9301+49297)%233280)/233280));const monks=[],giantsSeen=[];G.onEvent=(k,d)=>{if(k==='entrance'&&d.monk)monks.push(G.fish.filter(f=>f.monk).map(f=>f.name).pop());if(k==='entrance'&&d.giant)giantsSeen.push(d.name);};
 for(let i=0;i<20*141;i++)G.step(.05);assert.deepEqual(monks.slice(0,2),['Lucky monk','Golden lucky monk']);assert.deepEqual(giantsSeen.slice(0,3),['Nile serpent dragon','Golden phoenix','Electric blue dragon']);
 // only the red monk's phoenix extends its hit area
 const gm=G.spawn(GM,640);gm.y=360;gm.dir=1;const before=gm.health;G.shots.push({x:gm.x+gm.size*2.3,y:gm.y-gm.size*.15,vx:0,vy:0,life:1,owner:0,power:1});G.step(.001);assert.equal(gm.health,before,'gold monk has no phoenix hit area');
 console.log('Handoff checks passed: monks alternate red/gold, 3 jackpot giants rotate, clownfish in pool, phoenix hit area only on the red monk');}
