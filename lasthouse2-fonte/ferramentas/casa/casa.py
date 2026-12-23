"""O resto da casa: corredor, banheiro, sala e cozinha de casa de roça."""
import numpy as np
from formas import *
import formas as F
from quarto import batente, folha_porta, janela_ferro, tomada, lampada_pendurada, croche_oval, lata, vira, BRANCO, GELO, MARROM, PRETO, ESP
COR = (-3.3, -2.24, -4.6, 1.8); BAN = (-2.1, .3, -4.6, -1.94); SAL = (-7.0, -3.44, -4.6, 1.8)
PQ = (-.35, .55, 0., 2.05); PB = (-3.55, -2.85, 0., 2.0); ARCO = (-1.3, .1, 0., 2.15); FRENTE = (-5.6, -4.7, 0., 2.05); FUNDOS = (-3.15, -2.45, 0., 2.0); JS = (-6.75, -5.95, .95, 2.0); JC = (-6.60, -5.72, 1.22, 2.02); VB = (-.92, -.28, 1.66, 2.10)
CREME = T('ece4cf'); VERDE = T('6f9a86'); AZUL = T('7fa6b8'); VERNIZ = T('8a4a22', .30); LARANJA = T('e8772a'); FERRO = T('8f8f92')

def vao_reboco(eixo, c0, c1, w0, w1, y0, y1, cor, fundo=False, tex='reboco'):
    """miolo de um vão sem marco (arco, janela)"""
    for q in range(4):
        if q == 3 and not fundo: continue
        P = (lambda a, y, w: np.array([a, y, w], float)) if eixo == 'x' else (lambda a, y, w: np.array([w, y, a], float)); o, u, v = [(P(c0, y0, w0), P(c1 - c0, 0, 0), P(0, y1 - y0, 0)), (P(c0, y0, w1), P(c1 - c0, 0, 0), P(0, y1 - y0, 0)), (P(c0, y1, w0), P(c1 - c0, 0, 0), P(0, 0, w1 - w0)), (P(c0, y0, w0), P(c1 - c0, 0, 0), P(0, 0, w1 - w0))][q]
        p = quad(o, u, v, tex, cor=cor); m = p['v'].mean(0) - P((c0 + c1) / 2, (y0 + y1) / 2, (w0 + w1) / 2); m[0 if eixo == 'x' else 2] = 0
        if p['n'].mean(0) @ m > 0: vira(p)

def quadro(nome, c, larg, normal, pp, mold=T('6a3a20', .30), gira=0., t=.028):
    u0, v0, u1, v1 = pp[nome]; a = larg * (v1 - v0) / (u1 - u0); R = {'+z': rot(0), '-z': rot(np.pi), '+x': rot(np.pi / 2), '-x': rot(-np.pi / 2)}[normal] @ rot(0, 0, gira); g = lambda *p: tuple(np.asarray(c) + R @ np.array(p)); papel(nome, g(0, 0, .010), larg, normal, gira, pp)
    for s in (-1, 1): caixa(g(0, s * (a + t) / 2, .010), (larg + 2 * t, t, .020), 'madeira', .004, R=R, cor=mold, dens=.6); caixa(g(s * (larg + t) / 2, 0, .010), (t, a, .020), 'madeira', .004, R=R, cor=mold, gira=True, dens=.6)

def santo(x, y, z, ry=0.):
    """oratório: Nossa Senhora com manto azul, em prateleirinha"""
    n0 = len(F.PECAS); caixa((0, 0, .085), (.34, .018, .17), 'madeira', .004, cor=VERNIZ)
    for s in (-1, 1): caixa((s * .11, -.05, .07), (.014, .09, .12), 'madeira', .004, cor=VERNIZ, dens=.5)
    croche_oval((0, .085), .13, .075, [(.6, T('f3eee0')), (1., T('efe6d0'))], y=.011, n=32)
    def manto(a, b): # triângulo do manto, com pregas
        t = (a - .5) * 5.2; r = .012 + .066 * (1 - b) ** .8; pr = 1 + .05 * np.sin(t * 9) * (1 - b); return np.stack([np.sin(t) * r * pr * 1.12, .022 + .185 * b, .085 + np.cos(t) * r * pr * .62 - .012])
    grade(manto, 'liso', 40, 10, cor=T('1d3f8c'), asp=.8, dens=.6); q = F.PECAS[-1]; peca(q['v'] - q['n'] * .0015, -q['n'], q['u'], q['t'][:, ::-1], 'liso', cor=T('16306c'), dens=.4)
    torno([(0, .018), (.050, .018), (.052, .024), (.030, .10), (.020, .165), (.010, .19), (0, .195)], 'liso', 20, (0, 0, .088), sz=.62, cor=T('e9ddc8'), asp=.8, dens=.5); bola((0, .206, .086), (.0155, .019, .0155), 'liso', 14, 10, cor=T('6a4028'), asp=.8, dens=.4)
    torno([(.017, .216), (.022, .226), (.021, .238), (.012, .246), (0, .252)], 'liso', 16, (0, 0, .084), cor=T('d9a93a'), metal=1, asp=.7, dens=.4); torno([(0, .012), (.045, .012), (.040, .020), (.048, .022), (0, .023)], 'liso', 18, (0, 0, .088), sz=.7, cor=T('d9a93a'), metal=1, dens=.3)
    torno([(0, .009), (.022, .009), (.024, .016), (.014, .02), (.012, .075), (.0125, .08), (0, .08)], 'liso', 14, (.115, 0, .10), cor=T('f0ead8'), dens=.4); torno([(0, .080), (.0055, .086), (.0065, .096), (.003, .110), (0, .118)], 'liso', 10, (.115, 0, .10), cor=T('ff5a1a'), luz=7, sombra=False, quinas=80, dens=.3)
    tubo(suaviza([(-.13, .012, .09), (-.10, .013, .13), (-.05, .013, .135), (-.02, .014, .125)], 6), .0032, 'liso', 6, cor=T('5a2a1a'), dens=.3)
    for p in F.PECAS[n0:]: mexe(p, (x, y, z), rot(ry))

def pra_fora(p, nu, nv):
    """vira o tubo se as faces olham para dentro"""
    v = p['v'].reshape(nu + 1, nv + 1, 3); n = p['n'].reshape(nu + 1, nv + 1, 3)
    if ((v - v[:-1].mean(0)[None]) * n).sum(-1).mean() < 0: vira(p)
    return p

