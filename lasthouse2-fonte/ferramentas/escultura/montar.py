#!/usr/bin/env python3
"""Transforma a escultura em personagem do jogo: malha leve -> recorte da pele (UV) -> textura calculada -> ossos -> arquivo .glb
uso: montar.py <nome> <pasta de trabalho> <destino.glb> [tamanho da textura] [--so-pintar]"""
import io, json, os, struct, subprocess, sys, time
import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as spl
from PIL import Image

T0 = time.time()
def diz(*a): print(f'[{time.time() - T0:5.1f}s]', *a, flush=True)
def suave(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def ler(base):
    v = np.fromfile(base + '.v', '<f4').reshape(-1, 3); n = np.fromfile(base + '.n', '<f4').reshape(-1, 3)
    t = np.fromfile(base + '.t', '<i4').reshape(-1, 3); g = np.fromfile(base + '.g', 'u1')
    return v, n, t, g

# ---------- recorte da pele: o rosto recebe mais textura que o resto ----------
def recortar(v, n, t, foco, N, escalas=None):
    import xatlas
    c, R, esc = np.array(foco[:3]), foco[3], foco[4]; p = v.copy(); ct = v[t].mean(1); es = np.ones(len(t))
    if R > 0: es[np.linalg.norm(ct - c, axis=1) < R] = esc
    if escalas: es = escalas(ct, es)
    area = (np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1) * es ** 2).sum() / 2
    e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); A = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(p),) * 2).tocsr(); A.data[:] = 1; dg = np.asarray(A.sum(1)).ravel(); dg[dg == 0] = 1; S = sp.diags(1 / dg) @ A; q = p.astype(np.float64)
    for _ in range(6):
        for l in (.6, -.63): q = q + l * (S @ q - q) # recorta uma cópia alisada: menos pedaços
    p = q.astype(np.float32); tpu = np.sqrt(N * N * .5 / area); grupos = []
    for k in np.unique(es): f = t[es == k]; gv, inv = np.unique(f, return_inverse=True); grupos.append((gv, inv.reshape(-1, 3).astype(np.uint32), float(k)))
    def faz(tpu, res):
        a = xatlas.Atlas()
        for gv, gt, k in grupos: a.add_mesh((p[gv] * k).astype(np.float32), gt, n[gv].astype(np.float32))
        co = xatlas.ChartOptions(); co.max_cost = 16; co.normal_deviation_weight = 1.0; po = xatlas.PackOptions(); po.padding = max(2, round(4 * N / 2048)); po.texels_per_unit = float(tpu); po.resolution = res; po.bilinear = True; a.generate(co, po); return a
    a = faz(tpu, 0); tpu *= N / max(a.width, a.height)
    for _ in range(6):
        a = faz(tpu, 0)
        if max(a.width, a.height) <= N: break
        tpu *= min(.99, N / max(a.width, a.height))
    ms, iss, us, b0 = [], [], [], 0
    for x, (gv, gt, k) in enumerate(grupos): m, i, uv = a[x]; ms.append(gv[np.asarray(m, np.int64)]); iss.append(np.asarray(i, np.int64).reshape(-1, 3) + b0); us.append(np.asarray(uv, np.float32)); b0 += len(m)
    m, i, uv = np.concatenate(ms), np.concatenate(iss), np.concatenate(us)
    uv = (uv if uv.max() > 1.5 else uv * np.array([a.width, a.height], np.float32)) / N
    diz(f'recorte: {a.chart_count} pedacos, {tpu:.1f} pontos por cm no corpo, {tpu * esc:.1f} no rosto, {a.width}x{a.height}')
    return np.asarray(m, np.int64), np.asarray(i, np.int32).reshape(-1, 3), uv

# ---------- ossos ----------
def lerOssos(base):
    o = []
    for l in open(base + '.ossos'):
        p = l.split(); f = list(map(float, p[2:])); o.append(dict(nome=p[0], pai=p[1], a=np.array(f[0:3]), b=np.array(f[3:6]), z=np.array(f[6:9]), raio=f[9], macio=f[10]))
    return o

