// Swimming on the CashWorld table: every kind of character stays smooth, keeps its shape and crosses the table.
const assert=require('node:assert/strict');
global.window=global;window.CWAuth={};window.GD_W=1560;
require('./swim.js');const S=window.GDSwim;require('./engine.js');const {Engine,types}=window.GDEngine;
const {profiles}=require('./animation');
const g=new Engine();let seenTop=0,frames=0;const kinds=new Set(),left=new Set(),ids=new Set();
const NX=S.NX,NY=S.NY,rest=new Float32Array(NX*NY*2),out=new Float32Array(NX*NY*2);
for(let i=0;i<60*520;i++){
 const before=new Map(g.fish.map(f=>[f.id,[f.x,f.y]]));g.step(1/60);frames++;
 for(const f of g.fish){ids.add(f.id);kinds.add(f.kind);if(S.FREE.has(f.kind))seenTop++;assert(Number.isFinite(f.x+f.y+f.h+f.turn),f.name);
  const b=before.get(f.id);if(b)assert(Math.hypot(f.x-b[0],f.y-b[1])<9,f.name+' jumped');assert(Math.abs(f.turn)<=1.2);}
 for(const id of before.keys())if(!g.fish.some(f=>f.id===id))left.add(id);
 if(i%30===0)for(const f of g.fish){if(f.monk)continue;const w=400,h=240,L=300;for(let r=0,n=0;r<NY;r++)for(let c=0;c<NX;c++,n+=2){rest[n]=c/(NX-1)*w;rest[n+1]=r/(NY-1)*h;}
  S.bend(rest,out,w,h,L,f,.6);for(let n=0;n<out.length;n++)assert(Number.isFinite(out[n])&&out[n]>-w*1.3&&out[n]<w*2.3,f.name+' '+out[n]);
  for(let c=1;c<NX;c++){const m=(NY>>1)*NX+c;const d=Math.hypot(out[m*2]-out[m*2-2],out[m*2+1]-out[m*2-1]);assert(d<w/(NX-1)*2.2,f.name+' tears');}}
 assert(g.fish.length>=S.COUNT-6&&g.fish.length<60,"on the table: "+g.fish.length);
}
for(const k of ['top','topray','topturtle','topocto','side','dragon','toad'])assert(kinds.has(k),k+' never appeared');
assert(left.size>60,'characters leave the table: '+left.size);
console.log('Swimming checks passed: '+kinds.size+' kinds, '+ids.size+' characters, '+Math.round(seenTop/(frames*S.COUNT)*100)+'% face-down, no jumps or tears');
// The gods: one at a time, centre stage, on a boss's own server name; scenery fish exist and stay ordinary fish.
{global.GDArtReady=()=>true;const e=new Engine(),seen=new Set();let decor=0,all=0;for(let i=0;i<60*640;i++){e.step(1/60);const g=e.fish.filter(f=>f.god);assert(g.length<=1,'one god at a time');for(const f of g){seen.add(f.god);assert(f.x>-240&&f.x<1800&&f.y>280&&f.y<400,'on the floor '+f.x+','+f.y);if(f.act>=0)assert(Math.abs(f.x-780)<380,'acts on stage '+f.x);if(f.gx!==undefined)assert((f.x-f.gx)*f.dir>=-1e-6&&Math.abs(f.x-f.gx)<6,'walks forward, never jumps');f.gx=f.x;const n=S.godFrame(f,24);assert(n>=0&&n<24);assert(['Nile serpent dragon','Golden phoenix','Golden lucky monk','Electric blue dragon'].includes(f.name));}for(const f of e.fish){all++;if(f.decor){decor++;assert(!f.giant&&!f.monk&&!f.special&&!f.school);}}}assert.equal(seen.size,4);assert(decor/all>.12&&decor/all<.5,'scenery share '+decor/all);console.log('God bosses passed, scenery fish '+Math.round(decor/all*100)+'%');}
// The Nile serpent's show: five entrances, never the same twice running, always finishes, never tears or freezes.
{const {Engine:E}=require('./engine.js'),seen=new Set();let last='',n=0;for(let k=0;k<60;k++){const e=new E();e.fish.length=0;const f=e.spawn(13);assert(f.path,'serpent has a path');assert.notEqual(f.route,last);last=f.route;seen.add(f.route);
 const W1=948,H1=316,X=80,mid=[[0,108],[60,108],[110,128],[145,185],[200,236],[270,250],[330,226],[400,180],[470,158],[530,178],[590,215],[650,234],[700,220],[750,178],[800,148],[948,146]],rest=new Float32Array(X*2),out=new Float32Array(X*2);   // points down the middle of the body
 for(let c=0;c<X;c++){const x=c/(X-1)*W1;let q=0;while(q<mid.length-2&&mid[q+1][0]<=x)q++;const a=mid[q],b=mid[q+1];rest[c*2]=x;rest[c*2+1]=a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}
 let t=0;while(!S.gone(f,1280,720)&&t<60){const x=f.x,y=f.y;S.move(f,1/60,t);t+=1/60;assert(Math.hypot(f.x-x,f.y-y)<9,'jump '+f.route);if(n++%20===0){const kk=f.size*2.45/W1;S.bendShow(rest,out,W1,H1,f,kk);for(let i=0;i<out.length;i++)assert(Number.isFinite(out[i]),f.route);for(let c=1;c<X;c++)assert(Math.hypot(out[c*2]-out[c*2-2],out[c*2+1]-out[c*2-1])<W1/(X-1)*3.4,f.route+' tears at '+c);}}
 assert(t>14&&t<45,f.route+' lasts '+t.toFixed(1));}assert.equal(seen.size,5);console.log('Serpent show passed: 5 entrances');}
// Owner's rule (2026-12-31): the firebird only comes in towing the Lucky monk, and big characters never share the table.
{const {Engine:E}=require('./engine.js'),e=new E();let monks=0;for(let i=0;i<60*1500;i++){e.step(1/60);const big=e.fish.filter(f=>f.giant||f.monk);assert(big.length<2,'two big characters at '+e.time.toFixed(0)+'s: '+big.map(f=>f.name));assert(!e.fish.some(f=>f.name==='Golden phoenix'&&!f.god),'firebird on its own');if(e.fish.some(f=>f.phoenix))monks++;}assert(monks>0,'the firebird still flies with the monk');console.log('Big characters passed: one at a time, firebird only with the monk');}
