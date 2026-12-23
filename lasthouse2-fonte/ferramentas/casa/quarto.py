"""O quarto do Pablo: quarto simples de casa de roça com um canto de streamer."""
import numpy as np
from formas import *
import formas as F
Q = (-2.1, 2.1, -1.8, 1.8); PORTA = (-.35, .55, 0., 2.05); JAN = (.55, 1.75, .95, 2.1); ESP = .14; MX = -.35; TAMPO = .787; TELA = (-.35, 1.105, -1.2845, .7, .394)
BRANCO = T('e9e4d8'); GELO = T('dcd5c6'); MARROM = T('4a2c1c'); PRETO = T('17171a'); GRAFITE = T('2b2c30')

def tomada(c, normal, furos=1, botao=False):
    R = {'+z': 0, '-z': np.pi, '+x': np.pi / 2, '-x': -np.pi / 2}[normal]; Rm = rot(R); g = lambda *p: tuple(np.asarray(c) + Rm @ np.array(p)); caixa(g(0, 0, .005), (.075, .115, .010), 'liso', .003, R=Rm, cor=T('e6e0cd'), asp=.6, dens=.6)
    if botao: caixa(g(0, 0, .0125), (.024, .040, .008), 'liso', .002, R=Rm @ rot(0, .12), cor=T('d9d2ba'), asp=.5, dens=.6)
    else:
        for y in ([0] if furos == 1 else [-.022, .022]):
            for x in (-.0095, .0095): rolico(g(x, y, .009), g(x, y, .0103), .0024, 'liso', 6, cor=(.01, .01, .01), dens=.2)

def batente(eixo, c0, c1, w0, w1, alt, cor, lados=('a', 'b'), piso=True, zonas=(None, None)):
    """marco da porta: três tábuas na espessura da parede e guarnição dos dois lados. eixo = 'x': parede com espessura em x (de c0 a c1), vão em z"""
    P = (lambda a, y, w: (a, y, w)) if eixo == 'x' else (lambda a, y, w: (w, y, a)); m = (c0 + c1) / 2; e = c1 - c0
    caixa(P(m, alt / 2, w0 + .012), P(e + .012, alt, .024), 'pintada', .003, cor=cor); caixa(P(m, alt / 2, w1 - .012), P(e + .012, alt, .024), 'pintada', .003, cor=cor); caixa(P(m, alt - .012, (w0 + w1) / 2), P(e + .012, .024, w1 - w0 - .048), 'pintada', .003, cor=cor)
    for q, (c, s) in enumerate(((c0, -1), (c1, 1))):
        if 'ab'[q] not in lados: continue
        a = c + s * .008; z = dict(zona=zonas[q]) if zonas[q] else {}
        caixa(P(a, (alt + .065) / 2, w0 - .030), P(.016, alt + .065, .066), 'pintada', .004, cor=cor, **z); caixa(P(a, (alt + .065) / 2, w1 + .030), P(.016, alt + .065, .066), 'pintada', .004, cor=cor, **z); caixa(P(a, alt + .032, (w0 + w1) / 2), P(.016, .066, w1 - w0 - .006), 'pintada', .004, cor=cor, **z)
    if piso: caixa(P(m, .004, (w0 + w1) / 2), P(e, .012, w1 - w0 - .05), 'concreto', .002, cor=T('4a4742', .35), asp=.5)

def folha_porta(nome, pivo, larg, alt, tex, cor, almofadas, ry0=0., maca='bola', ferro=T('8f8f92'), dir=-1, zona=None):
    """folha que vai do pivô para -z; a frente (lado de quem está fora do cômodo) é +x"""
    k = dict(nome=nome, pivo=pivo, zona=zona or F.ZONA[0]); n0 = len(F.PECAS); g = lambda x, y, z: (x, y, dir * z)
    caixa(g(0, alt / 2 + .006, larg / 2), (.036, alt - .012, larg), tex, .003, cor=cor, gira=True, **k)
    for y0, y1 in almofadas:
        for s in (-1, 1):
            for z0, z1 in ((.10, larg - .10),) if larg < .72 else ((.10, larg / 2 - .035), (larg / 2 + .035, larg - .10)):
                w, h, yc, zc = z1 - z0, y1 - y0, (y0 + y1) / 2, (z0 + z1) / 2
                for q in (-1, 1): caixa(g(s * .020, yc + q * h / 2, zc), (.010, .022, w + .02), tex, .004, cor=cor, **k); caixa(g(s * .020, yc, zc + q * w / 2), (.010, h, .022), tex, .004, cor=cor, gira=True, **k)
                caixa(g(s * .0185, yc, zc), (.004, h - .07, w - .07), tex, .0018, cor=cor, gira=True, **k)
    zm = larg - .065
    for s in (-1, 1):
        caixa(g(s * .0205, 1.0, zm), (.005, .19, .040), 'liso', .002, cor=ferro, metal=1, asp=.7, dens=.5, **k); rolico(g(s * .02, 1.02, zm), g(s * .062, 1.02, zm), .0075, 'liso', 10, cor=ferro, metal=1, asp=.6, dens=.4, **k)
        if maca == 'bola': bola(g(s * .072, 1.02, zm), (.020, .025, .025), 'liso', 16, 10, cor=ferro, metal=1, asp=.5, dens=.4, **k)
        else: tubo(suaviza([g(s * .060, 1.02, zm), g(s * .064, 1.021, zm - .03), g(s * .062, 1.018, zm - .115)], 5), [.0095] * 10 + [.007], 'liso', 10, cor=ferro, metal=1, asp=.5, dens=.4, **k)
        rolico(g(s * .0225, .955, zm), g(s * .0245, .955, zm), .0055, 'liso', 10, cor=(.01, .01, .01), dens=.2, **k)
    for y in (.22, alt / 2, alt - .22): rolico(g(.012, y - .045, -.004), g(.012, y + .045, -.004), .0075, 'liso', 8, cor=ferro, metal=1, asp=.9, dens=.3, **k)
    for p in F.PECAS[n0:]: p['ry'] = ry0

