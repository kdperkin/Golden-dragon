(function(root){'use strict';
const defaults=()=>({favorites:[],best:[0,0,0],visits:[0,0,0]});
function normalize(v){v=v||{};return {favorites:[...new Set(Array.isArray(v.favorites)?v.favorites.filter(x=>['0','1','2'].includes(x)):[])],best:[0,1,2].map(i=>Math.max(0,Math.min(1e9,Number(v.best?.[i])||0))),visits:[0,1,2].map(i=>Math.max(0,Math.min(1e9,Number(v.visits?.[i])||0)))} }
function localStore(storage){const key=n=>'gd.v8.profile.'+encodeURIComponent(n.trim().toLowerCase());return {load(n){try{return normalize(JSON.parse(storage.getItem(key(n))))}catch{return defaults()}},save(n,p){try{storage.setItem(key(n),JSON.stringify(normalize(p)));return true}catch{return false}}}}
class Cloud {constructor(config,fetcher=fetch){this.url=(config.url||'').replace(/\/$/,'');this.key=config.publishableKey||'';this.fetcher=fetcher;this.session=null;this.room=null;this.seat=null;this.refreshing=null;this.queue=Promise.resolve();}
get configured(){return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(this.url)&&!!this.key&&!this.key.startsWith('sb_secret_')&&(this.key.startsWith('sb_publishable_')||this.key.split('.').length===3&&(()=>{try{return JSON.parse(atob(this.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon'}catch{return false}})());}
async req(path,{method='GET',body,token,prefer}={}){if(!this.configured)throw Error('Cloud accounts are not configured.');const h={apikey:this.key,'Content-Type':'application/json'};if(token)h.Authorization='Bearer '+token;if(prefer)h.Prefer=prefer;const r=await this.fetcher(this.url+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)});let data=null;try{data=await r.json()}catch{}if(!r.ok)throw Error(data?.msg||data?.message||data?.error_description||'Request failed ('+r.status+')');return data;}
async auth(email,password,create=false){const d=await this.req(create?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});if(!d?.access_token)return false;this.session=d;return true;}
async token(){if(!this.session)throw Error('Sign in again.');if(this.session.expires_at&&this.session.expires_at<Date.now()/1000+30){if(!this.refreshing)this.refreshing=this.req('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:this.session.refresh_token}}).then(s=>{this.session=s;return s.access_token}).finally(()=>{this.refreshing=null});return this.refreshing}return this.session.access_token;}
async rest(path,opt={}){return this.req('/rest/v1/'+path,{...opt,token:await this.token()});}
get uid(){return this.session?.user?.id;}
async loadProfile(name){const rows=await this.rest('gd_profiles?user_id=eq.'+encodeURIComponent(this.uid)+'&select=display_name,favorites');if(rows?.length)return {name:rows[0].display_name,favorites:normalize({favorites:rows[0].favorites}).favorites};await this.saveProfile(name,[]);return {name,favorites:[]};}
async saveProfile(name,favorites){await this.rest('gd_profiles?on_conflict=user_id',{method:'POST',prefer:'resolution=merge-duplicates,return=minimal',body:{user_id:this.uid,display_name:name,favorites:normalize({favorites}).favorites}});}
enqueue(fn){const task=this.queue.then(fn);this.queue=task.catch(()=>{});return task;}
async join(room){if(![0,1,2].includes(room))throw Error('Invalid room');return this.enqueue(async()=>{const seat=await this.rest('rpc/gd_join_room',{method:'POST',body:{p_room:room}});if(!Number.isInteger(seat)||seat<0||seat>3)throw Error('Invalid seat response');this.room=room;this.seat=seat;return seat;});}
async leave(){return this.enqueue(async()=>{if(this.room!==null&&this.uid)await this.rest('gd_presence?user_id=eq.'+encodeURIComponent(this.uid),{method:'DELETE'});this.room=null;this.seat=null;});}
async counts(){return await this.rest('gd_room_counts?select=room_id,online_count');}
async logout(){try{await this.leave()}finally{try{if(this.session)await this.req('/auth/v1/logout?scope=local',{method:'POST',token:await this.token()})}finally{this.session=null;this.room=null;this.seat=null;}}}
}
const api={normalize,localStore,Cloud};root.GDAccounts=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
