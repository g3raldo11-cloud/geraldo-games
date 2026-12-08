# Gera os bonecos 3D do Super Treta BR com o Blender.
# Uso:  blender -b -P gerar_modelos.py      (ou: python gerar_modelos.py, com o módulo bpy instalado)
# Saída: ../models.js  (o jogo carrega esse arquivo)
#
# Cada parte do corpo é "esculpida" juntando elipsoides, fundidos com Remesh (voxel),
# suavizados (Laplacian Smooth) e simplificados (Decimate). A cor de cada vértice vem
# do elipsoide mais próximo (pele, cabelo, roupa...). Olhos, dentes e sobrancelhas são
# peças pequenas separadas, para ficarem nítidas.
import bpy, bmesh, json, base64, os
import numpy as np
from mathutils import Matrix, Euler, Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models.js')
rng = np.random.default_rng(44)

def E(c, r, col, rot=(0, 0, 0)):
    return dict(c=tuple(float(v) for v in c), r=tuple(float(v) for v in r), col=col, rot=tuple(rot))

def LR(fn):  # mesmo elemento dos dois lados (x e -x)
    return [fn(1), fn(-1)]

def rgb(h):
    return [(h >> 16) & 255, (h >> 8) & 255, h & 255]

def fib(n):
    i = np.arange(n) + .5
    phi, th = np.arccos(1 - 2 * i / n), np.pi * (1 + 5 ** .5) * i
    return np.stack([np.cos(th) * np.sin(phi), np.cos(phi), np.sin(th) * np.sin(phi)], 1)

# ---------------------------------------------------------------- malha
def bm_from(prims, seg):
    bm = bmesh.new()
    for p in prims:
        M = Matrix.Translation(p['c']) @ Euler(p['rot'], 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((*p['r'], 1.0))
        bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1.0, matrix=M)
    me = bpy.data.meshes.new('m')
    bm.to_mesh(me)
    bm.free()
    return me

def apply_mods(me, adders):
    ob = bpy.data.objects.new('o', me)
    bpy.context.scene.collection.objects.link(ob)
    for a in adders:
        a(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    out = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob, do_unlink=True)
    return out

def solid(prims, vox, tris, lam=.5, it=3):
    me = bm_from(prims, (24, 16))
    def rem(o):
        m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox; m.adaptivity = 0.0
    def smo(o):
        s = o.modifiers.new('s', 'LAPLACIANSMOOTH'); s.iterations = it; s.lambda_factor = lam; s.use_volume_preserve = True
    m2 = apply_mods(me, [rem, smo])
    bpy.data.meshes.remove(me)
    m2.calc_loop_triangles()
    n = len(m2.loop_triangles)
    if n > tris:
        r = tris / n
        def dec(o):
            d = o.modifiers.new('d', 'DECIMATE'); d.ratio = r
        m3 = apply_mods(m2, [dec])
        bpy.data.meshes.remove(m2)
        m2 = m3
    return m2

def arrays(me):
    n = len(me.vertices)
    V = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', V)
    N = np.empty(n * 3, np.float32); me.vertices.foreach_get('normal', N)
    me.calc_loop_triangles()
    T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T)
    return V.reshape(-1, 3), N.reshape(-1, 3), T

def colorize(V, prims):
    D = np.empty((len(V), len(prims)), np.float32)
    for k, p in enumerate(prims):
        R = np.array(Euler(p['rot'], 'XYZ').to_matrix(), np.float32)
        L = ((V - np.array(p['c'], np.float32)) @ R) / np.array(p['r'], np.float32)
        D[:, k] = (np.linalg.norm(L, axis=1) - 1) * min(p['r'])
    return np.array([rgb(p['col']) for p in prims], np.uint8)[D.argmin(1)]

