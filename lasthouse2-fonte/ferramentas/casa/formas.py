"""Formas básicas da casa. Coordenadas do jogo, em metros: x = leste, y = cima, z = sul. O v da textura cresce para baixo (como no glTF)."""
import json, os
import numpy as np

PECAS = []       # tudo que foi construído
CAIXAS = []      # colisão: x0,z0,x1,z1,altura,bloqueia a vista?
ZONA = ['quarto']
CAMADAS = {}     # nome -> (número, metros por repetição)

def zona(z): ZONA[0] = z
def rot(ry=0., rx=0., rz=0.):
    c, s = np.cos(ry), np.sin(ry); Y = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); c, s = np.cos(rx), np.sin(rx); X = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); c, s = np.cos(rz), np.sin(rz); Z = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); return Y @ X @ Z

def normais(v, t, quina=None):
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v)
    for k in range(3): np.add.at(n, t[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

def peca(v, n, u, t, tex, cor=(1, 1, 1), metal=0., asp=1., rel=1., luz=0, nome=None, pivo=(0, 0, 0), dens=1., alfa=0, zona=None, sombra=True):
    """cor: tinta multiplicada na textura (linear, 0..2). asp: multiplica a aspereza. rel: força do relevo. luz: grupo que acende esta peça."""
    v = np.asarray(v, np.float32).reshape(-1, 3); n = np.asarray(n, np.float32).reshape(-1, 3); u = np.asarray(u, np.float32).reshape(-1, 2); t = np.asarray(t, np.int32).reshape(-1, 3)
    c = np.broadcast_to(np.asarray(cor, np.float32), v.shape).copy()
    p = dict(zona=zona or ZONA[0], nome=nome, pivo=tuple(float(x) for x in pivo), v=v, n=n, u=u, t=t, cam=CAMADAS[tex][0] if isinstance(tex, str) else tex, c=c, metal=np.broadcast_to(np.float32(metal), len(v)).copy(), asp=np.broadcast_to(np.float32(asp), len(v)).copy(), rel=np.broadcast_to(np.float32(rel), len(v)).copy(), luz=luz, dens=dens, alfa=alfa, sombra=sombra)
    PECAS.append(p); return p

def mexe(p, pos=(0, 0, 0), R=None, s=1.):
    if R is not None: p['v'] = p['v'] @ R.T.astype(np.float32); p['n'] = p['n'] @ R.T.astype(np.float32)
    p['v'] = p['v'] * np.float32(s) + np.asarray(pos, np.float32); return p

def grade(P, tex, nu, nv, U=None, fecha=False, **k):
    """superfície: P(i/nu, j/nv) -> ponto; U -> uv (em metros já divididos pela repetição)"""
    a, b = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); v = np.asarray(P(a.ravel(), b.ravel()), np.float32); v = v.T if v.shape[0] == 3 else v
    i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing='ij'); q = (i * (nv + 1) + j).ravel(); t = np.vstack([np.stack([q, q + nv + 1, q + nv + 2], 1), np.stack([q, q + nv + 2, q + 1], 1)])
    n = normais(v, t)
    if fecha: m = n.reshape(nu + 1, nv + 1, 3); s = m[0] + m[-1]; s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-9; m[0] = m[-1] = s; n = m.reshape(-1, 3)
    u = np.stack([a.ravel(), b.ravel()], 1) if U is None else np.stack(U(a.ravel(), b.ravel()), 1); return peca(v, n, u, t, tex, **k)

def quad(o, du, dv, tex, uv=None, div=(1, 1), **k):
    """retângulo: canto o, lados du e dv; a frente é du x dv"""
    o, du, dv = (np.asarray(x, np.float64) for x in (o, du, dv)); e = CAMADAS[tex][1] if isinstance(tex, str) else 1.; lu, lv = np.linalg.norm(du), np.linalg.norm(dv)
    if uv is None: uv = (0, lv / e, lu / e, 0) # u para a direita, v para baixo (dv é "para cima")
    u0, v0, u1, v1 = uv; n = np.cross(du, dv); n /= np.linalg.norm(n)
    return grade(lambda a, b: (o[:, None] + du[:, None] * a + dv[:, None] * b), tex, div[0], div[1], U=lambda a, b: (u0 + (u1 - u0) * a, v0 + (v1 - v0) * b), **k)

