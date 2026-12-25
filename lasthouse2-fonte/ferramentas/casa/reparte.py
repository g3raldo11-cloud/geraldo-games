"""Reparte os pacotes da casa para o jogo abrir depressa pela internet (rodar depois do empacota.py).
uso: reparte.py <pasta public/assets/casa>
- geo_pecas.bin: portas, cortinas, árvores e chão (pouco peso, e o jogo precisa deles para montar as regras)
- geo_casa.bin e geo_fora.bin ficam só com as malhas paradas, que chegam com o jogo já aberto
- cam_p.bin e luz_p.bin: as texturas e a luz do quarto em tamanho pequeno, para a primeira imagem"""
import gzip, io, json, struct, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
P = sys.argv[1] + '/'; LADO = 256; LADO_LUZ = 768


def abrir(nome):
    c = gzip.decompress(open(P + nome, 'rb').read()); k = struct.unpack('<I', c[:4])[0]
    return json.loads(c[4:4 + k]), c[4 + k:]


def gravar(nome, malhas, extra):
    o = 0; ix = []; bs = []
    for m, dados in malhas:
        partes = {}
        for k, (de, tam, *passo) in m['partes'].items(): bs.append(dados[de:de + tam]); partes[k] = [o, tam, *passo]; o += tam
        ix.append(dict(m, partes=partes))
    j = json.dumps(dict(extra, malhas=ix), separators=(',', ':')).encode()
    b = gzip.compress(struct.pack('<I', len(j)) + j + b''.join(bs), 9, mtime=0); open(P + nome, 'wb').write(b); print(f'{nome:16s} {len(b) / 1e6:.2f} MB, {len(ix)} malhas')


casa, dc = abrir('geo_casa.bin'); fora, df = abrir('geo_fora.bin')
if any(m['tipo'] != 'fixo' for m in casa['malhas'] + fora['malhas']):
    para = lambda ix, d, fixo: [(m, d) for m in ix['malhas'] if (m['tipo'] == 'fixo') == fixo]
    gravar('geo_pecas.bin', para(casa, dc, False) + para(fora, df, False), dict(arvores=fora['arvores']))
    gravar('geo_casa.bin', para(casa, dc, True), {}); gravar('geo_fora.bin', para(fora, df, True), {})
else: print('geometria: já estava repartida')


def menor(de, para, mais, encolher):
    """copia um pacote de imagens com cada uma encolhida"""
    b = open(P + de, 'rb').read(); k = struct.unpack('<I', b[:4])[0]; ix = json.loads(b[4:4 + k]); arq = ix.pop('arquivos')
    def uma(n):
        o, t = arq[n]; s = io.BytesIO(); i, q = encolher(n, Image.open(io.BytesIO(b[4 + k + o:4 + k + o + t]))); i.save(s, 'WEBP', quality=q, method=6, alpha_quality=80, exact=False); return n, s.getvalue()
    with ThreadPoolExecutor(4) as ex: its = list(ex.map(uma, arq))
    o = 0; novo = {}
    for n, d in its: novo[n] = [o, len(d)]; o += len(d)
    j = json.dumps(dict(ix, **mais(ix), arquivos=novo), separators=(',', ':')).encode()
    open(P + para, 'wb').write(struct.pack('<I', len(j)) + j + b''.join(d for _, d in its)); print(f'{para:16s} {(o + len(j)) / 1e6:.2f} MB, {len(its)} imagens')


menor('cam_quarto.bin', 'cam_p.bin', lambda ix: dict(lado=LADO), lambda n, i: (i.resize((LADO, LADO), Image.LANCZOS), 76 if n[0] == 'a' else 68))
menor('luz_quarto.bin', 'luz_p.bin', lambda ix: dict(max={k: LADO_LUZ if k[-1] in 'ab' else v for k, v in ix['max'].items()}), lambda n, i: (i.resize((LADO_LUZ, LADO_LUZ), Image.LANCZOS), 84))
