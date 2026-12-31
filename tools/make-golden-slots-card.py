# The lobby's third card: Kung Fu Meow taken out, Golden Slots put in (owner, 2026-12-31). Frame, HOT ribbon, JACKPOT badge, heart and
# bar are the original picture's; the scene is built from the owner's own slot art. Font: Luckiest Guy (Apache 2.0), path in argv[1].
import sys, math
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageEnhance
K = 4; X, Y, W, H = 1290, 110, 380, 670; src = Image.open('assets/source/lobby/lobby-theme-with-meow.jpg').convert('RGB'); P = 'slots-web/pack/'
def big(p): return [(x*K, y*K) for x, y in p]
m = Image.new('L', (W*K, H*K)); d = ImageDraw.Draw(m)
d.polygon(big([(54,555),(54,118),(56,106),(61,97),(68,94),(84,91),(100,85),(118,75),(136,67),(142,63),(200,62),(262,64),(300,68),(322,78),(335,94),(340,112),(340,556),(337,570),(329,582),(316,591),(300,594.5),(119,594.5),(116,589),(108,585),(98,584),(90,587),(82,592),(74,586),(64,584),(58,573)]), fill=255)
b = Image.new('L', m.size); e = ImageDraw.Draw(b); e.ellipse((224*K,65*K,342*K,177*K), fill=255); e.polygon(big([(221,150),(222,112),(228,108),(338,92),(350,96),(346,137),(300,146),(226,151)]), fill=255)
m = ImageChops.subtract(m, b).filter(ImageFilter.GaussianBlur(K*.55))
# ---- scene
s = Image.new('RGB', m.size); q = s.load(); cx, cy = 196*K, 300*K
small = Image.new('RGB', (W, H)); z = small.load()
for y in range(H):
    for x in range(W):
        r = math.hypot(x-196, (y-290)*.8)/330; a = math.atan2(y-290, x-196); ray = (.5+.5*math.cos(a*18))**3*(1-min(1, r))*.9; t = min(1, r)
        z[x, y] = tuple(int(max(0, min(255, c))) for c in (255*(1-t)**.7+70*t+60*ray, 178*(1-t)**1.3+8*t+130*ray, 40*(1-t)**2+22*t+50*ray))
s = small.resize(m.size, Image.BICUBIC).convert('RGBA')
def put(name, w, x, y, flip=False, rot=0, bright=1, shadow=.5, blur=0):
    im = Image.open(P+name+'.webp').convert('RGBA'); im = im.crop(im.getchannel('A').getbbox()); im = im.resize((int(w*K), int(w*K*im.height/im.width)), Image.LANCZOS)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if rot: im = im.rotate(rot, Image.BICUBIC, expand=True)
    if bright != 1: a = im.getchannel('A'); im = ImageEnhance.Brightness(im.convert('RGB')).enhance(bright).convert('RGBA'); im.putalpha(a)
    if blur: im = im.filter(ImageFilter.GaussianBlur(blur*K))
    at = (int(x*K-im.width/2), int(y*K-im.height/2))
    if shadow:
        sh = Image.new('RGBA', s.size); k = Image.new('RGBA', im.size, (40, 4, 0, 255)); k.putalpha(im.getchannel('A').point(lambda v: int(v*shadow))); sh.paste(k, (at[0]+3*K, at[1]+6*K), k); s.alpha_composite(sh.filter(ImageFilter.GaussianBlur(5*K)))
    l = Image.new('RGBA', s.size); l.paste(im, at, im); s.alpha_composite(l)
def glow(x, y, r, col, a):
    g = Image.new('L', s.size); ImageDraw.Draw(g).ellipse(((x-r)*K, (y-r)*K, (x+r)*K, (y+r)*K), fill=int(255*a)); l = Image.new('RGBA', s.size, col+(255,)); l.putalpha(g.filter(ImageFilter.GaussianBlur(r*K*.45))); s.alpha_composite(l)
