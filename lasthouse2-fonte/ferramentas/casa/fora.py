"""Lado de fora: casa caiada com barrado azul, telhado de barro, varanda com rede, quintal, porteira e a mata de eucalipto."""
import numpy as np
from formas import *
import formas as F
from quarto import lata, vira, BRANCO, MARROM, PRETO, ESP
CAL = T('e9e4d6'); ANIL = T('2d5c98'); BARRO = T('b4603a', .35); MOURAO = T('6b5a48', .30); CAIBRO = T('5a4230'); LAJE = T('9a9488', .35); FERRO = T('8f8f92')
FRENTE = (-5.6, -4.7, -1., 2.05); FUNDOS = (-3.15, -2.45, -1., 2.0); JS = (-6.75, -5.95, .95, 2.0); JAN = (.55, 1.75, .95, 2.1); JC = (-6.60, -5.72, 1.22, 2.02); VB = (-.92, -.28, 1.66, 2.10)
TOPO, CUM, YB = 2.77, (-1.4, 4.21), 2.71 # topo da parede, cumeeira (z, y), beiral
ARVORES = []

def altura(x, z):
    d = np.hypot(x, z); t = np.clip((d - 8) / 17, 0, 1); return (np.sin(x * .11) * np.cos(z * .09) * .8 + np.sin(x * .31 + z * .17) * .25) * t * t * (3 - 2 * t) - .03

def telhado(x0, x1, zc, yc, zb, yb, onda=.245, fila=.42, zona=None):
    """telha colonial (capa e canal) da cumeeira (zc, yc) até o beiral (zb, yb)"""
    s = np.sign(zb - zc); L = np.hypot(zb - zc, yb - yc); d = np.array([0, (yb - yc) / L, (zb - zc) / L]); up = np.array([0, abs(d[2]), -d[1] * s]) if s > 0 else np.array([0, abs(d[2]), d[1]]); up = np.cross(d, [1, 0, 0]); up = up if up[1] > 0 else -up; n = max(2, round(L / fila)); w = round((x1 - x0) / onda); nx = w * 4; r = np.random.default_rng(int(abs(zb) * 100))
    onda_h = lambda a: .044 * np.cos(a * w * 2 * np.pi + np.pi / 4)
    for i in range(n):
        def P(a, b, i=i): l = (i + b) / n * L; return np.array([0, yc, zc])[:, None] + np.stack([x0 + (x1 - x0) * a, 0 * a, 0 * a]) + d[:, None] * l + up[:, None] * (onda_h(a) + .020 * b + .004 * np.sin(a * w * 9.1 + i * 3.3))
        U = lambda a, b, i=i: (a * (x1 - x0) / 1.8 + i * .37, (i + b) * fila / 1.8)
        p = grade(P, 'concreto', nx, 1, U=U, cor=BARRO, asp=1.25, dens=.5, **(dict(zona=zona) if zona else {})); tom = np.repeat(r.normal(1, .13, w + 1), 4)[:nx + 1]; mus = 1 - .45 * (r.random(w + 1) < .10).repeat(4)[:nx + 1]; p['c'] *= (tom * mus).repeat(2)[:, None].astype(np.float32)
        if p['n'].mean(0) @ up < 0: vira(p)
        # degrau de uma fila para a outra
        q = grade(lambda a, b, i=i: np.array([0, yc, zc])[:, None] + np.stack([x0 + (x1 - x0) * a, 0 * a, 0 * a]) + d[:, None] * ((i + 1) / n * L) + up[:, None] * (onda_h(a) + .020 * (1 - b) - .006 * b), 'concreto', nx, 1, U=lambda a, b: (a * 5, b * .02), cor=tuple(np.array(BARRO) * .45), asp=1.3, dens=.25)
        if q['n'].mean(0) @ d < 0: vira(q)

def forro_telha(x0, x1, zc, yc, zb, yb, passo=.55, ripas=True, baixo=.05):
    """caibros e ripas vistos de baixo"""
    L = np.hypot(zb - zc, yb - yc); a = np.arctan2(yc - yb, abs(zb - zc)) * np.sign(zb - zc); R = rot(0, a); m = lambda x, t, dy: (x, yc + (yb - yc) * t + dy, zc + (zb - zc) * t)
    o = np.array([x0, yc - baixo + .012, zc]); p = quad(o, (x1 - x0, 0, 0), (0, yb - yc, zb - zc), 'concreto', cor=T('8a4a30', .35), asp=1.3, div=(6, 2), dens=.5)
    if p['n'].mean(0)[1] > 0: vira(p)
    for x in np.arange(x0 + .12, x1 - .05, passo): caixa(m(x, .5, -baixo - .030), (.055, .070, L), 'madeira', .004, R=R, cor=CAIBRO, asp=1.6, dens=.6)
    if ripas:
        for t in np.linspace(.06, .96, max(3, round(L / .38))): caixa(m((x0 + x1) / 2, t, -baixo + .008), (x1 - x0, .016, .045), 'madeira', 0, R=R, cor=CAIBRO, asp=1.6, dens=.4, faces=['-y', '+z', '-z'])

def pneu(c, r=.31, R=None, cor=T('d9d6cc'), nome=None):
    p = suaviza([(r * .58, -.085), (r * .72, -.098), (r * .93, -.092), (r, -.06), (r, .06), (r * .93, .092), (r * .72, .098), (r * .58, .085)], 4); torno(p, 'concreto', 30, c, R=R, cor=T('d9d6cc', .35), asp=1.2, quinas=80, dens=.7); q = torno(p[::-1] * np.array([.97, .93]), 'concreto', 30, c, R=R, cor=T('3a3834', .35), quinas=80, dens=.3)

