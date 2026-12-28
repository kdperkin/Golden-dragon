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
console.log('Gameplay checks passed: curving paths stay on the table, special value grows and pays, golden shark mummy bonus x'+ev.mult+', regular payouts unchanged');
