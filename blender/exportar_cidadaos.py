"""Blender: protagonist .blend, original citizen pack GLB, and output directory follow --."""
import math
import re
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from exportar_protagonista_web import coordenadas
from preparar_protagonista import amostrar


AZULEJO, MARGEM, COLUNAS = 256, 3, 8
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


PAIS = {
    'Hips': None, 'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1',
    'Neck': 'Spine2', 'Head': 'Neck',
}
for lado in ('Left', 'Right'):
    for junta, pai in (('Arm', 'Spine2'), ('ForeArm', lado+'Arm'), ('Hand', lado+'ForeArm'),
                       ('UpLeg', 'Hips'), ('Leg', lado+'UpLeg'), ('Foot', lado+'Leg')):
        PAIS[lado+junta] = pai

OSSOS = list(PAIS)
INDICES = {osso: i for i, osso in enumerate(OSSOS)}
IDLE, PASSOS = 8, 12


def matrizes(cena, rig):
    mundo, inversa = rig.matrix_world, rig.matrix_world.inverted()
    ossos = {b.name.split(':')[-1]: b for b in rig.pose.bones}
    repouso = {k: mundo @ b.bone.head_local for k, b in ossos.items()}
    esperadas = [('Idle', IDLE, True), ('LookAround', IDLE, True), ('TalkGesture', IDLE, True),
                 ('Walk', PASSOS, False), ('Caminhada com apoio plantar', PASSOS, False)]
    rig.animation_data.use_nla = False
    poses = {}
    for nome, quantidade, alternar in esperadas:
        acao = bpy.data.actions[nome]
        rig.animation_data.action = acao
        rig.animation_data.action_slot = acao.slots[0]
        inicio, fim = acao.frame_range
        quadros = []
        for i in range(quantidade):
            fase = i / quantidade
            if alternar:
                fase = (1 - math.cos(fase * math.tau)) / 2
            amostrar(cena, inicio + (fim - inicio) * fase)
            quadro = []
            for osso in OSSOS:
                b = ossos[osso]
                matriz = mundo @ b.matrix @ b.bone.matrix_local.inverted() @ inversa
                rotacao = np.array(matriz.to_3x3())
                if osso.endswith(('UpLeg', 'Leg', 'Foot')):
                    # Keep steps in the model's sagittal plane, including for skirts.
                    angulo = math.atan2(rotacao[2, 1], rotacao[2, 2]) * .83
                    c, s = math.cos(angulo), math.sin(angulo)
                    rotacao = [[1, 0, 0], [0, c, -s], [0, s, c]]
                quadro.append(rotacao)
            quadros.append(quadro)
        poses[nome] = np.array(quadros)
    return repouso, poses


def suave(x, a, b):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def distribuir(pesos, nomes, x, centros, intensidade):
    for i, nome in enumerate(nomes):
        w = np.ones_like(x)
        if i:
            w = suave(x, centros[i-1], centros[i])
        if i+1 < len(nomes):
            w *= 1-suave(x, centros[i], centros[i+1])
        pesos[:, INDICES[nome]] += intensidade*w


