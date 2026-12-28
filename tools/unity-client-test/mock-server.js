// Starts the real V10 game server with the same fake account gateway as server/test-server.js.
'use strict';
const {createGameServer}=require('../../server/server');
function fakeGateway(){const seats=new Map();return {async verify(token){if(!/^test-[1-5]$/.test(token))throw Object.assign(Error('Invalid login'),{status:401});return token;},async name(t){return 'Tester '+t.slice(-1);},async claim(t,r){let existing=seats.get(t);if(existing?.room===r)return existing.seat;let seat=[0,1,2,3].find(i=>![...seats.values()].some(x=>x.room===r&&x.seat===i));if(seat===undefined)throw Object.assign(Error('Room is full'),{status:409});seats.set(t,{room:r,seat});return seat;},async release(t,uid,r,s){if(seats.get(t)?.room===r&&seats.get(t)?.seat===s)seats.delete(t);}}}
const {server}=createGameServer({gateway:fakeGateway()});
server.listen(Number(process.argv[2]||8099),'127.0.0.1',()=>console.log('mock server ready'));
// Stand-in for Supabase Auth's /auth/v1/token (password and refresh grants).
const http=require('node:http');
http.createServer(async(req,res)=>{let b='';for await(const c of req)b+=c;const u=new URL(req.url,'http://x');const send=(s,v)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(v))};
 if(!req.headers.apikey?.startsWith('sb_publishable_'))return send(401,{msg:'No API key'});let d=JSON.parse(b||'{}');
 if(u.searchParams.get('grant_type')==='password'){if(d.email==='player@example.com'&&d.password==='right-pass')return send(200,{access_token:'test-3',refresh_token:'r1',expires_in:30,user:{email:d.email}});return send(400,{error_description:'Invalid login credentials'});}
 if(u.searchParams.get('grant_type')==='refresh_token'&&d.refresh_token==='r1')return send(200,{access_token:'test-4',refresh_token:'r2',expires_in:3600});send(400,{msg:'bad grant'});
}).listen(Number(process.argv[2]||8099)+1,'127.0.0.1');
