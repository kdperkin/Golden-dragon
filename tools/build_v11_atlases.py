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
  # Toon pack (owner, 28 Dec 2026): side-view art, heads already point right. Top-down V11 art kept in assets/source/v11/topdown_backup/.
  'golden':  (0,   'swim',   0.030, 270, 1.30, 1.12),   # owner: make the golden shark larger
  'silver':  (0,   'swim',   0.045, 225, 1.00, 1.45),   # armored blue shark
  'rose':    (0,   'sway',   0.030, 211, 1.00, 1.35),   # red guardian
  'dark':    (0,   'swim',   0.045, 149, 1.00, 1.30),   # fortune fish
  'ray':     (0,   'flap',   0.150,  147, 1.35, 1.65),
  'turtle':  (0,   'paddle', 0.040,  130, 1.15, 1.05),
  'striped': (0,   'swim',   0.030,  140, 1.00, 3.30),
  'cyan':    (0,   'swim',   0.030,  54, 1.00, 3.40),
  'octopus': (0,   'pulse',  0.080,  123, 1.15, 1.40),
  'koi':     (0,   'swim',   0.050,  61, 1.00, 2.70),
  'purple':  (0,   'swim',   0.050,  100, 1.00, 3.00),   # golden fish
  'puffer':  (0,   'pulse',  0.060,  100, 1.00, 2.10),   # pink puffer
  'pink_round': (0, 'swim',  0.050,  100, 1.00, 1.80),   # pink fish
  'cat':     (0,   'paddle', 0.030, 150, 1.00, 1.35),   # walker along the bottom
  'monk':    (0,   'sway',   0.025, 453, 3.02, 0.90),   # Lucky Monk on red koi + phoenix (combined, centred on the koi)
  'monk_gold': (0,  'sway',   0.025, 453, 1.15, 0.90),   # Golden lucky monk (gold carp, waving) — distinct from the red reclining monk
  'edragon':  (0,   'swim',   0.045, 399, 2.00, 0.95),   # Electric blue dragon jackpot (toon pack)
  'clownfish': (0,  'swim',   0.050,  71, 1.00, 3.00),
  # Glowing top-down creatures, back on the table beside the toon pack (owner, 28 Dec 2026). Neon halo added by tools (g_*.png).
  'g_golden':  (90,  'sway',   0.030, 270, 1.30, 1.12),   # gold shark with the pink magic ring
  'g_silver':  (90,  'swim',   0.060, 203, 1.10, 1.45),
  'g_rose':    (90,  'swim',   0.060, 213, 1.10, 1.35),
  'g_dark':    (90,  'swim',   0.060, 203, 1.10, 1.30),
  'g_ray':     (90,  'flap',   0.150,  137, 1.45, 1.65),
  'g_turtle':  (-45, 'paddle', 0.040,  120, 1.25, 1.05),
  'g_striped': (0,   'swim',   0.025,  127, 1.10, 3.30),
  'g_cyan':    (0,   'swim',   0.030,  49, 1.10, 3.40),
  'g_octopus': (-90, 'pulse',  0.080,  113, 1.25, 1.40),
  'g_koi':     (-90, 'swim',   0.055,  56, 1.10, 2.70),
  'g_purple':  (-90, 'swim',   0.055,  91, 1.10, 3.00),
  # Sizes match the owner's reference video (28 Dec 2026). Giant crossing targets (owner art, 27 Dec 2026). Display = engine size x 2.45; factor makes them giant.
  'serpent': (0,   'swim',   0.045, 475, 2.10, 0.85),
  'phoenix': (0,   'flap',   0.200, 282, 1.70, 1.10),
}
# Stills only (no animation sheet).
STILLS = {'mascot_mummy': 160, 'monk_big': 300, 'monk_gold_big': 300}   # googly-eyed cartoon mummy shown at the top of the table
FRAMES = 16
SHARP = 2.2   # source pixels per on-table pixel (keeps art crisp on high-DPI screens)
SHARP_OVERRIDE = {'monk_gold': 0.9, 'serpent': 0.95, 'phoenix': 1.0, 'monk': 0.60}   # giants: keep sheets under 4096 px and phone-friendly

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
        target = min(body.shape[1], round(display * factor * SHARP_OVERRIDE.get(name, SHARP)))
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

# Owner's animated mummy GIF becomes the walking mummy (and the lobby/fallback still).
GIFS = {'mummy': ('mascot_mummy_anim.gif', 1.0)}   # name: (source GIF, cycles per second)

def build_gifs():
    from PIL import ImageSequence
    manifest = json.loads((ANIM/'manifest.json').read_text())
    for name, (src, cps) in GIFS.items():
        frames = [f.convert('RGBA') for f in ImageSequence.Iterator(Image.open(SRC/src))]
        box = None
        for f in frames:
            b = f.getbbox(); box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
        frames = [f.crop(box) for f in frames]
        cw, ch = frames[0].size; cw += cw % 2; ch += ch % 2
        sheet = Image.new('RGBA', (cw*4, ch*4), (0, 0, 0, 0))
        for i in range(FRAMES):                       # spread the GIF's frames over 16 slots, in order
            f = frames[min(len(frames)-1, i*len(frames)//FRAMES)]
            sheet.paste(f, ((i % 4)*cw, (i//4)*ch))
        sheet.save(ANIM/f'{name}.png'); frames[0].save(SPR/f'{name}.png')
        body = frames[0].getbbox(); base = body[2] - body[0]
        manifest[name] = {'file': f'{name}.png', 'columns': 4, 'rows': 4, 'frames': FRAMES, 'width': cw, 'height': ch,
                          'cyclesPerSecond': cps, 'baseWidth': base, 'kind': 'walk'}
        print(f'{name:8s} from GIF: {len(frames)} frames -> 16, cell {cw}x{ch}, base {base}')
    (ANIM/'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    js = (ROOT/'animation.js').read_text()
    js = re.sub(r'const profiles=\{.*?\};\n', 'const profiles=' + json.dumps(manifest, separators=(',', ':')) + ';\n', js, count=1, flags=re.S)
    (ROOT/'animation.js').write_text(js)

if __name__ == '__main__':
    build()
    build_gifs()
