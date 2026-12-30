'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {Engine,types}=require('./engine');
const src=fs.readFileSync(__dirname+'/game.js','utf8');
for(const room of [0,1,2]){
 const g=new Engine(()=>.5);
 g.reset(room);
 for(const [i,t] of types.entries()){
   const f=g.spawn(i,400);
   assert(f.health>=1&&f.health<=(t.giant?16:t.monk?11:t.special?8:4));
   g.effects=[];
   for(let j=1;j<t.hp;j++)g.hit(f,2,1);
   assert(g.fish.includes(f));
   g.hit(f,2,1);
   assert(!g.fish.includes(f));
   assert(g.effects.some(e=>e.kind==='burst'&&e.x===400&&e.y===f.y));
 }
}
const g=new Engine(()=>.3);g.serverSeat=2;
const boss=g.spawn(13,640);
for(let j=0;j<60;j++)g.hit(boss,2,100);
assert.equal(boss.health,boss.hp);assert.equal(g.score[2],0);
assert(!g.effects.some(e=>e.kind==='burst'));
g.award(boss,2,300,3);
const regular=g.spawn(0,920);g.award(regular,2,2);
const wins=g.effects.filter(e=>e.kind==='burst');
assert.deepEqual(wins.map(e=>e.big),[true,false]);
assert.equal(g.score[2],302);
for(const width of [1280,1728]){
 let poses=[];const motion={matches:false};
 const fx=Function('throwGold','W','c','calmFX',src.slice(src.indexOf('function catchFlight'),src.indexOf('function makeMint'))+';return {addCatch,drawCatches}')((c,t,b)=>poses=b,width,{},motion);
 for(const e of wins)fx.addCatch(e,0,e.big);
 fx.drawCatches(0);
 assert.equal(poses.length,38);
 for(const p of poses){
   assert(p.every(Number.isFinite));assert.equal(p[7],0);
   const x=p[0]/(1-p[2]/1000)+width/2;
   assert(wins.some(e=>Math.abs(x-e.x)<.001));
 }
 for(let k=0;k<50;k++)fx.addCatch(wins[0],50,true);
 fx.drawCatches(200);assert.equal(poses.length,48);
 poses=[];fx.drawCatches(1300);assert.equal(poses.length,0);
 motion.matches=true;fx.addCatch(wins[0],1400,true);fx.drawCatches(1500);assert.equal(poses.length,0);
}
console.log('All practice targets in three rooms, server-only awards, overlapping catches, wide screens and burst limits passed');
