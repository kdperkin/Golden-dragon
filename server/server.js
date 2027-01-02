'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {Engine,W,H}=require('../engine.js');
const ROOT=path.resolve(__dirname,'..');
const URL=process.env.SUPABASE_URL||'https://eidcgiivrerwtlnzifsr.supabase.co';
const KEY=process.env.SUPABASE_PUBLISHABLE_KEY||'sb_publishable_tftkAsCLkyXOLHiJJ4fhuQ_ovLnoW-6';
const LEASE=90000, AUTH_LEASE=35000;
function fail(status,message){return Object.assign(new Error(message),{status})}
function supabaseGateway(){async function call(token,p,opts={}){let r=await fetch(URL+p,{...opts,signal:AbortSignal.timeout(6000),headers:{apikey:KEY,Authorization:'Bearer '+token,'Content-Type':'application/json',...opts.headers}});if(!r.ok){let b=await r.json().catch(()=>({}));throw fail(r.status===401?401:r.status===403?403: r.status===400?409:503,b.message||b.msg||'Account service unavailable');}return r.status===204?null:await r.json();}return {async verify(token){let u=await call(token,'/auth/v1/user');if(!u?.id)throw fail(401,'Sign in required');return u.id;},async claim(token,room){return call(token,'/rest/v1/rpc/gd_join_room',{method:'POST',body:JSON.stringify({p_room:room})});},async release(token,uid,room,seat){return call(token,`/rest/v1/gd_presence?user_id=eq.${encodeURIComponent(uid)}&room_id=eq.${room}&seat_index=eq.${seat}`,{method:'DELETE'});},async name(token,uid){let rows=await call(token,'/rest/v1/gd_profiles?user_id=eq.'+encodeURIComponent(uid)+'&select=display_name');return rows?.[0]?.display_name||'Player';}}}
function createGameServer({gateway=supabaseGateway(),clock=Date.now,root=ROOT}={}){
 const rooms=Array.from({length:3},(_,id)=>{let engine=new Engine();engine.reset(id);let r={id,engine,players:new Map(),events:[],eventId:0,characterClock:0,freezeAt:-100,revision:0};engine.onEvent=(kind,data)=>{r.events.push({id:++r.eventId,kind,data});if(r.events.length>128)r.events.shift();};return r;});
 const sessions=new Map(),users=new Map();let chain=Promise.resolve(),last=clock();
 const serial=fn=>{let p=chain.then(fn);chain=p.catch(()=>{});return p;};
 function remove(p){sessions.delete(p.sid);if(users.get(p.uid)===p)users.delete(p.uid);if(p.room.players.get(p.seat)===p)p.room.players.delete(p.seat);}
 function cleanup(){let now=clock();for(const p of users.values())if(now-p.authorized>=LEASE)remove(p);}
 function step(){let now=clock(),dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;cleanup();for(const r of rooms){if(!r.players.size)continue;r.engine.step(dt);if(r.engine.time>=r.engine.freezeUntil)r.characterClock+=dt;r.revision++;}}
 const timer=setInterval(step,1000/30);timer.unref();
 function snapshot(r){let e=r.engine;return {room:r.id,revision:r.revision,time:e.time,freezeUntil:e.freezeUntil,characterClock:r.characterClock,freezeReady:e.time>=r.freezeAt+6,fish:e.fish,shots:e.shots,effects:e.effects,cannons:e.cannons,score:e.score,players:Array.from({length:4},(_,i)=>{let p=r.players.get(i);return p?{name:p.name,connected:clock()-p.seen<5000}:null}),events:r.events,eventId:r.eventId};}
 async function join(token,room){if(![0,1,2].includes(room))throw fail(400,'Invalid room');if(!token||token.length>8192)throw fail(401,'Sign in required');return serial(async()=>{cleanup();let uid=await gateway.verify(token),old=users.get(uid),r=rooms[room];let name=String(await gateway.name(token,uid)).slice(0,24);let seat=await gateway.claim(token,room);if(!Number.isInteger(seat)||seat<0||seat>3)throw fail(503,'Invalid reservation');let occupant=r.players.get(seat);if(occupant&&occupant.uid!==uid){if(clock()-occupant.authorized<LEASE)throw fail(409,'Seat is busy; retry shortly');remove(occupant);}let same=old&&old.room===r&&old.seat===seat;if(old)remove(old);if(!same){r.engine.score[seat]=0;Object.assign(r.engine.cannons[seat],{power:1,last:-10});r.engine.shots=r.engine.shots.filter(s=>s.owner!==seat);r.engine.effects=r.engine.effects.filter(e=>e.owner!==seat);}let sid=crypto.randomBytes(32).toString('hex'),p={uid,name,room:r,seat,sid,seen:clock(),authorized:clock(),cmdSeq:0,cmdAt:0,cmdCount:0};sessions.set(sid,p);users.set(uid,p);r.players.set(seat,p);return {session:sid,seat,snapshot:snapshot(r)};});}
 function session(req){let sid=req.headers['x-gd-session'];let p=sessions.get(sid);if(!p||clock()-p.seen>=LEASE||clock()-p.authorized>=AUTH_LEASE)throw fail(401,'Reconnect required');return p;}
 function input(p,commands){if(!Array.isArray(commands)||commands.length>16)throw fail(400,'Invalid commands');let now=clock();if(now-p.cmdAt>=1000){p.cmdAt=now;p.cmdCount=0;}let e=p.room.engine;for(let a of commands){if(!a||!Number.isSafeInteger(a.seq)||a.seq<=p.cmdSeq)continue;p.cmdSeq=a.seq;if(++p.cmdCount>35)continue;switch(a.kind){case 'fire':if(Number.isFinite(a.x)&&Number.isFinite(a.y)&&a.x>=0&&a.x<=W&&a.y>=0&&a.y<=H)e.fire(p.seat,a.x,a.y,a.laser===true);break;case 'power':if(a.delta===1||a.delta===-1)e.cannons[p.seat].power=Math.max(1,Math.min(10,e.cannons[p.seat].power+a.delta));break;case 'freeze':if(e.time>=p.room.freezeAt+6){p.room.freezeAt=e.time;e.freeze();}break;}}}
 async function body(req){let n=0,arr=[];for await(const chunk of req){n+=chunk.length;if(n>16384)throw fail(413,'Request too large');arr.push(chunk);}try{return JSON.parse(Buffer.concat(arr).toString()||'{}')}catch{throw fail(400,'Invalid JSON')}}
 // Files: small WebP copy of the art when the browser accepts it (tools/make-webp.py), gzip for code, and an ETag so
 // unchanged files are never downloaded twice.
 const zipped=new Map(),tags=new Map();
 // The tag is made from the file's contents, not its date: a new release gives every file a new date, and players should
 // only download what really changed.
 function tagOf(file,st){const k=file+st.mtimeMs+'-'+st.size;let t=tags.get(k);if(!t){t='"'+crypto.createHash('sha1').update(fs.readFileSync(file)).digest('base64url').slice(0,20)+'"';tags.set(k,t);}return t;}
 function sendFile(req,res,f,rel){
  const art=/\.(png|jpg)$/.test(f);let file=f,type=mime[path.extname(f)]||'application/octet-stream';
  if(art&&/image\/webp/.test(req.headers.accept||'')&&fs.existsSync(f+'.webp')){file=f+'.webp';type='image/webp';}
  const st=fs.statSync(file),tag=tagOf(file,st);
  const isMedia=/\.(png|jpg|webp|mp3|woff2|glb)$/.test(f),head={'Content-Type':type,'X-Content-Type-Options':'nosniff',ETag:tag,'Cache-Control':isMedia?'public, max-age=86400, stale-while-revalidate=604800':'no-cache',Vary:art?'Accept':'Accept-Encoding'};
  if(type==='audio/mpeg'){
   head['Accept-Ranges']='bytes';
   if(req.headers.range){
    const parts=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    const start=parts&&parts[1]?Number(parts[1]):Math.max(0,st.size-Number(parts?.[2]||0));
    const end=parts&&parts[1]&&parts[2]?Math.min(st.size-1,Number(parts[2])):st.size-1;
    if(!parts||start>end){res.writeHead(416,{'Content-Range':'bytes */'+st.size});return res.end()}
    res.writeHead(206,{...head,'Content-Range':'bytes '+start+'-'+end+'/'+st.size,'Content-Length':end-start+1});
    if(req.method==='HEAD')return res.end();
    fs.createReadStream(file,{start,end}).pipe(res);return;
   }
  }
  if(req.headers['if-none-match']===tag){res.writeHead(304,head);return res.end();}
  if(!isMedia&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){let z=zipped.get(file);if(!z||z.tag!==tag){z={tag,body:require('zlib').gzipSync(fs.readFileSync(file),{level:9})};zipped.set(file,z);}
   res.writeHead(200,{...head,'Content-Encoding':'gzip','Content-Length':z.body.length});return res.end(req.method==='HEAD'?undefined:z.body);}
  res.writeHead(200,{...head,'Content-Length':st.size});if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res);
 }
 function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
 const allowed=new Set(['index.html','mobile.js','manifest.webmanifest','pixi-layers.js','vendor/pixi.min.js','engine.js','animation.js','visual.js','audio.js','cinematic.js','game.js','account-config.js','accounts.js','multiplayer.js','cashworld.js','cw-pay.js','shell.js','slot-show.js','gd-sound.js','slot-style.css','assets/audio/Lantern-Run.mp3','assets/audio/jackpot-minor.mp3','assets/audio/jackpot-major.mp3','assets/audio/jackpot-grand.mp3','assets/audio/jackpot-mega.mp3','assets/audio/event-boss.mp3','assets/audio/event-win.mp3','assets/fonts/cinzel-decorative-900.woff2','assets/audio/After-Hours.mp3','assets/audio/Blue-Room.mp3','slots.html','slots-engine.js','slots-gl.js','slots-cashworld.js','fortune-ways.html','fortune-ways-engine.js','fortune-cashworld.js','cw-gate.js','cw-live.js','cw-hud.js','jackpot-rail.js','swim.js','slot-alive.js','slot-wins.js','vendor/boss3d.js','jackpot-scene.js','sandbox-league.js']);const mime={'.glb':'model/gltf-binary','.mp3':'audio/mpeg','.woff2':'font/woff2','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json','.webmanifest':'application/manifest+json'};
 const server=http.createServer(async(req,res)=>{try{const url=new globalThis.URL(req.url,'http://localhost');let p=url.pathname;if(p.startsWith('/api/')){if(req.method==='GET'&&p==='/api/health')return send(res,200,{ok:true,version:10,mode:'free-play'});if(req.method!=='POST')throw fail(405,'Method not allowed');let data=await body(req);if(p==='/api/join'){return send(res,200,await join((req.headers.authorization||'').replace(/^Bearer /i,''),data.room));}if(p==='/api/poll'){let player=session(req);input(player,data.commands);player.seen=clock();return send(res,200,{seat:player.seat,snapshot:snapshot(player.room)});}if(p==='/api/leave'){let player=session(req);await serial(async()=>{if(users.get(player.uid)!==player)return;remove(player);let token=(req.headers.authorization||'').replace(/^Bearer /i,'');if(token&&await gateway.verify(token)===player.uid)await gateway.release(token,player.uid,player.room.id,player.seat);});return send(res,200,{ok:true});}throw fail(404,'Not found');}
 if(req.method!=='GET'&&req.method!=='HEAD')throw fail(405,'Method not allowed');let rel=decodeURIComponent(p==='/'?'/index.html':p).slice(1);if(!allowed.has(rel)&&!/^assets\/audio\/(fx|voice|music)\/\w+\.mp3$/.test(rel)&&!/^(assets|slots-web\/pack|slots-web\/fortune-pack|slots-web\/wins)\/[\w./-]+\.(png|jpg|webp|json|glb)$/.test(rel))throw fail(404,'Not found');let f=path.resolve(root,rel);if(!f.startsWith(root+path.sep)||['assets','slots-web/pack','slots-web/fortune-pack','slots-web/wins'].some(d=>rel.startsWith(d+'/')&&!f.startsWith(path.join(root,d)+path.sep))||!fs.existsSync(f)||!fs.statSync(f).isFile())throw fail(404,'Not found');return sendFile(req,res,f,rel);
 }catch(e){if(!res.headersSent)send(res,e.status||500,{error:e.status?e.message:'Server error'});else res.end();}});
 server.on('close',()=>clearInterval(timer));return {server,rooms,step};
}
if(require.main===module){let {server}=createGameServer();server.listen(Number(process.env.PORT)||8080,'0.0.0.0',()=>console.log('Golden Dragon V10 free-play server listening'));}
module.exports={createGameServer};