def casaco(c, larg, comp, cor, seed, parede_, tex='tecido'):
    """casaco pendurado pela gola num gancho da parede leste: panos caindo em dobras e as duas mangas"""
    r = np.random.default_rng(seed); f = r.uniform(0, 6.28, 6); R = rot(-np.pi / 2); c = np.asarray(c, float)[:, None]; k = dict(cor=cor, dens=.6)
    def poe(p): p = R @ p + c; p[0] = np.minimum(p[0], parede_); return p
    def corpo(a, b):
        t = a * 6.2832; w = larg * (.16 + .84 * np.clip(b * 5.2, 0, 1) ** .62) * (1 + .10 * b); d = (.030 + .055 * np.clip(b * 4, 0, 1) ** .7) * (1 + .25 * b)
        o = (.05 + .30 * np.clip(b * 2.2, 0, 1)) * (.55 * np.cos(8 * t + f[0] + 1.5 * b) + .40 * np.cos(13 * t + f[1] - 2.2 * b) + .35 * np.cos(5 * t + f[2])); aba = .010 * np.sin(t * 6 + f[3]) * b
        return poe(np.stack([np.sin(t) * w * (1 + .16 * o), -comp * b - .035 * np.sin(np.clip(b * 6, 0, 1) * 1.57) * np.abs(np.sin(t)) ** 2 + aba, np.cos(t) * d * (1 + .75 * o)]))
    pra_fora(grade(corpo, tex, 60, 26, U=lambda a, b: (a * round(larg * 5.0 * 3.2), b * comp * 4.6), fecha=True, **k), 60, 26)
    # gola, abertura da frente e botões
    q = grade(lambda a, b: poe(np.stack([np.sin(a * 6.2832) * (.050 + .022 * b), .012 - .055 * b + .010 * np.cos(a * 6.2832 * 2), np.cos(a * 6.2832) * (.034 + .026 * b)])), tex, 26, 3, U=lambda a, b: (a * 1., b * .25), fecha=True, cor=tuple(np.array(cor) * .8), dens=.4); pra_fora(q, 26, 3)
    for s in (-1, 1):
        g = r.uniform(0, 6.28, 4)
        def manga(a, b, s=s, g=g):
            om = np.clip(b / .16, 0, 1) ** .7; t = a * 6.2832; q = (.62 + .38 * om) * .050 - .012 * b + .006 * np.cos(3 * t + g[0]) * (.4 + b) + .007 * np.sin(b * 23 + g[1] + 1.2 * np.sin(t)) * np.exp(-((b - .5) / .28) ** 2)
            return poe(np.stack([s * (larg * (.42 + .40 * om) + .030 * np.sin(b * 1.9)) + np.cos(t) * q * (.45 + .55 * om), -.050 - .045 * om - .57 * b + s * -np.cos(t) * .045 * (1 - om), .024 + .041 * np.sin(b * 2.4) + np.sin(t) * q * .82]))
        p = grade(manga, tex, 18, 16, U=lambda a, b: (a * 1., b * 2.7), fecha=True, **k)
        pra_fora(p, 18, 16)
    fio([tuple((R @ np.array([0, .035, .0])) + c[:, 0]), tuple((R @ np.array([.012, .012, .012])) + c[:, 0]), tuple((R @ np.array([0, -.004, .02])) + c[:, 0])], .0025, cor, 4)

def chapeu(c, R, cor=T('d9b36a')):
    p = suaviza([(0, .115), (.05, .118), (.082, .098), (.092, .05), (.098, .012), (.14, .004), (.185, .012), (.20, .022)], 5); q = torno(p[::-1], 'croche', 36, c, R=R, cor=cor, quinas=80, asp=.9, dens=.6); peca(q['v'] - q['n'] * .003, -q['n'], q['u'], q['t'][:, ::-1], 'croche', cor=cor, dens=.4); torno([(.0995, .012), (.0955, .038)], 'tecido', 36, c, R=R, cor=T('5a1f1a', .5), dens=.4)

def corredor(pp):
    x0, x1, z0, z1 = COR; vaos = {'l': [PQ, PB], 'o': [ARCO], 'n': [FUNDOS]}; par = [(0, 1.22, 'reboco', VERDE, .45), (1.22, 1.262, 'liso', T('3a5a4c')), (1.262, H, 'reboco', CREME)]
    comodo(COR, par, vaos); chao(COR, 'piso', 0, cor=T('d8c9ae', .55), div=(2, 8)); chao(COR, 'forro', H, cor=T('8a5a34'), teto=True, asp=.6, div=(2, 8)); rodape(COR, vaos, MARROM)
    vao_reboco('x', -3.44, -3.3, *ARCO, CREME); caixa((-3.37, .004, -.6), (.14, .012, 1.4), 'concreto', .002, cor=T('4a4742', .35), asp=.5)
    batente('x', -2.24, -2.1, PB[0], PB[1], PB[3], T('ded7c6')); folha_porta('porta_banheiro', (-2.17, 0, -2.874), .652, 1.972, 'pintada', T('d5dcd6'), [(.16, .86), (1.08, 1.84)], maca='bola')
    batente('z', z0 - ESP, z0, FUNDOS[0], FUNDOS[1], FUNDOS[3], T('c9b79a'), zonas=('fora', None)); folha_porta('porta_fundos', (-2.474, 0, -4.67), .652, 1.972, 'madeira', VERNIZ, [(.16, .86), (1.08, 1.84)], ry0=np.pi / 2, maca='bola')
    for y in (.45, 1.55): caixa((-2.80, y, z0 + .02), (.12, .03, .02), 'liso', .003, cor=FERRO, metal=1, dens=.4) # trincos
    lampada_pendurada(-2.77, -1.3, luz=1); tomada((x1, 1.15, .75), '-x', botao=True); tomada((x0, .32, -2.9), '+x')
    santo(x0, 1.36, -2.25, np.pi / 2); quadro('familia', (x0, 1.62, -3.05), .30, '+x', pp, gira=.05); quadro('familia', (x1, 1.60, -1.05), .34, '-x', pp, gira=-.03, mold=T('2a1a10', .30)); movel('hanging_picture_frame_01', x0, 1.60, -3.75, np.pi / 2, .62, tex=512, apoia=False, dens=.6)
    # cabideiro com chapéu de palha, capa e sacola
    caixa((x1 - .010, 1.72, -1.85), (.018, .09, .95), 'madeira', .004, gira=True, cor=VERNIZ)
    for i in range(5): rolico((x1 - .018, 1.71, -2.22 + i * .185), (x1 - .085, 1.735, -2.22 + i * .185), .0095, 'madeira', 8, cor=VERNIZ, dens=.4)
    chapeu((x1 - .075, 1.68, -2.16), rot(-np.pi / 2, 0) @ rot(0, 1.25))
    casaco((x1 - .075, 1.715, -1.86), .185, 1.04, T('4a5236', .5), 1, x1 - .012); casaco((x1 - .070, 1.71, -1.40), .155, .74, T('8a3b2c', .5), 7, x1 - .012)
    movel('rubber_boots', x0 + .27, 0, z0 + .30, .25, .55, tex=512, so=['boots_dirty_l', 'boots_dirt_r'], dens=.5) if True else None
    movel('plastic_broom', x1 - .16, 0, z0 + .25, 2.6, 1., tex=256, rx=0, dens=.4); movel('wooden_broom', x1 - .10, 0, -.62, -np.pi / 2, .96, tex=256, rz=.10, dens=.4)
    croche_oval((-2.80, -4.12), .34, .22, [(.45, T('9a3a2a')), (.75, T('e6d9b8')), (1., T('9a3a2a'))], n=40)
    # cantinho com cortina no fim do corredor
    rolico((x0, 2.02, 1.08), (-2.56, 2.02, 1.08), .009, 'liso', 8, cor=T('9a9a9e'), metal=1, dens=.4)
    n0 = len(F.PECAS); ondas((.0, 0, 0), .72, 1.96, 'chita', amp=.030, n=6.5, div=(64, 12), seed=4, nome='cortina_canto', pivo=(x0 + .012, 2.015, 1.08))
    movel('painted_wooden_shelves', x0 + .30, 0, z1 - .40, np.pi, tex=512, dens=.6) if False else None
    movel('wooden_ladder_02', -2.50, 0, 1.58, .2, .95, tex=256, rx=-.12, dens=.4) if False else None
    movel('cardboard_box_01', x0 + .23, 0, z1 - .24, .1, .85, tex=256, dens=.4)
    movel('wall_clock', 0, 0, 0, tex=512, dens=.1) if False else None

