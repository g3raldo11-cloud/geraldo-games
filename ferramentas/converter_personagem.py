# ============================================================
# Converte o personagem do Blender (Pers.blend) para o jogo (GLB).
#
# Uso (testado com o Blender 5.3 como módulo: pip install bpy):
#   python ferramentas/converter_personagem.py -- Pers.blend assets/personagem/personagem.glb
# ou, com o Blender instalado (versão recente; a 2.79 não serve):
#   blender -b --python ferramentas/converter_personagem.py -- Pers.blend assets/personagem/personagem.glb
#
# O que o script faz:
#  1. Troca o rig de IK por uma cadeia simples (coxa > canela > pé > dedo),
#     que dá para animar direto no navegador.
#  2. Suaviza a malha (subdivisão) mantendo os pesos dos ossos.
#  3. Cria a "camisa": uma máscara (cor de vértice "Mascara") marca o tronco
#     e a parte de cima dos braços (R); também manga longa (G) e luvas (B).
#     O jogo pinta essas partes com as cores escolhidas.
#  4. Cria formas moldáveis (shape keys -> morph targets no glTF) para os
#     tipos de corpo: magro, normal, gordo e feminino. O original é o "forte".
#  5. Exporta GLB com esqueleto, máscara e morphs.
# ============================================================
import sys, math
import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[-2:]
ENTRADA, SAIDA = ARGS[0], ARGS[1]
SUBDIV = 1  # níveis de subdivisão (1 = ~4x mais faces)

bpy.ops.wm.open_mainfile(filepath=ENTRADA)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
obj = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm)
me = obj.data
for o in list(bpy.data.objects):
    if o not in (arm, obj): bpy.data.objects.remove(o, do_unlink=True)

# ---------- 1. Rig simples (FK) ----------
for pb in arm.pose.bones:
    for c in list(pb.constraints): pb.constraints.remove(c)
    pb.location = (0, 0, 0); pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)

def grupo(nome):
    return obj.vertex_groups.get(nome)

# pesos do calcanhar (osso que não deformava) passam para o pé
for lado in ('L', 'R'):
    g_heel, g_foot = grupo(f'heel.{lado}'), grupo(f'foot.{lado}')
    if g_heel and g_foot:
        for v in me.vertices:
            for ge in v.groups:
                if ge.group == g_heel.index and ge.weight > 0:
                    g_foot.add([v.index], ge.weight, 'ADD')
        obj.vertex_groups.remove(g_heel)

bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
for lado in ('L', 'R'):
    eb[f'foot.{lado}'].use_connect = False
    eb[f'foot.{lado}'].parent = eb[f'shin.{lado}']
    eb[f'toe.{lado}'].use_connect = False
    eb[f'toe.{lado}'].parent = eb[f'foot.{lado}']
    for n in (f'IKheel.{lado}', f'knee.{lado}', f'IKhand.{lado}', f'heel.{lado}'):
        if n in eb: eb.remove(eb[n])
bpy.ops.object.mode_set(mode='OBJECT')
for n in [g.name for g in obj.vertex_groups]:
    if n not in arm.data.bones: obj.vertex_groups.remove(obj.vertex_groups[n])

# ---------- utilidades de espaço ----------
M = arm.matrix_world.inverted() @ obj.matrix_world        # malha -> espaço do esqueleto
M3i = M.to_3x3().inverted()                               # deslocamento esqueleto -> malha
ossos = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones}
nome_grupo = {g.index: g.name for g in obj.vertex_groups}

def pesos(v):
    return {nome_grupo[g.group]: g.weight for g in v.groups if g.weight > 0.0001 and g.group in nome_grupo}

# ---------- 2. Materiais ----------
# A pele e a camisa ficam no mesmo material ("corpo"); quem decide o que
# é camisa é uma máscara por vértice (cor do vértice), calculada depois da
# suavização — assim a borda da camisa sai lisa, sem seguir os polígonos.
nomes = {'skin': 'corpo', 'boots': 'botas', 'pants': 'calca'}
for m in me.materials:
    base = m.name.split('.')[0]
    if base in nomes: m.name = nomes[base]

def proj_t(p, a, b):
    ab = b - a
    return max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))

# ---------- 3. Suavização ----------
bpy.context.view_layer.objects.active = obj
for p in me.polygons: p.use_smooth = True
if SUBDIV:
    mod = obj.modifiers.new('suave', 'SUBSURF')
    mod.levels = SUBDIV; mod.render_levels = SUBDIV
    mod.uv_smooth = 'NONE'
    bpy.ops.object.modifier_move_to_index(modifier='suave', index=0)
    bpy.ops.object.modifier_apply(modifier='suave')
me = obj.data

