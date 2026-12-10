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
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from skimage.measure import marching_cubes

OUT = os.environ.get('TRETA_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models.js')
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
    if p.get('fd'):   # dobras de pano: anéis tortos em volta do membro
        a, lam = p['fd']; c = (p['a'] + p['b']) / 2 if t == 'c' else p['c']
        th = np.arctan2(P[:, 2] - c[2], P[:, 0] - c[0]); y = P[:, 1] * (6.2832 / lam)
        d = d + a * np.sin(y + 1.6 * np.sin(2 * th + P[:, 1] * 13.) + .8 * np.sin(3 * th)) * (.55 + .45 * np.sin(th * 1. + y * .21))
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
            lo, hi = aabb(p); pad = p.get('k', 0) + 2 * s.h + (abs(p['nz'][0]) if p.get('nz') else 0) + (p['fd'][0] if p.get('fd') else 0)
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

def pack(V, N, T, tc, W=None, stf=None, ao=None):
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
    if ao is not None:   # sombra "pintada" (cantos, dobras, axilas): o jogo multiplica na cor
        d['ao'] = b64(np.round(np.clip(ao[vi], 0, 1) * 255).astype(np.uint8))
    if stf is not None:   # listras: (fase, máscara) por vértice, em centésimos
        r = stf(vi, np.array(pal, np.int64)[uk % 256])
        if r is not None:
            d['st'] = b64(np.stack([np.clip(np.round(r[0] * 100), -32000, 32000), r[1] * 100], 1).astype(np.int16))
    return d

# ------------------------------------------------------------------ sombra pintada (oclusão de ambiente por vértice)
def bake_ao(V, N, occV, occT, nray=24, dist=.16):
    bvh = BVHTree.FromPolygons(occV.astype(float).tolist(), occT.astype(int).tolist(), all_triangles=True)
    k = np.arange(nray) + .5; r = np.sqrt(k / nray); ph = k * 2.39996323
    loc = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)], 1)
    nl = np.linalg.norm(N, axis=1, keepdims=True); Nn = np.where(nl > 1e-6, N / np.maximum(nl, 1e-9), V3((0, 1, 0)))
    a = np.where(np.abs(Nn[:, :1]) < .9, V3((1, 0, 0)), V3((0, 1, 0)))
    T1 = np.cross(a, Nn); T1 /= np.linalg.norm(T1, axis=1, keepdims=True); T2 = np.cross(Nn, T1)
    O = (V + Nn * .0022).astype(float); occ = np.zeros(len(V), F32)
    for i in range(len(V)):
        o = Vector(O[i]); h = 0.
        for d in (loc[:, :1] * T1[i] + loc[:, 1:2] * T2[i] + loc[:, 2:] * Nn[i]).tolist():
            hit = bvh.ray_cast(o, d, dist)
            if hit[0] is not None: h += 1. - .55 * hit[3] / dist
        occ[i] = h / nray
    return occ

def shade(occ, y=None, top=1.8):
    f = 1. - 1.15 * occ
    if y is not None: f = f * (.9 + .1 * np.clip(y / top, 0, 1))   # pés um pouco mais escuros, como textura pintada
    return np.clip(f, .22, 1.)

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
    h = hs; yb = yw - .071 * h   # punho fechado: dorso, 4 dedos dobrados (nós embaixo) e polegar por cima
    P = [El((x + s * .002 * h, yw - .033 * h, .001), (.021 * h, .036 * h, .039 * h), k=.016)]
    for zf, r in ((.0285, .0106), (.0095, .011), (-.0095, .0104), (-.027, .0092)):
        z = zf * h; r *= h
        P += [Cn((x + s * .007 * h, yb, z), (x - s * .013 * h, yb + .001 * h, z), r, r * .96, k=.0045, fpart='finger'),
              Cn((x - s * .015 * h, yb + .003 * h, z), (x - s * .017 * h, yb + .027 * h, z * .96), r * .95, r * .86, k=.0045, fpart='finger'),
              El((x + s * .009 * h, yb + .004 * h, z), (r * .8, r * .9, r * .85), k=.004)]
    P += [Cn((x - s * .004 * h, yw - .026 * h, .036 * h), (x - s * .021 * h, yb + .021 * h, .022 * h), .0125 * h, .0108 * h, k=.007, fpart='finger'),
          Cn((x - s * .021 * h, yb + .021 * h, .022 * h), (x - s * .025 * h, yb + .019 * h, .002 * h), .0106 * h, .0094 * h, k=.004, fpart='finger')]
    return P

def foot(s, x, fs=1.):
    P = [El((x, .036, .058 * fs), (.042 * fs, .031, .105 * fs), k=.02), El((x, .042, -.018), (.033, .04, .045), k=.02)]
    for dx, dz, r in ((-.021, .163, .0145), (-.004, .158, .011), (.008, .152, .0102), (.018, .143, .0095), (.027, .132, .009)):
        P.append(El((x + s * dx * fs, .02, dz * fs), (r * fs, r * .9, r * 1.2 * fs), k=.006))
    return P

def surf(S, x, y, back=False):
    """Profundidade da pele (frente ou costas) no ponto (x, y): os músculos são colados na superfície."""
    L = [dict(prims=[p for p in S if p.get('op') != 'sub'])]
    return front_z(L, x, y, -.6, .2) if back else front_z(L, x, y)

