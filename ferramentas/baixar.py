#!/usr/bin/env python3
"""Baixa do Poly Haven (CC0) os céus, texturas e modelos usados no jogo.
Uso: python3 ferramentas/baixar.py"""
import json, os, urllib.request
from concurrent.futures import ThreadPoolExecutor
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets')
TEX = {'2k': ['asphalt_02', 'clay_roof_tiles_02', 'worn_plaster_wall', 'plastered_wall_04'],
       '1k': ['concrete_pavement', 'patterned_concrete_pavers', 'cracked_concrete', 'red_laterite_soil_stones', 'grass_ground',
              'painted_metal_shutter', 'white_rough_plaster', 'concrete_wall_004', 'wood_peeling_paint_weathered', 'red_brick_plaster_patch_02']}
MOD = ['street_lamp_01', 'plastic_monobloc_chair_01', 'plastic_crate_01', 'trashbag', 'water_manhole_cover',
       'rollershutter_window_01', 'modular_electricity_poles', 'painted_wooden_bench', 'old_tyre', 'cardboard_box_01', 'grass_medium_01',
       'shrub_02', 'shrub_03', 'planter_box_01', 'boombox', 'exterior_aircon_unit', 'pachira_aquatica_01']
UA = {'User-Agent': 'jogo-3d/1.0'}
def api(a): return json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + a, headers=UA)))
def salva(url, dst):
    if os.path.exists(dst): return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    d = urllib.request.urlopen(urllib.request.Request(url, headers=UA)).read()
    open(dst, 'wb').write(d)
def tex(p):
    n, r = p; f = api(n)
    for mapa, suf in (('Diffuse', 'cor'), ('nor_gl', 'normal'), ('arm', 'arm')):
        salva(f[mapa][r]['jpg']['url'], f'{RAIZ}/tex/{n}/{suf}.jpg')
def mod(n):
    g = api(n)['gltf']['1k']['gltf']
    salva(g['url'], f'{RAIZ}/mod/{n}/{n}.gltf')
    for k, v in g['include'].items(): salva(v['url'], f'{RAIZ}/mod/{n}/{k}')
if __name__ == '__main__':
    with ThreadPoolExecutor(8) as ex:
        for f, itens in ((tex, [(n, r) for r in TEX for n in TEX[r]]), (mod, MOD)):
            for n, r in [(i, ex.submit(f, i)) for i in itens]:
                try: r.result()
                except Exception as e: print('FALHOU', n, repr(e))
