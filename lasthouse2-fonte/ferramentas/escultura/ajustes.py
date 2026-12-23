"""O que é só de cada personagem na hora de prender a pele nos ossos."""
import numpy as np
def suave(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def so(W, linhas, nomes, partes):
    W[linhas] = 0
    for n, p in partes.items(): W[linhas, nomes.index(n)] = p if np.isscalar(p) else p[linhas]

def bennet(v, g, W, nomes, D):
    # boca rasgada: os fios da bochecha esticam entre o crânio e o queixo; o pescoço não pode seguir o queixo
    x, y, z = np.abs(v[:, 0]), v[:, 1] - 215, v[:, 2] - 4.5; cab = (y > -5.6) & (y < 30); so(W, cab, nomes, {'head': 1.0})
    # osso do queixo: um arco que desce da orelha até a ponta
    arco = np.array([[6.5, -4.4, .4], [6.0, -10.5, .6], [4.7, -17.0, 2.4], [2.7, -21.4, 5.2], [0, -22.6, 6.7]]); p = np.stack([x, y, z], 1); d = np.full(len(v), 1e9); 
    for a, b in zip(arco[:-1], arco[1:]): h = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); d = np.minimum(d, np.linalg.norm(p - a - h[:, None] * (b - a), axis=1))
    frente = z > -.6 - .02 * np.abs(y); fio = (~cab) & frente & (y < -5.0) & (y > -25.5) & ((d < 2.4) | ((z > 1.0) & (y > -21))); q = np.where(d < 1.5, 1.0, suave(-5, -18, y)); q = np.where(y > -7.5, q * suave(-5, -8.5, y), q)
    fundo = fio & (d > 2.4) & (z < 1.8); fio &= ~fundo; so(W, fio, nomes, {'head': 1 - q, 'jaw': q})
    so(W, g == 1, nomes, {'head': 1.0}); so(W, g == 2, nomes, {'jaw': 1.0}); t = suave(-13, -20, y); so(W, g == 3, nomes, {'head': .35 * (1 - t), 'jaw': 1 - .35 * (1 - t)}); return W, (g > 0) | cab

