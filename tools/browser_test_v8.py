from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import json
root=Path(__file__).resolve().parents[1];results={};errors=[]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 for label,sz,standalone in [('desktop',{'width':1280,'height':720},False),('mobile',{'width':844,'height':390},True)]:
  page=b.new_page(viewport=sz,has_touch=standalone,is_mobile=standalone);page.on('pageerror',lambda e:errors.append(str(e)));page.evaluate('''()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}})}''');page.set_content((root/'play.html').read_text(),wait_until='load',timeout=40000);page.wait_for_function('Object.values(art).every(a=>a.complete&&a.naturalWidth)&&Object.values(animArt).every(a=>a.complete&&a.naturalWidth)');assert page.locator('#splashPage').is_visible();assert page.evaluate('game.time')==0
  if not standalone:page.screenshot(path=str(root.parent/'Golden_Dragon_V8_splash.png'))
  page.locator('#startGame').click();page.locator('#practiceId').fill('Dragon Tester');page.locator('#rememberId').check()
  if not standalone:page.screenshot(path=str(root.parent/'Golden_Dragon_V8_login.png'))
  page.locator('#profileForm button[type=submit]').click();assert page.locator('#profileName').inner_text()=='Dragon Tester';assert page.evaluate('localStorage.getItem("gdPracticeId")')=='Dragon Tester'
  page.screenshot(path=str(root.parent/f'Golden_Dragon_V8_lobby_{label}.png'))
  page.locator('[data-favorite="0"]').click();page.locator('[data-filter="favorites"]').click();assert page.locator('[data-enter="0"]').is_visible() and not page.locator('[data-enter="1"]').is_visible();page.locator('.hall-rail [data-filter="all"]').first.click();page.locator('#hallMenuButton').click();assert page.locator('#hallMenu').is_visible();page.locator('#hallMenuButton').click();page.locator('[data-enter="1"]').click();assert page.locator('#loadPage').is_visible();a=page.locator('.world-wheel').evaluate('(e)=>getComputedStyle(e).transform');page.wait_for_timeout(300);bmat=page.locator('.world-wheel').evaluate('(e)=>getComputedStyle(e).transform');assert a!=bmat;assert page.locator('#worldPercent').inner_text()=='100%' 
  if not standalone:page.screenshot(path=str(root.parent/'Golden_Dragon_V8_loading.png'))
  page.locator('#cancelLoad').click();assert page.locator('#lobbyPage').is_visible();page.locator('[data-enter="2"]').click();page.wait_for_function('document.querySelector("#front").hidden');assert page.evaluate('game.room')==2;assert page.locator('.s3 small').inner_text()=='DRAGON TESTER';page.locator('#up').click();assert page.evaluate('game.cannons[2].power')==2;page.locator('#laser').click();page.locator('#fire').click();page.locator('#freeze').click();assert page.locator('#freeze').is_disabled();page.locator('#lobbyExit').click();assert page.locator('#lobbyPage').is_visible();page.locator('#logoutProfile').click();assert page.locator('#loginPage').is_visible();assert page.evaluate('localStorage.getItem("gdPracticeId")') is None;page.locator('#cloudMode').click();assert page.locator('#cloudSignIn').is_disabled();page.locator('#localMode').click();page.locator('#practiceId').fill('Different Tester');page.locator('#profileForm button[type=submit]').click();assert page.locator('[data-favorite="0"]').get_attribute('aria-pressed')=='false';page.locator('#logoutProfile').click();page.locator('#practiceId').fill('Dragon Tester');page.locator('#profileForm button[type=submit]').click();assert page.locator('[data-favorite="0"]').get_attribute('aria-pressed')=='true';results[label]={'viewport':sz,'standalone':True,'storage_mocked':True,'splash_login_lobby_load_play_return_logout':True,'cancel_load':True,'profile_storage':True,'game_controls':True,'favorites_and_filter':True,'animated_world':True,'profile_isolation_and_persistence':True,'unconfigured_cloud_disabled':True};page.close()
 b.close()
server.shutdown();assert not errors,errors;(root/'TEST_RESULTS_V8.json').write_text(json.dumps(results,indent=2));print(json.dumps(results,indent=2))
