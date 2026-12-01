"""Exporta a personagem Weyni animada para o renderer WebGL e Godot."""
import bpy
from pathlib import Path

root = Path(__file__).parent.parent
source_glb = root / 'godot/marginal/Weyni_animado.glb'
bpy.ops.import_scene.gltf(filepath=str(source_glb))
rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
mesh_obj = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.find_armature() == rig)
rig.animation_data_create()

base_img = None
for material in mesh_obj.data.materials:
    if not material or not material.use_nodes:
        continue
    bsdf = next((node for node in material.node_tree.nodes if node.type == 'BSDF_PRINCIPLED'), None)
    socket = bsdf.inputs.get('Base Color') if bsdf else None
    if socket and socket.is_linked and getattr(socket.links[0].from_node, 'image', None):
        base_img = socket.links[0].from_node.image
        break
if base_img is None:
    raise RuntimeError('Textura Base Color do Weyni não encontrada')
base_img.name = 'weyni_basecolor'

source = Path(__file__).with_name('exportar_v1.py').read_text(encoding='utf-8')
source = source.replace('protagonista-v1.bin', 'protagonista-weyni.bin')
source = source.replace('pegas-v1.json', 'pegas-weyni.json')
source = source.replace('protagonista-v1.jpg', 'protagonista-weyni.jpg')
source = source.replace("next(i for i in bpy.data.images if 'basecolor' in i.name.lower())", "bpy.data.images['weyni_basecolor']")
source = source.replace("out=Path(bpy.data.filepath).parent.parent/'docs/modelos'", "out=Path(r'" + str(root / 'docs/modelos').replace('\\', '/') + "')")
exec(compile(source, 'exportar_weyni_runtime.py', 'exec'), globals(), globals())

bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
mesh_obj.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(
    filepath=str(root / 'godot/marginal/Weyni_animado.glb'),
    export_format='GLB', use_selection=True, export_animations=True,
    export_animation_mode='ACTIONS', export_nla_strips=False,
)