def capim(x, z, r, n, seed, cor=(.75, .8, .5)):
    """touceiras de folhas cruzadas (figura com recorte)"""
    g = np.random.default_rng(abs(int(seed)))
    for _ in range(n):
        a, d = g.uniform(0, 6.28), r * np.sqrt(g.random()); px, pz = x + d * np.cos(a), z + d * np.sin(a); h, w = g.uniform(.22, .52), g.uniform(.35, .7); t = g.uniform(0, 3.14); u = .25 * g.integers(0, 4)
        for q in range(2): c, s = np.cos(t + q * 1.57) * w / 2, np.sin(t + q * 1.57) * w / 2; y = float(altura(px, pz)) - .02; p = quad((px - c, y, pz - s), (2 * c, 0, 2 * s), (g.uniform(-.08, .08), h, g.uniform(-.08, .08)), 'folhas', uv=(u + .005, .995, u + .245, .76), cor=tuple(np.array(cor) * g.uniform(.7, 1.2)), alfa=1, dens=.25, asp=1.2); p['n'][:] = (0, 1, 0)

def fachada():
    f = [(-.06, .76, 'reboco', ANIL, 1.1), (.76, .79, 'reboco', tuple(np.array(ANIL) * .5)), (.79, 3.2, 'reboco', CAL)]; k = dict(y0=-.06, y1=2.795)
    parede((-7.145, 1.945), (2.245, 1.945), f, [FRENTE, JS, JAN], **k); parede((2.245, 1.945), (2.245, -1.945), f, **k); parede((2.245, -1.945), (.445, -1.945), f, **k); parede((.445, -1.945), (.445, -4.745), f, **k); parede((.445, -4.745), (-7.145, -4.745), f, [FUNDOS, JC, VB], **k); parede((-7.145, -4.745), (-7.145, 1.945), f, **k)
    for x0, x1, y0, y1 in (JS, JAN): caixa(((x0 + x1) / 2, y0 - .02, 1.985), (x1 - x0 + .16, .045, .12), 'concreto', .006, cor=LAJE); moldura(x0, x1, y0, y1, 1.952, 1)
    for x0, x1, y0, y1 in (JC, VB): caixa(((x0 + x1) / 2, y0 - .02, -4.785), (x1 - x0 + .16, .045, .12), 'concreto', .006, cor=LAJE); moldura(x0, x1, y0, y1, -4.752, -1)
    # oitões
    tg = (CUM[1] - YB) / (2.25 - CUM[0]); yr = lambda z: CUM[1] - np.abs(z - CUM[0]) * tg - .05
    for x, s in ((2.245, 1), (-7.145, -1)):
        for lado in (1, -1): # por fora e por dentro (o canto coberto deixa ver)
            p = grade(lambda a, b: np.stack([0 * a + x - (0 if lado > 0 else s * .03), TOPO + .10 + b * np.maximum(yr(-4.745 + a * 6.69) - TOPO - .10, 0), -4.745 + a * 6.69]), 'reboco', 24, 1, U=lambda a, b: (a * 2.9, (1 - b) * .6), cor=CAL, dens=.8 if lado > 0 else .3)
            if p['n'].mean(0)[0] * s * lado < 0: vira(p)
    # no canto coberto a parede sobe até as telhas (de baixo dá para ver)
    p = grade(lambda a, b: np.stack([.445 + a * 1.77, 2.79 + b * (yr(-1.945) + .02 - 2.79), 0 * a - 1.945]), 'reboco', 6, 2, U=lambda a, b: (a * .8, (1 - b) * .5), cor=CAL, dens=.6)
    if p['n'].mean(0)[2] > 0: vira(p)
    p = grade(lambda a, b: np.stack([0 * a + .445, 2.79 + b * np.maximum(yr(-4.745 + a * 2.8) + .02 - 2.79, 0), -4.745 + a * 2.8]), 'reboco', 12, 2, U=lambda a, b: (a * 1.25, (1 - b) * .5), cor=CAL, dens=.6)
    if p['n'].mean(0)[0] < 0: vira(p)
    # respiros do oitão
    for i in range(3): caixa((2.250, 3.35 + i * .12, -1.4), (.012, .07, .28), 'liso', 0, cor=(.01, .01, .012), dens=.3)

def moldura(x0, x1, y0, y1, z, s, c=ANIL):
    for a in (((x0 + x1) / 2, y1 + .035, z, x1 - x0 + .15, .075), (x0 - .037, (y0 + y1) / 2, z, .075, y1 - y0), (x1 + .037, (y0 + y1) / 2, z, .075, y1 - y0)): caixa(a[:3], (a[3], a[4], .016), 'reboco', .003, cor=c, dens=.8)

