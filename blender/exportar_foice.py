"""Prepare the textured fantasy scythe for the web renderer."""
import struct
import sys
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from exportar_protagonista_web import coordenadas, topologia


def exportar(fbx, destino):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(fbx))
    obj, = (o for o in bpy.context.selected_objects if o.type == 'MESH')
    bpy.context.view_layer.objects.active = obj
    reduzir = obj.modifiers.new(name='Malha do jogo', type='DECIMATE')
    reduzir.ratio = .32
    bpy.ops.object.modifier_apply(modifier=reduzir.name)
    vertices, uv, faces = topologia(obj.data)
    coords = coordenadas(obj)[vertices]
    # O pivô fica no centro da pega, abaixo da cabeça da foice.
    coords -= np.array((.154, 0, .435))
    pos = coords[:, [0, 2, 1]] * 1050
    pos[:, 2] *= -1
    dados = struct.pack('<II', len(vertices), len(faces)) + uv.tobytes()
    dados += pos.round().astype('<i2').tobytes() + faces.tobytes()
    (destino / 'foice-luanda.bin').write_bytes(dados)
    material = obj.data.materials[0]
    imagem, = (n.image for n in material.node_tree.nodes if n.type == 'TEX_IMAGE')
    imagem.save(filepath=str(destino / 'foice-luanda.jpg'))
    print(f'Foice exportada com {len(vertices)} vértices e {len(faces) // 3} triângulos.')


if __name__ == '__main__':
    exportar(*(Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:]))
