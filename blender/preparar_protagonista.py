"""Use Blender in background mode. Pass the original FBX and an output folder after --."""
import math
import re
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector
from mathutils.kdtree import KDTree


ROOT = Path(__file__).resolve().parent.parent

DONOR_NAMES = {
    'Hips': 'Hips', 'Spine': 'Spine', 'Spine1': 'Chest', 'Spine2': 'UpperChest',
    'Neck': 'Neck', 'Head': 'Head',
}
for side in ('Left', 'Right'):
    for mixamo, donor in (
        ('Shoulder', '_Shoulder'), ('Arm', '_UpperArm'), ('ForeArm', '_LowerArm'),
        ('Hand', '_Hand'), ('UpLeg', '_UpperLeg'), ('Leg', '_LowerLeg'),
        ('Foot', '_Foot'), ('ToeBase', '_Toes'), ('Toe_End', '_ToesEnd'),
    ):
        DONOR_NAMES[side + mixamo] = side + donor
    for finger in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
        for i, joint in enumerate(('Proximal', 'Intermediate', 'Distal', 'DistalEnd'), 1):
            DONOR_NAMES[f'{side}Hand{finger}{i}'] = f'{side}_{finger}{joint}'


def importar_fbx(path):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(path), use_image_search=False)
    objetos = set(bpy.data.objects) - antes
    rig, = (obj for obj in objetos if obj.type == 'ARMATURE')
    return rig, objetos


def amostrar(cena, frame):
    inteiro = math.floor(frame)
    cena.frame_set(inteiro, subframe=frame - inteiro)


def normalizar_pesos(mesh, rig, altura):
    grupos = list(mesh.vertex_groups)
    usados = set(rig.data.bones.keys())
    limpos, aplicar = {}, []
    arvore = KDTree(len(mesh.data.vertices))
    for vertice in mesh.data.vertices:
        x, _, z = mesh.matrix_world @ vertice.co
        calcas = z < .58 * altura
        mao = abs(x) > .295 * altura and z > .69 * altura
        pesos = [(g.group, g.weight) for g in vertice.groups if g.weight > 0]
        validos = {}
        for grupo, peso in pesos:
            nome = grupos[grupo].name
            braco = re.match(r'mixamorig:(Left|Right)(Hand|ForeArm|Arm)', nome)
            perna = re.match(r'mixamorig:(Left|Right)(UpLeg|Leg|Foot|Toe)', nome)
            if nome in usados and not (calcas and braco or mao and perna):
                validos[grupo] = peso
        if validos:
            limpos[vertice.index] = validos
            arvore.insert(vertice.co, vertice.index)
        if not validos or len(validos) != len(pesos):
            aplicar.append((vertice, pesos, validos))
    arvore.balance()
    for vertice, pesos, validos in aplicar:
        if not validos:
            vizinhos = arvore.find_n(vertice.co, 4)
            for _, indice, distancia in vizinhos:
                for grupo, peso in limpos[indice].items():
                    validos[grupo] = validos.get(grupo, 0) + peso / max(distancia, 1e-5)
            validos = dict(sorted(validos.items(), key=lambda p: p[1], reverse=True)[:4])
        total = sum(validos.values())
        for grupo, _ in pesos:
            if grupo not in validos:
                grupos[grupo].remove([vertice.index])
        for grupo, peso in validos.items():
            grupos[grupo].add([vertice.index], peso / total, 'REPLACE')
    return len(aplicar)


