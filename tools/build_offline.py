from pathlib import Path
import base64,mimetypes,re
root=Path(__file__).resolve().parents[1]
def data(path):
 # PNGs are embedded as high-quality WebP (alpha kept) so play.html stays well under GitHub's 100 MB file limit.
 if str(path).endswith('.png'):
  import io
  from PIL import Image
  buf=io.BytesIO();Image.open(path).save(buf,'WEBP',quality=90,method=4)
  return 'data:image/webp;base64,'+base64.b64encode(buf.getvalue()).decode()
 return 'data:'+mimetypes.guess_type(str(path))[0]+';base64,'+base64.b64encode(path.read_bytes()).decode()
s=(root/'index.html').read_text();s=re.sub(r'src="(assets/[\w./-]+)"',lambda m:'src="'+data(root/m[1])+'"',s)
for name in ['mobile.js','vendor/pixi.min.js','pixi-layers.js','engine.js','animation.js','visual.js','audio.js','cinematic.js','game.js','account-config.js','accounts.js','multiplayer.js','cashworld.js','shell.js']:
 code=(root/name).read_text()
 if name=='game.js':
  code=re.sub(r"'((?:sprites/)?[\w_]+\.(?:png|webp))'",lambda m:"'"+data(root/'assets'/m[1])+"'",code).replace("img.src='assets/'+path","img.src=path")
  # source atlas files by key, not dynamic path
  import json
  manifest=json.loads((root/'assets/animations/manifest.json').read_text()); table={k:data(root/'assets/animations'/v['file']) for k,v in manifest.items()}
  code=code.replace("img.src='assets/animations/'+p.file","img.src=("+json.dumps(table,separators=(',',':'))+")[key]")
 s=s.replace('<script src="'+name+'"></script>','<script>\n'+code+'\n</script>')
(root/'play.html').write_text(s)
