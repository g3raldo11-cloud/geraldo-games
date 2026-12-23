"""Monta a casa inteira: formas -> peças -> texturas empilhadas. uso: monta.py <pasta de trabalho> [quarto|casa|fora ...] """
import sys, os, json, pickle, time
import numpy as np
from PIL import Image
import formas as F, texturas as X
OUT = sys.argv[1]; so = sys.argv[2:]; t0 = time.time(); os.makedirs(OUT + '/cam', exist_ok=True)
C = F.CAMADAS
# nome -> (como fazer, metros por repetição)
FEITAS = [
 ('reboco', lambda: X.ph('painted_plaster_wall', media=(.8, .8, .8)), 2.3), ('piso', lambda: X.ph('interior_tiles', media=(.55, .55, .55)), 1.36), ('azulejo', X.azulejo, 1.2), ('caquinho', X.caquinho, 1.7),
 ('pintada', lambda: X.acg('PaintedWood008A', media=(.8, .8, .8)), 1.2), ('madeira', lambda: X.ph('rosewood_veneer1', media=(.30, .30, .30)), 1.3), ('forro', lambda: X.ph('hinoki_planks', media=(.8, .8, .8)), 1.5), ('telha', lambda: X.ph('clay_roof_tiles_02', brilho=.9), 2.4),
 ('croche', X.croche, .56), ('chita', X.chita, .9), ('retalhos', X.retalhos, 1.), ('liso', X.liso, .8), ('papeis', X.papeis, 1.), ('tecido', lambda: X.acg('Fabric032', media=(.5, .5, .5)), .45),
 ('terra', lambda: X.ph('red_dirt_mud_01'), 2.6), ('mato', lambda: X.ph('forest_leaves_02'), 3.0), ('casca', lambda: X.ph('eucalyptus_bark'), 1.6), ('concreto', lambda: X.ph('concrete_floor_worn_001', media=(.35, .35, .35)), 1.8), ('folhas', X.folhas, 1.)]
