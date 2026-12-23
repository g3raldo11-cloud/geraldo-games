"""Blender: prévia da casa. blender -b --python ver_casa.py -- <pasta> <cenas.json> <saida>"""
import bpy, sys, json, pickle, math, os
import numpy as np
from mathutils import Matrix, Vector
D, CEN, SAI = sys.argv[sys.argv.index('--') + 1:][:3]
sys.path.insert(0, os.path.dirname(__file__)); import cena_bl as B
C = json.load(open(CEN)); B.limpa(); B.monta(D, C.get('zonas')); C.get('mata') and B.mata(D, C['mata'])
for l in C['luzes']: B.luz(**l)
sc = bpy.context.scene; B.cycles(C.get('amostras', 24)); sc.render.resolution_x, sc.render.resolution_y = C.get('w', 960), C.get('h', 540); sc.world.node_tree.nodes['Background'].inputs[0].default_value = (*C.get('ceu', (.05, .07, .12)), 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = C.get('ceuf', .1); sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = C.get('expo', 0)
for i, v in enumerate(C['vistas']): B.camera(v['olho'], v['alvo'], v.get('fov', 65)); sc.render.filepath = f'{SAI}_{i}.png'; sc.view_settings.exposure = v.get('expo', C.get('expo', 0)); bpy.ops.render.render(write_still=True)