def pesos(v, t, g, ossos, ajuste, depois=None):
    """cada ponto começa preso ao osso mais perto; depois a influência se espalha pela pele, como calor"""
    nv, nb = len(v), len(ossos); D = np.empty((nv, nb))
    for k, o in enumerate(ossos):
        ba = o['b'] - o['a']; h = np.clip(((v - o['a']) @ ba) / (ba @ ba), 0, 1); D[:, k] = np.linalg.norm(v - o['a'] - h[:, None] * ba, axis=1) / o['raio']
        if o['nome'].endswith('.L'): D[v[:, 0] < -.5, k] = 1e6
        if o['nome'].endswith('.R'): D[v[:, 0] > .5, k] = 1e6
    nomes = [o['nome'] for o in ossos]; W0 = np.zeros((nv, nb)); 
    for k, n in enumerate(nomes):
        if n.startswith('eye') or n.startswith('lingua') or (depois and n == 'jaw'): D[:, k] = 1e6
        if n == 'jaw': D[(v[:, 2] < ossos[k]['a'][2] - 4) | (np.abs(v[:, 0]) > 15), k] = 1e6 # costas e ombros não são queixo
        if n.startswith(('spine', 'clavicle', 'upperarm', 'neck')) and 'head' in nomes: # do queixo para cima o rosto é só da cabeça: o peito não puxa o nariz
            c = ossos[nomes.index('head')]['a']; D[((v[:, 1] - c[1]) + .6 * (v[:, 2] - c[2]) > (3 if n.startswith('neck') else 0)) & (np.abs(v[:, 0]) < 16), k] = 1e6
    W0[np.arange(nv), D.argmin(1)] = 1
    fixo = np.zeros(nv, bool)
    if ajuste: W0, fixo = ajuste(v, g, W0, nomes, D)
    mac = W0 @ np.array([o['macio'] for o in ossos])
    e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); L2 = ((v[e[:, 0]] - v[e[:, 1]]) ** 2).sum(1) + 1e-4; k = (2 / 3) * mac[e[:, 0]] * mac[e[:, 1]] / L2
    k[fixo[e[:, 0]] & fixo[e[:, 1]]] = 0; A = sp.coo_matrix((np.r_[k, k], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(nv, nv)).tocsr(); dg = np.asarray(A.sum(1)).ravel(); M = sp.diags(1 + dg) - A
    M = M.tolil(); 
    for i in np.nonzero(fixo)[0]: M.rows[i] = [i]; M.data[i] = [1.0]
    f = spl.splu(M.tocsc()); W = np.clip(f.solve(W0), 0, None); W /= W.sum(1, keepdims=True); return depois(W, v, g, nomes) if depois else W

def quatro(W):
    i = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255 + 1e-6).astype(int); resto = 255 - q.sum(1); fr = w * 255 - q; ordem = np.argsort(-fr, axis=1)
    for c in range(4): r = resto > c; q[np.nonzero(r)[0], ordem[r, c]] += 1
    i = np.where(q > 0, i, 0); return i.astype(np.uint8), q.astype(np.uint8)