def varanda():
    x0, x1, z0, z1 = -7.14, -3.30, 1.945, 4.30; quad((x0, .001, z1), (x1 - x0, 0, 0), (0, 0, z0 - z1), 'caquinho', div=(6, 4), dens=1.4); caixa(((x0 + x1) / 2, -.05, z1 + .03), (x1 - x0 + .06, .11, .06), 'concreto', .01, cor=LAJE); caixa((x1 + .03, -.05, (z0 + z1) / 2), (.06, .11, z1 - z0), 'concreto', .01, cor=LAJE, gira=True); caixa((x0 - .03, -.05, (z0 + z1) / 2), (.06, .11, z1 - z0), 'concreto', .01, cor=LAJE, gira=True)
    yt = lambda z: 2.66 - (z - 1.96) * (.44 / 2.66); px = (-6.98, -5.98, -4.32, -3.42)
    for i, x in enumerate(px):
        t = np.linspace(0, 1, 9); r = np.random.default_rng(i); w = np.cumsum(r.normal(0, .006, (9, 2)), 0); w -= w[-1] * t[:, None]; tubo(np.stack([x + w[:, 0], t * 2.12, 4.15 + w[:, 1]], 1), .072 - .012 * t, 'casca', 10, cor=T('8a7a68', .35), dens=.8, asp=1.2); bate(x - .08, 4.07, x + .08, 4.23, 2.1)
    caixa(((px[0] + px[3]) / 2 - .1, 2.18, 4.15), (4.10, .13, .10), 'madeira', .008, cor=CAIBRO, asp=1.5); telhado(-7.45, -3.05, 1.96, 2.68, 4.62, 2.24); forro_telha(-7.45, -3.05, 1.96, 2.66, 4.62, 2.22)
    # muretas com assento de cimento
    for a, b in ((px[0], px[1]), (px[2], px[3])): caixa(((a + b) / 2, .25, 4.15), (b - a - .1, .50, .12), 'reboco', .004, cor=CAL); caixa(((a + b) / 2, .515, 4.15), (b - a - .06, .035, .24), 'concreto', .006, cor=T('8a3a28', .35), asp=.7); bate(a, 4.03, b, 4.27, .54)
    caixa((-7.06, .25, 3.05), (.12, .50, 2.2), 'reboco', .004, cor=CAL); caixa((-7.06, .515, 3.05), (.24, .035, 2.2), 'concreto', .006, cor=T('8a3a28', .35), asp=.7, gira=True); bate(-7.18, 1.94, -6.94, 4.2, .54)
    # tartaruga (luz da varanda), ao lado da porta
    lx, ly, lz = -4.42, 2.16, 1.955; torno([(0, 0), (.082, 0), (.082, .022), (.070, .030), (0, .030)], 'liso', 24, (lx, ly, lz), sx=.78, R=rot(0, np.pi / 2), cor=T('3a4a42'), dens=.5); bola((lx, ly, lz + .035), (.050, .066, .042), 'liso', 18, 12, cor=T('fff0d0'), luz=2, sombra=False, dens=.4)
    for t in (-.5, .5): tubo([(lx + .058 * np.sin(a) * np.cos(t) * .9, ly + .076 * np.sin(a) * np.sin(t) * 1.1, lz + .035 + .050 * np.cos(a)) for a in np.linspace(-1.6, 1.6, 11)], .0028, 'liso', 5, cor=T('3a4a42'), dens=.2, sombra=False)
    fio([(lx, ly + .08, lz), (lx, 2.38, lz), (lx + .10, 2.52, lz), (lx + .4, 2.60, lz)], .004, T('d8d2c0'))
    # rede listrada
    zc, wz, larg = (2.32, 3.78), None, 1.15; cores = ['e9e2cf', 'c8452a', 'e9e2cf', '2f6a8a', 'e9e2cf', 'e0a030', 'e9e2cf', 'c8452a', 'e9e2cf', '2f6a8a', 'e9e2cf']; xr = -6.45; K = len(cores)
    def rede(a, b, i): # a: comprimento, b: dentro da listra
        s = (i + b) / K - .5; ab = np.sin(np.pi * a) ** .55; y = 1.62 - 1.0 * np.sin(np.pi * a) ** .8; an = s * 3.0 * ab; return np.stack([xr + np.sin(an) * .36 * ab + s * .05, y + (1 - np.cos(an)) * .36 * ab * 1.15 + .012 * np.sin(a * 40 + s * 9) * ab, zc[0] + (zc[1] - zc[0]) * a])
    for i, c in enumerate(cores):
        p = grade(lambda a, b, i=i: rede(a, b, i), 'tecido', 22, 2, U=lambda a, b, i=i: (a * 3.4, (i + b) * .24), cor=T(c, .5), dens=.7); q = peca(p['v'] - p['n'] * .003, -p['n'], p['u'], p['t'][:, ::-1], 'tecido', cor=T(c, .5), dens=.5)
    for s in (0, 1): # varanda da rede (renda) e punhos
        def renda(a, b, s=s): A = .08 + .84 * a; e = rede(A, np.ones_like(a) * s * 1., 0 if s == 0 else K - 1); return e + np.stack([(1 if s else -1) * .02 * np.sin(a * 30) * b, -.17 * b * np.sin(np.pi * a) ** .3, 0 * a])
        p = grade(renda, 'croche', 40, 3, U=lambda a, b: (a * 2.6, b * .32), cor=T('ece4cf'), dens=.5); peca(p['v'] - p['n'] * .003, -p['n'], p['u'], p['t'][:, ::-1], 'croche', cor=T('ece4cf'), dens=.4)
    for z, fim in ((zc[0], (xr, 1.86, 1.96)), (zc[1], (xr, 2.12, 4.13))):
        for i in range(9): b = rede(np.array([0. if z == zc[0] else 1.]), np.array([.5]), i + 1)[:, 0]; m = np.array(fim); fio([tuple(b), tuple(b + (m - b) * .5 + np.array([(i - 4) * .004, -.01, 0])), fim], .0032, T('d8cfb4'), 4, dens=.15)
    movel('painted_wooden_bench', -3.95, 0, 2.20, 0, tex=512, dens=.7); bate(-4.45, 1.95, -3.45, 2.42, .48); movel('potted_plant_04', -3.52, 0, 2.95, .6, 1.5, tex=256, dens=.4); movel('plastic_bottle', 0, 0, 0) if False else None
    # samambaias penduradas em vaso de xaxim
    for x, s in ((-3.87, 1), (-6.52, 2)):
        torno([(0, 0), (.07, .0), (.10, .10), (.108, .15), (.09, .15), (0, .13)], 'casca', 16, (x, 1.62, 4.15), cor=T('4a3222', .35), dens=.4); movel('fern_02', x, 1.70, 4.15, s * 1.3, .46, tex=512, apoia=True, dens=.4)
        for a in range(3): t = a * 2.094; fio([(x + .10 * np.cos(t), 1.76, 4.15 + .10 * np.sin(t)), (x, 2.12, 4.15)], .0018, T('4a4a4a'), 4, dens=.1)
    # chinelos na porta, capacho e latinha
    for k, (x, z, a) in enumerate(((-4.98, 2.13, .15), (-4.86, 2.10, -.1))):
        R = rot(a); sola = [(R @ e.T).T + np.array([x, 0, z]) for e in (elipse(0, .004, 0, .044, .125, 26, 2.4), elipse(0, .022, 0, .046, .128, 26, 2.4))]; loft(sola, 'liso', tampa=(False, True), cor=T('2a62a8'), asp=1.4, dens=.5); fio([(x - .035, .022, z - .02), (x - .02, .05, z + .03), (x, .028, z + .075), (x + .02, .05, z + .03), (x + .035, .022, z - .02)], .005, T('e9e2cf'), 6)
    caixa((-5.15, .009, 2.32), (.72, .014, .42), 'croche', .003, cor=T('7a4a2a'), asp=1.2, dens=.8)

