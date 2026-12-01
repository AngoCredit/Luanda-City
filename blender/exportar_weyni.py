"""Importa o Weyni, reutiliza as ações do protagonista atual e exporta clips WebGL."""
import bpy
from pathlib import Path

weyni = Path(r"C:/Users/Ivan Lima/Downloads/3d para o jogo/jogadores e personagens do jogo/Weyni.glb")
bpy.ops.import_scene.gltf(filepath=str(weyni))
rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and o.name != 'Armature')
mesh = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.find_armature() == rig)
rig.animation_data_create()

# Remove apenas o modelo antigo da cena; as ações permanecem no bpy.data.actions.
for obj in list(bpy.context.scene.objects):
    if obj.type in {'ARMATURE', 'MESH'} and obj not in {rig, mesh}:
        bpy.data.objects.remove(obj, do_unlink=True)

base_img = None
for material in mesh.data.materials:
    if not material or not material.use_nodes:
        continue
    bsdf = next((node for node in material.node_tree.nodes if node.type == 'BSDF_PRINCIPLED'), None)
    socket = bsdf.inputs.get('Base Color') if bsdf else None
    if socket and socket.is_linked and getattr(socket.links[0].from_node, 'image', None):
        base_img = socket.links[0].from_node.image
        break
if base_img is None:
    raise RuntimeError('A textura Base Color do Weyni não foi encontrada')
base_img.name = 'weyni_basecolor'

source = Path(__file__).with_name('exportar_v1.py').read_text(encoding='utf-8')
source = source.replace("protagonista-v1.bin", "protagonista-weyni.bin")
source = source.replace("pegas-v1.json", "pegas-weyni.json")
source = source.replace("protagonista-v1.jpg", "protagonista-weyni.jpg")
source = source.replace("next(i for i in bpy.data.images if 'basecolor' in i.name.lower())", "bpy.data.images['weyni_basecolor']")
exec(compile(source, 'exportar_weyni_runtime.py', 'exec'), globals(), globals())
