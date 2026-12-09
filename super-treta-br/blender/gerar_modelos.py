# -*- coding: utf-8 -*-
"""
Gera os bonecos 3D do Super Treta BR (versão 2) com o Blender.
Uso:   blender -b -P gerar_modelos.py      (ou: python gerar_modelos.py, com bpy + numpy + scikit-image)
Saída: ../models.js   (o jogo carrega esse arquivo)

Como funciona
 1. Cada lutador é descrito por formas simples (elipsoides, cones arredondados, caixas), cada uma
    presa a um osso. Elas viram um campo de distância (SDF) e se fundem suavemente: o corpo sai
    inteiro e contínuo (músculo, barriga, pescoço), sem bolinhas nas juntas.
 2. Roupa é uma casca: as mesmas formas do corpo, cortadas (barra, manga) e infladas alguns mm.
    Cabelo, barba e sobrancelha são cascas da cabeça recortadas por uma máscara.
 3. Marching cubes (scikit-image) gera a malha; o Blender suaviza e simplifica (Decimate).
 4. Cada triângulo ganha a cor da camada que aparece ali; cada vértice ganha pesos de osso
    (skinning) para o jogo dobrar braço, perna e tronco. A cabeça é rígida (osso da cabeça).
"""
import bpy, bmesh, json, base64, os, math, time
import numpy as np
from mathutils import Matrix
from skimage.measure import marching_cubes

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models.js')
F32 = np.float32
rng = np.random.default_rng(44)
HIPS, CHEST, HEAD, SHL, ELL, SHR, ELR, HPL, KNL, HPR, KNR = range(11)   # mesma ordem dos ossos no jogo
SH = lambda s: SHL if s > 0 else SHR
EL = lambda s: ELL if s > 0 else ELR
HP = lambda s: HPL if s > 0 else HPR
KN = lambda s: KNL if s > 0 else KNR
LR = (1, -1)
HC = .12   # centro da cabeça acima do pivô do pescoço


def V3(v): return np.asarray(v, F32)
def nrm(v): v = V3(v); return v / np.linalg.norm(v)
def rot(x=0., y=0., z=0.):
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (Rx @ Ry @ Rz).astype(F32)
I3 = np.eye(3, dtype=F32)
def above(y): return (V3((0, -1, 0)), -float(y))          # mantém y >= valor
def below(y): return (V3((0, 1, 0)), float(y))            # mantém y <= valor
def plane(n, pt): n = nrm(n); return (n, float(n @ V3(pt)))   # mantém n·(p-pt) <= 0
def lerp(a, b, t): return V3(a) + (V3(b) - V3(a)) * t

# ------------------------------------------------------------------ formas (SDF)
def El(c, r, col=None, R=None, **kw): return dict(t='e', c=V3(c), r=V3(r), R=I3 if R is None else R, col=col, **kw)
def Cn(a, b, r1, r2, col=None, **kw): return dict(t='c', a=V3(a), b=V3(b), r1=float(r1), r2=float(r2), col=col, **kw)
def Bx(c, h, rad, col=None, R=None, **kw): return dict(t='b', c=V3(c), h=V3(h), rad=float(rad), R=I3 if R is None else R, col=col, **kw)
def BIG(cuts): return Bx((0, 0, 0), (4, 4, 4), 0, cuts=cuts)   # "tudo", recortado por planos (máscaras)

def sd_rcone(P, a, b, r1, r2):
    ba = b - a; l2 = float(ba @ ba); rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1. / l2
    pa = P - a; y = pa @ ba; z = y - l2
    xv = pa * l2 - y[:, None] * ba; x2 = (xv * xv).sum(1)
    y2 = y * y * l2; z2 = z * z * l2
    k = float(np.sign(rr)) * rr * rr * x2
    d = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
    d = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, d)
    return np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2, d)

def noise(P, a, f, mode=0):
    x, y, z = P[:, 0] * f, P[:, 1] * f, P[:, 2] * f
    if mode == 1:   # sulcos ao longo de y (fios de cabelo / rabo)
        return a * np.sin(x * 1.7 + np.sin(z * .9)) * np.sin(z * 1.9 + np.sin(x * .7))
    return a * np.sin(x + 1.3 + np.sin(y * .7)) * np.sin(y * 1.13 + .7 + np.sin(z * .8)) * np.sin(z * .91 + 2.1 + np.sin(x * .6))

def sdp(p, P):
    t = p['t']
    if t == 'e':
        q = (P - p['c']) @ p['R']; r = p['r']
        k0 = np.sqrt(((q / r) ** 2).sum(1)); k1 = np.sqrt(((q / (r * r)) ** 2).sum(1))
        d = k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    elif t == 'c':
        d = sd_rcone(P, p['a'], p['b'], p['r1'], p['r2'])
    else:
        q = np.abs((P - p['c']) @ p['R']) - (p['h'] - p['rad'])
        d = np.sqrt((np.maximum(q, 0) ** 2).sum(1)) + np.minimum(q.max(1), 0) - p['rad']
    for n, off in p.get('cuts', ()):
        d = np.maximum(d, P @ n - off)
    if p.get('nz'):
        d = d + noise(P, *p['nz'])
    return d.astype(F32)

def aabb(p):
    if p['t'] == 'e': m = float(p['r'].max()); return p['c'] - m, p['c'] + m
    if p['t'] == 'c': m = max(p['r1'], p['r2']); return np.minimum(p['a'], p['b']) - m, np.maximum(p['a'], p['b']) + m
    m = float(np.linalg.norm(p['h'])); return p['c'] - m, p['c'] + m

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)

class GridEv:   # avalia formas numa grade 3D (só dentro da caixa de cada forma)
    def __init__(s, lo, hi, h):
        s.h, s.lo = h, V3(lo); s.n = np.ceil((V3(hi) - s.lo) / h).astype(int) + 1
        s.ax = [s.lo[i] + h * np.arange(s.n[i], dtype=F32) for i in range(3)]
    def union(s, prims):
        F = np.full(tuple(s.n), 1., F32)
        for p in prims:
            lo, hi = aabb(p); pad = p.get('k', 0) + 2 * s.h + (abs(p['nz'][0]) if p.get('nz') else 0)
            i0 = np.maximum(np.floor((lo - pad - s.lo) / s.h).astype(int), 0)
            i1 = np.minimum(np.ceil((hi + pad - s.lo) / s.h).astype(int) + 1, s.n)
            if np.any(i1 <= i0): continue
            X, Y, Z = np.meshgrid(*(s.ax[i][i0[i]:i1[i]] for i in range(3)), indexing='ij')
            d = sdp(p, np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)).reshape(X.shape)
            sl = tuple(slice(i0[i], i1[i]) for i in range(3))
            F[sl] = smax(F[sl], -d, p.get('k', 0)) if p.get('op') == 'sub' else smin(F[sl], d, p.get('k', 0))
        return F

class PtsEv:    # avalia formas em pontos soltos
    def __init__(s, P): s.P = P
    def union(s, prims):
        F = np.full(len(s.P), 1., F32)
        for p in prims:
            d = sdp(p, s.P)
            F = smax(F, -d, p.get('k', 0)) if p.get('op') == 'sub' else smin(F, d, p.get('k', 0))
        return F

def lfield(L, ev):
    F = ev.union(L['prims']) - L.get('t', 0) if L.get('prims') else None
    sh = L.get('shell')
    if sh:
        f = ev.union(sh['base']) - sh['t']
        if sh.get('mask'): f = smax(f, ev.union(sh['mask']), sh.get('mk', 0))
        F = f if F is None else np.minimum(F, f)
    if L.get('carve'): F = smax(F, -ev.union(L['carve']), L.get('kc', .002))
    return F

def lprims(L):
    sh = L.get('shell') or {}
    return (L.get('prims') or []) + (sh.get('base') or [])

