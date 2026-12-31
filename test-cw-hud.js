// Offline CashWorld controls and data binding, no network or real wallet.
const vm=require('node:vm'), assert=require('node:assert/strict'), fs=require('node:fs');
const source=file=>fs.readFileSync(__dirname+'/'+file,'utf8');
const ids={}, listeners={}, events={}, requests=[];
let rolls=0, quiet=false, funds=0;
class Element {
  constructor(){this.children=[];this.style={};this.dataset={};this.classList={add(){},remove(){},toggle(){}}}
  set id(v){ids[v]=this}
  setAttribute(k,v){this[k]=String(v)}
  getAttribute(k){return this[k]}
  append(...kids){this.children.push(...kids)}
  appendChild(k){this.append(k)}
  replaceChildren(...kids){this.children=kids}
  set textContent(v){this.children=[v]}
  get textContent(){return this.children.map(x=>x.textContent??x).join('')}
  set innerHTML(s){this.textContent=s}
  click(){if(!this.disabled)return this.onclick()}
  closest(){return ids.cwHud}
  animate(){rolls++}
  querySelector(key){return this[key]??=new Element()}
}
const $=id=>ids[id];
for(const id of ['game','themeStage','auto','lock'])new Element().id=id;
const document={createElement:()=>new Element(),head:new Element(),documentElement:new Element(),getElementById:$,
  querySelector:()=>null,addEventListener:(k,f)=>listeners[k]=f};
const pots={minor:15.01,major:100,grand:250,mega:1200};
const CW={username:'Jade<Player>',balance:23,betIdx:0,ladder:[1,5],openFunds(){funds++},
  api:async path=>{requests.push(path);return {pots,me:{wonToday:6},transactions:[],level:1}}};
const ctx=vm.createContext({document, CW, $, game:{cannons:[{},{},{}]}, money:String, say(){}, auto:false, lock:false, held:false, pendingTap:0,
  GDFront:{active:false},sound:{enabled:false},toggle:(id,v)=>$(id).setAttribute('aria-pressed',v),
  setInterval(){},setTimeout(){},matchMedia:()=>({matches:quiet}),EventSource:class{addEventListener(k,f){events[k]=f}}});
ctx.window=ctx;
const game=source('game.js'),cw=source('cashworld.js');
vm.runInContext(game.slice(game.indexOf("$('auto').onclick="),game.indexOf("$('laser').onclick=")),ctx);
vm.runInContext('const bet=()=>CW.ladder[CW.betIdx];'+cw.slice(cw.indexOf('window.changePower ='),cw.indexOf('window.ledgerShot =')),ctx);
let railPots=null;ctx.JackpotRail={mount:()=>({set(d){if('pots' in d)railPots=d.pots}})};
for(const f of ['cw-live.js','cw-hud.js'])vm.runInContext(source(f),ctx);
(async()=>{
 const {CWHud:h,CWLive:l}=ctx;
 h.start(CW); await h.refresh();
 const tick=()=>h.tick(CW.ladder[CW.betIdx]);
 tick();assert.equal($('hudPlayer').textContent,CW.username);assert.equal($('hudBal').textContent,'$23');
 assert.equal($('hudShots').textContent,'23 SHOTS');assert($('hudLower').disabled);
 $('hudRaise').click();tick();assert.equal($('hudBet').textContent,'$5');assert.equal($('hudShots').textContent,'4 SHOTS');assert($('hudRaise').disabled);
 $('hudLower').click();tick();assert.equal(CW.betIdx,0);
 $('hudAuto').click();$('hudLock').click();tick();assert(ctx.auto&&ctx.lock);
 $('hudMenu').click();assert(!ctx.auto);
 $('hudAuto').click();await $('hudHistory').click();assert(!ctx.auto);assert(requests.includes('/api/wallet/transactions?limit=30'));
 $('hudAuto').click();document.hidden=true;listeners.visibilitychange();assert(!ctx.auto);
 const hud=$('cwHud');hud.children.find(x=>x.class==='pillbox bal').children[1].click();assert.equal(funds,1);
 const minor=()=>'$'+railPots.minor.toFixed(2);              // the pots sit in the side rail (jackpot-rail.js)
 assert.equal(minor(),'$15.01');
 l.open('https://example.invalid','fixture',b=>CW.balance=b).onmessage({data:'{"balance":1}'});tick();assert.equal($('hudShots').textContent,'1 SHOT');
 const poll=h.refresh();
 events.jackpots({data:JSON.stringify({...pots,minor:15.02})});
 h.won({points:30,cost:5,playerWonToday:36});await poll;tick();
 assert.equal($('hudWonToday').textContent,'$36');assert.equal($('hudPop').textContent,'');   // no dollar pop after a catch
 assert.equal(minor(),'$15.02');
 quiet=true;l.setPots({...pots,minor:1});assert.equal(minor(),'$1.00');
 l.setPots(null);assert.equal(railPots,null);
 l.setPots(pots);assert(railPots);
 console.log('Offline HUD controls, shot counts, stream, jackpot resets, stale poll and reduced motion passed');
})().catch(e=>{console.error(e);process.exitCode=1});