glow(196, 270, 170, (255, 214, 90), .55)
put('electric_blue_dragon', 330, 172, 176, rot=6, bright=1.12)
glow(196, 330, 120, (255, 240, 160), .8)
B = Image.open(P+'fx_gold_burst.webp').convert('RGBA'); bg = Image.new('RGBA', B.size, (0, 0, 0, 255)); bg.alpha_composite(B); B = bg.convert('RGB').resize((390*K, 390*K), Image.LANCZOS); l = Image.new('RGB', s.size); l.paste(B, (1*K, 135*K)); s = ImageChops.screen(s.convert('RGB'), l).convert('RGBA')
put('monk_gold', 326, 197, 306, bright=1.06)
# coins and floor glow under the title
fade = Image.new('L', (1, H)); [fade.putpixel((0, y), int(max(0, min(1, (y-400)/75))*205)) for y in range(H)]; l = Image.new('RGBA', s.size, (74, 6, 4, 255)); l.putalpha(fade.resize(s.size)); s.alpha_composite(l)
# ---- lettering like the neighbours: gold letters, red edge, dark outer edge
def title(t, size, x, y, arc, tilt):
    f = ImageFont.truetype(sys.argv[1], size*K); wd = [f.getlength(c) for c in t]; tot = sum(wd)+(len(t)-1)*1.5*K; at = -tot/2; lay = [Image.new('RGBA', s.size) for _ in range(3)]
    for c, w in zip(t, wd):
        u = (at+w/2)/(tot/2); at += w+1.5*K; g = [Image.new('RGBA', (int(size*2*K),)*2) for _ in range(3)]; mid = size*K; box = dict(font=f, anchor='mm')
        ImageDraw.Draw(g[0]).text((mid, mid+3*K), c, fill=(38, 4, 2, 255), stroke_width=9*K, stroke_fill=(38, 4, 2, 255), **box); ImageDraw.Draw(g[1]).text((mid, mid+1*K), c, fill=(196, 16, 8, 255), stroke_width=5*K, stroke_fill=(196, 16, 8, 255), **box)
        a = Image.new('L', g[2].size); ImageDraw.Draw(a).text((mid, mid), c, fill=255, **box); col = Image.new('RGBA', g[2].size)
        for yy in range(col.height): v = max(0, min(1, (yy-mid+size*K*.4)/(size*K*.8))); col.paste((255, int(246-92*v), int(150*(1-v)**2+10), 255), (0, yy, col.width, yy+1))
        hi = ImageChops.subtract(a, ImageChops.offset(a, 0, int(1.6*K))); col.paste((255, 255, 232, 255), (0, 0), hi); col.putalpha(a); g[2] = col
        px = x*K+(u*tot/2); py = y*K+arc*K*u*u-tilt*K*u
        for i in range(3): r = g[i].rotate(-u*arc*.55+tilt*.7, Image.BICUBIC); lay[i].alpha_composite(r, (max(0, int(px-r.width/2)), int(py-r.height/2)))
    for i in range(3): s.alpha_composite(lay[i])
title('GOLDEN', 64, 197, 447, 7, 3); title('SLOTS', 70, 197, 517, 5, 3)
# ribbon
r = Image.new('RGBA', s.size); D = ImageDraw.Draw(r); D.polygon(big([(117,562),(305,562),(299,595),(111,595)]), fill=(218, 14, 12, 255), outline=(255, 120, 90, 255), width=K); s.alpha_composite(r)
f = ImageFont.truetype(sys.argv[2], 23*K); T = Image.new('RGBA', s.size); D = ImageDraw.Draw(T); D.text((207*K, 579*K), 'SPIN & WIN', font=f, anchor='mm', fill='white'); T = T.transform(T.size, Image.AFFINE, (1, .2, -.2*579*K, 0, 1, 0), Image.BICUBIC); s.alpha_composite(T)
card = src.crop((X, Y, X+W, Y+H)); D = ImageDraw.Draw(card); D.rectangle((122, 607, 292, 637), fill=(3, 3, 6)); f = ImageFont.truetype(sys.argv[2], 31); D.text((211, 622), 'SLOTS', font=f, anchor='mm', fill=(250, 250, 250))
card.paste(s.convert('RGB').resize((W, H), Image.LANCZOS), (0, 0), m.resize((W, H), Image.LANCZOS)); src.paste(card, (X, Y)); src.save('assets/lobby-theme-2.jpg', quality=93, subsampling=0)
