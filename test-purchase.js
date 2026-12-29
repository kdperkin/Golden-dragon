// Load Points popup: demo points only. No money, no payment fields, catches never add to the balance.
const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),js=fs.readFileSync(__dirname+'/game.js','utf8');
const menu=html.match(/id="purchaseMenu"[\s\S]*?id="lockMenu"/)[0];
assert.deepEqual([...menu.matchAll(/class="buy" data-amount="(\d+)"/g)].map(m=>+m[1]),[100,500,1000,2500,5000,10000]);
assert(/<h2>Load Points<\/h2>/.test(menu)&&!/\$|card|cvv/i.test(menu),'no dollar amounts or payment fields');
assert(!/GDPurchase/.test(js),'no payment hook');
assert(!/ledger\.balance\+=points/.test(js),'catches do not refill the balance');
assert(/if\(!canShoot\(tap\)\)return false/.test(js),'no points, no shot');
console.log('Load-points checks passed');