# ---------- 3b. Máscara da camisa (1 = camisa, 0 = pele; borda em 0,5) ----------
# Distâncias em metros até a borda (positivo = dentro da camisa), mapeadas
# numa faixa larga para a borda interpolar lisa entre os vértices.
MANGA = 0.42                            # fim da manga: fração do braço (ombro -> cotovelo)
GOLA = (1.47, 1.56, 1.53)               # altura da gola na frente, nos lados e atrás
FAIXA = 0.06                            # largura da transição da máscara (m)
pv0 = [pesos(v) for v in me.vertices]
pos0 = [M @ v.co for v in me.vertices]
fatia = [p for p, w in zip(pos0, pv0) if 1.56 < p.z < 1.6 and max(w, key=w.get, default='') in ('neck_base', 'neck.03')]
yc = sum(p.y for p in fatia) / max(1, len(fatia))   # centro do pescoço (frente/trás)
gf, gl, gt = GOLA
ga = (gf + gt) / 2 + ((gl - (gf + gt) / 2) / 2)      # h(φ) = a + b·cos φ + c·cos 2φ
gc = ga - gl
gb = gf - ga - gc
def altura_gola(p):
    phi = math.atan2(p.x, -(p.y - yc))  # 0 = frente, ±π = costas
    return ga + gb * math.cos(phi) + gc * math.cos(2 * phi)
BRACO = ('upper_arm', 'DLT-upper_arm', 'forearm', 'hand', 'palm', 'finger', 'thumb')
# Canais da máscara:  R = camisa de manga curta (padrão)
#                     G = camisa de manga longa (até o punho)
#                     B = luvas (mão e punho)
def coord_braco(p, w, lado):
    # posição ao longo do braço (m): 0 no ombro, Lu no cotovelo, Lu+Lf no punho
    ua, ub = ossos['upper_arm.' + lado]; fa, fb = ossos['forearm.' + lado]
    Lu, Lf = (ub - ua).length, (fb - fa).length
    soma = tot = 0.0
    for n, x in w.items():
        if not n.startswith(BRACO): continue
        if 'upper_arm' in n: s = proj_t(p, ua, ub) * Lu
        elif n.startswith('forearm'): s = Lu + proj_t(p, fa, fb) * Lf
        else: s = Lu + Lf + 0.04  # mão
        soma += s * x; tot += x
    return (soma / tot if tot else 0.0), Lu, Lf
corp = me.color_attributes.new(name='Mascara', type='FLOAT_COLOR', domain='POINT')
me.color_attributes.active_color = corp
cl = lambda v: max(0.0, min(1.0, v))
for i, (p, w) in enumerate(zip(pos0, pv0)):
    tot = sum(w.values()) or 1
    A = sum(x for n, x in w.items() if n.startswith(BRACO)) / tot
    lado = 'L' if p.x > 0 else 'R'
    a, b = ossos['upper_arm.' + lado]
    d_tronco = altura_gola(p) - p.z
    # manga curta
    d_braco = (MANGA - proj_t(p, a, b)) * (b - a).length
    kr = cl(0.5 + (A * d_braco + (1 - A) * d_tronco) / FAIXA)
    # manga longa e luva usam a coordenada ao longo do braço inteiro
    s, Lu, Lf = coord_braco(p, w, lado)
    kg = cl(0.5 + (A * (Lu + Lf * 0.93 - s) + (1 - A) * d_tronco) / FAIXA)
    kb = cl(0.5 + (A * (s - (Lu + Lf * 0.84)) + (1 - A) * -0.2) / 0.035)
    corp.data[i].color = (kr, kg, kb, 1.0)

# ---------- 4. Formas moldáveis (tipos de corpo) ----------
# Cada osso "empurra" a pele para perto/longe do próprio eixo, na proporção
# do peso do vértice naquele osso. Tronco usa um eixo vertical central.
EIXO_TRONCO = {'spine.01', 'spine.02', 'spine.04', 'pelvis', 'shoulder.L.001', 'shoulder.R.001'}
def eixo(nome):
    if nome in EIXO_TRONCO:
        return Vector((0, -0.01, 0.8)), Vector((0, -0.01, 1.6))
    if nome.startswith('DLT-upper_arm'):
        return ossos[nome.replace('DLT-', '')]
    return ossos[nome]

def radial(p, a, b):
    t = proj_t(p, a, b)
    return p - (a + (b - a) * t)

def classe(n):
    if n in EIXO_TRONCO: return 'tronco'
    if n.startswith('shoulder.'): return 'trapezio'
    if 'upper_arm' in n: return 'braco'
    if n.startswith('forearm'): return 'antebraco'
    if n.startswith('thigh'): return 'coxa'
    if n.startswith('shin'): return 'canela'
    if n == 'neck_base': return 'pescoco'
    return None  # cabeça, mãos e pés não mudam

