'use strict';
const assert = require('node:assert'), fs = require('node:fs'), F = require('./fortune-ways-engine.js');
const row = (...s) => s;
// 243 ways: every reel shows three dragons.
const all = Array.from({ length: 5 }, () => ['dragon', 'dragon', 'dragon']);
let r = F.score(all);
assert.strictEqual(r.wins[0].ways, 243); assert.strictEqual(r.points, 50 * 243);
// Run must start on the first reel.
const late = [['A', 'A', 'A'], ['dragon', 'dragon', 'dragon'], ['dragon', 'dragon', 'dragon'], ['dragon', 'dragon', 'dragon'], ['dragon', 'dragon', 'dragon']];
assert(!F.score(late).wins.some(w => w.symbol === 'dragon'));
// One koi per reel across three reels: a single way.
const mix = [['koi', 'A', 'K'], ['koi', 'Q', 'J'], ['koi', 'ten', 'K'], ['bell', 'bell', 'bell'], ['bell', 'bell', 'bell']];
const m = F.score(mix).wins.find(w => w.symbol === 'koi');
assert.strictEqual(m.len, 3); assert.strictEqual(m.ways, 1);
// Stacked wild substitutes for any symbol.
const wild = [['dragon', 'A', 'K'], [F.WILD, F.WILD, F.WILD], ['dragon', 'Q', 'J'], ['dragon', 'ten', 'K'], ['dragon', 'A', 'Q']];
const w = F.score(wild).wins.find(x => x.symbol === 'dragon');
assert.strictEqual(w.len, 5); assert.strictEqual(w.ways, 1 * 3 * 1 * 1 * 1);
// Wild alone does not pay.
assert(!F.score(Array.from({ length: 5 }, () => [F.WILD, F.WILD, F.WILD])).wins.length);
// Random boards stay valid.
for (let i = 0; i < 2000; i++) {
  const g = F.roll();
  assert.strictEqual(g.length, 5); assert(g.every(c => c.length === 3));
  assert(g.every(c => c.every(s => s === F.WILD || F.SYMBOLS.includes(s))));
  const sc = F.score(g);
  assert(sc.wins.every(x => x.ways <= 243 && x.points > 0));
}
// Every symbol has an image in the pack.
for (const s of F.SYMBOLS) assert(fs.existsSync('slots-web/fortune-pack/' + s + '.webp'), 'missing ' + s);
for (const s of ['wild', 'cabinet', 'logo', 'ways', 'spin', 'auto', 'info', 'home', 'background']) assert(fs.existsSync('slots-web/fortune-pack/' + s + '.webp'), 'missing ' + s);
console.log('Golden Dragon Fortune: 243-ways scoring, wild and artwork OK');