FACES = {'+x': ((1, 0, 1), (0, 0, -1), (0, 1, 0)), '-x': ((0, 0, 0), (0, 0, 1), (0, 1, 0)), '+y': ((0, 1, 1), (1, 0, 0), (0, 0, -1)), '-y': ((0, 0, 0), (1, 0, 0), (0, 0, 1)), '+z': ((0, 0, 1), (1, 0, 0), (0, 1, 0)), '-z': ((1, 0, 0), (-1, 0, 0), (0, 1, 0))}
def caixa(c, m, tex, ch=0., faces=None, gira=False, R=None, pos=(0, 0, 0), centro_uv=True, **k):
    """caixa de centro c e tamanho m; ch = chanfro (cantos quebrados que pegam luz). gira: veio da textura na vertical/horizontal trocado"""
    c, m = np.asarray(c, float), np.asarray(m, float); e = CAMADAS[tex][1]; V, N, U, T = [], [], [], []; b = 0; h = m / 2; ch = min(ch, h.min() * .9)
    for f in (faces or FACES):
        o, du, dv = (np.asarray(x, float) for x in FACES[f]); n = np.cross(du, dv); ax = np.argmax(np.abs(n)); lu, lv = abs(du @ m), abs(dv @ m); ce = n * h[ax]
        a, bb = lu / 2 - ch, lv / 2 - ch; P = [ce + du * x + dv * y for x, y in ((-a, -bb), (a, -bb), (a, bb), (-a, bb))]
        desl = (hash((round(c[0], 3), round(c[1], 3), round(c[2], 3), f)) % 97) / 97 if centro_uv else 0
        uu = [((x + lu / 2) / e, (lv / 2 - y) / e) for x, y in ((-a, -bb), (a, -bb), (a, bb), (-a, bb))]
        if gira: uu = [(y, x) for x, y in uu]
        V += P; N += [n] * 4; U += [(x + desl, y + desl * .7) for x, y in uu]; T += [(b, b + 1, b + 2), (b, b + 2, b + 3)]; b += 4
    if ch > 0 and not faces: # faixas do chanfro e cantos, com a normal girando de uma face para a outra
        for i in range(3):
            j, l = (i + 1) % 3, (i + 2) % 3
            for sj in (-1, 1):
                for sl in (-1, 1):
                    p = [];
                    for si in (-1, 1):
                        A = np.zeros(3); A[i] = si * (h[i] - ch); B = A.copy(); A[j] = sj * h[j]; A[l] = sl * (h[l] - ch); B[j] = sj * (h[j] - ch); B[l] = sl * h[l]; nA = np.zeros(3); nA[j] = sj; nB = np.zeros(3); nB[l] = sl; p.append((A, nA, B, nB))
                    q = [p[0][0], p[1][0], p[1][2], p[0][2]]; nn = [p[0][1], p[1][1], p[1][3], p[0][3]]; g = np.cross(q[1] - q[0], q[2] - q[0]); s = np.zeros(3); s[j] = sj; s[l] = sl; V += q; N += nn
                    L = 2 * (h[i] - ch) / e; U += [(0, 0), (L, 0), (L, ch * 1.4 / e), (0, ch * 1.4 / e)]; T += [(b, b + 1, b + 2), (b, b + 2, b + 3)] if g @ s > 0 else [(b, b + 2, b + 1), (b, b + 3, b + 2)]; b += 4
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    s = np.array([sx, sy, sz], float); q = []
                    for i in range(3): A = s * (h - ch); A[i] = s[i] * h[i]; q.append(A)
                    g = np.cross(q[1] - q[0], q[2] - q[0]); V += q; N += [np.eye(3)[i] * s[i] for i in range(3)]; U += [(0, 0), (.01, 0), (0, .01)]; T += [(b, b + 1, b + 2)] if g @ s > 0 else [(b, b + 2, b + 1)]; b += 3
    v, n = np.array(V), np.array(N, float)
    if R is not None: v, n = v @ R.T, n @ R.T
    return peca(v + c + np.asarray(pos), n, U, T, tex, **k)

