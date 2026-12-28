'use strict';
// V11 bosses: five upright characters from the owner's art, server-authoritative like every fish.
const assert=require('node:assert/strict');const fs=require('node:fs');
const {Engine,types,bosses}=require('./engine.js'),{profiles}=require('./animation.js');
const names=['Silver mummy','Anubis guardian','Cat goddess','Golden falcon','Mummy king'];
assert.deepEqual(bosses.map(i=>types[i].name),names);
for(const i of bosses){const t=types[i];assert(t.boss&&t.special,'boss flag '+t.name);assert(t.points>=300&&t.hp>=20,'boss value '+t.name);}
assert.equal(types[17].points,800);
// Art: every boss has an animation sheet; the pharaoh still exists for the relic cannon.
const art={'Silver mummy':'silvermummy','Anubis guardian':'anubis','Cat goddess':'bastet','Golden falcon':'falcon','Mummy king':'mummyking'};
for(const k of Object.values(art)){assert(profiles[k],'profile '+k);assert(fs.existsSync('assets/animations/'+profiles[k].file));}
assert(fs.existsSync('assets/sprites/pharaoh.png'));
// No boss at the start; first boss arrives at 20 s, then every 24 s, slower than regular fish.
let seq=0;const g=new Engine(()=>((seq=(seq*9301+49297)%233280)/233280));
assert(!g.fish.some(f=>f.boss));let seen=[],events=0;g.onEvent=(k,d)=>{if(k==='entrance'&&d&&d.boss)events++;};
for(let i=0;i<20*20-2;i++)g.step(.05);assert(!g.fish.some(f=>f.boss),'no boss before 20 s');
for(let i=0;i<4;i++)g.step(.05);let b=g.fish.find(f=>f.boss);assert(b,'boss at 20 s');assert.equal(events,1);
assert(b.speed<=(36+55)*.65*.8+1e-9,'boss is slow');
// A boss takes many hits and pays its points to the shooter.
const before=g.score[3];let hits=0;while(g.fish.includes(b)&&hits<100){g.hit(b,3,1);hits++;}
assert.equal(hits,b.hp);assert.equal(g.score[3]-before,b.points);
for(let i=0;i<24*20+4;i++)g.step(.05);assert.equal(events,2,'second boss 24 s later');
console.log('Boss checks passed: 5 bosses, art present, first at 20 s then every 24 s, slow, '+names.length+' boss types, multi-hit, points to shooter');
