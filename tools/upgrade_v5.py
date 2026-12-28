from pathlib import Path
import json,re
from PIL import Image
import numpy as np
r=Path(__file__).resolve().parents[1]
def patch(name, pairs):
 p=r/name;s=p.read_text()
 for old,new in pairs:
  assert old in s,(name,old);s=s.replace(old,new,1)
 p.write_text(s)
# An original cyan variation of our own striped artwork, alpha unchanged.
for folder in ['sprites','animations']:
 p=r/'assets'/folder/'striped.png';im=Image.open(p).convert('RGBA');a=np.array(im);rgb=a[:,:,:3].astype(float);l=rgb[:,:,0]*.25+rgb[:,:,1]*.50+rgb[:,:,2]*.25
 a[:,:,:3]=np.stack([np.clip(l*.54+8,0,255),np.clip(l*1.22+15,0,255),np.clip(l*1.35+27,0,255)],axis=-1).astype('uint8');Image.fromarray(a).save(p.with_name('cyan.png'))
p=r/'assets/animations/manifest.json';m=json.loads(p.read_text());m['cyan']={**m['striped'],'file':'cyan.png','cyclesPerSecond':3.4};p.write_text(json.dumps(m,indent=2))
p=r/'animation.js';s=p.read_text();s=re.sub(r'const profiles=.*?;\n','const profiles='+json.dumps(m,separators=(',',':'))+';\n',s,count=1);p.write_text(s)
patch('engine.js',[
("points:50}];const regular", "points:50},{name:'Cyan school fish',color:'#63eaff',size:20,hp:3,points:30}];const regular"),
('this.specialAt=9;this.fish=[]','this.specialAt=9;this.schoolAt=4;this.schoolSerial=0;this.fish=[]'),
('nearest(x,y){','emit(kind,data={}){if(this.onEvent)this.onEvent(kind,data)}spawnSchool(){const dir=this.random()<.5?1:-1, y=210+this.random()*280, speed=75+this.random()*25, id=++this.schoolSerial, phase=this.random()*6.28;const offsets=[[0,0],[-35,-25],[-35,25],[-70,-46],[-70,0],[-70,46],[-105,-22],[-105,22]];for(const [dx,dy] of offsets){let f=this.spawn(12,dir===1?-30:W+30);f.x+=dx*dir;f.y=y+dy;f.dir=dir;f.speed=speed;f.phase=phase;f.school=id;f.schoolBaseY=y+dy;f.schoolPhase=phase;}this.emit("school",{id});return id}nearest(x,y){'),
('c.last=this.time;c.angle','c.last=this.time;this.emit(laser?"laser":"shot",{owner:i,power:c.power});c.angle'),
('f.health-=damage;','f.health-=damage;this.emit("impact",{owner:i});'),
('this.score[i]+=f.points;','this.score[i]+=f.points;this.emit("reward",{owner:i,special:!!f.special});'),
('freeze(){this.freezeUntil=this.time+3}','freeze(){this.freezeUntil=this.time+3;this.emit("freeze")}'),
('this.specialAt=this.time+12}while','this.specialAt=this.time+12;this.emit("entrance")}if(this.time>=this.schoolAt&&this.time>=this.freezeUntil){this.spawnSchool();this.schoolAt=this.time+13}while'),
('f.y+=Math.sin(f.age*2+f.phase)*12*dt','if(f.school)f.y=f.schoolBaseY+Math.sin(f.age*1.65+f.schoolPhase)*24;else f.y+=Math.sin(f.age*2+f.phase)*12*dt'),
('f.x>-f.size*3&&f.x<W+f.size*3','f.x>-(f.school?180:f.size*3)&&f.x<W+(f.school?180:f.size*3)')])
patch('index.html',[
('</style>','''#audioButton{position:absolute;left:1%;top:25%;width:8%;padding:.5em .1em}#audioMenu{position:absolute;inset:0;background:#12091be8;display:grid;place-items:center;z-index:4}#audioMenu[hidden]{display:none}#audioMenu .dialog{width:min(90%,540px);max-height:96%;overflow:auto;gap:8px;text-align:left;padding:12px}#audioMenu .dialog p{margin:0;font-size:clamp(9px,1.25vw,14px)}#audioMenu a{color:#f4d57c}#audioMenu label{display:flex;align-items:center;gap:8px;font-size:clamp(10px,1.3vw,14px)}#audioMenu input[type=range]{flex:1;min-width:30px;accent-color:#edb947}#audioMenu input[type=file]{max-width:100%;font-size:12px}#audioStatus{color:#b8d9f7;min-height:1em}#cinematicLabel{position:absolute;top:21%;left:26%;width:48%;text-align:center;pointer-events:none;color:#fff2b1;font-weight:900;letter-spacing:.1em;font-size:clamp(11px,2.4vw,30px);text-shadow:0 2px 3px #1a071d,0 0 12px #ef9e18;opacity:0;transition:opacity .15s}#cinematicLabel.visible{opacity:1}@media(orientation:portrait){#audioMenu .dialog{gap:3px;padding:5px}#audioMenu .dialog p{font-size:8px}#audioMenu label{font-size:9px}#audioMenu h2{font-size:13px}#audioMenu button{min-height:16px;padding:2px}}
</style>'''),
('<div id="hint">','<button id="audioButton" aria-label="Audio settings">AUDIO</button><div id="cinematicLabel" aria-hidden="true"></div><div id="hint">'),
('</main><script src="engine.js">','''<div id="audioMenu" hidden><div class="dialog" role="dialog" aria-label="Audio settings"><h2>Audio &amp; music</h2><button id="soundToggle" aria-pressed="false">Sound: OFF — tap to enable</button><label>Effects <input id="sfxVolume" type="range" min="0" max="100" value="65"></label><label>Ambience <input id="ambientVolume" type="range" min="0" max="100" value="35"></label><label>Music <input id="musicVolume" type="range" min="0" max="100" value="40"></label><label>Import licensed music <input id="musicFile" type="file" accept="audio/*"></label><button id="musicToggle" disabled aria-pressed="false">Play / pause music</button><p id="audioStatus" role="status">Sound starts only after you enable it. No music is bundled.</p><p>Suggested track: <a href="https://www.incompetech.com/music/royalty-free/index.html?isrc=USUAN1100564" target="_blank" rel="noopener">Desert City — Kevin MacLeod</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Download from the artist and import the file. Credit music used in your release.</p><button id="audioClose">Return to table</button></div></div></main><script src="engine.js">'''),
('<script src="game.js"></script>','<script src="audio.js"></script><script src="cinematic.js"></script><script src="game.js"></script>')])
patch('game.js',[
("pink_round:'sprites/pink_round.png'","pink_round:'sprites/pink_round.png',cyan:'sprites/cyan.png'"),
("'Pink round fish':'pink_round'","'Pink round fish':'pink_round','Cyan school fish':'cyan'"),
('const bubbles=','const sound=new GDAudio.Sound();game.onEvent=(kind,data)=>sound.event(kind,data);let lastScene="idle";\nconst bubbles='),
("function loop(now){let dt=(now-last)/1000;last=now;if($('roomMenu').hidden){","function loop(now){let dt=(now-last)/1000;last=now;if($('roomMenu').hidden&&$('audioMenu').hidden){"),
('background();for(let f of game.fish)fish(f);character((characterClock*24)%1500-100,405,false);character(1380-(characterClock*29)%1500,470,true);game.cannons.forEach(cannon);effects();','''background();for(let f of game.fish)fish(f);const scene=GDCinematic.state(characterClock);if(scene.stage!==lastScene){if(scene.stage==='transform')sound.event('transform');lastScene=scene.stage;}if(scene.mummyAlpha>0){c.save();c.globalAlpha=scene.mummyAlpha;character(scene.x,scene.y,false);c.restore();}character(1380-(characterClock*29)%1500,470,true);game.cannons.forEach(cannon);GDCinematic.render(c,scene,game.cannons[2],art.cannon,game.time);$('cinematicLabel').textContent=scene.label;$('cinematicLabel').classList.toggle('visible',!!scene.label);effects();'''),
("$('roomMenu').hidden=true;say('Practice table changed')","$('roomMenu').hidden=true;lastScene='idle';say('Practice table changed')"),
('function loop(now)', '''$('audioButton').onclick=()=>{$('audioMenu').hidden=false;held=false};$('audioClose').onclick=()=>{$('audioMenu').hidden=true};$('soundToggle').onclick=async()=>{try{await sound.enable(!sound.enabled);toggle('soundToggle',sound.enabled);$('soundToggle').textContent='Sound: '+(sound.enabled?'ON':'OFF');$('audioStatus').textContent=sound.enabled?'Effects and underwater ambience enabled.':'Sound muted.'}catch(e){$('audioStatus').textContent='Unable to start audio: '+e.message}};for(const [id,k] of [['sfxVolume','effects'],['ambientVolume','ambience'],['musicVolume','music']]){$(id).oninput=()=>sound.volume(k,+$(id).value/100);}$('musicFile').onchange=()=>{const file=$('musicFile').files[0];if(file){sound.loadMusic(file);$('musicToggle').disabled=false;toggle('musicToggle',false);$('audioStatus').textContent='Loaded '+file.name+' — tap Play / pause music.'}};$('musicToggle').onclick=async()=>{try{const playing=await sound.toggleMusic();toggle('musicToggle',playing);$('audioStatus').textContent=playing?'Imported music playing.':'Music paused.'}catch(e){$('audioStatus').textContent='Music could not play: '+e.message}};document.addEventListener('visibilitychange',()=>{if(document.hidden){sound.suspend();held=false;}else sound.resume();});
function loop(now)''')])
# preserve outer alpha in character function
patch('game.js',[('c.globalAlpha=.9;c.fillStyle=grad','c.globalAlpha*=.9;c.fillStyle=grad')])
patch('tools/build_offline.py',[("'visual.js','game.js'","'visual.js','audio.js','cinematic.js','game.js'")])