# ------------------------------------------------------------------ malha
def arrays(me):
    n = len(me.vertices)
    V = np.empty(n * 3, F32); me.vertices.foreach_get('co', V)
    N = np.empty(n * 3, F32); me.vertices.foreach_get('normal', N)
    me.calc_loop_triangles()
    T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T)
    return V.reshape(-1, 3), N.reshape(-1, 3), T.reshape(-1, 3)

def blender_clean(v, fc, target, smooth, keep=None):
    me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], fc.tolist()); me.update()
    ob = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(ob)
    if smooth:
        m = ob.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    if len(fc) > target:
        d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = target / len(fc)
        if keep is not None:   # vértices na borda entre cores (peso 0) custam mais para sumir: a borda fica lisa
            vg = ob.vertex_groups.new(name='k'); vg.add(np.nonzero(~keep)[0].tolist(), 1., 'REPLACE')
            vg.add(np.nonzero(keep)[0].tolist(), .05, 'REPLACE')   # peso 0 travaria o vértice: usa 0.05
            d.vertex_group = 'k'; d.vertex_group_factor = KEEPF
    dg = bpy.context.evaluated_depsgraph_get()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob, do_unlink=True); bpy.data.meshes.remove(me)
    out = arrays(me2); bpy.data.meshes.remove(me2)
    return out

KEEPF = .0004
def extract(layers, h, target, smooth=1, pad=.02, ctxf=lambda P: None):
    lo, hi = np.full(3, 9., F32), np.full(3, -9., F32)
    for L in layers:
        for p in lprims(L):
            if p.get('op') != 'sub':
                a, b = aabb(p); lo, hi = np.minimum(lo, a), np.maximum(hi, b)
    ev = GridEv(lo - pad, hi + pad, h)
    F = None
    for L in layers:
        f = lfield(L, ev); F = f if F is None else np.minimum(F, f)
    v, fc, _, _ = marching_cubes(F, 0., spacing=(h, h, h), allow_degenerate=False)
    v = (v + ev.lo).astype(F32)
    if np.einsum('ij,ij->i', v[fc[:, 0]], np.cross(v[fc[:, 1]], v[fc[:, 2]])).sum() < 0:
        fc = fc[:, ::-1]
    cv = colorize(layers, v, ctxf(v), True); tcv = cv[fc]
    keep = np.zeros(len(v), bool); keep[fc[(tcv[:, 0] != tcv[:, 1]) | (tcv[:, 1] != tcv[:, 2])].ravel()] = True
    keep[fc[keep[fc].any(1)].ravel()] = True
    return blender_clean(v, np.ascontiguousarray(fc), target, smooth, keep)

def colorize(layers, P, ctx=None, keep=False):
    ev = PtsEv(P)
    li = np.stack([lfield(L, ev) for L in layers], 1).argmin(1)
    cols = np.zeros(len(P), np.int64)
    for k, L in enumerate(layers):
        m = np.nonzero(li == k)[0]
        if not len(m): continue
        cl = np.full(len(m), L['col'], np.int64)
        ap = [p for p in (L.get('prims') or []) if p.get('op') != 'sub']
        if any(p.get('col') is not None for p in ap):
            D = np.stack([np.abs(sdp(p, P[m])) - p.get('pri', 0) for p in ap], 1)
            pc = np.array([L['col'] if p.get('col') is None else p['col'] for p in ap], np.int64)
            cl = pc[D.argmin(1)]
        if L.get('post') and (not keep or L.get('sharp')): cl = L['post'](P[m], cl, ctx, m)
        cols[m] = cl
    return cols

def bone_D(layers, P):
    D = np.full((len(P), 11), 9., F32)
    for L in layers:
        for p in lprims(L):
            if p.get('op') == 'sub' or p.get('bone') is None: continue
            D[:, p['bone']] = np.minimum(D[:, p['bone']], sdp(p, P))
    return D

def skin_w(D, sig=.013):
    W = np.exp(-(D - D.min(1, keepdims=True)) / sig)
    o = np.argsort(-W, 1)[:, :2]
    a = np.take_along_axis(W, o, 1)
    return o.astype(np.uint8), a[:, 0] / (a[:, 0] + a[:, 1])

def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()

def pack(V, N, T, tc, W=None, stf=None):
    pal = sorted(set(tc.tolist())); pi = {c: i for i, c in enumerate(pal)}
    ci = np.array([pi[c] for c in tc.tolist()], np.int64)
    uk, inv = np.unique((T.astype(np.int64) * 256 + ci[:, None]).ravel(), return_inverse=True)
    vi = uk // 256
    assert len(uk) < 65536, len(uk)
    Nn = N[vi] / np.maximum(np.linalg.norm(N[vi], axis=1, keepdims=True), 1e-6)
    d = dict(p=b64(np.round(V[vi] * 10000).astype(np.int16)), n=b64(np.round(Nn * 127).astype(np.int8)),
             c=b64((uk % 256).astype(np.uint8)), i=b64(inv.reshape(-1, 3).astype(np.uint16)), pal=pal)
    if W is not None:
        d['j'] = b64(W[0][vi]); d['w'] = b64(np.round(W[1][vi] * 255).astype(np.uint8))
    if stf is not None:   # listras: (fase, máscara) por vértice, em centésimos
        r = stf(vi, np.array(pal, np.int64)[uk % 256])
        if r is not None:
            d['st'] = b64(np.stack([np.clip(np.round(r[0] * 100), -32000, 32000), r[1] * 100], 1).astype(np.int16))
    return d

# ------------------------------------------------------------------ peças pequenas (olhos, óculos, presilha)
def bm_arrays(bm):
    me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free()
    out = arrays(me); bpy.data.meshes.remove(me); return out

def M4(c, R=None, s=(1, 1, 1)):
    M = Matrix.Translation(tuple(float(v) for v in c))
    if R is not None: M = M @ Matrix(R.tolist()).to_4x4()
    return M @ Matrix.Diagonal((*(float(v) for v in s), 1.))

def sphere(c, r, col, R=None, seg=(14, 10)):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1., matrix=M4(c, R, r))
    return (*bm_arrays(bm), col)

def box(c, h, col, R=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1., matrix=M4(c, R, 2 * V3(h)))
    bmesh.ops.split_edges(bm, edges=bm.edges[:])
    return (*bm_arrays(bm), col)

def star(c, R, ro, ri, th, col):
    bm = bmesh.new()
    pts = [((ro if i % 2 == 0 else ri) * math.cos(i * math.pi / 5 + math.pi / 2), (ro if i % 2 == 0 else ri) * math.sin(i * math.pi / 5 + math.pi / 2)) for i in range(10)]
    bot = [bm.verts.new((x, y, -th / 2)) for x, y in pts]; top = [bm.verts.new((x, y, th / 2)) for x, y in pts]
    bm.faces.new(bot[::-1]); bm.faces.new(top)
    for i in range(10):
        j = (i + 1) % 10; bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.split_edges(bm, edges=bm.edges[:])
    bmesh.ops.transform(bm, matrix=M4(c, R), verts=bm.verts[:])
    return (*bm_arrays(bm), col)

def merge(V, N, T, tc, dets):
    Vs, Ns, Ts, Cs, off = [V], [N], [T], [tc], len(V)
    for v, n, t, col in dets:
        Vs.append(v); Ns.append(n); Ts.append(t + off); Cs.append(np.full(len(t), col, np.int64)); off += len(v)
    return np.concatenate(Vs), np.concatenate(Ns), np.concatenate(Ts), np.concatenate(Cs)