def part(prims, vox, tris, details=(), rule=None):
    me = solid(prims, vox, tris)
    V, N, T = arrays(me); C = colorize(V, prims)
    bpy.data.meshes.remove(me)
    if rule:
        C = rule(V, C)
    Vs, Ns, Cs, Ts, m = [V], [N], [C], [T], len(T)
    if details:
        me = bm_from(details, (12, 8))
        V2, N2, T2 = arrays(me)
        Vs.append(V2); Ns.append(N2); Cs.append(colorize(V2, details)); Ts.append(T2 + len(V))
        bpy.data.meshes.remove(me)
    V, N, C, T = (np.concatenate(a) for a in (Vs, Ns, Cs, Ts))
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
    assert len(V) < 65535
    b = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
    return dict(p=b(np.round(V * 16384).astype(np.int16)), q=b(np.round(N * 127).astype(np.int8)),
                c=b(C.astype(np.uint8)), i=b(T.astype(np.uint16)), m=int(m))  # m: índices da malha principal (com contorno)

def paint(mask_fn, col):  # pinta vértices que passam no teste
    c = np.array(rgb(col), np.uint8)
    def f(V, C):
        C = C.copy(); C[mask_fn(V, C)] = c; return C
    return f

# ---------------------------------------------------------------- lutadores (medidas em metros)
CH = dict(
 benny=dict(skin=0x9a6440, hair=0x15100c, bottoms=0x1d4ed8, stripe=0xffd21f, bot='shorts', shoe=0xf2f2f2, sole=0x8a8f98,
            body='skinny', head='benny', tl=.45, sl=.45, hx=.085, sx=.2, sy=.54, ual=.3, fal=.28, ar=.042, lr=.06, ny=.62),
 bennet=dict(skin=0x9a6440, hair=0x15100c, bottoms=0x1d4ed8, stripe=0xffd21f, bot='shorts', shoe=0xf2f2f2, sole=0x8a8f98,
             body='buff', head='benny', tl=.47, sl=.46, hx=.13, sx=.33, sy=.6, ual=.32, fal=.3, ar=.088, lr=.105, ny=.69),
 neex=dict(skin=0x5a3826, hair=0x1a1410, top=0x9ca3a8, topk='tee', bottoms=0x273449, bot='pants', shoe=0x222222, sole=0xdddddd,
           body='stocky', head='neex', tl=.42, sl=.42, hx=.1, sx=.25, sy=.55, ual=.3, fal=.28, ar=.062, lr=.082, ny=.62),
 geraldo=dict(skin=0xc98d63, hair=0x1b1511, top=0xf2f2f2, topk='tank', bottoms=0x8a6a3a, bot='bermuda', shoe=None, sole=0x2563eb,
              body='fat', head='geraldo', tl=.38, sl=.38, hx=.17, sx=.36, sy=.58, ual=.29, fal=.27, ar=.078, lr=.115, ny=.66),
 davi=dict(skin=0xb07a52, hair=0x2a1b12, top=0xa8702e, topk='tank', bottoms=0xececec, bot='pants', shoe=0xe9b949, sole=0xb8862b,
           body='beefy', head='davi', tl=.41, sl=.41, hx=.16, sx=.37, sy=.6, ual=.31, fal=.29, ar=.088, lr=.108, ny=.68, wings=1),
 cavalo=dict(skin=0x7a4a2a, hair=0x161010, top=0xd62828, topk='tank', bottoms=0x2b3a67, bot='pants', shoe=0x3b2a1a, sole=0x1f140c,
             body='strong', head='horse', hand=0x2b2b2b, tl=.46, sl=.46, hx=.11, sx=.29, sy=.58, ual=.32, fal=.3, ar=.075, lr=.092, ny=.64),
 stef=dict(skin=0xb7794f, hair=0x3a2416, top=0x13b5a5, topk='tee', bottoms=0xf5f5f5, bot='pants', belt=0xffd21f, shoe=None, sole=None,
           body='fem', head='stef', tl=.44, sl=.43, hx=.1, sx=.19, sy=.52, ual=.28, fal=.26, ar=.048, lr=.075, ny=.58),
 doolzita=dict(skin=0xe2ad8c, hair=0x2b1712, top=0xff4fa3, topk='crop', bottoms=0x8b5cf6, bot='pants', shoe=0xffffff, sole=0xff4fa3,
               bow=0xff4fa3, body='fem', head='dool', tl=.42, sl=.41, hx=.095, sx=.18, sy=.5, ual=.27, fal=.25, ar=.046, lr=.072, ny=.56),
)
MULT = dict(  # bíceps, mão, pé, coxa, quadril (largura, profundidade)
 skinny=(.8, .95, .95, 1, .12, .085), buff=(1.4, 1.25, 1.15, 1.15, .2, .13), stocky=(1, 1.05, 1, 1, .18, .13),
 fat=(1, 1.15, 1.1, 1.1, .3, .24), beefy=(1.15, 1.2, 1.1, 1.05, .28, .22), strong=(1.2, 1.15, 1.1, 1.05, .17, .12), fem=(.9, .85, .9, 1, .165, .11))