def canto_coberto():
    """lenha empilhada e toco, no canto coberto atrás do banheiro"""
    quad((.445, .002, -1.945), (2.0, 0, 0), (0, 0, -2.95), 'concreto', cor=LAJE, div=(3, 4), dens=.8)
    tubo([(2.36, 0, -4.88), (2.37, 1.2, -4.89), (2.36, 2.62, -4.88)], .075, 'casca', 10, cor=T('8a7a68', .35), dens=.8); bate(2.28, -4.96, 2.44, -4.80, 2.6); caixa((1.40, 2.62, -4.88), (2.1, .13, .10), 'madeira', .008, cor=CAIBRO, asp=1.5)
    r = np.random.default_rng(5); y = 0.; f = 0; k0, k1, zc = .52, 1.74, -4.46
    while y < 1.2:
        q = .064 + r.random() * .014; x = k0 + q + (f % 2) * q
        while x < k1 - q:
            a = q * r.uniform(.84, 1.08); L = .23 + r.uniform(-.015, .015); dz = r.uniform(-.03, .03); g = r.uniform(0, 6); n = 9; an = np.linspace(0, 6.2832, n, endpoint=False); ra = a * (1 + .10 * np.sin(an * 2 + g) + .06 * np.sin(an * 3 + g * 2)); an2 = lambda z, k: np.stack([x + np.cos(an) * ra * k, y + a + np.sin(an) * ra * k, np.full(n, zc + dz + z)], 1); c = T('7a6654', .35) if r.random() < .7 else T('a8967c', .35)
            n0 = len(F.PECAS); loft([an2(L, 1), an2(-L, 1)], 'casca', cor=c, asp=1.2, dens=.5); loft([an2(L, .0), an2(L, .93), an2(L - .001, 1)], 'madeira', cor=T('d2a468', .30), asp=1.6, dens=.5); loft([an2(-L + .001, 1), an2(-L, .93), an2(-L, .0)], 'madeira', cor=T('d2a468', .30), asp=1.6, dens=.3); meio = np.array([x, y + a, zc + dz])
            for p in F.PECAS[n0:]: ((p['n'] * (p['v'] - meio)).sum(1).mean() < 0) and vira(p) # sempre com a casca para fora
            x += q * 2.02
        y += q * 1.76; f += 1
    for x in (k0 - .04, k1 + .04): caixa((x, .69, zc), (.05, 1.38, .05), 'madeira', .004, cor=MOURAO, gira=True, dens=.5)
    bate(k0 - .06, zc - .27, k1 + .06, zc + .27, 1.3); movel('tree_stump_01', 1.92, 0, -2.75, .7, .62, tex=512, dens=.6); bate(1.64, -3.05, 2.22, -2.45, .4); movel('wooden_axe', 1.90, .30, -2.72, .5, 1., tex=256, rz=.55, apoia=True, dens=.4)
    for i, (x, z, a) in enumerate(((1.4, -2.9, .4), (1.52, -3.05, 1.2), (1.35, -2.6, 2.2))): rolico((x, .06, z), (x + .30 * np.cos(a), .06, z + .30 * np.sin(a)), .055, 'casca', 8, cor=T('7a6654', .35), dens=.4)
    movel('wooden_ladder_02', .56, 0, -2.55, np.pi / 2, .95, tex=256, rx=-.16, dens=.4)

