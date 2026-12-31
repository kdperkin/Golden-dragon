(function(root){'use strict';
// Original table accompaniment. Render a seamless eight-bar loop into Web Audio.
// Pure synthesis keeps the score offline and separate from imported recordings.
const styles=['Lantern Run','After Hours','Blue Room','Off'];
async function score(style,rate=24000){
 const beat=60/[116,84,104][style],n=Math.round(32*beat*rate),buf=new Float32Array(n);
 const tau=Math.PI*2;let seed=1783;
 function voice(kind,key,start,length,level,panDelay=0){
   const at=Math.round((start*beat+panDelay)*rate),hz=440*2**((key-69)/12);
   const dur=length*beat;
   for(let i=0;i<dur*rate;i++){
     const t=i/rate,u=t/dur,x=tau*hz*t;
     const noise=(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2147483648-1;
     let y,attack=.005,decay=4;
     if(kind==='drum')y=Math.sin(tau*(52*t+1.65*(1-Math.exp(-44*t))));
     if(kind==='hat')y=noise;
     if(kind==='rim')y=.52*noise+.4*Math.sin(x);
     if(kind==='bass'){y=Math.sin(x)+.16*Math.sin(2*x);decay=2}
     if(kind==='keys'){y=Math.sin(x+.52*Math.exp(-7*t)*Math.sin(2*x));decay=2;attack=.012}
     if(kind==='flute'){y=Math.sin(x+.06*Math.sin(32*t))+.12*Math.sin(2*x);attack=.045;decay=1.6}
     if(kind==='pluck'){y=.7*Math.sin(x)+.4*Math.sin(2.01*x)+.26*Math.sin(3*x)+.16*Math.sin(5.02*x);attack=.002}
     buf[(at+i)%n]+=level*y*Math.min(1,t/attack,(dur-t)/.025)*Math.exp(-decay*u);
   }
 }
 const chords=[
 [[38,57,62,66],[33,57,61,64],[35,54,59,62],[31,55,59,62]],
 [[38,53,60,64,69],[31,53,59,64,69],[36,52,59,62,67],[33,55,60,64,71]],
 [[41,57,60,64,67],[38,53,60,64,69],[31,53,57,62,70],[36,52,58,62,69]]
 ][style];
 const tune=[
 [[74,78,81,83,81,78],[76,0,73,76,81,76],[71,74,78,81,78,74],[79,81,83,86,81,79]],
 [[69,0,72,76,74,0],[71,69,0,67,64,0],[67,0,71,74,76,0],[72,71,67,0,64,67]],
 [[76,79,81,0,84,81],[77,76,72,69,0,72],[70,74,77,81,79,0],[76,74,70,69,0,67]]
 ][style];
 for(let bar=0;bar<8;bar++){
   await new Promise(resolve=>setTimeout(resolve,0));
   const b=bar*4,[root,...chord]=chords[bar%4];
   for(const j of style===2?[0,2.66]:[0,1.75,2.5])voice('drum',0,b+j,.52,.37);
   for(const j of [1,3])voice('rim',55,b+j,.26,.135);
   for(let j=0;j<8;j++)voice('hat',0,b+j/2+(j%2)*[0,.065,.16][style],.13,j%2?.034:.059);
   for(let j=0;j<4;j++)voice('bass',root+[0,style===2?4:12,7,style===2?9:7][j],b+j,.9,j%2?.135:.21);
   for(const j of style===0?[0,2]:[0,.66,2.5])for(const k of chord)voice('keys',k,b+j,j===0?1.45:.74,.063);
   const steps=style===2?[0,.66,1.66,2,2.66,3.66]:[0,.5,.75,1.5,2.5,3.25];
   tune[bar%4].forEach((key,i)=>{
     if(!key)return;
     const j=bar>=4&&i===2?key+12:key;
     const kind=style===0?(bar>=4&&i%2?'flute':'pluck'):style===1?'keys':'flute';
     voice(kind,j,b+steps[i],.79,.155);
     voice(kind,j,b+steps[i]+.75,.62,.037);
   });
 }
 for(let i=0;i<n;i++)buf[i]=Math.tanh(buf[i]*1.4);
 return buf;
}

class Sound{
 get styleName(){return styles[this.style]}
 stopScore(){this.revision=(this.revision||0)+1;if(this.track){this.track.stop();this.track.disconnect();this.track=null}}
 async playScore(){
  this.stopScore();
  if(!this.enabled||this.style===3||this.music&&!this.music.paused)return;
  const a=this.ctx,id=this.revision;
  this.loops??=[];
  const data=await (this.loops[this.style]??=score(this.style));
  if(id!==this.revision||!this.enabled)return;
  const buf=a.createBuffer(1,data.length,24000);
  buf.getChannelData(0).set(data);
  this.track=a.createBufferSource();this.track.buffer=buf;this.track.loop=true;
  this.track.connect(this.musicGain);this.track.start();
 }
 nextStyle(){
   this.style=(this.style+1)%styles.length;
   if(this.music)this.music.pause();
   this.suspendedMusic=false;this.playScore();
 }

 constructor(){this.style=0;this.enabled=false;this.ctx=null;this.levels={effects:.65,ambience:.35,music:.4};this.last={};this.music=null;this.musicURL=null;this.suspendedMusic=false;this.count=0;}
 async enable(on){root.GDSoundOff=!on;if(on){if(!this.ctx){const AC=root.AudioContext||root.webkitAudioContext;if(!AC)throw Error('Web Audio unavailable');this.ctx=new AC();this.master=this.ctx.createGain();this.master.gain.value=0;this.master.connect(this.ctx.destination);this.musicGain=this.ctx.createGain();this.musicGain.gain.value=this.levels.music*.48;this.musicGain.connect(this.master);this.fx=this.ctx.createGain();this.fx.gain.value=this.levels.effects*.48;this.fx.connect(this.master);this.amb=this.ctx.createGain();this.amb.gain.value=this.levels.ambience*.15;this.amb.connect(this.master);const buffer=this.ctx.createBuffer(1,this.ctx.sampleRate*2,this.ctx.sampleRate),a=buffer.getChannelData(0);let p=0;for(let i=0;i<a.length;i++){p=.97*p+.03*(Math.random()*2-1);a[i]=p*3;}this.noise=buffer;const source=this.ctx.createBufferSource();source.buffer=buffer;source.loop=true;const filter=this.ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=210;source.connect(filter);filter.connect(this.amb);source.start();}await this.ctx.resume();this.enabled=true;if(!this.track)this.playScore();this.master.gain.setTargetAtTime(1,this.ctx.currentTime,.03);}else{this.enabled=false;if(this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.03);}return this.enabled;}
 volume(k,v){this.levels[k]=Math.max(0,Math.min(1,v));if(this.ctx&&k==='effects')this.fx.gain.setTargetAtTime(this.levels[k]*.48,this.ctx.currentTime,.02);if(this.ctx&&k==='ambience')this.amb.gain.setTargetAtTime(this.levels[k]*.15,this.ctx.currentTime,.02);if(this.musicGain&&k==='music')this.musicGain.gain.value=this.levels.music*.48;if(this.music&&k==='music')this.music.volume=this.levels.music;}
 tone(from,to,dur,gain,type='sine',delay=0){const t=this.ctx.currentTime+delay,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(20,from),t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(this.fx);o.start(t);o.stop(t+dur+.02);}
 hiss(dur,gain,freq,type='bandpass'){const t=this.ctx.currentTime,s=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();s.buffer=this.noise;f.type=type;f.frequency.value=freq;f.Q.value=.8;g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);g.connect(this.fx);s.start(t);s.stop(t+dur+.01);}
 event(kind,data={}){if(!this.enabled||!this.ctx||this.ctx.state!=='running')return;const t=this.ctx.currentTime,key=kind+(data.owner??'');if(t-(this.last[key]??-100)<({shot:.12,laser:.16,impact:.12,reward:.15,entrance:1,school:1,transform:1,freeze:1}[kind]??.1))return;this.last[key]=t;this.count++;const g=data.owner!==undefined&&data.owner!==2?.22:.6;switch(kind){case'shot':this.tone(280+data.power*12,58,.15,g*.45,'triangle');this.hiss(.13,g*.35,1500);break;case'laser':this.tone(1100,260,.19,g*.24,'sawtooth');this.tone(680,160,.15,g*.2,'triangle');this.hiss(.16,g*.23,2500);break;case'impact':this.hiss(.085,g*.3,1250);this.tone(150,45,.12,g*.3,'sine');break;case'reward':this.hiss(.32,g*.35,540,'lowpass');this.tone(95,35,.34,g*.45,'sine');for(let i=0;i<3;i++)this.tone(1900+i*230,1000+i*150,.17,g*.18,'sine',i*.075);break;case'entrance':this.hiss(.75,.18,600,'lowpass');this.tone(110,48,.7,.27,'triangle');break;case'transform':this.hiss(.7,.22,1450);this.tone(170,940,.65,.23,'triangle');this.tone(130,42,.4,.22,'sine',.45);break;case'freeze':this.tone(2100,420,.55,.16,'sine');this.hiss(.45,.16,3000);break;case'school':this.hiss(.5,.13,480,'lowpass');break;}}
 loadMusic(file){this.stopScore();this.suspendedMusic=false;if(this.music)this.music.pause();if(this.musicURL)URL.revokeObjectURL(this.musicURL);this.musicURL=URL.createObjectURL(file);this.music=new Audio(this.musicURL);this.music.loop=true;this.music.volume=this.levels.music;}
 async toggleMusic(){if(!this.music)return false;if(this.music.paused){this.stopScore();await this.music.play();return true;}this.music.pause();return false;}
 suspend(){if(this.ctx)this.ctx.suspend().catch(()=>{});if(this.music&&!this.music.paused){this.suspendedMusic=true;this.music.pause();}}
 resume(){if(this.enabled&&this.ctx)this.ctx.resume().catch(()=>{});if(this.suspendedMusic&&this.music){this.music.play().catch(()=>{});this.suspendedMusic=false;}}
}
root.GDAudio={Sound,score};if(typeof module!=='undefined')module.exports=root.GDAudio;
})(typeof window!=='undefined'?window:globalThis);