def torso(d):
    sx, sy, sk = d['sx'], d['sy'], d['skin']
    top = d.get('top') or sk
    b, ny = d['body'], d['ny']
    P = []
    if b == 'skinny':
        P += [E((0, .17, 0), (.115, .17, .085), top), E((0, .37, -.005), (.145, .19, .1), top), E((0, sy - .035, 0), (sx * .9, .04, .06), top)]
        P += LR(lambda s: E((s * sx * .8, sy - .045, -.01), (.06, .045, .055), top))
        for k in range(4):
            P += LR(lambda s: E((s * .11, .27 + k * .048, .04), (.035, .008, .06), top, (-.5, 0, s * .5)))
        P += LR(lambda s: E((s * .075, sy - .035, .065), (.075, .011, .013), top, (0, 0, -s * .25)))
        P += LR(lambda s: E((s * .06, .43, .06), (.06, .04, .035), top))
        P.append(E((0, ny - .07, 0), (.044, .09, .044), sk))
    elif b == 'buff':
        P += [E((0, .15, 0), (.19, .17, .13), top), E((0, .4, -.01), (.27, .22, .16), top)]
        P += LR(lambda s: E((s * .2, .33, -.03), (.09, .16, .09), top, (0, 0, s * .25)))
        P += LR(lambda s: E((s * .12, .45, .09), (.13, .085, .075), top, (0, 0, s * .12)))
        for row in range(3):
            P += LR(lambda s: E((s * .045, .11 + row * .075, .11), (.042, .033, .03), top))
        P += LR(lambda s: E((s * .14, .14, .05), (.06, .12, .07), top))
        P += LR(lambda s: E((s * .12, sy, -.03), (.14, .07, .09), top, (0, 0, -s * .35)))
        P += LR(lambda s: E((s * sx * .95, sy - .05, 0), (.11, .1, .1), top))
        P.append(E((0, ny - .08, 0), (.08, .1, .075), sk))
    elif b == 'stocky':
        P += [E((0, .17, .02), (.18, .18, .15), top), E((0, .39, -.005), (.22, .2, .14), top)]
        P += LR(lambda s: E((s * .09, .42, .08), (.1, .07, .06), top))
        P += LR(lambda s: E((s * sx * .9, sy - .04, 0), (.085, .075, .08), top))
        P += LR(lambda s: E((s * .1, sy - .02, -.02), (.1, .05, .07), top, (0, 0, -s * .3)))
        P.append(E((0, ny - .07, 0), (.06, .09, .06), sk))
    elif b == 'fat':
        P += [E((0, .2, .06), (.33, .3, .3), top), E((0, .43, 0), (.3, .2, .22), top)]
        P += LR(lambda s: E((s * .13, .43, .15), (.11, .09, .08), top))
        P += LR(lambda s: E((s * .27, .1, 0), (.1, .13, .16), top))
        P += LR(lambda s: E((s * sx * .95, sy - .04, 0), (.11, .1, .11), top))
        P.append(E((0, ny - .08, 0), (.09, .09, .09), sk))
    elif b == 'beefy':
        P += [E((0, .2, .05), (.3, .28, .27), top), E((0, .44, 0), (.32, .22, .22), top)]
        P += LR(lambda s: E((s * .13, .45, .13), (.13, .095, .085), top))
        P += LR(lambda s: E((s * .13, sy, -.03), (.14, .07, .09), top, (0, 0, -s * .35)))
        P += LR(lambda s: E((s * sx * .95, sy - .05, 0), (.12, .11, .11), top))
        P.append(E((0, ny - .08, 0), (.09, .1, .085), sk))
    elif b == 'strong':
        P += [E((0, .16, 0), (.17, .17, .12), top), E((0, .39, -.005), (.24, .21, .15), top)]
        P += LR(lambda s: E((s * .1, .44, .08), (.11, .08, .065), top))
        P += LR(lambda s: E((s * .18, .32, -.02), (.08, .14, .08), top, (0, 0, s * .2)))
        P += LR(lambda s: E((s * .11, sy - .01, -.03), (.13, .06, .08), top, (0, 0, -s * .35)))
        P += LR(lambda s: E((s * sx * .95, sy - .04, 0), (.1, .09, .09), top))
        P.append(E((0, ny - .08, -.01), (.075, .1, .08), sk))
    else:  # fem
        P += [E((0, .15, 0), (.12, .15, .09), top), E((0, .36, -.005), (.15, .19, .105), top)]
        P += LR(lambda s: E((s * .06, .39, .075), (.068, .06, .055), top))
        P += LR(lambda s: E((s * sx * .9, sy - .04, 0), (.055, .05, .055), top))
        P.append(E((0, ny - .07, 0), (.045, .085, .045), sk))
    rule = None
    tk = d.get('topk')
    if tk == 'tank':
        rule = paint(lambda V, C: np.all(C == rgb(top), 1) & (((np.abs(V[:, 0]) > sx * .55) & (V[:, 1] > sy - .13)) |
                                                              ((V[:, 1] > sy - .07) & (V[:, 2] > .03) & (np.abs(V[:, 0]) < sx * .45))), sk)
    elif tk == 'crop':
        rule = paint(lambda V, C: np.all(C == rgb(top), 1) & (V[:, 1] < .25), sk)
    return part(P, .012, 2200, rule=rule)

