from pathlib import Path
from playwright.sync_api import sync_playwright
from threading import Thread
import subprocess,json,time,urllib.request,urllib.error
root=Path(__file__).resolve().parents[1]
proc=subprocess.Popen(['node','-e',"const {createGameServer}=require('./server/server');const {fakeGateway}=require('./server/test-server');const {server}=createGameServer({gateway:fakeGateway()});server.listen(0,'127.0.0.1',()=>console.log(server.address().port));"],cwd=root,stdout=subprocess.PIPE,text=True)
base='http://127.0.0.1:'+proc.stdout.readline().strip();errors=[];result={};html=(root/'play.html').read_text()
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']); pages=[]
  for i,sz in [(1,{'width':1280,'height':720}),(2,{'width':844,'height':390})]:
   pg=b.new_page(viewport=sz,has_touch=i==2,is_mobile=i==2);pg.on('pageerror',lambda e:errors.append(str(e)));pages.append(pg)
   # The renderer runs on a synthetic origin with all assets embedded. Relay actual server HTTP calls,
   # and mock only the separate Supabase account API (no real accounts are created).
   def bridge(url,method,headers,body,i=i):
    if url.startswith('/api/'):
     rq=urllib.request.Request(base+url,data=body.encode() if body else None,headers=headers,method=method)
     try:
      with urllib.request.urlopen(rq,timeout=10) as resp:return {'status':resp.status,'body':resp.read().decode()}
     except urllib.error.HTTPError as e:return {'status':e.code,'body':e.read().decode()}
    if '/auth/v1/token' in url: data={'access_token':'test-'+str(i),'refresh_token':'fake','expires_at':time.time()+3600,'user':{'id':'test-'+str(i)}}
    elif 'gd_profiles' in url:data=[{'display_name':'Tester '+str(i),'favorites':[]}]
    elif 'gd_room_counts' in url:data=[{'room_id':j,'online_count':0} for j in range(3)]
    else:data={}
    return {'status':200,'body':json.dumps(data)}
   pg.expose_function('testBridge',bridge);pg.evaluate("""()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}});window.fetch=async(url,o={})=>{const r=await window.testBridge(String(url),o.method||'GET',o.headers||{},o.body||'');return new Response(r.body,{status:r.status,headers:{'Content-Type':'application/json'}})}}""");pg.set_content(html,wait_until='load',timeout=40000);pg.wait_for_function('Object.values(art).every(a=>a.complete&&a.naturalWidth)&&Object.values(animArt).every(a=>a.complete&&a.naturalWidth)');pg.locator('#startGame').click();pg.locator('#cloudMode').click();pg.locator('#cloudEmail').fill(f'tester{i}@example.invalid');pg.locator('#cloudPassword').fill('test-only-password');pg.locator('#cloudSignIn').click();pg.locator('#lobbyPage').wait_for(state='visible');pg.locator('[data-enter="0"]').click();pg.wait_for_function('document.querySelector("#front").hidden',timeout=15000);assert pg.evaluate('GDOnline.connected');assert pg.evaluate('GDOnline.seat')==i-1
  a,z=pages;a.wait_for_function('GDOnline.snapshot.players.filter(Boolean).length===2');z.wait_for_function('GDOnline.snapshot.players.filter(Boolean).length===2');assert a.locator('.s1 small').inner_text().startswith('YOU');assert z.locator('.s2 small').inner_text().startswith('YOU');a.locator('#up').click();z.wait_for_function('GDOnline.snapshot.cannons[0].power===2');a.locator('#laser').click();a.wait_for_timeout(200);a.locator('#fire').click();z.wait_for_function('GDOnline.snapshot.events.some(e=>e.kind==="laser"&&e.data.owner===0)');a.locator('#freeze').click();z.wait_for_function('GDOnline.snapshot.freezeUntil>GDOnline.snapshot.time');assert z.locator('#freeze').is_disabled();old_session=a.evaluate('GDOnline.session');a.evaluate('GDOnline.connected=false');a.wait_for_function('GDOnline.connected && GDOnline.session!=='+json.dumps(old_session));assert a.evaluate('GDOnline.seat')==0;a.screenshot(path=str(root.parent/'Golden_Dragon_V10_desktop.png'));z.screenshot(path=str(root.parent/'Golden_Dragon_V10_mobile.png'));a.locator('#lobbyExit').click();z.wait_for_function('GDOnline.snapshot.players[0]===null');assert a.locator('#lobbyPage').is_visible();a.locator('#logoutProfile').click();a.locator('#loginPage').wait_for(state='visible');a.locator('#localMode').click();a.locator('#practiceId').fill('Local Dragon');a.locator('#profileForm button[type=submit]').click();a.locator('[data-enter="1"]').click();a.wait_for_function('document.querySelector("#front").hidden');assert a.evaluate('!GDOnline.active&&game.room===1');a.locator('#up').click();assert a.evaluate('game.cannons[2].power===2');assert not errors,errors
  result={'two_browser_clients':True,'desktop_and_mobile':True,'shared_seats':True,'shared_cannon_power':True,'shared_laser_event':True,'shared_freeze':True,'client_reconnect_same_seat':True,'leave_updates_other_client':True,'local_practice_regression':True,'auth_gateway':'mock','transport':'browser requests relayed to actual local Node HTTP server','page_errors':errors};print(json.dumps(result,indent=2));(root/'TEST_RESULTS_V10_BROWSER.json').write_text(json.dumps(result,indent=2));b.close()
finally:
 proc.terminate();proc.wait(timeout=10)
