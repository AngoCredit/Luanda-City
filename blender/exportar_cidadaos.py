"""Blender: protagonist .blend, original citizen pack GLB, and output directory follow --."""
import math
import re
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils.kdtree import KDTree

sys.path.insert(0, str(Path(__file__).parent))
from exportar_protagonista_web import coordenadas
from preparar_protagonista import amostrar


AZULEJO, MARGEM, COLUNAS, QUADROS = 256, 3, 8, 11
ORIGEM = re.compile(r'Citizen 00amza_([0-9]{3})')


def textura(material):
    shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    return shader.inputs['Base Color'].links[0].from_node.image


def atlas(imagens, out):
    linhas = math.ceil(len(imagens) / COLUNAS)
    ancho, altura = COLUNAS * AZULEJO, linhas * AZULEJO
    pixels = np.ones((altura, ancho, 4), dtype=np.float32)
    interior = AZULEJO - 2 * MARGEM
    for i, imagem in enumerate(imagens):
        mini = imagem.copy()
        mini.scale(interior, interior)
        amostra = np.empty(interior * interior * 4, dtype=np.float32)
        mini.pixels.foreach_get(amostra)
        x, y = (i % COLUNAS) * AZULEJO, (i // COLUNAS) * AZULEJO
        pixels[y:y + AZULEJO, x:x + AZULEJO] = np.pad(
            amostra.reshape(interior, interior, 4), ((MARGEM, MARGEM), (MARGEM, MARGEM), (0, 0)), mode='edge')
        bpy.data.images.remove(mini)
    resultado = bpy.data.images.new('Texturas dos cidadãos', ancho, altura, alpha=False)
    resultado.pixels.foreach_set(pixels.reshape(-1))
    resultado.file_format = 'JPEG'
    resultado.save(filepath=str(out / 'cidadaos-luanda.jpg'))
    return ancho, altura


def triangulos(partes, imagem_indice, largura, altura):
    coords, uv, faces, partes_vertices = [], [], [], []
    for obj in partes:
        inicio = len(coords)
        coords.extend(coordenadas(obj))
        malha = obj.data
        malha.calc_loop_triangles()
        mapa_uv = malha.uv_layers.active.data
        usados = {}
        vertices = []
        for tri in malha.loop_triangles:
            i = imagem_indice[textura(obj.data.materials[tri.material_index])]
            for loop in tri.loops:
                u, v = mapa_uv[loop].uv
                chave = (malha.loops[loop].vertex_index, round(u, 6), round(v, 6), i)
                if chave not in usados:
                    usados[chave] = len(uv)
                    vertices.append(chave[0] + inicio)
                    x = (i % COLUNAS) * AZULEJO + MARGEM + np.clip(u, 0, 1) * (AZULEJO - 2 * MARGEM - 1)
                    y = (i // COLUNAS) * AZULEJO + MARGEM + np.clip(v, 0, 1) * (AZULEJO - 2 * MARGEM - 1)
                    uv.append(((x + .5) / largura, (y + .5) / altura))
                faces.append(usados[chave])
        partes_vertices.extend(vertices)
    return np.array(coords, dtype=np.float32)[partes_vertices], np.array(uv, dtype='<f4'), np.array(faces, dtype='<u2')


def referencia(rig, pele):
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    repouso = coordenadas(pele)
    largura = np.ptp(repouso[:, 0])
    altura = np.ptp(repouso[:, 2])
    centro = np.array([(repouso[:, 0].max() + repouso[:, 0].min()) / 2, 0, repouso[:, 2].min()])
    arvore = KDTree(len(repouso))
    for i, v in enumerate(repouso):
        arvore.insert(v, i)
    arvore.balance()
    ossos = {b.name: i for i, b in enumerate(rig.pose.bones)}
    pesos = np.zeros((len(repouso), len(ossos)), dtype=np.float32)
    grupos = list(pele.vertex_groups)
    for v in pele.data.vertices:
        for g in v.groups:
            osso = ossos.get(grupos[g.group].name)
            if osso is not None:
                pesos[v.index, osso] = g.weight
    rig.data.pose_position = 'POSE'
    rig.animation_data.use_nla = False
    return largura, altura, centro, arvore, pesos


def matrizes(cena, rig):
    mundo, inversa = rig.matrix_world, rig.matrix_world.inverted()
    poses = []
    for nome, quantidade in (('Idle', 1), ('Caminhada com apoio plantar', QUADROS - 1)):
        acao = bpy.data.actions[nome]
        rig.animation_data.action = acao
        rig.animation_data.action_slot = acao.slots[0]
        inicio, fim = acao.frame_range
        for i in range(quantidade):
            amostrar(cena, inicio + (fim - inicio) * i / quantidade)
            poses.append(np.array([mundo @ b.matrix @ b.bone.matrix_local.inverted() @ inversa
                                   for b in rig.pose.bones], dtype=np.float32))
    return poses


def amostras_cidadao(coords, ref, poses):
    largura, altura, centro, arvore, ref_pesos = ref
    minimo, maximo = coords.min(axis=0), coords.max(axis=0)
    base = np.array([(minimo[0]+maximo[0])*.5, (minimo[1]+maximo[1])*.5, minimo[2]])
    escala = np.array([largura / (maximo[0]-minimo[0]), altura / (maximo[2]-minimo[2]), altura / (maximo[2]-minimo[2])])
    tamanho = float(np.clip(maximo[2]-minimo[2], 1.53, 1.93))
    normalizado = (coords-base)*escala+centro
    pesos = []
    for v in normalizado:
        perto = arvore.find_n(v, 4)
        w = sum(ref_pesos[i] / max(d, .008) for _, i, d in perto)
        if w.sum() == 0:
            w[int(np.argmax(ref_pesos[perto[0][1]]))] = 1
        pesos.append(w / w.sum())
    pesos = np.array(pesos)
    homogeneas = np.column_stack((normalizado, np.ones(len(normalizado), dtype=np.float32)))
    for matriz in poses:
        coords = np.einsum('vbi,vi->vb', np.einsum('vk,kbi->vbi', pesos, matriz), homogeneas)[:, :3]
        coords = (coords-centro)/escala
        coords[:, 2] -= coords[:, 2].min()
        coords *= tamanho/(maximo[2]-minimo[2])
        pos = coords[:, [0, 2, 1]] * [1000, 1000, -1000]
        if not np.isfinite(pos).all() or np.abs(pos).max() >= 32767:
            raise ValueError('Pose do cidadão fora do formato WebGL')
        yield pos.round().astype('<i2').tobytes()


def exportar(blend, pack, out):
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    cena = bpy.context.scene
    rig, = (o for o in cena.objects if o.type == 'ARMATURE')
    pele, = (o for o in cena.objects if o.type == 'MESH' and o.find_armature() == rig)
    ref = referencia(rig, pele)
    poses = matrizes(cena, rig)
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(pack))
    grupos = {}
    for obj in set(bpy.data.objects)-antes:
        if obj.type != 'MESH':
            continue
        dono = ORIGEM.search(obj.name) or ORIGEM.search(obj.data.name)
        if not dono and obj.parent:
            dono = ORIGEM.search(obj.parent.name)
        if dono:
            grupos.setdefault(dono[1], []).append(obj)
    ordenados = [sorted(grupos[k], key=lambda o: o.name) for k in sorted(grupos)]
    if not ordenados:
        raise ValueError('Sem cidadãos reconhecíveis: ' + ', '.join(o.name for o in set(bpy.data.objects)-antes))
    imagens = list(dict.fromkeys(textura(m) for partes in ordenados for o in partes for m in o.data.materials))
    dimensoes = atlas(imagens, out)
    indices = {imagem: i for i, imagem in enumerate(imagens)}
    pacote = bytearray(struct.pack('<II', len(ordenados), QUADROS))
    for partes in ordenados:
        coords, uv, faces = triangulos(partes, indices, *dimensoes)
        pacote.extend(struct.pack('<II', len(coords), len(faces)))
        pacote.extend(uv.tobytes())
        pacote.extend(b''.join(amostras_cidadao(coords, ref, poses)))
        pacote.extend(faces.tobytes())
        pacote.extend(bytes(-len(pacote) % 4))
    (out / 'cidadaos-luanda.bin').write_bytes(pacote)
    print('CIDADAOS_WEB', len(ordenados), len(imagens), QUADROS, len(pacote))


if __name__ == '__main__':
    exportar(*(Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:]))