def pelvis(d):
    m = MULT[d['body']]
    pw, pd, bt = m[4], m[5], d['bottoms']
    band = d.get('belt') or bt
    P = [E((0, -.01, 0), (pw, .12, pd), bt), E((0, .07, 0), (pw * 1.02, .03, pd * 1.02), band)]
    P += LR(lambda s: E((s * pw * .45, -.05, -pd * .45), (pw * .5, .1, pd * .6), bt))
    return part(P, .012, 700)

def uarm(d):
    ual, ar, sk = d['ual'], d['ar'], d['skin']
    bm = MULT[d['body']][0]
    P = [E((0, -.02, 0), (ar * 1.2, ar * 1.15, ar * 1.2), sk), E((0, -ual * .48, .012), (ar * bm, ual * .3, ar * 1.08 * bm), sk),
         E((0, -ual * .42, -.012), (ar * .95, ual * .36, ar * .95), sk), E((0, -ual, 0), (ar * .82, ar * .85, ar * .82), sk)]
    rule = paint(lambda V, C: V[:, 1] > -ual * .42, d['top']) if d.get('topk') in ('tee', 'crop') else None
    return part(P, .009, 700, rule=rule)

def farm(d):
    fal, ar, sk = d['fal'], d['ar'], d['skin']
    hs, hc = MULT[d['body']][1], d.get('hand', sk)
    P = [E((0, -.01, 0), (ar * .85, ar * .85, ar * .85), sk), E((0, -fal * .32, .006), (ar * .98, fal * .33, ar * .92), sk),
         E((0, -fal * .78, 0), (ar * .62, fal * .24, ar * .56), sk),
         E((0, -fal - .04 * hs, .008), (.042 * hs, .052 * hs, .048 * hs), hc), E((0, -fal - .075 * hs, .022), (.04 * hs, .022 * hs, .032 * hs), hc),
         E((-.024 * hs, -fal - .03 * hs, .04 * hs), (.016 * hs, .03 * hs, .018 * hs), hc, (.3, 0, .4))]
    return part(P, .008, 700)