# fator por região: >1 engorda, <1 afina. 'peito' e 'cintura' são o tronco
# em cima e embaixo (interpolado pela altura).
CORPOS = {
    'magro':  {'peito': 0.76, 'cintura': 0.88, 'trapezio': 0.55, 'braco': 0.66, 'antebraco': 0.78, 'coxa': 0.8, 'canela': 0.88, 'pescoco': 0.82},
    'normal': {'peito': 0.87, 'cintura': 0.96, 'trapezio': 0.7, 'braco': 0.8, 'antebraco': 0.89, 'coxa': 0.91, 'canela': 0.95, 'pescoco': 0.9},
    'gordo':  {'peito': 1.08, 'cintura': 1.2, 'trapezio': 0.88, 'braco': 1.0, 'antebraco': 1.02, 'coxa': 1.15, 'canela': 1.05, 'pescoco': 1.12},
    # feminino: ombros, braços e cintura finos; quadril mantido (+ forma extra abaixo)
    'feminino': {'peito': 0.79, 'cintura': 0.74, 'quadril': 1.0, 'trapezio': 0.4, 'braco': 0.6, 'antebraco': 0.7, 'coxa': 0.95, 'canela': 0.86, 'pescoco': 0.7},
}
def fator(esc, k, z):
    if k != 'tronco': return esc[k]
    if 'quadril' in esc and z < 1.12:  # quadril (embaixo) -> cintura (z = 1,12)
        t = max(0.0, min(1.0, (z - 0.96) / (1.12 - 0.96)))
        return esc['quadril'] * (1 - t) + esc['cintura'] * t
    z0 = 1.12 if 'quadril' in esc else 1.05
    t = max(0.0, min(1.0, (z - z0) / (1.3 - z0)))  # 0 na cintura, 1 no peito
    return esc['cintura'] * (1 - t) + esc['peito'] * t

obj.shape_key_add(name='Basis', from_mix=False)
base = [M @ v.co for v in me.vertices]
pv = [pesos(v) for v in me.vertices]
for nome, esc in CORPOS.items():
    sk = obj.shape_key_add(name=nome, from_mix=False)
    sk.value = 0.0  # desligada por padrão (o jogo liga a do corpo escolhido)
    for i, v in enumerate(me.vertices):
        p = base[i]
        d = Vector((0, 0, 0))
        tot = sum(pv[i].values()) or 1
        for n, w in pv[i].items():
            k = classe(n)
            if not k: continue
            a, b = eixo(n)
            r = radial(p, a, b)
            if n in EIXO_TRONCO: r.z = 0  # tronco: só na horizontal
            d += r * ((fator(esc, k, p.z) - 1) * w / tot)
        if nome == 'gordo':
            # barriga: projeta para a frente (-Y) e um pouco para os lados
            wt = sum(w for n, w in pv[i].items() if n in EIXO_TRONCO or n.startswith('thigh')) / tot
            if wt > 0:
                frente = max(0.0, min(1.0, (-(p.y + 0.01) / 0.13 + 0.2)))
                lado = max(0.0, 1 - abs(p.x) / 0.2)
                g = math.exp(-((p.z - 1.1) / 0.13) ** 2)
                d.y -= 0.085 * g * frente * lado * wt
                d.x += math.copysign(0.025 * g * wt * (1 - frente * 0.5), p.x)
        if nome == 'feminino':
            wt = sum(w for n, w in pv[i].items() if n in EIXO_TRONCO or n.startswith('thigh')) / tot
            wb = sum(w for n, w in pv[i].items() if n.startswith(BRACO)) / tot
            frente = max(0.0, min(1.0, (-(p.y) - 0.01) / 0.07))
            tras = max(0.0, min(1.0, (p.y - 0.0) / 0.07))
            # busto: dois volumes à frente do peito
            for sx in (-1, 1):
                g = math.exp(-(((p.x - sx * 0.088) / 0.062) ** 2 + ((p.z - 1.335) / 0.058) ** 2))
                d.y -= 0.052 * g * frente * wt
                d.z += 0.008 * g * frente * wt
            # quadril mais largo e glúteos
            gq = math.exp(-((p.z - 0.94) / 0.1) ** 2)
            d.x += math.copysign(0.032 * gq * wt * max(0.0, min(1.0, abs(p.x) / 0.12)), p.x)
            d.y += 0.028 * math.exp(-((p.z - 0.9) / 0.08) ** 2) * tras * wt
            # ombros mais estreitos: leva o alto do tronco e os braços um pouco para dentro
            go = max(0.0, min(1.0, (p.z - 1.36) / 0.1)) * max(0.0, min(1.0, (abs(p.x) - 0.06) / 0.1))
            d.x -= math.copysign(0.024 * max(go, wb), p.x)
        # a cabeça não muda (rosto, cabelo e chapéu servem em qualquer corpo)
        d *= max(0.0, min(1.0, (1.64 - p.z) / 0.07))
        sk.data[i].co = v.co + M3i @ d

# ---------- 5. Exporta ----------
bpy.ops.export_scene.gltf(
    filepath=SAIDA, export_format='GLB', export_animations=False,
    export_skins=True, export_morph=True, export_morph_normal=True,
    export_yup=True, export_apply=False, export_texcoords=False,
    export_vertex_color='ACTIVE', export_all_vertex_colors=False,
)
print('OK', len(me.vertices), 'vértices', len(me.polygons), 'faces')