def quintal():
    caixa((-2.80, -.005, -5.10), (1.1, .05, .70), 'concreto', .01, cor=LAJE)
    # caixa d'água na torre de madeira
    tx, tz = -9.0, -2.4
    for a in (-1, 1):
        for b in (-1, 1): tubo([(tx + a * .66, -.1, tz + b * .66), (tx + a * .60, 2.3, tz + b * .60)], .075, 'casca', 9, cor=T('7a6a58', .35), dens=.6)
    for a in (-1, 1): caixa((tx + a * .60, 2.33, tz), (.10, .12, 1.7), 'madeira', .006, cor=MOURAO, asp=1.6, dens=.6); caixa((tx, 1.1, tz + a * .64), (1.45, .07, .035), 'madeira', .004, R=rot(0, 0, a * .75), cor=MOURAO, asp=1.6, dens=.5)
    for i in range(9): caixa((tx - .76 + i * .19, 2.41, tz), (.165, .035, 1.75), 'madeira', .004, cor=tuple(np.array(MOURAO) * (.8 + .05 * (i * 7 % 5))), asp=1.6, gira=True, dens=.5)
    az = dict(cor=T('2f78c0'), asp=.9); torno(suaviza([(0, 0), (.56, 0), (.60, .03), (.64, .30), (.69, .60), (.72, .72)], 4), 'liso', 34, (tx, 2.43, tz), quinas=70, **az); torno([(.72, .72), (.755, .725), (.755, .77), (.73, .775)], 'liso', 34, (tx, 2.43, tz), **az); torno(suaviza([(.745, .775), (.70, .80), (.40, .87), (.10, .90), (0, .905)], 4), 'liso', 34, (tx, 2.43, tz), quinas=70, **az)
    fio([(tx + .5, 2.44, tz), (tx + .75, 2.2, tz + .1), (tx + .72, .3, tz + .1), (tx + .9, .06, tz + .1), (-7.3, .05, -2.1), (-7.16, .3, -2.0)], .017, T('d6d2c4'), 8, dens=.5); bate(tx - .78, tz - .78, tx + .78, tz + .78, 2.3)
    # poço
    wx, wz = 5.0, -4.4; tj = dict(cor=T('9a5a40', .35), asp=1.3); torno([(.62, 0), (.62, .78), (.60, .82), (.46, .82), (.45, .78), (.45, -.2), (0, -.2)], 'concreto', 28, (wx, -.03, wz), **tj); torno([(.0, .02), (.45, .02)][::-1], 'liso', 20, (wx, 0, wz), cor=(.004, .005, .007), asp=.2, dens=.2)
    for a in (-1, 1): caixa((wx + a * .56, .92, wz), (.09, 1.85, .09), 'madeira', .006, gira=True, cor=MOURAO, asp=1.6, dens=.6)
    rolico((wx - .72, 1.42, wz), (wx + .66, 1.42, wz), .055, 'casca', 10, cor=T('8a7a68', .35), dens=.5); tubo([(wx - .72, 1.42, wz), (wx - .80, 1.42, wz), (wx - .80, 1.20, wz + .05), (wx - .92, 1.20, wz + .05)], .012, 'liso', 6, cor=T('4a3a30'), dens=.3); fio([(wx + .05, 1.36, wz + .05), (wx + .05, 1.1, wz + .05), (wx + .05, .95, wz + .03)], .007, T('b09a6a'), 6); movel('wooden_bucket_01', wx + .05, .66, wz, .4, .55, tex=256, dens=.4); caixa((wx, 1.86, wz), (1.35, .05, .70), 'madeira', .004, cor=MOURAO, asp=1.6, dens=.6); bate(wx - .64, wz - .64, wx + .64, wz + .64, .82)
    # varal com lençóis e roupa
    vz, a, b = 4.85, -2.2, 3.1; fl = lambda x: 1.93 - .20 * (1 - ((x - (a + b) / 2) / ((b - a) / 2)) ** 2)
    for x in (a, b): tubo([(x, -.1, vz), (x + .02, 1.98, vz)], .040, 'casca', 8, cor=T('8a7a68', .35), dens=.6)
    tubo([(x, float(fl(x)), vz) for x in np.linspace(a, b, 15)], .0022, 'liso', 4, cor=T('c8c8c8'), dens=.2, tampas=False)
    def pano(x, larg, alt, tex, cor, seed, amp=.05, e=None):
        g = np.random.default_rng(seed); f1, f2 = g.uniform(0, 6, 2); e = e or CAMADAS[tex][1]
        def P(s, t): X = x + s * larg; return np.stack([X + .01 * np.sin(t * 5 + s * 9), fl(X) - alt * t, vz + amp * t ** .7 * (np.sin(s * larg * 7 + f1 + t) + .5 * np.sin(s * larg * 15 + f2)) + .02 * t])
        p = grade(P, tex, 28, 10, U=lambda s, t: (s * larg / e, t * alt / e), cor=cor, dens=.7, luz=8); peca(p['v'] - p['n'] * .003, -p['n'], p['u'], p['t'][:, ::-1], tex, cor=cor, dens=.6, luz=8)
    pano(-1.95, 1.55, 1.45, 'tecido', T('e9e6dc', .5), 1); pano(-.25, .95, 1.1, 'retalhos', (.95, .95, .95), 2, .035)
    camisa(2.35, fl, vz, T('d8d4c8', .5))
    for x in (-1.9, -1.2, -.45, -.2, .3, .65, 2.18, 2.52): caixa((x, float(fl(x)) - .012, vz), (.010, .055, .014), 'madeira', 0, cor=T('c89a5a', .30), dens=.15)
    # pneus com planta
    for x, z in ((-6.5, 4.85), (-3.86, 4.85)): pneu((x, .07, z)); torno([(.0, .10), (.20, .09)][::-1], 'terra', 20, (x, 0, z), dens=.4); capim(x, z, .12, 5, int(x * 10) + 90, (.55, .8, .4)); bate(x - .3, z - .3, x + .3, z + .3, .3)
    # cerca de arame e porteira aberta na estrada
    r = np.random.default_rng(3)
    def mourao(x, z, h=1.25, rr=.055): y = float(altura(x, z)); t = r.normal(0, .03, 2); tubo([(x, y - .1, z), (x + t[0] * .5, y + h * .5, z + t[1] * .5), (x + t[0], y + h, z + t[1])], [rr * 1.1, rr, rr * .9], 'casca', 7, cor=T('6e6254', .35), dens=.4); return x + t[0] * .7, y, z + t[1] * .7
    for x0, x1, z in ((6.4, 21, 7.6), (-22, 2.35, 7.6)):
        n = int((x1 - x0) / 2.1); ps = [mourao(x0 + (x1 - x0) * i / n, z + .25 * np.sin(i * 1.3)) for i in range(n + 1)]
        for h in (.35, .70, 1.05):
            for p, q in zip(ps, ps[1:]): tubo([(p[0], p[1] + h, p[2]), ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + h - .02, (p[2] + q[2]) / 2), (q[0], q[1] + h, q[2])], .0025, 'liso', 3, cor=T('6a5a50'), dens=.08, tampas=False)
    for x in (2.55, 6.15): y = float(altura(x, 7.6)); caixa((x, y + .75, 7.6), (.17, 1.7, .17), 'madeira', .012, gira=True, cor=MOURAO, asp=1.6, dens=.6)
    n0 = len(F.PECAS)
    for y in (.22, .46, .70, .94, 1.18): caixa((1.42, y, 0), (2.8, .11, .030), 'madeira', .004, cor=tuple(np.array(MOURAO) * (.85 + y * .15)), asp=1.6, dens=.5)
    for x in (.06, 1.42, 2.78): caixa((x, .70, .03), (.10, 1.08, .030), 'madeira', .004, cor=MOURAO, asp=1.6, gira=True, dens=.5)
    caixa((1.42, .70, .055), (2.9, .10, .025), 'madeira', .004, R=rot(0, 0, .36), cor=MOURAO, asp=1.6, dens=.5)
    for p in F.PECAS[n0:]: mexe(p, (2.62, float(altura(2.6, 8)) - .02, 7.68), rot(-1.32))
    # poste de concreto, transformador e fios até a casa
    qx, qz = 8.6, 5.4; y = float(altura(qx, qz)); loft([elipse(qx, y - .1, qz, .13, .16, 8, 6.), elipse(qx, y + 7.6, qz, .075, .09, 8, 6.)], 'concreto', cor=T('a8a49a', .35), dens=.5, tampa=(False, True)); caixa((qx, y + 7.2, qz), (1.7, .10, .09), 'madeira', .004, cor=MOURAO, dens=.4); torno([(0, 0), (.20, 0), (.22, .04), (.22, .62), (.20, .66), (0, .67)], 'liso', 18, (qx + .30, y + 5.9, qz), cor=T('8a8f8c'), dens=.4)
    for i, dx in enumerate((-.7, 0, .7)):
        torno([(0, 0), (.03, 0), (.045, .03), (.03, .05), (.045, .08), (.02, .12), (0, .12)], 'liso', 10, (qx + dx, y + 7.25, qz), cor=T('6a3a2a'), asp=.4, dens=.2)
        for ex, ez in ((26, 14), (-3, 46)): pts = [(qx + dx + (ex - qx) * t, y + 7.37 - 3.0 * t * (1 - t) + (0 if t < 1 else 0), qz + (ez - qz) * t) for t in np.linspace(0, 1, 9)]; tubo(pts, .008, 'liso', 3, cor=(.01, .01, .01), dens=.05, tampas=False)
    pts = [(qx + (2.24 - qx) * t, y + 6.6 + (2.95 - y - 6.6) * t - 1.4 * t * (1 - t), qz + (1.99 - qz) * t) for t in np.linspace(0, 1, 11)]; tubo(pts, .009, 'liso', 4, cor=(.01, .01, .01), dens=.05, tampas=False); caixa((2.10, 2.62, 1.985), (.10, .30, .08), 'liso', .006, cor=T('9a9d9a'), dens=.4); movel('power_box_01', 1.98, 1.15, 1.955, 0, .55, tex=256, apoia=True, dens=.4) if False else None; bate(qx - .17, qz - .2, qx + .17, qz + .2, 2.6)
    # parabólica no quintal
    dx, dz = 4.9, 1.2; rolico((dx, -.1, dz), (dx, 1.25, dz), .035, 'liso', 10, cor=T('7a7d7a'), dens=.4); pr = [(r1, 1.05 * r1 * r1 / 1.5) for r1 in np.linspace(0, .82, 9)]; Rp = rot(2.6, .72); p = torno(pr[::-1], 'liso', 28, (dx, 1.42, dz), R=Rp, cor=T('9ea29c'), asp=1.2, dens=.6, quinas=80); peca(p['v'] - p['n'] * .006, -p['n'], p['u'], p['t'][:, ::-1], 'liso', cor=T('7e827c'), dens=.4)
    foco = np.array([dx, 1.42, dz]) + Rp @ np.array([0, .62, 0]); bola(foco, .035, 'liso', 10, 8, cor=T('c8c8c4'), dens=.2)
    for a in range(3): t = a * 2.094; fio([tuple(np.array([dx, 1.42, dz]) + Rp @ np.array([.62 * np.cos(t), .27, .62 * np.sin(t)])), tuple(foco)], .006, T('8a8d88'), 5)
    bate(dx - .1, dz - .1, dx + .1, dz + .1, 1.6)
    # mato rente à parede e à cerca
    for x in np.arange(-6.9, 2.2, .55):
        if not (-7.4 < x < -3.0): capim(x, 2.16, .12, 1, int(x * 77) + 900)
        if not (-3.5 < x < -2.1) and x < .3: capim(x, -4.95, .12, 1, int(x * 77) + 300)
    for z in np.arange(-4.6, 1.9, .6): capim(-7.36, z, .12, 1, int(z * 77) + 2000); (z > -1.9) and capim(2.46, z, .12, 1, int(z * 77) + 5000)
    for x in np.arange(-21, 21, .9): (2.2 < x < 6.6) or capim(x, 7.65 + .25 * np.sin(x), .25, 1, int(x * 77) + 9000)

