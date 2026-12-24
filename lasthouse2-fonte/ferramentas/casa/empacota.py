"""Junta a casa pronta (peças, imagens, luzes e sondas) nos arquivos que o jogo lê.
uso: empacota.py <pasta das peças> <pasta das luzes> <pasta de saída> [geo] [cam] [luz] [sondas]"""
import sys, os, json, pickle, struct, io, subprocess, time
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
import exr, sondas as Q
W, L, S = sys.argv[1:4]; so = sys.argv[4:]; faz = lambda k: not so or k in so; os.makedirs(S, exist_ok=True); D = pickle.load(open(W + '/pecas.pkl', 'rb')); t0 = time.time(); AQUI = os.path.dirname(os.path.abspath(__file__))
def pacote(nome, itens, extra=None):
    """[tamanho do índice][índice em JSON][dados]"""
    o = 0; ix = {}
    for k, b in itens: ix[k] = [o, len(b)]; o += len(b)
    j = json.dumps(dict(extra or {}, arquivos=ix), separators=(',', ':')).encode(); open(f'{S}/{nome}', 'wb').write(struct.pack('<I', len(j)) + j + b''.join(b for _, b in itens)); print(f'{nome:22s} {(len(j) + o) / 1e6:6.2f} MB', round(time.time() - t0, 1), 's', flush=True)
def webp(im, q, alfa=100):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6, alpha_quality=alfa, exact=False); return b.getvalue()

# ---------- geometria ----------
def comodo(z, c): # em que cômodo cai cada triângulo
    if z == 'quarto': return np.zeros(len(c), int), ['quarto']
    if z == 'casa': return np.where(c[:, 0] < -3.37, 2, np.where(c[:, 0] < -2.17, 0, 1)), ['corredor', 'banheiro', 'sala']
    return np.where(c[:, 2] > 0, 0, 1), ['frente', 'fundos']
def malha(ps, nome, uv1=True, tris=None, **k):
    v = np.vstack([p['v'] for p in ps]).astype(np.float64); n = np.vstack([p['n'] for p in ps]); u = []; o = 0; T = []
    for p in ps:
        q = p['u'].astype(np.float64); fx = np.ptp(q, axis=0).max()
        if fx > 14: q = q * (6 / fx)
        u.append(q - np.floor(q.mean(0)) if p['cam'] < 12 or 12 < p['cam'] < 18 else q); T.append(p['t'] + o); o += len(p['v'])
    u = np.vstack(u); t = np.vstack(T) if tris is None else tris; c = np.vstack([p['c'] for p in ps]); R = lambda a: np.concatenate([p[a] for p in ps]); cam = np.concatenate([np.full(len(p['v']), p['cam']) for p in ps]); lz = np.concatenate([np.full(len(p['v']), p['luz']) for p in ps]); w = np.vstack([p['u1'] for p in ps]) if uv1 else np.zeros((len(v), 2))
    us, inv = np.unique(t.ravel(), return_inverse=True); t = inv.reshape(-1, 3); mn = v[us].min(0); e = float(np.ptp(v[us], axis=0).max()) or 1.; n = n[us] / (np.linalg.norm(n[us], axis=1, keepdims=True) + 1e-9)
    pos = np.zeros((len(us), 4), np.uint16); pos[:, :3] = np.clip(np.round((v[us] - mn) / e * 65535), 0, 65535); nor = np.zeros((len(us), 4), np.int8); nor[:, :3] = np.round(n * 127); assert np.abs(u[us]).max() < 8, (nome, np.abs(u[us]).max())
    cor = np.zeros((len(us), 4), np.uint8); cor[:, :3] = np.clip(np.round(np.sqrt(np.clip(c[us], 0, 2.5) / 2.5) * 255), 0, 255); cor[:, 3] = np.round(np.clip(R('metal')[us], 0, 1) * 255); dad = np.stack([cam[us], lz[us], np.clip(np.round(R('asp')[us] / 3 * 255), 0, 255), np.clip(np.round(R('rel')[us] / 3 * 255), 0, 255)], 1).astype(np.uint8)
    arr = dict(pos=pos, nor=nor, uv0=np.round(u[us] * 4096).astype(np.int16), cor=cor, dad=dad)
    if uv1: arr['uv1'] = np.clip(np.round(w[us] * 65535), 0, 65535).astype(np.uint16)
    return dict(nome=nome, nv=len(us), nt=len(t), min=[round(float(x), 6) for x in mn], esc=e, **k), arr, t.astype(np.uint32)
