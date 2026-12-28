'use strict';
// Owner direction (27 Dec 2026): cartoon style. The glowing-eye bosses are removed and a
// googly-eyed cartoon mummy sits at the top of the table with the player's catch count.
const assert=require('node:assert/strict');const fs=require('node:fs');
const {Engine,types,bosses}=require('./engine.js'),{profiles}=require('./animation.js');
assert.equal(bosses.length,0);assert(!types.some(t=>t.boss),'no bosses');
for(const k of ['anubis','bastet','falcon','silvermummy','mummyking'])assert(!profiles[k],'removed '+k);
assert(fs.existsSync('assets/sprites/mascot_mummy.png'),'mascot art');
const html=fs.readFileSync('index.html','utf8');assert(html.includes('assets/sprites/mascot_mummy_anim.webp'));assert(fs.existsSync('assets/sprites/mascot_mummy_anim.webp'));assert(html.includes('id="bossCount"'));
let seq=1;const g=new Engine(()=>((seq=(seq*9301+49297)%233280)/233280));for(let i=0;i<60*20;i++)g.step(.05);
assert(!g.fish.some(f=>f.boss),'no boss spawns in 60 s');
console.log('Mascot checks passed: glowing bosses removed, googly-eyed mummy art in place, no boss spawns');
