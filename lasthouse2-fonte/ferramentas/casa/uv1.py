"""Segundo recorte (uv1) de cada zona, para a luz calculada. uso: uv1.py <pasta> zona:lado:pontos_por_metro ..."""
import sys, pickle, time
import numpy as np, xatlas
from concurrent.futures import ProcessPoolExecutor
D = sys.argv[1]
def faz(a):
    z, lado, ppm = a; lado, ppm = int(lado), float(ppm); d = pickle.load(open(D + '/pecas.pkl', 'rb')); ps = [p for p in d['pecas'] if p['zona'] == z and not p['nome'] and not p.get('chao')]; t0 = time.time(); at = xatlas.Atlas()
    for p in ps: at.add_mesh((p['v'] * p['dens']).astype(np.float32), p['t'].astype(np.uint32), p['n'].astype(np.float32))
    c = xatlas.ChartOptions(); c.max_iterations = 1; c.normal_deviation_weight = 2.; c.max_cost = 4.; k = xatlas.PackOptions(); k.padding = 2; k.bilinear = True; k.bruteForce = False; k.create_image = False; k.resolution = lado; k.texels_per_unit = ppm; k.max_chart_size = lado - 8
    for _ in range(9): # procura a maior densidade que cabe em uma folha só
        at.generate(c, k)
        if at.atlas_count <= 1 and at.height <= lado: break
        k.texels_per_unit *= .93
    s = []
    for i, p in enumerate(ps):
        m, t, u = at[i]; q = {k2: v for k2, v in p.items() if k2 not in 'vnutc' and k2 not in ('metal', 'asp', 'rel')}; q.update(v=p['v'][m], n=p['n'][m], u=p['u'][m], c=p['c'][m], metal=p['metal'][m], asp=p['asp'][m], rel=p['rel'][m], t=t.astype(np.int32), u1=(u * np.array([at.width, at.height]) / lado).astype(np.float32) if u.max() <= 1.0001 else (u / lado).astype(np.float32)); s.append(q)
    print(z, 'densidade', round(k.texels_per_unit, 1), 'folhas', at.atlas_count, at.width, 'x', at.height, 'uso', round(float(at.utilization), 3), 'recortes', at.chart_count, 'vértices', sum(len(q['v']) for q in s), round(time.time() - t0, 1), 's', flush=True); pickle.dump(s, open(f'{D}/uv_{z}.pkl', 'wb'))
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: list(ex.map(faz, [a.split(':') for a in sys.argv[2:]]))