# ---------- gente: queixo, pálpebras e expressões, em medidas do rosto (origem entre as orelhas) ----------
class Rosto:
    def __init__(s, c, esc=1, boca=1, abre=.35, olho=1, olhoC=(3.15, .15, 7.05), olhoR=1.22, sorriso=.03, papada=False): s.papada = papada; s.c, s.esc, s.W, s.abre, s.olho, s.oC, s.oR, s.sor = np.array(c), esc, 2.55 * boca, abre, olho, np.array(olhoC), olhoR, sorriso
    def local(s, v): return (v - s.c) / s.esc
    def linha(s, x): return -7.35 + s.sor * x * x * (1 - .06 * np.abs(x)) + .05 * np.cos(x * 2.2) - .05 - s.abre * .5
    def queixo(s, v):
        q = s.local(v); x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]; W = s.W; k = suave(.55 * W, W + 2.2, x); hw = .09 + 3.3 * k ** 1.5; ym = s.linha(np.minimum(x, W)) * (1 - suave(W, W + 2, x)) + (-1.2 - (z - .2) * .74) * suave(W, W + 2, x)
        w = suave(ym + hw, ym - hw, y); w *= np.where(x > W, suave(-2.2, 1.2, z), 1)
        if s.papada: w *= suave(-19, -9.5, y) * np.where(y < -9, suave(-1, 5, z), 1)
        else: w *= np.where(y < -10, suave(.8, 4.6, z + (y + 12) * .6), 1) * np.where(y < -10.5, suave(6.2, 4.9, x) * suave(-13.8, -12.8, y), 1)
        w[y > 2] = 0; return w
    def depois(s, W, v, g, nomes):
        w = s.queixo(v); w[g >= 10] = 0; w[g == 1] = 0; w[g == 2] = 1; w[g == 3] = .92; j, h = nomes.index('jaw'), nomes.index('head'); r = ((g > 0) & (g < 4)) | (g == 11); W[r] = 0; W[r, h] = 1
        W = W * (1 - w[:, None]); W[:, j] += w; return W
    def morfos(s, v, n, g):
        q = s.local(v); sx = np.sign(q[:, 0]) + (q[:, 0] == 0); m = q.copy(); m[:, 0] = np.abs(q[:, 0]); e = m - s.oC; r = np.linalg.norm(e, axis=1); phi = np.arctan2(e[:, 1], e[:, 2]); u = e[:, 0] / 1.42; am = np.clip(1 - u * u, 0, None); up = np.arcsin(np.clip((.50 * s.olho * am ** .75 + .06 * u) / s.oR, -1, 1)); lo = -np.arcsin(np.clip((.34 * min(s.olho, 1.25) * am ** .9 - .06 * u) / s.oR, -1, 1))
        perto = suave(s.oR + 1.0, s.oR + .32, r) * suave(1.35, .98, np.abs(u)) * (e[:, 2] > -.1) * (m[:, 2] > 4) * (g == 0)
        def gira(novo): # move a pálpebra por cima do globo
            d = np.zeros_like(q); a = (novo - phi) * perto; c, si = np.cos(a), np.sin(a); d[:, 1] = e[:, 1] * c + e[:, 2] * si - e[:, 1]; d[:, 2] = e[:, 2] * c - e[:, 1] * si - e[:, 2]; return d
        topo, fundo, fecha = 1.25, -1.25, lo + .03; meio = (up + lo) / 2; cima = phi > meio
        def lid(nu, nl): return np.where(cima, np.where(phi < topo, nu + (np.maximum(phi, up) - up) * (topo - nu) / (topo - up), phi), np.where(phi > fundo, nl + (np.minimum(phi, lo) - lo) * (fundo - nl) / (fundo - lo), phi))
        def empurra(*l): # (centro, raio, deslocamento, só acima/abaixo da boca)
            d = np.zeros_like(q)
            for c, R, t, lado in l:
                w = np.exp(-(((m - np.array(c)) / R) ** 2).sum(1)) * (g == 0) * (m[:, 2] > 0)
                if lado: ym = s.linha(np.minimum(m[:, 0], s.W)); w *= suave(-.08, .08, (m[:, 1] - ym) * lado)
                k = w[:, None] * np.array(t); k[:, 0] *= sx; d += k
            return d
        W = s.W; o = {'eyeBlinkLeft': gira(lid(fecha, lo)), 'eyeWideLeft': gira(lid(up + .20, lo - .08)),
            'browInnerUp': empurra(((1.3, 2.4, 8.6), 1.7, (.12, .62, 0), 0)), 'browDownLeft': empurra(((2.5, 2.2, 8.4), 1.9, (-.22, -.48, .12), 0), ((.6, 1.9, 8.8), .9, (-.1, -.25, .15), 0)),
            'mouthSmileLeft': empurra(((W, -7.2, 8.9), 1.7, (.75, .72, -.45), 0), ((4.4, -3.7, 7.0), 1.9, (.15, .38, .1), 0)), 'mouthFrownLeft': empurra(((W, -7.4, 8.9), 1.6, (.08, -.62, -.05), 0)),
            'mouthStretchLeft': empurra(((W, -7.4, 8.9), 1.7, (.85, -.22, -.35), 0)), 'noseSneerLeft': empurra(((1.7, -3.8, 9.3), 1.1, (.12, .42, .05), 0), ((1.3, -6.7, 9.9), 1.0, (0, .30, .1), 1)),
            'mouthUpperUpLeft': empurra(((1.2, -6.8, 9.9), 1.3, (.05, .55, .12), 1))}
        return {k: (d * s.esc).astype(np.float32) for k, d in o.items()}

