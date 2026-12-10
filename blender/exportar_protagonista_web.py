"""Export the prepared .blend to the position-frame format consumed by WebGL."""
import json
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.kdtree import KDTree


CLIPS = ('Idle', 'Caminhada com apoio plantar', 'Run', 'Wave', 'CrouchIdle', 'CrouchWalk',
         'Jump', 'Reach', 'Hold', 'Carry', 'Lift', 'OverBoot', 'Stow', 'SwimIdle')
AMOSTRAS = 12
PEGAS = {'Reach': (.45, .29), 'Hold': (.34, .99), 'Carry': (.34, .99),
         'Lift': (.38, 1.39), 'OverBoot': (.84, 1.38), 'Stow': (.84, 1.04)}
BASE = {'Reach': 'CrouchIdle', 'Carry': CLIPS[1]}
INCLINACAO_OLHAR = {'Idle': -4, CLIPS[1]: -5, 'Run': -9, 'Wave': -4,
                   'CrouchIdle': -15, 'CrouchWalk': -17}


def coordenadas(obj):
    atual = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    coords = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    atual.data.vertices.foreach_get('co', coords)
    m = np.array(atual.matrix_world)
    return coords.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]


def topologia(mesh):
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.data
    unicos, indices = {}, []
    for tri in mesh.loop_triangles:
        for loop in tri.loops:
            u, v = uv[loop].uv
            chave = (mesh.loops[loop].vertex_index, round(u, 6), round(v, 6))
            indices.append(unicos.setdefault(chave, len(unicos)))
    if len(unicos) >= 65536:
        raise ValueError('A malha excede o limite WebGL de 65 535 vértices')
    return np.array([k[0] for k in unicos]), np.array([k[1:] for k in unicos], dtype='<f4'), np.array(indices, dtype='<u2')


def distancia_mao(coords, calcas, maos):
    arvore = KDTree(len(calcas))
    for indice in calcas:
        arvore.insert(coords[indice], int(indice))
    arvore.balance()
    return [min(arvore.find(coords[indice])[2] for indice in mao) for mao in maos]


def ajustar_olhar(rig, osso, frente_local, minimo):
    matriz = rig.matrix_world @ osso.matrix
    frente = matriz.to_quaternion() @ frente_local
    horizontal = Vector((frente.x, frente.y, 0))
    if horizontal.length < .001:
        return
    elevacao = math.atan2(frente.z, horizontal.length)
    ajuste = math.radians(minimo) - elevacao
    if ajuste <= 0:
        return
    eixo = horizontal.cross(Vector((0, 0, 1))).normalized()
    corrigida = Quaternion(eixo, ajuste).to_matrix().to_4x4() @ matriz
    corrigida.translation = matriz.translation
    osso.matrix = rig.matrix_world.inverted() @ corrigida
    bpy.context.view_layer.update()