def privada():
    """vaso com caixa acoplada: louça bege, boca virada para o sul"""
    L = dict(cor=T('e3dccb'), asp=.22, dens=1.1); cx, cz = -.6, -4.14
    pe = [elipse(cx, .0, cz - .10, .105, .20, 34, 2.6, .15), elipse(cx, .02, cz - .10, .112, .205, 34, 2.6, .155), elipse(cx, .10, cz - .10, .100, .165, 34, 2.4, .15), elipse(cx, .20, cz - .08, .108, .165, 34, 2.2, .17), elipse(cx, .29, cz - .03, .148, .200, 34, 2.1, .21), elipse(cx, .36, cz, .178, .228, 34, 2.1, .235), elipse(cx, .395, cz, .186, .238, 34, 2.1, .240), elipse(cx, .405, cz, .184, .236, 34, 2.1, .238), elipse(cx, .408, cz, .172, .222, 34, 2.1, .224)]
    loft(pe, 'liso', **L)
    den = [elipse(cx, .408, cz, .172, .222, 34, 2.1, .224), elipse(cx, .400, cz, .140, .182, 34, 2.1, .172), elipse(cx, .370, cz, .130, .172, 34, 2.1, .158), elipse(cx, .30, cz - .005, .112, .140, 34, 2.1, .130), elipse(cx, .22, cz - .02, .080, .095, 34, 2.1, .095), elipse(cx, .165, cz - .035, .056, .062, 34, 2., .062)]; loft(den, 'liso', **L)
    loft([elipse(cx, .235, cz - .017, .086, .103, 34, 2.1, .102), elipse(cx, .235, cz - .02, .002, .002, 34, 2.)], 'liso', cor=T('2a2412'), asp=.08, dens=.5) # água
    # assento
    a = lambda y, k: elipse(cx, y, cz + .002, .186 * k, .240 * k, 34, 2.1, .222 * k); loft([a(.410, .985), a(.413, 1.), a(.424, 1.), a(.430, .96), a(.430, .80), a(.424, .755), a(.410, .75)], 'liso', cor=T('efe9da'), asp=.6)
    # caixa acoplada
    caixa((cx, .585, z0c + .098), (.385, .36, .175), 'liso', .022, **L); caixa((cx, .778, z0c + .100), (.405, .030, .192), 'liso', .012, **L); torno([(0, 0), (.017, 0), (.017, .006), (.014, .009), (0, .010)], 'liso', 16, (cx, .793, z0c + .10), cor=T('c9c9cc'), metal=1, asp=.4, dens=.3); caixa((cx, .398, cz - .30), (.24, .03, .16), 'liso', .010, **L)
    # tampa que levanta (o pivô é a dobradiça)
    pv = (cx, .432, cz - .222); k = dict(nome='tampa_vaso', pivo=pv, cor=T('efe9da'), asp=.55); b = lambda y, q: elipse(0, y, .224, .190 * q, .243 * q, 34, 2.1, .222 * q); loft([b(.000, .98), b(.002, 1.), b(.012, 1.), b(.018, .97), b(.021, .80), b(.0215, .3), b(.0215, .01)], 'liso', **k); loft([b(.000, .98), b(.001, .90), b(.004, .86), b(.004, .01)][::-1], 'liso', **k)
    for s in (-1, 1): rolico((cx + s * .075 - .016, .430, cz - .228), (cx + s * .075 + .016, .430, cz - .228), .010, 'liso', 10, cor=T('efe9da'), dens=.3)
    fio([(cx - .19, .50, z0c + .06), (cx - .24, .42, z0c + .05), (cx - .245, .30, z0c + .03), (cx - .23, .24, z0c + .008)], .007, T('bdbdbd'), 8)
z0c = -4.6

