"""Blender: luz calculada. blender -b --python assa.py -- <pasta> <trabalho.json>
Cada passada acende três luzes de uma vez (vermelho, verde, azul = três luzes separadas) numa casa em tons de cinza."""
import bpy, sys, os, json, pickle, math, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cena_bl as B
D, TR = sys.argv[sys.argv.index('--') + 1:][:2]; J = json.load(open(TR)); t0 = time.time(); B.limpa(); N = J['lado']; sc = bpy.context.scene; B.cycles(J['amostras'], J.get('limiar', .008), 7); sc.cycles.use_denoising = False; sc.cycles.sample_clamp_indirect = 20; sc.cycles.use_light_tree = True
W = sc.world.node_tree.nodes['Background']; W.inputs[0].default_value = (*J.get('ceu', (0, 0, 0)), 1); W.inputs[1].default_value = 1.
def cinza(i, alfa, cupula=False):
    n = f'g{i}_{int(alfa)}_{int(cupula)}'
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a = lambda k: t.nodes.new(k); o = a('ShaderNodeOutputMaterial'); im = a('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{D}/cam/alb_{i:02d}.png', check_existing=True); uv = a('ShaderNodeUVMap'); uv.uv_map = 'uv0'; t.links.new(uv.outputs[0], im.inputs[0]); at = a('ShaderNodeVertexColor'); at.layer_name = 'tinta'; mx = a('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; t.links.new(im.outputs[0], mx.inputs[0]); t.links.new(at.outputs[0], mx.inputs[1]); bw = a('ShaderNodeRGBToBW'); t.links.new(mx.outputs[0], bw.inputs[0]); cl = a('ShaderNodeClamp'); cl.inputs[2].default_value = .85; t.links.new(bw.outputs[0], cl.inputs[0]); d = a('ShaderNodeBsdfDiffuse'); t.links.new(cl.outputs[0], d.inputs[0]); s = d
    if cupula: tr = a('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = (.62, .62, .62, 1); ms = a('ShaderNodeMixShader'); ms.inputs[0].default_value = .62; t.links.new(d.outputs[0], ms.inputs[1]); t.links.new(tr.outputs[0], ms.inputs[2]); s = ms
    if alfa: tp = a('ShaderNodeBsdfTransparent'); ms = a('ShaderNodeMixShader'); t.links.new(im.outputs[1], ms.inputs[0]); t.links.new(tp.outputs[0], ms.inputs[1]); t.links.new(s.outputs[0], ms.inputs[2]); s = ms
    t.links.new(s.outputs[0], o.inputs[0]); return m
B.material = lambda D_, i, luz=0, forca=0., alfa=False, trans=False: cinza(i, alfa)
# peças que mexem: as portas e cortinas ficam de fora, menos as pedidas
todas = pickle.load(open(D + '/pecas.pkl', 'rb'))['pecas']; alvo = J['alvo']; g = {}
for p in todas:
    if p['zona'] == 'mata' or p['zona'] == alvo and not p['nome']: continue # o alvo entra com o segundo recorte
    if p['nome']:
        if not any(p['nome'].startswith(q) for q in J.get('com', [])): continue
        c, s = math.cos(p.get('ry', 0)), math.sin(p.get('ry', 0)); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); p = dict(p, v=p['v'] @ R.T + np.array(p['pivo']), n=p['n'] @ R.T)
    if p['sombra']: g.setdefault('cupula' if p['sombra'] == 'cupula' else 'resto', []).append(p)
for k, ps in g.items():
    o = B.objeto(D, k, ps)
    if k == 'cupula':
        for i, m in enumerate(o.data.materials): o.data.materials[i] = cinza(ps[0]['cam'], False, True)
if alvo.startswith('sondas'): # cubinhos no ar: quanta luz chega em cada ponto, vinda de cada um dos seis lados
    import sondas as Q
    if J.get('mata'): B.mata(D, J['mata'], J.get('raio', 40))
    for l in J['luzes']: B.luz(**l)
    Q.assa(J, alvo.split('_')[1], sc, t0); sys.exit()
A = {}; SO = J.get('so') # só algumas peças: o resto do cômodo entra parado e o resultado é costurado na luz que já existe
for i, p in enumerate(pickle.load(open(f'{D}/uv_{alvo}.pkl', 'rb'))): A.setdefault(p['sombra'] if SO is None else (p['sombra'], i in SO), []).append(p)
img = bpy.data.images.new('luz', N, N, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'; obs = []
for k, ps in A.items():
    o = B.objeto(D, 'alvo_%s' % str(k), ps, True)
    if SO is None or k[1]: obs.append(o)
    if SO is not None: k = k[0]
    if k == 'cupula':
        for i, m in enumerate(o.data.materials): o.data.materials[i] = cinza(ps[0]['cam'], False, True)
    if not k: o.visible_shadow = False; o.visible_diffuse = False
if J.get('mata'): B.mata(D, J['mata'], J.get('raio', 40))
for l in J['luzes']: B.luz(**l)
for m in bpy.data.materials:
    if m.use_nodes: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
for o in obs: o.data.uv_layers.active = o.data.uv_layers['uv1']
print('cena', round(time.time() - t0, 1), flush=True); b = sc.render.bake; b.use_pass_direct = True; b.use_pass_indirect = True; b.use_pass_color = False; MG = 6 if SO is None else 2; b.margin = MG; b.margin_type = 'EXTEND'; b.use_clear = True
bpy.ops.object.select_all(action='DESELECT')
for o in obs: o.select_set(True)
bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=MG, use_clear=True)
a = np.empty(N * N * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(N, N, 4)[::-1].copy()
if SO is not None: velha = np.load(J['saida'] + '.npy'); m = a[..., 3] > 0; print('costura', m.sum(), 'pontos'); velha[m] = a[m][:, :3]; a[..., :3] = velha
np.save(J['saida'] + '.npy', a[..., :3].astype(np.float32)); print('assada', J['saida'], round(time.time() - t0, 1), 'média', a[..., :3].mean((0, 1)), 'máx', a[..., :3].max((0, 1)), flush=True)
# tira o chiado (OIDN pelo compositor)
img.pixels.foreach_set(np.concatenate([a[::-1, :, :3], np.ones((N, N, 1), np.float32)], -1).ravel()); img.update(); sc.use_nodes = True; t = sc.node_tree; t.nodes.clear(); i = t.nodes.new('CompositorNodeImage'); i.image = img; d = t.nodes.new('CompositorNodeDenoise'); d.use_hdr = True; d.prefilter = 'NONE'; c = t.nodes.new('CompositorNodeComposite'); t.links.new(i.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], c.inputs[0])
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; sc.cycles.samples = 1; sc.render.resolution_x = sc.render.resolution_y = N; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.image_settings.exr_codec = 'NONE'; sc.render.filepath = J['saida'] + '_ch.exr'; bpy.ops.render.render(write_still=True); print('limpa', round(time.time() - t0, 1), flush=True)
