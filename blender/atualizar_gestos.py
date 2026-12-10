"""Blender: protagonist .blend, Capoeira.fbx, and output directory follow --."""
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).parent))
from exportar_protagonista_web import coordenadas, exportar, topologia
from preparar_protagonista import amostrar, importar_fbx, retarget


def pose(cena, rig, acao, progresso):
    rig.animation_data.action = acao
    rig.animation_data.action_slot = acao.slots[0]
    inicio, fim = acao.frame_range
    amostrar(cena, inicio + (fim - inicio) * progresso)
    return {osso.name: (osso.location.copy(), osso.rotation_quaternion.copy()) for osso in rig.pose.bones}


def baixar_ancas(rig, quanto):
    mundo = rig.matrix_world
    mundo_inverso = mundo.inverted()
    pernas = []
    for lado in ('Left', 'Right'):
        coxa, canela, pe = [rig.pose.bones['mixamorig:' + lado + osso] for osso in ('UpLeg', 'Leg', 'Foot')]
        origem, joelho, tornozelo = [mundo @ osso.head for osso in (coxa, canela, pe)]
        pernas.append((coxa, canela, pe, joelho, tornozelo, (joelho-origem).length,
                       (tornozelo-joelho).length, mundo @ pe.matrix))
    anca = rig.pose.bones['mixamorig:Hips']
    matriz = mundo @ anca.matrix
    matriz.translation.z -= quanto
    anca.matrix = mundo_inverso @ matriz
    bpy.context.view_layer.update()

    def apontar(osso, alvo):
        matriz_osso = mundo @ osso.matrix
        origem = matriz_osso.translation.copy()
        eixo = matriz_osso.to_3x3() @ Vector((0, 1, 0))
        ajuste = eixo.rotation_difference(alvo - origem)
        matriz_osso = ajuste.to_matrix().to_4x4() @ matriz_osso
        matriz_osso.translation = origem
        osso.matrix = mundo_inverso @ matriz_osso
        bpy.context.view_layer.update()

    for coxa, canela, pe, anterior, tornozelo, a, b, orientacao in pernas:
        origem = mundo @ coxa.head
        rumo = tornozelo - origem
        d = min(a + b - 1e-5, max(abs(a - b) + 1e-5, rumo.length))
        rumo.normalize()
        desvio = anterior - origem
        arco = desvio - rumo * desvio.dot(rumo)
        if arco.length_squared < 1e-8:
            frente = Vector((0, -1, 0))
            arco = frente - rumo * frente.dot(rumo)
        junto = (a * a + d * d - b * b) / (2 * d)
        joelho = origem + rumo * junto + arco.normalized() * math.sqrt(max(0, a * a - junto * junto))
        apontar(coxa, joelho)
        apontar(canela, tornozelo)
        orientacao.translation = mundo @ pe.head
        pe.matrix = mundo_inverso @ orientacao
        bpy.context.view_layer.update()


def agachamento(cena, rig, obj, nome, abaixado, em_pe, inclinacao):
    antigo, neutro = (bpy.data.actions[n] for n in (abaixado, em_pe))
    amostras = round(antigo.frame_range[1] - antigo.frame_range[0])
    dados = []
    for frame in range(amostras + 1):
        f = frame / amostras
        base = pose(cena, rig, neutro, f)
        baixo = pose(cena, rig, antigo, f)
        dados.append((base, baixo))
    rig.animation_data.action = None
    alturas = []
    for frame, (base, baixo) in enumerate(dados):
        for osso in rig.pose.bones:
            local, rotacao = baixo[osso.name]
            neutro_local, neutro_rotacao = base[osso.name]
            # Mantém a passada curta do agachamento, com o tronco inclinado,
            # a cabeça erguida e os cotovelos livres junto ao corpo.
            peso = .23 if osso.name.endswith(('UpperArm', 'Arm', 'ForeArm')) else .18
            osso.location = local.lerp(neutro_local, peso)
            osso.rotation_quaternion = rotacao.slerp(neutro_rotacao, peso)
        bpy.context.view_layer.update()
        for nome_osso, angulo in (('Spine', inclinacao), ('Neck', -inclinacao * .66)):
            osso = rig.pose.bones['mixamorig:' + nome_osso]
            matriz = rig.matrix_world @ osso.matrix
            dobrada = Quaternion((1, 0, 0), math.radians(angulo)).to_matrix().to_4x4() @ matriz
            dobrada.translation = matriz.translation
            osso.matrix = rig.matrix_world.inverted() @ dobrada
            bpy.context.view_layer.update()
        baixar_ancas(rig, .087 if abaixado == 'CrouchIdle' else .073)
        coords = coordenadas(obj)
        alturas.append(float(np.ptp(coords[:, 2])))
        for osso in rig.pose.bones:
            osso.keyframe_insert('rotation_quaternion', frame=frame, group=osso.name)
            if osso.name == 'mixamorig:Hips':
                osso.keyframe_insert('location', frame=frame, group=osso.name)
    acao = rig.animation_data.action
    acao.name = nome
    acao.use_fake_user = True
    print('AGACHAR_ALTURA', nome, round(min(alturas), 3), round(max(alturas), 3))