def human(o):
    """Corpo base. Anatomia tirada do modelo de referência (lutador esculpido): peitoral reto e largo,
    deltoide em três partes, trapézio alto, dorsais em V, tanquinho com sulcos, oblíquos, serrátil,
    bíceps/tríceps/antebraço, quadríceps e panturrilha. 'mus' (0 a 1) decide o quanto aparece."""
    hy = o['hipY']; Y = lambda y: hy + y
    sx, sy, ual, fal, tl, sl, hx, ny = (o[k] for k in ('sx', 'sy', 'ual', 'fal', 'tl', 'sl', 'hx', 'ny'))
    cw, cd, ww, wd, pw, pd, nr = (o[k] for k in ('cw', 'cd', 'ww', 'wd', 'pw', 'pd', 'nr'))
    mus, bel, fem, doll, kt = o.get('mus', 0.), o.get('bel', 0.), o.get('fem', 0.), o.get('doll', 0), o.get('kt', .05)
    m = 0. if doll else mus
    hard = .5 * m + .2 * min(fem, 1) if not doll else 0.     # quão marcado (sulcos)
    S = []
    def A(p, part, bone, side=0, fine=0):
        p['part'], p['bone'], p['side'] = part, bone, side
        if fine: p['fine'] = 1
        S.append(p); return p
    # ---------------- volumes do tronco
    A(El((0, Y(-.01), -.01), (pw, .115, pd), k=kt), 'pelvis', HIPS)
    for s in LR: A(El((s * pw * .46, Y(-.058), -pd * .42), (pw * .53, .102, pd * (.62 + .06 * m)), k=kt), 'glute', HIPS, s)
    A(El((0, Y(.14), -.004), (ww, .155, wd), k=kt), 'abdomen', CHEST)
    A(El((0, Y(sy - .175), -.012 - .012 * m), (cw * .97, .205, cd * (1. - .1 * m)), k=kt), 'chest', CHEST)
    A(El((0, Y(sy - .035), -.024), (sx * .9, .066, cd * .7), k=kt), 'chest', CHEST)
    if bel > 0:
        A(El((0, Y(.11 + .03 * bel), wd * .15 + .07 * bel), (ww * (.92 + .12 * bel), .14 + .05 * bel, wd * .7 + .1 * bel), k=kt), 'belly', CHEST)
        if bel > .5:
            for s in LR:
                A(El((s * ww * .8, Y(.05), -.02), (.075 * bel, .075, .11 * bel), k=kt), 'belly', CHEST, s)
    # ---------------- pescoço: coluna, trapézio alto e esternocleidomastoide
    A(Cn((0, Y(sy - .05), -.015), (0, Y(ny + .035), .006), nr * 1.15, nr, k=.04), 'neck', CHEST)
    for s in LR:
        if not doll:
            A(Cn((s * .03, Y(ny - .005), -.03 - .006 * m), (s * sx * .8, Y(sy + .012), -.024), .026 + .03 * m, .02 + .016 * m, k=.035), 'trap', CHEST, s)
        A(El((s * sx * .45, Y(sy + .004), -.034), (sx * .4, .03 + .03 * m, .046 + .012 * m), R=rot(z=-s * .3), k=.03), 'trap', CHEST, s)
        if not doll:
            A(Cn((s * .036, Y(ny + .03), -.004), (s * .012, Y(sy - .028), cd * .5), .011 + .008 * m, .009 + .005 * m, k=.016), 'neck', CHEST, s, fine=1)
    # ---------------- peito
    for s in LR:
        if fem:
            A(El((s * .058, Y(sy - .15), cd * .62), (.05 * fem, .047 * fem, .043 * fem), R=rot(x=-.25), k=.03), 'pec', CHEST, s)
        elif not doll:
            x = s * cw * .46; y = Y(sy - .128)
            x = s * cw * .47; y = Y(sy - .135)
            th = .02 + .03 * m + .006 * bel
            z = surf(S, x, y) - th * .45
            A(El((x, y, z), (cw * (.5 + .05 * m), .085 + .014 * m, th), R=rot(x=-.38, y=s * .28, z=s * (.2 + .06 * m)), k=.014 + .02 * (1 - m)), 'pec', CHEST, s)
            # clavícula (só aparece em quem é definido)
            if m > .3:
                A(Cn((s * .022, Y(sy - .016), cd * .52), (s * sx * .8, Y(sy + .006), cd * .14), .0065, .0065, k=.016), 'chest', CHEST, s, fine=1)
    if not (fem or doll) and m > .2:   # sulco no meio do peito (esterno)
        z = surf(S, 0., Y(sy - .13))
        A(El((0, Y(sy - .13), z), (.0075 + .004 * m, .072, .016), op='sub', k=.008), 'chest', CHEST)
    # ---------------- dorsais, costas e serrátil
    for s in LR:
        A(El((s * cw * .72, Y(sy - .2), -cd * .24), (.032 + .04 * m, .16, cd * .62), R=rot(z=s * (.12 + .1 * m)), k=kt), 'lat', CHEST, s)
        if m > .25:
            xb = s * cw * .44; zb = surf(S, xb, Y(sy - .12), True)
            A(El((xb, Y(sy - .12), zb + .008), (cw * .3, .075, .01 + .01 * m), R=rot(z=s * .5), k=.03), 'lat', CHEST, s, fine=1)   # escápula / infraespinal
            zb = surf(S, s * .034, Y(.13), True)
            A(El((s * .034, Y(.13), zb + .004), (.024 + .006 * m, .12, .012 + .01 * m), k=.018), 'abdomen', CHEST, s, fine=1)   # eretor da espinha
            for i in range(3):   # serrátil: "dedos" do lado da costela
                y = Y(sy - .215 - i * .037); x = s * cw * .86
                A(El((x, y, cd * .3 - .012 * i), (.016, .011, .026), R=rot(x=-.35, y=-s * .7, z=s * .45), k=.01), 'chest', CHEST, s, fine=1)
    if m > .25:   # sulco da coluna
        zb = surf(S, 0., Y(sy * .5), True)
        A(El((0, Y(sy * .48), zb), (.005 + .003 * m, sy * .4, .009 + .008 * m), op='sub', k=.01), 'chest', CHEST)
    # ---------------- abdômen: tanquinho, linha alba e oblíquos
    if not doll and m > .2 and bel < .6:
        ytop = Y(sy - .245); ybot = Y(.035); hgt = (ytop - ybot)
        rows = [(0., .24), (.26, .25), (.52, .24), (.77, .23)]
        for r, (a, h) in enumerate(rows):
            for s in LR:
                bw = ww * .2 + .006 - .004 * (r == 3)
                y = ytop - hgt * (a + h / 2); x = s * (bw + .0048)
                z = surf(S, x, y) - .005
                A(Bx((x, y, z), (bw, hgt * h / 2 - .005, .009 + .007 * m), .013, R=rot(x=-.08 * r), k=.016 + .006 * (1 - m)), 'abdomen', CHEST, s, fine=1)
        z = surf(S, 0., Y(.18))
        A(Bx((0, (ytop + ybot) / 2, z + .004), (.0045, hgt * .5, .02), .003, op='sub', k=.006), 'abdomen', CHEST)
        for s in LR:
            x = s * ww * .86; y = Y(.085)
            A(El((x, y, wd * .1), (.026 + .016 * m, .085, wd * .62), R=rot(z=-s * .12), k=.03), 'abdomen', CHEST, s)
    # ---------------- braços
    for s in LR:
        x, ys = s * sx, Y(sy); ye = ys - ual; yw = ye - fal
        dr = o['dr']
        # deltoide em três partes (frente, lado e trás), formando uma "tampa" no ombro
        A(El((s * (sx + .014), ys - .03, 0), (dr * .78, dr * 1.22, dr * .92), k=.03), 'delt', SH(s), s)
        if not doll:
            A(El((s * (sx - .004), ys - .04, dr * .5), (dr * .66, dr * 1.1, dr * .56), R=rot(x=.18, z=s * .12), k=.022), 'delt', SH(s), s)
            A(El((s * (sx + .002), ys - .045, -dr * .48), (dr * .64, dr * 1.05, dr * .56), R=rot(x=-.18, z=s * .1), k=.022), 'delt', SH(s), s)
        A(Cn((x, ys - .04, 0), (x, ye, 0), o['ar1'], o['ar2'], k=.03), 'uarm', SH(s), s)
        if not doll:
            a1 = o['ar1']
            A(El((x, ys - ual * .54, a1 * (.42 + .1 * m)), (a1 * (.7 + .1 * m), ual * .26, a1 * (.62 + .16 * m)), k=.022), 'uarm', SH(s), s)        # bíceps
            A(El((s * (sx - a1 * .1), ys - ual * .38, -a1 * .42), (a1 * .74, ual * .32, a1 * (.66 + .12 * m)), k=.022), 'uarm', SH(s), s)          # tríceps (cabeça longa)
            A(El((s * (sx + a1 * .42), ys - ual * .33, -a1 * .14), (a1 * .5, ual * .22, a1 * .58), k=.02), 'uarm', SH(s), s)                     # tríceps (lado)
            A(El((s * (sx + a1 * .45), ye + ual * .2, a1 * .1), (a1 * .42, ual * .16, a1 * .52), k=.018), 'uarm', SH(s), s, fine=1)            # braquial
        A(Cn((x, ye, 0), (x, yw, 0), o['fr1'], o['fr2'], k=.03), 'farm', EL(s), s)
        if not doll:
            f1 = o['fr1']
            A(El((s * (sx + f1 * .38), ye - fal * .22, f1 * .12), (f1 * (.72 + .1 * m), fal * .3, f1 * .8), k=.022), 'farm', EL(s), s)   # braquiorradial
            A(El((s * (sx - f1 * .32), ye - fal * .26, -f1 * .1), (f1 * .74, fal * .3, f1 * .76), k=.022), 'farm', EL(s), s)            # flexores
        for p in hand(s, x, yw, o.get('hs', 1.) * (1. if doll else 1.08), doll): A(p, p.pop('fpart', 'hand'), EL(s), s)
    # ---------------- pernas
    for s in LR:
        x, yh = s * hx, Y(-.02); yk = yh - tl; ya = yk - sl
        t1 = o['tr1']; cr = o['cr']
        A(Cn((x, Y(0), 0), (x, yk, 0), t1, o['tr2'], k=.04), 'thigh', HP(s), s)
        if not doll:
            A(El((x, yh - tl * .44, t1 * .4), (t1 * .62, tl * .38, t1 * (.52 + .08 * m)), k=.03), 'thigh', HP(s), s)                          # reto femoral
            A(El((s * (hx + t1 * .34), yh - tl * .46, t1 * .04), (t1 * .6, tl * .4, t1 * .74), k=.03), 'thigh', HP(s), s)                    # vasto lateral
            A(El((s * (hx - t1 * .36), yk + tl * .2, t1 * .26), (t1 * .48, tl * .16, t1 * .5), k=.025), 'thigh', HP(s), s)                   # vasto medial (gota)
            A(El((x, yh - tl * .46, -t1 * .4), (t1 * .8, tl * .38, t1 * .6), k=.03), 'thigh', HP(s), s)                                     # posterior
            A(El((s * (hx - .03), Y(-.11), 0), (t1 * .72, .09, t1 * .78), k=.03), 'thigh', HP(s), s)                                         # adutor
            A(El((x, yk - .005, .032), (.037, .042, .027), k=.02), 'knee', KN(s), s)
            A(El((s * (hx - cr * .3), yk - sl * .3, -cr * .42), (cr * .62, sl * .2, cr * .72), k=.026), 'calf', KN(s), s)                    # gêmeo de dentro
            A(El((s * (hx + cr * .32), yk - sl * .26, -cr * .38), (cr * .56, sl * .17, cr * .64), k=.026), 'calf', KN(s), s)                 # gêmeo de fora
            A(El((s * (hx + cr * .2), yk - sl * .36, cr * .3), (cr * .42, sl * .24, cr * .38), k=.022), 'shin', KN(s), s)                    # tibial
        A(Cn((x, yk, 0), (x, ya, 0), o['tr2'] * .92, o['ak'], k=.03), 'shin', KN(s), s)
        if o.get('bare'):
            for p in foot(s, x, o.get('fs', 1.)): A(p, 'foot', KN(s), s)
    return S

# ------------------------------------------------------------------ roupas
TORSO = {'pelvis', 'glute', 'abdomen', 'belly', 'chest', 'pec', 'lat', 'trap'}

FOLD = {'thigh', 'knee', 'shin', 'calf', 'uarm', 'farm'}   # partes onde o pano faz dobra
def pick(S, parts, cuts=None, nz=None, fd=None, fine=False):
    out = []
    for p in S:
        if p.get('op') == 'sub' or p['part'] not in parts: continue
        q = dict(p); q['col'] = None
        if p.get('fine') and not fine: q['k'] = max(p.get('k', 0), .05)   # roupa larga passa por cima do detalhe fino
        q['cuts'] = list(p.get('cuts', [])) + list((cuts or {}).get(p['part'], []))
        if nz: q['nz'] = nz
        if fd and p['part'] in FOLD: q['fd'] = fd
        out.append(q)
    return out

def top_layer(S, o, kind, col, hem, sleeve=0., t=.009, post=None):
    Y = lambda y: o['hipY'] + y
    parts = set(TORSO); cuts = {p: [above(Y(hem))] for p in TORSO}
    if kind in ('tee', 'long'):
        parts |= {'delt', 'uarm'}
        if kind == 'tee': cuts['uarm'] = [above(Y(o['sy'] - sleeve))]
        else: parts |= {'farm'}; cuts['farm'] = [above(Y(o['sy'] - o['ual'] - o['fal'] + .012))]
    L = dict(name='top', prims=pick(S, parts, cuts, fd=(.0032, .055) if kind == 'long' else None), t=t, col=col, post=post)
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
    elif kind == 'mini':   # shortinho por baixo da saia
        cuts['thigh'] = [above(yk + o['tl'] * .74)]
    fd = (.0036, .06) if kind in ('pants', 'bermuda') else None
    return dict(name='bottom', prims=pick(S, parts, cuts, fd=fd), t=t, col=col, post=post)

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