# ------------------------------------------------------------------ corpo (pose zero: braços e pernas retos para baixo)
def hand(s, x, yw, hs=1., mit=False):
    if mit:
        return [El((x, yw - .046 * hs, .004), (.031 * hs, .052 * hs, .041 * hs), k=.02),
                El((x - s * .01 * hs, yw - .03 * hs, .036 * hs), (.014 * hs, .025 * hs, .013 * hs), R=rot(x=.3), k=.01)]
    return [El((x, yw - .042 * hs, .002), (.023 * hs, .045 * hs, .04 * hs), k=.02),
            Bx((x - s * .004 * hs, yw - .08 * hs, .005 * hs), (.025 * hs, .023 * hs, .041 * hs), .016 * hs, k=.012),
            Cn((x - s * .015 * hs, yw - .028 * hs, .03 * hs), (x - s * .02 * hs, yw - .07 * hs, .036 * hs), .012 * hs, .0105 * hs, k=.01)]

def foot(s, x, fs=1.):
    P = [El((x, .036, .058 * fs), (.042 * fs, .031, .105 * fs), k=.02), El((x, .042, -.018), (.033, .04, .045), k=.02)]
    for dx, dz, r in ((-.021, .163, .0145), (-.004, .158, .011), (.008, .152, .0102), (.018, .143, .0095), (.027, .132, .009)):
        P.append(El((x + s * dx * fs, .02, dz * fs), (r * fs, r * .9, r * 1.2 * fs), k=.006))
    return P

def human(o):
    hy = o['hipY']; Y = lambda y: hy + y
    sx, sy, ual, fal, tl, sl, hx, ny = (o[k] for k in ('sx', 'sy', 'ual', 'fal', 'tl', 'sl', 'hx', 'ny'))
    cw, cd, ww, wd, pw, pd, nr = (o[k] for k in ('cw', 'cd', 'ww', 'wd', 'pw', 'pd', 'nr'))
    mus, bel, fem, doll, kt = o.get('mus', 0.), o.get('bel', 0.), o.get('fem', 0.), o.get('doll', 0), o.get('kt', .05)
    S = []
    def A(p, part, bone, side=0):
        p['part'], p['bone'], p['side'] = part, bone, side; S.append(p)
    A(El((0, Y(-.01), -.01), (pw, .115, pd), k=kt), 'pelvis', HIPS)
    for s in LR: A(El((s * pw * .46, Y(-.055), -pd * .4), (pw * .52, .1, pd * .62), k=kt), 'glute', HIPS, s)
    A(El((0, Y(.14), 0), (ww, .15, wd), k=kt), 'abdomen', CHEST)
    A(El((0, Y(sy - .17), -.01), (cw, .2, cd), k=kt), 'chest', CHEST)
    A(El((0, Y(sy - .035), -.02), (sx * .9, .065, cd * .72), k=kt), 'chest', CHEST)
    for s in LR:
        A(El((s * sx * .42, Y(sy + .005), -.03), (sx * .42, .035 + .04 * mus, .05 + .01 * mus), R=rot(z=-s * .32), k=kt), 'trap', CHEST, s)
        A(El((s * cw * .7, Y(sy - .2), -cd * .2), (.03 + .05 * mus, .15, cd * .65), R=rot(z=s * .12), k=kt), 'lat', CHEST, s)
        if fem:
            A(El((s * .058, Y(sy - .15), cd * .62), (.05 * fem, .047 * fem, .043 * fem), R=rot(x=-.25), k=.03), 'pec', CHEST, s)
        elif not doll:
            A(El((s * cw * .46, Y(sy - .115), cd * .62), (cw * (.42 + .1 * mus), .055 + .025 * mus, .016 + .04 * mus), R=rot(z=s * .15), k=.035), 'pec', CHEST, s)
    if mus > .3:
        for r in range(3):
            for s in LR: A(El((s * .033, Y(.08 + r * .065), wd * .8), (.03, .027, .022), k=.018), 'abdomen', CHEST, s)
    if bel > 0:
        A(El((0, Y(.11 + .03 * bel), wd * .15 + .07 * bel), (ww * (.92 + .12 * bel), .14 + .05 * bel, wd * .7 + .1 * bel), k=kt), 'belly', CHEST)
        if bel > .5:
            for s in LR:
                A(El((s * ww * .8, Y(.05), -.02), (.075 * bel, .075, .11 * bel), k=kt), 'belly', CHEST, s)
                A(El((s * cw * .42, Y(sy - .16), cd * .5), (cw * .42, .075, .065), k=.04), 'pec', CHEST, s)
    A(Cn((0, Y(sy - .05), -.015), (0, Y(ny + .035), .006), nr * 1.15, nr, k=.04), 'neck', CHEST)
    for s in LR:   # braços
        x, ys = s * sx, Y(sy); ye = ys - ual; yw = ye - fal
        A(El((s * (sx + .012), ys - .025, 0), (o['dr'], o['dr'] * 1.25, o['dr'] * 1.1), k=.035), 'delt', SH(s), s)
        A(Cn((x, ys - .04, 0), (x, ye, 0), o['ar1'], o['ar2'], k=.03), 'uarm', SH(s), s)
        if not doll:
            A(El((x, ys - ual * .52, .01 + .012 * mus), (o['ar1'] * (.78 + .3 * mus), ual * .27, o['ar1'] * (.75 + .35 * mus)), k=.025), 'uarm', SH(s), s)
            A(El((x, ys - ual * .42, -.012), (o['ar1'] * .82, ual * .32, o['ar1'] * .78), k=.025), 'uarm', SH(s), s)
        A(Cn((x, ye, 0), (x, yw, 0), o['fr1'], o['fr2'], k=.03), 'farm', EL(s), s)
        if not doll:
            A(El((s * (sx + .005), ye - fal * .28, .006), (o['fr1'] * 1.02, fal * .28, o['fr1'] * .95), k=.025), 'farm', EL(s), s)
        for p in hand(s, x, yw, o.get('hs', 1.), doll): A(p, 'hand', EL(s), s)
    for s in LR:   # pernas
        x, yh = s * hx, Y(-.02); yk = yh - tl; ya = yk - sl
        A(Cn((x, Y(0), 0), (x, yk, 0), o['tr1'], o['tr2'], k=.04), 'thigh', HP(s), s)
        if not doll:
            A(El((s * (hx + .008), yh - tl * .42, .02), (o['tr1'] * .9, tl * .36, o['tr1'] * .82), k=.03), 'thigh', HP(s), s)
            A(El((x, yh - tl * .45, -.02), (o['tr1'] * .86, tl * .38, o['tr1'] * .78), k=.03), 'thigh', HP(s), s)
            A(El((s * (hx - .03), Y(-.11), 0), (o['tr1'] * .72, .09, o['tr1'] * .78), k=.03), 'thigh', HP(s), s)
            A(El((x, yk - .005, .032), (.037, .042, .027), k=.02), 'knee', KN(s), s)
            A(El((s * (hx + .004), yk - sl * .3, -.022), (o['cr'] * .92, sl * .24, o['cr']), k=.03), 'calf', KN(s), s)
        A(Cn((x, yk, 0), (x, ya, 0), o['tr2'] * .92, o['ak'], k=.03), 'shin', KN(s), s)
        if o.get('bare'):
            for p in foot(s, x, o.get('fs', 1.)): A(p, 'foot', KN(s), s)
    return S

# ------------------------------------------------------------------ roupas
TORSO = {'pelvis', 'glute', 'abdomen', 'belly', 'chest', 'pec', 'lat', 'trap'}

def pick(S, parts, cuts=None, nz=None):
    out = []
    for p in S:
        if p.get('op') == 'sub' or p['part'] not in parts: continue
        q = dict(p); q['col'] = None
        q['cuts'] = list(p.get('cuts', [])) + list((cuts or {}).get(p['part'], []))
        if nz: q['nz'] = nz
        out.append(q)
    return out

