// Swimming on the CashWorld table: every kind of character stays smooth, keeps its shape and crosses the table.
const assert=require('node:assert/strict');
global.window=global;window.CWAuth={};window.GD_W=1560;
require('./swim.js');const S=window.GDSwim;require('./engine.js');const {Engine,types}=window.GDEngine;
const {profiles}=require('./animation');
const g=new Engine();let seenTop=0,frames=0;const kinds=new Set(),left=new Set(),ids=new Set();
const NX=S.NX,NY=S.NY,rest=new Float32Array(NX*NY*2),out=new Float32Array(NX*NY*2);
for(let i=0;i<60*235;i++){
 const before=new Map(g.fish.map(f=>[f.id,[f.x,f.y]]));g.step(1/60);frames++;
 for(const f of g.fish){ids.add(f.id);kinds.add(f.kind);if(S.FREE.has(f.kind))seenTop++;assert(Number.isFinite(f.x+f.y+f.h+f.turn),f.name);
  const b=before.get(f.id);if(b)assert(Math.hypot(f.x-b[0],f.y-b[1])<9,f.name+' jumped');assert(Math.abs(f.turn)<=1.2);}
 for(const id of before.keys())if(!g.fish.some(f=>f.id===id))left.add(id);
 if(i%30===0)for(const f of g.fish){if(f.monk)continue;const w=400,h=240,L=300;for(let r=0,n=0;r<NY;r++)for(let c=0;c<NX;c++,n+=2){rest[n]=c/(NX-1)*w;rest[n+1]=r/(NY-1)*h;}
  S.bend(rest,out,w,h,L,f,.6);for(let n=0;n<out.length;n++)assert(Number.isFinite(out[n])&&out[n]>-w*1.3&&out[n]<w*2.3,f.name+' '+out[n]);
  for(let c=1;c<NX;c++){const m=(NY>>1)*NX+c;const d=Math.hypot(out[m*2]-out[m*2-2],out[m*2+1]-out[m*2-1]);assert(d<w/(NX-1)*2.2,f.name+' tears');}}
 assert(g.fish.length>=S.COUNT-6&&g.fish.length<60,"on the table: "+g.fish.length);
}
for(const k of ['top','topray','topturtle','topocto','bird','side','dragon','toad'])assert(kinds.has(k),k+' never appeared');
assert(left.size>60,'characters leave the table: '+left.size);
console.log('Swimming checks passed: '+kinds.size+' kinds, '+ids.size+' characters, '+Math.round(seenTop/(frames*S.COUNT)*100)+'% face-down, no jumps or tears');
// The gods: one at a time, centre stage, on a boss's own server name; scenery fish exist and stay ordinary fish.
{global.GDArtReady=()=>true;const e=new Engine(),seen=new Set();let decor=0,all=0;for(let i=0;i<60*120;i++){e.step(1/60);const g=e.fish.filter(f=>f.god);assert(g.length<=1,'one god at a time');for(const f of g){seen.add(f.god);assert(Math.abs(f.x-780)<300&&f.y>280&&f.y<400,'centre stage '+f.x+','+f.y);assert(['Nile serpent dragon','Golden phoenix','Golden lucky monk'].includes(f.name));}for(const f of e.fish){all++;if(f.decor){decor++;assert(!f.giant&&!f.monk&&!f.special&&!f.school);}}}assert.equal(seen.size,3);assert(decor/all>.12&&decor/all<.5,'scenery share '+decor/all);console.log('God bosses passed, scenery fish '+Math.round(decor/all*100)+'%');}
