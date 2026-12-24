"""Pontos no ar de cada cômodo onde a luz é medida (para iluminar gente e objetos que andam)."""
import numpy as np
# cômodo: x0, x1, nx, z0, z1, nz, y0, y1, ny
GRADES = {'quarto': (-1.95, 1.95, 9, -1.65, 1.65, 8, .2, 2.4, 4), 'corredor': (-3.15, -2.39, 3, -4.45, 1.65, 13, .2, 2.4, 4), 'banheiro': (-1.95, .15, 5, -4.45, -2.09, 6, .2, 2.4, 4), 'sala': (-6.85, -3.59, 8, -4.45, 1.65, 13, .2, 2.4, 4),
    'frente': (-7.5, 3.5, 12, 2.1, 8.1, 7, .2, 2.4, 4), 'fundos': (-6.5, 3.0, 11, -8.5, -2.1, 8, .2, 2.4, 4)}
NOS = {'quarto': ['quarto'], 'casa': ['corredor', 'banheiro', 'sala'], 'fora': ['frente', 'fundos']}
LADOS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
def pontos(q):
    """(ny, nz, nx, 3) na ordem da textura"""
    x0, x1, nx, z0, z1, nz, y0, y1, ny = GRADES[q]; y, z, x = np.meshgrid(np.linspace(y0, y1, ny), np.linspace(z0, z1, nz), np.linspace(x0, x1, nx), indexing='ij'); return np.stack([x, y, z], -1)

def assa(J, zona, sc, t0):
    import bpy, time, cena_bl as B
    from mathutils import Vector
    pt = np.concatenate([pontos(q).reshape(-1, 3) for q in NOS[zona]]); n = len(pt); K = 6; L = int(np.ceil(np.sqrt(n * 6))); N = L * K; r = .006
    # pontos dentro de móvel ou parede não valem
    dg = bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); g = np.random.default_rng(0).normal(size=(60, 3)); g /= np.linalg.norm(g, axis=1, keepdims=True); bom = np.ones(n, bool)
    for i, c in enumerate(pt):
        o = Vector(B.P(c)); tras = perto = 0
        for d in g:
            ok, loc, nn, *_ = sc.ray_cast(dg, o, Vector(d), distance=12.)
            if ok: tras += nn.dot(Vector(d)) > 0; perto += (loc - o).length < .03
        bom[i] = tras < 22 and perto < 6
    V, U = [], []
    for i, c in enumerate(pt):
        for f, d in enumerate(LADOS):
            d = np.array(d, float); a = np.cross(d, [0, 1, 0] if abs(d[1]) < .5 else [0, 0, 1]); b = np.cross(d, a); k = i * 6 + f; x, y = (k % L) * K, (k // L) * K; m = c + d * r
            for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1)): V.append(m + (a * s + b * t) * r); U.append(((x + 1 + (s + 1) / 2 * (K - 2)) / N, (y + 1 + (t + 1) / 2 * (K - 2)) / N))
    V = np.array(V); me = bpy.data.meshes.new('sondas'); nq = n * 6; me.from_pydata(B.P(V).tolist(), [], np.arange(nq * 4).reshape(-1, 4).tolist()); l = me.uv_layers.new(name='uv1'); l.data.foreach_set('uv', np.array(U, np.float32).ravel()); me.update()
    for i in (0, 1, 2, 3, 4, 5):
        q = np.array(me.polygons[i].normal); e = B.P(np.array(LADOS[i], float))
        if q @ e < 0: raise SystemExit(f'face {i} virada')
    ob = bpy.data.objects.new('sondas', me); sc.collection.objects.link(ob); ob.visible_shadow = ob.visible_diffuse = ob.visible_glossy = False
    im = bpy.data.images.new('luz', N, N, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; m = bpy.data.materials.new('branco'); m.use_nodes = True; me.materials.append(m); t = m.node_tree; x = t.nodes.new('ShaderNodeTexImage'); x.image = im; t.nodes.active = x; t.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1); t.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    sc.cycles.samples = J['amostras']; sc.cycles.use_adaptive_sampling = False; b = sc.render.bake; b.use_pass_color = False; b.use_clear = True; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; r = {}
    for nome in ('DIRECT', 'INDIRECT'):
        b.use_pass_direct = nome == 'DIRECT'; b.use_pass_indirect = nome == 'INDIRECT'; bpy.ops.object.bake(type='DIFFUSE', pass_filter={nome}, margin=0, use_clear=True); a = np.empty(N * N * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(N, N, 4)[..., :3]; k = np.arange(nq); x, y = (k % L) * K, (k // L) * K
        r[nome] = np.mean([a[y + dy, x + dx] for dy in (2, 3) for dx in (2, 3)], 0).reshape(n, 6, 3)
    np.savez(J['saida'] + '.npz', direta=r['DIRECT'], volta=r['INDIRECT'], bom=bom); print('assada', J['saida'], round(time.time() - t0, 1), 'pontos', n, 'bons', int(bom.sum()), 'direta', r['DIRECT'].mean((0, 1)), 'volta', r['INDIRECT'].mean((0, 1)), flush=True)