def torno(perfil, tex, n=24, pos=(0, 0, 0), sx=1., sz=1., R=None, s=1., vu=None, fecha=True, quinas=38, **k):
    """peça de torno: perfil = lista (raio, altura) de baixo para cima; quinas vivas onde o perfil dobra mais que o ângulo dado"""
    p = np.asarray(perfil, float) * s; e = CAMADAS[tex][1]; d = np.diff(p, axis=0); L = np.hypot(*d.T) + 1e-9; nn = np.stack([d[:, 1], -d[:, 0]], 1) / L[:, None]; ac = np.r_[0, np.cumsum(L)]; q, nq, aq, seg = [], [], [], []
    for i in range(len(d)): # cada trecho com normais lisas ou vivas
        a = nn[i]; na = a if i == 0 or a @ nn[i - 1] < np.cos(np.radians(quinas)) else a + nn[i - 1]; nb = a if i == len(d) - 1 or a @ nn[i + 1] < np.cos(np.radians(quinas)) else a + nn[i + 1]; b = len(q); q += [p[i], p[i + 1]]; nq += [na / np.linalg.norm(na), nb / np.linalg.norm(nb)]; aq += [ac[i], ac[i + 1]]; seg.append(b)
    q, nq, aq = np.array(q), np.array(nq), np.array(aq); an = np.linspace(0, 2 * np.pi, n + 1); C, S = np.cos(an), np.sin(an); M = len(q)
    V = np.stack([np.outer(q[:, 0], S) * sx, np.repeat(q[:, 1:2], n + 1, 1), np.outer(q[:, 0], C) * sz], -1).reshape(-1, 3); N = np.stack([np.outer(nq[:, 0], S) / sx, np.repeat(nq[:, 1:2], n + 1, 1), np.outer(nq[:, 0], C) / sz], -1).reshape(-1, 3); N /= np.linalg.norm(N, axis=1, keepdims=True)
    volta = max(1, round(2 * np.pi * p[:, 0].max() / e)) if vu is None else 1; U = np.stack([np.tile(an / (2 * np.pi) * volta, M), np.repeat(-aq / e, n + 1)], -1)
    if vu: u0, v0, u1, v1 = vu; U = np.stack([u0 + (u1 - u0) * np.tile(an / (2 * np.pi), M), v1 + (v0 - v1) * np.repeat((aq - aq[0]) / (aq[-1] - aq[0]), n + 1)], -1)
    T = []
    for b in seg:
        i = np.arange(n); a0 = b * (n + 1) + i; b0 = (b + 1) * (n + 1) + i; z0, z1 = q[b][0] < 1e-6, q[b + 1][0] < 1e-6
        if not z0: T.append(np.stack([a0, a0 + 1, b0 + 1], 1))
        if not z1: T.append(np.stack([a0, b0 + 1, b0], 1))
    if R is not None: V, N = V @ R.T, N @ R.T
    return peca(V + np.asarray(pos), N, U, np.vstack(T), tex, **k)

def suaviza(p, n=8):
    """curva lisa (Catmull-Rom) por uma lista de pontos"""
    p = np.asarray(p, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); r = []
    for i in range(1, len(q) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = q[i - 1:i + 3]; r.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (-a + 3 * b - 3 * c + d) * t ** 3))
    return np.vstack(r + [p[-1:]])