def retarget(cena, origem, novo, pares, clips, proporcao, manter_deslocamento=False):
    dados = origem.animation_data
    dados.use_nla = False
    resultado = []
    origem_mundo = origem.matrix_world.to_quaternion()
    novo_mundo = novo.matrix_world.to_quaternion()
    calibracao = {}
    for bone in novo.pose.bones:
        nome_origem = pares.get(bone.name)
        if not nome_origem or nome_origem not in origem.pose.bones:
            continue
        base_origem = origem_mundo @ origem.data.bones[nome_origem].matrix_local.to_quaternion()
        base_nova = novo_mundo @ bone.bone.matrix_local.to_quaternion()
        # Os eixos Y acompanham o comprimento do osso. Alinha as poses de
        # repouso sem transplantar escalas, comprimentos ou coordenadas.
        eixo_novo = base_nova @ Vector((0, 1, 0))
        eixo_origem = base_origem @ Vector((0, 1, 0))
        ajuste = eixo_novo.rotation_difference(eixo_origem)
        calibracao[bone.name] = (nome_origem, base_origem.inverted() @ ajuste @ base_nova)
        bone.rotation_mode = 'QUATERNION'
    pelvis = novo.pose.bones['mixamorig:Hips']
    quadril_origem = origem.pose.bones[pares[pelvis.name]]
    for nome, acao in clips:
        dados.action = acao
        dados.action_slot = acao.slots[0]
        inicio, fim = map(float, acao.frame_range)
        duracao = max(1, round(fim - inicio))
        # Primeiro recolhe as poses de origem, pois frame_set avalia as
        # animações das duas armatures.
        amostras = []
        partida = None
        for i in range(duracao + 1):
            amostrar(cena, inicio + (fim - inicio) * i / duracao)
            poses = {destino: origem_mundo @ origem.pose.bones[fonte].matrix.to_quaternion() @ ajuste
                     for destino, (fonte, ajuste) in calibracao.items()}
            deslocamento = origem.matrix_world.to_3x3() @ (quadril_origem.head - quadril_origem.bone.head_local)
            if partida is None:
                partida = deslocamento.copy()
            if manter_deslocamento:
                deslocamento.x -= partida.x
                deslocamento.y -= partida.y
            else:
                deslocamento.x = deslocamento.y = 0
            amostras.append((poses, deslocamento * proporcao))
        novo.animation_data.action = None
        anterior = {}
        for frame, (poses, deslocamento) in enumerate(amostras):
            globais = {}
            for bone in novo.pose.bones:
                rest = bone.bone.matrix_local.to_quaternion()
                base = rest
                if bone.parent:
                    base = globais[bone.parent.name] @ bone.parent.bone.matrix_local.to_quaternion().inverted() @ rest
                if bone.name in poses:
                    rotacao = poses[bone.name]
                    # Uma pequena folga na articulação do ombro mantém as
                    # mãos fora da anca, sem deslocar vértices da roupa.
                    if bone.name in ('mixamorig:LeftArm', 'mixamorig:RightArm') and nome in (
                        'Idle', 'Walk', 'Caminhada com apoio plantar', 'Run', 'RunFBX', 'CrouchWalk', 'CrouchIdle'
                    ):
                        lado = -1 if 'Left' in bone.name else 1
                        rotacao = Quaternion((0, 1, 0), math.radians(7 * lado)) @ rotacao
                    alvo = novo_mundo.inverted() @ rotacao
                    q = base.inverted() @ alvo
                    if bone.name in anterior:
                        q.make_compatible(anterior[bone.name])
                    bone.rotation_quaternion = q
                    bone.keyframe_insert('rotation_quaternion', frame=frame, group=bone.name)
                    anterior[bone.name] = q.copy()
                    globais[bone.name] = alvo
                else:
                    globais[bone.name] = base
            conversao = (novo.matrix_world @ pelvis.bone.matrix_local).to_3x3().inverted()
            pelvis.location = conversao @ deslocamento
            pelvis.keyframe_insert('location', frame=frame, group=pelvis.name)
        bake = novo.animation_data.action
        bake.name = nome + '__novo'
        bake.use_fake_user = True
        resultado.append((nome, bake))
    return resultado


def preparar():
    FBX, OUT = (Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:])
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'blender/protagonista-v1.blend'))
    cena = bpy.context.scene
    origem = next(o for o in cena.objects if o.type == 'ARMATURE')
    clips_antigos = [(a.name, a) for a in bpy.data.actions]
    novo, objetos = importar_fbx(FBX)
    mesh, = (o for o in objetos if o.type == 'MESH' and o.find_armature() == novo)
    novo.animation_data_create()
    novo.animation_data.use_nla = False
    altura = max((mesh.matrix_world @ v.co).z for v in mesh.data.vertices)
    textura = mesh.data.materials[0].node_tree
    shader = next(n for n in textura.nodes if n.type == 'BSDF_PRINCIPLED')
    cor = shader.inputs['Base Color'].links[0].from_node.image
    if not cor or not all(cor.size):
        raise RuntimeError('Falta a textura Base Color')
    for imagem in bpy.data.images:
        if imagem.source == 'FILE' and all(imagem.size):
            imagem.pack()
    corrigidos = normalizar_pesos(mesh, novo, altura)
    pares = {'mixamorig:' + k: v for k, v in DONOR_NAMES.items()}
    clips = retarget(cena, origem, novo, pares, clips_antigos, altura)
    for ficheiro, nome in (('Running.fbx', 'RunFBX'), ('Jumping Down.fbx', 'JumpDown'),
                            ('Falling To Roll.fbx', 'FallRoll'), ('Kneeling Down.fbx', 'KneelingDown')):
        path = FBX.parent.parent / ficheiro
        if not path.is_file():
            continue
        fonte, temporarios = importar_fbx(path)
        acao = fonte.animation_data.action
        comuns = {b.name: b.name for b in novo.pose.bones if b.name in fonte.pose.bones}
        quadril = fonte.data.bones['mixamorig:Hips']
        proporcao = (novo.matrix_world @ novo.data.bones['mixamorig:Hips'].head_local).z / (
            fonte.matrix_world @ quadril.head_local).z
        clips.extend(retarget(cena, fonte, novo, comuns, [(nome, acao)], proporcao))
        for obj in temporarios:
            bpy.data.objects.remove(obj, do_unlink=True)

    for obj in list(cena.objects):
        if obj not in (novo, mesh):
            bpy.data.objects.remove(obj, do_unlink=True)
    acoes_salvas = {acao for _, acao in clips}
    for acao in list(bpy.data.actions):
        if acao not in acoes_salvas:
            bpy.data.actions.remove(acao)
    for nome, acao in clips:
        acao.name = nome
    novo.animation_data.action = bpy.data.actions['Idle']
    novo.animation_data.action_slot = novo.animation_data.action.slots[0]
    cena.frame_set(0)
    bpy.ops.object.select_all(action='DESELECT')
    novo.select_set(True)
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = novo
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'Protagonista_Luanda.blend'), compress=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / 'Protagonista_Luanda.glb'), export_format='GLB', use_selection=True,
        export_animations=True, export_animation_mode='ACTIONS', export_nla_strips=False,
        export_anim_single_armature=True,
    )
    print('PROTAGONISTA_PREPARADO', len(novo.data.bones), len(clips), corrigidos, round(altura, 5), cor.name)


if __name__ == '__main__':
    preparar()