def banheiro(pp):
    x0, x1, z0, z1 = BAN; vaos = {'o': [PB], 'n': [VB]}; par = [(0, 1.62, 'azulejo', (1, 1, 1)), (1.62, 1.665, 'liso', T('1f3f6a'), .5), (1.665, H, 'reboco', T('e2e2d6'))]
    comodo(BAN, par, vaos); chao(BAN, 'azulejo', 0, cor=(.62, .40, .28), div=(4, 4), asp=1.6); chao(BAN, 'forro', H, cor=T('dcdad0'), teto=True); vao_reboco('z', z0 - ESP, z0, *VB, T('e2e2d6'), True)
    # vitrô basculante
    a, b, c, d = VB
    for y in (c + .015, d - .015): caixa(((a + b) / 2, y, z0 - .09), (b - a, .03, .04), 'liso', .002, cor=T('b9b4a4'), dens=.5)
    for x in (a + .015, b - .015, (a + b) / 2): caixa((x, (c + d) / 2, z0 - .09), (.026, d - c, .04), 'liso', .002, cor=T('b9b4a4'), dens=.5)
    for i in range(3): caixa(((a + b) / 2, c + .09 + i * .135, z0 - .10), (b - a - .04, .010, .11), 'liso', .002, R=rot(0, .75), cor=T('8fa3a0'), asp=.4, dens=.5)
    rolico((b - .04, c + .02, z0 - .06), (b - .04, d - .12, z0 - .05), .005, 'liso', 6, cor=T('b9b4a4'), dens=.3)
    lampada_pendurada(-.9, -3.27, luz=2, fio_=.07); tomada((x0, 1.15, -2.65), '+x', botao=True); privada()
    # papel higiênico, desentupidor, balde, cesto
    zr = -4.05; rolico((-.98, .74, z0 + .004), (-.98, .74, z0 + .07), .006, 'liso', 8, cor=FERRO, metal=1, dens=.3); torno([(.020, -.05), (.052, -.05), (.054, -.045), (.054, .045), (.052, .05), (.020, .05)], 'reboco', 22, (-.98, .715, z0 + .07), R=rot(0, 0, np.pi / 2), cor=T('f0ede4'), dens=.5); quad((-1.03, .56, z0 + .122), (.098, 0, 0), (0, .155, .001), 'reboco', cor=T('f0ede4'), dens=.5)
    movel('plunger', -.20, 0, z0 + .16, .4, tex=256, dens=.5); movel('wicker_basket_01', -1.88, 0, z1 - .24, .2, 1.0, tex=256, dens=.4); movel('all_purpose_cleaner', -.08, 0, z0 + .13, .5, .85, tex=256, dens=.4); movel('rubber_duck_toy', .19, .800, -3.06, -1.9, .30, tex=256, dens=.4)
    # pia de coluna, torneira e espelho
    px, pz = x1 - .235, -2.75; L = dict(cor=T('e3dccb'), asp=.22); an = lambda y, rx, rz, d=0, p=2.6: elipse(px + d, y, pz, rx, rz, 34, p)
    loft([an(0, .095, .11, .06), an(.03, .10, .115, .06), an(.10, .075, .085, .07), an(.55, .070, .080, .08), an(.66, .10, .12, .07)], 'liso', **L); loft([an(.64, .12, .14, .05), an(.70, .18, .20, .01), an(.76, .222, .255, 0), an(.795, .232, .272, 0), an(.808, .230, .270, 0), an(.812, .222, .262, 0)], 'liso', **L); loft([an(.812, .222, .262), an(.806, .150, .205, -.035), an(.780, .140, .192, -.035), an(.72, .115, .160, -.035), an(.675, .06, .085, -.035), an(.668, .012, .012, -.035)], 'liso', **L); bate(x1 - .47, pz - .27, x1, pz + .27, .82)
    torno([(0, 0), (.024, 0), (.022, .012), (.013, .02), (.012, .075), (.017, .082), (.017, .10), (0, .104)], 'liso', 16, (x1 - .075, .808, pz), cor=T('c9c9cc'), metal=1, asp=.35, dens=.4); tubo(suaviza([(x1 - .075, .868, pz), (x1 - .12, .885, pz), (x1 - .175, .880, pz), (x1 - .188, .850, pz)], 5), .0095, 'liso', 10, cor=T('c9c9cc'), metal=1, asp=.35, dens=.4)
    for a in range(4): t = a * np.pi / 2 + .3; rolico((x1 - .075, .918, pz), (x1 - .075 + .028 * np.cos(t), .918, pz + .028 * np.sin(t)), .006, 'liso', 8, cor=T('c9c9cc'), metal=1, asp=.35, dens=.2)
    caixa((x1 - .012, 1.53, pz), (.024, .56, .44), 'liso', .008, cor=T('e07a28'), asp=.8); quad((x1 - .0255, 1.28, pz - .195), (0, 0, .39), (0, .50, 0), 'liso', cor=T('dfe6e6'), metal=1., asp=.10, rel=.15, nome=None); caixa((x1 - .06, 1.225, pz), (.12, .016, .42), 'liso', .004, cor=T('e07a28'), asp=.8, dens=.5)
    for i, (h, r, c) in enumerate(((.13, .018, '3a7ab8'), (.10, .022, 'e9e6da'), (.15, .016, 'c03a3a'))): torno([(0, 0), (r, 0), (r, h * .8), (r * .5, h * .9), (r * .5, h), (0, h)], 'liso', 14, (x1 - .065, 1.234, pz - .14 + i * .09), cor=T(c), dens=.3)
    torno([(0, 0), (.032, 0), (.035, .09), (.031, .09), (.029, .01), (0, .01)], 'liso', 18, (x1 - .07, 1.234, pz + .14), cor=T('8fc0b0'), dens=.3)
    for t, c in ((.2, 'd84a6a'), (2.4, '3a8ad0')): rolico((x1 - .07, 1.25, pz + .14), (x1 - .07 + .022 * np.cos(t), 1.405, pz + .14 + .03 * np.sin(t)), .0038, 'liso', 6, cor=T(c), dens=.2)
    # chuveiro elétrico, registro, sabonete
    sx, sz = -1.66, z0 + .02; tubo(suaviza([(sx, 2.12, sz), (sx, 2.13, sz + .15), (sx, 2.12, sz + .32)], 6), .011, 'liso', 10, cor=T('e9e6da'), dens=.4); torno([(0, 0), (.088, 0), (.092, .008), (.088, .022), (.060, .040), (.048, .075), (.046, .110), (.030, .130), (.014, .138), (0, .138)], 'liso', 28, (sx, 1.985, sz + .32), cor=T('efece2'), asp=.8, dens=.6); caixa((sx + .035, 2.075, sz + .285), (.03, .035, .025), 'liso', .003, cor=T('c03a3a'), dens=.2)
    fio([(sx + .02, 2.11, sz + .27), (sx + .06, 2.20, sz + .16), (sx + .09, 2.30, sz + .06), (sx + .10, 2.32, sz)], .003, T('2a62a8')); fio([(sx + .01, 2.11, sz + .27), (sx + .04, 2.22, sz + .15), (sx + .07, 2.31, sz + .05), (sx + .08, 2.32, sz)], .003, T('d9b030'))
    torno([(0, 0), (.032, 0), (.030, .008), (.012, .014), (.012, .035), (0, .035)], 'liso', 18, (sx, 1.12, z0 + .001), R=rot(0, np.pi / 2), cor=T('c9c9cc'), metal=1, asp=.35, dens=.4); caixa((sx, 1.12, z0 + .042), (.058, .013, .013), 'liso', .004, R=rot(0, 0, .4), cor=T('c9c9cc'), metal=1, asp=.35, dens=.3)
    caixa((x0 + .11, 1.05, z0 + .11), (.21, .012, .21), 'liso', .003, cor=T('b9c6c4'), asp=.4, dens=.4)
    for i, (dx, dz, h, r, c) in enumerate(((.05, .05, .19, .030, 'd9a030'), (.12, .05, .17, .026, '6a3a8a'), (.05, .13, .06, .032, 'e9b0b8'))): torno([(0, 0), (r, 0), (r, h * .78), (r * .45, h * .88), (r * .45, h), (0, h)], 'liso', 14, (x0 + dx, 1.057, z0 + dz), cor=T(c), dens=.3)
    caixa((-1.65, .04, -3.715), (.90, .08, .07), 'azulejo', .004, cor=(.62, .40, .28)); caixa((-1.21, .04, -4.14), (.06, .08, .92), 'azulejo', .004, cor=(.62, .40, .28)) if False else None
    torno([(0, .001), (.05, .001), (.052, .003), (0, .004)], 'liso', 18, (-1.6, 0, -4.1), cor=T('9a9a9e'), metal=1, dens=.3)
    # cortina do chuveiro: corre num varão em z (x = -1.2)
    rolico((-1.2, 2.02, z0), (-1.2, 2.02, -3.68), .010, 'liso', 10, cor=T('c9c9cc'), metal=1, dens=.4); rolico((x0, 2.02, -3.68), (-1.19, 2.02, -3.68), .010, 'liso', 10, cor=T('c9c9cc'), metal=1, dens=.4)
    ondas((0, 0, 0), .90, 1.90, 'tecido', ry=-np.pi / 2, amp=.026, n=7., div=(70, 12), seed=2, cor=T('cfe0dc', .5), asp=.5, nome='cortina_banheiro', pivo=(-1.2, 2.015, z0 + .012))
    # toalha, roupa
    rolico((x0 + .055, 1.52, -2.52), (x0 + .055, 1.52, -2.12), .008, 'liso', 8, cor=T('c9c9cc'), metal=1, dens=.3); an = np.linspace(-1, 1, 24)
    grade(lambda a, b: np.stack([x0 + .055 + np.where(b < .5, -.012, .014) * np.minimum(1, np.abs(b - .5) * 14) + .006 * np.sin(a * 18 + b * 5), 1.53 - np.abs(b - .5) * (1.15 + .25 * (b > .5)), -2.49 + a * .34 + .008 * np.sin(b * 9)]), 'tecido', 24, 26, U=lambda a, b: (a * .8, b * 2.6), cor=T('b8483a', .5), dens=.8); q = F.PECAS[-1]; peca(q['v'] - q['n'] * .004, -q['n'], q['u'], q['t'][:, ::-1], 'tecido', cor=T('b8483a', .5), dens=.4)
    croche_oval((-.6, -3.62), .33, .24, [(.5, T('3a6a8a')), (.8, T('e6e0cc')), (1., T('3a6a8a'))], n=40); movel('wooden_bucket_01', -.28, 0, -2.25, .5, .62, tex=256, dens=.4)
    bate(-.80, -4.6, -.40, -3.92, .8)

def sofa():
    """sofá de três lugares com manta de crochê laranja"""
    n0 = len(F.PECAS); C, D = 2.06, .88; tec = T('5a4632', .5); caixa((0, .16, .44), (C - .04, .20, D - .10), 'tecido', .02, cor=tec)
    for s in (-1, 1):
        almofada((s * (C / 2 - .095), .34, .44), (.21, .56, D - .02), 'tecido', 7, 10, cor=tec, rugas=.003, seed=s + 3)
        for z in (.08, .78): torno([(0, 0), (.022, 0), (.028, .07), (0, .07)], 'madeira', 10, (s * (C / 2 - .12), 0, z), cor=VERNIZ, dens=.3)
    almofada((0, .52, .135), (C - .22, .74, .24), 'tecido', 8, 12, R=rot(0, -.12), cor=tec)
    for i in range(3): x = (i - 1) * .55; almofada((x, .355, .50), (.56, .20, .70), 'tecido', 6, 10, cor=tec, rugas=.004, seed=i); almofada((x, .62, .235), (.55, .46, .20), 'tecido', 5, 10, R=rot(0, -.20), cor=tec, rugas=.005, seed=i + 5)
    # a manta: perfil do encosto até a frente do assento
    pf = suaviza([(.86, .02), (.945, .10), (.955, .20), (.905, .32), (.80, .385), (.60, .465), (.52, .56), (.475, .70), (.462, .82), (.455, .885), (.30, .888), (.19, .860)][::-1] if False else [(.885, .045), (.915, .16), (.862, .30), (.745, .372), (.560, .405), (.480, .435), (.470, .500), (.465, .590)], 7)
    for tr in (([(.885, .02), (.72, .03), (.52, .060), (.40, .10)], .84), ): pass
    P1 = suaviza([(.60, .035), (.80, .040), (.895, .060), (.918, .115), (.915, .20), (.880, .30), (.700, .352), (.560, .385), (.470, .430), (.468, .60), (.465, .74), (.440, .838), (.375, .862), (.300, .868), (.24, .852)], 6) # (y, z): das costas, por cima do encosto, até a barra da frente
    ac = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P1, axis=0), axis=1))]; W = 1.62
    def manta(a, b): s = b * ac[-1]; y = np.interp(s, ac, P1[:, 0]); z = np.interp(s, ac, P1[:, 1]); x = (a - .5) * W; o = .007 * np.sin(x * 11.4 + 1.5) * np.clip((s - .5) * 3, 0, 1); bar = .010 * np.abs(np.sin(x * 28)) * (b > .985); return np.stack([x + .012 * np.sin(s * 5), y + .010 + o * .6 - bar, z + .012 + o * .4])
    grade(manta, 'croche', 60, 62, U=lambda a, b: (a * W / .56, b * ac[-1] / .56), cor=LARANJA, dens=1.1); q = F.PECAS[-1]; m = q['n'].mean(0)
    if m[1] < 0: vira(q)
    for i in range(54): x = (i / 53 - .5) * (W - .02); z = .880 + .004 * np.sin(i * 2.1); rolico((x, .312 - .010 * abs(np.sin(i)), z), (x + .004 * np.sin(i * 3.3), .225 - .012 * np.sin(i * 1.7), z + .004), .0042, 'tecido', 5, cor=T('e8772a', .5), dens=.25, tampas=False)
    almofada((-.66, .60, .42), (.42, .40, .13), 'chita', 3.0, 10, R=rot(.25, -.38, .12), rugas=.004, seed=3); almofada((.60, .585, .44), (.40, .38, .13), 'croche', 3.0, 10, R=rot(-.2, -.42, -.15), rugas=.004, seed=4, cor=T('e6dcc0'))
    return F.PECAS[n0:]