def ajustar_rig(coords, repouso):
    x, y, z = coords.T
    largura = np.max(np.abs(x))
    perf = {osso: [0, 0, h] for osso, h in zip(OSSOS[:6], [.51, .57, .65, .74, .82, .865])}
    pesos = np.zeros((len(coords), len(OSSOS)))
    alinhar = np.repeat(np.eye(3)[None, :, :], len(OSSOS), axis=0)
    pernas = (1-suave(z, .425, .55)) * suave(np.abs(x), .008, .07)
    tronco = np.ones_like(z)
    bracos = np.zeros_like(z)
    for lado, sinal in [('Left', 1), ('Right', -1)]:
        lat = x*sinal/largura
        braco = [lado+n for n in ('Arm', 'ForeArm', 'Hand')]
        for osso, pos, altura in zip(braco+['Ponta'], [.29, .55, .81, .97], [.76,.67,.59,.56]):
            amostra = (np.abs(lat-pos)<.085) & (z>.42) & (z<.86)
            centro_y, centro_z = np.median(coords[amostra, 1:], axis=0) if amostra.any() else (0, altura)
            perf[osso] = [sinal*pos*largura, centro_y, centro_z]
        zs = [perf[n][2] for n in braco+['Ponta']]
        altura_braco = np.interp(lat, [.29,.55,.81,.97], zs)
        altura_correta = 1-suave(np.abs(z-altura_braco), .075, .19)
        altura_correta = np.maximum(altura_correta, suave(lat, .42, .61)*suave(z, .40, .49))
        mascara = suave(lat, .19, .40)*altura_correta
        bracos += mascara
        distribuir(pesos, braco, lat, [.425, .63, .85], mascara)
        for osso, filho in zip(braco, braco[1:]):
            origem = Vector(np.subtract(perf[filho], perf[osso]))
            destino = repouso[filho]-repouso[osso]
            alinhar[INDICES[osso]] = np.array(origem.rotation_difference(destino).to_matrix())
        alinhar[INDICES[braco[2]]] = alinhar[INDICES[braco[1]]]
        baixo = (lat>0) & (z<.23)
        lateral, fundo = np.median(coords[baixo,:2], axis=0) if baixo.any() else (.09*sinal, 0)
        cadeia = [lado+n for n in ('Foot','Leg','UpLeg')]
        for osso, pos, h in zip(cadeia, [1,.93,.8], [.065,.279,.505]):
            perf[osso] = [lateral*pos, fundo, h]
        distribuir(pesos, cadeia, z, [.115,.26,.427], pernas*suave(x*sinal,-.04,.04))
    pernas_ativas = pernas*(1-bracos)
    for lado in ('Left', 'Right'):
        i = INDICES[lado+'UpLeg']
        pesos[:, i:i+3] *= (1-bracos)[:, None]
    distribuir(pesos, OSSOS[:6], z, [.51,.58,.675,.76,.83,.88], np.maximum(tronco-pernas_ativas-bracos,0))
    return np.array([perf[k] for k in OSSOS]), alinhar, pesos/pesos.sum(axis=1, keepdims=True)


def amostras_cidadao(coords, repouso, poses):
    minimo, maximo = coords.min(axis=0), coords.max(axis=0)
    altura = maximo[2]-minimo[2]
    base = np.array([(minimo[0]+maximo[0])*.5, (minimo[1]+maximo[1])*.5, minimo[2]])
    coords = (coords-base)/altura
    juntas, alinhamento, pesos = ajustar_rig(coords, repouso)
    locais = coords[:, None, :] - juntas[None, :, :]
    altura_final = np.clip(altura, 1.53, 1.93)
    for delta in poses:
        rotacao = delta @ alinhamento
        for lado in ('Left', 'Right'):
            rotacao[INDICES[lado+'Hand']] = rotacao[INDICES[lado+'ForeArm']]
        destino = juntas.copy()
        for osso, pai in PAIS.items():
            if pai:
                i, j = INDICES[osso], INDICES[pai]
                destino[i] = destino[j] + rotacao[j] @ (juntas[i]-juntas[j])
        saida = np.einsum('vk,kbi,vki->vb', pesos, rotacao, locais)+pesos@destino
        saida[:, 2] -= saida[:, 2].min()
        pos = saida[:, [0, 2, 1]] * altura_final * [1000, 1000, -1000]
        if not np.isfinite(pos).all() or np.abs(pos).max() >= 32767:
            raise ValueError('Pose do cidadão fora do formato WebGL')
        yield pos.round().astype('<i2').tobytes()




def exportar(blend, pack, out):
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    cena = bpy.context.scene
    rig, = (o for o in cena.objects if o.type == 'ARMATURE')
    repouso, poses = matrizes(cena, rig)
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
    pacote = bytearray(struct.pack('<III', len(ordenados), IDLE, PASSOS))
    for i, partes in enumerate(ordenados):
        parado = poses[('Idle','LookAround','TalkGesture')[i%3]]
        caminhada = poses[('Walk','Caminhada com apoio plantar')[i%2]]
        coords, uv, faces = triangulos(partes, indices, *dimensoes)
        pacote.extend(struct.pack('<II', len(coords), len(faces)))
        pacote.extend(uv.tobytes())
        pacote.extend(b''.join(amostras_cidadao(coords, repouso, np.concatenate((parado, caminhada)))))
        pacote.extend(faces.tobytes())
        pacote.extend(bytes(-len(pacote) % 4))
    (out / 'cidadaos-luanda-v2.bin').write_bytes(pacote)
    print('CIDADAOS_WEB', len(ordenados), len(imagens), IDLE+PASSOS, len(pacote))


if __name__ == '__main__':
    exportar(*(Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:]))
