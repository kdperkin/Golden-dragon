const assert=require('node:assert/strict'),L=require('./sandbox-league.js'),fs=require('fs');
const d=t=>new Date('2026-12-31T'+t+'-05:00');
for(const p of L.standings(d('00:00:00')))assert(p.shots<=1&&p.points>=L.START-1,'starts the day with 100');
assert.deepEqual(L.standings(d('15:00:00')),L.standings(d('15:00:00')));                       // same everywhere
assert.notDeepEqual(L.standings(d('15:00:00')),L.standings(d('15:10:00')));                    // and it moves
let sum=0,n=0;for(let i=1;i<=28;i++)for(const p of L.standings(new Date(Date.UTC(2026,10,i,4+24,59)))){assert(p.points>=0);sum+=p.points;n++;}
assert(sum/n>110&&sum/n<260,'odds are in their favor: '+sum/n);
const src=fs.readFileSync('sandbox-league.js','utf8');assert(!/fetch\(|XMLHttp|CW\.|api\(/.test(src),'never talks to the real game');
for(const x of L.NAMES)assert(/Bot$/.test(x));
const hud=fs.readFileSync('cw-hud.js','utf8');assert(/Computer players/.test(hud)&&/not real money/i.test(hud),'the tab says what it is');
console.log('Practice League passed, average day ends on '+Math.round(sum/n)+' points');
