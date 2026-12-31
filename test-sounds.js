// Every sound the games ask for exists, is served, and is wired to its moment.
const fs=require('fs'),assert=require('assert');const src=f=>fs.readFileSync(__dirname+'/'+f,'utf8'),g=src('gd-sound.js');
const fx=[...g.match(/const FX = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): \[/g)].map(m=>m[1]),lines=[...g.match(/const LINES = \[(.*?)\]/)[1].matchAll(/'(\w+)'/g)].map(m=>m[1]),songs=[...g.match(/const SONGS = (.*);/)[1].matchAll(/\['(\d+)'/g)].map(m=>m[1]);
assert(fx.length>=15&&lines.length===12&&songs.length===3);
for(const [d,l] of [['fx',fx],['voice',lines],['music',songs]])for(const n of l)assert(fs.statSync(`${__dirname}/assets/audio/${d}/${n}.mp3`).size>2000,n);
for(const m of g.matchAll(/play\('(\w+)'/g))assert(fx.includes(m[1]),m[1]);
for(const p of ['index.html','slots.html','fortune-ways.html'])assert(src(p).includes('<script src="gd-sound.js"></script>'),p);
assert(/'gd-sound\.js'/.test(src('server/server.js')));
assert.equal((src('fortune-ways.html').match(/GDSound\?\.spin\(\)/g)||[]).length,2);assert(/GDSound\?\.stop\(c/.test(src('slots-gl.js')));assert(/GDSound\.win\(r\.points \/ r\.cost/.test(src('cw-hud.js')));
console.log('Sounds passed: '+fx.length+' effects, '+lines.length+' announcer lines, '+songs.length+' songs');