def capoeira_web(cena, rig, obj, acao, out, *, dados_topologia=None, tempo_publicado=None):
    indices, _, _ = dados_topologia if dados_topologia is not None else topologia(obj.data)
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    repouso = coordenadas(obj)
    escala = 1.8 / float(np.ptp(repouso[:, 2]))
    rig.data.pose_position = 'POSE'
    rig.animation_data.action = acao
    rig.animation_data.action_slot = acao.slots[0]
    inicio, fim = acao.frame_range
    duracao = (fim - inicio) * cena.render.fps_base / cena.render.fps
    amostras = max(2, round(duracao * 18) + 1)
    if tempo_publicado is not None:
        amostras, duracao = tempo_publicado
    poses = []
    for i in range(amostras):
        amostrar(cena, inicio + (fim - inicio) * i / (amostras - 1))
        coords = coordenadas(obj)
        coords[:, 2] -= coords[:, 2].min()
        pos = coords[indices][:, [0, 2, 1]] * escala * 1000
        pos[:, 2] *= -1
        if not np.isfinite(pos).all() or np.abs(pos).max() >= 32767:
            raise ValueError('Coordenadas da capoeira fora do formato WebGL')
        poses.append(pos.round().astype('<i2').tobytes())
    (out / 'capoeira-luanda.bin').write_bytes(struct.pack('<IIf', len(indices), amostras, duracao) + b''.join(poses))
    print('CAPOEIRA_WEB', len(indices), amostras, duracao)


def atualizar(blend, fbx, out):
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    cena = bpy.context.scene
    rig, = (o for o in cena.objects if o.type == 'ARMATURE')
    obj, = (o for o in cena.objects if o.type == 'MESH' and o.find_armature() == rig)
    rig.animation_data.use_nla = False
    origem, objetos = importar_fbx(fbx)
    fonte = origem.animation_data.action
    pares = {b.name: b.name for b in rig.data.bones if b.name in origem.data.bones}
    hips = 'mixamorig:Hips'
    proporcao = ((rig.matrix_world @ rig.data.bones[hips].head_local).z /
                 (origem.matrix_world @ origem.data.bones[hips].head_local).z)
    [(_, capoeira)] = retarget(cena, origem, rig, pares, [('Capoeira', fonte)], proporcao, manter_deslocamento=True)
    capoeira.name = 'Capoeira'
    for o in objetos:
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.actions.remove(fonte)
    agachamento(cena, rig, obj, 'CrouchStealthIdle', 'CrouchIdle', 'Idle', 13)
    agachamento(cena, rig, obj, 'CrouchStealthWalk', 'CrouchWalk', 'Caminhada com apoio plantar', 16)
    pose(cena, rig, bpy.data.actions['Idle'], 0)
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.wm.save_as_mainfile(filepath=str(out / 'Protagonista_Luanda.blend'), compress=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out / 'Protagonista_Luanda.glb'), export_format='GLB', use_selection=True,
        export_animations=True, export_animation_mode='ACTIONS', export_nla_strips=False,
        export_anim_single_armature=True,
    )
    capoeira_web(cena, rig, obj, capoeira, out)
    exportar(out)


if __name__ == '__main__':
    atualizar(*(Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:]))
