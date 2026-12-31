// PixiJS renderer: wiring, layer order and safe fallback (runs without a browser).
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/pixi-layers.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),game=fs.readFileSync(__dirname+'/game.js','utf8'),server=fs.readFileSync(__dirname+'/server/server.js','utf8');
const order=[...src.matchAll(/for\(const n of \[([^\]]+)\]\)L\[n\]/g)][0][1].replace(/'/g,'').split(',');
assert.deepEqual(order,['ocean','scenery','water','fish','fx'],'layers 1-5 in order; HTML HUD is layer 6');
assert(html.indexOf('vendor/pixi.min.js')<html.indexOf('pixi-layers.js')&&html.indexOf('pixi-layers.js')<html.indexOf('src="game.js"'),'script order');
assert(/if\(pixi\)\{c\.clearRect\(0,0,W,H\);GDPixi\.render\(game,/.test(game)&&/if\(!pixi\)\{if\(scene\.mummyAlpha/.test(game)&&/else\{background\(\);for\(let f of game\.fish\)if\(!f.giant&&!f.monk&&!f.special\)fish\(f\);\}/.test(game),'classic renderer kept as fallback');
assert(/classic/.test(src)&&/fellBack=true/.test(src)&&/setQuality\('low'\)/.test(src),'?classic, auto low quality and auto fallback');
assert(/'pixi-layers\.js','vendor\/pixi\.min\.js'/.test(server),'server serves the renderer');
// no PixiJS in Node: init must refuse quietly
global.location={search:''};require('./pixi-layers.js');
globalThis.GDPixi.init({W:1280,H:720}).then(ok=>{assert.equal(ok,false);assert.equal(globalThis.GDPixi.active,false);assert(/function drawCannons/.test(src)&&/function drawShots/.test(src)&&/function drawBeams/.test(src)&&/function walker/.test(src),'cannons, shots, laser and walkers in WebGL');
console.log('Layer checks passed: WebGL stage order + HTML HUD, cannons/shots/laser/walkers in WebGL, script order, classic fallback, auto quality, served files');});

// Verify actual stage order as well as creation order. Lighting goes below the cannons.
assert(src.includes('stage.addChild(world,L.water,L.under,L.fish,L.legend,L.cannons,L.shots,L.fx)'));
assert(src.includes('stage.addChildAt(L.lights,root.GDSwim&&opt.swim?stage.getChildIndex(L.fish):stage.getChildIndex(L.cannons))'));
assert(src.includes('f.giant||f.monk?5:f.kind?(f.special?3.5:1+(f.depth||0)):f.special?3:2'));

// Exercise the foreground with deterministic time and inert controls. No network or wallet.
const vm=require('node:vm');
const noop=()=>{};
for(const width of [1280,1560]){
 const labels=[];
 let depth=0,now=0;
 const canvas=new Proxy({
   save(){depth++},restore(){assert(depth>0);depth--},
   fillText(t){labels.push(t)},measureText(t){return {width:String(t).length*22}},createLinearGradient(){return {addColorStop:noop}},
   createRadialGradient(){return {addColorStop:noop}}
 },{get:(o,k)=>o[k]??noop});
 const el={style:{},hidden:true,classList:{toggle:noop,add:noop,remove:noop},querySelectorAll:()=>[],addEventListener:noop,appendChild:noop,append:noop,getContext:()=>canvas};
 const sandbox={GD_W:width,performance:{now:()=>now},requestAnimationFrame:noop,
   document:{querySelector:()=>el,getElementById:()=>el,addEventListener:noop,createElement:()=>({...el}),querySelectorAll:()=>[]},
   Image:class{constructor(){this.complete=true;this.naturalWidth=200;this.naturalHeight=150}},
   location:{search:'',hash:''},setTimeout:noop,setInterval:noop,localStorage:{getItem:noop},
   addEventListener:noop,matchMedia:()=>({matches:false}),navigator:{},GDFront:{active:true}};
 sandbox.window=sandbox;vm.createContext(sandbox);
 const run=s=>vm.runInContext(s,sandbox);
 for(const name of ['engine','animation','visual','audio','cinematic','game'])
   run(fs.readFileSync(__dirname+'/'+name+'.js','utf8'));
 function frame(t){now=t;labels.length=0;run('overlays()');assert.equal(depth,0)}
 run('window.CW={active:true};game.fish=[];let dragon=game.spawn(28,280);dragon.y=350');
 frame(0);frame(650);
 assert(run('atmosphere.level>0'));
 assert.equal(run('atmosphere.key'),'edragon');
 assert.equal(run('game.score[2]'),0);
 assert(labels.includes('FORTUNE ARRIVAL')&&!labels.includes('ELECTRIC BLUE DRAGON'));
 assert(!labels.includes('BIG CATCH'));
 run('game.award(dragon,2,450,5)');
 frame(750);frame(1500);
 assert(labels.includes('BIG CATCH')&&!labels.some(l=>String(l).includes('$')));   // owner, Dec 31: no dollar amount after a catch on a real-money table
 assert(!labels.includes('BIG WIN'));
 run('game.award(game.spawn(5,380),2,460,4)');
 frame(1600);frame(2200);
 assert(labels.includes('BONUS')&&labels.includes('×4'));
 assert(!labels.includes('BIG CATCH'));
 frame(8500);assert(!run('bigWin||monkShow||bonusShow||treasureShow||giantWarn'));
 const score=run('game.score[2]');
 frame(9000);assert.equal(run('game.score[2]'),score);
 assert(!run('seenGiants.size'));
 for(let t=9100;t<=10800;t+=100)frame(t);
 assert.equal(run('atmosphere.level'),0);
 run('calmFX.matches=true;GDVisual.lightning=()=>{throw Error("unexpected arc")};dragon=game.spawn(28,320);dragon.y=330');
 frame(11000);frame(11500);
 assert(labels.includes('FORTUNE ARRIVAL')&&!labels.includes('ELECTRIC BLUE DRAGON'));
 run('game.award(dragon,2,300,3)');
 frame(12000);frame(12900);
 assert(labels.includes('BIG CATCH')&&!labels.some(l=>String(l).includes('$')));
 assert.equal(run('game.score[2]'),score+300);
 frame(16500);
 assert(!run('treasureShow||giantWarn'));
 // All six legendary targets use their own portrait, the same anonymous arrival
 // card, a confirmed catch, and a common gold value plaque in practice.
 const bossKeys={13:'serpent',14:'phoenix',15:'monkBig',27:'monkGoldBig',28:'edragon',30:'toad'};
 let at=20000;
 for(const [idx,key] of Object.entries(bossKeys)){
   run('game.fish=[];game.effects=[];giantWarn=monkShow=treasureShow=bonusShow=bigWin=null;seenGiants.clear();');
   run('window.CW={active:true};dragon=game.spawn('+idx+',360);dragon.y=320;');
   frame(at);frame(at+650);
   assert.equal(run('giantWarn.key'),key);
   assert(labels.includes('FORTUNE ARRIVAL'));
   run('game.award(dragon,2,450,5)');
   frame(at+750);frame(at+1500);
   assert(labels.includes('BIG CATCH')&&!labels.some(l=>String(l).includes('$')),key);
   if(idx!=='15'&&idx!=='27')assert.equal(run('treasureShow.bossKey'),key);
   frame(at+7500);
   run('window.CW={active:false};game.fish=[];game.effects=[];dragon=game.spawn('+idx+',360);dragon.y=320;');
   labels.length=0;run('plaque(dragon)');assert(labels.some(x=>x===run('Math.round(dragon.pot||dragon.points).toLocaleString()')),key);
   assert.equal(depth,0);
   at+=10000;
 }
}
console.log('Two-width foreground checks passed');

const {Sound,score}=require('./audio');
(async()=>{
 const sound=new Sound();
 const sources=[];
 sound.enabled=true;
 sound.ctx={createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),createBufferSource:()=>{
   const node={connect:noop,start(){sources.push(node)},stop(){node.stopped=true},disconnect:noop};
   return node;
 }};
 await sound.playScore();
 assert(sources[0].loop);
 for(let i=1;i<=3;i++){
   sound.nextStyle();
   if(i<3)await sound.loops[i];
   assert(sources[i-1].stopped);
 }
 assert.equal(sources.length,3);
 assert.equal(sound.styleName,'Off');
 for(const loop of sound.loops){
   const samples=await loop;
   assert(samples.length>360000 && samples.every(Number.isFinite));
   assert(samples.some(x=>Math.abs(x)>.15));
 }
 console.log('Music loops and stop control passed');
})().catch(e=>{console.error(e);process.exitCode=1});

// Exercise the bounded meshes and launch trajectories without requiring a GPU.
{
 const sandbox={};
 vm.createContext(sandbox);
 vm.runInContext(game.slice(game.indexOf('function mintGeometry'),game.indexOf('function makeMint')),sandbox);
 const [coin,bill]=sandbox.mintGeometry();
 assert.equal(coin.length,36*9*6*6);
 assert.equal(bill.length,16*6*6);
 assert(coin.every(Number.isFinite)&&bill.every(Number.isFinite));
 assert(!sandbox.mintFlight(35,0));
 for(let i=0;i<36;i++)for(let frame=0;frame<150;frame++){
   const p=sandbox.mintFlight(i,frame/30);
   if(p){assert(p.every(Number.isFinite));assert(p[2]<500);assert(p[3]>=0)}
 }
 console.log('Jackpot mesh and trajectory checks passed');
}

// Exercise the same two triangles per cell used by MeshPlane.
{
 const S=require('./swim.js'),pose=S.wing;
 const position=(u,v,t)=>{const p=[];pose(u,v,t,p);return p};
 const area=([x,y],[a,b],[c,d])=>(a-x)*(d-y)-(b-y)*(c-x);
 let cells=0,folded=0;
 for(let frame=0;frame<96;frame++){
   const grid=Array.from({length:1296},(_,i)=>position(i%36/35,Math.floor(i/36)/35,frame/30));
   for(let i=0;i<1260;i++)if(i%36<35){
     cells+=2;if(!(area(grid[i],grid[i+1],grid[i+36])>0))folded++;if(!(area(grid[i+36],grid[i+1],grid[i+37])>0))folded++;
   }
 }
 assert(folded/cells<.03,'feathers fold over themselves: '+folded/cells);
 const tip=t=>position(.6,.02,t),loop=Math.PI*2/S.BEAT,xs=Array.from({length:60},(_,i)=>tip(i/60*loop)[0]);
 assert(Math.abs(tip(0)[0]-tip(loop)[0])<1e-6);
 assert(Math.max(...xs)-Math.min(...xs)>.4,'wings sweep from swept back to curled forward');
 console.log('Firebird loop, wing travel and triangle orientation passed');
}
