# Texturas para celular e o mapa pintado do chão de longe.
# Uso: python3 -I pequenas.py public/assets/cidade chao.ppm
import sys, os
from PIL import Image, ImageFilter
P, ppm = sys.argv[1], sys.argv[2]; os.makedirs(f'{P}/p', exist_ok=True)
for f in sorted(os.listdir(f'{P}/tex')):
    im = Image.open(f'{P}/tex/{f}'); r = f.endswith('_r.webp'); im = im.convert('L' if r else 'RGB')
    if r:  # folha de quatro partes: cada parte encolhe sozinha, para uma não manchar a outra
        w = im.width // 2; o = Image.new('L', (512, 512)); [o.paste(im.crop((x * w, y * w, x * w + w, y * w + w)).resize((256, 256), Image.BOX), (x * 256, y * 256)) for x in (0, 1) for y in (0, 1)]; im = o
    else: im = im.resize((512, 512), Image.LANCZOS)
    im.save(f'{P}/p/{f}', quality=84 if r else 80, method=6)
for i in range(4): Image.open(f'{P}/arte{i}.webp').convert('RGBA').resize((1024, 1024), Image.LANCZOS).save(f'{P}/p/arte{i}.webp', quality=82, method=6, exact=True)
Image.open(f'{P}/folhas.webp').convert('RGBA').resize((1024, 1024), Image.LANCZOS).save(f'{P}/p/folhas.webp', quality=82, method=6, exact=True)
Image.open(ppm).convert('RGB').filter(ImageFilter.GaussianBlur(.7)).save(f'{P}/chao.webp', quality=84, method=6)