def neex():
    r = Rosto((0, 164, .6), boca=.92, olho=.58, sorriso=-.022)
    def morfos(v, n, g):
        o = r.morfos(v, n, g); q = r.local(v); x, y, z = q[:, 0], q[:, 1], q[:, 2]; k = np.exp(-((x / 5.5) ** 2 + ((y + 3.5) / 6.0) ** 2)) * suave(0, 5, z) * (g < 10); d = np.zeros_like(q); a = .42 * k; d[:, 0] = x * np.cos(a) - (y + 3) * np.sin(a) - x; d[:, 1] = x * np.sin(a) + (y + 3) * np.cos(a) - (y + 3) # o rosto torce
        d[:, 1] -= 1.5 * k * suave(-4, -10, y); d[:, 0] += .35 * np.sin(y * 1.7) * k; d[:, 2] += .35 * np.sin(y * 1.1 + 1) * k; d[(g > 0) & (g < 4)] *= .5; o['distorcao'] = d.astype(np.float32); return o
    def escalas(c, e): # estampa mais nítida, calça e sapato com menos textura
        e = e.copy(); e[c[:, 1] < 88] = .72; e[(c[:, 1] > 168) & (c[:, 2] > 4)] = 1.9; e[(np.abs(c[:, 0] - 8) < 6) & (np.abs(c[:, 1] - 131) < 7) & (c[:, 2] > 3)] = 1.9; e[(np.abs(c[:, 0]) > 34) & (c[:, 1] < 103)] = 1.4; return e
    return dict(escalas=escalas, depois=r.depois, morfos=morfos, olhos=dict(raio=1.215, cor=(.085, .042, .022), vermelho=.9, seed=11))
def geraldo():
    r = Rosto((0, 168, 2.5), esc=1.03, boca=1.0, olho=.62, sorriso=-.012, papada=True)
    def escalas(c, e): e = e.copy(); e[c[:, 1] < 95] = .8; e[(np.abs(c[:, 0]) > 46) & (c[:, 1] < 104)] = 1.35; return e
    return dict(escalas=escalas, depois=r.depois, morfos=r.morfos, olhos=dict(raio=1.215 * 1.03, cor=(.070, .034, .018), vermelho=1.0, seed=23))
def stef():
    r = Rosto((0, 156.5, .8), esc=.95, boca=.88, olho=1.08, sorriso=-.014)
    def escalas(c, e): e = e.copy(); e[(c[:, 1] < 104) & (np.abs(c[:, 0]) < 26)] = .85; e[(np.abs(c[:, 0]) > 31) & (c[:, 1] < 97)] = 1.4; return e
    return dict(escalas=escalas, depois=r.depois, morfos=r.morfos, olhos=dict(raio=1.215 * .95, cor=(.42, .44, .45), vermelho=1.0, seed=31, pupila=.05))
def pablo():
    r = Rosto((0, 164.5, .6), boca=.98, olho=.84, sorriso=.012)
    def escalas(c, e): e = e.copy(); e[c[:, 1] < 84] = .62; e[(np.abs(c[:, 0]) < 8.5) & (np.abs(c[:, 1] - 121) < 9) & (c[:, 2] > 3)] = 1.7; e[(np.abs(c[:, 0]) > 37) & (c[:, 1] < 103)] = 1.3; return e
    return dict(escalas=escalas, depois=r.depois, morfos=r.morfos, olhos=dict(raio=1.215, cor=(.10, .048, .022), vermelho=.75, seed=47))
def cavalo(v, g, W, nomes, D): # a cabeça inteira é osso; só queixo, orelhas e língua mexem
    c, si = np.cos(-.62), np.sin(-.62); p = v - np.array([0, 60, 0]); q = np.stack([np.abs(p[:, 0]), c * p[:, 1] - si * p[:, 2], si * p[:, 1] + c * p[:, 2]], 1) / .92; x, y, z = q.T
    ke, kd = nomes.index('ear.L'), nomes.index('ear.R'); ore = np.minimum(D[:, ke], D[:, kd]) < np.where(y > 9.2, 2.0, 0); cab = ((z > 9) | ((z > -5) & (y > 1.5))) & ~ore; so(W, cab, nomes, {'head': 1.0})
    ang = np.arctan2(-(y + 1.5), z - 5.0); k = mistura(.16, .035, 30, 41, z); w = suave(.105 - k, .105 + k, ang) * suave(-3, 9, z) * suave(2.9, 1.7, ang); r = w > 0; W[r] *= (1 - w[r])[:, None]; W[r, nomes.index('jaw')] += w[r]
    so(W, g == 1, nomes, {'head': 1.0}); so(W, g == 2, nomes, {'jaw': 1.0}); a = np.arctan2(1, 1) * 0 - .17; qy = np.cos(a) * (y + 1.5) - np.sin(a) * (z - 5) - 1.5; qz = np.sin(a) * (y + 1.5) + np.cos(a) * (z - 5) + 5; t1 = suave(40, 47, qz); t2 = suave(-3.9, -6.5, qy) * suave(52, 53.5, qz); so(W, g == 3, nomes, {'jaw': 1 - t1, 'lingua01': t1 * (1 - t2), 'lingua02': t1 * t2}); return W, (g > 0) | (cab & (w <= 0)) | (w >= 1)
