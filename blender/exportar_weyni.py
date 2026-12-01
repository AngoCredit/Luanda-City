"""Importa o Weyni, reutiliza as ações do protagonista atual e exporta clips WebGL."""
import bpy
from pathlib import Path

weyni = Path(r"C:/Users/Ivan Lima/Downloads/Weyni.glb")
bpy.ops.import_scene.gltf(filepath=str(weyni))
rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and o.name != 'Armature')
mesh_obj = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.find_armature() == rig)
rig.animation_data_create()

# O GLB novo usa um esqueleto diferente. Renomear os ossos preserva os grupos
# de influência e permite reutilizar as ações já existentes no protagonista.
retarget = {
    'Pelvis':'Hips', 'Spine01':'Spine', 'Spine02':'Chest',
    'NeckTwist01':'Neck', 'NeckTwist02':'Neck_Twist_A',
    'L_Clavicle':'Left_Shoulder', 'L_Upperarm':'Left_UpperArm',
    'L_Forearm':'Left_LowerArm', 'L_Hand':'Left_Hand',
    'R_Clavicle':'Right_Shoulder', 'R_Upperarm':'Right_UpperArm',
    'R_Forearm':'Right_LowerArm', 'R_Hand':'Right_Hand',
    'L_Thigh':'Left_UpperLeg', 'L_Calf':'Left_LowerLeg',
    'L_Foot':'Left_Foot', 'L_ToeBase':'Left_Toes',
    'R_Thigh':'Right_UpperLeg', 'R_Calf':'Right_LowerLeg',
    'R_Foot':'Right_Foot', 'R_ToeBase':'Right_Toes',
}
finger_map = {
    'Pinky':'Pinky', 'Ring':'Ring', 'Mid':'Middle', 'Index':'Index', 'Thumb':'Thumb'
}
for side, prefix in (('L','Left_'),('R','Right_')):
    for finger, old in finger_map.items():
        for i in range(1,4):
            retarget[f'{side}_{finger}{i}']=f'{prefix}{old}{"Proximal" if i==1 else "Intermediate" if i==2 else "Distal"}'
for source, target in list(retarget.items()):
    if rig.data.bones.get(source) and not rig.data.bones.get(target):
        rig.data.bones[source].name = target

# Remove apenas o modelo antigo da cena; as ações permanecem no bpy.data.actions.
for obj in list(bpy.context.scene.objects):
    if obj.type in {'ARMATURE', 'MESH'} and obj not in {rig, mesh_obj}:
        bpy.data.objects.remove(obj, do_unlink=True)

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
    raise RuntimeError('A textura Base Color do Weyni não foi encontrada')
base_img.name = 'weyni_basecolor'

source = Path(__file__).with_name('exportar_v1.py').read_text(encoding='utf-8')
source = source.replace("protagonista-v1.bin", "protagonista-weyni.bin")
source = source.replace("pegas-v1.json", "pegas-weyni.json")
source = source.replace("protagonista-v1.jpg", "protagonista-weyni.jpg")
source = source.replace("next(i for i in bpy.data.images if 'basecolor' in i.name.lower())", "bpy.data.images['weyni_basecolor']")
exec(compile(source, 'exportar_weyni_runtime.py', 'exec'), globals(), globals())

# Exportação Godot: o esqueleto já está com as ações retargetadas.
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
mesh_obj.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(
    filepath=str(Path(__file__).parent.parent / 'godot/marginal/Weyni_animado.glb'),
    export_format='GLB', use_selection=True, export_animations=True,
    export_animation_mode='ACTIONS', export_nla_strips=False,
)