def top_layer(S, o, kind, col, hem, sleeve=0., t=.009, post=None):
    Y = lambda y: o['hipY'] + y
    parts = set(TORSO); cuts = {p: [above(Y(hem))] for p in TORSO}
    if kind in ('tee', 'long'):
        parts |= {'delt', 'uarm'}
        if kind == 'tee': cuts['uarm'] = [above(Y(o['sy'] - sleeve))]
        else: parts |= {'farm'}; cuts['farm'] = [above(Y(o['sy'] - o['ual'] - o['fal'] + .012))]
    L = dict(name='top', prims=pick(S, parts, cuts), t=t, col=col, post=post)
    if kind == 'tank':
        L['carve'] = [El((s * o['sx'], Y(o['sy'] - .07), -.005), (o['dr'] + .035, .12, o['cd'] * 1.1)) for s in LR] + \
                     [Cn((0, Y(o['sy'] + .12), .02), (0, Y(o['sy'] - .07), o['cd'] * 1.3), o['nr'] + .004, o['nr'] + .012)]
    return L

def bottom_layer(S, o, kind, col, waist=.06, t=.007, post=None):
    Y = lambda y: o['hipY'] + y
    yk = Y(-.02 - o['tl'])
    parts = {'pelvis', 'glute', 'abdomen', 'belly', 'thigh'}
    cuts = {'abdomen': [below(Y(waist))], 'belly': [below(Y(waist))]}
    if kind == 'pants':
        parts |= {'knee', 'shin', 'calf'}; cuts['shin'] = cuts['calf'] = [above(.113)]
    elif kind == 'shorts':
        cuts['thigh'] = [above(yk + o['tl'] * .45)]
    elif kind == 'bermuda':
        parts |= {'knee'}; cuts['thigh'] = cuts['knee'] = [above(yk - .035)]
    elif kind == 'bloomer':
        cuts['thigh'] = [above(yk + o['tl'] * .25)]
    return dict(name='bottom', prims=pick(S, parts, cuts), t=t, col=col, post=post)

def band(S, parts, y0, y1, t, col, name='band', nz=None):
    c = [above(y0), below(y1)]
    return dict(name=name, prims=pick(S, parts, {p: c for p in parts}, nz), t=t, col=col)

def shoes(kind, o, up, sole, strap=None):
    P, fs, hx = [], o.get('fs', 1.), o['hx']
    for s in LR:
        x = s * hx; b = dict(bone=KN(s), part='shoe', side=s)
        if kind == 'sneaker':
            P += [El((x, .056, .05 * fs), (.05 * fs, .05, .124 * fs), up, k=.02, **b),
                  El((x, .04, .142 * fs), (.047 * fs, .035, .066 * fs), up, k=.02, **b),
                  El((x, .064, -.03), (.044 * fs, .054, .052), up, k=.02, **b),
                  Cn((x, .072, -.005), (x, .118, -.008), .047, .044, up, k=.015, **b),
                  Bx((x, .013, .058 * fs), (.05 * fs, .013, .136 * fs), .011, sole, k=.004, pri=.004, **b)]
        elif kind == 'boot':
            P += [El((x, .056, .05 * fs), (.047 * fs, .05, .124 * fs), up, k=.02, **b),
                  El((x, .036, .16 * fs), (.034 * fs, .027, .08 * fs), up, k=.02, **b),
                  Cn((x, .07, -.008), (x, .33, 0), .05, .058, up, k=.02, **b),
                  Bx((x, .02, -.036), (.035, .02, .035), .006, sole, k=.003, pri=.004, **b),
                  Bx((x, .008, .075 * fs), (.047 * fs, .008, .12 * fs), .007, sole, k=.003, pri=.004, **b)]
        elif kind == 'maryjane':
            P += [El((x, .05, .055 * fs), (.047 * fs, .044, .112 * fs), up, k=.02, **b),
                  El((x, .06, -.025), (.042, .048, .05), up, k=.02, **b),
                  Bx((x, .012, .05 * fs), (.051 * fs, .012, .126 * fs), .01, sole, k=.004, pri=.004, **b),
                  Cn((x - s * .046, .088, .022), (x + s * .046, .088, .022), .008, .008, up, k=.004, **b)]
        else:   # chinelo
            P += [Bx((x, .007, .055 * fs), (.05 * fs, .007, .135 * fs), .006, sole, k=.002, pri=.004, **b),
                  Cn((x - s * .012 * fs, .02, .145 * fs), (x + s * .042 * fs, .032, .06 * fs), .0055, .0055, strap, k=.003, **b),
                  Cn((x - s * .012 * fs, .02, .145 * fs), (x - s * .04 * fs, .032, .06 * fs), .0055, .0055, strap, k=.003, **b)]
    return dict(name='shoe', prims=P, col=up if up is not None else sole)

def hsh(C, sz, seed):   # número pseudoaleatório por célula 3D
    c = np.floor(C / sz)
    return np.modf(np.abs(np.sin(c @ V3((12.9898, 78.233, 37.719)) + seed) * 43758.5453))[0]

def floral(cols):
    def f(P, cl, ctx, m):
        sz = .055; cell = np.floor(P / sz)
        ctr = (cell + .2 + .6 * np.stack([hsh(P, sz, s) for s in (1.1, 2.3, 3.7)], 1)) * sz
        d = np.linalg.norm(P - ctr, axis=1); k = (hsh(P, sz, 5.9) * len(cols)).astype(int)
        cl = cl.copy(); on = d < .015
        cl[on] = np.array(cols)[k[on]]; cl[d < .006] = 0xf6c445
        return cl
    return f

def front_z(layers, x, y, z0=.6):
    zs = np.linspace(z0, -.2, 801).astype(F32)
    P = np.stack([np.full_like(zs, x), np.full_like(zs, y), zs], 1); ev = PtsEv(P)
    F = np.min(np.stack([lfield(L, ev) for L in layers], 1), 1)
    return float(zs[np.argmax(F <= 0)])