def tubo(pts, r, tex, n=8, tampas=True, **k):
    p = np.asarray(pts, float); e = CAMADAS[tex][1]; m = len(p); r = np.broadcast_to(np.asarray(r, float), m); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; a = np.array([0, 1, 0]) if abs(t[0, 1]) < .9 else np.array([1, 0, 0]); X = []; x = np.cross(a, t[0]); x /= np.linalg.norm(x)
    for i in range(m): x = x - t[i] * (x @ t[i]); x /= np.linalg.norm(x) + 1e-9; X.append(x.copy())
    X = np.array(X); Y = np.cross(t, X); an = np.linspace(0, 2 * np.pi, n + 1); N = X[:, None] * np.cos(an)[None, :, None] + Y[:, None] * np.sin(an)[None, :, None]; V = p[:, None] + N * r[:, None, None]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    U = np.stack([np.tile(an / (2 * np.pi) * max(1, round(2 * np.pi * r.max() / e)), m), np.repeat(L / e, n + 1)], -1); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); q = (i * (n + 1) + j).ravel(); T = np.vstack([np.stack([q, q + 1, q + n + 2], 1), np.stack([q, q + n + 2, q + n + 1], 1)]); V, N = V.reshape(-1, 3), N.reshape(-1, 3)
    if tampas:
        for f, s in ((0, -1), (m - 1, 1)):
            b = len(V); V = np.vstack([V, p[f:f + 1], V[f * (n + 1):f * (n + 1) + n + 1]]); N = np.vstack([N, np.tile(t[f] * s, (n + 2, 1))]); U = np.vstack([U, np.zeros((n + 2, 2))]); k2 = np.arange(n); T = np.vstack([T, np.stack([np.full(n, b), b + 1 + k2, b + 2 + k2] if s > 0 else [np.full(n, b), b + 2 + k2, b + 1 + k2], 1)])
    return peca(V, N, U, T, tex, **k)

def rolico(a, b, r, tex, n=8, **k): return tubo([a, b], r, tex, n, **k)

def bola(c, r, tex, n=16, m=10, **k):
    r = np.broadcast_to(np.asarray(r, float), 3); e = CAMADAS[tex][1]; c = np.asarray(c, float)
    p = grade(lambda a, b: np.stack([c[0] + r[0] * np.sin(np.pi * b) * np.sin(2 * np.pi * a), c[1] - r[1] * np.cos(np.pi * b), c[2] + r[2] * np.sin(np.pi * b) * np.cos(2 * np.pi * a)]), tex, n, m, U=lambda a, b: (a * max(1, round(6.28 * r[0] / e)), -b * 3.14 * r[1] / e), **k); d = (p['v'] - c) / r ** 2; p['n'] = (d / np.linalg.norm(d, axis=1, keepdims=True)).astype(np.float32); return p

def ondas(o, larg, alt, tex, ry=0., amp=.03, n=5., div=(48, 10), seed=0, junta=0., lados=2, **k):
    """pano pendurado com dobras (cortina, toalha). o = canto de cima; larg na direção girada por ry"""
    r = np.random.default_rng(seed); f1, f2, a2 = r.uniform(0, 6), r.uniform(0, 6), r.uniform(.25, .5); e = CAMADAS[tex][1]; R = rot(ry); o = np.asarray(o, float)
    def P(a, b): z = amp * (.55 + .45 * b) * (np.sin(a * n * 6.283 + f1 + .5 * np.sin(b * 2.2 + f2)) + a2 * np.sin(a * n * 6.283 * 1.83 + f2 + b * 1.1)); x = a * larg * (1 - junta * (1 - b) * .15) + .006 * np.sin(b * 9 + a * 20); return R @ np.stack([x, -b * alt, z]) + o[:, None]
    folga = 1.25; ps = [grade(P, tex, div[0], div[1], U=lambda a, b: (a * larg * folga / e, b * alt / e), **k)]
    if lados == 2: q = ps[0]; ps.append(peca(q['v'] - q['n'] * .0012, -q['n'], q['u'], q['t'][:, ::-1], q['cam'], **k))
    return ps

def bate(x0, z0, x1, z1, h=2.65, vista=False, zona=None): CAIXAS.append(dict(x0=min(x0, x1), z0=min(z0, z1), x1=max(x0, x1), z1=max(z0, z1), h=h, vista=vista, zona=zona or ZONA[0]))

# ---------- móveis prontos (Poly Haven, CC0), já leves ----------
MOV = os.environ.get('MOV', '/tmp/claude-0/s/794498892558/scratchpad/r2/casa/mov'); DL = os.environ.get('DL', '/tmp/claude-0/s/794498892558/scratchpad/dl')
SEM = {('alarm_clock_01', 1), ('Camera_01', 2), ('hanging_picture_frame_01', 0), ('hanging_picture_frame_02', 2), ('hanging_picture_frame_03', 2), ('standing_picture_frame_01', 0), ('security_light', 2)} # vidros
USADOS = {} # (id, material) -> lado da textura pedido
_cache = {}
def abrir(i):
    if i not in _cache:
        m = json.load(open(f'{MOV}/{i}.json')); b = open(f'{MOV}/{i}.bin', 'rb').read(); ps = []
        for p in m['partes']: f = lambda k, d, w: np.frombuffer(b, d, p[k][1], p[k][0]).reshape(-1, w); n = f('n', '<f4', 3).copy(); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; ps.append(dict(no=p['no'], mat=p['mat'], pivo=p['pivo'], v=f('v', '<f4', 3).copy(), n=n, u=f('u', '<f4', 2).copy(), t=f('i', '<u4', 3).astype(np.int32)))
        _cache[i] = (m, ps)
    return _cache[i]