def janela_ferro(x0, x1, y0, y1, z, fora, cor, grade=True):
    """janela de correr de ferro, com grade de losangos por fora. z = meio da parede; fora = +1 se a rua é +z"""
    cx, cy, w, h = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0; q = lambda x, y, dz, m, **k: caixa((x, y, z + dz), m, 'liso', .003, cor=cor, asp=1.1, **k)
    for y in (y0 + .018, y1 - .018): q(cx, y, 0, (w, .036, .075))
    for x in (x0 + .018, x1 - .018): q(x, cy, 0, (.036, h, .075))
    ym = y0 + h * .70; q(cx, ym, 0, (w - .07, .030, .055)) # bandeira
    for x, dz in ((x0 + .036 + .012, -.012), (cx, -.012), (cx + .02, .012), (x1 - .048, .012)): q(x, (y0 + ym) / 2, dz, (.026, ym - y0 - .05, .020))
    for x in (x0 + w / 3, x0 + 2 * w / 3): q(x, (ym + y1) / 2, 0, (.018, y1 - ym - .05, .020))
    for y in (y0 + .30, y0 + .56):
        if y < ym - .1: q((x0 + cx) / 2, y, -.012, (w / 2 - .06, .014, .014)); q((x1 + cx) / 2, y, .012, (w / 2 - .06, .014, .014))
    if grade:
        n = max(6, int(w / .125)); g = z + fora * .078
        for i in range(n + 1): x = x0 + .02 + (w - .04) * i / n; rolico((x, y0 - .02, g), (x, y1 + .02, g), .0065, 'liso', 6, cor=T('2a2523'), asp=1.3, dens=.5)
        for y in (y0 + .05, cy, y1 - .05): caixa((cx, y, g), (w + .06, .022, .006), 'liso', .001, cor=T('2a2523'), asp=1.3, dens=.5)

def lampada_pendurada(x, z, teto=H, fio_=.18, luz=1):
    torno([(0, 0), (.042, 0), (.045, .006), (.040, .018), (.012, .026), (0, .026)], 'liso', 18, (x, teto - .026, z), cor=T('ddd6c2'), dens=.4); rolico((x, teto - .026, z), (x, teto - fio_, z), .003, 'liso', 5, cor=T('d8d2c0'), dens=.3)
    torno([(0, 0), (.0175, 0), (.0185, .004), (.0185, .036), (.010, .046), (0, .046)], 'liso', 16, (x, teto - fio_ - .044, z), cor=T('1c1a18'), dens=.4)
    torno([(0, 0), (.012, .001), (.022, .007), (.0285, .018), (.030, .030), (.027, .043), (.020, .056), (.0145, .068), (.0135, .078), (0, .078)], 'liso', 18, (x, teto - fio_ - .118, z), cor=T('fff3d8'), luz=luz, dens=.4, sombra=False, quinas=60)

def croche_oval(c, rx, rz, cores, y=.006, n=64, tex='croche', zona=None):
    """tapete de crochê em anéis"""
    r0 = 0.
    for i, (r1, cor) in enumerate(cores):
        def P(a, b, r0=r0, r1=r1, i=i): r = r0 + (r1 - r0) * b; t = a * 2 * np.pi; o = 1 + .012 * np.sin(t * 24) * (i == len(cores) - 1) * b; w = .002 * np.sin(t * 5 + r * 9) + .0015 * np.sin(t * 11 + 1); return np.stack([c[0] + rx * r * o * np.sin(t), y + w + .0025 * (i % 2) - .004 * (b > .99) * (i == len(cores) - 1), c[1] + rz * r * o * np.cos(t)])
        e = CAMADAS[tex][1]; grade(P, tex, n, 3 if r0 else 4, U=lambda a, b, r0=r0, r1=r1: (np.sin(a * 2 * np.pi) * rx * (r0 + (r1 - r0) * b) / e, np.cos(a * 2 * np.pi) * rz * (r0 + (r1 - r0) * b) / e), fecha=False, cor=cor, dens=.8, **(dict(zona=zona) if zona else {})); r0 = r1

def lata(x, y, z, pp, gira=0., deitada=False):
    p0 = len(F.PECAS); torno([(0, .004), (.022, .004), (.0255, 0), (.030, .008), (.0325, .016)], 'liso', 18, cor=T('b9bcc2'), metal=1, asp=.6, dens=.4); torno([(.0325, .016), (.0325, .142)], 'papeis', 20, vu=pp['lata'], cor=(1, 1, 1), asp=.5, dens=.5); torno([(.0325, .142), (.029, .152), (.0265, .158), (.0255, .154), (0, .153)], 'liso', 18, cor=T('b9bcc2'), metal=1, asp=.6, dens=.4)
    R = rot(gira) @ rot(0, 0, np.pi / 2) if deitada else rot(gira)
    for p in F.PECAS[p0:]: mexe(p, (x, y + (.0325 if deitada else 0), z), R)