# ------------------------------------------------------------------ equipamento de luta (visual de torneio)
def wraps(S, o, col, top=.5, t=.0075, name='wrap'):
    """Faixas nas mãos e antebraços; as voltas viram linhas escuras finas (listra modo 2)."""
    yw = o['hipY'] + o['sy'] - o['ual'] - o['fal']
    L = dict(name=name, prims=pick(S, {'hand', 'farm'}, {'farm': [below(yw + o['fal'] * top)]}), t=t, col=col)
    L['stripe'] = lambda Z, B: ((Z[:, 1] + .5 * np.abs(Z[:, 0]) + .35 * Z[:, 2]) / .0105, np.full(len(Z), 2., F32))
    return L

def bracer(S, o, col, t=.012, lo=.1, hi=.7, name='bracer'):
    yw = o['hipY'] + o['sy'] - o['ual'] - o['fal']
    return band(S, {'farm'}, yw + o['fal'] * lo, yw + o['fal'] * hi, t, col, name)

def shin_guard(S, o, col, t=.012, y0=.12):
    yk = o['hipY'] - .02 - o['tl']
    return band(S, {'shin', 'calf'}, y0, yk - .03, t, col, 'shin')

def heart(c, sc, bone):
    c = V3(c)
    return [El(c + V3((dx * sc, .008 * sc, 0)), (.024 * sc, .022 * sc, .012), R=rot(z=-math.copysign(.55, dx)), bone=bone, part='heart') for dx in (-.015, .015)] + \
           [Cn(c, c + V3((0, -.036 * sc, -.003)), .025 * sc, .005, bone=bone, part='heart')]

def knee_pads(o, col, hearts=False, z=.058):
    yk = o['hipY'] - .02 - o['tl']; P = []
    for s in LR:
        if hearts: P += heart((s * o['hx'], yk - .005, z), 1., KN(s))
        else: P.append(El((s * o['hx'], yk - .005, z - .004), (.04, .048, .02), bone=KN(s), part='kpad'))
    return dict(name='kpad', prims=P, col=col)

def pauldron(o, col, sides=(1,)):
    P, ys = [], o['hipY'] + o['sy']
    for s in sides:
        b = dict(bone=SH(s), part='paul')
        P += [El((s * (o['sx'] + .015), ys - .005, -.005), (o['dr'] * 1.45, o['dr'] * 1.0, o['dr'] * 1.4), R=rot(z=-s * .35), cuts=[above(ys - .075)], **b),
              El((s * (o['sx'] + .04), ys - .05, -.005), (o['dr'] * 1.25, o['dr'] * .55, o['dr'] * 1.25), R=rot(z=-s * .55), **b)]
    return dict(name='paul', prims=P, col=col)

def sash(S, o, col, flap=None, side=1, y0=-.005, y1=.06, t=.016, fl=.3, fw=.075, fpost=None, back=True):
    """Faixa amarrada na cintura com aba na frente (e atrás) e a ponta do nó caindo do lado."""
    Y = lambda y: o['hipY'] + y
    body = [dict(prims=S)]
    zf = max(front_z(body, 0., Y(y0 - d)) for d in (.02, .1, .2)) + .014
    zb = min(front_z(body, 0., Y(y0 - d), -.6, .2) for d in (.05, .1, .15)) - .014
    b = dict(bone=HIPS, part='flap')
    P = [Bx((0, Y(y0 - fl / 2), zf), (fw, fl / 2, .0055), .004, **b)]
    if back: P.append(Bx((0, Y(y0 - fl * .42), zb), (fw * .9, fl * .42, .0055), .004, **b))
    knot = [El((side * o['pw'] * .9, Y((y0 + y1) / 2), .035), (.022, .03, .024), bone=HIPS, part='flap'),
            Bx((side * (o['pw'] * .95 + .012), Y(y0 - .1), .03), (.006, .1, .026), .004, R=rot(z=side * .1), bone=HIPS, part='flap')]
    F = dict(name='flap', prims=P, col=flap if flap is not None else col)
    if fpost: F.update(post=fpost, sharp=1)
    return [band(S, TORSO, Y(y0), Y(y1), t, col, 'sash'), F, dict(name='knot', prims=knot, col=col)]

def trim(y, col):   # barra colorida embaixo da aba
    def f(P, cl, ctx, m):
        cl = cl.copy(); cl[P[:, 1] < y] = col; return cl
    return f