def lapis(ps):
    """os lápis do copo da mesa vieram deitados no ar: põe cada um em pé dentro do copo, meio tombado"""
    copo = np.array([0.3535, 0.0, -1.3655]); k = 0
    for p in ps:
        v = p['v']; a, b = v.min(0), v.max(0)
        if p['cam'] != 28 or a[1] < 0.79 or a[0] < 0.1 or b[0] > 0.42 or a[2] < -1.40 or b[2] > -1.29: continue
        if a[0] > 0.33: v[:, 0] -= 0.10; v[:, 1] -= a[1] - 0.787; v[:, 2] += 0.06; continue # a borracha fica do lado, na mesa
        c = v.mean(0); ex = np.linalg.svd((v - c)[:: max(1, len(v) // 200)], full_matrices=False)[2]; ex = ex * np.sign(np.linalg.det(ex)); g = k * 2.4; tomba = 0.20 + 0.05 * (k % 3); r = 0.008 + 0.004 * (k % 3)
        if ((v - c) @ ex[0])[np.argmax(np.abs((v - c) @ ex[0]))] < 0: ex[:2] *= -1
        y = np.array([np.sin(g) * np.sin(tomba), np.cos(tomba), np.cos(g) * np.sin(tomba)]); x = np.cross(y, [0, 0, 1.]); x /= np.linalg.norm(x); R = np.stack([y, x, np.cross(y, x)]) # linha 0: comprimento
        q = (v - c) @ ex.T; q[:, 0] -= q[:, 0].min(); v[:] = q @ R + copo + [np.sin(g) * r, 0.793, np.cos(g) * r]; p['n'][:] = p['n'] @ ex.T @ R; k += 1
    print('lápis em pé:', k)
def geo():
    G = {'quarto': [], 'casa': [], 'fora': []}
    for z in G:
        ps = pickle.load(open(f'{W}/uv_{z}.pkl', 'rb'))
        if z == 'quarto': lapis(ps)
        for al in (False, True):
            qs = [p for p in ps if bool(p['alfa']) == al]
            if not qs: continue
            o = np.cumsum([0] + [len(p['v']) for p in qs]); T = np.vstack([p['t'] + a for p, a in zip(qs, o)]); V = np.vstack([p['v'] for p in qs]); q, nomes = comodo(z, V[T].mean(1))
            for i, nm in enumerate(nomes):
                if (q == i).any(): G[z].append(malha(qs, nm, True, T[q == i], alfa=int(al), tipo='fixo'))
        mv = {}
        for p in D['pecas']:
            if p['nome'] and (p['zona'] == z or z == 'fora' and p['zona'] == 'mata'): mv.setdefault((p['nome'], bool(p['alfa'])), []).append(p)
        for (nm, al), qs in mv.items(): G[z].append(malha(qs, nm, False, alfa=int(al), tipo='mata' if z == 'fora' else 'movel', pivo=[round(float(x), 4) for x in qs[0]['pivo']], ry=round(float(qs[0].get('ry', 0)), 4)))
    ch = pickle.load(open(W + '/uv_chao.pkl', 'rb'))
    for p in ch: p['u'] = p['u'] * 0
    G['fora'].append(malha(ch, 'chao', True, alfa=0, tipo='chao'))
    tmp = S + '/_cru'; os.makedirs(tmp, exist_ok=True)
    for z, ms in G.items():
        with open(f'{tmp}/{z}.dat', 'wb') as f:
            ix = []
            for m, arr, t in ms:
                e = dict(m, partes={})
                for k, a in list(arr.items()) + [('idx', t)]: e['partes'][k] = [f.tell(), a.nbytes, a.itemsize * (a.shape[1] if k != 'idx' else 1)]; f.write(a.tobytes())
                ix.append(e)
        ex = {}
        if z == 'fora': ex = dict(arvores=[[round(float(x), 3) for x in a] for a in D['arvores']])
        if z == 'quarto': ex = dict(caixas=[[round(float(c[k]), 3) for k in ('x0', 'z0', 'x1', 'z1', 'h')] + [int(c['vista']), c['zona']] for c in D['caixas']])
        json.dump(dict(ex, malhas=ix), open(f'{tmp}/{z}.json', 'w'))
    print(subprocess.run(['node', AQUI + '/empacota.mjs', tmp, S], capture_output=True, text=True))

# ---------- imagens das camadas ----------
def img_cam(i):
    a = Image.open(f'{W}/cam/alb_{i:02d}.png'); n = Image.open(f'{W}/cam/nor_{i:02d}.png').convert('RGB'); al = a.mode == 'RGBA' and np.asarray(a)[..., 3].min() < 250
    return i, webp(a if al else a.convert('RGB'), 84, 92), webp(n, 84)
def cams():
    us = lambda zs: {int(p['cam']) for p in D['pecas'] if p['zona'] in zs}
    A = sorted(us(['quarto'])); B = sorted(us(['casa']) - set(A)); C = sorted(set(range(D['camadas'])) - set(A) - set(B))
    with ProcessPoolExecutor(4) as ex: r = {i: (a, n) for i, a, n in ex.map(img_cam, range(D['camadas']))}
    for nm, k in (('cam_quarto.bin', A), ('cam_casa.bin', B), ('cam_fora.bin', C)): pacote(nm, [(f'{t}{i}', r[i][j]) for i in k for j, t in enumerate('an')], dict(total=D['camadas']))

# ---------- luz calculada: cada canal vira um cinza, com escala de logaritmo ----------
K = 600.
def cinza(a):
    m = float(max(np.percentile(a, 99.93), 1e-4)); v = np.log1p(K * np.clip(a, 0, m)) / np.log1p(K * m); return webp(Image.fromarray(np.round(v * 255).astype(np.uint8), 'L').convert('RGB'), 90), round(m, 5)
def luzes(nome, js):
    its, mx = [], {}
    for j, chs in js:
        f = f'{L}/{j}_f_ch.exr'
        if not os.path.exists(f): print('FALTA', f); continue
        a = np.maximum(exr.ler(f)[..., :3], 0)
        with ThreadPoolExecutor(3) as ex: r = list(ex.map(lambda c: cinza(a[..., c]), chs))
        for c, (b, m) in zip(chs, r): its.append((f'{j}_{c}', b)); mx[f'{j}_{c}'] = m
        mx[j] = a.shape[0]
    pacote(nome, its, dict(k=K, max=mx))
def sds():
    r = {}
    for z in Q.NOS:
        js = [f'{z}_{x}' for x in 'abc' if os.path.exists(f'{L}/{z}_{x}_s.npz')]; o = 0; ds = [np.load(f'{L}/{j}_s.npz') for j in js]
        if not js: print('FALTA sondas de', z); continue
        bom = ds[0]['bom']
        for q in Q.NOS[z]:
            x0, x1, nx, z0, z1, nz, y0, y1, ny = Q.GRADES[q]; n = nx * ny * nz; b = bom[o:o + n]; pt = Q.pontos(q).reshape(-1, 3); ruim = np.where(~b)[0]; bons = np.where(b)[0]; viz = bons[np.argmin(((pt[ruim][:, None] - pt[bons][None]) ** 2).sum(-1), 1)] if len(ruim) else ruim
            for j, d in zip(js, ds):
                for t in ('direta', 'volta'): a = d[t][o:o + n].copy(); a[ruim] = a[viz]; r[f'{q}_{j[-1]}_{t}'] = a.astype(np.float16)
            o += n
    pacote('sondas.bin', [(k, v.tobytes()) for k, v in r.items()], dict(grades={q: Q.GRADES[q] for z in Q.NOS for q in Q.NOS[z] if any(k.startswith(q + '_') for k in r)}))
if __name__ == '__main__':
    if faz('geo'): geo()
    if faz('cam'): cams()
    if faz('luz'):
        luzes('luz_quarto.bin', [('quarto_a', (0, 1, 2)), ('quarto_b', (0, 1, 2))]); luzes('luz_casa.bin', [('casa_a', (0, 1, 2)), ('casa_b', (0, 1, 2))]); luzes('luz_fora.bin', [(f'{z}_{x}', (0, 1, 2)) for x in 'ab' for z in ('fora', 'chao')]); luzes('luz_manha.bin', [('quarto_c', (0, 1)), ('casa_c', (0, 1))])
    if faz('sondas'): sds()
