// Six-layer PixiJS renderer: wiring, layer order and safe fallback (runs without a browser).
const fs=require('fs'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/pixi-layers.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),game=fs.readFileSync(__dirname+'/game.js','utf8'),server=fs.readFileSync(__dirname+'/server/server.js','utf8');
const order=[...src.matchAll(/for\(const n of \[([^\]]+)\]\)L\[n\]/g)][0][1].replace(/'/g,'').split(',');
assert.deepEqual(order,['ocean','scenery','water','fish','fx'],'layers 1-5 in order; HTML HUD is layer 6');
assert(html.indexOf('vendor/pixi.min.js')<html.indexOf('pixi-layers.js')&&html.indexOf('pixi-layers.js')<html.indexOf('src="game.js"'),'script order');
assert(/if\(pixi\)\{c\.clearRect\(0,0,W,H\);GDPixi\.render\(game,/.test(game)&&/if\(!pixi\)\{if\(scene\.mummyAlpha/.test(game)&&/else\{background\(\);for\(let f of game\.fish\)fish\(f\);\}/.test(game),'classic renderer kept as fallback');
assert(/classic/.test(src)&&/fellBack=true/.test(src)&&/setQuality\('low'\)/.test(src),'?classic, auto low quality and auto fallback');
assert(/'pixi-layers\.js','vendor\/pixi\.min\.js'/.test(server),'server serves the renderer');
// no PixiJS in Node: init must refuse quietly
global.location={search:''};require('./pixi-layers.js');
globalThis.GDPixi.init({W:1280,H:720}).then(ok=>{assert.equal(ok,false);assert.equal(globalThis.GDPixi.active,false);assert(/function drawCannons/.test(src)&&/function drawShots/.test(src)&&/function drawBeams/.test(src)&&/function walker/.test(src),'cannons, shots, laser and walkers in WebGL');
console.log('Layer checks passed: 5 WebGL layers + HTML HUD, cannons/shots/laser/walkers in WebGL, script order, classic fallback, auto quality, served files');});
