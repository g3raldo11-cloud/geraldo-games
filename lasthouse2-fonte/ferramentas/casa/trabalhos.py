"""Lista das luzes calculadas. uso: trabalhos.py <pasta de saída>"""
import json, sys
S = sys.argv[1].rstrip('/') + '/'
R, G, B = [1, 0, 0], [0, 1, 0], [0, 0, 1]
P = lambda p, w, c, r=.03: dict(tipo='POINT', pos=p, w=w, r=r, cor=c)
A = lambda p, d, t, w, c: dict(tipo='AREA', pos=p, dir=d, tam=t, w=w, cor=c)
sol = lambda d, w, a, c: dict(tipo='SUN', dir=d, w=w, ang=a, cor=c)
jan = lambda x, y, l, h, w, c, s=1: A([x, y, 1.99 if s > 0 else -4.79], [0, 0, s], [l, h], w, c)
mon = lambda w, c: A([-.35, 1.105, -1.272], [0, 0, 1], [.7, .394], w, c)
led = lambda w, c: [A([.30, 2.478, -1.772], [0, -.5, 1], [3.5, .02], w, c), A([2.072, 2.478, -.35], [-1, -.5, 0], [2.8, .02], w * .8, c)]
LUA, SOL = [-.28, -.52, -.81], [-.55, -.18, -.82]
T = {
    'quarto_a': dict(com=['porta_quarto'], luzes=[mon(10, R), *led(8, G), A([-.35, 1.10, -1.368], [0, 0, -1], [.5, .22], 5, B)]),
    'quarto_b': dict(com=[], luzes=[P([.82, .988, -1.55], 11, R, .028), sol(LUA, 1., 1.6, G), P([-2.77, 2.38, -1.3], 16, B)], ceu=[0, .06, 0]),
    'quarto_c': dict(com=['porta_quarto'], luzes=[sol(SOL, 1., 2., R)], ceu=[0, 1, 0]),
    'casa_a': dict(com=['porta_frente', 'porta_fundos'], luzes=[P([-2.77, 2.38, -1.3], 16, R), P([-.9, 2.49, -3.27], 18, G), P([-5.3, 2.38, -1.2], 30, B)]),
    'casa_b': dict(com=['porta_frente', 'porta_fundos'], luzes=[A([-3.90, .775, .87], [-1, 0, 0], [.40, .30], 8, R), sol(LUA, 1., 1.6, G), mon(10, B), P([.82, .988, -1.55], 9, B), *led(5, B)], ceu=[0, .06, 0]),
    'casa_c': dict(com=['porta_frente', 'porta_fundos'], luzes=[sol(SOL, 1., 2., R)], ceu=[0, 1, 0]),
}
F = {
    'fora_a': dict(luzes=[sol(LUA, 1., 1., R), P([-4.42, 2.13, 2.17], 26, G, .05), jan(1.15, 1.525, 1.1, 1.05, 6, B)]),
    'fora_b': dict(luzes=[jan(-6.35, 1.475, .72, .95, 6, R), jan(-6.16, 1.62, .80, .72, 4, R, -1), sol(SOL, 1., 2., B)], ceu=[0, 1, 0]),
}
def grava(n, v, **k): json.dump(dict(v, saida=S + n, **k), open(S + n + '.json', 'w'))
for k, v in T.items():
    z = k.split('_')[0]
    for q, (l, a) in dict(p=(512, 20), f=(1536, 144)).items(): grava(f'{k}_{q}', v, alvo=z, lado=l, amostras=a)
    grava(f'{k}_s', v, alvo='sondas_' + z, lado=64, amostras=400)
for k, v in F.items():
    grava(f'{k}_s', v, alvo='sondas_fora', com=['porta_frente', 'porta_fundos'], mata=420, raio=46, lado=64, amostras=300)
    for alvo in ('fora', 'chao'):
        for q, (l, a) in dict(p=(512, 16), f=(1536 if alvo == 'fora' else 1024, 120)).items(): grava(f'{k.replace("fora", alvo)}_{q}', v, alvo=alvo, com=['porta_frente', 'porta_fundos'], mata=420, raio=46, lado=l, amostras=a)
