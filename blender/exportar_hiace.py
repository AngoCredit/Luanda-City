"""Importa o Toyota Hiace, pinta-o como táxi de Luanda e exporta os assets.

O binário é o formato estático leve usado pelo renderer WebGL; o GLB fica
disponível para o projecto Godot.
"""
import bpy
import math
import struct
import sys
from pathlib import Path

source = Path(r"C:/Users/Ivan Lima/Downloads/3d para o jogo/Carros/2005_toyota_hiace.glb")
root = Path(__file__).parent.parent
out = root / "docs/modelos"
out.mkdir(parents=True, exist_ok=True)

bpy.ops.import_scene.gltf(filepath=str(source))
ignore = {"Cube", "Esfera icosaédrica", "Esfera icosaédrica.001"}
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.name not in ignore]

# Cores inspiradas nos táxis azuis/brancos de Luanda.
palette = {
    "paint": (0.035, 0.18, 0.72),
    "parts": (0.92, 0.92, 0.88),
    "material": (0.92, 0.92, 0.88),
    "black": (0.018, 0.025, 0.035),
    "wheel": (0.025, 0.028, 0.032),
    "glass": (0.035, 0.12, 0.18),
    "glass2": (0.06, 0.20, 0.28),
    "lights": (1.0, 0.82, 0.42),
    "chrome": (0.56, 0.60, 0.64),
    "chrome_grill": (0.30, 0.34, 0.39),
    "logo": (0.95, 0.95, 0.90),
}
for material in bpy.data.materials:
    key = material.name.lower()
    color = palette.get(key)
    if color:
        material.diffuse_color = (*color, 1.0)
        if material.use_nodes:
            bsdf = next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf:
                bsdf.inputs["Base Color"].default_value = (*color, 1.0)

# Origem: X é o comprimento do Hiace; no jogo Z é o eixo longitudinal.
points = []
for obj in meshes:
    points.extend(obj.matrix_world @ v.co for v in obj.data.vertices)
min_z = min(p.z for p in points)
scale = 1.2
def game_point(p):
    return (p.y * scale, (p.z - min_z) * scale, -p.x * scale)

vertices = bytearray()
indices = []
rodas = [obj for obj in meshes if obj.data.materials and obj.data.materials[0].name.lower() == "wheel"]
if len(rodas) != 4:
    raise ValueError(f"O Hiace deve ter quatro rodas independentes, encontradas: {len(rodas)}")
juntas = {obj: i for i, obj in enumerate(sorted(rodas, key=lambda o: o.name), 1)}


def triangulo(pontos, rgba, junta):
    base = len(vertices) // 20
    for ponto in pontos:
        vertices.extend(struct.pack("<fff4B4B", *ponto, *rgba, junta, junta, 255, 0))
    indices.extend((base, base + 1, base + 2))


def aro(pontos, junta):
    xs, ys, zs = zip(*pontos)
    lado = 1 if sum(xs) > 0 else -1
    x = (max(xs) if lado > 0 else min(xs)) + lado * .003
    y, z = (min(ys) + max(ys)) * .5, (min(zs) + max(zs)) * .5

    def ponto(r, t, relevo=0):
        return x + lado * relevo, y + math.cos(t) * r, z + math.sin(t) * r

    for i in range(24):
        a, b = i * math.tau / 24, (i + 1) * math.tau / 24
        triangulo((ponto(0, 0), ponto(.186, a), ponto(.186, b)), (39, 43, 46, 255), junta)
        triangulo((ponto(0, 0, .003), ponto(.049, a, .003), ponto(.049, b, .003)), (116, 121, 126, 255), junta)
    for i in range(6):
        a = i * math.tau / 6
        raiz, ponta = .047, .165
        p = ponto(raiz, a - .19, .002)
        q = ponto(ponta, a - .09, .002)
        r = ponto(ponta, a + .09, .002)
        t = ponto(raiz, a + .19, .002)
        triangulo((p, q, r), (123, 130, 136, 255), junta)
        triangulo((p, r, t), (100, 107, 112, 255), junta)


for obj in meshes:
    mesh = obj.data
    mesh.calc_loop_triangles()
    material_name = (obj.data.materials[0].name.lower() if obj.data.materials else "parts")
    color = palette.get(material_name, palette["parts"])
    rgba = bytes(round(max(0.0, min(1.0, c)) * 255) for c in (*color, 1.0))
    junta = juntas.get(obj, 0)
    pontos = [game_point(obj.matrix_world @ v.co) for v in mesh.vertices]
    for tri in mesh.loop_triangles:
        triangulo([pontos[i] for i in tri.vertices], rgba, junta)
    if junta:
        aro(pontos, junta)

assert len(vertices) // 20 < 65536
ossos = len(juntas) + 1
identity = struct.pack("<16f", *[1 if i % 5 == 0 else 0 for i in range(16)])
header = struct.pack("<4I", len(vertices) // 20, len(indices), ossos, 2)
(out / "taxi-hiace.bin").write_bytes(header + vertices + identity * (2 * ossos) + struct.pack(f"<{len(indices)}H", *indices))
print("TAXI_HIACE_OK", len(vertices) // 20, len(indices) // 3, ossos)

if "--web-only" not in sys.argv:
    # GLB Godot: apenas as peças do veículo, sem câmaras/luzes auxiliares.
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.export_scene.gltf(filepath=str(root / "godot/marginal/taxi_hiace_luanda.glb"),
                               export_format="GLB", use_selection=True, export_materials="EXPORT")
