"""Globos dos olhos: malha com a córnea saltada e textura pintada fio a fio."""
import numpy as np
def ruido(x, y, s):
    r = np.random.default_rng(s); g = r.random((64, 64)); X, Y = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - X, y - Y; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); a = lambda i, j: g[(Y + j) % 64, (X + i) % 64]
    return (a(0, 0) * (1 - u) + a(1, 0) * u) * (1 - v) + (a(0, 1) * (1 - u) + a(1, 1) * u) * v
def suave(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def textura(cor, N=256, vermelho=.5, seed=5, pupila=.115, branco=(.62, .57, .53), zoom=1.0):
    y, x = np.mgrid[0:N, 0:N]; x = (x + .5) / N * 2 - 1; y = (y + .5) / N * 2 - 1; r = np.hypot(x, y) / zoom; a = np.arctan2(y, x); img = np.ones((N, N, 3)) * np.array(branco)
    veia = np.zeros((N, N))
    for k in range(5): w = ruido(a * (4 + k * 2) + 30 + 1.6 * ruido(r * 7 + k, a * 2 + 9, seed + 20 + k), r * 2.2 + k * 7, seed + k); veia = np.maximum(veia, suave(.93, 1.0, 1 - np.abs(2 * w - 1)) * suave(.32, .75, r) * (1 - .12 * k))
    img = img * (1 - veia[..., None] * np.array([.25, .80, .78]) * vermelho); img *= 1 - suave(.42, .95, r)[..., None] * np.array([.35, .62, .62]) * (.35 + .65 * vermelho); img *= (.94 + .10 * ruido(x * 5 + 9, y * 5 + 9, seed + 40))[..., None]
    fib = .55 * ruido(a * 22 + 80, r * 9, seed + 50) + .45 * ruido(a * 48 + 170, r * 5, seed + 51); iris = np.array(cor) * (.45 + 1.15 * fib)[..., None]; iris *= (1 + .55 * suave(.20, .14, r))[..., None]; iris *= (1 - .75 * suave(.24, .305, r))[..., None]; m = suave(.312, .288, r)[..., None]; img = img * (1 - m) + iris * m
    img *= (1 - .62 * suave(.02, .34, -y) - .22 * suave(.10, .36, y))[..., None]; m = suave(pupila + .012, pupila - .012, r)[..., None]; img = img * (1 - m) + .004 * m; img = np.clip(img, 0, 1); s = np.where(img <= .0031308, img * 12.92, 1.055 * img ** (1 / 2.4) - .055); return (s * 255 + .5).astype(np.uint8)
def olhar(d): # gira o +z para a direção do osso do olho
    d = d / np.linalg.norm(d); v = np.cross([0, 0, 1.0], d); c = d[2]; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def globos(ossos, raio, dirs=None, nomes=('eye.L', 'eye.R'), raios=(1, 1, 1), **k):
    NA, NB = 24, 14; vs, ns, uv, ts, lado = [], [], [], [], []; th = np.radians(112) * (np.arange(NB + 1) / NB) ** .9
    for l, nome in enumerate(nomes):
        b0 = len(vs); G = olhar(dirs[nome]) if dirs else np.eye(3)
        for j in range(NB + 1):
            for i in range(NA):
                f = 2 * np.pi * i / NA; d = np.array([np.sin(th[j]) * np.cos(f), np.sin(th[j]) * np.sin(f), np.cos(th[j])]); d = G @ d; r = raio * raios[l] * (1 + .035 * np.exp(-(th[j] / .42) ** 4)); vs.append(ossos[nome] + d * r); ns.append(d); R = th[j] / np.radians(100); uv.append([.5 + .5 * R * np.cos(f), .5 - .5 * R * np.sin(f)]); lado.append(l)
        for j in range(NB):
            for i in range(NA): a, b = b0 + j * NA + i, b0 + j * NA + (i + 1) % NA; ts += [[a, a + NA, b + NA], [a, b + NA, b]] if j else [[a, a + NA, b + NA]]
    return np.array(vs, np.float32), np.array(ns, np.float32), np.array(ts, np.int32), np.clip(np.array(uv, np.float32), 0, 1), np.array(lado), textura(**k)
