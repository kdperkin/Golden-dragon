# The temple cat's 32-frame walk, posed from her one picture (assets/source/v11/cat.png). Out: assets/animations/cat_walk2.png, same size and layout as before.
# Then run tools/make-webp.py.
import cv2, numpy as np, math
from PIL import Image
im = Image.open('assets/source/v11/cat.png').convert('RGBA'); im = im.crop(im.getchannel('A').getbbox()); im = im.resize((1500, 1194), Image.LANCZOS)
PX, PY, CW, CH = 150, 110, 1800, 1436; src = np.zeros((CH, CW, 4), np.float32); a = np.array(im).astype(np.float32)/255; src[PY:PY+1194, PX:PX+1500] = a
P = lambda pts: np.array([(x+PX, y+PY) for x, y in pts], np.float32)
def mask(pts, soft=2.2):
    m = np.zeros((CH, CW), np.float32); cv2.fillPoly(m, [P(pts).astype(np.int32)], 1.0, cv2.LINE_AA); return cv2.GaussianBlur(m, (0,0), soft)
def cut(pts, soft=2.2):
    o = src.copy(); o[..., 3] *= mask(pts, soft); return o
# --- parts ---
FN_UP = [(588,640),(640,585),(700,655),(742,712),(772,775),(792,845),(800,885),(740,905),(690,960),(655,975),(560,880),(512,800),(535,730)]
FN_LO = [(655,985),(672,945),(720,900),(790,868),(850,872),(925,985),(915,1010),(1010,1075),(1010,1200),(840,1200),(760,1115),(745,1110)]
FF_UP = [(975,770),(990,715),(1028,695),(1068,712),(1100,728),(1160,745),(1105,800),(1085,860),(1078,890),(1000,865),(965,835)]
FF_LO = [(1080,900),(1085,840),(1110,790),(1190,740),(1335,800),(1330,835),(1480,880),(1480,1010),(1270,1010),(1205,975),(1130,950)]
H_UP  = [(296,430),(345,370),(420,345),(480,400),(505,500),(485,620),(440,680),(370,692),(290,682),(235,650),(205,600),(230,540),(285,520)]
H_LO  = [(162,560),(200,520),(262,530),(225,590),(245,660),(290,690),(372,680),(380,770),(405,830),(390,900),(240,900),(222,790),(200,730)]
TAIL  = [(20,60),(400,60),(400,290),(250,300),(250,340),(372,345),(330,392),(312,445),(180,430),(20,350)]
fn_up, fn_lo, ff_up, ff_lo, h_up, h_lo, tail = [cut(p) for p in (FN_UP, FN_LO, FF_UP, FF_LO, H_UP, H_LO, TAIL)]
# --- body without legs or tail, painted over where they were ---
gone = np.clip(sum(mask(p, 1) for p in (FN_LO, FF_LO, H_LO, TAIL, FF_UP)), 0, 1); body = src.copy(); body[..., 3] *= 1-np.clip(gone*1.05, 0, 1)
torso = mask([(300,440),(345,365),(470,330),(640,400),(700,520),(1040,640),(1035,720),(985,800),(880,850),(760,812),(640,790),(540,752),(470,690),(380,690),(310,620)], 3)
rgb8 = (np.clip(src[..., :3], 0, 1)*255).astype(np.uint8); fill = ((mask(FN_UP, .5) > .02) | (mask(H_UP, .5) > .02) | (mask(FF_UP,.5) > .02)).astype(np.uint8)
gold = (rgb8[..., 0] > 120) & (rgb8[..., 1] > 70); keepers = cv2.dilate((gold & (fill == 0)).astype(np.uint8), np.ones((5,5), np.uint8))
yy, xx = np.mgrid[0:CH, 0:CW]; shade = np.clip((yy-PY-380)/430, 0, 1)[..., None]; fur = (np.array([.235,.195,.33])*(1-shade)+np.array([.085,.06,.14])*shade).astype(np.float32)   # her own fur colours, lit from above
f = cv2.GaussianBlur(cv2.erode(fill, np.ones((5,5), np.uint8)).astype(np.float32), (0,0), 5)[..., None]; body[..., :3] = body[..., :3]*(1-f)+fur*f
body[..., 3] = np.maximum(body[..., 3]*(1-np.clip(f[..., 0]*1.0, 0, 1)*(torso < .5)), torso*np.maximum(f[..., 0], (src[..., 3] > .5)*1.0)*(1-0*gone))
# nothing of the body outside this line: no slivers left where a leg or the tail was cut away
body[..., 3] *= mask([(304,450),(350,364),(480,322),(640,398),(618,250),(690,15),(790,5),(930,185),(1100,30),(1170,35),(1195,250),(1295,400),(1262,600),(1075,640),(1062,690),(1005,785),(915,900),(812,822),(760,806),(640,785),(545,752),(470,684),(380,684),(312,612)], 2.5)
under = np.dstack([fur, torso*np.clip(gone+f[..., 0], 0, 1)]).astype(np.float32)
# --- tools ---
def warp(o, M): 
    q = o.copy(); q[..., :3] *= q[..., 3:]; return cv2.warpAffine(q, M[:2], (CW, CH), flags=cv2.INTER_CUBIC, borderValue=(0,0,0,0)).clip(0, 1)          # premultiplied from here on
