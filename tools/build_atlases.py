"""Create original 2D animation atlases from the V2 interim sprites. Requires Pillow, NumPy, OpenCV."""
from pathlib import Path
import math,json
import numpy as np
import cv2
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]; SRC=ROOT/'assets/sprites'; OUT=ROOT/'assets/animations'; OUT.mkdir(exist_ok=True)
N=16; COLS=4; manifest={}
# cycles per second, tail amplitude relative to height, body flexibility
profiles={'koi':(2.7,.22,.6),'striped':(3.3,.23,.65),'purple':(3.0,.22,.65),'silver':(1.45,.20,.48),'golden':(1.12,.19,.42),'rose':(1.35,.21,.5),'ray':(1.65,.13,.25),'turtle':(1.05,.15,.08)}
def smooth(x):
 x=np.clip(x,0,1); return x*x*(3-2*x)
def warp(img,dx,dy):
 a=np.asarray(img,dtype=np.float32)/255.; a[:,:,:3]*=a[:,:,3:4]; h,w=a.shape[:2]; y,x=np.mgrid[:h,:w].astype(np.float32)
 b=cv2.remap(a,(x-dx).astype('float32'),(y-dy).astype('float32'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
 alpha=b[:,:,3:4]; b[:,:,:3]=np.divide(b[:,:,:3],alpha,out=np.zeros_like(b[:,:,:3]),where=alpha>1e-5)
 return Image.fromarray(np.clip(b*255+.5,0,255).astype('uint8'))
def save(name,frames,rate,base,kind):
 w,h=frames[0].size; atlas=Image.new('RGBA',(w*COLS,h*4));
 for i,im in enumerate(frames): atlas.paste(im,((i%COLS)*w,(i//COLS)*h))
 atlas.save(OUT/f'{name}.png',optimize=True);manifest[name]={'file':f'{name}.png','columns':4,'rows':4,'frames':N,'width':w,'height':h,'cyclesPerSecond':rate,'baseWidth':base,'kind':kind}
for name,(rate,amp,flex) in profiles.items():
 im=Image.open(SRC/f'{name}.png').convert('RGBA'); im.thumbnail((340,230),Image.Resampling.LANCZOS); bw,bh=im.size; pad=max(12,round(bh*.32)); w=bw+2*pad;h=bh+2*pad
 base=Image.new('RGBA',(w,h));base.alpha_composite(im,(pad,pad)); y,x=np.mgrid[:h,:w].astype(np.float32);u=np.clip((x-pad)/bw,0,1);v=(y-pad-bh/2)/(bh/2);rear=(1-u)**1.65;edge=smooth((abs(v)-.25)/.65);frames=[]
 for i in range(N):
  p=i*math.tau/N; dx=np.zeros_like(x);dy=np.zeros_like(y)
  if name=='ray':
   # Keep head and center stable, flex both outer wings with phase lag.
   dy=bh*.14*edge*np.sign(v)*np.sin(p-u*1.7)+bh*.035*rear*np.sin(p-2*u);dx=bw*.022*edge*np.cos(p-u*2)
  elif name=='turtle':
   # Shell stays rigid; mask side flippers and sweep in opposition.
   lower=smooth((v-.12)/.8);upper=smooth((-v-.65)/.45);flap=lower+upper*.35
   dx=bw*.08*flap*np.sin(p+u*4);dy=bh*.10*flap*np.cos(p+u*4)
  else:
   dy=bh*amp*rear*np.sin(p-(1-u)*2.7)+bh*.045*flex*edge*np.sin(p*2-u*4)
   dx=bw*.035*rear*np.cos(p-(1-u)*2)+bw*.014*edge*np.sin(p+u*5)
  frames.append(warp(base,dx,dy))
 save(name,frames,rate,bw,'swim')
# Use the existing upper-body image; remove neighboring cutout residue and construct articulated legs.
raw=Image.open(SRC/'mummy.png').convert('RGBA');mask=Image.new('L',raw.size);d=ImageDraw.Draw(mask);d.polygon([(0,0),(342,0),(342,161),(296,156),(278,150),(261,156),(254,175),(256,187),(218,201),(172,202),(142,190),(110,179),(0,220)],fill=255)
a=np.asarray(raw).copy();a[:,:,3]=(a[:,:,3].astype(float)*np.asarray(mask)/255).astype('uint8');raw=Image.fromarray(a);raw=raw.crop((0,0,342,206));raw=raw.resize((274,165),Image.Resampling.LANCZOS)
W,H=320,292;frames=[]
def limb(draw,p,q,width,shade):
 p=np.array(p);q=np.array(q);v=q-p;L=np.linalg.norm(v);n=np.array([-v[1],v[0]])/max(L,1); outline='#45352e' if shade else '#574132'; mid='#8d775c' if shade else '#c4ad86'; hi='#b8a58a' if shade else '#ead6af'
 draw.line([tuple(p),tuple(q)],fill=outline,width=width+4);r=width/2+1
 for a in (p,q):draw.ellipse((a[0]-r,a[1]-r,a[0]+r,a[1]+r),fill=outline)
 draw.line([tuple(p),tuple(q)],fill=mid,width=width);draw.line([tuple(p-n*width*.17),tuple(q-n*width*.17)],fill=hi,width=max(2,width//3))
 for t in np.arange(.1,.95,.17):
  a=p+v*t; b=a-n*width*.44;z=a+n*width*.44+v*.035;draw.line([tuple(b),tuple(z)],fill=outline,width=2);draw.line([tuple(b+v*.035),tuple(z+v*.035)],fill=hi,width=1)
for i in range(N):
 p=i*math.tau/N; bob=3*(1-math.cos(2*p));frame=Image.new('RGBA',(W,H));d=ImageDraw.Draw(frame)
 for off,far in [(math.pi,True),(0,False)]:
  t=p+off;stride=math.sin(t);lift=max(0,math.cos(t)); hip=(153+(-10 if far else 10),151+bob);foot=(hip[0]+stride*37,265-lift*29-(5 if far else 0));knee=((hip[0]+foot[0])/2+12*lift,209-lift*11+bob/2)
  limb(d,hip,knee,25 if far else 29,far);limb(d,knee,foot,19 if far else 22,far)
  d.rounded_rectangle((foot[0]-9,foot[1]-7,foot[0]+21,foot[1]+7),radius=5,fill='#9d866a' if far else '#cfb78f',outline='#514032',width=2);d.line((foot[0]+2,foot[1]-5,foot[0]+4,foot[1]+5),fill='#715c48',width=2)
 # Subtle torso lean plus independent local arm warping (existing art has outstretched arms).
 y,x=np.mgrid[:raw.height,:raw.width].astype(np.float32);left=smooth((125-x)/125);right=smooth((x-205)/69);weight=smooth((y-38)/90);dx=(left-right)*weight*4*math.cos(p);dy=(left-right)*weight*9*math.sin(p);upper=warp(raw,dx,dy);upper=upper.rotate(2.5*math.sin(p),resample=Image.Resampling.BICUBIC,expand=False)
 frame.alpha_composite(upper,(14,round(7+bob)));frames.append(frame)
save('mummy',frames,1.05,274,'walk');(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
