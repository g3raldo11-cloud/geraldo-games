"""Blender: põe as peças na cena do Cycles. O jogo tem y para cima; o Blender, z: (x, y, z) -> (x, -z, y)."""
import bpy, pickle, math, os
import numpy as np
P = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)
def limpa(): bpy.ops.wm.read_factory_settings(use_empty=True); w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True
def cycles(n, limiar=.02, saltos=6):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = n; c.use_adaptive_sampling = True; c.adaptive_threshold = limiar; c.max_bounces = saltos; c.diffuse_bounces = saltos; c.glossy_bounces = 2; c.transmission_bounces = 4; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 8; s.render.threads_mode = 'AUTO'
def material(D, i, luz=0, forca=0., alfa=False, trans=False):
    n = f'c{i}_{luz}_{int(alfa)}_{int(trans)}'
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; a = lambda k, **q: t.nodes.new(k); im = a('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{D}/cam/alb_{i:02d}.png', check_existing=True); no = a('ShaderNodeTexImage'); no.image = bpy.data.images.load(f'{D}/cam/nor_{i:02d}.png', check_existing=True); no.image.colorspace_settings.name = 'Non-Color'
    at = a('ShaderNodeVertexColor'); at.layer_name = 'tinta'; mx = a('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; t.links.new(im.outputs[0], mx.inputs[0]); t.links.new(at.outputs[0], mx.inputs[1]); t.links.new(mx.outputs[0], b.inputs['Base Color']); sp = a('ShaderNodeSeparateColor'); t.links.new(no.outputs[0], sp.inputs[0]); ma = a('ShaderNodeAttribute'); ma.attribute_name = 'mat'; s2 = a('ShaderNodeSeparateXYZ'); t.links.new(ma.outputs[1], s2.inputs[0]); mu = a('ShaderNodeMath'); mu.operation = 'MULTIPLY'; t.links.new(sp.outputs[2], mu.inputs[0]); t.links.new(s2.outputs[1], mu.inputs[1]); t.links.new(mu.outputs[0], b.inputs['Roughness']); t.links.new(s2.outputs[0], b.inputs['Metallic'])
    cb = a('ShaderNodeCombineColor'); cb.inputs[2].default_value = 1.; t.links.new(sp.outputs[0], cb.inputs[0]); t.links.new(sp.outputs[1], cb.inputs[1]); nm = a('ShaderNodeNormalMap'); t.links.new(cb.outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], b.inputs['Normal'])
    if luz: b.inputs['Emission Color'].default_value = (1, 1, 1, 1); t.links.new(mx.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = forca
    if alfa: t.links.new(im.outputs[1], b.inputs['Alpha'])
    return m
def objeto(D, nome, ps, uv1=False):
    V = np.vstack([p['v'] for p in ps]); o = 0; F, M = [], []; mats = {}; 
    for p in ps: F.append(p['t'] + o); o += len(p['v']); k = (int(p['cam']), p['luz'], bool(p['alfa'])); M.append(np.full(len(p['t']), mats.setdefault((k[0], 0 if k[1] == 8 else k[1], k[2]), len(mats)))); 
    F = np.vstack(F); me = bpy.data.meshes.new(nome); me.vertices.add(len(V)); me.vertices.foreach_set('co', P(V).astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32)); me.polygons.foreach_set('material_index', np.concatenate(M).astype(np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    U = np.vstack([p['u'] for p in ps])[F.ravel()].copy(); U[:, 1] = 1 - U[:, 1]; l = me.uv_layers.new(name='uv0'); l.data.foreach_set('uv', U.astype(np.float32).ravel())
    if uv1: W = np.vstack([p['u1'] for p in ps])[F.ravel()].copy(); W[:, 1] = 1 - W[:, 1]; l = me.uv_layers.new(name='uv1'); l.data.foreach_set('uv', W.astype(np.float32).ravel())
    me.uv_layers['uv0'].active = True; me.uv_layers['uv0'].active_render = True
    c = me.color_attributes.new('tinta', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.hstack([np.vstack([p['c'] for p in ps]), np.ones((len(V), 1))]).astype(np.float32).ravel()); a = me.attributes.new('mat', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.stack([np.concatenate([p['metal'] for p in ps]), np.concatenate([p['asp'] for p in ps]), np.concatenate([p['rel'] for p in ps])], 1).astype(np.float32).ravel())
    me.update(); me.validate(); N = P(np.vstack([p['n'] for p in ps])); me.normals_split_custom_set_from_vertices(N.astype(np.float32).tolist()); ob = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(ob)
    for (i, lz, al), _ in sorted(mats.items(), key=lambda q: q[1]): me.materials.append(material(D, i, lz, FORCAS.get(lz, 2.), al))
    return ob
FORCAS = {1: 6, 2: 6, 3: 6, 4: 6}
def monta(D, zonas=None, fechadas=True):
    d = pickle.load(open(D + '/pecas.pkl', 'rb')); g = {}
    for p in d['pecas']:
        if zonas and p['zona'] not in zonas: continue
        if p['nome']:
            c, s = math.cos(p.get('ry', 0)), math.sin(p.get('ry', 0)); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); p = dict(p, v=p['v'] @ R.T + np.array(p['pivo']), n=p['n'] @ R.T)
        g.setdefault((p['zona'], p['nome'] or '', p['sombra']), []).append(p)
    r = {}
    for k, ps in g.items():
        ob = objeto(D, '_'.join(map(str, k)), ps); r[k] = ob
        if not k[2]: ob.visible_shadow = False; ob.visible_diffuse = False; ob.visible_glossy = False
    return r
def luz(tipo, pos=None, cor=(1, 1, 1), w=10, r=.03, dir=(0, -1, 0), tam=(.1, .1), ang=1.):
    l = bpy.data.lights.new('l', tipo); l.color = cor; l.energy = w; o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o)
    from mathutils import Vector
    if pos: o.location = P(np.array(pos, float))
    if tipo == 'AREA': l.shape = 'RECTANGLE'; l.size, l.size_y = tam
    if tipo in ('AREA', 'SUN', 'SPOT'): o.rotation_euler = Vector(P(np.array(dir, float))).to_track_quat('-Z', 'Y').to_euler()
    if tipo == 'POINT': l.shadow_soft_size = r
    if tipo == 'SUN': l.angle = math.radians(ang)
    return o