def movel(i, x, y, z, ry=0., s=1., tex=512, apoia=True, so=None, menos=None, larg=None, rx=0., rz=0., cor=(1, 1, 1), asp=1., nome=None, pivo=None, dens=1., **k):
    """põe um móvel com o pé em (x, y, z). so/menos: filtra pelas peças do modelo. nome: vira peça que mexe"""
    m, ps = abrir(i); ps = [p for p in ps if (so is None or any(q in p['no'] for q in so)) and (menos is None or not any(q in p['no'] for q in menos))]
    todos = np.vstack([p['v'] for p in abrir(i)[1]]); lo, hi = todos.min(0), todos.max(0); c = np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) if apoia else np.zeros(3); s = s if larg is None else larg / max(hi[0] - lo[0], hi[2] - lo[2]); R = rot(ry, rx, rz); saida = []
    for p in ps:
        if m['mats'][p['mat']]['vidro'] or (i, p['mat']) in SEM: continue
        chave = (i, p['mat']); USADOS[chave] = max(USADOS.get(chave, 0), tex); v = (p['v'] - c) * s @ R.T + np.array([x, y, z])
        saida.append(peca(v, p['n'] @ R.T, p['u'], p['t'], 0, cor=cor, asp=asp, nome=nome, pivo=pivo or (0, 0, 0), dens=dens, **k)); saida[-1]['movel'] = chave; saida[-1]['no'] = p['no']; saida[-1]['pivo_no'] = tuple(((np.array(p['pivo']) - c) * s @ R.T + np.array([x, y, z])).tolist())
    return saida

# ---------- ajudantes da casa ----------
H = 2.65
def T(h, b=.8):
    """cor em hexadecimal -> tinta linear (dividida pela média da textura)"""
    h = h.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]); return tuple((np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) / b).tolist())

def parede(a, b, faixas, buracos=(), y0=0., y1=H, div=0., **k):
    """parede de a até b (x, z), vista de dentro da esquerda para a direita. faixas: (y0, y1, textura, cor[, aspereza]). buracos: (w0, w1, y0, y1) no eixo da parede"""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.hypot(*d); d /= L; ax = 0 if abs(d[0]) > .5 else 1; bs = [(*sorted((abs(w0 - a[ax]), abs(w1 - a[ax]))), z0, z1) for w0, w1, z0, z1 in buracos]
    for f in faixas:
        f0, f1, tex, cor = f[:4]; f0, f1 = max(f0, y0), min(f1, y1); xs = sorted({0., L, *[v for q in bs for v in q[:2]]}); ys = sorted({f0, f1, *[v for q in bs for v in q[2:] if f0 < v < f1]}); e = CAMADAS[tex][1]
        for i in range(len(xs) - 1):
            for j in range(len(ys) - 1):
                cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
                if any(q[0] < cx < q[1] and q[2] < cy < q[3] for q in bs) or ys[j + 1] - ys[j] < 1e-4 or xs[i + 1] - xs[i] < 1e-4: continue
                o = a + d * xs[i]; w = xs[i + 1] - xs[i]; quad((o[0], ys[j], o[1]), (d[0] * w, 0, d[1] * w), (0, ys[j + 1] - ys[j], 0), tex, uv=((xs[i] + a.sum()) / e, (H - ys[j]) / e, (xs[i + 1] + a.sum()) / e, (H - ys[j + 1]) / e), cor=cor, asp=f[4] if len(f) > 4 else 1., div=(max(1, int(w / 1.2)), 1), **k)

