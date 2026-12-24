"""Desvira as peças que avesso.py achou, sem mexer no recorte da luz. desvira.py <pasta> <avesso.json> <pasta das luzes>
Escreve também os trabalhos que calculam de novo só a luz dessas peças (<trabalho>_r.json)."""
import sys, json, pickle, os
import numpy as np
D, A, L = sys.argv[1:4]; r = json.load(open(A)); v = {}
for q in r:
    if q['avesso'] >= 4 and q['avesso'] >= .8 * q['total']: v.setdefault(q['de'][0], []).append(q['de'][1])
for z in ('quarto', 'casa', 'fora'):
    f = f'{D}/uv_{z}.pkl'; U = pickle.load(open(f, 'rb')); n = 0
    for i in v.get(z, []):
        if U[i].get('virada'): continue
        U[i]['t'] = U[i]['t'][:, ::-1].copy(); U[i]['n'] = -U[i]['n']; U[i]['virada'] = True; n += 1
    pickle.dump(U, open(f, 'wb')); ix = [i for i, p in enumerate(U) if p.get('virada')]; print(z, 'viradas agora', n, 'ao todo', len(ix))
    for t in 'abc':
        j = f'{L}/{z}_{t}_f.json'
        if os.path.exists(j): J = json.load(open(j)); J['so'] = ix; json.dump(J, open(j.replace('_f.json', '_r.json'), 'w'))