def camisa(x, fl, z, cor):
    """camiseta presa pela barra: corpo reto em cima, mangas e gola penduradas embaixo"""
    y = float(fl(x)); vs = np.array([0, .10, .45, .56, .62, .74, .86, .95, 1.]); ws = np.array([.235, .228, .222, .225, .285, .345, .335, .235, .115])
    def pano(a, b, lado):
        w = np.interp(b, vs, ws); q = (2 * a - 1) * w; bar = .030 * (1 - np.cos(np.clip((a - .16) / .68, 0, 1) * 6.2832)) / 2 * np.exp(-b * 7); do = .016 * np.sin(q * 26 + 1.3 * np.sin(b * 4)) * (.35 + b) + .008 * np.sin(q * 57 + b * 5)
        solto = .030 * np.sin(np.clip(b * 1.1, 0, 1) * 3.1416) * np.sqrt(np.clip(1 - (2 * a - 1) ** 2, 0, 1)); gola = .055 * np.exp(-(q / .075) ** 2) * (b > .97) * (1.35 if lado > 0 else .5)
        return np.stack([x + q, y - .70 * b - bar + gola, z + do + lado * (solto + .003)])
    for lado in (1, -1):
        p = grade(lambda a, b: pano(a, b, lado), 'tecido', 30, 22, U=lambda a, b: (a * 1.6, b * 2.4), cor=cor, dens=.7, luz=8)
        if p['n'][:, 2].mean() * lado < 0: p['t'] = p['t'][:, ::-1].copy(); p['n'] *= -1
    for s in (-1, 1): caixa((x + s * .165, y + .004, z), (.012, .060, .014), 'madeira', .002, cor=T('d8b878', .3), dens=.3)