def front_z(layers, x, y, z0=.6, z1=-.2):
    zs = np.linspace(z0, z1, 801).astype(F32)
    P = np.stack([np.full_like(zs, x), np.full_like(zs, y), zs], 1); ev = PtsEv(P)
    F = np.min(np.stack([lfield(L, ev) for L in layers], 1), 1)
    return float(zs[np.argmax(F <= 0)]) if (F <= 0).any() else float(z1)   # nada na linha: devolve a outra ponta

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
        L += [dict(bottom_layer(S, o, 'shorts', 0x1d4ed8, waist=.065, t=.008, post=post), sharp=1), shoes('sneaker', o, 0xf2f2f2, 0x8a9099),
              wraps(S, o, 0xf4c20d, top=.45), shin_guard(S, o, 0x17171b)]
        L += sash(S, o, 0x15151a, y0=.0, y1=.07, fpost=trim(Y(-.26), 0xffd21f))
    elif cid == 'neex':
        L += [top_layer(S, o, 'tee', 0x9ca3a8, hem=-.07, sleeve=o['ual'] * .5),
              bottom_layer(S, o, 'pants', 0x273449, waist=.05, t=.006), shoes('sneaker', o, 0x1f1f22, 0xe8e8e8),
              wraps(S, o, 0x7c3aed, top=.5), shin_guard(S, o, 0x17171b, y0=.1)]
        L += sash(S, o, 0x6d28d9, flap=0x18181d, fpost=trim(Y(-.27), 0x39ff88))
    elif cid == 'geraldo':
        zf = front_z([dict(prims=S)], 0., Y(.03)) + .02
        L += [top_layer(S, o, 'tank', 0xf0f0f0, hem=-.05),
              bottom_layer(S, o, 'bermuda', 0x8a6a3a, waist=.03, t=.007), shoes('chinelo', o, None, 0x2563eb, 0xfacc15),
              bracer(S, o, 0x4a2e1a, t=.014), band(S, TORSO, Y(-.01), Y(.075), .022, 0x3a2416, 'belt'),
              dict(name='buckle', col=0xd4a62a, prims=[Bx((0, Y(.032), zf), (.075, .05, .009), .012, bone=HIPS, part='belt')])]
    elif cid == 'davi':
        L += [top_layer(S, o, 'tank', 0xa8702e, hem=-.05),
              bottom_layer(S, o, 'pants', 0xececec, waist=.04, t=.006), shoes('chinelo', o, None, 0xc9962b, 0xf0c64a),
              bracer(S, o, 0xd4a62a, t=.013)]
        L += sash(S, o, 0xe0b23a, flap=0xf7f7f2, y0=.0, fpost=trim(Y(-.27), 0xe0b23a))
    elif cid == 'cavalo':
        zf = front_z([dict(prims=S)], 0., Y(.039)) + .017
        pd = o['pd']; tl = [(0, Y(.03), -pd * .9), (0, Y(-.02), -pd - .06), (0, Y(-.13), -pd - .1), (0, Y(-.32), -pd - .11), (0, Y(-.5), -pd - .08)]
        rr = (.022, .035, .05, .058, .04)
        L += [top_layer(S, o, 'tee', 0xd62828, hem=.04, sleeve=o['ual'] * .5),
              bottom_layer(S, o, 'pants', 0x2b4a7a, waist=.065, t=.007),
              band(S, {'pelvis', 'glute', 'abdomen'}, Y(.02), Y(.058), .017, 0x5a3a1e, 'belt'),
              dict(name='buckle', col=0xd4a62a, prims=[Bx((0, Y(.039), zf + .004), (.03, .021, .006), .004, bone=HIPS, part='belt')]),
              shoes('boot', o, 0x6b3f1f, 0x2a1a10), wraps(S, o, 0x3a2418, top=.4), pauldron(o, 0x4a2c16),
              dict(name='tail', col=0x161010, prims=[Cn(tl[i], tl[i + 1], rr[i], rr[i + 1], k=.02, nz=(.004, 150, 1), bone=HIPS, part='tail') for i in range(4)])]
    elif cid == 'stef':
        def stripe(Z, B):
            return (Y(o['sy']) - Z[:, 1]) / .03, np.isin(B, (SHL, SHR, ELL, ELR)) & (Z[:, 1] < Y(o['sy'] - .03))
        L += [dict(top_layer(S, o, 'long', 0x121214, hem=-.06, t=.008), stripe=stripe),
              band(S, {'neck'}, Y(o['sy'] - .01), Y(o['sy'] + .028), .012, 0xf5f5f5, 'collar'),
              bottom_layer(S, o, 'pants', 0x23262e, waist=.07, t=.006), shoes('boot', o, 0x141418, 0x0a0a0a),
              bracer(S, o, 0xc81e3a, t=.012, lo=.08, hi=.55)]
        L += sash(S, o, 0xc81e3a, y0=.0, y1=.055, fw=.065, fl=.28)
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
    elif cid == 'omni':   # herói de capa: vermelho e branco, luva e bota
        RED, WHT = 0xc8161e, 0xf2f2f2
        yw = Y(o['sy'] - o['ual'] - o['fal'])
        def suit(P, cl, ctx, m):
            Z, B = ctx['Z'][m], ctx['B'][m]; cl = cl.copy()
            cl[np.isin(B, (SHL, SHR, ELL, ELR))] = WHT
            v = Z[:, 1] - (Y(o['sy'] - .25) + .95 * np.abs(Z[:, 0]))
            cl[(B == CHEST) & (Z[:, 2] > .02) & (v > 0) & (v < .055)] = WHT
            cl[(B == CHEST) & (Z[:, 1] > Y(o['sy'] - .035))] = WHT
            return cl
        L += [dict(top_layer(S, o, 'long', RED, hem=-.06, t=.007, post=suit), sharp=1),
              dict(name='glove', prims=pick(S, {'hand', 'finger', 'farm'}, {'farm': [below(yw + o['fal'] * .45)]}), t=.011, col=RED),
              bottom_layer(S, o, 'pants', RED, waist=.06, t=.006),
              band(S, TORSO, Y(.0), Y(.05), .014, 0x111114, 'belt'),
              shoes('boot', o, WHT, 0x9a9aa0)]
    elif cid == 'souza':   # fisiculturista: sunga, cinturão de supino e faixas
        zf = front_z([dict(prims=S)], 0., Y(.06)) + .024
        L += [bottom_layer(S, o, 'bloomer', 0x121216, waist=.02, t=.009),
              band(S, TORSO, Y(.0), Y(.12), .02, 0x4a2c18, 'belt'),
              dict(name='buckle', col=0xc9a227, prims=[Bx((0, Y(.06), zf), (.045, .04, .008), .008, bone=HIPS, part='belt')]),
              wraps(S, o, 0xece6da, top=.42), shoes('boot', o, 0x16161a, 0x0a0a0c), knee_pads(o, 0x16161a, z=.07)]
    elif cid == 'duck':   # pato-do-mato: penas brancas, asas pretas e verdes, pés amarelos
        WH, BK, GR, YE = 0xf1efe9, 0x15171a, 0x1f5a3a, 0xf0a81c
        yw = Y(o['sy'] - o['ual'] - o['fal'])
        for p in S:
            if p['part'] in TORSO or p['part'] in ('neck', 'thigh'): p['nz'] = (.0022, 240)
        def skp(P, cl, ctx, m):
            Z, B = ctx['Z'][m], ctx['B'][m]; cl = cl.copy()
            cl[np.isin(B, (KNL, KNR)) & (Z[:, 1] < yk - .03)] = YE
            cl[np.isin(B, (ELL, ELR)) & (Z[:, 1] < yw + .02)] = BK
            return cl
        o['skinpost'] = skp
        F = []
        for s in LR:
            ys = Y(o['sy']); n = 10
            for i in range(n):
                t_ = i / (n - 1); y = ys - .04 - t_ * (o['ual'] + o['fal'] + .03)
                F.append(El((s * (o['sx'] + .016), y - .03, -.03 - .012 * t_), (.014, .08, .048 + .02 * t_), R=rot(x=.18),
                            col=WH if i < 2 else (GR if i % 2 else BK), bone=SH(s) if y > ys - o['ual'] else EL(s), part='feather', k=.01))
        tail = [El((0, Y(.02 + .035 * i), -o['pd'] - .04 - .02 * i), (.065 - .012 * i, .016, .055), R=rot(x=-.55), col=(GR if i % 2 else BK), bone=HIPS, part='tail', k=.008) for i in range(3)]
        feet = []
        for s in LR:
            x = s * o['hx']; b = dict(bone=KN(s), part='foot')
            feet += [El((x, .024, .04), (.036, .018, .042), k=.01, **b), El((x, .01, .112), (.05, .0045, .048), k=.008, **b)]
            for a in (-.5, 0, .5):
                d = V3((math.sin(a), 0, math.cos(a)))
                feet.append(Cn((x, .018, .05), V3((x, .011, .05)) + d * .11, .011, .006, k=.006, **b))
        def play(P, cl, ctx, m):
            cl = cl.copy(); x, y = P[:, 0], P[:, 1] - Y(-.13)
            cl[(x > -.024) & (x < .032) & (np.abs(y) < (.032 - x) * .62) & (P[:, 2] > 0)] = 0xf5f5f5
            return cl
        L += [dict(name='wing', prims=F, col=BK), dict(name='tail', prims=tail, col=BK), dict(name='feet', prims=feet, col=YE)]
        L += sash(S, o, 0xc0202a, flap=0x16161a, fpost=play, fw=.07, fl=.22)
    elif cid in ('joseph', 'stand'):
        YEL, GRN, BLK, DG = 0xe8bf2a, 0x2fae4f, 0x141416, 0xa8841f
        yw = Y(o['sy'] - o['ual'] - o['fal'])
        if cid == 'joseph':   # jaqueta curta aberta de manga comprida, gola alta, calça bufante, joelheiras de coração
            jk = top_layer(S, o, 'long', YEL, hem=.25, t=.012)
            jk['carve'] = [Cn((0, Y(o['sy'] + .03), o['cd'] + .02), (0, Y(.2), o['cd'] + .02), .045, .07)]
            zf = front_z([dict(prims=S)], 0., Y(.03)) + .02
            L += [top_layer(S, o, 'tank', BLK, hem=-.06, t=.007), jk,
                  band(S, {'neck'}, Y(o['sy'] - .01), Y(o['sy'] + .052), .013, YEL, 'collar'),
                  bracer(S, o, 0xb8902a, t=.024, lo=.03, hi=.13, name='cuff'),
                  bottom_layer(S, o, 'pants', YEL, waist=.05, t=.013),
                  band(S, TORSO, Y(.005), Y(.05), .022, BLK, 'belt'),
                  dict(name='heart', prims=heart((0, Y(.03), zf), .8, HIPS), col=GRN), knee_pads(o, GRN, hearts=True, z=.074),
                  shoes('boot', o, 0xc9a227, 0x2a2010)]
        else:   # o "suporte" dourado que luta junto
            Sk = [dict(prims=S)]; pads = []
            for sd in LR:   # alças acolchoadas: do ombro, pelo peito, até o cinto (e um pouco nas costas)
                for i in range(9):
                    t_ = i / 8; x = sd * (.105 + .065 * (1 - t_)); y = Y(o['sy'] + .01 - t_ * (o['sy'] - .07))
                    z = front_z(Sk, x, y) + .004
                    pads.append(Bx((x, y, z), (.034, .042, .017), .012, R=rot(x=-.2 if i == 0 else 0, z=sd * .12), bone=CHEST, part='pad', k=.003))
                for i in range(4):
                    y = Y(o['sy'] - .01 - i * .065); x = sd * .13
                    pads.append(Bx((x, y, front_z(Sk, x, y, -.6, .2) - .004), (.034, .042, .017), .012, bone=CHEST, part='pad', k=.003))
            zf = front_z(Sk, 0., Y(-.05)) + .02
            L += [dict(name='gaunt', prims=pick(S, {'hand', 'finger', 'farm'}, {'farm': [below(yw + o['fal'] * .7)]}), t=.012, col=DG),
                  band(S, TORSO, Y(.0), Y(.06), .016, DG, 'belt'), bottom_layer(S, o, 'shorts', DG, waist=.0, t=.008),
                  dict(name='pads', prims=pads, col=0xf3dfa6), dict(name='sheart', prims=heart((0, Y(-.05), zf), .95, HIPS), col=0xd8502a),
                  pauldron(o, DG, LR), knee_pads(o, GRN, hearts=True, z=.066), shoes('boot', o, DG, 0x6a5210)]
    elif cid == 'edilaine':   # blusa preta de manga comprida, correntinha dourada, calça jeans, cinto e tênis
        L += [top_layer(S, o, 'long', 0x151317, hem=-.05, t=.008),
              bottom_layer(S, o, 'pants', 0x3a5683, waist=.055, t=.006),
              band(S, {'pelvis', 'glute', 'abdomen'}, Y(.025), Y(.052), .012, 0x2a1a14, 'belt'),
              shoes('sneaker', o, 0xf6f1ec, 0xd8b04a)]
    elif cid == 'pedrin':   # camiseta preta de treino, bermuda preta e tênis branco
        L += [top_layer(S, o, 'tee', 0x16161a, hem=-.06, sleeve=o['ual'] * .55, t=.008),
              bottom_layer(S, o, 'bermuda', 0x202128, waist=.05, t=.008),
              shoes('sneaker', o, 0xf4f4f4, 0x2a2a2e)]
    elif cid == 'clube':   # uniforme de escola: blazer azul-marinho, camisa branca, laço, saia xadrez, meião branco
        NAVY, WH = 0x24315a, 0xf4f4f2
        jk = top_layer(S, o, 'long', NAVY, hem=-.03, t=.012)
        jk['carve'] = [Cn((0, Y(o['sy'] + .05), o['cd'] + .028), (0, Y(.16), o['cd'] + .012), .07, .022)]   # blazer aberto em V
        zb = front_z([dict(prims=S)], 0., Y(o['sy'] - .045)) + .016
        def plaid(P, cl, ctx, m):   # barra vermelha perto da ponta da saia
            cl = cl.copy(); y = P[:, 1]
            cl[((y > Y(-.262)) & (y < Y(-.248))) | ((y > Y(-.232)) & (y < Y(-.224)))] = 0xb3263a
            return cl
        skirt = Cn((0, Y(.05), -.008), (0, Y(-.29), -.008), .152, .245, cuts=[below(Y(.045)), above(Y(-.275))], bone=HIPS, part='skirt', nz=(.0012, 90, 1))
        bow = [El((s * .024, Y(o['sy'] - .045), zb), (.022, .015, .009), R=rot(z=s * .35)) for s in LR] + \
              [El((0, Y(o['sy'] - .045), zb + .004), (.009, .01, .009))] + \
              [Cn((s * .006, Y(o['sy'] - .05), zb), (s * .02, Y(o['sy'] - .1), zb - .004), .007, .005) for s in LR]
        L += [top_layer(S, o, 'tee', WH, hem=-.03, sleeve=o['ual'] * .3, t=.007), jk,
              dict(name='bow', col=0xd62839, prims=[dict(p, bone=CHEST, part='bow') for p in bow]),
              dict(name='skirt', prims=[skirt], col=0x4a5373, post=plaid, sharp=1),
              bottom_layer(S, o, 'mini', 0x1b1b22, waist=.03, t=.009),
              band(S, {'knee', 'shin', 'calf'}, .07, yk - .04, .006, WH, 'sock'),
              shoes('maryjane', o, 0x2b1d16, 0x15100c)]
    elif cid == 'nexus':   # pug de pé: rabinho enrolado, bandana e faixas
        zf = front_z([dict(prims=S)], 0., Y(.02)) + .014
        zn = front_z([dict(prims=S)], 0., Y(o['sy'] - .02)) + .012
        C0, tail = V3((0, Y(.1), -o['pd'] - .03)), []
        for i in range(9):
            a = i / 8 * 1.75 * math.pi; r = .036 * (1 - .4 * i / 8)
            tail.append(El(C0 + V3((.004 * i, r * math.sin(a), r * math.cos(a))), (.021 - .007 * i / 8,) * 3, bone=HIPS, part='tail', k=.012))
        L += [dict(name='tail', prims=tail, col=0xd6ad78),
              band(S, {'neck'}, Y(o['sy'] - .03), Y(o['sy'] + .035), .016, 0xd62839, 'bandana'),
              dict(name='bandana2', col=0xd62839, prims=[Cn((0, Y(o['sy'] - .005), zn), (0, Y(o['sy'] - .085), zn + .006), .045, .006, bone=CHEST, part='band')]),
              band(S, TORSO, Y(.008), Y(.036), .011, 0xd62839, 'belt'),
              dict(name='knot', col=0xd62839, prims=[El((0, Y(.022), zf), (.02, .016, .012), bone=HIPS, part='belt')] +
                   [Bx((dx, Y(-.03), zf + .002), (.011, .045, .004), .003, R=rot(z=-dx * 4), bone=HIPS, part='belt') for dx in (-.014, .014)]),
              wraps(S, o, 0xf2efe8, top=.55, t=.006)]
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