def camera(olho, alvo, fov):
    from mathutils import Vector
    s = bpy.context.scene; c = s.camera
    if not c: c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.clip_start = .02
    c.location = P(np.array(olho, float)); c.data.angle = math.radians(fov); c.rotation_euler = Vector(P(np.array(alvo, float) - np.array(olho, float))).to_track_quat('-Z', 'Y').to_euler()
def mata(D, n=999, raio=99.):
    """árvores repetidas nos lugares sorteados"""
    d = pickle.load(open(D + '/pecas.pkl', 'rb')); g = {}
    for p in d['pecas']:
        if p['zona'] == 'mata' and p['nome'].startswith('euc'): g.setdefault(p['nome'], []).append(p)
    me = {}
    for k, ps in g.items(): o = objeto(D, k, ps); me[k] = o.data; bpy.data.objects.remove(o)
    for x, z, s, a, v, _ in d['arvores'][:n]:
        if math.hypot(x, z) > raio: continue
        o = bpy.data.objects.new('a', me[f'euc{v}']); bpy.context.scene.collection.objects.link(o); h = math.hypot(x, z); t = min(1, max(0, (h - 8) / 17)); y = (math.sin(x * .11) * math.cos(z * .09) * .8 + math.sin(x * .31 + z * .17) * .25) * t * t * (3 - 2 * t) - .1; o.location = (x, -z, y); o.rotation_euler = (0, 0, a); o.scale = (s, s, s)