# ---------- arquivo .glb ----------
def quat(R):
    m = R; tr = m[0, 0] + m[1, 1] + m[2, 2]
    if tr > 0: s = np.sqrt(tr + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]: s = np.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2; q = [s / 4, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s]
    elif m[1, 1] > m[2, 2]: s = np.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2; q = [(m[0, 1] + m[1, 0]) / s, s / 4, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s]
    else: s = np.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2; q = [(m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, s / 4, (m[1, 0] - m[0, 1]) / s]
    q = np.array(q); return q / np.linalg.norm(q)

class Glb:
    def __init__(s): s.j = dict(asset=dict(version='2.0', generator='oficina de escultura'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], skins=[], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization']); s.b = bytearray()
    def vista(s, dados, alvo=None):
        while len(s.b) % 4: s.b.append(0)
        d = dict(buffer=0, byteOffset=len(s.b), byteLength=len(dados)); 
        if alvo: d['target'] = alvo
        s.b += dados; s.j['bufferViews'].append(d); return len(s.j['bufferViews']) - 1
    def acesso(s, a, tipo, comp, alvo=34962, norm=False, lim=False):
        d = dict(bufferView=s.vista(a.tobytes(), alvo), componentType=comp, count=len(a) if tipo != 'SCALAR' else a.size, type=tipo)
        if norm: d['normalized'] = True
        if lim: d['min'] = [float(x) for x in a.min(0)]; d['max'] = [float(x) for x in a.max(0)]
        s.j['accessors'].append(d); return len(s.j['accessors']) - 1
    def esparso(s, d): # morfo: só guarda os pontos que mexem
        i = np.nonzero(np.abs(d).max(1) > 3e-5)[0]; i = i if len(i) else np.array([0]); q = d[i].astype('<f4'); a = s.vista(i.astype('<u4').tobytes()); b = s.vista(q.tobytes())
        s.j['accessors'].append(dict(componentType=5126, count=len(d), type='VEC3', min=[float(x) for x in np.minimum(q.min(0), 0)], max=[float(x) for x in np.maximum(q.max(0), 0)], sparse=dict(count=len(i), indices=dict(bufferView=a, componentType=5125), values=dict(bufferView=b)))); return len(s.j['accessors']) - 1
    def imagem(s, dados, mime, ext=None):
        s.j['images'].append(dict(bufferView=s.vista(dados), mimeType=mime)); i = len(s.j['images']) - 1; t = dict(sampler=0)
        if ext: t['extensions'] = {ext: dict(source=i)}
        else: t['source'] = i
        if ext and ext not in s.j['extensionsUsed']: s.j['extensionsUsed'].append(ext); s.j['extensionsRequired'].append(ext)
        s.j['textures'].append(t); return len(s.j['textures']) - 1
    def malha(s, nome, v, n, t, uv, J, W, mat, cor=None, morfos=None):
        n8 = np.zeros((len(n), 4), np.int8); n8[:, :3] = np.round(n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9) * 127)
        at = dict(POSITION=s.acesso((v * .01).astype('<f4'), 'VEC3', 5126, lim=True), NORMAL=len(s.j['accessors']))
        bv = s.vista(n8.tobytes(), 34962); s.j['bufferViews'][bv]['byteStride'] = 4; s.j['accessors'].append(dict(bufferView=bv, componentType=5120, normalized=True, count=len(n), type='VEC3'))
        if uv is not None: at['TEXCOORD_0'] = s.acesso(np.round(np.clip(uv, 0, 1) * 65535).astype('<u2'), 'VEC2', 5123, norm=True)
        if cor is not None: at['COLOR_0'] = s.acesso(np.round(np.clip(cor, 0, 1) * 255).astype(np.uint8), 'VEC4', 5121, norm=True)
        if J is not None: at['JOINTS_0'] = s.acesso(J, 'VEC4', 5121); at['WEIGHTS_0'] = s.acesso(W, 'VEC4', 5121, norm=True)
        p = dict(attributes=at, indices=s.acesso(t.astype('<u2' if len(v) < 65536 else '<u4').ravel(), 'SCALAR', 5123 if len(v) < 65536 else 5125, 34963), material=mat)
        m = dict(name=nome, primitives=[p])
        if morfos: p['targets'] = [dict(POSITION=s.esparso(d * .01)) for d in morfos.values()]; m['extras'] = dict(targetNames=list(morfos)); m['weights'] = [0.0] * len(morfos)
        s.j['meshes'].append(m); return len(s.j['meshes']) - 1
    def gravar(s, arq):
        for k in list(s.j):
            if s.j[k] == []: del s.j[k]
        while len(s.b) % 4: s.b.append(0)
        s.j['buffers'] = [dict(byteLength=len(s.b))]; js = json.dumps(s.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        with open(arq, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(s.b)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(s.b), b'BIN\0') + bytes(s.b))

def montarOssos(g, ossos, centro):
    mundo, idx, inv = {}, {}, []; g.j['nodes'].append(dict(name='root', translation=[float(x) * .01 for x in centro])); idx['root'] = len(g.j['nodes']) - 1; M = np.eye(4); M[:3, 3] = np.array(centro) * .01; mundo['root'] = M; ordem = [idx['root']]; inv.append(np.linalg.inv(M))
    for o in ossos:
        pai = 'root' if o['pai'] == 'raiz' else o['pai']; y = o['b'] - o['a']; y = y / np.linalg.norm(y); z = o['z'] - y * (o['z'] @ y); z = z / np.linalg.norm(z); x = np.cross(y, z); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, y, z, o['a'] * .01; mundo[o['nome']] = M; loc = np.linalg.inv(mundo[pai]) @ M
        g.j['nodes'].append(dict(name=o['nome'], translation=[float(k) for k in loc[:3, 3]], rotation=[float(k) for k in quat(loc[:3, :3])])); i = len(g.j['nodes']) - 1; idx[o['nome']] = i; g.j['nodes'][idx[pai]].setdefault('children', []).append(i); ordem.append(i); inv.append(np.linalg.inv(M))
    ibm = np.array([m.T for m in inv], '<f4').reshape(-1, 16); g.j['skins'].append(dict(joints=ordem, skeleton=idx['root'], inverseBindMatrices=g.acesso(ibm, 'MAT4', 5126, None))); return idx['root']

def img(base, ext, N, fmt, **k):
    a = Image.fromarray(np.fromfile(base + ext, 'u1').reshape(N, N, 3)); a = a.resize((k.pop('lado', N),) * 2, Image.LANCZOS) if k.get('lado') else a; k.pop('lado', None); b = io.BytesIO(); a.save(b, fmt, **k); return b.getvalue()

def principal():
    from ajustes import AJUSTES, CABELO
    nome, base, destino = sys.argv[1], os.path.join(sys.argv[2], sys.argv[1]), sys.argv[3]; N = int(sys.argv[4]) if len(sys.argv) > 4 else 1024; exe = os.path.join(sys.argv[2], '..', 'prev', nome); so = '--so-pintar' in sys.argv
    if not so: print(subprocess.run([exe, 'malha', base], check=True, capture_output=True, text=True).stdout.strip())
    v, n, t, g = ler(base); foco = list(map(float, open(base + '.uvfoco').read().split())); ossos = lerOssos(base)
    if not so or not os.path.exists(base + '.uvv'):
        m, i, uv = recortar(v, n, t, foco, N, AJUSTES.get(nome, {}).get('escalas')); np.save(base + '_m.npy', m); v[m].astype('<f4').tofile(base + '.uvv'); n[m].astype('<f4').tofile(base + '.uvn'); uv.tofile(base + '.uvu'); i.tofile(base + '.uvt')
    m = np.load(base + '_m.npy'); i = np.fromfile(base + '.uvt', '<i4').reshape(-1, 3); uv = np.fromfile(base + '.uvu', '<f4').reshape(-1, 2)
    print(subprocess.run([exe, 'assar', base, str(N)], check=True, capture_output=True, text=True).stdout.strip()); diz('textura pronta')
    aj = AJUSTES.get(nome, {}); W = pesos(v, t, g, ossos, aj.get('pesos'), aj.get('depois')); J, Q = quatro(W); J = J + 1; diz('ossos presos')
    gl = Glb(); cor = img(base, '.cor', N, 'WEBP', quality=88, method=5); nor = img(base, '.nor', N, 'AVIF', quality=74, subsampling='4:4:4', speed=5); orm = img(base, '.orm', N, 'WEBP', quality=84, method=5, lado=N // 2)
    a, b, c = gl.imagem(cor, 'image/webp', 'EXT_texture_webp'), gl.imagem(nor, 'image/avif', 'EXT_texture_avif'), gl.imagem(orm, 'image/webp', 'EXT_texture_webp')
    gl.j['materials'].append(dict(name='esculpido', pbrMetallicRoughness=dict(baseColorTexture=dict(index=a), metallicRoughnessTexture=dict(index=c), metallicFactor=0, roughnessFactor=1), normalTexture=dict(index=b), occlusionTexture=dict(index=c)))
    raiz = montarOssos(gl, ossos, ossos[0]['a']); nos = [raiz]
    morf = aj['morfos'](v, n, g) if 'morfos' in aj else None
    Jm, Qm = J[m], Q[m]
    if aj.get('duro'): # peças duras: o triângulo que ligava duas peças fica inteiro em uma delas (nada estica quando a peça gira)
        b = W.argmax(1)[m]; tb = b[i]; dono = np.where(tb[:, 1] == tb[:, 2], tb[:, 1], tb[:, 0]); extra = {}; novos = []
        for k in np.nonzero((tb != dono[:, None]).any(1))[0]:
            for c in range(3):
                if tb[k, c] != dono[k]:
                    q = (int(i[k, c]), int(dono[k]))
                    if q not in extra: extra[q] = len(m) + len(novos); novos.append(q)
                    i[k, c] = extra[q]
        if novos: x = np.array(novos); m = np.r_[m, m[x[:, 0]]]; uv = np.vstack([uv, uv[x[:, 0]]]); Jx = np.zeros((len(x), 4), Jm.dtype); Jx[:, 0] = x[:, 1] + 1; Qx = np.zeros((len(x), 4), Qm.dtype); Qx[:, 0] = 255; Jm, Qm = np.vstack([Jm, Jx]), np.vstack([Qm, Qx]); diz(f'{len(novos)} pontos separados entre pecas')
    gl.malha('esculpido', v[m], n[m], i, uv, Jm, Qm, 0, morfos={k: d[m] for k, d in morf.items()} if morf else None); gl.j['nodes'].append(dict(name='esculpido', mesh=0, skin=0)); nos.append(len(gl.j['nodes']) - 1)
    if os.path.exists(base + '_cabelo.v'):
        cv, cn, ct, cg = ler(base + '_cabelo'); cu = np.fromfile(base + '_cabelo.u', '<f4').reshape(-1, 2); luz = np.fromfile(base + '_cabelo.c', '<f4'); gl.j['materials'].append(dict(name='cabelo', pbrMetallicRoughness=dict(baseColorFactor=[.02, .018, .017, 1], metallicFactor=0, roughnessFactor=.42), doubleSided=True))
        nomes = [o['nome'] for o in ossos]; Wc = CABELO.get(nome, lambda v, nm, g: np.eye(len(nm))[np.full(len(v), nm.index('head'))])(cv, nomes, cg); Jc, Qc = quatro(Wc); cor4 = np.repeat(luz[:, None], 4, 1); cor4[:, 3] = 1; cor4[:, 1] = cg / 255
        gl.malha('cabelo', cv, cn, ct, np.stack([cu[:, 0], np.clip(cu[:, 1], 0, 1)], 1), Jc + 1, Qc, 1, cor=cor4); gl.j['nodes'].append(dict(name='cabelo', mesh=1, skin=0)); nos.append(len(gl.j['nodes']) - 1)
    if 'olhos' in aj: # globos dos olhos: malha própria, presa nos ossos do olhar
        from olhos import globos; ev, en, et, eu, lado, tex = globos({o['nome']: o['a'] for o in ossos}, dirs={o['nome']: o['b'] - o['a'] for o in ossos} if nome == 'cavalo' else None, **aj['olhos']); nm = [o['nome'] for o in ossos]; Je = np.zeros((len(ev), 4), np.uint8); Je[:, 0] = np.array([nm.index(q) for q in aj['olhos'].get('nomes', ('eye.L', 'eye.R'))])[lado] + 1; Qe = np.zeros((len(ev), 4), np.uint8); Qe[:, 0] = 255; b = io.BytesIO(); Image.fromarray(tex).save(b, 'WEBP', quality=92, method=6)
        gl.j['materials'].append(dict(name='olhos', pbrMetallicRoughness=dict(baseColorTexture=dict(index=gl.imagem(b.getvalue(), 'image/webp', 'EXT_texture_webp')), metallicFactor=0, roughnessFactor=.1))); gl.malha('olhos', ev, en, et, eu, Je, Qe, len(gl.j['materials']) - 1); gl.j['nodes'].append(dict(name='olhos', mesh=len(gl.j['meshes']) - 1, skin=0)); nos.append(len(gl.j['nodes']) - 1)
    gl.j['scenes'][0]['nodes'] = nos; gl.gravar(destino); diz(f'{destino}: {os.path.getsize(destino) / 1e6:.2f} MB (cor {len(cor) // 1024} kB, relevo {len(nor) // 1024} kB, brilho {len(orm) // 1024} kB), {len(i)} triangulos')

if __name__ == '__main__': sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); principal()
