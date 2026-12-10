"""Export the licensed GLB as a small, untextured WebGL mesh with baked colours."""
import sys
from pathlib import Path

import bpy
import numpy as np


fonte, destino = (Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(fonte))
imagens = {}
triangulos = []
for obj in list(bpy.context.scene.objects):
    if obj.type != 'MESH':
        continue
    malha = obj.data
    malha.calc_loop_triangles()
    if len(malha.loop_triangles) > 160:
        bpy.context.view_layer.objects.active = obj
        mod = obj.modifiers.new('Malha WebGL', 'DECIMATE')
        mod.ratio = .23
        bpy.ops.object.modifier_apply(modifier=mod.name)
        malha.calc_loop_triangles()
    uv = malha.uv_layers.active
    materiais = []
    for mat in malha.materials:
        shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        base = shader.inputs['Base Color']
        imagem = getattr(base.links[0].from_node, 'image', None) if base.is_linked else None
        if imagem is not None and imagem.name not in imagens:
            imagem.scale(256, 256)
            pixels = np.empty(256*256*4, dtype=np.float32)
            imagem.pixels.foreach_get(pixels)
            imagens[imagem.name] = pixels.reshape(256, 256, 4)
        materiais.append((tuple(base.default_value[:3]), imagens.get(imagem.name) if imagem else None))
    for tri in malha.loop_triangles:
        cor, textura = materiais[tri.material_index]
        for loop, vert in zip(tri.loops, tri.vertices):
            x,y,z = obj.matrix_world @ malha.vertices[vert].co
            rgb = cor
            if textura is not None and uv:
                u,v = uv.data[loop].uv
                rgb = textura[int((v % 1)*256),int((u % 1)*256),:3]
            triangulos.append((x*.056, z*.056, (6.27-y)*.056, *rgb))

dados = np.array(triangulos, dtype='<f4')
if not len(dados) or len(dados) > 65000 or not np.isfinite(dados).all():
    raise ValueError('Malha do rifle inválida.')
destino.write_bytes(dados.tobytes())
print(f'Rifle de pulso: {len(dados)//3} triângulos, {dados.nbytes} bytes.')