def franja(w, n=9):   # franja reta na testa
    return [Cn((x, HC + .118, .05), (x * 1.06, HC + .06, .093), .015, .0125, k=.01, nz=(.0006, 320, 1)) for x in np.linspace(-.058, .058, n) * w]

def fios_brancos(P, cl, ctx, m):   # mechas grisalhas no cabelo escuro
    cl = cl.copy(); n = noise(P, 1., 95., 1); lado = np.abs(P[:, 0]) > .045
    cl[(n > .72) & lado] = 0x7a736e; cl[(n > .6) & (n <= .72) & lado] = 0x4a4542
    return cl

def torus(c, R, ra, rb, col, seg=(16, 6)):   # argola
    bm = bmesh.new(); vs = []
    for i in range(seg[0]):
        a = i / seg[0] * 2 * math.pi; ring = []
        for j in range(seg[1]):
            b = j / seg[1] * 2 * math.pi; r = ra + rb * math.cos(b)
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), rb * math.sin(b))))
        vs.append(ring)
    for i in range(seg[0]):
        for j in range(seg[1]):
            i2, j2 = (i + 1) % seg[0], (j + 1) % seg[1]
            bm.faces.new((vs[i][j], vs[i2][j], vs[i2][j2], vs[i][j2]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.transform(bm, matrix=M4(c, R), verts=bm.verts[:])
    return (*bm_arrays(bm), col)

def head_human(h, nr):
    w, jw, fem, nose = h.get('w', 1.), h.get('jaw', 1.), h.get('fem', 0), h.get('nose', 1.)
    cran = El((0, HC + .027, -.012), (.079 * w, .102, .101), k=.02)
    face = El((0, HC - .018, .034), (.059 * w, .07, .068), k=.03)
    jaw = [El((0, HC - .066, .028), (.05 * w * jw, .041, .058), k=.03), El((0, HC - .095, .07), (.024 * jw, .02, .021), k=.02)]
    jaw += [El((s * .049 * w * jw, HC - .054, -.008), (.019, .034, .036), k=.03) for s in LR]
    cheek = [El((s * .047 * w, HC - .002, .064), (.024, .015, .022), k=.02) for s in LR]
    ridge = El((0, HC + .033, .082), (.057 * w, .013 - .004 * fem, .017 - .005 * fem), k=.015)
    S = [cran, face] + jaw + cheek + [ridge]
    ea = h.get('ear', 1.)   # tamanho da orelha
    S += [El((s * (.077 * w + .006 * (ea - 1)), HC + .004, -.006), (.011 * ea, .029 * ea, .02 * ea), k=.008) for s in LR]
    S += [Cn((0, HC + .022, .092), (0, HC - .024, .114 - .004 * fem), .0085, .0125 - .002 * fem, k=.012),
          El((0, HC - .029, .113 - .004 * fem), (.0145 * nose, .0135 * nose, .0145 * nose), k=.008)]
    S += [El((s * .0155 * nose, HC - .035, .103), (.0115 * nose, .0095, .01), k=.006) for s in LR]
    S.append(Cn((0, HC - .075, -.018), (0, -.07, -.02), nr, nr, k=.03))
    if h.get('chub'):   # papada e bochechas cheias
        S += [El((0, HC - .102, .045), (.05, .025, .045), k=.03)] + [El((s * .05 * w, HC - .05, .045), (.03, .036, .036), k=.03) for s in LR]
    smile = h.get('smile')
    if smile:
        S += [El((s * .045 * w, HC - .027, .072), (.024, .019, .022), k=.02) for s in LR]
    lo = .003 if (smile or h.get('happy')) else 0
    S += [El((s * .033 * w, HC + .011, .084), (.019, .0125, .014), op='sub', k=.008) for s in LR]
    for s in LR:
        S += [El((s * .033 * w, HC + .021 - lo * .4, .081), (.0165, .0065, .0125), R=rot(x=-.3), k=.004),
              El((s * .033 * w, HC + .0005 + lo, .0815), (.015, .004 + lo * .4, .0105), k=.004)]
    S += [El((s * (.077 * w + .007 + .009 * (ea - 1)), HC + .002, -.002), (.004 * ea, .017 * ea, .011 * ea), op='sub', k=.004) for s in LR]
    lips = [El((0, HC - .054, .099), (.019 + .003 * fem, .0055 + .001 * fem, .0085), k=.004),
            El((0, HC - .066, .0962), (.017 + .003 * fem, .0065 + .0015 * fem, .0092), k=.004)]
    extra = []
    if smile:
        mc = [El((0, HC - .064, .1), (.02, .0105, .02), op='sub', k=.003)] + \
             [El((s * .017, HC - .0585, .096), (.011, .0065, .016), R=rot(z=s * .55), op='sub', k=.003) for s in LR]
        extra = [dict(name='teeth', col=0xf2eee4, prims=[Bx((0, HC - .0565, .093), (.02, .0055, .006), .003), Bx((0, HC - .0695, .091), (.016, .004, .005), .003, 0xe4dfd2)]),
                 dict(name='mouth', col=0x3a1414, prims=[El((0, HC - .063, .088), (.022, .012, .008))])]
    else:
        mc = [El((0, HC - .0605, .107), (.0215, .0016, .014), op='sub', k=.002)]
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
    elif hk == 'spiky':   # espetado para trás
        sp, c0, R0 = [], V3((0, HC + .02, -.012)), V3((.08 * w, .102, .102))
        for th, phs in ((0., (0.,)), (.38, (-.7, 0., .7)), (.8, (-1.9, -1.15, -.4, .4, 1.15, 1.9)), (1.22, (-2.6, -1.9, 1.9, 2.6, math.pi))):
            for ph in phs:
                n = V3((math.sin(th) * math.sin(ph), math.cos(th), math.sin(th) * math.cos(ph)))
                b = c0 + n * R0 * .9; d = nrm(n + V3((0, .3, -.8)))
                sp.append(Cn(b, b + d * .078, .026, .004, k=.012))
        L.append(dict(name='hair', col=hc, prims=sp, shell=dict(base=[cran], t=.011, mask=[BIG([plane((0, -1, .75), (0, HC + .03, 0))])])))
    elif hk == 'buzz':   # máquina zero
        L.append(dict(name='hair', col=hc, shell=dict(base=[dict(cran, nz=(.0008, 600))], t=.0035, mask=[BIG([plane((0, -1, .6), (0, HC + .035, 0))])])))
    elif hk == 'dio':   # loiro penteado, mechas descendo do lado do rosto
        P = [El((0, HC - .005, -.06), (.08 * w, .085, .06), k=.02, nz=(.0012, 320, 1))]
        for s in LR:
            P += [Cn((s * .066 * w, HC + .075, .055), (s * .086 * w, HC - .005, .06), .016, .014, k=.01, nz=(.001, 300, 1)),
                  Cn((s * .086 * w, HC - .005, .06), (s * .078 * w, HC - .075, .045), .014, .005, k=.01, nz=(.001, 300, 1))]
        L.append(dict(name='hair', col=hc, prims=P, shell=dict(base=[cran], t=.013, mask=[BIG([plane((0, -1, .9), (0, HC + .02, 0))])])))
    elif hk == 'helm':   # capacete liso com crista e discos nas orelhas
        P = [Bx((0, HC + .1, -.01), (.006, .022, .075), .004, k=.006), Bx((0, HC + .125, -.004), (.06 * w, .035, .075), .012, k=.02)] + \
            [El((s * .083 * w, HC + .002, -.004), (.014, .032, .032), k=.006) for s in LR]
        L.append(dict(name='hair', col=hc, prims=P, shell=dict(base=[cran, face], t=.008, mask=[BIG([plane((0, -1, .9), (0, HC - .04, 0))])])))
    elif hk == 'longo':   # comprido e liso, repartido no meio, atrás das orelhas e caindo nas costas
        P = [El((0, HC + .0, -.052), (.086 * w, .114, .074), k=.02, nz=(.0012, 320, 1)),
             Bx((0, HC - .16, -.108), (.072 * w, .14, .024), .022, R=rot(x=-.1), k=.03, nz=(.0012, 300, 1))]
        for s in LR:
            P += [Cn((s * .068 * w, HC + .088, .045), (s * .087 * w, HC + .01, -.012), .017, .02, k=.012, nz=(.001, 300, 1)),
                  Cn((s * .087 * w, HC + .01, -.012), (s * .098, HC - .19, -.045), .02, .015, k=.014, nz=(.001, 300, 1)),
                  Cn((s * .08 * w, HC - .02, -.07), (s * .074, HC - .27, -.1), .03, .018, k=.02, nz=(.0012, 300, 1))]
        if h.get('franja'): P += franja(w)
        L.append(dict(name='hair', col=hc, prims=P, shell=dict(base=[cran], t=.011, mask=[BIG([plane((0, -1, 1.1), (0, HC + .015, 0))])]),
                      carve=None if h.get('franja') else [Bx((0, HC + .1, .035), (.0032, .045, .06), .002)], post=fios_brancos if h.get('gray') else None))
    elif hk == 'twin':   # maria-chiquinha: dois rabinhos altos com franja
        P = [El((0, HC + .02, -.046), (.085 * w, .1, .07), k=.02, nz=(.0012, 320, 1))] + franja(w)
        for s in LR:
            b = V3((s * .088 * w, HC + .05, -.045))
            P += [El(b, (.022, .022, .022), k=.01),
                  Cn(b + V3((s * .014, -.01, -.008)), b + V3((s * .036, -.12, -.022)), .025, .027, k=.02, nz=(.0015, 280, 1)),
                  Cn(b + V3((s * .036, -.12, -.022)), b + V3((s * .028, -.28, -.032)), .027, .008, k=.02, nz=(.0015, 280, 1))]
        L += [dict(name='hair', col=hc, prims=P, shell=dict(base=[cran], t=.011, mask=[BIG([plane((0, -1, 1.1), (0, HC + .015, 0))])])),
              dict(name='tie', col=h.get('tiecol', 0xff4f9a), prims=[El((s * .098 * w, HC + .048, -.046), (.016, .019, .019)) for s in LR])]
    elif hk == 'bob':   # chanel: cabelo até o queixo, com franja
        P = [El((0, HC - .01, -.055), (.094 * w, .108, .072), k=.02, cuts=[above(HC - .095)], nz=(.0012, 320, 1))] + franja(w)
        for s in LR:
            P += [Cn((s * .072 * w, HC + .08, .045), (s * .092 * w, HC - .07, .03), .022, .03, k=.02, cuts=[above(HC - .095)], nz=(.0012, 300, 1)),
                  Cn((s * .09 * w, HC + .03, -.03), (s * .097 * w, HC - .075, -.03), .036, .04, k=.02, cuts=[above(HC - .095)], nz=(.0012, 300, 1))]
        L.append(dict(name='hair', col=hc, prims=P, shell=dict(base=[cran], t=.012, mask=[BIG([plane((0, -1, 1.1), (0, HC + .015, 0))])])))
    elif hk == 'rabo':   # rabo de cavalo alto
        P = [El((0, HC + .02, -.04), (.083 * w, .1, .068), k=.02, nz=(.0012, 320, 1))]
        if h.get('franja'): P += franja(w)
        t0 = V3((0, HC + .12, -.085))
        P += [El(t0, (.026, .026, .03), k=.01),
              Cn(t0 + V3((0, .0, -.02)), (0, HC + .02, -.165), .034, .038, k=.02, nz=(.0015, 280, 1)),
              Cn((0, HC + .02, -.165), (0, HC - .23, -.14), .038, .01, k=.02, nz=(.0015, 280, 1))]
        L += [dict(name='hair', col=hc, prims=P, shell=dict(base=[cran], t=.011, mask=[BIG([plane((0, -1, 1.), (0, HC + .02, 0))])])),
              dict(name='tie', col=h.get('tiecol', 0xff4f9a), prims=[El(t0 + V3((0, .0, -.028)), (.025, .021, .016))])]
    if h.get('band'):   # faixa na testa com coraçãozinho
        L.append(dict(name='hband', col=h['band'], shell=dict(base=[cran], t=.018, mask=[BIG([above(HC + .046), below(HC + .068)])])))
        L.append(dict(name='hheart', col=h['band'], prims=[El((dx, HC + .062, .104), (.012, .011, .007), R=rot(z=-math.copysign(.55, dx))) for dx in (-.008, .008)] +
                      [Cn((0, HC + .06, .104), (0, HC + .042, .102), .012, .003)]))
    if h.get('goggles'):
        L.append(dict(name='strap', col=0x1c1c20, shell=dict(base=[cran], t=.013, mask=[BIG([above(HC - .002), below(HC + .022)])])))
    bk = h.get('beard')
    if bk == 'benny':
        L.append(dict(name='beard', col=hc, shell=dict(base=[face] + jaw, t=.0026, mask=[
            El((0, HC - .0465, .1), (.021, .0045, .03)), El((0, HC - .089, .08), (.012, .016, .04))])))
    elif bk == 'davi':
        base = [dict(p, nz=(.003, 210)) for p in [face] + jaw + cheek]
        L.append(dict(name='beard', col=hc, prims=[El((0, HC - .124, .066), (.054, .05, .042), k=.02, nz=(.003, 210)),
                                                   El((0, HC - .046, .104), (.033, .011, .014), k=.006, nz=(.002, 260))],
                      shell=dict(base=base, t=.016, mask=[BIG([plane((0, 1, .83), (0, HC + .03, 0))])]),
                      carve=[El((0, HC - .062, .104), (.019, .0105, .022))]))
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

def head_pug(h, nr):
    FAWN, MASK = h['skin'], 0x1c1512
    S = [El((0, HC + .012, -.006), (.1, .093, .092), k=.03), El((0, HC - .036, .05), (.078, .058, .06), k=.035)]
    S += [El((s * .055, HC - .04, .062), (.04, .04, .034), k=.03) for s in LR]
    S += [El((0, HC - .032, .093), (.047, .036, .026), k=.025), Cn((0, HC - .075, -.012), (0, -.07, -.015), nr, nr, k=.03)]
    S += [El((0, HC + .052 - i * .016, .09 - i * .002), (.045 - i * .006, .0028, .02), R=rot(x=-.35), op='sub', k=.005) for i in range(3)]   # rugas
    S += [El((s * .043, HC + .012, .083), (.025, .024, .02), op='sub', k=.008) for s in LR]
    S.append(El((0, HC - .062, .1), (.026, .006, .02), op='sub', k=.004))
    def post(P, cl, ctx, m):
        cl = cl.copy(); x, y, z = P[:, 0], P[:, 1], P[:, 2]
        cl[(z > .06) & (np.hypot(x, (y - (HC - .036)) / .9) < .05)] = MASK
        return cl
    ears = [El((s * .088, HC + .062, .012), (.034, .03, .011), R=rot(y=s * .5, z=s * -.7), k=.006) for s in LR]
    L = [dict(name='skin', prims=S, col=FAWN, post=post, sharp=1), dict(name='ear', prims=ears, col=MASK),
         dict(name='nose', prims=[El((0, HC - .008, .116), (.022, .014, .012), k=.006)], col=0x0d0a09),
         dict(name='tongue', prims=[El((0, HC - .074, .106), (.017, .006, .022), R=rot(x=.65), k=.004)], col=0xe86f88)]
    D, Dg = [], []
    for s in LR:
        e = V3((s * .043, HC + .012, .078))
        D.append(sphere(e, (.02, .02, .017), 0x23130a))
        Dg += [sphere(e + V3((.007, .008, .015)), (.0045, .0045, .002), 0xffffff, seg=(8, 6)), sphere(e + V3((-.005, -.006, .016)), (.0022, .0022, .001), 0xffffff, seg=(6, 4))]
    return L, D, Dg

def head_duck(h, nr):
    WH, RED = h['skin'], 0xb5202a
    hd = El((0, HC + .012, .0), (.07, .074, .09), k=.03, nz=(.0015, 260))
    S = [hd, El((0, HC + .066, -.035), (.034, .03, .05), R=rot(x=.4), k=.02, nz=(.002, 240)),
         Cn((0, HC - .06, -.02), (0, -.07, -.015), nr, nr, k=.03, nz=(.0018, 240))]
    car = dict(base=[dict(hd, nz=(.0032, 300))], t=.0055, mk=.006,
               mask=[El((s * .052, HC + .014, .048), (.03, .026, .036)) for s in LR] + [El((0, HC - .006, .082), (.034, .024, .03))])
    bill = [El((0, HC - .026, .146), (.03, .013, .066), R=rot(x=.12), k=.01), El((0, HC - .036, .148), (.026, .008, .058), R=rot(x=.1), k=.01)]
    def bpost(P, cl, ctx, m):
        cl = cl.copy(); cl[P[:, 2] > .196] = 0x4a3a3a; cl[np.abs(P[:, 1] - (HC - .031)) < .0018] = 0x5a3a3a; return cl
    L = [dict(name='skin', prims=S, col=WH), dict(name='car', shell=car, col=RED), dict(name='bill', prims=bill, col=0xe9a3a3, post=bpost, sharp=1)]
    D, Dg = [], []
    for s in LR:
        e = V3((s * .056, HC + .016, .05))
        D.append(sphere(e, (.012, .012, .012), 0xd8a62a))
        Dg += [sphere(e + V3((s * .006, 0, .008)), (.006, .006, .004), 0x0a0a0a, R=rot(y=s * .7), seg=(10, 6)),
               sphere(e + V3((s * .007, .004, .01)), (.002, .002, .001), 0xffffff, R=rot(y=s * .7), seg=(6, 4))]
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
    elif h['kind'] == 'pug':
        L, D, Dg = head_pug(h, o['nr'] / h['hs'])
    elif h['kind'] == 'duck':
        L, D, Dg = head_duck(h, o['nr'] / h['hs'])
    else:
        L = head_human(h, o['nr'])
        D, Dg = eyes(h.get('w', 1.), h.get('iris', 0x3b2416))
        if h.get('glasses'): D += glasses(h.get('w', 1.))
        if h.get('goggles'):   # óculos de voo redondos (a lente usa o material do olho)
            w = h.get('w', 1.)
            for s in LR:
                c = V3((s * .034 * w, HC + .011, .095))
                D.append(sphere(c, (.026, .023, .009), 0x2a2a2e)); Dg.append(sphere(c + V3((0, 0, .005)), (.021, .018, .007), 0x0c0c10))
            D.append(box((0, HC + .014, .102), (.009, .004, .004), 0x2a2a2e))
        if h.get('clip'): D.append(star((-.079, HC + .06, .022), rot(y=-1.35), .022, .01, .007, 0xffd21f))
        if h.get('hoops'):   # brinco de argola dourada
            w = h.get('w', 1.)
            for s in LR: D.append(torus((s * (.081 * w + .004), HC - .036, .004), rot(y=math.pi / 2), .012, .0022, h['hoops']))
    t0 = time.time()
    V, N, T = extract(L, .0027, h.get('tris', 4800))
    tc = colorize(L, V[T].mean(1))
    V, N, T, tc = merge(V, N, T, tc, D)
    ie = len(T) * 3; ng = len(V)
    V, N, T, tc = merge(V, N, T, tc, Dg)
    V = V * h.get('hs', 1.)
    print('  cabeça', len(T), 'tri', round(time.time() - t0, 1), 's')
    return dict(V=V, N=N, T=T, tc=tc, ie=ie, ng=ng)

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
            skin=0x9a6440, head=dict(kind='human', w=.95, jaw=1.05, lip=0x6e3b2c, brow=0x15100c, hair='benny', beard='benny', haircol=0x15100c, brow_ang=.32)),
 bennet=dict(sk=dict(tl=.47, sl=.46, hx=.13, sx=.3, sy=.6, ual=.32, fal=.3, ny=.7, aA=.78, aL=.09),
             b=dict(cw=.26, cd=.16, ww=.18, wd=.125, pw=.19, pd=.13, nr=.074, dr=.11, ar1=.088, ar2=.058, fr1=.074, fr2=.044,
                    tr1=.12, tr2=.068, cr=.08, ak=.042, mus=1., hs=1.22, fs=1.15),
             skin=0x9a6440, head='benny'),
 neex=dict(sk=dict(tl=.42, sl=.42, hx=.1, sx=.22, sy=.55, ual=.3, fal=.28, ny=.63, aA=.58, aL=.07),
           b=dict(cw=.19, cd=.13, ww=.17, wd=.13, pw=.17, pd=.12, nr=.06, dr=.062, ar1=.055, ar2=.042, fr1=.048, fr2=.032,
                  tr1=.088, tr2=.058, cr=.06, ak=.034, mus=.35, bel=.3, hs=1.05, fs=1.03),
           skin=0x5a3826, head=dict(kind='human', w=1.04, jaw=1.05, lip=0x4a2a22, brow=0x3a3532, smile=1, nose=1.15, brow_ang=.08, iris=0x241208)),
 geraldo=dict(sk=dict(tl=.38, sl=.38, hx=.15, sx=.29, sy=.56, ual=.29, fal=.27, ny=.65, aA=.82, aL=.1),
              b=dict(cw=.25, cd=.19, ww=.27, wd=.22, pw=.24, pd=.17, nr=.075, dr=.075, ar1=.068, ar2=.05, fr1=.056, fr2=.037,
                     tr1=.115, tr2=.072, cr=.072, ak=.04, bel=1., hs=1.12, fs=1.1, bare=1),
              skin=0xc98d63, head=dict(kind='human', w=1.12, jaw=1.12, lip=0x9a5a4a, brow=0x1b1511, hair='geraldo', chub=1, haircol=0x1b1511, brow_ang=.32, brow_w=1.2)),
 davi=dict(sk=dict(tl=.41, sl=.41, hx=.14, sx=.3, sy=.58, ual=.31, fal=.29, ny=.67, aA=.8, aL=.1),
           b=dict(cw=.25, cd=.18, ww=.25, wd=.2, pw=.23, pd=.16, nr=.075, dr=.08, ar1=.07, ar2=.052, fr1=.058, fr2=.038,
                  tr1=.108, tr2=.07, cr=.07, ak=.04, mus=.4, bel=.7, hs=1.15, fs=1.1, bare=1),
           skin=0xb07a52, head=dict(kind='human', w=1.08, jaw=1.1, lip=0x8a4a3a, brow=0x2a1b12, beard='davi', haircol=0x2a1b12, happy=1, brow_ang=-.05, brow_w=1.4),
           wings=1),
 cavalo=dict(sk=dict(tl=.46, sl=.46, hx=.11, sx=.23, sy=.56, ual=.32, fal=.3, ny=.62, aA=.6, aL=.07),
             b=dict(cw=.2, cd=.13, ww=.16, wd=.11, pw=.16, pd=.11, nr=.07, dr=.064, ar1=.056, ar2=.042, fr1=.05, fr2=.033,
                    tr1=.088, tr2=.058, cr=.06, ak=.034, mus=.7, hs=1.08, fs=1.08),
             skin=0xb57a4e, head=dict(kind='horse', coat=0x8b4a22, tris=5600)),
 stef=dict(sk=dict(tl=.44, sl=.43, hx=.095, sx=.17, sy=.5, ual=.28, fal=.25, ny=.58, aA=.45, aL=.06),
           b=dict(cw=.135, cd=.09, ww=.105, wd=.075, pw=.155, pd=.1, nr=.042, dr=.042, ar1=.037, ar2=.03, fr1=.033, fr2=.024,
                  tr1=.078, tr2=.048, cr=.05, ak=.027, fem=1., hs=.88, fs=.9),
           skin=0xe8b896, head=dict(kind='human', w=.94, jaw=.88, fem=1, nose=.85, lip=0xc0606a, brow=0x1e1612, hair='stef', haircol=0x1e1612,
                                    glasses=1, lash=1, clip=1, brow_ang=.2, brow_w=.7, iris=0x4a2c18)),
 dollzita=dict(sk=dict(tl=.38, sl=.37, hx=.09, sx=.16, sy=.44, ual=.24, fal=.22, ny=.5, aA=.55, aL=.07),
               b=dict(cw=.13, cd=.1, ww=.12, wd=.09, pw=.14, pd=.1, nr=.045, dr=.048, ar1=.042, ar2=.038, fr1=.039, fr2=.034,
                      tr1=.07, tr2=.054, cr=.054, ak=.04, doll=1, fs=.95, kt=.07),
               skin=0xf2d3b3, head=dict(kind='doll', hs=1.32)),
 omni=dict(sk=dict(tl=.46, sl=.45, hx=.11, sx=.27, sy=.6, ual=.32, fal=.29, ny=.68, aA=.72, aL=.08),
           b=dict(cw=.235, cd=.15, ww=.155, wd=.11, pw=.17, pd=.11, nr=.068, dr=.085, ar1=.074, ar2=.05, fr1=.062, fr2=.036,
                  tr1=.1, tr2=.062, cr=.064, ak=.036, mus=1., hs=1.02, fs=1.05),
           skin=0xd9a27a, head=dict(kind='human', w=1., jaw=1.12, lip=0xa0604f, brow=0x15110f, hair='spiky', haircol=0x15110f, brow_ang=.3, brow_w=1.2, goggles=1),
           capa=1),
 souza=dict(sk=dict(tl=.44, sl=.43, hx=.13, sx=.31, sy=.58, ual=.3, fal=.28, ny=.67, aA=.82, aL=.09),
            b=dict(cw=.28, cd=.175, ww=.165, wd=.12, pw=.18, pd=.12, nr=.072, dr=.115, ar1=.1, ar2=.068, fr1=.082, fr2=.046,
                   tr1=.125, tr2=.075, cr=.085, ak=.042, mus=1., hs=1., fs=1.1),
            skin=0xb06a3c, head=dict(kind='human', w=1.06, jaw=1.18, lip=0x7a3e2c, brow=0x1a1210, hair='buzz', haircol=0x1a1210, brow_ang=.38, brow_w=1.3, iris=0x2a1a10)),
 duck=dict(sk=dict(tl=.3, sl=.28, hx=.1, sx=.21, sy=.46, ual=.26, fal=.24, ny=.6, aA=.55, aL=.07),
           b=dict(cw=.2, cd=.17, ww=.2, wd=.17, pw=.19, pd=.15, nr=.038, dr=.06, ar1=.052, ar2=.042, fr1=.044, fr2=.034,
                  tr1=.085, tr2=.04, cr=.05, ak=.022, doll=1, bel=.5, kt=.07, hs=1.3, fs=1.),
           skin=0xf1efe9, head=dict(kind='duck', hs=1.3)),
 joseph=dict(sk=dict(tl=.47, sl=.46, hx=.1, sx=.24, sy=.58, ual=.31, fal=.29, ny=.67, aA=.62, aL=.07),
             b=dict(cw=.21, cd=.13, ww=.14, wd=.1, pw=.155, pd=.105, nr=.058, dr=.07, ar1=.06, ar2=.044, fr1=.052, fr2=.033,
                    tr1=.09, tr2=.058, cr=.06, ak=.033, mus=.75, hs=.98, fs=1.04),
             skin=0xf0d2b8, head=dict(kind='human', w=.96, jaw=.98, lip=0x8a3a4a, brow=0xb08a3a, hair='dio', haircol=0xf0cc4a, brow_ang=.32, iris=0xb3121c, band=0x2fae4f)),
 stand=dict(sk=dict(tl=.48, sl=.47, hx=.11, sx=.28, sy=.6, ual=.33, fal=.3, ny=.69, aA=.75, aL=.08),
            b=dict(cw=.25, cd=.155, ww=.15, wd=.11, pw=.17, pd=.11, nr=.07, dr=.09, ar1=.08, ar2=.055, fr1=.068, fr2=.04,
                   tr1=.11, tr2=.066, cr=.07, ak=.036, mus=1., hs=1., fs=1.05),
            skin=0xe2b93b, tris=6500, head=dict(kind='human', w=1., jaw=1.05, lip=0xc9a030, brow=0xe2b93b, hair='helm', haircol=0xb8902a, brow_ang=.3, iris=0x22d3c4, tris=3600)),
 nexus=dict(sk=dict(tl=.22, sl=.2, hx=.1, sx=.17, sy=.36, ual=.17, fal=.15, ny=.42, aA=.6, aL=.08),
            b=dict(cw=.17, cd=.14, ww=.17, wd=.14, pw=.16, pd=.13, nr=.07, dr=.05, ar1=.047, ar2=.041, fr1=.043, fr2=.039,
                   tr1=.07, tr2=.056, cr=.056, ak=.042, doll=1, bel=.5, kt=.08, hs=1.5, fs=.9, bare=1),
            skin=0xd6ad78, head=dict(kind='pug', hs=1.5)),
 # ---- easter eggs (não aparecem na escolha de lutador)
 edilaine=dict(sk=dict(tl=.43, sl=.42, hx=.098, sx=.172, sy=.5, ual=.28, fal=.25, ny=.58, aA=.47, aL=.06),
               b=dict(cw=.142, cd=.098, ww=.12, wd=.088, pw=.168, pd=.112, nr=.044, dr=.045, ar1=.041, ar2=.032, fr1=.035, fr2=.025,
                      tr1=.086, tr2=.052, cr=.054, ak=.028, fem=1.15, hs=.9, fs=.92),
               skin=0xb07654, head=dict(kind='human', w=.97, jaw=.92, fem=1, nose=1., lip=0xa65c58, brow=0x2a1d17, hair='longo', haircol=0x1d1613,
                                        gray=1, lash=1, happy=1, brow_ang=.1, brow_w=.75, iris=0x3a2416, hoops=0xd8b04a)),
 pedrin=dict(sk=dict(tl=.36, sl=.35, hx=.085, sx=.165, sy=.44, ual=.25, fal=.23, ny=.5, aA=.5, aL=.06),
             b=dict(cw=.135, cd=.09, ww=.115, wd=.08, pw=.13, pd=.09, nr=.045, dr=.045, ar1=.04, ar2=.031, fr1=.035, fr2=.025,
                    tr1=.07, tr2=.046, cr=.048, ak=.028, mus=.15, hs=.95, fs=.95),
             skin=0x8f5b3c, tris=8000, head=dict(kind='human', w=.98, jaw=.95, lip=0x6e3a2e, brow=0x1a120e, haircol=0x1a120e, happy=1, brow_ang=.15, brow_w=.8,
                                                 iris=0x2a1810, ear=1.4, hs=1.06, tris=3800)),
)