def thigh(d):
    tl, lr, bt = d['tl'], d['lr'], d['bottoms']
    tm = MULT[d['body']][3]
    P = [E((0, -tl * .28, 0), (lr * 1.2 * tm, tl * .36, lr * 1.15 * tm), bt), E((0, -tl * .55, .015), (lr * tm, tl * .33, lr * .95 * tm), bt),
         E((0, -tl, .005), (lr * .78, lr * .8, lr * .78), bt)]
    rule = None
    if d['bot'] == 'shorts':
        sk, st = np.array(rgb(d['skin']), np.uint8), np.array(rgb(d['stripe']), np.uint8)
        def rule(V, C):
            C = C.copy(); C[V[:, 1] < -tl * .55] = sk; C[(V[:, 0] > 0) & (np.abs(V[:, 2] - .01) < lr * .22) & (V[:, 1] >= -tl * .55)] = st; return C
    elif d['bot'] == 'bermuda':
        rule = paint(lambda V, C: V[:, 1] < -tl * .82, d['skin'])
    return part(P, .01, 700, rule=rule)

def shin(d):
    sl, lr, sk = d['sl'], d['lr'], d['skin']
    fs = MULT[d['body']][2]
    leg = d['bottoms'] if d['bot'] == 'pants' else sk
    shoe, sole = d.get('shoe') or sk, d.get('sole') or sk
    P = [E((0, -.02, 0), (lr * .82, lr * .8, lr * .82), leg), E((0, -sl * .32, -.015), (lr * .88, sl * .33, lr * .88), leg),
         E((0, -sl * .7, 0), (lr * .62, sl * .3, lr * .62), leg), E((0, -sl + .01, 0), (lr * .55, .05, lr * .55), leg),
         E((0, -sl - .035, .05), (.06 * fs, .045, .125 * fs), shoe), E((0, -sl - .045, .14 * fs), (.055 * fs, .035, .055 * fs), shoe),
         E((0, -sl - .07, .06), (.064 * fs, .013, .145 * fs), sole)]
    return part(P, .009, 800)

def face(w, hc, sk, lip, fem=False):
    if fem:
        P = [E((0, hc + .02, -.015), (.095 * w, .11, .105), sk), E((0, hc - .05, .025), (.072 * w, .07, .075), sk),
             E((0, hc - .005, .1), (.013, .025, .02), sk), E((0, hc - .028, .106), (.017, .015, .017), sk),
             E((0, hc - .065, .097), (.029, .014, .019), sk)]
        P += LR(lambda s: E((s * .048 * w, hc - .015, .058), (.036, .033, .033), sk))
        P += LR(lambda s: E((s * .097 * w, hc, -.005), (.014, .036, .026), sk))
    else:
        P = [E((0, hc + .02, -.015), (.1 * w, .115, .11), sk), E((0, hc - .05, .025), (.08 * w, .075, .08), sk),
             E((0, hc - .005, .105), (.016, .03, .024), sk), E((0, hc - .03, .112), (.022, .019, .021), sk),
             E((0, hc - .064, .098), (.03, .012, .018), sk)]
        P += LR(lambda s: E((s * .05 * w, hc - .015, .06), (.04, .035, .035), sk))
        P += LR(lambda s: E((s * .102 * w, hc, -.005), (.016, .042, .03), sk))
    P += [E((0, hc + .04, .08), (.08 * w, .022, .03), sk), E((0, hc - .105, .062), (.032, .03, .03), sk)]
    D = [E((0, hc - .061, .111), (.022, .006, .008), lip), E((0, hc - .07, .109), (.019, .007, .008), lip)] if lip else []
    return P, D