def montar(pp):
    zona('quarto'); x0, x1, z0, z1 = Q
    # ---------- casca ----------
    par = [(0, H, 'reboco', BRANCO)]; vaos = {'s': [JAN], 'o': [PORTA]}
    comodo(Q, par, vaos); chao(Q, 'piso', 0, cor=T('d8c9ae', .55), div=(6, 6)); chao(Q, 'forro', H, cor=T('d9d6cc'), teto=True, div=(4, 4))
    rodape(Q, vaos, MARROM)
    # roda-forro (meia-cana de madeira no teto)
    for a, b, m in ((0, z0 + .012, (x1 - x0, .035, .024)), (0, z1 - .012, (x1 - x0, .035, .024))): caixa((a, H - .0175, b), m, 'pintada', .006, cor=GELO, dens=.6)
    for a in (x0 + .012, x1 - .012): caixa((a, H - .0175, 0), (.024, .035, z1 - z0 - .048), 'pintada', .006, cor=GELO, dens=.6)
    batente('x', x0 - ESP, x0, PORTA[0], PORTA[1], PORTA[3], T('ded7c6'), zonas=('casa', None))
    folha_porta('porta_quarto', (-2.13, 0, .526), .848, 2.022, 'pintada', T('e2dbca'), [(.16, .86), (1.08, 1.88)], maca='alavanca')
    # janela: vão, peitoril, ferro e grade
    a, b, c, d = JAN
    for o, u, v in (((a, c, z1), (0, 0, ESP), (0, d - c, 0)), ((b, c, z1 + ESP), (0, 0, -ESP), (0, d - c, 0)), ((a, d, z1), (b - a, 0, 0), (0, 0, ESP))): q = quad(o, u, v, 'reboco', cor=BRANCO); m = (q['v'].mean(0) - np.array([(a + b) / 2, (c + d) / 2, z1 + ESP / 2])); (q['n'].mean(0) @ m > 0) and vira(q)
    caixa(((a + b) / 2, c - .012, z1 + .02), (b - a + .12, .034, ESP + .10), 'concreto', .006, cor=T('8d867a', .35), asp=.55); janela_ferro(a, b, c, d, z1 + .075, 1, T('c9c3b2'))
    rolico((a - .32, d + .13, z1 - .075), (b + .34, d + .13, z1 - .075), .011, 'liso', 10, cor=T('6a4a30'), dens=.5)
    for x in (a - .33, b + .35): bola((x, d + .13, z1 - .075), .021, 'liso', 12, 8, cor=T('6a4a30'), dens=.4)
    for x in (a - .27, b + .29): caixa((x, d + .13, z1 - .035), (.02, .03, .07), 'liso', .003, cor=T('6a4a30'), dens=.4)
    ondas((a - .30, d + .118, z1 - .078), .36, d + .118 - .50, 'chita', amp=.036, n=4.6, div=(44, 9), seed=3, dens=.7); ondas((b - .04, d + .118, z1 - .078), .34, d + .118 - .50, 'chita', amp=.036, n=4.4, div=(44, 9), seed=8, dens=.7)
    tomada((x0, 1.15, PORTA[0] - .14), '+x', botao=True); tomada((MX + .84, .32, z0), '+z', 2); tomada((x1, .32, .62), '-x')
    caixa((MX + .84, 1.42, z0 + .008), (.022, 2.08, .014), 'liso', .003, cor=T('e2dccb'), dens=.4) # canaleta do fio
    caixa((x0 + .008, 1.90, PORTA[0] - .14), (.014, 1.40, .022), 'liso', .003, cor=T('e2dccb'), dens=.4)
    # ---------- mesa do PC ----------
    mz = z0 + .48; movel('metal_office_desk', MX, 0, mz, tex=1024); bate(MX - 1.0, z0, MX + 1.0, mz + .48, TAMPO)
    X, Y, Z, W, A = TELA
    caixa((X, Y - .004, Z - .0135), (W + .022, A + .024, .026), 'liso', .005, cor=PRETO, asp=.9, dens=.8, nome=None); caixa((X, Y, Z - .045), (W * .82, A * .72, .045), 'liso', .016, cor=PRETO, asp=1.1); caixa((X, TAMPO + .14, Z - .070), (.055, .25, .026), 'liso', .006, cor=PRETO); caixa((X, TAMPO + .007, Z - .05), (.27, .014, .19), 'liso', .005, cor=PRETO, asp=.8)
    papel('bilhete0', (X + W / 2 - .02, Y - A / 2 - .028, Z + .001), .052, '+z', .08, pp, curva=.004); papel('bilhete2', (X - W / 2 + .03, Y - A / 2 - .026, Z + .001), .048, '+z', -.06, pp, curva=.004)
    # webcam
    wx, wy, wz = -.35, 1.334, -1.276; caixa((wx, wy, wz), (.095, .030, .030), 'liso', .010, cor=PRETO, asp=.8, dens=.5); torno([(0, 0), (.0115, 0), (.0115, .004), (.0085, .0045), (.0075, .002), (0, .0035)], 'liso', 18, (wx, wy, wz + .015), R=rot(0, np.pi / 2), cor=T('0a0c12'), asp=.2, dens=.3); caixa((wx, wy - .019, wz - .006), (.034, .010, .046), 'liso', .002, cor=PRETO, dens=.3)
    # teclado
    kz = mz + .31; caixa((MX, TAMPO + .011, kz), (.445, .022, .148), 'liso', .005, cor=PRETO, asp=.9); r = np.random.default_rng(4)
    larg = [[1] * 13 + [2.0], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25], [2.25] + [1] * 10 + [2.75], [1.25] * 3 + [6.25] + [1.25] * 4]
    for l, fila in enumerate(larg):
        u = 0.
        for w in fila:
            cx = MX - .213 + (u + w / 2) * .0284; cz = kz - .054 + l * .0270; u += w; v = r.uniform(-.006, .006); caixa((cx, TAMPO + .0265 + (l - 2) * -.0008, cz), (w * .0284 - .0040, .010, .0232), 'liso', .0022, cor=T('2e3036') if (w < 1.3 or l == 4) else T('8c2140') if l == 2 and w > 2 else T('24252a'), asp=.8 + v * 9, dens=.35)
    quad((MX + .20, TAMPO + .0022, kz + .135), (.36, 0, 0), (0, 0, -.28), 'tecido', cor=T('17181c', .5)); q = bola((MX + .36, TAMPO + .0165, kz), (.0305, .0175, .055), 'liso', 18, 12, cor=PRETO, asp=.7, dens=.5); caixa((MX + .36, TAMPO + .0335, kz - .027), (.006, .006, .016), 'liso', .002, cor=T('8c2140'), dens=.2); fio([(MX + .36, TAMPO + .012, kz - .055), (MX + .35, TAMPO + .004, kz - .14), (MX + .42, TAMPO + .004, kz - .26), (MX + .50, TAMPO + .004, z0 + .04)])
    # microfone com braço
    bx = MX - .82; caixa((bx, TAMPO + .02, z0 + .10), (.05, .05, .06), 'liso', .006, cor=PRETO, dens=.4); torno([(.018, 0), (.018, .05), (.009, .055), (.009, .09), (0, .09)], 'liso', 14, (bx, TAMPO + .045, z0 + .10), cor=T('55565a'), metal=1, dens=.4); e1 = (bx + .02, TAMPO + .52, z0 + .20); e2 = (MX - .40, TAMPO + .36, mz + .14)
    for s in (-1, 1): rolico((bx, TAMPO + .12, z0 + .10 + s * .012), (e1[0], e1[1], e1[2] + s * .012), .006, 'liso', 8, cor=PRETO, dens=.5); rolico((e1[0], e1[1], e1[2] + s * .012), (e2[0], e2[1], e2[2] + s * .012), .006, 'liso', 8, cor=PRETO, dens=.5)
    for q in (e1, e2): bola(q, .017, 'liso', 12, 8, cor=T('3a3b3f'), dens=.3)
    m0 = np.array(e2) + [.015, -.055, .01]; Rm = rot(.55, .45); g = lambda *p: tuple(m0 + Rm @ np.array(p)); torno([(0, -.085), (.017, -.085), (.021, -.075), (.0225, .02), (.024, .03)], 'liso', 20, tuple(m0), R=Rm, cor=PRETO, asp=.9, dens=.6); torno([(.024, .03), (.0275, .04), (.0285, .07), (.024, .092), (.012, .102), (0, .104)], 'liso', 20, tuple(m0), R=Rm, cor=T('4a4b50'), metal=1, asp=1.3, rel=3, dens=.6); rolico(e2, tuple(m0), .008, 'liso', 8, cor=PRETO, dens=.3)
    fio([(bx, TAMPO + .5, z0 + .15), (bx - .05, TAMPO + .30, z0 + .09), (bx - .02, TAMPO + .05, z0 + .05), (bx + .1, TAMPO + .004, z0 + .04), (bx + .4, TAMPO + .004, z0 + .05)])
    # coisas em cima da mesa
    lata(MX - .47, TAMPO, mz + .27, pp, 2.2); lata(MX - .54, TAMPO, mz + .21, pp, .4); lata(MX + .83, TAMPO, mz + .24, pp, 1.2, True); lata(MX - .90, TAMPO, mz + .30, pp, -.8)
    cx, cz = MX + .72, mz + .18; torno([(0, .003), (.036, 0), (.040, .004), (.041, .078), (.0425, .082), (.0425, .084), (.039, .082), (.0385, .008), (0, .007)], 'liso', 26, (cx, TAMPO, cz), cor=T('2f5f8f'), asp=.35, dens=.6); tubo(suaviza([(cx + .040, TAMPO + .066, cz), (cx + .062, TAMPO + .062, cz), (cx + .066, TAMPO + .040, cz), (cx + .040, TAMPO + .018, cz)], 5), .0042, 'liso', 8, cor=T('2f5f8f'), asp=.35, dens=.4)
    torno([(0, 0), (.0384, 0)], 'liso', 26, (cx, TAMPO + .052, cz), R=None, cor=T('1a0d06'), asp=.12, dens=.4) if False else quad((cx - .027, TAMPO + .05, cz + .027), (.054, 0, 0), (0, 0, -.054), 'liso', cor=T('1a0d06'), asp=.15, dens=.4)
    papel('caderno', (MX - .66, TAMPO + .006, mz + .10), .150, '+y', .28, pp); caixa((MX - .66, TAMPO + .003, mz + .10), (.156, .005, .212), 'liso', .001, R=rot(.28), cor=T('b03a30'), dens=.4); rolico((MX - .70, TAMPO + .012, mz + .16), (MX - .60, TAMPO + .012, mz + .06), .0042, 'liso', 7, cor=T('1d3f9a'), dens=.3)
    movel('standing_picture_frame_01', MX + .52, TAMPO, mz - .16, -np.pi / 2 - .35, tex=256, dens=.6); movel('desk_lamp_arm_01', MX + .82, TAMPO, mz - .22, -.5, s=.72, tex=512, dens=.6, cor=(.9, .5, .4)); movel('stationery_supplies', MX + .62, TAMPO, mz - .02, .3, s=.8, tex=256, dens=.4)
    # fone pendurado na quina do monitor
    hx, hy = X + W / 2 + .02, Y + A / 2 - .01; an = np.linspace(-.15, np.pi + .15, 16); tubo([(hx + .004 + .0 * t, hy - .075 + .085 * np.sin(t), Z - .02 + .075 * np.cos(t)) for t in an], .009, 'tecido', 8, cor=T('20222a', .5), dens=.5)
    for s in (-1, 1): torno([(0, 0), (.036, 0), (.041, .010), (.038, .028), (.024, .032), (0, .030)], 'liso', 20, (hx + .004, hy - .092, Z - .02 + s * .066), R=rot(0, 0 if s > 0 else np.pi) @ rot(0, np.pi / 2), cor=T('2a2c34'), asp=1.1, dens=.5)
    # ---------- parede do PC ----------
    ex = -.94
    for i in range(4): # caixas de ovo coladas: o isolamento de som do Pablo
        for j in range(2):
            c = (ex + .15 + i * .302 + r.uniform(-.006, .006), 1.60 + j * .305 + r.uniform(-.006, .006)); gi = r.uniform(-.02, .02) + (.16 if (i, j) == (3, 1) else 0); Rg = rot(0, 0, gi); n = 20; pas = np.array([0, .035, .37, .63, .965]); cel = lambda t: np.floor(t * 5 + 1e-6) + pas[np.round((t * 5 - np.floor(t * 5 + 1e-6)) * 4).astype(int) % 5]
            def P(a, b, c=c, Rg=Rg): u, v = np.clip(cel(a), 0, 4.999), np.clip(cel(b), 0, 4.999); a, b = u / 5, v / 5; q = np.maximum(np.abs(u % 1 - .5), np.abs(v % 1 - .5)) * 2; h = .004 + .034 * np.clip((.93 - q) / .62, 0, 1); p = Rg @ np.stack([(a - .5) * .292, (b - .5) * .292, h]); return np.stack([p[0] + c[0], p[1] + c[1], p[2] + z0])
            grade(P, 'concreto', n, n, U=lambda a, b: (a * .2, b * .2), cor=T(['9a93a0', '8a8792', 'a39a86', '938c8f'][(i + j * 2) % 4], .35), asp=1.5, rel=1.6, dens=.8)
    papel('horario', (-1.20, 1.52, z0), .21, '+z', .03, pp, curva=.010); papel('poster', (1.02, 1.74, z0), .52, '+z', -.012, pp, curva=.006, div=None) if False else papel('poster', (1.02, 1.74, z0), .52, '+z', -.012, pp, curva=.006)
    papel('bilhete1', (.42, 1.36, z0), .07, '+z', -.12, pp, curva=.012); papel('bilhete0', (.51, 1.40, z0), .07, '+z', .07, pp, curva=.014); papel('adesivo', (x0 + .60 + .012, 1.55, -1.02), .10, '+x', .1, pp)
    movel('wall_clock', .40, 1.82 - .16, z0 + .002, tex=512, menos=['hand'], s=1., dens=.6)
    for no, nm in (('hours_hand', 'relogio_h'), ('minute_hand', 'relogio_m'), ('second_hand', 'relogio_s')):
        for p in movel('wall_clock', .40, 1.82 - .16, z0 + .002, tex=512, so=[no], nome=nm, dens=.3): p['pivo'] = p['pivo_no']; p['v'] -= np.float32(p['pivo'])
    # fita de LED: rosa no alto da parede, azul atrás do monitor
    for i in range(0, 1): caixa((.30, 2.48, z0 + .009), (3.55, .012, .008), 'liso', 0, cor=T('ffffff'), luz=2, dens=.5, sombra=False); caixa((x1 - .009, 2.48, -.35), (.008, .012, 2.86), 'liso', 0, cor=T('ffffff'), luz=2, dens=.5, sombra=False)
    caixa((X, Y + .10, Z - .0725), (W * .72, .012, .008), 'liso', 0, cor=T('ffffff'), luz=3, dens=.3, sombra=False); caixa((X, Y - .11, Z - .0725), (W * .72, .012, .008), 'liso', 0, cor=T('ffffff'), luz=3, dens=.3, sombra=False)
    fio([(-1.46, 2.48, z0 + .01), (-1.47, 2.2, z0 + .008), (-1.46, 1.6, z0 + .008), (-1.45, .9, z0 + .010), (-1.40, .1, z0 + .02)], .0025, T('e8e4da'))
    # ---------- gabinete do PC ----------
    gx, gz = MX + .62, mz - .05; caixa((gx, .015, gz), (.20, .03, .42), 'liso', .004, cor=PRETO, dens=.4); caixa((gx, .245, gz), (.21, .43, .44), 'liso', .008, cor=PRETO, asp=1.0); bate(MX + .5, mz - .3, MX + .74, mz + .2, .5)
    for y in (.13, .25, .37): torno([(.048, 0), (.054, 0), (.054, .004), (.048, .004)], 'liso', 28, (gx, y, gz + .2195), R=rot(0, np.pi / 2), cor=T('ffffff'), luz=3 if y != .25 else 2, dens=.3, sombra=False); torno([(0, .001), (.047, .001)], 'liso', 20, (gx, y, gz + .2198), R=rot(0, np.pi / 2), cor=T('050507'), dens=.3)
    for y in (.13, .25, .37):
        for a in range(7): t = a * 2 * np.pi / 7; caixa((gx + .026 * np.cos(t), y + .026 * np.sin(t), gz + .2225), (.040, .011, .002), 'liso', 0, faces=['+z'], R=rot(0, 0, t), cor=T('24252b'), dens=.2)
    fio([(gx - .02, .30, gz - .21), (gx + .02, .16, z0 + .05), (gx + .10, .10, z0 + .05), (MX + .84, .30, z0 + .03)], .004); fio([(gx - .04, .24, gz - .21), (MX + .3, .03, z0 + .10), (MX - .2, .02, z0 + .07), (MX - .6, .02, z0 + .12), (MX - .8, .30, z0 + .05), (bx, TAMPO, z0 + .04)], .0035)
    # benjamim com tudo ligado
    caixa((MX + .45, .022, mz - .30), (.30, .035, .055), 'liso', .006, R=rot(.2), cor=T('d9d4c4'), dens=.4)
    for i in range(4): caixa((MX + .36 + i * .062, .052, mz - .285 - i * .012), (.030, .032, .036), 'liso', .005, R=rot(.2), cor=PRETO if i % 2 else T('cfc9b8'), dens=.3); fio([(MX + .36 + i * .062, .066, mz - .285 - i * .012), (MX + .34 + i * .07, .11, mz - .33), (MX + .2 + i * .12, .03, mz - .40 + .02 * i), (MX - .1 + i * .2, .012, z0 + .05 + i * .03)])
    # ---------- cama ----------
    cx, cz = x1 - .48, z0 + 1.02; movel('old_bed_frame', cx, 0, cz, np.pi, tex=512); bate(cx - .47, cz - 1.02, x1, cz + 1.02, .6)
    almofada((cx, .465, cz + .02), (.86, .20, 1.88), 'tecido', 9, 12, cor=T('d6cdb8', .5), rugas=.004, seed=1)
    L, meia, topo = 1.62, .445, .585 # colcha de retalhos, jogada
    def col(a, b):
        s = (a - .5) * L; z = cz - .42 + b * 1.42; ab = np.abs(s); dob = np.clip((ab - meia) / .06, 0, 1); x = np.where(ab < meia, s, np.sign(s) * (meia + .055 * np.sin(dob * np.pi / 2))); q = np.clip(ab - meia - .05, 0, None); y = np.where(ab < meia, topo, topo - .055 * (1 - np.cos(dob * np.pi / 2)) - q); on = .016 * np.sin(z * 17 + 2 * np.sin(s * 3)) * np.clip(q * 5, 0, 1); x = x + np.sign(s) * (on + .02 * np.clip(q * 4, 0, 1)); y = y + .014 * np.sin(s * 7 + z * 4) * np.sin(z * 5.3 + 1) * (ab < meia) + .010 * np.sin(s * 19 - z * 11) * (ab < meia) * .6 + .030 * np.exp(-((b - .02) / .05) ** 2); return np.stack([cx + x, y, z + .03 * np.sin(s * 4)])
    grade(col, 'retalhos', 56, 44, U=lambda a, b: (a * L / 1.0, b * 1.42 / 1.0), dens=.9); quad((cx - meia - .02, topo - .02, cz + 1.0), (2 * meia, 0, 0), (0, -.25, .015), 'retalhos', dens=.6)
    almofada((cx - .02, .635, cz - .70), (.62, .15, .40), 'tecido', 3.2, 12, R=rot(.06, -.16), rugas=.007, seed=5, cor=T('dcd6c8', .5)); almofada((cx + .13, .70, cz - .50), (.40, .13, .38), 'croche', 3., 10, R=rot(.5, -.62), rugas=.004, seed=9, cor=T('e07a28'))
    # ---------- criado-mudo ----------
    nx, nz, ty = x1 - 1.2, z0 + .27, .616; movel('painted_wooden_nightstand', nx, 0, nz, tex=512); bate(nx - .26, z0, nx + .26, nz + .26, .62)
    croche_oval((nx, nz), .21, .21, [(.5, T('f2ecdd')), (.8, T('f2ecdd')), (1., T('e9dfc6'))], y=ty + .003, n=40)
    ax, az = nx - .08, nz - .02; torno(suaviza([(.0, 0), (.066, 0), (.072, .012), (.058, .03), (.070, .08), (.082, .135), (.070, .195), (.040, .235), (.018, .255), (.013, .30)], 4), 'liso', 28, (ax, ty, az), cor=T('4f7a6a'), asp=.35, quinas=70, dens=.7)
    torno([(.157, .295), (.100, .50)], 'tecido', 36, (ax, ty, az), cor=T('f3e2bd', .5), luz=4, sombra='cupula', dens=.9); torno([(.0985, .50), (.1555, .295)], 'tecido', 36, (ax, ty, az), cor=T('fff0d0', .5), luz=4, sombra=False, dens=.6); torno([(.0, .33), (.013, .335), (.024, .352), (.028, .372), (.024, .392), (.012, .405), (0, .408)], 'liso', 16, (ax, ty, az), cor=T('fff4dc'), luz=4, sombra=False, quinas=70, dens=.3)
    for a in range(3): t = a * 2.094; rolico((ax, ty + .30, az), (ax + .152 * np.sin(t), ty + .300, az + .152 * np.cos(t)), .0018, 'liso', 5, cor=T('8a8a8a'), metal=1, dens=.2)
    movel('alarm_clock_01', nx + .14, ty, nz + .05, -.5, tex=256, menos=['hand'], dens=.5)
    for no, nm in (('houd_hand', 'despertador_h'), ('minute_hand', 'despertador_m'), ('second_hand', 'despertador_s')):
        for p in movel('alarm_clock_01', nx + .14, ty, nz + .05, -.5, tex=256, so=[no], nome=nm, dens=.2): p['pivo'] = p['pivo_no']; p['v'] -= np.float32(p['pivo'])
    # terço pendurado na cabeceira, quadro da cama
    movel('hanging_picture_frame_02', x1, 1.42, cz, -np.pi / 2, tex=512, apoia=False, rz=0, dens=.6)
    # ---------- estante, caixote, planta, lixo ----------
    ex2, ez = -.6, z1 - .3; movel('wooden_bookshelf_worn', ex2, 0, ez, np.pi, tex=512); bate(ex2 - .7, ez - .3, ex2 + .7, z1, 2.06, True)
    u0, v0, u1, v1 = pp['livros']; quad((ex2 + .62, .962, ez - .08), (-.62, 0, 0), (0, .235, 0), 'papeis', uv=(u1 - .30 * (u1 - u0) * 2, v1, u0, v0), dens=.6); caixa((ex2 + .31, .962 + .1165, ez + .01), (.62, .233, .175), 'papeis', 0, faces=['+y', '+x', '-x'], cor=T('d9cfb8', .7), dens=.4); movel('boombox', ex2 + .28, 1.42, ez - .02, np.pi, .7, tex=512, dens=.6); movel('Camera_01', ex2 - .30, 1.42, ez - .06, np.pi + .4, tex=256, dens=.4); movel('horse_statue_01', ex2 - .30, .96, ez - .05, np.pi - .5, tex=256, dens=.5)
    u0, v0, u1, v1 = pp['livros']; quad((ex2 + .58, .50, ez - .10), (-1.0, 0, 0), (0, .27, 0), 'papeis', uv=(u0, v1, u1, v0)); caixa((ex2 + .08, .635, ez + .0), (1.0, .27, .195), 'papeis', 0, faces=['+y', '+x', '-x'], cor=T('d9cfb8', .7), dens=.4)
    movel('plastic_crate_01', 1.05, 0, z1 - .24, np.pi / 2, tex=256, dens=.4); bate(.83, z1 - .4, 1.27, z1, .3); movel('gamepad', 1.02, .17, z1 - .25, .8, .42, tex=256, dens=.3); fio([(1.0, .19, z1 - .22), (1.1, .24, z1 - .2), (1.15, .2, z1 - .3), (1.02, .18, z1 - .33), (.95, .22, z1 - .2)], .004)
    movel('potted_plant_02', x1 - .24, 0, z1 - .27, 2.2, .95, tex=512, dens=.35); bate(x1 - .5, z1 - .5, x1, z1, .85)
    movel('trashbag', -1.62, 0, -.52, .7, .8, tex=256, dens=.6); bate(-1.85, -.72, -1.4, -.32, .5); lata(-1.36, 0, -.30, pp, .9, True); lata(-1.30, 0, -.44, pp, 2.6, True)
    # ventilador de teto: corpo parado, pás que giram
    movel('ceiling_fan', 0, H - .52, .15, tex=512, so=None, menos=['blades'], dens=.6)
    for p in movel('ceiling_fan', 0, H - .52, .15, tex=512, so=['blades'], nome='ventilador_pas', dens=.6): p['pivo'] = (0., H - .52, .15); p['v'] -= np.float32(p['pivo'])
    croche_oval((MX + .25, .62), 1.0, .72, [(.22, T('d9601c')), (.40, T('ead9b0')), (.58, T('8a3a1a')), (.74, T('e08a2c')), (.88, T('ead9b0')), (1., T('6a2a16'))])
    # roupa largada e chinelo
    for i, (a, b, g0) in enumerate(((.93, -.92, .5), (1.02, -.70, .9))): # chinelos de dedo
        Rs = rot(g0); s = 1 if i else -1; out = [(np.sin(t) * (.041 + .008 * np.cos(t)), np.cos(t) * .128) for t in np.linspace(0, 2 * np.pi, 26, endpoint=False)]; an = [np.array([(x * k0, y, z) for x, z in out]) @ Rs.T + [a, 0, b] for y, k0 in ((.002, .97), (.004, 1.), (.017, 1.), (.019, .97))]; loft(an[:3], 'liso', cor=T('2a62a8'), dens=.4); loft(an[2:], 'liso', (False, True), cor=T('e9e6dc'), dens=.4)
        g = lambda x, y, z: tuple(Rs @ np.array([x, y, z]) + [a, 0, b]); fio([g(.036, .018, -.03), g(.026, .045, .02), g(.0, .040, .065), g(0, .018, .068)], .0055, T('2a62a8')); fio([g(-.036, .018, -.03), g(-.026, .045, .02), g(.0, .040, .065)], .0055, T('2a62a8'))
    guarda_roupa(pp); cadeira(); remedio(pp)