def outfit(cid, S, o):
    Y = lambda y: o['hipY'] + y
    yk = Y(-.02 - o['tl'])
    L = []
    if cid in ('benny', 'bennet'):
        def post(P, cl, ctx, m):
            Z, B = ctx['Z'][m], ctx['B'][m]; cl = cl.copy()
            for s in LR:
                cl[(B == HP(s)) & ((Z[:, 0] - s * o['hx']) * s > o['tr1'] * .35) & (np.abs(Z[:, 2]) < .013)] = 0xffd21f
            cl[Z[:, 1] > Y(.035)] = 0x1e3a8a
            return cl
        L += [dict(bottom_layer(S, o, 'shorts', 0x1d4ed8, waist=.065, t=.008, post=post), sharp=1), shoes('sneaker', o, 0xf2f2f2, 0x8a9099)]
    elif cid == 'neex':
        L += [top_layer(S, o, 'tee', 0x9ca3a8, hem=-.07, sleeve=o['ual'] * .5),
              bottom_layer(S, o, 'pants', 0x273449, waist=.05, t=.006), shoes('sneaker', o, 0x1f1f22, 0xe8e8e8)]
    elif cid == 'geraldo':
        L += [top_layer(S, o, 'tank', 0xf0f0f0, hem=-.05),
              bottom_layer(S, o, 'bermuda', 0x8a6a3a, waist=.03, t=.007), shoes('chinelo', o, None, 0x2563eb, 0xfacc15)]
    elif cid == 'davi':
        L += [top_layer(S, o, 'tank', 0xa8702e, hem=-.05),
              bottom_layer(S, o, 'pants', 0xececec, waist=.04, t=.006), shoes('chinelo', o, None, 0xc9962b, 0xf0c64a)]
    elif cid == 'cavalo':
        zf = front_z([dict(prims=S)], 0., Y(.039)) + .017
        pd = o['pd']; tl = [(0, Y(.03), -pd * .9), (0, Y(-.02), -pd - .06), (0, Y(-.13), -pd - .1), (0, Y(-.32), -pd - .11), (0, Y(-.5), -pd - .08)]
        rr = (.022, .035, .05, .058, .04)
        L += [top_layer(S, o, 'tee', 0xd62828, hem=.04, sleeve=o['ual'] * .5),
              bottom_layer(S, o, 'pants', 0x2b4a7a, waist=.065, t=.007),
              band(S, {'pelvis', 'glute', 'abdomen'}, Y(.02), Y(.058), .017, 0x5a3a1e, 'belt'),
              dict(name='buckle', col=0xd4a62a, prims=[Bx((0, Y(.039), zf + .004), (.03, .021, .006), .004, bone=HIPS, part='belt')]),
              shoes('boot', o, 0x6b3f1f, 0x2a1a10),
              dict(name='tail', col=0x161010, prims=[Cn(tl[i], tl[i + 1], rr[i], rr[i + 1], k=.02, nz=(.004, 150, 1), bone=HIPS, part='tail') for i in range(4)])]
    elif cid == 'stef':
        def stripe(Z, B):
            return (Y(o['sy']) - Z[:, 1]) / .03, np.isin(B, (SHL, SHR, ELL, ELR)) & (Z[:, 1] < Y(o['sy'] - .03))
        L += [dict(top_layer(S, o, 'long', 0x121214, hem=-.06, t=.008), stripe=stripe),
              band(S, {'neck'}, Y(o['sy'] - .01), Y(o['sy'] + .028), .012, 0xf5f5f5, 'collar'),
              bottom_layer(S, o, 'pants', 0x23262e, waist=.07, t=.006), shoes('sneaker', o, 0xf5f5f5, 0xc8c8c8)]
    elif cid == 'dollzita':
        flo = floral((0xf472b6, 0x60a5fa, 0xe8506a))
        def stripes(Z, B): return Z[:, 1] / .034, np.ones(len(Z), bool)
        cut = {p: [above(Y(.02))] for p in TORSO}
        skirt = Cn((0, Y(.06), -.008), (0, Y(-.3), -.008), .15, .245, cuts=[below(Y(.05)), above(Y(-.27))], bone=HIPS, part='skirt')
        apron = [Bx((0, Y(-.1), .206), (.1, .175, .005), .004, R=rot(x=-.27), bone=HIPS, part='apron'),
                 Bx((0, Y(o['sy'] - .17), o['cd'] + .012), (.07, .075, .005), .004, bone=CHEST, part='apron'),
                 El((0, Y(.05), -o['pd'] - .045), (.055, .03, .018), R=rot(z=.4), bone=HIPS, part='apron'),
                 El((0, Y(.05), -o['pd'] - .045), (.055, .03, .018), R=rot(z=-.4), bone=HIPS, part='apron')]
        L += [dict(name='dress', prims=pick(S, TORSO, cut) + [skirt], t=.008, col=0xf6ecd8, post=flo),
              dict(name='puff', prims=pick(S, {'delt', 'uarm'}, {'uarm': [above(Y(o['sy'] - .1))]}), t=.02, col=0xf6ecd8, post=flo),
              bottom_layer(S, o, 'bloomer', 0xffffff, waist=.04, t=.013),
              band(S, {'thigh'}, yk + o['tl'] * .25, yk + o['tl'] * .25 + .028, .022, 0xfdfdfd, 'lace', nz=(.0028, 230)),
              dict(name='stock', prims=pick(S, {'thigh', 'knee', 'shin'}, {'thigh': [below(yk + o['tl'] * .32)]}), t=.003, col=0xd9455b, stripe=stripes),
              band(S, TORSO, Y(.03), Y(.068), .018, 0xfbf3e4, 'sash'),
              dict(name='apron', prims=apron, col=0xfbf3e4),
              shoes('maryjane', o, 0x6b3f22, 0x3a2414)]
    return L

# ------------------------------------------------------------------ pose A (malha amarrada com braços abertos)
def apose(o):
    T = {}
    for s in LR:
        T[SH(s)] = T[EL(s)] = (rot(z=s * o['aA']), V3((s * o['sx'], o['hipY'] + o['sy'], 0)))
        T[HP(s)] = T[KN(s)] = (rot(z=s * o['aL']), V3((s * o['hx'], o['hipY'] - .02, 0)))
    return T

def pose_prim(p, T):
    if p.get('bone') not in T: return p
    R, P0 = T[p['bone']]; q = dict(p)
    if p['t'] == 'c': q['a'], q['b'] = P0 + R @ (p['a'] - P0), P0 + R @ (p['b'] - P0)
    else: q['c'], q['R'] = P0 + R @ (p['c'] - P0), (R @ p['R']).astype(F32)
    q['cuts'] = [((R @ n).astype(F32), off + float((R @ n) @ P0 - n @ P0)) for n, off in p.get('cuts', ())]
    return q

def pose_layer(L, T):
    L = dict(L)
    for k in ('prims', 'carve'):
        if L.get(k): L[k] = [pose_prim(p, T) for p in L[k]]
    if L.get('shell'):
        L['shell'] = dict(L['shell'], base=[pose_prim(p, T) for p in L['shell']['base']])
    return L

def to_zero(P, B, T):
    Z = P.copy()
    for b, (R, P0) in T.items():
        m = B == b
        if m.any(): Z[m] = P0 + (P[m] - P0) @ R
    return Z

# ------------------------------------------------------------------ cabeças (coordenadas do osso da cabeça)
def eyes(w, iris):
    D, Dg = [], []
    for s in LR:
        c = V3((s * .033 * w, HC + .011, .0755))
        D.append(sphere(c, (.0125,) * 3, 0xeee8de))
        Dg += [sphere(c + V3((0, 0, .0113)), (.0068, .0068, .0022), iris, seg=(12, 8)), sphere(c + V3((0, 0, .0122)), (.0033, .0033, .0018), 0x0a0a0a, seg=(10, 6)),
               sphere(c + V3((.003, .0032, .0128)), (.0012, .0012, .0008), 0xffffff, seg=(6, 4))]
    return D, Dg