def eyes(hc, brow, w=1., happy=False, lash=False, thick=1.):
    D = LR(lambda s: E((s * .037 * w, hc + .012, .088), (.02, .016, .011), 0xffffff))
    D += LR(lambda s: E((s * .037 * w, hc + .012, .098), (.011, .012, .007), 0x2a1a10))
    D += LR(lambda s: E((s * .042 * w, hc + .048 + (.006 if lash else 0), .108), (.027 * thick, .007 * thick, .009), brow, (0, 0, (-1 if happy else 1) * s * .18)))
    if lash:
        D += LR(lambda s: E((s * .04 * w, hc + .027, .1), (.022, .004, .006), 0x15100c, (0, 0, -s * .12)))
    return D

def head(d):
    t, sk, hr, hc = d['head'], d['skin'], d.get('hair', 0x111111), .12
    if t == 'horse':
        P = [E((0, hc + .04, -.03), (.085, .1, .1), sk), E((0, hc - .03, .1), (.072, .075, .12), sk, (.35, 0, 0)),
             E((0, hc - .08, .2), (.07, .062, .065), 0x4a2a18), E((0, hc - .07, .04), (.07, .06, .08), sk)]
        P += LR(lambda s: E((s * .055, hc, .02), (.04, .06, .065), sk))
        P += LR(lambda s: E((s * .055, hc + .16, -.03), (.024, .065, .028), sk, (0, 0, -s * .25)))
        P += [E((0, hc + .13 - .06 * k, -.09 - .025 * k), (.024, .065, .055), hr) for k in range(6)]
        D = LR(lambda s: E((s * .08, hc + .03, .055), (.012, .02, .02), 0xffffff)) + LR(lambda s: E((s * .088, hc + .03, .06), (.006, .012, .012), 0x111111))
        D += LR(lambda s: E((s * .03, hc - .075, .262), (.014, .016, .01), 0x111111))
        return part(P, .0055, 2400, D)
    if t == 'benny':
        w = .92
        P, L = face(w, hc, sk, 0x7a4535)
        P += LR(lambda s: E((s * .1, hc, -.005), (.022, .05, .035), sk))
        L += [E((0, hc - .047, .112), (.028, .005, .007), hr), E((0, hc - .1, .079), (.022, .028, .018), hr)]
        for v in fib(170):
            p = np.array([0, hc + .045, -.015]) + v * np.array([.118, .15, .13])
            if p[1] < hc + (.075 if v[2] > .25 else .02) or (abs(v[0]) > .75 and p[1] < hc + .05):
                continue
            r = rng.uniform(.026, .034)
            P.append(E(p, (r, r, r), hr))
        D = eyes(hc, hr, w) + L
    elif t == 'neex':
        w = 1.06
        P, L = face(w, hc, sk, None)
        P += [E((0, hc - .03, .112), (.032, .021, .023), sk), E((0, hc - .066, .098), (.047, .021, .02), sk)]
        L += [E((0, hc - .064, .108), (.043, .017, .01), 0x3a1a16)]
        P += LR(lambda s: E((s * .024, hc - .036, .102), (.015, .013, .013), sk))
        P += LR(lambda s: E((s * .056, hc - .03, .066), (.045, .04, .038), sk))
        D = eyes(hc, 0x1a1410, w, happy=True) + L + [E((0, hc - .059, .113), (.034, .009, .007), 0xf7f3e8)]
    elif t == 'geraldo':
        w = 1.12
        P, L = face(w, hc, sk, 0xa0614f)
        P += [E((0, hc - .05, .025), (.095, .085, .085), sk), E((0, hc - .122, .035), (.075, .04, .062), sk)]
        P += LR(lambda s: E((s * .058, hc - .02, .062), (.052, .046, .045), sk))
        P += [E((0, hc + .06, -.035), (.118, .1, .118), hr)] + [E((x, hc + .09, .075), (.035, .022, .022), hr) for x in (-.05, 0, .05)]
        P += LR(lambda s: E((s * .104, hc + .025, 0), (.013, .04, .03), hr))
        D = eyes(hc, hr, w, thick=1.3) + L
    elif t == 'davi':
        w = 1.1
        P, L = face(w, hc, sk, 0x8a4a3a)
        bc, br = np.array([0, hc - .13, .05]), np.array([.09, .1, .078])
        P += [E(bc, br, hr), E((0, hc - .045, .1), (.046, .016, .022), hr)]
        P += LR(lambda s: E((s * .075, hc - .075, .025), (.047, .08, .062), hr))
        P += LR(lambda s: E((s * .066, hc - .035, .055), (.033, .045, .04), hr))
        for v in fib(70):
            if v[2] > .15 and v[1] < .4:
                r = rng.uniform(.018, .026)
                P.append(E(bc + v * br * .95, (r, r, r), hr))
        D = eyes(hc, hr, w, happy=True) + L
    else:  # meninas
        w = .95 if t == 'stef' else .93
        P, L = face(w, hc, sk, 0xb5524a if t == 'stef' else 0xd0566e, fem=True)
        P += [E((0, hc + .05, -.03), (.106, .102, .116), hr)]
        P += LR(lambda s: E((s * .088, hc + .02, -.03), (.03, .075, .07), hr))
        if t == 'stef':
            P += [E((0, hc + .1, -.1), (.045, .04, .045), hr), E((0, hc + .04, -.145), (.042, .06, .04), hr, (.3, 0, 0)),
                  E((0, hc - .05, -.16), (.036, .06, .034), hr), E((0, hc - .13, -.15), (.028, .05, .026), hr),
                  E((0, hc + .078, -.12), (.032, .02, .032), 0xffd21f)]
        else:
            P += [E((0, hc + .085, .08), (.075, .025, .025), hr)]
            P += LR(lambda s: E((s * .075, hc + .13, -.025), (.055, .055, .055), hr))
            P += LR(lambda s: E((s * .04, hc + .125, .01), (.03, .022, .016), d['bow'], (0, 0, s * .4)))
        D = eyes(hc, hr, w, happy=True, lash=True, thick=.75) + L
    return part(P, .0055, 2600, D)

