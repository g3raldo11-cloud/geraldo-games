"""Junta cor + alfa das plantas do Poly Haven em um WebP com transparência, sem borda preta."""
import io, os, json, urllib.request
import numpy as np
from PIL import Image, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'mod')
def pega(u): return Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'jogo-3d/1.0'})).read()))
for a, pre, saida in [('jacaranda_tree', 'leaves_', 'jacaranda/folha'), ('grass_medium_01', '', 'grass_medium_01/folha'), ('shrub_02', '', 'shrub_02/folha'), ('shrub_03', '', 'shrub_03/folha'), ('pachira_aquatica_01', 'leaves_', 'pachira_aquatica_01/folha')]:
    d = json.loads(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + a, headers={'User-Agent': 'jogo-3d/1.0'})).read())
    k = lambda *n: next(d[x] for x in n if x in d)['1k']['jpg']['url']
    c = pega(k(pre + 'diff', 'Diffuse')).convert('RGB'); m = pega(k(pre + 'alpha', 'Alpha')).convert('L')
    A = np.asarray(m, np.float32)[..., None] / 255; C = np.asarray(c, np.float32); out = C * 1.; peso = (A > .6).astype(np.float32); base = C * peso; cheio = peso.copy()
    for r in (2, 4, 8, 16, 32, 64):
        b = np.stack([np.asarray(Image.fromarray((base[..., i]).astype(np.uint8)).filter(ImageFilter.BoxBlur(r)), np.float32) for i in range(3)], -1)
        w = np.asarray(Image.fromarray((cheio[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r)), np.float32)[..., None] / 255
        novo = (cheio < .5) & (w > .02); base = np.where(novo, np.clip(b / np.maximum(w, .02), 0, 255), base); cheio = np.where(novo, 1, cheio)
    im = np.dstack([np.where(peso > .5, C, base), A * 255]).astype(np.uint8)
    dst = f'{R}/{saida}.webp'; os.makedirs(os.path.dirname(dst), exist_ok=True); Image.fromarray(im, 'RGBA').save(dst, quality=88, exact=True)
