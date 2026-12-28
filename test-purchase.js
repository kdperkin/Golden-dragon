// Purchase Amount popup: six buttons ($1, $5, $10, $20, $100, All) that only call the backend hook.
const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),js=fs.readFileSync(__dirname+'/game.js','utf8');
const amounts=[...html.matchAll(/class="buy" data-amount="([^"]+)">([^<]+)</g)].map(m=>[m[1],m[2]]);
assert.deepEqual(amounts,[['1','$1'],['5','$5'],['10','$10'],['20','$20'],['100','$100'],['all','All']]);
assert(/id="addFunds"/.test(html)&&/<h2>Purchase Amount<\/h2>/.test(html));
assert(/window\.GDPurchase\.onRequest/.test(js),'buttons go through the backend hook');
assert(!/card|cvv|cardNumber/i.test(html.match(/id="purchaseMenu"[\s\S]*?id="lockMenu"/)[0]),'no payment fields in the game');
console.log('Purchase checks passed: 6 amounts, hook only, no payment fields');