def wing(d):
    P = []
    for k, (a, L) in enumerate(zip((12, 38, 64, 90, 116), (.78, .72, .62, .52, .4))):
        a = np.radians(a)
        dirv = np.array([np.sin(a), np.cos(a), 0.]) * L / 2
        P.append(E((dirv[0], dirv[1], -.012 * k), (L / 2, .07, .022), 0xffffff, (0, 0, np.pi / 2 - a)))
    return part(P, .008, 900)

out = {}
for cid, d in CH.items():
    hipY = d['tl'] + d['sl'] + .103
    parts = dict(torso=torso(d), pelvis=pelvis(d), head=head(d), uarm=uarm(d), farm=farm(d), thigh=thigh(d), shin=shin(d))
    sk = dict(hipY=round(hipY, 4), **{k: d[k] for k in ('hx', 'tl', 'sl', 'sx', 'sy', 'ual', 'fal', 'ny')})
    if d.get('wings'):
        parts['wing'] = wing(d)
        sk.update(wx=.12, wy=d['sy'] - .05, wz=-.13, halo=.4)
    out[cid] = dict(sk=sk, parts=parts)
    print(cid, 'ok', sum(len(p['i']) for p in parts.values()) * 3 // 4 // 6, 'tris')

with open(OUT, 'w') as f:
    f.write('window.TRETA_MODELS=' + json.dumps(dict(v=1, chars=out), separators=(',', ':')) + ';\n')
print('salvo', OUT, os.path.getsize(OUT) // 1024, 'KB')
