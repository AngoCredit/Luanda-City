"""Rebuild WebGL motion assets while retaining the browser's vertex numbering.

Open the fitted protagonist .blend and pass the current WebGL binary, the
death-motion FBX and an output directory after --.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy

import atualizar_gestos
import exportar_golpe
import exportar_morte
import exportar_protagonista_web


def topologia_compativel(mesh, referencia):
    dados = referencia.read_bytes()
    vertices, indices, quadros = struct.unpack_from('<III', dados)
    uv = np.frombuffer(dados, '<f4', vertices * 2, 12).reshape(-1, 2)
    inicio = 12 + vertices * (8 + 14 * quadros * 6)
    faces = np.frombuffer(dados, '<u2', indices, inicio)
    mesh.calc_loop_triangles()
    cantos = [loop for tri in mesh.loop_triangles for loop in tri.loops]
    uv_fonte = np.array([mesh.uv_layers.active.data[loop].uv[:] for loop in cantos])
    if len(cantos) != len(faces) or not np.allclose(uv_fonte, uv[faces], atol=2e-6, rtol=0):
        raise ValueError('A ordem dos triângulos ou o atlas UV diverge do pacote WebGL.')
    ordem = np.full(vertices, -1, dtype=int)
    for indice, vertice in zip(faces, (mesh.loops[loop].vertex_index for loop in cantos)):
        anterior = ordem[indice]
        if anterior >= 0:
            if (mesh.vertices[anterior].co - mesh.vertices[vertice].co).length > .00001:
                raise ValueError(f'Vertices incompatíveis no índice WebGL {indice}.')
        else:
            ordem[indice] = vertice
    if (ordem < 0).any():
        raise ValueError('O pacote WebGL contém vértices sem correspondência.')
    return ordem, uv, faces


def gerar(referencia, morte, destino):
    cena = bpy.context.scene
    rig, = (obj for obj in cena.objects if obj.type == 'ARMATURE')
    malha, = (obj for obj in cena.objects if obj.type == 'MESH' and obj.find_armature() == rig)
    topologia = topologia_compativel(malha.data, referencia)
    with (referencia.parent / 'capoeira-luanda.bin').open('rb') as antigo:
        _, quadros, duracao = struct.unpack('<IIf', antigo.read(12))
    destino.mkdir(parents=True, exist_ok=True)
    versoes = destino / 'protagonista-versoes'
    versoes.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=destino) as temporario:
        pasta = Path(temporario)
        exportar_protagonista_web.exportar(pasta, dados_topologia=topologia, exportar_cor=False, corrigir_olhar=True)
        atualizar_gestos.capoeira_web(cena, rig, malha, bpy.data.actions['Capoeira'], pasta,
                                     dados_topologia=topologia, tempo_publicado=(quadros, duracao))
        exportar_golpe.exportar(pasta / 'golpe-luanda.bin', dados_topologia=topologia)
        exportar_golpe.exportar(pasta / 'foice-golpe-luanda.bin', foice=True, dados_topologia=topologia)
        exportar_morte.exportar(morte, pasta / 'morte-luanda.bin', dados_topologia=topologia)

        ficheiros = {}
        build = hashlib.sha256()
        for recurso in sorted(pasta.iterdir()):
            dados = recurso.read_bytes()
            digest = hashlib.sha256(dados).hexdigest()
            nome = f'{recurso.stem}.{digest[:16]}{recurso.suffix}'
            (versoes / nome).write_bytes(dados)
            ficheiros[recurso.name] = {'ficheiro': nome, 'sha256': digest}
            build.update(bytes.fromhex(digest))
        manifesto = {'build': build.hexdigest()[:16], 'recursos': ficheiros}
        (destino / 'protagonista-manifesto.json').write_text(json.dumps(manifesto, indent=2) + '\n', encoding='utf-8')
        print('PROTAGONISTA_BUILD', manifesto['build'], len(ficheiros), 'recursos')


if __name__ == '__main__':
    gerar(*(Path(arg).resolve() for arg in sys.argv[sys.argv.index('--') + 1:]))