def head_human(h, nr):
    w, jw, fem, nose = h.get('w', 1.), h.get('jaw', 1.), h.get('fem', 0), h.get('nose', 1.)
    cran = El((0, HC + .025, -.012), (.077 * w, .1, .1), k=.02)
    face = El((0, HC - .022, .033), (.058 * w, .072, .068), k=.03)
    jaw = [El((0, HC - .068, .028), (.05 * w * jw, .044, .06), k=.03), El((0, HC - .1, .07), (.023 * jw, .021, .02), k=.02)]
    jaw += [El((s * .048 * w * jw, HC - .058, -.01), (.018, .036, .036), k=.03) for s in LR]
    cheek = [El((s * .045 * w, HC, .062), (.022, .014, .022), k=.02) for s in LR]
    ridge = El((0, HC + .033, .082), (.057 * w, .013 - .004 * fem, .017 - .005 * fem), k=.015)
    S = [cran, face] + jaw + cheek + [ridge]
    S += [El((s * .077 * w, HC + .004, -.006), (.011, .029, .02), k=.008) for s in LR]
    S += [Cn((0, HC + .022, .092), (0, HC - .02, .113 - .004 * fem), .0085, .012 - .002 * fem, k=.012),
          El((0, HC - .025, .112 - .004 * fem), (.014 * nose, .013 * nose, .014 * nose), k=.008)]
    S += [El((s * .0145 * nose, HC - .031, .103), (.011 * nose, .009, .01), k=.006) for s in LR]
    S.append(Cn((0, HC - .075, -.018), (0, -.07, -.02), nr, nr, k=.03))
    if h.get('chub'):   # papada e bochechas cheias
        S += [El((0, HC - .107, .045), (.05, .025, .045), k=.03)] + [El((s * .05 * w, HC - .052, .045), (.03, .036, .036), k=.03) for s in LR]
    smile = h.get('smile')
    if smile:
        S += [El((s * .045 * w, HC - .024, .072), (.024, .019, .022), k=.02) for s in LR]
    lo = .003 if (smile or h.get('happy')) else 0
    S += [El((s * .033 * w, HC + .011, .084), (.019, .0125, .014), op='sub', k=.008) for s in LR]
    for s in LR:
        S += [El((s * .033 * w, HC + .021 - lo * .4, .081), (.0165, .0065, .0125), R=rot(x=-.3), k=.004),
              El((s * .033 * w, HC + .0005 + lo, .0815), (.015, .004 + lo * .4, .0105), k=.004)]
    S += [El((s * (.077 * w + .007), HC + .002, -.002), (.004, .017, .011), op='sub', k=.004) for s in LR]
    lips = [El((0, HC - .0505, .098), (.019 + .003 * fem, .0055 + .001 * fem, .0085), k=.004),
            El((0, HC - .0635, .0955), (.017 + .003 * fem, .0065 + .0015 * fem, .0092), k=.004)]
    extra = []
    if smile:
        mc = [El((0, HC - .061, .1), (.02, .0105, .02), op='sub', k=.003)] + \
             [El((s * .017, HC - .0555, .096), (.011, .0065, .016), R=rot(z=s * .55), op='sub', k=.003) for s in LR]
        extra = [dict(name='teeth', col=0xf2eee4, prims=[Bx((0, HC - .0535, .093), (.02, .0055, .006), .003), Bx((0, HC - .0665, .091), (.016, .004, .005), .003, 0xe4dfd2)]),
                 dict(name='mouth', col=0x3a1414, prims=[El((0, HC - .06, .088), (.022, .012, .008))])]
    else:
        mc = [El((0, HC - .0575, .106), (.0215, .0016, .014), op='sub', k=.002)]
    L = [dict(name='skin', prims=S + mc, col=h['skin']), dict(name='lip', prims=lips + mc, col=h['lip'])] + extra
    ang = h.get('brow_ang', .18)
    bmask = [El((s * .034 * w, HC + .037 + (.003 if smile else 0), .09), (.023, .0048 * h.get('brow_w', 1.), .03), R=rot(z=s * ang)) for s in LR]
    L.append(dict(name='brow', col=h['brow'], shell=dict(base=[cran, face, ridge], t=.0032, mask=bmask)))
    if h.get('lash'):
        L.append(dict(name='lash', col=0x0e0c0c, shell=dict(base=S[:], t=.0016, mask=[El((s * .034 * w, HC + .0148, .09), (.0175, .0022, .02)) for s in LR])))
    hc = h.get('haircol', 0x15100c)
    hk = h.get('hair')
    if hk == 'benny':
        curls, c0, R0 = [], V3((0, HC + .092, -.006)), V3((.084 * w, .07, .098))
        while len(curls) < 230:
            v = rng.normal(size=3); v /= np.linalg.norm(v); p = c0 + v * R0 * rng.uniform(.78, 1.)
            if p[1] < HC + .052 or (p[2] > .065 and p[1] < HC + .085): continue
            r = rng.uniform(.015, .021); curls.append(El(p, (r, r, r), k=.004))
        curls.append(El(c0, R0 * .82, k=.01))
        L.append(dict(name='hair', col=hc, prims=curls, shell=dict(base=[cran], t=.004, mask=[BIG([plane((0, -1, .6), (0, HC + .02, 0))])])))
    elif hk == 'geraldo':
        fr = [El((x * w, HC + .079, .087), (.027, .028, .012), R=rot(x=.45), k=.012, nz=(.0015, 300)) for x in (-.045, -.015, .015, .045)]
        mask = [BIG([plane((0, -1, .7), (0, HC + .015, 0))])] + [El((s * .075 * w, HC - .006, .012), (.014, .026, .016)) for s in LR]
        L.append(dict(name='hair', col=hc, prims=fr, shell=dict(base=[dict(cran, nz=(.0015, 300)), face], t=.01, mask=mask)))
    elif hk == 'stef':
        P = [El((0, HC - .012, -.057), (.083 * w, .102, .066), k=.02, nz=(.0012, 320, 1)),
             El((0, HC + .072, .071), (.076 * w, .036, .037), k=.012, cuts=[above(HC + .04)], nz=(.0012, 320, 1))]
        for s in LR:
            P += [Cn((s * .075 * w, HC + .05, .035), (s * .071 * w, HC - .07, .028), .017, .011, k=.012),
                  Cn((s * .08 * w, HC + .045, -.062), (s * .115, HC - .04, -.088), .027, .033, k=.015, nz=(.0015, 300, 1)),
                  Cn((s * .115, HC - .04, -.088), (s * .108, HC - .225, -.062), .033, .01, k=.015, nz=(.0015, 300, 1))]
        ties = [El((s * .085 * w, HC + .044, -.064), (.014, .017, .017)) for s in LR]
        L += [dict(name='hair', col=hc, prims=P, shell=dict(base=[cran], t=.012, mask=[BIG([plane((0, -1, 1.), (0, HC, 0))])])),
              dict(name='tie', col=0x1a1a1e, prims=ties)]
    bk = h.get('beard')
    if bk == 'benny':
        L.append(dict(name='beard', col=hc, shell=dict(base=[face] + jaw, t=.0026, mask=[
            El((0, HC - .0435, .1), (.021, .0045, .03)), El((0, HC - .093, .08), (.012, .016, .04))])))
    elif bk == 'davi':
        base = [dict(p, nz=(.003, 210)) for p in [face] + jaw + cheek]
        L.append(dict(name='beard', col=hc, prims=[El((0, HC - .128, .066), (.054, .052, .042), k=.02, nz=(.003, 210)),
                                                   El((0, HC - .043, .104), (.033, .011, .014), k=.006, nz=(.002, 260))],
                      shell=dict(base=base, t=.016, mask=[BIG([plane((0, 1, .83), (0, HC + .03, 0))])]),
                      carve=[El((0, HC - .059, .104), (.019, .0105, .022))]))
    return L

def head_horse(h):
    c, hc = h['coat'], HC
    S = [El((0, hc + .045, -.02), (.085, .092, .1), k=.03),
         Cn((0, hc + .05, .03), (0, hc - .075, .26), .074, .055, k=.04),
         El((0, hc - .095, .285), (.058, .058, .055), k=.03),
         El((0, hc - .115, .125), (.046, .03, .11), R=rot(x=-.3), k=.03),
         Cn((0, hc - .02, -.06), (0, -.08, -.035), .078, .072, k=.05)]
    for s in LR:
        S += [El((s * .055, hc - .03, .025), (.036, .072, .075), k=.035),
              El((s * .058, hc + .06, .07), (.026, .018, .032), k=.02),
              Cn((s * .045, hc + .11, -.03), (s * .066, hc + .225, -.045), .026, .006, k=.015)]
    for s in LR:
        S += [El((s * .03, hc - .07, .332), (.011, .017, .013), R=rot(y=s * .5), op='sub', k=.004),
              El((s * .056, hc + .17, -.014), (.01, .038, .01), R=rot(z=-s * .2), op='sub', k=.004),
              El((s * .072, hc + .03, .07), (.016, .016, .02), op='sub', k=.006)]
    S.append(El((0, hc - .13, .26), (.045, .003, .06), op='sub', k=.002))
    def post(P, cl, ctx, m):
        cl = cl.copy(); x, y, z = P[:, 0], P[:, 1], P[:, 2]
        cl[(np.abs(x) < .015 + .03 * np.clip((z - .05) / .25, 0, 1)) & (z > .02) & (y > hc - .1)] = 0xf3efe6
        cl[z > .255] = 0x2e1d14
        return cl
    mane = []
    for i in range(12):
        t = i / 11; p = lerp((0, hc + .145, -.07), (0, -.075, -.118), t) + V3((rng.uniform(-.006, .006), 0, 0))
        mane.append(El(p, (.017, .045, .034), R=rot(x=-.35), nz=(.004, 160, 1), k=.012))
    mane += [El((0, hc + .145, .0), (.026, .045, .022), R=rot(x=.9), k=.012, nz=(.003, 180, 1)),
             El((0, hc + .118, .04), (.022, .04, .018), R=rot(x=1.1), k=.012, nz=(.003, 180, 1))]
    L = [dict(name='skin', prims=S, col=c, post=post), dict(name='hair', prims=mane, col=0x141010)]
    D, Dg = [], []
    for s in LR:
        e = V3((s * .067, hc + .03, .07))
        D.append(sphere(e, (.019, .019, .019), 0x140b06))
        Dg.append(sphere(e + V3((s * .009, .008, .013)), (.0035, .0035, .002), 0xffffff, R=rot(y=s * .7), seg=(8, 6)))
    return L, D, Dg