def rot(c, deg):
    t = math.radians(deg); x, y = c[0]+PX, c[1]+PY; C, S = math.cos(t), math.sin(t); return np.array([[C,-S,x-C*x+S*y],[S,C,y-S*x-C*y],[0,0,1]])
def over(dst, s, dark=1.0, blue=0.0):
    c = s[..., :3]*dark; c[..., 2] += s[..., 3]*blue; dst[..., :3] = c+dst[..., :3]*(1-s[..., 3:]); dst[..., 3] = s[..., 3]+dst[..., 3]*(1-s[..., 3])
def curl(o, c, turn, extra):                                  # the tail bends more toward its tip
    x0, y0 = c[0]+PX, c[1]+PY; dx, dy = xx-x0, yy-y0; d = np.hypot(dx, dy); w = np.clip(d/420, 0, 1); t = -np.radians(turn+extra*w)*np.clip(d/60, 0, 1); C, S = np.cos(t), np.sin(t)
    q = o.copy(); q[..., :3] *= q[..., 3:]; return cv2.remap(q, (x0+C*dx-S*dy).astype(np.float32), (y0+S*dx+C*dy).astype(np.float32), cv2.INTER_CUBIC, borderValue=(0,0,0,0)).clip(0, 1)
SH_N, WR_N, SH_F, WR_F, HIP, HOCK = (650,700), (722,925), (1015,745), (1118,832), (400,500), (285,672)
# The art shows her leaping, back legs tucked up. To walk they must reach the ground, so the near front leg (same fur, same
# gold cuff) is also used as the lower back leg, coming out from under her own haunch.
HIPJ = (392,622)
STRIDE = 28.0                                                 # degrees each leg swings either side of straight down (was 20.5: too small to read as a walk)
LEN = 1.0                                                     # leg length is shared, so all four paws meet one ground line
DUTY = .64                                                    # share of the step each paw stays on the ground
def step(t):                                                  # t 0..1. Returns swing (-1 forward .. 1 back) and paw fold
    t %= 1
    if t < DUTY: return -1+2*t/DUTY, 0.0                       # planted: moves back at a steady speed, like the ground does
    u = (t-DUTY)/(1-DUTY); return math.cos(math.pi*u), math.sin(math.pi*u)**.8