def exportar(out, *, dados_topologia=None, exportar_cor=True, corrigir_olhar=False):
    cena = bpy.context.scene
    rig, = (o for o in cena.objects if o.type == 'ARMATURE')
    obj, = (o for o in cena.objects if o.type == 'MESH' and o.find_armature() == rig)
    verts, uvs, indices = dados_topologia if dados_topologia is not None else topologia(obj.data)
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    repouso = coordenadas(obj)
    piso_base = repouso[:, 2].min()
    altura_base = repouso[:, 2].max() - piso_base
    escala = 1.8 / float(altura_base)
    maos = []
    for lado in ('Left', 'Right'):
        prefixos = ('mixamorig:' + lado + 'Hand', lado + '_Hand',
                    *(lado + '_' + dedo for dedo in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')))
        grupos = {g.index for g in obj.vertex_groups if g.name.startswith(prefixos)}
        maos.append([v.index for v in obj.data.vertices
                     if sum(g.weight for g in v.groups if g.group in grupos) > .5])
    calcas = np.setdiff1d(np.flatnonzero(repouso[:, 2] < piso_base + altura_base * .575),
                        maos[0] + maos[1])
    rig.data.pose_position = 'POSE'
    rig.animation_data.use_nla = False
    ossos = rig.pose.bones
    if corrigir_olhar:
        cabeca = ossos.get('mixamorig:Head') or ossos['Head']
        frente_local = (rig.matrix_world @ cabeca.bone.matrix_local).to_quaternion().inverted() @ Vector((0, -1, 0))
    alvos = []
    for lado in ('Left', 'Right'):
        alvo = bpy.data.objects.new('Pega ' + lado, None)
        cena.collection.objects.link(alvo)
        osso = ossos.get('mixamorig:' + lado + 'Hand') or ossos[lado + '_Hand']
        ik = osso.constraints.new('IK')
        # A posição da palma é medida a partir do punho e da base do dedo médio.
        indicador = ossos.get('mixamorig:' + lado + 'HandMiddle1') or ossos[lado + '_MiddleProximal']
        ik.target = alvo
        ik.chain_count = 3
        ik.use_stretch = False
        ik.influence = 0
        alvos.append((alvo, ik, osso, indicador))

    poses, pegas, folgas = [], [], {}
    for clip in CLIPS:
        melhorado = {'CrouchIdle': 'CrouchStealthIdle', 'CrouchWalk': 'CrouchStealthWalk'}.get(clip)
        fonte = melhorado if melhorado in bpy.data.actions.keys() else BASE.get(clip, 'Idle' if clip in PEGAS else clip)
        acao = bpy.data.actions[fonte]
        rig.animation_data.action = acao
        rig.animation_data.action_slot = acao.slots[0]
        inicio, fim = acao.frame_range
        distancias = []
        for i in range(AMOSTRAS):
            tempo = inicio + (fim - inicio) * i / AMOSTRAS
            frame = math.floor(tempo)
            for ik_alvo, ik, _, _ in alvos:
                ik.influence = 0
            cena.frame_set(frame, subframe=tempo - frame)
            if clip in ('Reach', 'OverBoot', 'Stow'):
                coluna = ossos.get('mixamorig:Spine') or ossos['Spine']
                matriz = rig.matrix_world @ coluna.matrix
                dobrada = Matrix.Rotation(math.radians(70 if clip == 'Reach' else 48), 4, 'X') @ matriz
                dobrada.translation = matriz.translation
                coluna.matrix = rig.matrix_world.inverted() @ dobrada
            for lado, (alvo, ik, _, _) in zip((1, -1), alvos):
                if clip in PEGAS:
                    profundidade, altura = PEGAS[clip]
                    alvo.location = lado * .30 / escala, -profundidade / escala, piso_base + altura / escala
                    ik.influence = 1
            bpy.context.view_layer.update()
            if corrigir_olhar and clip in INCLINACAO_OLHAR:
                ajustar_olhar(rig, cabeca, frente_local, INCLINACAO_OLHAR[clip])
            coords = coordenadas(obj)
            if clip in (CLIPS[0], CLIPS[1], 'Run'):
                distancias.append(distancia_mao(coords, calcas, maos))
            piso = coords[:, 2].min() if clip != 'SwimIdle' else piso_base
            palmas = [rig.matrix_world @ punho.head.lerp(dedo.head, .64) for _, _, punho, dedo in alvos]
            centro = (palmas[0] + palmas[1]) * .5
            pegas.append([round(float(v) * escala, 5) for v in (centro.x, centro.z - piso, -centro.y)])
            coords[:, 2] -= piso
            pos = coords[verts][:, [0, 2, 1]] * escala * 1000
            pos[:, 2] *= -1
            if not np.isfinite(pos).all() or np.abs(pos).max() >= 32767:
                raise ValueError('Coordenadas da animação fora do formato WebGL')
            poses.append(pos.round().astype('<i2').tobytes())
        if distancias:
            folgas[clip] = [round(min(par[i] for par in distancias) * escala * 100, 2) for i in (0, 1)]
    print('FOLGA_MAOS_CM', folgas)
    out.mkdir(parents=True, exist_ok=True)
    (out / 'protagonista-luanda.bin').write_bytes(
        struct.pack('<III', len(verts), len(indices), AMOSTRAS) + uvs.tobytes() + b''.join(poses) + indices.tobytes())
    (out / 'pegas-luanda.json').write_text(json.dumps(pegas, separators=(',', ':')), encoding='utf-8')
    if exportar_cor:
        material = obj.data.materials[0]
        shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        cor = shader.inputs['Base Color'].links[0].from_node.image
        cor.file_format = 'JPEG'
        cor.save(filepath=str(out / 'protagonista-luanda.jpg'))
    print('PROTAGONISTA_WEB', len(verts), len(indices), len(poses))


if __name__ == '__main__':
    exportar(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
