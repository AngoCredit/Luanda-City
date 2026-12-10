"""Fit the supplied Mixamo FBX rig to the current protagonist.

blender --background --python-exit-code 1 --python blender/atualizar_rig_luanda.py -- <donor.fbx> <output-directory>
"""
import json
import math
import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exportar_protagonista_web import coordenadas


ROOT = Path(__file__).resolve().parents[1]
MODELO = ROOT / 'godot/marginal/Protagonista_Luanda.glb'


def selecionar(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def amostrar(cena, rig, malha, acao, frame):
    rig.animation_data.action = acao
    rig.animation_data.action_slot = acao.slots[0]
    inteiro = math.floor(frame)
    cena.frame_set(inteiro, subframe=frame - inteiro)
    bpy.context.view_layer.update()
    return coordenadas(malha)


def ler_glb(path):
    dados = path.read_bytes()
    tamanho, tipo = struct.unpack_from('<I4s', dados, 12)
    if dados[:4] != b'glTF' or tipo != b'JSON':
        raise ValueError(f'GLB inválido: {path.name}')
    return json.loads(dados[20:20+tamanho]), dados[20+tamanho:]


def atualizar_ossos_glb(reexportado, destino):
    # Conserva os buffers originais da malha, das texturas e dos clips.
    original, buffers = ler_glb(MODELO)
    novo, _ = ler_glb(reexportado)
    ossos = {novo['nodes'][i]['name']: novo['nodes'][i] for i in novo['skins'][0]['joints']}
    for i in original['skins'][0]['joints']:
        no = original['nodes'][i]
        convertido = ossos[no['name']]
        for campo, padrao in (('translation', [0, 0, 0]), ('rotation', [0, 0, 0, 1]), ('scale', [1, 1, 1])):
            a, b = np.array(no.get(campo, padrao)), np.array(convertido.get(campo, padrao))
            if campo == 'rotation' and np.dot(a, b) < 0:
                b = -b
            if np.max(np.abs(a-b)) > .00005:
                raise ValueError(f'O osso {no["name"]} mudou a pose de repouso no GLB.')
            if campo in convertido or campo in no:
                no[campo] = b.tolist()
    json_glb = json.dumps(original, ensure_ascii=False, separators=(',', ':')).encode()
    json_glb += b' ' * (-len(json_glb) % 4)
    destino.write_bytes(struct.pack('<4sII', b'glTF', 2, 20 + len(json_glb) + len(buffers))
                        + struct.pack('<I4s', len(json_glb), b'JSON') + json_glb + buffers)


def atualizar(fbx, saida):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(MODELO))
    cena = bpy.context.scene
    original, = (o for o in cena.objects if o.type == 'ARMATURE')
    malha, = (o for o in cena.objects if o.type == 'MESH' and o.find_armature() == original)
    restantes = set(cena.objects) - {original, malha}
    acoes = [(acao, tuple(acao.frame_range)) for acao in bpy.data.actions]
    if not acoes:
        raise ValueError('O protagonista de origem não tem animações.')

    anteriores = set(cena.objects)
    bpy.ops.wm.fbx_import(filepath=str(fbx))
    importados = set(cena.objects) - anteriores
    novo, = (o for o in importados if o.type == 'ARMATURE')
    def hierarquia(rig):
        return {osso.name: osso.parent.name if osso.parent else None for osso in rig.data.bones}

    if hierarquia(novo) != hierarquia(original):
        raise ValueError('O FBX deve incluir os mesmos ossos e relações do protagonista.')
    for objeto in importados - {novo}:
        bpy.data.objects.remove(objeto, do_unlink=True)

    nome = original.name
    novo.matrix_world = original.matrix_world.copy()
    selecionar(novo)
    bpy.ops.object.mode_set(mode='EDIT')
    for osso in novo.data.edit_bones:
        referencia = original.data.bones[osso.name]
        osso.use_connect = False
        osso.matrix = referencia.matrix_local
        osso.length = referencia.length
        osso.use_deform = referencia.use_deform
    bpy.ops.object.mode_set(mode='OBJECT')
    novo.animation_data_create()
    for osso in novo.pose.bones:
        osso.rotation_mode = original.pose.bones[osso.name].rotation_mode

    amostras = []
    for acao, (inicio, fim) in acoes:
        for frame in sorted({inicio, (inicio + fim) / 2, fim}):
            amostras.append((acao, frame, amostrar(cena, original, malha, acao, frame)))

    mundo = malha.matrix_world.copy()
    malha.parent = novo
    malha.matrix_world = mundo
    for modificador in malha.modifiers:
        if modificador.type == 'ARMATURE':
            modificador.object = novo

    erro = 0.
    for acao, frame, referencia in amostras:
        atual = amostrar(cena, novo, malha, acao, frame)
        if not np.isfinite(atual).all():
            raise ValueError(f'Pose inválida em {acao.name}.')
        erro = max(erro, float(np.max(np.abs(referencia - atual))))
    if erro > .0001:
        raise ValueError(f'O novo rig desloca a malha em {erro:.6f} m.')

    bpy.data.objects.remove(original, do_unlink=True)
    for objeto in restantes:
        bpy.data.objects.remove(objeto, do_unlink=True)
    novo.name = nome
    novo.data.name = 'Rig Mixamo do protagonista'
    novo['Fonte do esqueleto'] = fbx.name
    novo.show_in_front = True
    novo.data.display_type = 'STICK'
    grupos = {nome: novo.data.collections.new(nome) for nome in ('Corpo', 'Braços', 'Mãos', 'Pernas')}
    for osso in novo.data.bones:
        parte = osso.name.partition(':')[2]
        lado = parte.removeprefix('Left').removeprefix('Right')
        if lado.startswith(('UpLeg', 'Leg', 'Foot', 'Toe')):
            grupo = 'Pernas'
        elif lado.startswith('Hand') and lado != 'Hand':
            grupo = 'Mãos'
        elif lado in ('Shoulder', 'Arm', 'ForeArm', 'Hand'):
            grupo = 'Braços'
        else:
            grupo = 'Corpo'
        grupos[grupo].assign(osso)
    for acao, _ in acoes:
        acao.use_fake_user = True
    idle = bpy.data.actions.get('Idle')
    if idle:
        amostrar(cena, novo, malha, idle, idle.frame_range[0])
    selecionar(novo)
    malha.select_set(True)
    for imagem in bpy.data.images:
        if imagem.source == 'FILE' and all(imagem.size):
            imagem.pack()

    saida.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(saida / 'Protagonista_Luanda.blend'), compress=True)
    with TemporaryDirectory(dir=saida) as temporario:
        caminho = Path(temporario) / 'rig.glb'
        bpy.ops.export_scene.gltf(filepath=str(caminho), export_format='GLB', use_selection=True,
                                 export_animations=False)
        atualizar_ossos_glb(caminho, saida / 'Protagonista_Luanda.glb')
    print(f'RIG_VALIDADO {len(novo.data.bones)} ossos, {len(acoes)} clips, '
          f'{len(amostras)} poses, desvio máximo {erro:.8f} m')


if __name__ == '__main__':
    atualizar(*map(lambda arg: Path(arg).resolve(), sys.argv[sys.argv.index('--') + 1:]))
