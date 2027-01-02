# The live tables bend ONE picture of each swimmer on a mesh (swim.js), so they never play the 16-picture sheets.
# This cuts the first picture out of every sheet: a tenth of the download and of the graphics memory.
# Run after changing anything in assets/animations. Out: assets/animations/still/<name>.webp (same cell size as the sheet).
import json, os, subprocess
from PIL import Image
P = json.loads(subprocess.check_output(['node', '-e', "console.log(JSON.stringify(require('./animation.js').profiles))"]))
os.makedirs('assets/animations/still', exist_ok=True); a = b = 0
for k, p in P.items():
    if p['kind'] != 'swim': continue
    f = 'assets/animations/' + p['file']; im = Image.open(f).convert('RGBA').crop((0, 0, p['width'], p['height']))
    out = 'assets/animations/still/' + p['file'].replace('.png', '.webp'); im.save(out, quality=88, alpha_quality=92, method=6)
    a += os.path.getsize(f + '.webp' if os.path.exists(f + '.webp') else f); b += os.path.getsize(out)
print(f'{a/1e6:.1f} MB -> {b/1e6:.2f} MB')
