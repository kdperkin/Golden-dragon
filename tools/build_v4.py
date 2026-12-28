from pathlib import Path
from PIL import Image,ImageDraw,ImageEnhance
import numpy as np, math, json, re
root=Path(__file__).resolve().parents[1]; src=root/'assets/sprites'; out=root/'assets/animations'; manifest=json.loads((out/'manifest.json').read_text())
# Reuse existing original silver-shark artwork, recolor its armor for dark variant.
im=Image.open(src/'silver.png').convert('RGBA'); a=np.asarray(im).copy(); lum=a[:,:,:3].mean(axis=2); a[:,:,:3]=np.clip(np.stack([lum*.34,lum*.65,lum*.79],axis=2),0,255).astype('uint8'); Image.fromarray(a).save(src/'dark.png')
# New independently drawn interim silhouettes, supersampled for crisp edges.
for name in ['puffer','octopus','pink_round']:
 im=Image.new('RGBA',(320,240)); d=ImageDraw.Draw(im)
 if name=='octopus':
  for j in range(8):
   ang=math.pi*(.05+j*.13); pts=[(160+math.cos(ang)*k,105+math.sin(ang)*k+math.sin(k/17+j)*12) for k in range(10,110,4)];d.line(pts,fill='#54234e',width=22);d.line(pts,fill='#d3539b',width=15)
   for x,y in pts[::4]:d.ellipse((x-4,y-4,x+4,y+4),fill='#ffb2cf')
  d.ellipse((108,31,212,139),fill='#9b2d74',outline='#f794c7',width=4);d.ellipse((124,43,187,93),fill='#c74a9b');d.ellipse((177,83,199,105),fill='#ffca75');d.ellipse((185,87,197,101),fill='#24132a')
 else:
  pink=name=='pink_round'; base='#c95b9d' if pink else '#d69a24'; hi='#ffd0e6' if pink else '#ffe599'; low='#783461' if pink else '#8d5214'
  d.polygon([(95,120),(29,78),(42,122),(29,168)],fill=base,outline=hi,width=4)
  if not pink:
   for j in range(17):
    t=j*math.tau/17; x=157+math.cos(t)*89;y=119+math.sin(t)*75;d.polygon([(x-8,y-9),(x+math.cos(t)*19,y+math.sin(t)*19),(x+8,y+9)],fill=hi,outline=low,width=2)
  d.ellipse((70,42,251,198),fill=low,outline=hi,width=3);d.ellipse((80,47,245,180),fill=base);d.ellipse((103,61,224,136),fill=hi)
  for j in range(12):
   x=100+(j*31)%100;y=80+(j*23)%82;d.ellipse((x,y,x+9,y+6),fill=low if not pink else '#f8a6d6')
  d.ellipse((206,84,239,117),fill='#fff1bc',outline=low,width=3);d.ellipse((222,89,237,112),fill='#22132a');d.ellipse((241,124,256,137),fill=low)
 im=im.crop(im.getbbox());im.save(src/(name+'.png'))
# Build new swim atlases from current art. Reuse V3's deformation math without reprocessing old atlases.
import cv2
for name,rate,amp in [('dark',1.3,.18),('puffer',2.1,.09),('octopus',1.4,.12),('pink_round',1.8,.11)]:
 im=Image.open(src/(name+'.png')).convert('RGBA'); im.thumbnail((320,210)); bw,bh=im.size; pad=round(bh*.35)+5;w,h=bw+2*pad,bh+2*pad;base=Image.new('RGBA',(w,h));base.alpha_composite(im,(pad,pad));a=np.asarray(base,dtype=np.float32)/255;a[:,:,:3]*=a[:,:,3:4];y,x=np.mgrid[:h,:w].astype('float32');u=np.clip((x-pad)/bw,0,1);v=(y-pad)/bh;sheet=Image.new('RGBA',(w*4,h*4))
 for i in range(16):
  t=i*math.tau/16; weight=np.clip((v-.35)*1.6,0,1) if name=='octopus' else (1-u)**1.8;dy=bh*amp*weight*np.sin(t-u*3);dx=bw*.025*weight*np.cos(t-u*4);b=cv2.remap(a,(x-dx).astype('float32'),(y-dy).astype('float32'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT);alpha=b[:,:,3:4];b[:,:,:3]=np.divide(b[:,:,:3],alpha,out=np.zeros_like(b[:,:,:3]),where=alpha>1e-5);sheet.paste(Image.fromarray(np.clip(b*255+.5,0,255).astype('uint8')),((i%4)*w,(i//4)*h))
 sheet.save(out/(name+'.png'));manifest[name]=dict(file=name+'.png',columns=4,rows=4,frames=16,width=w,height=h,cyclesPerSecond=rate,baseWidth=bw,kind='swim')
# Cat: use cleaned head and collar from existing V2 sprite; draw a new articulated quadruped body.
raw=Image.open(src/'cat.png').convert('RGBA'); mask=Image.new('L',raw.size);d=ImageDraw.Draw(mask);d.polygon([(111,35),(133,18),(148,0),(175,25),(210,0),(231,31),(231,105),(211,133),(195,161),(163,160),(112,136),(94,100)],fill=255);a=np.asarray(raw).copy();a[:,:,3]=(a[:,:,3].astype(float)*np.asarray(mask)/255).astype('uint8');head=Image.fromarray(a).crop((91,0,231,162)).resize((111,128),Image.Resampling.LANCZOS)
w,h=320,240;sheet=Image.new('RGBA',(w*4,h*4));
for i in range(16):
 t=i*math.tau/16;bob=round(3*math.cos(t*2));im=Image.new('RGBA',(w,h));d=ImageDraw.Draw(im)
 def leg(x,phase,far):
  s=math.sin(t+phase);lift=max(0,math.cos(t+phase));hip=(x,133+bob);knee=(x+s*13,170+bob-lift*8);foot=(x+s*26,209-lift*22);color='#15132c' if far else '#302746';edge='#0b0d1d';d.line([hip,knee,foot],fill=edge,width=22);d.line([hip,knee,foot],fill=color,width=15);d.ellipse((foot[0]-8,foot[1]-6,foot[0]+16,foot[1]+6),fill=color,outline='#a67b36',width=2);d.line((foot[0]-4,foot[1]-17,foot[0]+8,foot[1]-14),fill='#d8a54b',width=5)
 # Far legs, sweeping tail, torso, near legs, head.
 leg(105,math.pi,True);leg(220,0,True);pts=[(85-k*.85,128-k*.43+math.sin(k/24+t)*10) for k in range(0,77,4)];d.line(pts,fill='#17152d',width=15);d.line(pts,fill='#504066',width=6);d.ellipse((67,89+bob,244,155+bob),fill='#211a37',outline='#54416c',width=3);d.ellipse((84,94+bob,227,132+bob),fill='#34284b');leg(99,0,False);leg(215,math.pi,False);d.ellipse((196,86+bob,252,147+bob),fill='#211a37');im.alpha_composite(head,(190,14+bob));sheet.paste(im,((i%4)*w,(i//4)*h))
sheet.save(out/'cat.png');manifest['cat']=dict(file='cat.png',columns=4,rows=4,frames=16,width=w,height=h,cyclesPerSecond=1.35,baseWidth=300,kind='walk')
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n');p=root/'animation.js';s=p.read_text();s=re.sub(r'const profiles=.*?;\n',lambda m:'const profiles='+json.dumps(manifest,separators=(',',':'))+';\n',s,count=1);p.write_text(s)
