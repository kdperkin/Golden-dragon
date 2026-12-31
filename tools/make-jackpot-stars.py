# The owner's four jackpot GIFs (assets/source/jackpots) as smooth sheets: same art, same motion, three times the frames.
# In-between frames follow the movement from one drawing to the next; edges are softened (a GIF's are hard) and leftover
# background around the cut-out is cleared. Out: assets/jackpots/<name>.png, 6 x 4 frames of 440 px, one loop = 1.12 s.
import cv2, numpy as np, os, sys
from PIL import Image
N = 3
def clean(a, name):
    rgb, al = a[..., :3].astype(np.float32), (a[..., 3] > 127).astype(np.uint8)
    if name == 'falcon':      # pale cream patch left around the sun: only where it touches the outside, never the robe or beard
        hsv = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2HSV); pale = ((hsv[..., 1] < 92) & (hsv[..., 2] > 208) & (al > 0)).astype(np.uint8); pale[215:, :300] = 0; pale[330:] = 0; pale[140:, 190:271] = 0
        out = cv2.dilate((al == 0).astype(np.uint8), np.ones((3, 3), np.uint8)); n, lab = cv2.connectedComponents(pale, connectivity=4); keep = np.unique(lab[(out > 0) & (pale > 0)])
        hole = np.isin(lab, keep[keep > 0]); hole = cv2.dilate(hole.astype(np.uint8), np.ones((3, 3), np.uint8)) & (hsv[..., 1] < 130).astype(np.uint8); al[hole > 0] = 0
    if name == 'scarab':      # stray green slivers in the air
        n, lab, st, _ = cv2.connectedComponentsWithStats(al, connectivity=8); hsv = cv2.cvtColor(a[..., :3], cv2.COLOR_RGB2HSV)
        lime = (hsv[..., 0] > 32) & (hsv[..., 0] < 56) & (hsv[..., 1] > 70); lime[135:] = False; lime &= al > 0; air = cv2.dilate((al == 0).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; ln, ll, ls, _ = cv2.connectedComponentsWithStats(lime.astype(np.uint8))
        for i in range(1, ln):                                    # slivers lie against the air; his gems are set in gold
            if (air & (ll == i)).sum() > .3*ls[i, 4]: al[cv2.dilate((ll == i).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = 0
        for i in range(1, n):
            m = lab == i
            if st[i, 4] < 3000 and np.median(hsv[..., 0][m]) > 34: al[m] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(al, connectivity=8)
    for i in range(1, n):
        if st[i, 4] < 14: al[lab == i] = 0
    # colour carried a little past the edge, so soft edges never pick up a dark or pale rim
    k = np.ones((3, 3), np.float32); c = rgb*al[..., None]; w = al.astype(np.float32); core = cv2.erode(al, np.ones((3, 3), np.uint8)).astype(np.float32); c = rgb*core[..., None]; w = core.copy()
    for _ in range(5):
        cb, wb = cv2.filter2D(c, -1, k), cv2.filter2D(w, -1, k); f = (w == 0) & (wb > 0); c[f] = cb[f]/wb[f][:, None]; w[f] = 1
    soft = cv2.GaussianBlur(al.astype(np.float32), (0, 0), 1.0); soft = np.clip((soft-.32)/.55, 0, 1)
    return np.dstack([c/255*soft[..., None], soft]).astype(np.float32)          # premultiplied
def between(A, B, t, flow):
    f, b = flow; h, w = A.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    ft, bt = f*t, b*(1-t)
    a = cv2.remap(A, x-ft[..., 0], y-ft[..., 1], cv2.INTER_CUBIC, borderValue=0); c = cv2.remap(B, x-bt[..., 0], y-bt[..., 1], cv2.INTER_CUBIC, borderValue=0)
    # where the two disagree (a wing that jumps), take the nearer drawing alone: never a see-through ghost
    d = cv2.GaussianBlur(np.abs(a-c).max(2), (0, 0), 4); g = np.clip((d-.05)/.10, 0, 1)[..., None]; w = t*(1-g)+(t > .5)*g
    return np.clip(a*(1-w)+c*w, 0, 1)
def flows(A, B):
    D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); D.setFinestScale(0)
    g = lambda F: (cv2.cvtColor(np.clip(F[..., :3]+(1-F[..., 3:])*.45, 0, 1), cv2.COLOR_RGB2GRAY)*255).astype(np.uint8)
    s = lambda f: cv2.GaussianBlur(f, (0, 0), 3); return s(D.calc(g(A), g(B), None)), s(D.calc(g(B), g(A), None))
if __name__ == '__main__':
    os.makedirs('assets/jackpots', exist_ok=True)
    for name in sys.argv[1:] or ['scarab', 'falcon', 'anubis', 'cleopatra', 'anubis-boss', 'cleopatra-boss', 'falcon-boss', 'falcon-power']:
        im = Image.open(f'assets/source/jackpots/{name}.gif'); fr = []
        for i in range(im.n_frames): im.seek(i); fr.append(clean(np.array(im.convert('RGBA')), name))
        sheet = np.zeros((4*440, 6*440, 4), np.float32); n = 0
        for i, A in enumerate(fr):
            B = fr[(i+1) % len(fr)]; fl = flows(A, B)
            for k in range(N): sheet[n//6*440:n//6*440+440, n%6*440:n%6*440+440] = A if k == 0 else between(A, B, k/N, fl); n += 1
        al = sheet[..., 3:]; rgb = np.where(al > .004, sheet[..., :3]/np.maximum(al, .004), 0).clip(0, 1)
        im = Image.fromarray((np.dstack([rgb, al])*255).round().astype(np.uint8))
        if '-' in name: im = im.resize((6*384, 4*384), Image.LANCZOS)      # the bosses on the table: 384 px frames
        im.save(f'assets/jackpots/{name}.png', optimize=True); print(name, n)
