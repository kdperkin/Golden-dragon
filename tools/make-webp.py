# Makes a small .webp beside every large .png/.jpg in assets/. The server sends the .webp to browsers that accept it,
# so the game code and the original art stay as they are. Run again after changing any artwork.
import glob, os
from PIL import Image
a = b = 0
for f in glob.glob('assets/**/*.png', recursive=True) + glob.glob('assets/*.jpg'):
    out = f + '.webp'
    if os.path.getsize(f) < 20000: continue
    im = Image.open(f); im = im.convert('RGBA' if f.endswith('.png') else 'RGB')
    im.save(out, quality=80, alpha_quality=88, method=6)
    if os.path.getsize(out) > os.path.getsize(f) * .85: os.remove(out); continue
    a += os.path.getsize(f); b += os.path.getsize(out)
print(f'{a/1e6:.1f} MB -> {b/1e6:.1f} MB')