def eucalipto(nome, alt, seed):
    """tronco liso e torto, galhos no terço de cima e cachos de folha"""
    r = np.random.default_rng(seed); k = dict(nome=nome, zona='mata', dens=.1); n = 10; t = np.linspace(0, 1, n); w = np.cumsum(r.normal(0, .11, (n, 2)), 0) * t[:, None]; e = np.stack([w[:, 0], t * alt - .15, w[:, 1]], 1); R = lambda s: (.185 * (1 - s) ** .7 + .03) * alt / 15; rs = R(t); rs[0] *= 1.35; tubo(e, rs, 'casca', 8, tampas=False, cor=(1.15, 1.1, 1.05), asp=1.1, **k)
    em = lambda s: np.array([np.interp(s, t, e[:, i]) for i in range(3)])
    def folha(c, d, L, W): # carta caída, presa em c, na direção d
        d = d / np.linalg.norm(d); lado = np.cross(d, [0, 1, 0]); lado /= np.linalg.norm(lado) + 1e-6; u = .25 * r.integers(0, 2) * 2; baixo = np.array([0, -1, 0]) * .75 + d * .55; baixo /= np.linalg.norm(baixo); p = quad(c - lado * W / 2 + baixo * L, lado * W, -baixo * L, 'folhas', uv=(u + .005, .745, u + .495, .005), cor=tuple(np.array([.62, .78, .52]) * r.uniform(.75, 1.2)), alfa=1, asp=1.1, **k); p['n'] = (p['n'] * .35 + np.array([0, .8, 0]) + d * .4).astype(np.float32); p['n'] /= np.linalg.norm(p['n'], axis=1, keepdims=True)
    for i in range(7):
        s = r.uniform(.52, .96); a = r.uniform(0, 6.28); b = em(s); L = alt * r.uniform(.10, .20) * (1.25 - s * .6); d = np.array([np.cos(a), r.uniform(.5, 1.1), np.sin(a)]); d /= np.linalg.norm(d); f = b + d * L; tubo([b, b + d * L * .5 + np.array([0, -.04 * L, 0]), f], [R(s) * .45, R(s) * .3, .012], 'casca', 5, tampas=False, cor=(1.1, 1.05, 1.), **k)
        for q in range(4): c = b + d * L * r.uniform(.45, 1.02); a2 = a + r.uniform(-1.6, 1.6); folha(c, np.array([np.cos(a2), 0, np.sin(a2)]), r.uniform(1.3, 2.3), r.uniform(1.1, 1.9))
    for q in range(7): c = em(r.uniform(.86, 1.)); a = r.uniform(0, 6.28); folha(c, np.array([np.cos(a), 0, np.sin(a)]), r.uniform(1.2, 2.), r.uniform(1., 1.6))
    # casca soltando em tiras
    for q in range(5): s = r.uniform(.06, .34); a = r.uniform(0, 6.28); c = em(s) + np.array([np.cos(a), 0, np.sin(a)]) * R(s) * 1.02; g = r.uniform(.5, 1.1); lado = np.array([-np.sin(a), 0, np.cos(a)]) * .05; grade(lambda u, v: (c[:, None] + lado[:, None] * (u - .5) * 2 * (1 - .5 * v) + np.array([0, -g, 0])[:, None] * v + np.array([np.cos(a), 0, np.sin(a)])[:, None] * .10 * v * v), 'casca', 1, 4, U=lambda u, v: (u * .06, v * g / 1.6), cor=(.55, .42, .32), asp=1.2, **k); q2 = F.PECAS[-1]; peca(q2['v'], -q2['n'], q2['u'], q2['t'][:, ::-1], 'casca', cor=(.55, .42, .32), **k)