def head_doll(h, nr):
    S = [El((0, HC + .005, 0), (.098, .108, .098), k=.03), El((0, HC - .045, .02), (.08, .065, .075), k=.05),
         Cn((0, HC - .07, -.01), (0, -.06, -.01), nr, nr, k=.03), El((0, HC - .015, .1), (.008, .007, .006), k=.006)]
    def post(P, cl, ctx, m):
        cl = cl.copy(); x, y, z = P[:, 0], P[:, 1], P[:, 2]
        for s in LR:
            cl[(np.hypot(x - s * .058, y - (HC - .036)) < .019) & (z > .05)] = 0xf4a0a0
        r = np.hypot(x, y - (HC - .03))   # sorrisinho (arco)
        cl[(np.abs(r - .032) < .0028) & (y < HC - .048) & (np.abs(x) < .022) & (z > .06)] = 0xb03a4a
        return cl
    bangs = [Cn((x, HC + .106, .062), (x, HC + .048, .096), .0115, .0125, k=.004) for x in np.linspace(-.062, .062, 7)]
    braid = []
    for s in LR:
        for i in range(7):
            j = i % 2; braid.append(El((s * (.093 + .006 * j), HC - .008 - i * .031, -.012 + .006 * j), (.019, .02, .019), k=.006, nz=(.0015, 250)))
    bows = []
    for s in LR:
        b = V3((s * .095, HC + .012, -.012))
        bows += [El(b + V3((0, .016, .012)), (.012, .02, .014), R=rot(x=-.6)), El(b + V3((0, -.016, .012)), (.012, .02, .014), R=rot(x=.6)), El(b, (.012, .011, .011))]
    def ging(P, cl, ctx, m):
        a = np.floor(P[:, 1] / .0075) % 2; b = np.floor(P[:, 2] / .0075) % 2
        return np.where((a + b) == 2, 0xe0457b, np.where((a + b) == 1, 0xf79cc0, 0xfff1f6))
    L = [dict(name='skin', prims=S, col=0xf2d3b3, post=post),
         dict(name='hair', col=0x7a4a2a, prims=bangs + braid, shell=dict(base=[dict(S[0], nz=(.002, 170))], t=.014, mask=[BIG([plane((0, -1, .8), (0, HC + .005, 0))])])),
         dict(name='bow', col=0xf79cc0, prims=bows, post=ging)]
    D, Dg = [], []
    for s in LR:
        e = V3((s * .038, HC + .002, .094))
        D += [sphere(e, (.018, .018, .006), 0x5a3a22), sphere(e + V3((0, 0, .002)), (.014, .014, .006), 0x2b1a10)]
        D += [sphere(e + V3((dx, dy, .0075)), (.0022, .0022, .001), 0x120a05, seg=(8, 6)) for dx, dy in ((-.004, .004), (.004, .004), (-.004, -.004), (.004, -.004))]
        D += [box(e + V3((s * (-.009 + .009 * k), .021, -.002)), (.0016, .0055, .0012), 0x1a1010, R=rot(z=s * (.45 - .45 * k))) for k in range(3)]
        Dg.append(sphere(e + V3((.005, .005, .0065)), (.0025, .0025, .001), 0xffffff, seg=(8, 6)))
    return L, D, Dg

def glasses(w):
    D, z, y = [], .101, HC + .012
    for s in LR:
        x = s * .034 * w
        D += [box((x, y + .0135, z), (.022, .0022, .0025), 0x0c0c0e), box((x, y - .0135, z), (.022, .0022, .0025), 0x0c0c0e),
              box((x - .0198, y, z), (.0022, .0135, .0025), 0x0c0c0e), box((x + .0198, y, z), (.0022, .0135, .0025), 0x0c0c0e),
              box((s * .074 * w, y + .01, .045), (.0018, .002, .055), 0x0c0c0e)]
    D.append(box((0, y + .008, z + .001), (.0125, .0018, .002), 0x0c0c0e))
    return D

def build_head(h, o):
    if h['kind'] == 'horse':
        L, D, Dg = head_horse(h)
    elif h['kind'] == 'doll':
        L, D, Dg = head_doll(h, o['nr'] / h['hs'])
    else:
        L = head_human(h, o['nr'])
        D, Dg = eyes(h.get('w', 1.), h.get('iris', 0x3b2416))
        if h.get('glasses'): D += glasses(h.get('w', 1.))
        if h.get('clip'): D.append(star((-.079, HC + .06, .022), rot(y=-1.35), .022, .01, .007, 0xffd21f))
    t0 = time.time()
    V, N, T = extract(L, .0027, h.get('tris', 6000))
    tc = colorize(L, V[T].mean(1))
    V, N, T, tc = merge(V, N, T, tc, D)
    ie = len(T) * 3
    V, N, T, tc = merge(V, N, T, tc, Dg)
    V = V * h.get('hs', 1.)
    d = pack(V, N, T, tc); d['ie'] = ie
    print('  cabeça', len(T), 'tri', round(time.time() - t0, 1), 's')
    return d

def wing():
    E = [V3((0, 0, 0)), V3((.2, .24, -.02)), V3((.42, .48, -.06))]
    P = [Cn(E[0], E[1], .04, .03, k=.03), Cn(E[1], E[2], .03, .016, k=.03)]
    edge = lambda t: lerp(E[0], E[1], t * 2) if t < .5 else lerp(E[1], E[2], (t - .5) * 2)
    for n, la, lb, wd, zo in ((8, .26, .52, .05, -.03), (7, .13, .26, .045, -.012), (6, .07, .12, .038, .004)):
        for i in range(n):
            t = (i + .5) / n; a = math.radians(175 - 85 * t); Lf = la + (lb - la) * t
            d = V3((math.sin(a), math.cos(a), 0)); c = edge(t) + d * Lf * .45 + V3((0, 0, zo))
            P.append(El(c, (Lf * .5, wd, .011), R=rot(z=math.atan2(float(d[1]), float(d[0]))), k=.006))
    def post(P_, cl, ctx, m):
        cl = cl.copy(); cl[np.linalg.norm(P_[:, :2] - V3((.2, .12)), axis=1) > .5] = 0xdfe4ec; return cl
    L = [dict(name='wing', prims=P, col=0xffffff, post=post)]
    V, N, T = extract(L, .006, 1800)
    return pack(V, N, T, colorize(L, V[T].mean(1)))

