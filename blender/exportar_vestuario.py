
"""Export wear masks and attachment points for the web protagonist's existing mesh."""
import json
import sys
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
from exportar_protagonista_web import coordenadas, topologia


def amostrar(indices, n=14):
    if not len(indices):
        raise ValueError('A zona do acessório ficou sem vértices')
    return indices[np.linspace(0, len(indices) - 1, min(n, len(indices)), dtype=int)].tolist()


def exportar(destino):
    rig, = (o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    obj, = (o for o in bpy.context.scene.objects if o.type == 'MESH' and o.find_armature() == rig)
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    vertices, _, _ = topologia(obj.data)
    co = coordenadas(obj)
    co[:, 2] -= co[:, 2].min()
    co *= 1.8 / co[:, 2].max()
    x, _, y = co[vertices].T

    def grupo(prefixos):
        grupos = {g.index for g in obj.vertex_groups
                  if any(g.name.endswith(n) for n in prefixos)}
        pertencem = np.array([any(g.group in grupos and g.weight > .32 for g in v.groups)
                              for v in obj.data.vertices], dtype=bool)
        return pertencem[vertices]

    cabeca = np.flatnonzero(y >= np.quantile(y[y > 1.60], .79))
    palma = np.flatnonzero(grupo(('RightHand',)))
    dedos = np.flatnonzero(grupo(('RightHandMiddle2', 'RightHandMiddle3', 'RightHandRing2')))
    polegar = np.flatnonzero(grupo(('RightHandThumb1', 'RightHandThumb2')))
    pes = []
    for lado in ('Left', 'Right'):
        pe = grupo((lado + 'Foot', lado + 'ToeBase'))
        zona = np.flatnonzero(pe & (y <= .15) & (y >= .035))
        pes.append(amostrar(zona if len(zona) else np.flatnonzero(pe)))

    # The upper mask fades before the skin around the shoulders and neck.
    tronco = np.minimum(np.clip((.27 - np.abs(x)) / .065, 0, 1),
                        np.clip((1.53 - y) / .16, 0, 1))
    camisa = tronco * np.clip((y - .88) / .07, 0, 1)
    calcas = np.clip((y - .18) / .12, 0, 1) * np.clip((.99 - y) / .11, 0, 1)
    calcas *= np.clip((.32 - np.abs(x)) / .09, 0, 1)
    mascara = (np.column_stack((camisa, calcas)) * 255).round().astype(np.uint8)
    (destino / 'vestuario-luanda.bin').write_bytes(mascara.tobytes())
    ancoras = dict(cabeca=amostrar(cabeca), palma=amostrar(palma), dedos=amostrar(dedos), polegar=amostrar(polegar),
                   peE=pes[0], peD=pes[1])
    (destino / 'acessorios-luanda.json').write_text(json.dumps(ancoras, separators=(',', ':')), encoding='utf-8')
    print(f'Vestuário exportado para {len(vertices)} vértices.')


if __name__ == '__main__':
    exportar(Path(sys.argv[sys.argv.index('--') + 1]).resolve())
