"""Builds the V11 fish atlases from the owner's top-down reference art.

Inputs: assets/source/v11/<name>.png (transparent cut-outs from the owner's reference sheet).
Outputs: assets/animations/<name>.png (4x4, 16 frames), assets/sprites/<name>.png (still),
and updates assets/animations/manifest.json and the profiles inside animation.js.
Each creature is turned so its head points right (the game mirrors it for left-moving fish),
then given a procedural swim cycle. Puffer, pink round fish, mummy and cat keep their V10 art.
Run from the repo root:  python3 tools/build_v11_atlases.py
"""
import json, math, re
from pathlib import Path
import numpy as np, cv2
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC, ANIM, SPR = ROOT/'assets/source/v11', ROOT/'assets/animations', ROOT/'assets/sprites'

# name: (degrees to turn counter-clockwise so the head points right, motion, amplitude,
#        display width on the table (engine size x 2.45), on-table length factor, cycles per second)
SPEC = {
  'golden':  (90,  'sway',   0.030, 184, 1.30, 1.12),   # owner: make the golden shark larger
  'silver':  (90,  'swim',   0.060, 135, 1.00, 1.45),
  'rose':    (90,  'swim',   0.060, 154, 1.00, 1.35),
  'dark':    (90,  'swim',   0.060, 140, 1.00, 1.30),
  'ray':     (90,  'flap',   0.150,  93, 1.35, 1.65),
  'turtle':  (-45, 'paddle', 0.040,  96, 1.15, 1.05),
  'striped': (0,   'swim',   0.025,  64, 1.00, 3.30),
  'cyan':    (0,   'swim',   0.030,  49, 1.00, 3.40),
  'octopus': (-90, 'pulse',  0.080,  91, 1.15, 1.40),
  'koi':     (-90, 'swim',   0.055,  56, 1.00, 2.70),
  'purple':  (-90, 'swim',   0.055,  83, 1.00, 3.00),
  # Bosses: upright, facing the player, gently swaying. Display = engine size x 2.45.
  'silvermummy': (0, 'sway', 0.030, 122, 1.00, 0.9),
  'anubis':      (0, 'sway', 0.030, 132, 1.00, 0.9),
  'bastet':      (0, 'sway', 0.030, 132, 1.00, 0.9),
  'falcon':      (0, 'sway', 0.030, 147, 1.00, 0.8),
  'mummyking':   (0, 'sway', 0.030, 162, 1.00, 0.7),
}
# Stills only (no animation sheet): the pharaoh appears above the relic cannon.
STILLS = {'pharaoh': 128}
FRAMES = 16
SHARP = 2.2   # source pixels per on-table pixel (keeps art crisp on high-DPI screens)

def turn(img, deg):
    if deg == 0: return img
    return img.rotate(deg, resample=Image.BICUBIC, expand=True)

def trim(a):
    ys, xs = np.where(a[..., 3] > 6)
    return a[ys.min():ys.max()+1, xs.min():xs.max()+1]