# ------------------------------------------------------------------ lutadores (medidas em metros)
CH = dict(
 benny=dict(sk=dict(tl=.45, sl=.45, hx=.085, sx=.19, sy=.54, ual=.3, fal=.27, ny=.62, aA=.5, aL=.07),
            b=dict(cw=.15, cd=.1, ww=.125, wd=.085, pw=.15, pd=.1, nr=.052, dr=.05, ar1=.046, ar2=.035, fr1=.041, fr2=.027,
                   tr1=.08, tr2=.05, cr=.054, ak=.03, mus=.55),
            skin=0x9a6440, head=dict(kind='human', w=.95, jaw=1.05, lip=0x6e3b2c, brow=0x15100c, hair='benny', beard='benny', haircol=0x15100c, brow_ang=.2)),
 bennet=dict(sk=dict(tl=.47, sl=.46, hx=.13, sx=.3, sy=.6, ual=.32, fal=.3, ny=.7, aA=.78, aL=.09),
             b=dict(cw=.26, cd=.16, ww=.18, wd=.125, pw=.19, pd=.13, nr=.085, dr=.11, ar1=.088, ar2=.058, fr1=.074, fr2=.044,
                    tr1=.12, tr2=.068, cr=.08, ak=.042, mus=1., hs=1.22, fs=1.15),
             skin=0x9a6440, head='benny'),
 neex=dict(sk=dict(tl=.42, sl=.42, hx=.1, sx=.22, sy=.55, ual=.3, fal=.28, ny=.63, aA=.58, aL=.07),
           b=dict(cw=.19, cd=.13, ww=.17, wd=.13, pw=.17, pd=.12, nr=.06, dr=.062, ar1=.055, ar2=.042, fr1=.048, fr2=.032,
                  tr1=.088, tr2=.058, cr=.06, ak=.034, mus=.15, bel=.35, hs=1.05, fs=1.03),
           skin=0x5a3826, head=dict(kind='human', w=1.04, jaw=1.05, lip=0x4a2a22, brow=0x3a3532, smile=1, nose=1.15, brow_ang=-.1, iris=0x241208)),
 geraldo=dict(sk=dict(tl=.38, sl=.38, hx=.15, sx=.29, sy=.56, ual=.29, fal=.27, ny=.65, aA=.82, aL=.1),
              b=dict(cw=.25, cd=.19, ww=.27, wd=.22, pw=.24, pd=.17, nr=.075, dr=.075, ar1=.068, ar2=.05, fr1=.056, fr2=.037,
                     tr1=.115, tr2=.072, cr=.072, ak=.04, bel=1., hs=1.12, fs=1.1, bare=1),
              skin=0xc98d63, head=dict(kind='human', w=1.12, jaw=1.12, lip=0x9a5a4a, brow=0x1b1511, hair='geraldo', chub=1, haircol=0x1b1511, brow_ang=.24, brow_w=1.2)),
 davi=dict(sk=dict(tl=.41, sl=.41, hx=.14, sx=.3, sy=.58, ual=.31, fal=.29, ny=.67, aA=.8, aL=.1),
           b=dict(cw=.25, cd=.18, ww=.25, wd=.2, pw=.23, pd=.16, nr=.075, dr=.08, ar1=.07, ar2=.052, fr1=.058, fr2=.038,
                  tr1=.108, tr2=.07, cr=.07, ak=.04, mus=.25, bel=.8, hs=1.15, fs=1.1, bare=1),
           skin=0xb07a52, head=dict(kind='human', w=1.08, jaw=1.1, lip=0x8a4a3a, brow=0x2a1b12, beard='davi', haircol=0x2a1b12, happy=1, brow_ang=-.05, brow_w=1.4),
           wings=1),
 cavalo=dict(sk=dict(tl=.46, sl=.46, hx=.11, sx=.23, sy=.56, ual=.32, fal=.3, ny=.62, aA=.6, aL=.07),
             b=dict(cw=.2, cd=.13, ww=.16, wd=.11, pw=.16, pd=.11, nr=.07, dr=.064, ar1=.056, ar2=.042, fr1=.05, fr2=.033,
                    tr1=.088, tr2=.058, cr=.06, ak=.034, mus=.5, hs=1.08, fs=1.08),
             skin=0xb57a4e, head=dict(kind='horse', coat=0x8b4a22, tris=7000)),
 stef=dict(sk=dict(tl=.44, sl=.43, hx=.095, sx=.17, sy=.5, ual=.28, fal=.25, ny=.58, aA=.45, aL=.06),
           b=dict(cw=.135, cd=.09, ww=.105, wd=.075, pw=.155, pd=.1, nr=.042, dr=.042, ar1=.037, ar2=.03, fr1=.033, fr2=.024,
                  tr1=.078, tr2=.048, cr=.05, ak=.027, fem=1., hs=.88, fs=.9),
           skin=0xe8b896, head=dict(kind='human', w=.94, jaw=.88, fem=1, nose=.85, lip=0xc0606a, brow=0x1e1612, hair='stef', haircol=0x1e1612,
                                    glasses=1, lash=1, clip=1, brow_ang=.08, brow_w=.7, iris=0x4a2c18)),
 dollzita=dict(sk=dict(tl=.38, sl=.37, hx=.09, sx=.16, sy=.44, ual=.24, fal=.22, ny=.5, aA=.55, aL=.07),
               b=dict(cw=.13, cd=.1, ww=.12, wd=.09, pw=.14, pd=.1, nr=.045, dr=.048, ar1=.042, ar2=.038, fr1=.039, fr2=.034,
                      tr1=.07, tr2=.054, cr=.054, ak=.04, doll=1, fs=.95, kt=.07),
               skin=0xf2d3b3, head=dict(kind='doll', hs=1.32)),
)

def build_body(cid, ch):
    o = dict(ch['sk'], **ch['b']); o['hipY'] = o['tl'] + o['sl'] + .103
    S = human(o)
    T = apose(o)
    layers = [pose_layer(L, T) for L in [dict(name='skin', prims=S, col=ch['skin'])] + outfit(cid, S, o)]
    t0 = time.time()
    def ctxf(P):
        B = bone_D(layers, P).argmin(1); return dict(Z=to_zero(P, B, T), B=B)
    V, N, Tr = extract(layers, .0062, 10000, ctxf=ctxf)
    J, w = skin_w(bone_D(layers, V))
    C = V[Tr].mean(1); Bc = bone_D(layers, C).argmin(1)
    tc = colorize(layers, C, dict(Z=to_zero(C, Bc, T), B=Bc))
    SL = [L for L in layers if L.get('stripe')]
    def stf(vi, vc):
        if not SL: return None
        Bv = bone_D(layers, V).argmin(1); Zv = to_zero(V, Bv, T)
        U, M = np.zeros(len(vi), F32), np.zeros(len(vi), bool)
        for L in SL:
            sel = np.nonzero(vc == L['col'])[0]
            U[sel], M[sel] = L['stripe'](Zv[vi[sel]], Bv[vi[sel]])
        return U, M
    body = pack(V, N, Tr, tc, (J, w), stf)
    sk = {k: round(float(o[k]), 4) for k in ('hipY', 'hx', 'tl', 'sl', 'sx', 'sy', 'ual', 'fal', 'ny', 'aA', 'aL')}
    if cid == 'cavalo':   # curva do peito para o letreiro "SPEED" (no osso do peito)
        yz = o['hipY'] + o['sy'] - .19; xs = np.linspace(-.12, .12, 9)
        sk['dec'] = dict(y=round(o['sy'] - .19, 4), x=xs.round(3).tolist(), z=[round(front_z(layers, float(x), yz), 4) for x in xs])
    if ch.get('wings'):
        sk.update(wx=.11, wy=round(o['sy'] - .07, 3), wz=round(-o['cd'] - .03, 3), halo=.34)
    print(cid, 'corpo', len(Tr), 'tri', round(time.time() - t0, 1), 's')
    return o, sk, body

if __name__ == '__main__':
    import sys
    only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = {}
    for cid, ch in CH.items():
        if only and cid not in only: continue
        o, sk, body = build_body(cid, ch)
        d = dict(sk=sk, body=body)
        d['head'] = ch['head'] if isinstance(ch['head'], str) else build_head(dict(ch['head'], skin=ch['skin']), o)
        if ch.get('wings'): d['wing'] = wing()
        out[cid] = d
    with open(OUT, 'w') as f:
        f.write('window.TRETA_MODELS=' + json.dumps(dict(v=2, chars=out), separators=(',', ':')) + ';\n')
    print('salvo', os.path.normpath(OUT), os.path.getsize(OUT) // 1024, 'KB')
