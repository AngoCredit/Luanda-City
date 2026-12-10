"""Export an original right-hand punch from the Luanda City protagonist rig."""
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from exportar_protagonista_web import coordenadas, topologia


def suave(t):
    return t * t * (3 - 2 * t)


def orientar(rig, osso, alvo):
    matriz = rig.matrix_world @ osso.matrix
    origem = matriz.translation.copy()
    atual = matriz.to_3x3() @ Vector((0, 1, 0))
    ajuste = atual.rotation_difference(alvo - origem).to_matrix().to_4x4()
    matriz = ajuste @ matriz
    matriz.translation = origem
    osso.matrix = rig.matrix_world.inverted() @ matriz
    bpy.context.view_layer.update()


def braco(rig, lado, peso, extensao, escala, arco_foice=None):
    nomes = (('mixamorig:' + lado + n) for n in ('Arm', 'ForeArm', 'Hand'))
    ombro, antebraco, mao = (rig.pose.bones[n] for n in nomes)
    inicio, cotovelo, punho = (rig.matrix_world @ b.head for b in (ombro, antebraco, mao))
    a, b = (cotovelo - inicio).length, (punho - cotovelo).length
    lado_x = math.copysign(1, inicio.x)
    guarda = inicio + Vector((-lado_x * .10, -.23, -.09)) / escala
    impacto = inicio + Vector((-lado_x * .14, -(a + b) * escala * .97, .035)) / escala
    if arco_foice is not None:
        guarda = inicio + Vector((lado_x * .28, -.16, -.09)) / escala
        impacto = inicio + Vector((-lado_x * .32, -.47, -.16)) / escala
        extensao = arco_foice
    alvo = punho.lerp(guarda.lerp(impacto, extensao), peso)
    delta = alvo - inicio
    rumo = delta.normalized()
    d = min(a + b - 1e-5, max(abs(a - b) + 1e-5, delta.length))
    arco = cotovelo - inicio
    arco -= rumo * arco.dot(rumo)
    if arco.length_squared < 1e-8:
        arco = Vector((0, 0, -1)) - rumo * rumo.dot(Vector((0, 0, -1)))
    junto = (a * a + d * d - b * b) / (2 * d)
    cotovelo = inicio + rumo * junto + arco.normalized() * math.sqrt(max(0, a * a - junto * junto))
    orientar(rig, ombro, cotovelo)
    orientar(rig, antebraco, inicio + rumo * d)
    if arco_foice is not None:
        matriz = rig.matrix_world @ mao.matrix
        eixo = matriz.to_3x3() @ Vector((0, 1, 0))
        direcao = Vector((lado_x * (.42 - .95 * arco_foice), -.74, .22)).normalized()
        orientar(rig, mao, matriz.translation + eixo.normalized().lerp(direcao, peso))


def exportar(destino, foice=False, *, dados_topologia=None):
    cena = bpy.context.scene
    rig, = (o for o in cena.objects if o.type == 'ARMATURE')
    obj, = (o for o in cena.objects if o.type == 'MESH' and o.find_armature() == rig)
    verts, _, _ = dados_topologia if dados_topologia is not None else topologia(obj.data)

    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    escala = 1.8 / float(np.ptp(coordenadas(obj)[:, 2]))
    rig.data.pose_position = 'POSE'
    rig.animation_data.use_nla = False
    idle = bpy.data.actions['Idle']
    rig.animation_data.action = idle
    rig.animation_data.action_slot = idle.slots[0]
    cena.frame_set(int(idle.frame_range[0]))
    repouso = {b.name: b.matrix_basis.copy() for b in rig.pose.bones}
    rig.animation_data.action = None

    frames = 13
    poses = []
    for i in range(frames):
        t = i / (frames - 1)
        peso = suave(min(t / .23, (1 - t) / .30, 1))
        extensao = suave(max(0, min((t - .20) / .20, (.72 - t) / .32, 1)))
        for b in rig.pose.bones:
            b.matrix_basis = repouso[b.name]
        bpy.context.view_layer.update()
        coluna = rig.pose.bones['mixamorig:Spine']
        matriz = rig.matrix_world @ coluna.matrix
        arco = suave(max(0, min((t - .12) / .32, 1))) if foice else None
        giro = (.84 * arco - .38) if foice else (.31 * extensao - .14)
        rodada = Quaternion((0, 0, 1), giro * peso).to_matrix().to_4x4() @ matriz
        rodada.translation = matriz.translation
        coluna.matrix = rig.matrix_world.inverted() @ rodada
        bpy.context.view_layer.update()
        braco(rig, 'Left', peso, 0, escala)
        braco(rig, 'Right', peso, extensao, escala, arco)
        coords = coordenadas(obj)
        coords[:, 2] -= coords[:, 2].min()
        pos = coords[verts][:, [0, 2, 1]] * escala * 1000
        pos[:, 2] *= -1
        if not np.isfinite(pos).all() or np.abs(pos).max() >= 32767:
            raise ValueError('Pose fora do formato WebGL')
        poses.append(pos.round().astype('<i2').tobytes())

    destino.write_bytes(struct.pack('<IIf', len(verts), frames, .58) + b''.join(poses))
    print(f'Golpe exportado {len(verts)} vértices, {frames} poses')


if __name__ == '__main__':
    argumentos = sys.argv[sys.argv.index('--') + 1:]
    exportar(Path(argumentos[0]).resolve(), '--foice' in argumentos[1:])