def cupinzeiro():
    """cupinzeiro de barro"""
    r = np.random.default_rng(4); f = r.uniform(0, 6, 6)
    def P(a, b): t = a * 6.2832; h = 1 - (1 - b) ** 1.6; q = .42 * (1 - b ** 2.2) ** .5 * (1 + .12 * np.sin(t * 2 + f[0]) + .08 * np.sin(t * 5 + f[1] + b * 7) + .05 * np.sin(t * 9 + b * 15 + f[2])); return np.stack([np.sin(t) * q + .08 * b, h * .95 - .08, np.cos(t) * q])
    grade(P, 'terra', 22, 14, U=lambda a, b: (a, b * .4), fecha=True, cor=(1.2, 1.0, .9), asp=1.3, nome='cupim', zona='mata', dens=.1)

def touceira():
    """capim alto da mata e samambaia"""
    r = np.random.default_rng(14)
    for q in range(5): t = q * 1.2 + r.uniform(-.2, .2); h, w = r.uniform(.5, .85), r.uniform(.6, .95); c, s = np.cos(t) * w / 2, np.sin(t) * w / 2; ox, oz = r.normal(0, .12, 2); u = .25 * r.integers(0, 4); p = quad((ox - c, -.03, oz - s), (2 * c, 0, 2 * s), (r.uniform(-.12, .12), h, r.uniform(-.12, .12)), 'folhas', uv=(u + .005, .995, u + .245, .76), cor=(.80, .78, .50), alfa=1, asp=1.2, nome='capim', zona='mata', dens=.1); p['n'][:] = (0, 1, 0)
    movel('fern_02', 0, -.02, 0, 0, 1., tex=512, nome='samambaia', zona='mata', dens=.1); movel('dead_tree_trunk', 0, -.05, 0, 0, larg=3.2, tex=512, nome='tronco', zona='mata', dens=.1); movel('rock_07', 0, -.05, 0, 0, larg=.7, tex=256, nome='pedra', zona='mata', dens=.1)

def terreno():
    """chão em volta da casa, visto de cima: 64 x 64 m para a luz calculada"""
    n = 80; x0, z0, L = -34.4, -32., 64.; p = grade(lambda a, b: np.stack([x0 + a * L, altura(x0 + a * L, z0 + (1 - b) * L), z0 + (1 - b) * L]), 'terra', n, n, U=lambda a, b: (a * L / 2.6, (1 - b) * L / 2.6), zona='chao', cor=(.8, .8, .8))
    if p['n'].mean(0)[1] < 0: vira(p)
    p['u1'] = np.stack([(p['v'][:, 0] - x0) / L, (p['v'][:, 2] - z0) / L], 1).astype(np.float32)

ESTRADA = np.array([(3.5, 3), (5, 12), (3, 24), (8, 40), (14, 62)], float)
def plantar(n=420):
    r = np.random.default_rng(1977); est = suaviza(ESTRADA, 24); P = []
    for _ in range(n * 40):
        if len(P) >= n: break
        a, d = r.uniform(0, 6.2832), 8.5 + r.random() ** .75 * 52; x, z = np.cos(a) * d - 1.5, np.sin(a) * d
        if -12.5 < x < 9.6 and -9.5 < z < 9.0: continue
        if np.hypot(est[:, 0] - x, est[:, 1] - z).min() < 3.3 or any((x - q[0]) ** 2 + (z - q[1]) ** 2 < 2.6 for q in P) or abs(z - 7.6) < .8: continue
        s = r.uniform(.72, 1.25); P.append((x, z, s, r.uniform(0, 6.28), int(r.integers(0, 3)), .19 * s))
    P.sort(key=lambda q: np.hypot(q[0] + 2, q[1])); ARVORES[:] = P

def montar(pp):
    zona('fora'); fachada(); telhado(-7.45, 2.55, *CUM, 2.25, YB); telhado(-7.45, 2.55, *CUM, -5.05, YB); x = np.arange(-7.45, 2.5, .40)
    for i, a in enumerate(x): p = grade(lambda s, t: np.stack([a + t * .43, CUM[1] + .035 + np.cos((s - .5) * 3.0) * .085 + .012 * t, CUM[0] + np.sin((s - .5) * 3.0) * .115]), 'concreto', 7, 1, U=lambda s, t: (s * .2, t * .24), cor=tuple(np.array(BARRO) * (.8 + .06 * (i * 7 % 6))), asp=1.25, dens=.4); (p['n'].mean(0)[1] < 0) and vira(p)
    tg = (CUM[1] - YB) / 3.65; forro_telha(-7.45, 2.55, 1.80, YB + .45 * tg, 2.25, YB, .6, False); forro_telha(-7.45, .46, -4.60, YB + .45 * tg, -5.05, YB, .6, False); forro_telha(.46, 2.55, -1.95, YB + 3.10 * tg, -5.05, YB, .6)
    # beiral das duas pontas, visto de baixo
    for x0, x1, zb in ((2.20, 2.55, 2.25), (-7.45, -7.10, 2.25), (-7.45, -7.10, -5.05)): forro_telha(x0, x1, *CUM, zb, YB, .6, False)
    forro_telha(2.20, 2.55, *CUM, -1.95, YB + 3.10 * tg, .6, False)
    varanda(); canto_coberto(); quintal(); terreno(); eucalipto('euc0', 14.5, 1); eucalipto('euc1', 17.5, 2); eucalipto('euc2', 12., 3); cupinzeiro(); touceira(); plantar()