def build_body(cid, ch):
    o = dict(ch['sk'], **ch['b']); o['hipY'] = o['tl'] + o['sl'] + .103
    S = human(o)
    T = apose(o)
    OL = outfit(cid, S, o)
    skin = dict(name='skin', prims=S, col=ch['skin'])
    if o.get('skinpost'): skin.update(post=o['skinpost'], sharp=1)
    layers = [pose_layer(L, T) for L in [skin] + OL]
    t0 = time.time()
    def ctxf(P):
        B = bone_D(layers, P).argmin(1); return dict(Z=to_zero(P, B, T), B=B)
    V, N, Tr = extract(layers, .0054, ch.get('tris', 11000), ctxf=ctxf)
    J, w = skin_w(bone_D(layers, V))
    C = V[Tr].mean(1); Bc = bone_D(layers, C).argmin(1)
    tc = colorize(layers, C, dict(Z=to_zero(C, Bc, T), B=Bc))
    SL = [L for L in layers if L.get('stripe')]
    def stf(vi, vc):
        if not SL: return None
        Bv = bone_D(layers, V).argmin(1); Zv = to_zero(V, Bv, T)
        U, M = np.zeros(len(vi), F32), np.zeros(len(vi), F32)
        for L in SL:
            sel = np.nonzero(vc == L['col'])[0]
            U[sel], M[sel] = L['stripe'](Zv[vi[sel]], Bv[vi[sel]])
        return U, M
    body = dict(V=V, N=N, T=Tr, tc=tc, W=(J, w), stf=stf)
    sk = {k: round(float(o[k]), 4) for k in ('hipY', 'hx', 'tl', 'sl', 'sx', 'sy', 'ual', 'fal', 'ny', 'aA', 'aL')}
    if cid == 'cavalo':   # curva do peito para o letreiro "SPEED" (no osso do peito)
        yz = o['hipY'] + o['sy'] - .19; xs = np.linspace(-.12, .12, 9)
        sk['dec'] = dict(y=round(o['sy'] - .19, 4), x=xs.round(3).tolist(), z=[round(front_z(layers, float(x), yz), 4) for x in xs])
    if ch.get('capa'):   # capa presa nas costas (osso do peito)
        zb = front_z(layers, 0., o['hipY'] + o['sy'] - .06, -.6, .2)
        sk['capa'] = dict(y=round(o['sy'] - .02, 3), z=round(zb - .012, 3), w=round(o['sx'] * 2 + .05, 3))
    if ch.get('wings'):
        sk.update(wx=.11, wy=round(o['sy'] - .07, 3), wz=round(-o['cd'] - .03, 3), halo=.34)
    print(cid, 'corpo', len(Tr), 'tri', round(time.time() - t0, 1), 's')
    return o, sk, body