def tv(x, y, z, ry):
    """TV de tubo: o vidro acende (grupo 4)"""
    movel('Television_01', x, y, z, ry, tex=512); return rot(ry)

def geladeira(x, z, pp):
    """geladeira velha, cantos redondos, puxador cromado, ímãs e pinguim em cima"""
    w, d, h = .60, .56, 1.58; c = T('cfe0d6'); k = dict(cor=c, asp=.5); caixa((x, h / 2 + .06, z - .02), (w, h, d - .06), 'liso', .035, **k); f = z + d / 2 - .045
    for y0, y1 in ((.10, 1.13), (1.15, 1.61)): caixa((x, (y0 + y1) / 2, f), (w - .006, y1 - y0, .055), 'liso', .024, **k)
    for y in (.98, 1.29): tubo(suaviza([(x - w / 2 + .055, y - .09, f + .027), (x - w / 2 + .055, y - .07, f + .056), (x - w / 2 + .055, y + .07, f + .056), (x - w / 2 + .055, y + .09, f + .027)], 5), .0085, 'liso', 10, cor=T('d2d2d6'), metal=1, asp=.35, dens=.4)
    caixa((x + .02, 1.53, f + .029), (.16, .022, .006), 'liso', .002, cor=T('d2d2d6'), metal=1, asp=.4, dens=.3); caixa((x, .05, z - .02), (w - .05, .07, d - .12), 'liso', .004, cor=PRETO, dens=.3)
    r = np.random.default_rng(3)
    for i, (dx, y) in enumerate(((.02, 1.02), (.16, .95), (-.06, .86), (.14, 1.36))): papel(f'ima{i}', (x + dx, y, f + .029), .062, '+z', r.uniform(-.2, .2), pp, folga=.004)
    papel('bilhete1', (x + .10, .78, f + .028), .11, '+z', .08, pp, curva=.006); papel('jornal', (x + .01, .52, f + .028), .20, '+z', -.05, pp, curva=.006); papel('ima1', (x + .02, .625, f + .031), .05, '+z', .1, pp)
    # pinguim de geladeira
    px, py, pz = x + .10, h + .06, z + .06; torno(suaviza([(0, 0), (.044, .002), (.056, .02), (.060, .06), (.052, .105), (.036, .135), (.034, .155), (.036, .175), (.028, .198), (.012, .208), (0, .210)], 4), 'liso', 24, (px, py, pz), cor=T('16171a'), asp=.3, quinas=80, dens=.6); bola((px, py + .068, pz + .022), (.044, .058, .042), 'liso', 16, 12, cor=T('f0ede4'), asp=.3, dens=.4); torno([(.012, 0), (.007, .014), (0, .032)], 'liso', 10, (px, py + .172, pz + .030), R=rot(0, np.pi / 2), cor=T('e89a28'), asp=.3, dens=.2)
    for s in (-1, 1): bola((px + s * .020, py + .006, pz + .042), (.020, .008, .026), 'liso', 10, 6, cor=T('e89a28'), asp=.3, dens=.2); bola((px + s * .058, py + .088, pz + .004), (.010, .045, .024), 'liso', 10, 8, cor=T('16171a'), asp=.3, dens=.2); bola((px + s * .014, py + .186, pz + .029), (.0045, .0055, .003), 'liso', 8, 6, cor=T('f5f5f0'), asp=.3, dens=.1); bola((px + s * .0145, py + .186, pz + .0315), (.002, .0025, .0015), 'liso', 6, 5, cor=T('050505'), asp=.2, dens=.1)
    movel('wicker_basket_01', x - .10, h + .062, z - .02, .3, .75, tex=256, dens=.4); bate(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 1.7, True)

def filtro_barro(x, y, z):
    b = dict(cor=T('b8623a'), asp=2.6, dens=.8); torno(suaviza([(0, 0), (.105, 0), (.118, .012), (.128, .05), (.132, .13), (.126, .20), (.120, .215)], 4), 'liso', 34, (x, y, z), quinas=60, **b); torno([(.120, .215), (.132, .218), (.134, .230), (.126, .236)], 'liso', 34, (x, y, z), **b); torno(suaviza([(.126, .236), (.130, .27), (.131, .36), (.124, .42), (.118, .435)], 4), 'liso', 34, (x, y, z), quinas=60, **b); torno(suaviza([(.130, .435), (.128, .448), (.095, .470), (.045, .488), (.018, .492), (.020, .508), (.024, .520), (.014, .532), (0, .534)], 4), 'liso', 34, (x, y, z), quinas=60, **b)
    rolico((x, y + .045, z + .118), (x, y + .045, z + .162), .009, 'liso', 10, cor=T('2a4a9a'), asp=.5, dens=.3); rolico((x, y + .052, z + .158), (x, y + .018, z + .160), .008, 'liso', 10, cor=T('2a4a9a'), asp=.5, dens=.3); caixa((x, y + .066, z + .150), (.030, .010, .012), 'liso', .003, cor=T('2a4a9a'), dens=.2); papel('ima2', (x, y + .13, z + .130), .07, '+z', 0, None or PP[0])
PP = [None]

def botijao(x, z):
    """botijão de gás azul de 13 quilos, com registro e mangueira laranja"""
    b = dict(cor=T('4a6f96'), asp=1.25, dens=.8); torno([(.115, 0), (.140, 0), (.140, .035), (.128, .045)], 'liso', 30, (x, 0, z), **b); torno(suaviza([(0, .035), (.10, .040), (.155, .075), (.178, .13), (.180, .20), (.180, .28), (.172, .345), (.140, .395), (.075, .425), (0, .430)], 5), 'liso', 34, (x, 0, z), quinas=80, **b); torno([(.181, .222), (.1835, .226), (.1835, .234), (.181, .238)], 'liso', 34, (x, 0, z), **b)
    for a in range(3): # gola com três aberturas
        t0 = a * 2.094; grade(lambda s, t, t0=t0: np.stack([x + .098 * np.sin(t0 + s * 1.55), .395 + t * .105, z + .098 * np.cos(t0 + s * 1.55)]), 'liso', 10, 2, dens=.4, cor=T('4a6f96'), asp=1.25); q = F.PECAS[-1]; peca(q['v'] - q['n'] * .004, -q['n'], q['u'], q['t'][:, ::-1], 'liso', cor=T('4a6f96'), dens=.3)
    torno([(.093, .500), (.104, .500), (.104, .509), (.093, .509), (.093, .500)], 'liso', 30, (x, 0, z), **b); torno([(0, .42), (.022, .42), (.022, .45), (.012, .455), (.012, .475), (.024, .478), (.024, .492), (0, .495)], 'liso', 14, (x, 0, z), cor=T('b08a48'), metal=1, dens=.4); caixa((x + .025, .485, z + .01), (.05, .022, .026), 'liso', .004, cor=T('2a2b30'), dens=.3)
    fio([(x + .045, .485, z + .01), (x + .02, .56, z - .10), (x - .14, .60, z - .18), (x - .30, .62, z - .20), (x - .42, .66, z - .19)], .0075, T('d86a1a'), 8)

