"""Blender: procura panos e chapas virados do avesso. De muitos pontos da casa saem raios para todos os lados; se o
primeiro lado que o raio encontra é o de trás, aquela peça está virada. blender -b --python avesso.py -- <pasta> <saída.json>"""
import sys, os, json, pickle, math, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
D, SAI = sys.argv[sys.argv.index('--') + 1:][:2]; t0 = time.time(); V, T, dono, o = [], [], [], 0; fichas = []
def poe(p, k):
    global o
    v = p['v']
    if p['nome']: c, s = math.cos(p.get('ry', 0)), math.sin(p.get('ry', 0)); v = v @ np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T + np.array(p['pivo'])
    V.append(v); T.append(p['t'] + o); dono.append(np.full(len(p['t']), len(fichas))); fichas.append(k); o += len(v)
for z in ('quarto', 'casa', 'fora'):
    for i, p in enumerate(pickle.load(open(f'{D}/uv_{z}.pkl', 'rb'))):
        if not p['alfa']: poe(p, [z, i])
for i, p in enumerate(pickle.load(open(D + '/pecas.pkl', 'rb'))['pecas']):
    if p['nome'] and p['zona'] != 'mata' and not p['alfa'] and p['nome'] != 'pizza': poe(p, ['pecas', i])
V = np.vstack(V); T = np.vstack(T); dono = np.concatenate(dono); bvh = BVHTree.FromPolygons(V.tolist(), T.tolist()); print('árvore', round(time.time() - t0, 1), flush=True)
n = 2600; k = np.arange(n) + .5; ph = np.arccos(1 - 2 * k / n); th = np.pi * (1 + 5 ** .5) * k; dirs = [Vector(d) for d in np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1)]
olhos = [(x, y, z) for y in (.35, 1.1, 1.75, 2.3) for x, z in [(-1.4, .8), (0, .9), (.6, .2), (-1.2, -.3), (.9, 1.2), (-.4, -.3), (-2.77, 1.2), (-2.77, 0), (-2.77, -2), (-2.77, -4), (-1.6, -2.4), (-.4, -2.5), (-1.7, -3.9), (-.6, -3.4), (-6, .4), (-4.4, -.2), (-5.2, 1.2), (-5.4, -1.4), (-4.4, -1.8), (-6.2, -2.5), (-5.2, -3.4), (-4.2, -3.8)]]
olhos += [(x, y, z) for y in (.5, 1.65, 2.6) for x, z in [(-5.1, 3), (-3.8, 3.4), (-6.6, 3.2), (-5, 6), (-1, 4), (1.2, 3.2), (3.5, 3), (4, -1), (3.6, -5), (1.2, -3), (0, -6.5), (-3, -6), (-6, -6), (-8.5, -5), (-9.5, 0), (-8, 4), (0, 6.5), (5, 6), (6.4, -3), (3, 9)]]
f, a = np.zeros(len(fichas)), np.zeros(len(fichas))
for q in olhos:
    q = Vector(q)
    for d in dirs:
        h = bvh.ray_cast(q, d, 30.)
        if h[2] is not None: a[dono[h[2]]] += h[1].dot(d) > 0; f[dono[h[2]]] += 1
r = [dict(de=fichas[i], avesso=int(a[i]), total=int(f[i])) for i in np.argsort(-a) if a[i] > 3]; json.dump(r, open(SAI, 'w')); print(len(olhos), 'olhos', round(time.time() - t0, 1), 's;', len(r), 'peças com avesso à vista', flush=True)