def mistura(a, b, x0, x1, x): return a + (b - a) * suave(x0, x1, x)
def pecas(tabela, espelho): # boneco de peças duras: cada peça segue um osso só
    def f(v, g, W, nomes, D):
        for k, n in tabela.items():
            for l in (0, 1): r = (g // 2 == k) & (g % 2 == l); so(W, r, nomes, {(n + ('.R' if l else '.L') if n in espelho else n): 1.0})
        return W, np.ones(len(v), bool)
    return f
DOLL = {1: 'head', 2: 'jaw', 3: 'head', 4: 'rabo01', 5: 'rabo02', 6: 'spine01', 7: 'spine01', 8: 'upperarm01', 9: 'lowerarm01', 10: 'wrist', 11: 'upperleg01', 12: 'lowerleg01', 13: 'foot', 14: 'head', 15: 'head', 16: 'jaw', 17: 'head', 18: 'spine01', 19: 'spine01'}
def crinaCavalo(v, nm, g): # a franja anda com a cabeça; a crina, com o pescoço
    W = np.zeros((len(v), len(nm))); y = v[:, 1]; a = suave(12, 28, y); b = suave(32, 50, y); W[:, nm.index('neck01')] = 1 - a; W[:, nm.index('neck02')] = a * (1 - b); W[:, nm.index('neck03')] = b; h = (g & 1) == 0; W[h] = 0; W[h, nm.index('head')] = 1; return W
def cabeloStef(v, nm, g): # a parte da frente balança solta na cabeça; a de trás acompanha as costas
    W = np.zeros((len(v), len(nm))); y = v[:, 1]; k = suave(140, 149, y); W[:, nm.index('head')] = k; al = [('spine05', 94), ('spine04', 105), ('spine03', 116), ('spine02', 126), ('spine01', 137)]; r = np.zeros((len(v), 5)); c = np.array([a[1] for a in al]); x = np.clip(y, c[0], c[-1]); i = np.clip(np.searchsorted(c, x) - 1, 0, 3); f = (x - c[i]) / (c[i + 1] - c[i]); r[np.arange(len(v)), i] = 1 - f; r[np.arange(len(v)), i + 1] += f
    for j, a in enumerate(al): W[:, nm.index(a[0])] = r[:, j] * (1 - k)
    h = (g & 1) == 0; W[h] = 0; W[h, nm.index('head')] = 1; return W
PARES = ('rabo01', 'rabo02', 'upperarm01', 'lowerarm01', 'wrist', 'upperleg01', 'lowerleg01', 'foot')
AJUSTES = {'dollzita': dict(duro=True, pesos=pecas(DOLL, PARES), olhos=dict(raio=5.1, cor=(.05, .26, .42), vermelho=.25, seed=83, pupila=.12, zoom=1.7, branco=(.66, .62, .56), nomes=('eye.L', 'eye.R', 'eye.C'), raios=(1, 1, .66))), 'ripduck': dict(duro=True, pesos=pecas({1: 'corpo', 2: 'head', 3: 'jaw', 4: 'head', 5: 'head', 6: 'head'}, ())), 'bennet': dict(pesos=bennet), 'cavalo': dict(pesos=cavalo, olhos=dict(raio=2.5 * .92, cor=(.075, .030, .012), vermelho=1.0, seed=71, pupila=.10, zoom=1.35)), 'neex': neex(), 'geraldo': geraldo(), 'stef': stef(), 'pablo': pablo()}
CABELO = {'stef': cabeloStef, 'cavalo': crinaCavalo}
