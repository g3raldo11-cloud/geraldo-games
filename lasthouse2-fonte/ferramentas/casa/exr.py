"""Lê EXR sem compressão (float32), do jeito que o Blender grava com codec NONE."""
import struct, numpy as np
def ler(p):
    b = open(p, 'rb').read(); assert b[:4] == b'\x76\x2f\x31\x01'; o = 8; at = {}
    while b[o]:
        e = b.index(0, o); n = b[o:e].decode(); o = e + 1; e = b.index(0, o); t = b[o:e].decode(); o = e + 1; k, = struct.unpack_from('<i', b, o); o += 4; at[n] = (t, b[o:o + k]); o += k
    o += 1; ch = []; c = at['channels'][1]; q = 0
    while c[q]: e = c.index(0, q); ch.append((c[q:e].decode(), struct.unpack_from('<i', c, e + 1)[0])); q = e + 17
    x0, y0, x1, y1 = struct.unpack('<4i', at['dataWindow'][1]); w, h = x1 - x0 + 1, y1 - y0 + 1; assert at['compression'][1][0] == 0, 'comprimido'; tam = sum(4 if t != 1 else 2 for _, t in ch) * w + 8; o += 8 * h; r = {}
    a = np.frombuffer(b, np.uint8, tam * h, o).reshape(h, tam)[:, 8:]; q = 0
    for n, t in ch: k = (2 if t == 1 else 4) * w; r[n.split('.')[-1]] = np.frombuffer(a[:, q:q + k].tobytes(), '<f2' if t == 1 else '<f4').reshape(h, w); q += k
    return np.stack([r['R'], r['G'], r['B']], -1).astype(np.float32)
