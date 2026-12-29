// Golden Dragon — phone & tablet support (28 Dec 2026).
// - Landscape: the table fills the screen inside the safe area (notch / home bar).
// - Phone held upright (or rotation lock on): the whole game turns 90° so it still plays full size.
// - Full-screen button where the browser allows it (Android, iPad, desktop); on Android it also locks landscape.
// - No pinch/double-tap zoom, pull-to-refresh, long-press menus or text selection on the table.
(function(){
'use strict';
const root=document.documentElement;
const touch=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
// The table is as wide as the screen (16:9 up to 2.4:1), so it fills it without stretching. Fixed when the page loads.
const phoneW=Math.max(innerWidth,innerHeight),phoneH=Math.min(innerWidth,innerHeight),shape=touch()?phoneW/phoneH:innerWidth/innerHeight;
window.GD_W=Math.round(720*Math.min(2.4,Math.max(16/9,shape||16/9)));
let reshape=0;
function fitShape(){const now=touch()?Math.max(innerWidth,innerHeight)/Math.min(innerWidth,innerHeight):innerWidth/innerHeight,made=window.GD_W/720,want=Math.min(2.4,Math.max(16/9,now));
 root.style.setProperty('--ar',Math.min(made*1.1,Math.max(made*.9,want)).toFixed(4));
 clearTimeout(reshape);if(Math.abs(want/made-1)>.1&&!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName||''))reshape=setTimeout(()=>{ // turned the phone or resized the window: rebuild at the new shape, same table
  if(!window.CW?.active||document.getElementById('cwFunds')?.style.display==='grid')return;try{if(!window.GDFront?.active)sessionStorage.setItem('gdEnter',String(game.room))}catch{}location.reload()},700);}
function fit(){fitShape();const portrait=innerHeight>innerWidth*1.05;root.classList.toggle('touch',touch());root.classList.toggle('rotate',portrait&&touch());}
addEventListener('resize',fit);addEventListener('orientationchange',()=>setTimeout(fit,60));if(window.visualViewport)visualViewport.addEventListener('resize',fit);fit();
// Map a screen point into table coordinates, including the 90° turn.
window.GDMobile={rotated:()=>root.classList.contains('rotate'),
 toTable(ev,el,W,H){const r=el.getBoundingClientRect();if(root.classList.contains('rotate'))return {x:(ev.clientY-r.top)*W/r.height,y:(r.right-ev.clientX)*H/r.width};return {x:(ev.clientX-r.left)*W/r.width,y:(ev.clientY-r.top)*H/r.height};}};
// Stop iOS pinch / double-tap zoom (iOS ignores user-scalable=no).
for(const t of ['gesturestart','gesturechange','gestureend'])document.addEventListener(t,e=>e.preventDefault(),{passive:false});
let lastTouch=0;document.addEventListener('touchend',e=>{const now=Date.now();if(now-lastTouch<320&&!e.target.closest('input,textarea,select'))e.preventDefault();lastTouch=now;},{passive:false});
document.addEventListener('contextmenu',e=>{if(e.target.closest('#game')&&!e.target.closest('input,textarea'))e.preventDefault();});
// Full screen
function canFull(){return !!(document.fullscreenEnabled||document.webkitFullscreenEnabled)}
async function goFull(){const el=document.documentElement;try{if(document.fullscreenElement||document.webkitFullscreenElement){await (document.exitFullscreen||document.webkitExitFullscreen).call(document);return}
  await (el.requestFullscreen||el.webkitRequestFullscreen).call(el,{navigationUI:'hide'});if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape').catch(()=>{});}catch(e){}}
addEventListener('DOMContentLoaded',()=>{const b=document.getElementById('fullscreenButton');if(!b)return;if(!canFull()){b.hidden=true;return}b.onclick=goFull;
 const sync=()=>b.setAttribute('aria-pressed',String(!!(document.fullscreenElement||document.webkitFullscreenElement)));document.addEventListener('fullscreenchange',sync);document.addEventListener('webkitfullscreenchange',sync);});
})();
