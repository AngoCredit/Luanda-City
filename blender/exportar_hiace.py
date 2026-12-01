"""Importa o Toyota Hiace, pinta-o como táxi de Luanda e exporta os assets.

O binário é o formato estático leve usado pelo renderer WebGL; o GLB fica
disponível para o projecto Godot.
"""
import bpy
import struct
from pathlib import Path
from mathutils import Vector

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
for obj in meshes:
    mesh = obj.data
    mesh.calc_loop_triangles()
    material_name = (obj.data.materials[0].name.lower() if obj.data.materials else "parts")
    color = palette.get(material_name, palette["parts"])
    rgba = bytes(round(max(0.0, min(1.0, c)) * 255) for c in (*color, 1.0))
    for tri in mesh.loop_triangles:
        base = len(vertices) // 20
        for vertex_index in tri.vertices:
            x, y, z = game_point(obj.matrix_world @ mesh.vertices[vertex_index].co)
            vertices.extend(struct.pack("<fff4B4B", x, y, z, *rgba, 0, 0, 255, 0))
        indices.extend((base, base + 1, base + 2))

assert len(vertices) // 20 < 65536
identity = struct.pack("<16f", *[1 if i % 5 == 0 else 0 for i in range(16)])
header = struct.pack("<4I", len(vertices) // 20, len(indices), 1, 2)
(out / "taxi-hiace.bin").write_bytes(header + vertices + identity + identity + struct.pack(f"<{len(indices)}H", *indices))

# GLB Godot: apenas as peças do veículo, sem câmaras/luzes auxiliares.
bpy.ops.object.select_all(action="DESELECT")
for obj in meshes:
    obj.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.export_scene.gltf(filepath=str(root / "godot/marginal/taxi_hiace_luanda.glb"),
                           export_format="GLB", use_selection=True, export_materials="EXPORT")
print("TAXI_HIACE_OK", len(vertices) // 20, len(indices) // 3)
