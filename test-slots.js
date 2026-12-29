'use strict';
const assert=require('node:assert'),fs=require('node:fs'),S=require('./slots-engine.js');
const flat=()=>[0,1,2,3,4].map(c=>[c%6,(c+1)%6,(c+2)%6]);
assert.strictEqual(S.score(flat()).points,0);
for(const [n,p] of [[3,10],[4,25],[5,60]]){const b=flat();for(let c=0;c<n;c++)b[c][0]=5;if(n<5)b[n][0]=4;const r=S.score(b);assert.strictEqual(r.points,p);assert.strictEqual(r.matches.length,n);}
for(let i=0;i<1000;i++)assert(S.roll().every(c=>c.length===3&&c.every(s=>s>=0&&s<6)));
assert.strictEqual(S.THEMES.length,7);
for(const t of S.THEMES){assert.strictEqual(t.symbols.length,6);for(const [,key] of t.symbols)assert(fs.existsSync(S.artPath(key)),'missing art '+key);}
console.log('Slots: 7 themes, scoring and artwork OK');