def frame(body, motion, amp, phase, cw, ch):
    """Return one cw x ch RGBA frame with the body centred and animated at this phase (0..1)."""
    h, w = body.shape[:2]
    canvas = np.zeros((ch, cw, 4), np.uint8)
    ox, oy = (cw - w) // 2, (ch - h) // 2
    canvas[oy:oy+h, ox:ox+w] = body
    s = math.sin(2*math.pi*phase)
    yy, xx = np.mgrid[0:ch, 0:cw].astype(np.float32)
    cx, cy = cw/2, ch/2
    if motion == 'swim':
        # Travelling wave along the spine; the tail (left) moves most, the head (right) stays steady.
        t = np.clip((ox + w - xx) / w, 0, 1)                    # 0 at head, 1 at tail
        dy = amp * w * np.sin(2*math.pi*phase + 2.2*math.pi*t) * t**1.7
        mx, my = xx, yy - dy
    elif motion == 'flap':
        k = 1 - amp * (0.5 + 0.5*s)                              # wings fold to (1-amp) and open
        tail = np.clip((ox + w*0.45 - xx) / (w*0.45), 0, 1)
        dy = 0.04 * w * np.sin(2*math.pi*phase + 2*math.pi*tail) * tail**1.5
        mx, my = xx, cy + (yy - cy) / k - dy
    elif motion == 'pulse':
        sx, sy = 1 + amp*s, 1 - amp*0.75*s
        t = np.clip((ox + w - xx) / w, 0, 1)
        dy = 0.03 * w * np.sin(2*math.pi*phase + 2*math.pi*t) * t**1.5
        mx, my = cx + (xx - cx) / sx, cy + (yy - cy) / sy - dy
    elif motion in ('paddle', 'sway'):
        ang = math.radians((3.0 if motion == 'paddle' else 2.0) * s)
        sc = 1 + amp * 0.5 * math.sin(4*math.pi*phase) if motion == 'paddle' else 1 + 0.015*s
        ca, sa = math.cos(ang), math.sin(ang)
        dx, dyy = (xx - cx) / sc, (yy - cy) / sc
        mx, my = cx + ca*dx + sa*dyy, cy - sa*dx + ca*dyy
    else:
        return canvas
    return cv2.remap(canvas, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR,
                     borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))

def build():
    manifest = json.loads((ANIM/'manifest.json').read_text())
    for name, (deg, motion, amp, display, factor, cps) in SPEC.items():
        img = turn(Image.open(SRC/f'{name}.png').convert('RGBA'), deg)
        body = trim(np.array(img))
        target = min(body.shape[1], round(display * factor * SHARP))
        scale = target / body.shape[1]
        body = np.array(Image.fromarray(body).resize((round(body.shape[1]*scale), round(body.shape[0]*scale)), Image.LANCZOS))
        h, w = body.shape[:2]
        padx = round(w * (0.10 if motion in ('pulse', 'paddle', 'sway') else 0.04))
        pady = round(max(h * 0.10, amp * w * 1.2 + 4))
        cw, ch = w + 2*padx + (w + 2*padx) % 2, h + 2*pady + (h + 2*pady) % 2
        sheet = np.zeros((ch*4, cw*4, 4), np.uint8)
        for i in range(FRAMES):
            f = frame(body, motion, amp, i / FRAMES, cw, ch)
            r, c = divmod(i, 4)
            sheet[r*ch:(r+1)*ch, c*cw:(c+1)*cw] = f
        Image.fromarray(sheet).save(ANIM/f'{name}.png')
        Image.fromarray(body).save(SPR/f'{name}.png')
        base = round(w / factor)          # on-table width = display, scaled by the length factor
        kind = manifest.get(name, {}).get('kind', 'swim')
        manifest[name] = {'file': f'{name}.png', 'columns': 4, 'rows': 4, 'frames': FRAMES,
                          'width': cw, 'height': ch, 'cyclesPerSecond': cps, 'baseWidth': base, 'kind': kind}
        print(f'{name:8s} cell {cw}x{ch}  sheet {cw*4}x{ch*4}  base {base}  ({motion})')
    for name, width in STILLS.items():
        body = trim(np.array(Image.open(SRC/f'{name}.png').convert('RGBA')))
        target = min(body.shape[1], round(width * SHARP)); sc = target / body.shape[1]
        Image.fromarray(body).resize((round(body.shape[1]*sc), round(body.shape[0]*sc)), Image.LANCZOS).save(SPR/f'{name}.png')
        print(f'{name:8s} still {target}px wide')
    (ANIM/'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    # Keep animation.js in step with the manifest (it carries an inline copy of the profiles).
    js = (ROOT/'animation.js').read_text()
    js = re.sub(r'const profiles=\{.*?\};\n', 'const profiles=' + json.dumps(manifest, separators=(',', ':')) + ';\n', js, count=1, flags=re.S)
    (ROOT/'animation.js').write_text(js)

if __name__ == '__main__':
    build()