def vira(p): p['t'] = p['t'][:, ::-1].copy(); p['n'] *= -1

def guarda_roupa(pp):
    x0, z0 = Q[0], Q[2]; X1, Z1, AL, t = x0 + .6, z0 + 1.05, 2.0, .022; cx, cz = (x0 + X1) / 2, (z0 + Z1) / 2; mog = T('7a3f22', .30); k = dict(cor=mog, asp=.75)
    caixa((cx, AL / 2 + .04, z0 + t / 2 + .002), (.6, AL - .08, t), 'madeira', .002, gira=True, **k); caixa((cx, AL / 2 + .04, Z1 - t / 2), (.6, AL - .08, t), 'madeira', .002, gira=True, **k); caixa((cx + .01, AL - t / 2, cz), (.64, .030, 1.07), 'madeira', .004, gira=True, **k); caixa((cx, .08 + t / 2, cz), (.6, t, 1.05), 'madeira', .001, gira=True, **k); caixa((x0 + .008, AL / 2 + .04, cz), (.012, AL - .08, 1.05), 'madeira', 0, gira=True, **k); caixa((cx - .02, .04, cz), (.55, .08, 1.0), 'madeira', .002, cor=T('3a2012', .30)); caixa((cx - .02, 1.86, cz), (.55, .018, 1.0), 'madeira', .001, **k)
    rolico((cx - .02, 1.78, z0 + .024), (cx - .02, 1.78, Z1 - .024), .011, 'liso', 10, cor=T('9a9a9e'), metal=1, dens=.4); bate(x0, z0, X1 + .03, Z1, AL, True)
    # roupas penduradas: a fantasia do B3NNY fica no meio (é feita no jogo); em volta, camisas do Pablo
    r = np.random.default_rng(6)
    for i, (dz, c) in enumerate(((.10, '3a4a5a'), (.17, '7a2a2a'), (.90, 'c9c2b0'), (.96, '2a2c34'))):
        z = z0 + dz; an = []
        for y, w, d in ((1.70, .035, .008), (1.665, .13, .016), (1.62, .205, .021), (1.45, .20, .026), (1.2, .195, .030), (1.02, .20, .028)): e = elipse(cx - .02, y, z, w, d, 24, 2.4); e[:, 2] += .010 * np.sin(e[:, 0] * 38 + i + y * 4); an.append(e)
        loft(an, 'tecido', cor=T(c, .5), dens=.5); fio([(cx - .02, 1.70, z), (cx - .02, 1.76, z), (cx - .008, 1.795, z), (cx - .02, 1.80, z)], .002, (.4, .4, .4), dens=.2)
    pw = 1.05 / 2 - .003
    for l, s, zd in (('a', 1, z0 + .002), ('b', -1, Z1 - .002)):
        pv = (X1 + .011, 0, zd); kk = dict(nome='roupeiro_' + l, pivo=pv); n0 = len(F.PECAS); caixa((0, AL / 2 + .03, s * pw / 2), (.020, AL - .10, pw - .003), 'madeira', .003, gira=True, **k, **kk)
        for y0, y1 in ((.16, .92), (1.02, 1.90)):
            for q in (-1, 1): caixa((.012, (y0 + y1) / 2 + q * (y1 - y0) / 2, s * pw / 2), (.008, .018, pw - .10), 'madeira', .003, **k, **kk); caixa((.012, (y0 + y1) / 2, s * pw / 2 + q * (pw - .12) / 2), (.008, y1 - y0, .018), 'madeira', .003, gira=True, **k, **kk)
        zp = s * (pw - .055); tubo(suaviza([(.012, .93, zp), (.034, .95, zp), (.036, 1.0, zp), (.034, 1.05, zp), (.012, 1.07, zp)], 4), .0055, 'liso', 8, cor=T('b08a48'), metal=1, asp=.7, dens=.3, **kk)
        for p in F.PECAS[n0:]: p['pivo'] = pv
    for p in F.PECAS:
        if p['nome'] and p['nome'].startswith('roupeiro_'): pass
    movel('cardboard_box_01', -1.80, 2.012, z0 + .30, .2, .9, tex=256, dens=.5); caixa((-1.82, 2.10, z0 + .78), (.46, .17, .32), 'tecido', .02, R=rot(.12), cor=T('5a3a2a', .5), asp=.8, dens=.5); caixa((-1.58, 2.10, z0 + .81), (.012, .03, .11), 'liso', .004, R=rot(.12), cor=T('b08a48'), metal=1, dens=.2)