def comodo(r, faixas, buracos, **k):
    """as quatro paredes de um retângulo. buracos = {'n': [...], 'l': [...], 's': [...], 'o': [...]}"""
    x0, x1, z0, z1 = r
    for q, a, b in (('n', (x0, z0), (x1, z0)), ('l', (x1, z0), (x1, z1)), ('s', (x1, z1), (x0, z1)), ('o', (x0, z1), (x0, z0))): parede(a, b, faixas[q] if isinstance(faixas, dict) else faixas, buracos.get(q, ()), **k)

def chao(r, tex, y=0., cor=(1, 1, 1), teto=False, div=(4, 4), **k):
    x0, x1, z0, z1 = r; e = CAMADAS[tex][1]
    if teto: quad((x0, y, z0), (x1 - x0, 0, 0), (0, 0, z1 - z0), tex, uv=(x0 / e, z0 / e, x1 / e, z1 / e), cor=cor, div=div, **k)
    else: quad((x0, y, z1), (x1 - x0, 0, 0), (0, 0, z0 - z1), tex, uv=(x0 / e, z1 / e, x1 / e, z0 / e), cor=cor, div=div, **k)

def rodape(r, buracos, cor, h=.085, e=.014, tex='pintada'):
    """rodapé em volta do cômodo, pulando os vãos"""
    x0, x1, z0, z1 = r
    for q, eixo, fixo, w0, w1, s in (('n', 0, z0, x0, x1, 1), ('s', 0, z1, x0, x1, -1), ('o', 1, x0, z0, z1, 1), ('l', 1, x1, z0, z1, -1)):
        cortes = sorted([(max(w0, b[0]), min(w1, b[1])) for b in buracos.get(q, ()) if b[2] < .05]); p = w0
        for c0, c1 in cortes + [(w1, w1)]:
            if c0 - p > .02:
                m = (p + c0) / 2; L = c0 - p; f = fixo + s * e / 2
                caixa((m, h / 2, f) if eixo == 0 else (f, h / 2, m), (L, h, e) if eixo == 0 else (e, h, L), tex, faces=[('+z' if s > 0 else '-z') if eixo == 0 else ('+x' if s > 0 else '-x'), '+y'], cor=cor, dens=.8, gira=eixo == 1)
            p = max(p, c1)

def almofada(c, m, tex, p=5., n=9, R=None, rugas=0., seed=0, **k):
    """volume fofo (almofada, assento, travesseiro): superelipsoide com rugas"""
    h = np.asarray(m, float) / 2; e = CAMADAS[tex][1]; r = np.random.default_rng(seed); f = [r.uniform(2, 7, 3) * r.choice([-1, 1], 3) for _ in range(5)]; fa = r.uniform(0, 6, 5); s = []; g = np.linspace(-1, 1, n + 1); a, b = (x.ravel() for x in np.meshgrid(g, g, indexing='ij')); i, j = np.meshgrid(np.arange(n), np.arange(n), indexing='ij'); q = (i * (n + 1) + j).ravel(); t = np.vstack([np.stack([q, q + n + 1, q + n + 2], 1), np.stack([q, q + n + 2, q + 1], 1)]); V, N, U, F = [], [], [], []
    for ax in range(3):
        for sg in (-1, 1):
            d = np.zeros((len(a), 3)); u, v = [(2, 1), (0, 2), (0, 1)][ax]; d[:, ax] = sg; d[:, u] = a * (1 if (ax, sg) in ((0, -1), (1, -1), (2, 1)) else -1); d[:, v] = b; w = d / (np.abs(d) ** p).sum(1, keepdims=True) ** (1 / p); nn = np.sign(w) * np.abs(w) ** (p - 1) / h; nn /= np.linalg.norm(nn, axis=1, keepdims=True); x = w * h
            if rugas: z = sum(np.sin(w @ fk * 1.6 + ph) for fk, ph in zip(f, fa)) / 3; x = x + nn * (rugas * z)[:, None]
            uu = np.stack([(a if u != v else b) * h[u], -d[:, v] * h[v]], 1) / e
            V.append(x); N.append(nn); U.append(uu); F.append(t + len(a) * len(F))
    v, n2, F = np.vstack(V), np.vstack(N), np.vstack(F); g2 = np.cross(v[F[:, 1]] - v[F[:, 0]], v[F[:, 2]] - v[F[:, 0]]); vira = (g2 * n2[F[:, 0]]).sum(1) < 0; F[vira] = F[vira][:, ::-1]
    if rugas: nr = normais(v, F); n2 = nr # o relevo das rugas aparece na luz
    if R is not None: v, n2 = v @ R.T, n2 @ R.T
    return peca(v + np.asarray(c), n2, np.vstack(U), F, tex, **k)

