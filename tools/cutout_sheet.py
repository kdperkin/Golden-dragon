"""Cuts creatures out of a reference sheet whose 'transparent' checkerboard is painted in.
Usage: python3 tools/cutout_sheet.py <sheet.png> <out_dir> name=x0,y0,x1,y1 [...]
The light grey/white checker connected to the border becomes transparent; glow edges are
un-blended from the checker so they keep their colour on dark backgrounds."""
import sys, numpy as np, cv2
from pathlib import Path
from PIL import Image

def cut(sheet):
    src = np.array(Image.open(sheet).convert('RGB')).astype(np.float32)
    mx = src.max(2); sat = mx - src.min(2)
    bg = ((sat < 22) & (mx > 205)).astype(np.uint8)
    n, lab = cv2.connectedComponents(bg, connectivity=4)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(border))
    dist = cv2.distanceTransform((~outside).astype(np.uint8), cv2.DIST_L2, 5)
    w = cv2.blur(outside.astype(np.float32), (41, 41))
    ref = cv2.blur(np.where(outside[..., None], src, 0), (41, 41)) / np.maximum(w, 1e-3)[..., None]
    ref = np.clip(np.where(w[..., None] > 1e-3, ref, 247), 200, 255)
    a = np.clip(np.max(np.clip((ref - src) / np.maximum(ref, 1), 0, 1), axis=2) * 1.6, 0, 1)
    band = np.clip(dist / 18, 0, 1)
    alpha = np.where(outside, 0, np.clip(a + band * (1 - a), 0, 1))
    a3 = np.maximum(alpha, 1e-3)[..., None]
    col = np.where(alpha[..., None] > 0.98, src, np.clip((src - (1 - a3) * ref) / a3, 0, 255))
    return np.dstack([col, alpha * 255]).astype(np.uint8)

def crop(rgba, box):
    x0, y0, x1, y1 = box
    c = rgba[y0:y1, x0:x1].copy()
    m = cv2.morphologyEx((c[..., 3] > 60).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, l, st, _ = cv2.connectedComponentsWithStats(m, 8)
    big = st[1:, 4].max()
    keep = np.isin(l, [i + 1 for i, s in enumerate(st[1:]) if s[4] >= 0.06 * big]).astype(np.uint8)
    keep = cv2.GaussianBlur(cv2.dilate(keep, np.ones((15, 15), np.uint8)).astype(np.float32), (9, 9), 0)
    c[..., 3] = (c[..., 3] * np.clip(keep * 1.2, 0, 1)).astype(np.uint8)
    ys, xs = np.where(c[..., 3] > 8)
    return c[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

if __name__ == '__main__':
    rgba = cut(sys.argv[1]); out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    for arg in sys.argv[3:]:
        name, b = arg.split('='); c = crop(rgba, tuple(int(v) for v in b.split(',')))
        Image.fromarray(c).save(out / f'{name}.png'); print(name, c.shape[1], c.shape[0])