if __name__ == '__main__':
    import sys
    only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out, feitos = {}, {}
    for cid, ch in CH.items():
        if only and cid not in only: continue
        if ch.get('corpo'): o, sk, B = feitos[ch['corpo']]   # mesmo corpo de outro (gerado antes, nesta rodada)
        else: o, sk, B = feitos[cid] = build_body(cid, ch)
        Hd = None if isinstance(ch['head'], str) else build_head(dict(ch['head'], skin=ch['skin']), o)
        t0 = time.time(); off = V3((0, o['hipY'] + o['ny'], 0))
        occV, occT = B['V'], B['T']
        if Hd: occV, occT = np.concatenate([occV, Hd['V'] + off]), np.concatenate([occT, Hd['T'] + len(B['V'])])
        aoB = None if ch.get('corpo') else shade(bake_ao(B['V'], B['N'], occV, occT), B['V'][:, 1], o['hipY'] + o['ny'] + .2)
        d = dict(sk=sk, body=ch['corpo'] if ch.get('corpo') else pack(B['V'], B['N'], B['T'], B['tc'], B['W'], B['stf'], aoB))
        if Hd:
            aoH = shade(bake_ao(Hd['V'] + off, Hd['N'], occV, occT)); aoH[Hd['ng']:] = np.maximum(aoH[Hd['ng']:], .9)   # olho fica vivo
            d['head'] = pack(Hd['V'], Hd['N'], Hd['T'], Hd['tc'], ao=aoH); d['head']['ie'] = Hd['ie']
        else: d['head'] = ch['head']
        print('  sombra', round(time.time() - t0, 1), 's')
        if ch.get('wings'): d['wing'] = wing()
        out[cid] = d
    with open(OUT, 'w') as f:
        f.write('window.TRETA_MODELS=' + json.dumps(dict(v=2, chars=out), separators=(',', ':')) + ';\n')
    print('salvo', os.path.normpath(OUT), os.path.getsize(OUT) // 1024, 'KB')