def loft(aneis, tex, tampa=(False, False), **k):
    """pele por anéis de mesma contagem: cada anel é (m, 3), fechado"""
    A = np.asarray(aneis, float); a, m = A.shape[:2]; A = np.concatenate([A, A[:, :1]], 1); e = CAMADAS[tex][1]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A.mean(1), axis=0), axis=1) + .5 * np.abs(np.diff(np.linalg.norm(A - A.mean(1, keepdims=True), axis=2).mean(1))))]; i, j = np.meshgrid(np.arange(a - 1), np.arange(m), indexing='ij'); q = (i * (m + 1) + j).ravel(); T0 = np.vstack([np.stack([q, q + 1, q + m + 2], 1), np.stack([q, q + m + 2, q + m + 1], 1)]); V = A.reshape(-1, 3); n = normais(V, T0).reshape(a, m + 1, 3); s = n[:, 0] + n[:, -1]; s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-9; n[:, 0] = n[:, -1] = s; U = np.stack([np.tile(np.linspace(0, 1, m + 1), a), np.repeat(L / e, m + 1)], 1); N = n.reshape(-1, 3)
    for lado, f in ((tampa[0], 0), (tampa[1], a - 1)):
        if lado: b = len(V); c = A[f, :-1].mean(0); g = np.cross(A[f, 1] - A[f, 0], c - A[f, 0]); g /= np.linalg.norm(g) + 1e-9; dentro = A[min(1, a - 1) if f == 0 else a - 2].mean(0) - c; s = -1 if g @ dentro > 0 else 1; V = np.vstack([V, c[None], A[f]]); N = np.vstack([N, np.tile(g * s, (m + 2, 1))]); U = np.vstack([U, np.zeros((m + 2, 2))]); z = np.arange(m); T0 = np.vstack([T0, np.stack([np.full(m, b), b + 1 + z, b + 2 + z] if s > 0 else [np.full(m, b), b + 2 + z, b + 1 + z], 1)])
    return peca(V, N, U, T0, tex, **k)

def elipse(cx, y, cz, rx, rz, n=28, p=2., rz2=None):
    """anel no plano do chão (superelipse); rz2 = raio para trás"""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False); s, c = np.sin(t), np.cos(t); f = lambda q: np.sign(q) * np.abs(q) ** (2 / p); z = f(c) * np.where(c > 0, rz, rz if rz2 is None else rz2); return np.stack([cx + f(s) * rx, np.full(n, y), cz + z], 1)

def papel(qual, c, larg, normal='+z', gira=0., papeis=None, folga=.002, curva=0., alt=None, **k):
    """impresso colado na parede: c = centro; normal: para onde olha"""
    u0, v0, u1, v1 = papeis[qual]; a = larg * (v1 - v0) / (u1 - u0) if alt is None else alt; R = {'+z': rot(0), '-z': rot(np.pi), '+x': rot(np.pi / 2), '-x': rot(-np.pi / 2), '+y': rot(0, -np.pi / 2)}[normal] @ rot(0, 0, gira)
    return grade(lambda s, t: R @ np.stack([(s - .5) * larg, (t - .5) * a, folga + curva * ((2 * t - 1) ** 2 * (t < .5) + .4 * (2 * s - 1) ** 2)]) + np.asarray(c, float)[:, None], 'papeis', 4 if curva else 1, 4 if curva else 1, U=lambda s, t: (u0 + (u1 - u0) * s, v1 + (v0 - v1) * t), **k)

def fio(pts, r=.0035, cor=(.02, .02, .02), n=5, **k): return tubo(suaviza(pts, 6), r, 'liso', n, tampas=False, cor=cor, dens=k.pop('dens', .3), **k)
