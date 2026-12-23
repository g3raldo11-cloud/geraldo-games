"""Texturas da casa: as que repetem (parede, piso, madeira...), as desenhadas aqui (azulejo, caquinho, crochê, chita, retalhos, papéis) e os quadrinhos dos móveis."""
import os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
TEX = os.environ.get('TEX', '/tmp/claude-0/s/794498892558/scratchpad/r2/casa/tex'); ACG = '/tmp/claude-0/s/794498892558/scratchpad/acgdl'; N = 1024
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4); srgb = lambda l: np.where(l <= .0031308, l * 12.92, 1.055 * np.clip(l, 0, None) ** (1 / 2.4) - .055)

def ruido(n, esc, seed, oit=4):
    """nuvem que repete sem emenda"""
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.; tot = 0
    for o in range(oit):
        c = max(2, int(esc * 2 ** o)); g = r.random((c, c)); g = np.pad(g, 3, mode='wrap'); q = (np.arange(n) + .5) / n * c + 2.5; s += a * nd.map_coordinates(g, np.meshgrid(q, q, indexing='ij'), order=3, mode='wrap'); tot += a; a *= .5
    return s / tot
def relevo(h, forca):
    """altura (em pontos da imagem) -> normal"""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; n = np.stack([-gx * forca, gy * forca, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
def suave(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def pronta(cor, nor, asp, brilho=1., media=None, sat=1., lado=N):
    """imagem pronta (Poly Haven / ambientCG); media: leva a cor média para um valor (a tinta da parede é dada na peça)"""
    c = np.asarray(Image.open(cor).convert('RGB').resize((lado, lado), Image.LANCZOS), np.float32) / 255; c = lin(c)
    if sat != 1: l = c.mean(-1, keepdims=True); c = l + (c - l) * sat
    if media is not None: c = c / c.mean((0, 1)) * np.asarray(media)
    n = np.asarray(Image.open(nor).convert('RGB').resize((lado, lado), Image.LANCZOS), np.float32) / 127.5 - 1; r = np.asarray(Image.open(asp).convert('RGB').resize((lado, lado), Image.LANCZOS), np.float32)[..., 1] / 255; return c * brilho, n, r
def ph(i, **k): return pronta(f'{TEX}/{i}_cor.jpg', f'{TEX}/{i}_nor.jpg', f'{TEX}/{i}_orm.jpg', **k)
def acg(i, **k): b = f'{ACG}/{i}/{i}_1K-JPG_'; return pronta(b + 'Color.jpg', b + 'NormalGL.jpg', b + 'Roughness.jpg', **k)

def azulejo():
    """azulejo 15 x 15 azul-claro de banheiro antigo: 8 x 8 peças, rejunte encardido, algumas trincadas"""
    r = np.random.default_rng(3); k = 8; q = (np.arange(N) + .5) / N * k; X, Y = np.meshgrid(q, q); i, j = X.astype(int), Y.astype(int); fx, fy = X - i, Y - j; d = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * N / k; peca = suave(2.0, 4.5, d); h = 3.2 * suave(1.5, 9, d) + .8 * ruido(N, 6, 5, 2); inc = r.normal(0, .012, (k, k, 2)); h += (inc[j, i, 0] * (fx - .5) + inc[j, i, 1] * (fy - .5)) * N / k * .55
    tom = 1 + r.normal(0, .035, (k, k))[j, i]; n1 = ruido(N, 5, 6); cor = np.array([.50, .68, .74]) * tom[..., None] * (1 - .10 * (n1 - .5)[..., None] * 2); suj = suave(.42, .75, ruido(N, 4, 9)); rej = np.array([.34, .31, .26]) * (1 - .55 * suj[..., None]); trinca = np.zeros((N, N)); im = Image.new('L', (N, N)); dr = ImageDraw.Draw(im)
    for _ in range(5):
        a, b = r.integers(0, k, 2) * N // k; p = [(a + r.integers(10, 118), b + 4)]
        for s in range(1, 7): p.append((np.clip(p[-1][0] + r.normal(0, 14), a + 4, a + 124), b + 4 + s * 20))
        dr.line(p, fill=255, width=2)
    trinca = np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), float) / 255; c = rej + (cor - rej) * peca[..., None]; c = c * (1 - .7 * trinca[..., None]); borda = suave(12, 2, d) * suj * .35; c = c * (1 - borda[..., None] * np.array([.5, .6, .8])); return c, relevo(h - 2 * trinca, .55), np.clip(.13 + .10 * n1 + (1 - peca) * .6 + borda * .5, .05, 1)

def caquinho():
    """piso de caquinho: cacos de cerâmica vermelha, com alguns amarelos e pretos, no cimento"""
    r = np.random.default_rng(8); m = 13; pts = (np.stack(np.meshgrid(np.arange(m), np.arange(m)), -1).reshape(-1, 2) + r.uniform(.05, .95, (m * m, 2))) / m * N; al = np.vstack([pts + np.array([a, b]) * N for a in (-1, 0, 1) for b in (-1, 0, 1)]); ids = np.tile(np.arange(m * m), 9)
    from scipy.spatial import cKDTree
    y, x = np.mgrid[0:N, 0:N]; w = 5 * (ruido(N, 14, 4, 2) - .5); d, i = cKDTree(al).query(np.stack([x + w, y + w.T], -1).reshape(-1, 2), k=2); a, b = al[i[:, 0]], al[i[:, 1]]; p = np.stack([x + w, y + w.T], -1).reshape(-1, 2); e = np.abs(((p - (a + b) / 2) * (b - a)).sum(1) / np.linalg.norm(b - a, axis=1)).reshape(N, N); k = ids[i[:, 0]].reshape(N, N)
    s = suave(2.6, 5.2, e); pal = np.array([[.33, .060, .035], [.38, .085, .045], [.28, .050, .032], [.52, .30, .09], [.035, .030, .030], [.47, .40, .30]]); esc = r.choice(6, m * m, p=[.34, .26, .20, .09, .06, .05]); cor = pal[esc][k] * (1 + r.normal(0, .10, m * m)[k])[..., None]; n1 = ruido(N, 6, 11); cor = cor * (.82 + .36 * n1)[..., None]; cim = np.array([.30, .27, .23]) * (.6 + .5 * ruido(N, 30, 12, 3))[..., None]
    h = 3.0 * suave(2, 8, e) + (r.normal(0, .5, m * m)[k]) + .6 * ruido(N, 40, 13, 3); return cim + (cor - cim) * s[..., None], relevo(h, .55), np.clip(.24 + .22 * n1 + (1 - s) * .5, .1, 1)

def croche():
    """crochê: flores redondas repetidas, com furinhos; a cor sai da peça (tinta)"""
    k = 4; q = (np.arange(N) + .5) / N * k; X, Y = np.meshgrid(q, q); fx, fy = X % 1 - .5, Y % 1 - .5; rr = np.hypot(fx, fy); an = np.arctan2(fy, fx); quad = np.maximum(np.abs(fx), np.abs(fy)); f = suave(.34, .40, rr); raio = rr * (1 - f) + quad * f; anel = raio * 15; pet = np.where(rr < .13, 8, np.where(rr < .27, 16, 28)); ponto = .5 + .5 * np.cos(an * pet + np.floor(anel) * 1.7); lin2 = .5 + .5 * np.cos((anel % 1) * 2 * np.pi - np.pi); h = (.35 + .65 * ponto) * (.25 + .75 * lin2); fio = .5 + .5 * np.sin((X * 1.0 + Y * .7) * 260 + 5 * np.sin(an * pet)); h = h * (.86 + .14 * fio); furo = suave(.16, .05, h) * (rr > .06)
    tom = np.where(rr < .075, .62, np.where((rr > .27) & (rr < .335), 1.12, 1.0)); c = np.repeat(((.30 + .70 * suave(.02, .55, h)) * tom)[..., None], 3, -1) * .80; c = c * (1 - .72 * furo[..., None]); return c * (.93 + .14 * ruido(N, 6, 31))[..., None], relevo(nd.gaussian_filter(h, 1.0, mode='wrap') * 9, .55), np.full((N, N), .93)

def flor(dr, x, y, r, n, cor, miolo, giro, S):
    for a in range(n):
        t = giro + a * 6.2832 / n; px, py = x + np.cos(t) * r * .62, y + np.sin(t) * r * .62; pt = [(px + np.cos(t) * r * .50 * np.cos(b) - np.sin(t) * r * .34 * np.sin(b), py + np.sin(t) * r * .50 * np.cos(b) + np.cos(t) * r * .34 * np.sin(b)) for b in np.linspace(0, 6.283, 22)]; esc = tuple(int(v * .72) for v in cor); dr.polygon([(u * S, v * S) for u, v in pt], fill=cor, outline=esc); m = [(x + np.cos(t) * r * (.25 + .65 * w), y + np.sin(t) * r * (.25 + .65 * w)) for w in (0, 1)]; dr.line([(u * S, v * S) for u, v in m], fill=esc, width=int(max(1, r * .05 * S)))
    dr.ellipse([(x - r * .24) * S, (y - r * .24) * S, (x + r * .24) * S, (y + r * .24) * S], fill=miolo, outline=tuple(int(v * .6) for v in miolo))
def chita():
    """tecido de chita: flores grandes em fundo vermelho"""
    S = 1; r = np.random.default_rng(12); im = Image.new('RGB', (N, N), (170, 22, 30)); dr = ImageDraw.Draw(im); L = []
    for t in range(400):
        x, y, q = r.uniform(0, N), r.uniform(0, N), r.choice([112, 78, 52, 34], p=[.2, .25, .3, .25])
        if all(np.hypot(min(abs(x - a), N - abs(x - a)), min(abs(y - b), N - abs(y - b))) > (q + c) * .93 for a, b, c in L): L.append((x, y, q))
    pal = [((240, 190, 40), (120, 50, 20)), ((235, 235, 225), (230, 170, 40)), ((240, 120, 150), (250, 220, 90)), ((40, 90, 180), (250, 220, 90)), ((235, 110, 40), (90, 30, 20))]
    for x, y, q in L:
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                g = np.random.default_rng(int(x * 7 + y)); X, Y = x + a * N, y + b * N
                if not (-150 < X < N + 150 and -150 < Y < N + 150): continue
                for f in range(4):
                    t = g.uniform(0, 6.28); d = q * 1.15; pt = [(X + np.cos(t) * d * w + np.cos(t + 1.57) * d * .2 * np.sin(w * 3.14) * s, Y + np.sin(t) * d * w + np.sin(t + 1.57) * d * .2 * np.sin(w * 3.14) * s) for s, W in ((1, np.linspace(0, 1, 9)), (-1, np.linspace(1, 0, 9))) for w in W]; dr.polygon(pt, fill=(28, 95, 45), outline=(15, 60, 28))
                c, m = pal[g.integers(5)]; flor(dr, X, Y, q, int(g.choice([5, 6, 8])), c, m, g.uniform(0, 6), S)
                if q > 70: flor(dr, X, Y, q * .55, 6, tuple(int(min(255, v * 1.12)) for v in c), m, g.uniform(0, 6), S)
    c = lin(np.asarray(im.filter(ImageFilter.GaussianBlur(.7)), np.float32) / 255); t = trama(260); return c * (.80 + .28 * t[..., None]), relevo(t * 1.1, .5), np.full((N, N), .9)
def trama(k):
    q = np.arange(N) / N * k; X, Y = np.meshgrid(q, q); a = np.abs(np.sin(np.pi * X)) ** .7; b = np.abs(np.sin(np.pi * Y)) ** .7; return np.where((np.floor(X) + np.floor(Y)) % 2 == 0, a, b)
def retalhos():
    """colcha de retalhos: 6 x 6 quadrados de panos diferentes, com costura"""
    r = np.random.default_rng(21); k = 6; q = (np.arange(N) + .5) / N * k; X, Y = np.meshgrid(q, q); i, j = X.astype(int) % k, Y.astype(int) % k; fx, fy = X % 1, Y % 1; pal = lin(np.array([[178, 44, 40], [232, 200, 120], [44, 78, 130], [226, 220, 205], [60, 110, 70], [214, 120, 50], [150, 70, 110], [90, 150, 170], [240, 225, 150], [120, 40, 44]]) / 255); A, B, tipo = r.integers(0, 10, (k, k)), r.integers(0, 10, (k, k)), r.integers(0, 6, (k, k)); a, b = pal[A[j, i]], pal[B[j, i]]; t = tipo[j, i]
    pol = suave(.055, .04, np.hypot((fx * 5) % 1 - .5, (fy * 5) % 1 - .5) / 5 * 1.4); xad = .5 * ((np.floor(fx * 8) % 2) + (np.floor(fy * 8) % 2)); lis = (np.floor(fx * 9) % 2); an = np.arctan2((fy * 3) % 1 - .5, (fx * 3) % 1 - .5); rr = np.hypot((fx * 3) % 1 - .5, (fy * 3) % 1 - .5); fl = suave(.03, 0, rr - .22 * (.72 + .28 * np.cos(an * 5))); lis2 = (np.floor((fx + fy) * 7) % 2); m = np.choose(t, [pol, xad, lis, fl, lis2, np.zeros_like(pol)]); c = a + (b - a) * m[..., None]
    d = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * N / k; h = 9 * suave(0, 34, d) + 3 * ruido(N, 12, 5, 3) + .5 * trama(300); cost = suave(1.6, .6, np.abs(d - 6)) * (np.sin((X + Y) * 90) > -.2); c = c * (.55 + .45 * suave(0, 10, d))[..., None]; c = c + (.6 - c) * (cost * .5)[..., None]; return c * (.82 + .22 * trama(300))[..., None], relevo(h - cost * 1.2, .55), np.full((N, N), .93)
def liso():
    """plástico/metal pintado: quase liso, com riscos e poeira"""
    r = np.random.default_rng(2); im = Image.new('L', (N * 2, N * 2)); dr = ImageDraw.Draw(im)
    for _ in range(150): x, y, a, l = *r.uniform(0, N * 2, 2), r.uniform(0, 3.14), r.uniform(20, 160); dr.line([(x, y), (x + np.cos(a) * l, y + np.sin(a) * l)], fill=int(r.uniform(40, 150)), width=int(r.integers(1, 3)))
    ris = np.asarray(im.resize((N, N), Image.LANCZOS), float) / 255; n1, n2 = ruido(N, 4, 1), ruido(N, 60, 2, 3); v = .80 * (1 - .10 * (n1 - .5)) * (1 - .06 * (n2 - .5)) + ris * .05; return np.repeat(v[..., None], 3, -1), relevo(n2 * 1.1 - ris * .6, .35), np.clip(.40 + .22 * (n1 - .5) + .16 * (n2 - .5) + ris * .25, .1, 1)

def folhas():
    """recortes de planta: em cima, dois cachos de folha de eucalipto; embaixo, quatro touceiras de capim. Devolve também o recorte (alfa)"""
    S = 2; M = N * S; im = Image.new('RGB', (M, M), (70, 78, 40)); al = Image.new('L', (M, M), 0); d, da = ImageDraw.Draw(im), ImageDraw.Draw(al); r = np.random.default_rng(6)
    def folha(x, y, a, L, w, c):
        k = r.uniform(-.5, .5); t = np.linspace(0, 1, 12); cx, cy = [x], [y]; an = a
        for i in range(11): an += k / 11; cx.append(cx[-1] + np.cos(an) * L / 11); cy.append(cy[-1] + np.sin(an) * L / 11)
        cx, cy = np.array(cx), np.array(cy); nx, ny = -np.gradient(cy), np.gradient(cx); q = np.hypot(nx, ny); nx /= q; ny /= q; g = w * np.sin(np.pi * t ** .75) ** .8; pt = [(a, b) for a, b in zip(cx + nx * g, cy + ny * g)] + [(a, b) for a, b in zip(cx[::-1] - nx[::-1] * g[::-1], cy[::-1] - ny[::-1] * g[::-1])]; d.polygon(pt, fill=c); da.polygon(pt, fill=255); d.line(list(zip(cx, cy)), fill=tuple(int(v * 1.25) for v in c), width=2)
    for k in range(2): # cachos: um galho que desce, com folhas compridas penduradas
        X0, W, H2 = k * M // 2, M // 2, int(M * .745); base = [(X0 + W * .5, 8)]
        for g in range(9):
            x, y = X0 + W * .5, 6.; a = np.pi / 2 + (g - 4) * .20 + r.normal(0, .06); L = H2 * r.uniform(.55, .82); pts = [(x, y)]
            for i in range(14): a += (np.pi / 2 - a) * .05 + r.normal(0, .05); x += np.cos(a) * L / 14; y += np.sin(a) * L / 14; pts.append((x, y))
            d.line(pts, fill=(96, 66, 44), width=5); da.line(pts, fill=255, width=5)
            for (px, py) in pts[2:]:
                for _ in range(4):
                    b = np.pi / 2 + r.normal(0, .55); c = r.uniform(.7, 1.25); f = r.uniform(110, 215)
                    if X0 + 30 < px + np.cos(b) * f < X0 + W - 30 and py + np.sin(b) * f < H2 - 8: folha(px, py, b, f, r.uniform(9, 15), tuple(int(v * c) for v in ((92, 112, 62) if r.random() < .8 else (126, 104, 58))))
    for k in range(4): # capim
        X0, W, Y1, H2 = k * M // 4, M // 4, M - 6, int(M * .235)
        for _ in range(95):
            x = X0 + W * (.5 + r.normal(0, .13)); a = -np.pi / 2 + (x - X0 - W / 2) / W * 1.5 + r.normal(0, .16); L = H2 * r.uniform(.45, .95); c = r.uniform(.65, 1.2); col = (128, 122, 70) if r.random() < .55 else (92, 108, 56); w = r.uniform(3.2, 6.5); pts = [(x, Y1)]; q = r.normal(0, .5)
            for i in range(9): a += q / 9; pts.append((np.clip(pts[-1][0] + np.cos(a) * L / 9, X0 + 6, X0 + W - 6), max(pts[-1][1] + np.sin(a) * L / 9, M - H2)))
            for i in range(9): d.line(pts[i:i + 2], fill=tuple(int(v * c * (.55 + .06 * i)) for v in col), width=max(1, int(w * (1 - i / 10)))); da.line(pts[i:i + 2], fill=255, width=max(1, int(w * (1 - i / 10))))
    a = np.asarray(al, np.float32) / 255; c = lin(np.asarray(im, np.float32) / 255); ix = nd.distance_transform_edt(a < .5, return_distances=False, return_indices=True); c = c[ix[0], ix[1]]; f = lambda x: x.reshape(N, S, N, S, -1).mean((1, 3)); c = f(c); a = f(a)[..., 0]; h = nd.gaussian_filter(c.mean(-1), 1.2) * 14; return c, relevo(h, .8), np.full((N, N), .55), a
PAPEIS = {} # nome -> (x0, y0, x1, y1) em 0..1
def fonte(t, peso='Bold'):
    for p in (f'/usr/share/fonts/opentype/inter/InterDisplay-{peso}.otf', f'/usr/share/fonts/opentype/inter/Inter-{peso}.otf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, t)
    return ImageFont.load_default(t)
def papeis(foto=None):
    """folha de impressos: pôster, folhinha, horário da live, rótulos, bilhetes, ímãs e quadros"""
    r = np.random.default_rng(5); im = Image.new('RGB', (N, N), (235, 230, 218)); d = ImageDraw.Draw(im); x = [0, 0, 0]
    def caixa(nome, X, Y, w, h, fundo): d.rectangle([X, Y, X + w - 1, Y + h - 1], fill=fundo); PAPEIS[nome] = ((X + 1) / N, (Y + 1) / N, (X + w - 1) / N, (Y + h - 1) / N); return X, Y
    def txt(t, X, Y, tam, cor, peso='Bold', c=False): f = fonte(tam, peso); w = d.textlength(t, font=f); d.text((X - w / 2 if c else X, Y), t, font=f, fill=cor)
    # pôster do canal
    X, Y = caixa('poster', 0, 0, 300, 420, (14, 12, 24))
    for k in range(60): d.line([(X, Y + 420 - k * 4), (X + 300, Y + 420 - k * 4)], fill=(int(14 + k * 2.6), 12, int(24 + k * 2.2)), width=4)
    d.ellipse([X + 60, Y + 70, X + 240, Y + 250], fill=(226, 60, 110)); d.rectangle([X, Y + 236, X + 300, Y + 420], fill=(10, 9, 16)); cx = X + 150
    d.polygon([(cx - 74, Y + 262), (cx - 60, Y + 196), (cx, Y + 160), (cx + 60, Y + 196), (cx + 74, Y + 262)], fill=(10, 9, 16)); d.rectangle([cx - 14, Y + 214, cx + 14, Y + 240], fill=(255, 208, 120)); d.line([(cx, Y + 214), (cx, Y + 240)], fill=(10, 9, 16), width=3); txt('B3NNY', cx, Y + 278, 74, (245, 240, 230), 'Black', True); txt('LIVE TODO DIA  21:30', cx, Y + 362, 21, (226, 60, 110), 'Bold', True)
    # folhinha de açougue
    X, Y = caixa('folhinha', 300, 0, 240, 360, (244, 240, 228)); d.rectangle([X, Y, X + 240, Y + 150], fill=(96, 150, 190)); d.polygon([(X, Y + 150), (X + 70, Y + 74), (X + 120, Y + 118), (X + 180, Y + 60), (X + 240, Y + 120), (X + 240, Y + 150)], fill=(66, 104, 60)); d.ellipse([X + 180, Y + 14, X + 214, Y + 48], fill=(250, 226, 130)); txt('CASA DAS CARNES', X + 120, Y + 156, 22, (176, 30, 30), 'Black', True); txt('SÃO JORGE', X + 120, Y + 180, 16, (30, 30, 30), 'Bold', True); txt('OUTUBRO', X + 120, Y + 204, 20, (20, 20, 20), 'Bold', True)
    for i in range(35):
        a, b = X + 18 + i % 7 * 31, Y + 234 + i // 7 * 24
        if 2 <= i < 33: txt(str(i - 1), a + 8, b, 15, (180, 30, 30) if i % 7 == 0 else (40, 40, 40), 'Bold', True)
    for i in range(2, 22): a, b = X + 14 + i % 7 * 31, Y + 234 + i // 7 * 24; d.line([(a, b), (a + 20, b + 18)], fill=(30, 40, 150), width=2)
    # horário da live
    X, Y = caixa('horario', 540, 0, 200, 283, (240, 236, 226)); txt('REGRAS DA LIVE', X + 100, Y + 16, 20, (25, 25, 25), 'Black', True)
    for i, t in enumerate(['começa 21:30', 'termina 6:00', '', '1. respeitar o chat', '2. não humilhar', '    NINGUÉM', '3. remédio na hora', '4. porta trancada', '', 'eu não sou ele.']): txt(t, X + 16, Y + 50 + i * 21, 16, (40, 40, 60), 'Medium')
    # retrato, rótulos e bilhetes
    X, Y = caixa('lata', 740, 0, 284, 150, (20, 20, 24)); d.rectangle([X, Y, X + 284, Y + 18], fill=(170, 172, 178)); d.rectangle([X, Y + 132, X + 284, Y + 150], fill=(170, 172, 178))
    for k in (0, 142): d.polygon([(X + k + 60, Y + 28), (X + k + 96, Y + 28), (X + k + 78, Y + 66), (X + k + 104, Y + 66), (X + k + 46, Y + 124), (X + k + 66, Y + 80), (X + k + 42, Y + 80)], fill=(120, 230, 60)); txt('ACORDA', X + k + 71, Y + 104, 19, (240, 240, 240), 'Black', True)
    X, Y = caixa('remedio', 740, 150, 200, 100, (246, 243, 236)); d.rectangle([X, Y, X + 200, Y + 20], fill=(28, 80, 140)); txt('FARMÁCIA POPULAR', X + 8, Y + 3, 13, (255, 255, 255)); txt('PABLO H.', X + 8, Y + 26, 18, (30, 30, 30), 'Black'); txt('1 comprimido à noite', X + 8, Y + 48, 13, (40, 40, 40), 'Medium'); txt('no horário certo', X + 8, Y + 64, 13, (40, 40, 40), 'Medium'); txt('USO CONTÍNUO', X + 8, Y + 81, 12, (180, 30, 30))
    for k, (c, t) in enumerate((((250, 230, 90), ['remédio', '22h!']), ((255, 170, 190), ['pagar', 'internet']), ((160, 220, 250), ['não', 'atender']))):
        X, Y = caixa(f'bilhete{k}', 540 + k * 66, 283, 64, 64, c)
        for i, q in enumerate(t): txt(q, X + 32, Y + 14 + i * 17, 14, (40, 40, 70), 'Bold', True)
    # quadro de paisagem e fotos
    X, Y = caixa('paisagem', 0, 420, 320, 210, (130, 170, 200))
    for k in range(105): d.line([(X, Y + k), (X + 320, Y + k)], fill=(int(110 + k * 1.1), int(150 + k * .7), int(205 - k * .5)))
    m = np.cumsum(r.normal(0, 4, 33)); d.polygon([(X, Y + 210)] + [(X + i * 10, Y + 96 + m[i] - m[-1] * i / 32) for i in range(33)] + [(X + 320, Y + 210)], fill=(70, 96, 78)); d.polygon([(X, Y + 210), (X, Y + 140), (X + 130, Y + 128), (X + 320, Y + 150), (X + 320, Y + 210)], fill=(112, 128, 58)); d.polygon([(X + 150, Y + 130), (X + 166, Y + 130), (X + 230, Y + 210), (X + 120, Y + 210)], fill=(160, 96, 60)); d.rectangle([X + 60, Y + 112, X + 104, Y + 136], fill=(236, 228, 210)); d.polygon([(X + 54, Y + 112), (X + 82, Y + 94), (X + 110, Y + 112)], fill=(150, 60, 40)); d.rectangle([X + 78, Y + 120, X + 88, Y + 136], fill=(70, 40, 30))
    X, Y = caixa('familia', 320, 420, 200, 150, (188, 170, 140)); d.rectangle([X, Y + 96, X + 200, Y + 150], fill=(120, 104, 80)); d.rectangle([X + 10, Y + 20, X + 190, Y + 100], fill=(206, 190, 160))
    for k, (a, h, c) in enumerate(((50, 62, (70, 58, 48)), (92, 70, (96, 70, 60)), (132, 44, (130, 60, 50)), (164, 36, (60, 70, 86)))): d.rectangle([X + a - 13, Y + 126 - h, X + a + 13, Y + 126], fill=c); d.ellipse([X + a - 10, Y + 106 - h, X + a + 10, Y + 128 - h], fill=(150, 110, 84)); d.pieslice([X + a - 11, Y + 103 - h, X + a + 11, Y + 124 - h], 180, 360, fill=(30, 22, 18))
    # tampa de pizza, etiqueta de gás, painel de fogão e botões
    X, Y = caixa('pizza', 520, 420, 260, 260, (205, 170, 126)); d.ellipse([X + 60, Y + 40, X + 200, Y + 180], outline=(150, 28, 24), width=9); txt('PIZZA', X + 130, Y + 82, 46, (150, 28, 24), 'Black', True); txt('entrega até de madrugada', X + 130, Y + 206, 17, (110, 50, 34), 'Bold', True)
    X, Y = caixa('adesivo', 780, 420, 120, 120, (30, 30, 34)); d.ellipse([X + 8, Y + 8, X + 112, Y + 112], fill=(255, 208, 60)); d.ellipse([X + 34, Y + 38, X + 50, Y + 58], fill=(20, 20, 20)); d.ellipse([X + 70, Y + 38, X + 86, Y + 58], fill=(20, 20, 20)); d.arc([X + 34, Y + 48, X + 88, Y + 92], 20, 160, fill=(20, 20, 20), width=6)
    for k, (c, t) in enumerate((((220, 40, 40), 'GÁS'), ((30, 110, 60), 'PIZZA'), ((250, 200, 40), 'ÁGUA'), ((40, 90, 170), 'LUZ'))): X, Y = caixa(f'ima{k}', 780 + k % 2 * 62, 542 + k // 2 * 42, 60, 40, c); txt(t, X + 30, Y + 8, 17, (255, 255, 255), 'Black', True); d.rectangle([X + 6, Y + 29, X + 54, Y + 33], fill=(255, 255, 255))
    X, Y = caixa('caderno', 0, 630, 220, 300, (238, 236, 226))
    for k in range(20): d.line([(X, Y + 26 + k * 14), (X + 220, Y + 26 + k * 14)], fill=(170, 190, 214))
    d.line([(X + 30, Y), (X + 30, Y + 300)], fill=(220, 120, 120))
    for i, t in enumerate(['21h30 abrir live', '22h remédio', 'não olhar o canto', 'ele só vem se eu', 'esquecer.', '', 'trancar a porta', 'trancar a porta', 'trancar a porta', 'trancar a porta', 'TRANCAR A PORTA']): txt(t, X + 38, Y + 12 + i * 21, 16, (24, 34, 110), 'Medium')
    X, Y = caixa('teclado', 220, 690, 300, 110, (22, 23, 26))
    X, Y = caixa('livros', 220, 800, 400, 130, (60, 40, 30)); k = 0
    while k < 396: w = int(r.integers(14, 30)); c = tuple(int(v) for v in r.integers(30, 190, 3)); d.rectangle([X + k, Y, X + k + w - 2, Y + 130], fill=c); d.rectangle([X + k + 3, Y + 18, X + k + w - 5, Y + 22], fill=(230, 210, 150)); d.rectangle([X + k + 3, Y + 104, X + k + w - 5, Y + 107], fill=(230, 210, 150)); k += w
    X, Y = caixa('madeira_mdf', 620, 690, 100, 100, (150, 110, 74)); X, Y = caixa('branco', 720, 690, 60, 60, (240, 238, 232)); X, Y = caixa('jornal', 780, 680, 240, 250, (214, 208, 192)); txt('O DIÁRIO DA ROÇA', X + 120, Y + 8, 22, (24, 24, 24), 'Black', True); txt('CASAL SOME NA', X + 120, Y + 44, 24, (24, 24, 24), 'Black', True); txt('ESTRADA VELHA', X + 120, Y + 70, 24, (24, 24, 24), 'Black', True); d.rectangle([X + 12, Y + 106, X + 116, Y + 180], fill=(110, 106, 98)); d.polygon([(X + 30, Y + 180), (X + 60, Y + 130), (X + 68, Y + 130), (X + 104, Y + 180)], fill=(160, 154, 140))
    for k in range(17): d.line([(X + 126, Y + 108 + k * 8), (X + 228 - (k % 4) * 9, Y + 108 + k * 8)], fill=(90, 88, 82), width=2)
    for k in range(6): d.line([(X + 12, Y + 190 + k * 8), (X + 112 - (k % 3) * 9, Y + 190 + k * 8)], fill=(90, 88, 82), width=2)
    c = lin(np.asarray(im, np.float32) / 255); f = ruido(N, 60, 4, 3); return c * (.94 + .12 * (f - .5))[..., None], relevo(ruido(N, 8, 14, 3) * 5, .25), np.full((N, N), .74)