def cozinha(pp):
    PP[0] = pp; x0, z0 = SAL[0], SAL[2]
    # bancada da pia: armário, pedra, cuba e torneira
    a, b, zf, al = x0 + .02, -5.46, z0 + .54, .86; cx, w = (a + b) / 2, b - a; arm = T('e6ddc6'); caixa((cx, .45, z0 + .26), (w, .74, .50), 'pintada', .004, cor=arm); caixa((cx, .04, z0 + .24), (w - .04, .08, .44), 'concreto', 0, cor=T('3a3632', .35), dens=.4)
    for i in range(3):
        xc = a + w * (i + .5) / 3; caixa((xc, .45, z0 + .518), (w / 3 - .014, .70, .018), 'pintada', .005, cor=T('d9c79a') if i == 1 else arm, dens=.8); bola((xc + (w / 6 - .05) * (1 if i != 2 else -1), .66, z0 + .538), .013, 'liso', 10, 8, cor=T('c9c9cc'), metal=1, asp=.5, dens=.3)
    sx = -5.90; c0, c1, d0, d1 = sx - .22, sx + .22, z0 + .12, z0 + .44; pe = dict(cor=T('b9b2a6', .35), asp=.55)
    for (u0, u1, v0, v1) in ((a - .02, c0, z0, zf + .03), (c1, b + .02, z0, zf + .03), (c0, c1, z0, d0), (c0, c1, d1, zf + .03)): quad((u0, al, v1), (u1 - u0, 0, 0), (0, 0, v0 - v1), 'concreto', **pe)
    caixa((cx, al - .018, zf + .022), (w + .04, .036, .016), 'concreto', .004, **pe); caixa((b + .012, al - .018, z0 + .28), (.016, .036, .57), 'concreto', .004, **pe); ino = dict(cor=T('b9bcc0'), metal=1, asp=.75); an = lambda y, k: elipse(sx, y, (d0 + d1) / 2, .22 * k, .16 * k, 32, 7.); loft([an(al + .002, 1.03), an(al + .003, 1.), an(al - .01, .985), an(al - .15, .95), an(al - .17, .90), an(al - .172, .02)], 'liso', dens=1., **ino)
    q = F.PECAS[-1]; c = q['v'].mean(0); vira(q) if ((c - q['v'][100]) @ q['n'][100]) < 0 else None
    tubo(suaviza([(sx, al, z0 + .06), (sx, al + .16, z0 + .06), (sx, al + .23, z0 + .09), (sx, al + .24, z0 + .18), (sx, al + .19, z0 + .225)], 6), .0115, 'liso', 12, cor=T('c9c9cc'), metal=1, asp=.35, dens=.5); torno([(0, 0), (.024, 0), (.02, .02), (.012, .03)], 'liso', 14, (sx, al, z0 + .06), cor=T('c9c9cc'), metal=1, asp=.35, dens=.3); caixa((sx + .035, al + .055, z0 + .06), (.05, .012, .012), 'liso', .004, cor=T('c9c9cc'), metal=1, asp=.35, dens=.3)
    bate(a - .02, z0, b + .02, zf + .03, al); filtro_barro(x0 + .20, al, z0 + .25); movel('plastic_thermos', x0 + .44, al, z0 + .22, .5, tex=256, dens=.5); movel('tea_set_01', x0 + .52, al, z0 + .38, .3, .62, tex=256, so=['cup_small_0', 'saucer_circ'], dens=.4) if False else None
    for i, (dx, dz, c) in enumerate(((.60, .16, 'c8c4b4'), (.60, .30, '6f9a86'), (.71, .20, 'c8823a'))): torno([(0, .003), (.030, 0), (.036, .012), (.039, .075), (.036, .075), (.033, .012), (0, .010)], 'liso', 18, (x0 + dx, al, z0 + dz), cor=T(c), asp=.4, dens=.4)
    # escorredor com pratos
    ex = -5.565
    for i in range(6): torno([(0, .004), (.055, .002), (.095, .016), (.097, .020), (.055, .008), (0, .009)], 'liso', 26, (ex - .06 + i * .024, al + .115, z0 + .25), R=rot(0, 0, np.pi / 2 - .15), cor=T(['ece8dc', 'ece8dc', 'a8c4d0', 'ece8dc', 'e8d8a0', 'ece8dc'][i]), asp=.4, dens=.3)
    for z in (.14, .36): rolico((ex - .10, al + .03, z0 + z), (ex + .10, al + .03, z0 + z), .004, 'liso', 6, cor=T('c9c9cc'), metal=1, dens=.2)
    movel('all_purpose_cleaner', sx + .27, al, z0 + .09, .2, .72, tex=256, dens=.4) if False else None
    # fogão, panela de pressão, chaleira e botijão
    fx, fz = -5.10, z0 + .345; movel('electric_stove', fx, 0, fz, 0, tex=512); bate(fx - .26, z0, fx + .26, fz + .32, .87); mt = dict(cor=T('b4b6ba'), metal=1, asp=.8, dens=.6); y = .835
    torno(suaviza([(0, 0), (.098, 0), (.106, .012), (.108, .10), (.110, .112)], 4), 'liso', 28, (fx - .11, y, fz - .10), quinas=60, **mt); torno(suaviza([(.112, .112), (.112, .122), (.095, .142), (.04, .154), (0, .156)], 4), 'liso', 28, (fx - .11, y, fz - .10), quinas=60, **mt); torno([(0, 0), (.011, 0), (.013, .012), (.013, .030), (0, .034)], 'liso', 12, (fx - .11, y + .155, fz - .10), cor=PRETO, dens=.3); caixa((fx - .11, y + .118, fz + .075), (.026, .020, .15), 'liso', .006, cor=PRETO, dens=.4); caixa((fx - .11, y + .118, fz - .225), (.030, .018, .05), 'liso', .006, cor=PRETO, dens=.3)
    movel('pot_enamel_01', fx + .12, y, fz - .08, .7, .95, tex=256, dens=.5); movel('brass_pan_01', fx + .11, y, fz + .12, 2.4, .72, tex=256, dens=.4); botijao(-4.60, z0 + .24); bate(-4.79, z0, -4.41, z0 + .43, .52)
    grade(lambda s, t: np.stack([fx - .13 + s * .24 + .004 * np.sin(t * 7), .76 - t * .36, fz + .325 + .008 * np.sin(s * 15 + t * 2)]), 'tecido', 14, 6, U=lambda s, t: (s * .5, t * .8), cor=T('e6dfca', .5), dens=.5); q = F.PECAS[-1]; (q['n'].mean(0)[2] < 0) and vira(q)
    geladeira(-3.93, z0 + .31, pp)
    # mesa com toalha de chita, bancos, cadeira de plástico, fruteira
    tx, tz, tw, td, ty = -3.90, -2.98, .80, 1.18, .765; ver = dict(cor=T('5a3218', .30))
    for sx2 in (-1, 1):
        for sz in (-1, 1): caixa((tx + sx2 * (tw / 2 - .06), ty / 2, tz + sz * (td / 2 - .06)), (.055, ty, .055), 'madeira', .006, gira=True, **ver)
    for s in (-1, 1): caixa((tx + s * (tw / 2 - .05), ty - .075, tz), (.022, .09, td - .16), 'madeira', .003, **ver); caixa((tx, ty - .075, tz + s * (td / 2 - .05)), (tw - .16, .09, .022), 'madeira', .003, **ver)
    caixa((tx, ty - .014, tz), (tw, .026, td), 'madeira', .006, **ver); A, B2, Q = tw / 2 + .012, td / 2 + .012, .20
    def toalha(a, b): # quadrado de pano: o que passa da mesa cai
        u, v = (a - .5) * 2 * (A + Q), (b - .5) * 2 * (B2 + Q); ax, bz = np.clip(np.abs(u) - A, 0, None), np.clip(np.abs(v) - B2, 0, None); q = np.maximum(ax, bz); an = np.arctan2(v / B2, u / A); o = .020 * np.sin(an * 14 + np.sin(an * 3)) * np.clip(q / Q, 0, 1); x = np.sign(u) * (np.minimum(np.abs(u), A) + np.where(ax > 0, .010, 0) * np.clip(ax * 20, 0, 1) + o * (ax >= bz) * (ax > 0)); z = np.sign(v) * (np.minimum(np.abs(v), B2) + np.where(bz > 0, .010, 0) * np.clip(bz * 20, 0, 1) + o * (bz > ax) * (bz > 0)); return np.stack([tx + x, ty + .003 - np.sqrt(q * q + 1e-9) * .985, tz + z])
    grade(toalha, 'chita', 48, 60, U=lambda a, b: (a * 1.3, b * 1.75), dens=.8); q = F.PECAS[-1]; (q['n'][len(q['n']) // 2][1] < 0) and vira(q); bate(tx - tw / 2, tz - td / 2, tx + tw / 2, tz + td / 2, ty)
    croche_oval((tx, tz), .22, .22, [(.55, T('f3eee0')), (1., T('efe6d0'))], y=ty + .008, n=40); torno([(0, .004), (.07, .002), (.13, .022), (.135, .028), (.07, .010), (0, .011)], 'liso', 30, (tx, ty + .010, tz), cor=T('a8c4d0'), asp=.35, dens=.5); movel('bananas', tx + .01, ty + .025, tz, .9, .62, tex=256, so=['bunch'], dens=.4); torno([(0, .003), (.030, 0), (.036, .012), (.039, .075), (.036, .075), (.033, .012), (0, .010)], 'liso', 18, (tx - .22, ty + .006, tz + .30), cor=T('a8c4d0'), asp=.4, dens=.4)
    movel('painted_wooden_stool', -4.62, 0, -3.30, .3, .82, tex=512, dens=.6); movel('plastic_monobloc_chair_01', -4.72, 0, -2.66, np.pi / 2 + .25, tex=512, dens=.7); bate(-4.80, -3.50, -4.44, -3.12, .47); bate(-4.98, -2.92, -4.46, -2.40, .5)
    # paneleiro na parede oeste
    movel('painted_wooden_cabinet', x0 + .29, 0, -3.02, np.pi / 2, tex=512); bate(x0, -3.62, x0 + .60, -2.42, 1.18); movel('vintage_microwave', x0 + .30, 1.18, -3.20, np.pi / 2, .50, tex=512, dens=.5); movel('potted_plant_04', x0 + .28, 1.18, -2.62, .4, 1.05, tex=256, dens=.4); papel('folhinha', (x0, 1.86, -2.98), .27, '+x', .02, pp, curva=.012)

def ventilador_pe(x, z, ry):
    n0 = len(F.PECAS); c = T('dcd8ca'); torno([(0, 0), (.17, 0), (.175, .012), (.12, .028), (.03, .045), (.016, .05)], 'liso', 28, cor=c, dens=.5); rolico((0, .04, 0), (0, 1.02, 0), .014, 'liso', 10, cor=T('c9c9cc'), metal=1, dens=.4); torno([(0, -.09), (.045, -.085), (.058, -.03), (.058, .05), (.035, .08), (0, .085)], 'liso', 20, (0, 1.06, -.03), R=rot(0, np.pi / 2), cor=c, dens=.4)
    for z2, r in ((.085, .205), (.165, .205)): tubo([(r * np.cos(t), 1.06 + r * np.sin(t), z2) for t in np.linspace(0, 2 * np.pi, 29)], .0035, 'liso', 5, tampas=False, cor=c, dens=.3)
    for i in range(30):
        t = i / 30 * 2 * np.pi; k, s = np.cos(t), np.sin(t); tubo([(.035 * k, 1.06 + .035 * s, .185), (.12 * k, 1.06 + .12 * s, .183), (.205 * k, 1.06 + .205 * s, .165)], .0014, 'liso', 3, tampas=False, cor=c, dens=.15); tubo([(.05 * k, 1.06 + .05 * s, .055), (.205 * k, 1.06 + .205 * s, .085)], .0014, 'liso', 3, tampas=False, cor=c, dens=.15)
    torno([(0, .17), (.034, .172), (.036, .186), (0, .190)], 'liso', 18, (0, 1.06, 0), R=rot(0, np.pi / 2), cor=T('2a62a8'), dens=.3)
    for i in range(4): t = i * np.pi / 2 + .3; grade(lambda a, b, t=t: np.stack([(.03 + .155 * b) * np.cos(t + (a - .5) * (1.05 - .2 * b)), 1.06 + (.03 + .155 * b) * np.sin(t + (a - .5) * (1.05 - .2 * b)), .125 + (a - .5) * .045]), 'liso', 6, 5, cor=T('6a9ac8'), asp=.5, dens=.3); q = F.PECAS[-1]; peca(q['v'], -q['n'], q['u'], q['t'][:, ::-1], 'liso', cor=T('6a9ac8'), dens=.2)
    for p in F.PECAS[n0:]: mexe(p, (x, 0, z), rot(ry))

def sala(pp):
    x0, x1, z0, z1 = SAL; vaos = {'l': [ARCO], 's': [FRENTE, JS], 'n': [JC]}; ZM = -2.05
    # cozinha com azulejo até 1,55; sala com barrado azul
    azu = [(0, 1.54, 'azulejo', (1.16, 1.0, .92)), (1.54, H, 'reboco', CREME)]; bar = [(0, .98, 'reboco', AZUL, .5), (.98, 1.015, 'liso', T('3f6478')), (1.015, H, 'reboco', CREME)]
    parede((x0, z0), (x1, z0), azu, [JC]); parede((x1, z0), (x1, ZM), azu); parede((x1, ZM), (x1, z1), bar, [ARCO]); parede((x1, z1), (x0, z1), bar, [FRENTE, JS]); parede((x0, z1), (x0, ZM), bar); parede((x0, ZM), (x0, z0), azu)
    chao(SAL, 'piso', 0, cor=T('d8c9ae', .55), div=(4, 8)); chao(SAL, 'forro', H, cor=T('8a5a34'), teto=True, asp=.6, div=(4, 8)); rodape((x0, x1, ZM, z1), {'l': [ARCO], 's': [FRENTE], 'n': [(x0, x1, 0, 0)]}, MARROM)
    # mureta entre a cozinha e a sala
    mx = -5.42; caixa(((x0 + mx) / 2, .50, ZM), (mx - x0, 1.0, .14), 'reboco', .004, cor=CREME, faces=None); caixa(((x0 + mx) / 2 + .02, 1.018, ZM), (mx - x0 + .05, .036, .24), 'concreto', .006, cor=T('b9b2a6', .35), asp=.5); bate(x0, ZM - .07, mx, ZM + .07, 1.03); movel('potted_plant_02', x0 + .32, 1.036, ZM, .4, .42, tex=512, dens=.4); movel('concrete_cat_statue', -5.58, 1.036, ZM, .7, .9, tex=256, dens=.5)
    batente('z', z1, z1 + ESP, FRENTE[0], FRENTE[1], FRENTE[3], T('c9b79a'), zonas=(None, 'fora')); folha_porta('porta_frente', (-4.724, 0, 1.87), .848, 2.022, 'madeira', VERNIZ, [(.16, .82), (.96, 1.42), (1.52, 1.90)], ry0=np.pi / 2, maca='bola', ferro=T('b08a48'))
    vao_reboco('z', z1, z1 + ESP, *JS, CREME); caixa((-6.35, JS[2] - .012, z1 + .05), (.92, .034, ESP + .10), 'concreto', .006, cor=T('8d867a', .35), asp=.55); janela_ferro(*JS, z1 + .075, 1, T('b9c4c0')); vao_reboco('z', z0 - ESP, z0, *JC, CREME); caixa((-6.16, JC[2] - .012, z0 - .05), (1.0, .034, ESP + .10), 'concreto', .006, cor=T('8d867a', .35), asp=.55); janela_ferro(*JC, z0 - .075, -1, T('b9c4c0'))
    rolico((-6.95, 2.12, z1 - .07), (-5.80, 2.12, z1 - .07), .010, 'liso', 10, cor=T('6a4a30'), dens=.4); ondas((-6.93, 2.108, z1 - .072), .30, 1.42, 'croche', amp=.026, n=4., div=(40, 8), seed=5, cor=T('efe6cf'), dens=.7); ondas((-6.02, 2.108, z1 - .072), .26, 1.42, 'croche', amp=.026, n=3.6, div=(40, 8), seed=6, cor=T('efe6cf'), dens=.7)
    rolico((-6.68, 2.13, z0 + .05), (-5.64, 2.13, z0 + .05), .006, 'liso', 8, cor=T('c9c9cc'), metal=1, dens=.3); ondas((-6.66, 2.125, z0 + .052), 1.0, .40, 'chita', amp=.016, n=9., div=(80, 5), seed=7, dens=.7)
    lampada_pendurada(-5.3, -1.2, luz=3); tomada((x1, 1.15, .24), '-x', botao=True); tomada((x1, .32, 1.62), '-x', 2); tomada((x0, .32, .95), '+x')
    # sofá na parede oeste, quadros em cima
    R = rot(np.pi / 2)
    for p in sofa(): mexe(p, (x0 + .02, 0, -.42), R)
    bate(x0, -1.46, x0 + .92, .62, .80); quadro('paisagem', (x0, 1.70, -.42), .74, '+x', pp, gira=.015); quadro('familia', (x0, 1.62, .42), .26, '+x', pp, gira=-.04, mold=T('b08a48')); quadro('familia', (x0, 1.66, -1.24), .24, '+x', pp, gira=.03, mold=T('2a1a10', .30))
    ventilador_pe(x0 + .30, -1.72, np.pi / 2 - .5); movel('ArmChair_01', x0 + .56, 0, 1.16, 2.0, tex=512); bate(x0 + .10, .76, x0 + 1.02, 1.62, .55)
    croche_oval((-5.25, -.42), .72, 1.02, [(.24, T('2f6a5a')), (.42, T('ead9b0')), (.60, T('c8482a')), (.78, T('ead9b0')), (1., T('2f6a5a'))])
    movel('CoffeeTable_01', -5.35, .006, -.42, np.pi / 2, .60, tex=512, dens=.7); bate(-5.64, -.88, -5.06, .04, .32); croche_oval((-5.35, -.42), .13, .22, [(.6, T('f3eee0')), (1., T('efe6d0'))], y=.322, n=32); torno([(0, .004), (.045, 0), (.052, .008), (.055, .028), (.048, .028), (.044, .010), (0, .010)], 'liso', 20, (-5.30, .324, -.20), cor=T('6a3a1a'), asp=.15, dens=.4); caixa((-5.40, .334, -.66), (.045, .018, .17), 'liso', .004, R=rot(.4), cor=PRETO, dens=.4)
    # rack com a TV de tubo
    rz, rx = .98, x1 - .22; mog = T('6a3a22', .30)
    caixa((rx, .50, rz), (.42, .028, 1.22), 'madeira', .004, cor=mog); caixa((rx, .27, rz), (.40, .020, 1.18), 'madeira', .003, cor=mog); caixa((rx, .045, rz), (.40, .020, 1.18), 'madeira', .003, cor=mog)
    for s in (-1, 0, 1): caixa((rx, .25, rz + s * .59), (.41, .50, .020), 'madeira', .003, cor=mog, gira=True)
    caixa((x1 - .02, .27, rz), (.012, .46, 1.18), 'madeira', 0, cor=mog, dens=.5); bate(rx - .21, rz - .61, x1, rz + .61, .52); tv(rx - .01, .514, rz - .04, -np.pi / 2)
    caixa((rx - .02, .312, rz - .30), (.26, .055, .34), 'liso', .006, cor=T('26272b'), asp=.7, dens=.4); caixa((rx - .151, .315, rz - .36), (.003, .016, .10), 'liso', 0, cor=T('0a0a0c'), asp=.2, dens=.2); bola((rx - .151, .312, rz - .21), .004, 'liso', 8, 6, cor=T('ff4a2a'), luz=7, sombra=False, dens=.1); movel('gamepad', rx - .14, .056, rz - .32, .4, .42, tex=256, dens=.3); u0, v0, u1, v1 = pp['livros']; quad((rx - .12, .282, rz + .08), (0, 0, .46), (0, .17, 0), 'papeis', uv=(u0, v1, u1, v0)); vira(F.PECAS[-1]); caixa((rx + .0, .366, rz + .31), (.235, .168, .458), 'papeis', 0, faces=['+y', '+z', '-z'], cor=T('d9cfb8', .7), dens=.3)
    croche_oval((rx + .02, rz - .04), .17, .24, [(.6, T('f3eee0')), (1., T('efe6d0'))], y=.982, n=36); movel('horse_statue_01', rx + .02, .986, rz - .12, -1.9, 1.05, tex=256, dens=.6); movel('standing_picture_frame_01', rx + .03, .984, rz + .10, np.pi + .3, .75, tex=256, dens=.5)
    for s in (-1, 1): rolico((rx + .06, .97, rz - .04 + s * .02), (rx + .02, 1.42, rz - .04 + s * .30), .0028, 'liso', 5, cor=T('c9c9cc'), metal=1, dens=.3) # antena
    bola((rx + .02, 1.42, rz + .26), .012, 'reboco', 8, 6, cor=T('e2e2e2'), dens=.2); bola((rx + .02, 1.42, rz - .34), .012, 'reboco', 8, 6, cor=T('e2e2e2'), dens=.2) # palha de aço na antena
    fio([(rx + .1, .60, rz), (x1 - .03, .30, rz + .30), (x1 - .02, .10, rz + .60), (x1 - .02, .32, 1.62)], .004)
    movel('standing_picture_frame_01', rx - .04, .514, rz + .46, -np.pi / 2 - .2, .9, tex=256, dens=.5) if False else None
    croche_oval((-5.15, 1.45), .40, .26, [(.5, T('9a3a2a')), (.8, T('e6d9b8')), (1., T('9a3a2a'))], n=40)
    cozinha(pp)

def pizza(pp):
    k = dict(nome='pizza', pivo=(0, 0, 0)); papelao = T('b98a5a', .35); caixa((0, .0225, 0), (.36, .043, .36), 'concreto', .003, cor=papelao, asp=1.4, **k); papel('pizza', (0, .0445, 0), .355, '+y', 0, pp, folga=.0008, **k)

def montar(pp):
    zona('casa'); corredor(pp); banheiro(pp); sala(pp); pizza(pp)