for i, (n, _, e) in enumerate(FEITAS): C[n] = (i, e)
def grava(i, cor, nor, asp, alfa=None):
    a = (np.clip(X.srgb(np.clip(cor, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8); b = np.dstack([np.clip(nor[..., :2] * .5 + .5, 0, 1), np.clip(asp, 0, 1)]); im = Image.fromarray(a)
    if alfa is not None: im.putalpha(Image.fromarray((np.clip(alfa, 0, 1) * 255).astype(np.uint8)))
    im.save(f'{OUT}/cam/alb_{i:02d}.png', compress_level=1); Image.fromarray((b * 255 + .5).astype(np.uint8)).save(f'{OUT}/cam/nor_{i:02d}.png', compress_level=1)
from concurrent.futures import ProcessPoolExecutor
def faz(i):
    n, f, _ = FEITAS[i]; grava(i, *f()); return (i, dict(X.PAPEIS)) if n == 'papeis' else (i, None)
if __name__ == '__main__':
    marca = f'{OUT}/cam/feitas.json'; ver = os.path.getmtime(X.__file__) + os.path.getmtime(__file__)
    if os.path.exists(marca) and json.load(open(marca))['ver'] == ver: pp = {k: tuple(v) for k, v in json.load(open(marca))['papeis'].items()}
    else:
        with ProcessPoolExecutor(4) as ex: r = list(ex.map(faz, range(len(FEITAS))))
        pp = next(p for _, p in r if p); json.dump(dict(ver=ver, papeis=pp), open(marca, 'w'))
    print('texturas', round(time.time() - t0, 1), flush=True)
    import quarto
    if not so or 'quarto' in so: quarto.montar(pp)
    if not so or 'casa' in so: import casa; casa.montar(pp)
    if not so or 'fora' in so: import fora; fora.montar(pp)
    # quadrinhos dos móveis: 1024, 512 e 256 lado a lado em camadas de 1024
    base = len(FEITAS); lugar = {}; cam = []; livres = []
    for (i, m), t in sorted(F.USADOS.items(), key=lambda k: (-k[1], k[0])):
        s = next((q for q in livres if q[3] == t), None)
        if s is None:
            g = [q for q in livres if q[3] > t]
            if g: q = min(g, key=lambda q: q[3]); livres.remove(q)
            else: cam.append(1); q = (len(cam) - 1, 0, 0, 1024)
            while q[3] > t: h = q[3] // 2; livres += [(q[0], q[1] + h, q[2], h), (q[0], q[1], q[2] + h, h), (q[0], q[1] + h, q[2] + h, h)]; q = (q[0], q[1], q[2], h)
            s = q
        else: livres.remove(s)
        lugar[(i, m)] = s
    N = 1024; A = np.zeros((len(cam), N, N, 4), np.float32); B = np.zeros((len(cam), N, N, 3), np.float32); B[..., :2] = 0; B[..., 2] = .6; A[..., 3] = 1; ORM = {}
    for (i, m), (c, x, y, t) in lugar.items():
        mm = F.abrir(i)[0]['mats'][m]; d = f'{F.DL}/{i}/'; ab = lambda n, md: np.asarray(Image.open(d + n).convert(md).resize((t, t), Image.LANCZOS), np.float32) / 255
        if mm['cor']: q = ab(mm['cor'], 'RGBA' if mm['alfa'] != 'OPAQUE' else 'RGB')
        else: q = np.ones((t, t, 3), np.float32) * X.srgb(np.array((mm['fator'] or [.5, .5, .5, 1])[:3]))
        rgb = X.lin(q[..., :3]); al = q[..., 3] if q.shape[-1] == 4 else np.ones((t, t)); nn = ab(mm['nor'], 'RGB')[..., :2] * 2 - 1 if mm['nor'] else np.zeros((t, t, 2)); o = ab(mm['orm'], 'RGB') if mm['orm'] else np.dstack([np.ones((t, t)), np.full((t, t), .5), np.zeros((t, t))]); ao = o[..., 0] if o[..., 0].mean() > .02 else np.ones((t, t)); rgb = rgb * (ao ** .7)[..., None]
        if mm['alfa'] == 'MASK' or (mm['alfa'] == 'BLEND' and al.min() < .5): # a cor sangra para fora da folha: sem borda escura
            from scipy import ndimage as nd
            id2 = nd.distance_transform_edt(al < .5, return_distances=False, return_indices=True); rgb = rgb[id2[0], id2[1]]
        A[c, y:y + t, x:x + t, :3] = rgb; A[c, y:y + t, x:x + t, 3] = al; B[c, y:y + t, x:x + t, :2] = nn; B[c, y:y + t, x:x + t, 2] = o[..., 1]; ORM[(i, m)] = o[..., 2]
    for c in range(len(cam)): grava(base + c, A[c, ..., :3], np.dstack([B[c, ..., :2], np.ones((N, N))]), B[c, ..., 2], A[c, ..., 3] if A[c, ..., 3].min() < .5 else None)
    for p in F.PECAS:
        if 'movel' in p:
            c, x, y, t = lugar[p['movel']]; u = p['u']; o = ORM[p['movel']]; p['metal'] = o[np.clip((u[:, 1] * t).astype(int), 0, t - 1), np.clip((u[:, 0] * t).astype(int), 0, t - 1)].astype(np.float32); p['u'] = ((np.clip(u, 0, 1) * (t - 3) + 1.5 + np.array([x, y])) / N).astype(np.float32); p['cam'] = base + c; mm = F.abrir(p['movel'][0])[0]['mats'][p['movel'][1]]; p['alfa'] = 1 if mm['alfa'] == 'MASK' or (mm['alfa'] == 'BLEND' and p['movel'][0] in ('grass_medium_01', 'grass_medium_02', 'wooden_broom', 'plastic_broom')) else 0
    pickle.dump(dict(arvores=sys.modules['fora'].ARVORES if 'fora' in sys.modules else [], pecas=F.PECAS, caixas=F.CAIXAS, camadas=base + len(cam), papeis=pp, nomes={k: v for k, v in C.items()}), open(OUT + '/pecas.pkl', 'wb'))
    z = {}
    for p in F.PECAS: k = (p['zona'], '' if not p['nome'] else 'móvel'); z[k] = z.get(k, 0) + len(p['t'])
    print('camadas', base, '+', len(cam), 'peças', len(F.PECAS), 'triângulos', z, round(time.time() - t0, 1), 's')
    ch = [p for p in F.PECAS if p['zona'] == 'chao']
    if ch: pickle.dump([{k: v for k, v in p.items()} for p in ch], open(OUT + '/uv_chao.pkl', 'wb'))