def cadeira():
    """cadeira gamer barata, com fita isolante no braço"""
    k = dict(nome='cadeira', pivo=(-.35, 0, -.48)); B = dict(cor=PRETO, asp=1.0, **k)
    for i in range(5):
        a = i / 5 * 2 * np.pi; d = np.array([np.cos(a), 0, np.sin(a)]); tubo([d * .03 + [0, .105, 0], d * .16 + [0, .092, 0], d * .30 + [0, .070, 0]], [.026, .021, .015], 'liso', 8, **B); p = d * .30; rolico(p + [0, .07, 0], p + [0, .045, 0], .007, 'liso', 6, **B)
        q = np.array([-d[2], 0, d[0]])
        for s in (-1, 1): rolico(p + q * s * .006 + [0, .027, 0], p + q * s * .021 + [0, .027, 0], .027, 'liso', 14, **B)
    rolico((0, .09, 0), (0, .26, 0), .029, 'liso', 14, **B); rolico((0, .26, 0), (0, .43, 0), .016, 'liso', 12, cor=T('9a9ca2'), metal=1, asp=.5, **k); caixa((0, .435, -.01), (.24, .03, .26), 'liso', .006, **B); rolico((.05, .43, .02), (.24, .425, .03), .007, 'liso', 6, **B)
    couro = dict(asp=.62, rel=.7, **k); almofada((0, .455, -.02), (.52, .11, .51), 'tecido', 6, 12, cor=T('1c1c20', .5), **couro)
    for s in (-1, 1): almofada((s * .225, .478, -.02), (.10, .105, .49), 'tecido', 4, 9, cor=T('8c1f2c', .5), **couro)
    R = rot(0, .16); g = lambda x, y, z: R @ np.array([x, y, z]) + [0, .5, .225]
    almofada(g(0, .43, 0), (.44, .82, .10), 'tecido', 6, 12, R=R, cor=T('1c1c20', .5), rugas=.002, **couro)
    for s in (-1, 1): almofada(g(s * .222, .34, -.030), (.095, .60, .13), 'tecido', 4, 9, R=R @ rot(s * .30), cor=T('8c1f2c', .5), **couro); almofada(g(s * .185, .74, -.012), (.11, .22, .12), 'tecido', 4, 9, R=R @ rot(s * .25, 0, s * .22), cor=T('8c1f2c', .5), **couro)
    almofada(g(0, .755, -.066), (.27, .125, .085), 'tecido', 3.6, 9, R=R, cor=T('8c1f2c', .5), **couro); almofada(g(0, .20, -.066), (.31, .15, .08), 'tecido', 3.6, 9, R=R, cor=T('8c1f2c', .5), **couro)
    for s in (-1, 1):
        caixa((s * .295, .545, .01), (.032, .23, .055), 'liso', .008, **B); caixa((s * .275, .44, .01), (.09, .02, .05), 'liso', .005, **B); caixa((s * .295, .672, -.02), (.078, .030, .27), 'liso', .011, **B)
        if s > 0: caixa((s * .295, .672, -.07), (.081, .033, .05), 'liso', .010, cor=T('6a6c72'), asp=.6, **k)

def remedio(pp):
    k = dict(nome='remedio', pivo=(MX + .62, TAMPO, -1.8 + .48 + .12), zona='quarto'); torno([(0, .0015), (.0205, 0), (.0225, .003), (.0225, .072), (.017, .078)], 'liso', 26, cor=T('b8560e'), asp=.35, **k); torno([(.0229, .012), (.0229, .058)], 'papeis', 26, vu=pp['remedio'], asp=.8, R=rot(2.7), **k); torno([(.0245, .074), (.0250, .076), (.0250, .092), (.0235, .0945), (0, .0945)], 'liso', 30, cor=T('f1efe8'), asp=.6, **k)