def place(frm, to, k=1.0): return np.array([[k,0,(to[0]+PX)-k*(frm[0]+PX)],[0,k,(to[1]+PY)-k*(frm[1]+PY)],[0,0,1.]])
GROUND = 1232
def frame(i, n=32):
    t = i/n; o = np.zeros((CH, CW, 4), np.float32); R2 = STRIDE
    def front_near(T, base, dark=1.0, blue=0.0, tt=0.0, fold=74):
        sw, fl = step(tt); th = 25+sw*R2; bend = fold*fl
        k = 1/math.cos(math.radians(sw*R2)) if fl == 0 else 1+(1/math.cos(math.radians(R2))-1)*abs(sw)*(1-fl)   # a planted leg reaches, so its paw stays on the ground line
        x, y = SH_N[0]+PX, SH_N[1]+PY; A = T@rot(SH_N, th)@np.array([[k,0,x-k*x],[0,k,y-k*y],[0,0,1.]])
        over(o, warp(fn_lo, A@rot(WR_N, bend-8*(1-fl)*0)), dark, blue); over(o, warp(fn_up, A), dark, blue)
    hop = 13*math.cos(4*math.pi*(t-.05)); w = 2*math.pi*t
    over(o, curl(tail, (352,392), 11*math.sin(w), 34*math.sin(w-1.0)))
    front_near(place(SH_N, (HIPJ[0]+74, HIPJ[1]+6), 1.13), 0, .56, .02, t+.5)                         # far back leg
    front_near(place(SH_N, (SH_F[0]-28, SH_F[1]-22), .96), 0, .6, .02, t+.75)                          # far front leg
    over(o, warp(under, np.eye(3))); over(o, warp(body, np.eye(3)))
    front_near(place(SH_N, HIPJ, 1.13), 0, 1, 0, t)                                                   # near back leg, then her haunch over its top
    over(o, warp(h_up2, rot(HIP, -5+7*step(t)[0])))
    front_near(np.eye(3), 0, 1, 0, t+.25); over(o, warp(front, np.eye(3)))
    # shoulders and hips rise and fall in turn, the head nods against them
    pitch = math.radians(2.1*math.sin(2*w+.6)); cx, cy = 640+PX, 640+PY; X, Y = xx-cx, yy-cy; hd = np.clip((xx-(640+PX))/260, 0, 1)*np.clip(((650+PY)-yy)/220, 0, 1); hd = hd*hd*(3-2*hd); low = np.clip(((GROUND+PY)-yy)/520, 0, 1)   # paws stay put, the body moves
    Cc, Ss = math.cos(-pitch), math.sin(-pitch); U = Cc*X-Ss*Y+cx; V = Ss*X+Cc*Y+cy-hop*low-hd*13*math.sin(2*w-.7)
    U = xx+(U-xx)*low; V = yy+(V-yy)*low
    return cv2.remap(o, U.astype(np.float32), V.astype(np.float32), cv2.INTER_CUBIC, borderValue=(0,0,0,0)).clip(0, 1)
h_up2 = h_up.copy(); h_up2[..., 3] *= mask([(296,430),(345,370),(420,345),(480,400),(505,500),(488,610),(445,672),(372,690),(305,672),(278,600),(282,520)], 5)
# collar, sash and pendant stay in front of the near shoulder
front = cut([(640,455),(690,500),(760,560),(850,630),(1000,622),(1062,650),(1050,740),(1005,790),(915,895),(815,820),(800,765),(720,700),(660,610),(640,540)], 1.5)
if __name__ == '__main__':
    W, H = 396, 316; sheet = Image.new('RGBA', (W*4, H*8))
    for i in range(32):
        f = cv2.resize(frame(i), (W, H), interpolation=cv2.INTER_AREA); al = f[..., 3:]; rgb = np.where(al > .003, f[..., :3]/np.maximum(al, .003), 0).clip(0, 1); sheet.paste(Image.fromarray((np.dstack([rgb, al])*255).round().astype(np.uint8)), (i%4*W, i//4*H))
    # drop specks that are not joined to the cat
    A = np.array(sheet); 
    for i in range(32):
        c = A[i//4*H:i//4*H+H, i%4*W:i%4*W+W]; n, lab, st, _ = cv2.connectedComponentsWithStats((c[..., 3] > 20).astype(np.uint8)); big = 1+int(np.argmax(st[1:, 4])); near = cv2.dilate((lab == big).astype(np.uint8), np.ones((3,3), np.uint8)); c[..., 3] = np.where(near > 0, c[..., 3], 0)
    sheet = Image.fromarray(A)
    sheet.save('assets/animations/cat_walk2.png', optimize=True)
