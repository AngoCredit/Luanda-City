"""Transfer the supplied FBX to the protagonist and export its WebGL frames."""
import struct
import sys
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from exportar_protagonista_web import coordenadas, topologia
from preparar_protagonista import amostrar, importar_fbx, retarget


def exportar(fbx, destino, *, dados_topologia=None):
    cena = bpy.context.scene
    rig, = (obj for obj in cena.objects if obj.type == 'ARMATURE')
    malha, = (obj for obj in cena.objects if obj.type == 'MESH' and obj.find_armature() == rig)
    indices, _, _ = dados_topologia if dados_topologia is not None else topologia(malha.data)
    rig.animation_data.use_nla = False
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    repouso = coordenadas(malha)
    escala = 1.8 / float(np.ptp(repouso[:, 2]))
    rig.data.pose_position = 'POSE'

    origem, _ = importar_fbx(fbx)
    fonte = origem.animation_data.action
    pares = {osso.name: osso.name for osso in rig.data.bones if osso.name in origem.data.bones}
    hips = 'mixamorig:Hips'
    proporcao = ((rig.matrix_world @ rig.data.bones[hips].head_local).z /
                 (origem.matrix_world @ origem.data.bones[hips].head_local).z)
    [(_, acao)] = retarget(cena, origem, rig, pares, [('Morte', fonte)], proporcao, manter_deslocamento=True)
    rig.animation_data.action = acao
    rig.animation_data.action_slot = acao.slots[0]
    inicio, fim = acao.frame_range
    fps = cena.render.fps / cena.render.fps_base
    duracao = (fim - inicio) / fps
    quadros = max(2, round(duracao * 16) + 1)
    poses = []
    for i in range(quadros):
        amostrar(cena, inicio + (fim - inicio) * i / (quadros - 1))
        coords = coordenadas(malha)
        coords[:, 2] -= coords[:, 2].min()
        pos = coords[indices][:, [0, 2, 1]] * escala * 1000
        pos[:, 2] *= -1
        if not np.isfinite(pos).all() or np.abs(pos).max() >= 32767:
            raise ValueError('Pose fora do formato WebGL')
        poses.append(pos.round().astype('<i2').tobytes())
    destino.write_bytes(struct.pack('<IIf', len(indices), quadros, duracao) + b''.join(poses))
    print(f'Morte exportada com {len(pares)} ossos, {len(indices)} vértices e {quadros} poses em {duracao:.2f} s')


if __name__ == '__main__':
    exportar(*(Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:]))
