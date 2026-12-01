"""Retargeta clips Mixamo FBX para os ossos reais do Weyni para o Godot."""
import bpy
from pathlib import Path

ROOT = Path(r"C:/Users/Ivan Lima/Downloads")
clips = {
    'Running.fbx': 'RunFBX',
    'Jumping Down.fbx': 'JumpDown',
    'Falling To Roll.fbx': 'FallRoll',
    'Kneeling Down.fbx': 'KneelingDown',
}
mapping = {
    'Pelvis':'mixamorig:Hips', 'Spine01':'mixamorig:Spine', 'Spine02':'mixamorig:Spine1',
    'NeckTwist01':'mixamorig:Neck', 'Head':'mixamorig:Head',
    'L_Clavicle':'mixamorig:LeftShoulder', 'L_Upperarm':'mixamorig:LeftArm',
    'L_Forearm':'mixamorig:LeftForeArm', 'L_Hand':'mixamorig:LeftHand',
    'R_Clavicle':'mixamorig:RightShoulder', 'R_Upperarm':'mixamorig:RightArm',
    'R_Forearm':'mixamorig:RightForeArm', 'R_Hand':'mixamorig:RightHand',
    'L_Thigh':'mixamorig:LeftUpLeg', 'L_Calf':'mixamorig:LeftLeg',
    'L_Foot':'mixamorig:LeftFoot', 'L_ToeBase':'mixamorig:LeftToeBase',
    'R_Thigh':'mixamorig:RightUpLeg', 'R_Calf':'mixamorig:RightLeg',
    'R_Foot':'mixamorig:RightFoot', 'R_ToeBase':'mixamorig:RightToeBase',
}
for side, source_side in (('L','Left'),('R','Right')):
    for finger, source_finger in (('Thumb','Thumb'),('Index','Index'),('Mid','Middle'),('Ring','Ring'),('Pinky','Pinky')):
        for i in range(1,4):
            mapping[f'{side}_{finger}{i}'] = f'mixamorig:{source_side}Hand{source_finger}{i}'

bpy.ops.import_scene.gltf(filepath=str(Path(__file__).parent.parent / 'godot/marginal/Weyni_animado.glb'))
target = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.find_armature() == target)
target.animation_data_create()
base_actions = set(bpy.data.actions)
retargeted_actions = []

for filename, action_name in clips.items():
    bpy.ops.import_scene.fbx(filepath=str(ROOT / filename))
    source = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and o != target)
    source_action = source.animation_data.action if source.animation_data else None
    if source_action is None:
        raise RuntimeError(f'Clip sem ação: {filename}')
    frame_start, frame_end = map(int, source_action.frame_range)
    for target_name, source_name in mapping.items():
        tb = target.pose.bones.get(target_name)
        sb = source.pose.bones.get(source_name)
        if not tb or not sb:
            continue
        con = tb.constraints.new('COPY_ROTATION')
        con.name = 'Retarget ' + target_name
        con.target = source
        con.subtarget = source_name
        con.owner_space = 'POSE'
        con.target_space = 'POSE'
    bpy.context.view_layer.objects.active = target
    target.select_set(True)
    for obj in bpy.context.selected_objects:
        if obj != target:
            obj.select_set(False)
    target.animation_data.action = bpy.data.actions.new(action_name)
    bpy.context.scene.frame_start = frame_start
    bpy.context.scene.frame_end = frame_end
    bpy.ops.nla.bake(frame_start=frame_start, frame_end=frame_end, step=1,
                     only_selected=False, visual_keying=True, clear_constraints=True,
                     bake_types={'POSE'})
    baked = target.animation_data.action
    if source_action and bpy.data.actions.get(source_action.name):
        bpy.data.actions.remove(source_action)
    existing = bpy.data.actions.get(action_name)
    if existing and existing != baked:
        bpy.data.actions.remove(existing)
    baked.name = action_name
    retargeted_actions.append(baked)
    for obj in list(bpy.context.scene.objects):
        if obj not in (target, mesh):
            bpy.data.objects.remove(obj, do_unlink=True)

for action in list(bpy.data.actions):
    if action not in base_actions and action not in retargeted_actions:
        bpy.data.actions.remove(action)
print('ACTIONS_TO_EXPORT', [(a.name, tuple(a.frame_range)) for a in bpy.data.actions])

bpy.ops.object.select_all(action='DESELECT')
target.select_set(True)
mesh.select_set(True)
bpy.context.view_layer.objects.active = target
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).parent.parent / 'godot/marginal/Weyni_fbx_animado.glb'),
                           export_format='GLB', use_selection=True, export_animations=True,
                           export_animation_mode='ACTIONS', export_nla_strips=False)
print('RETARGET_FBX_OK', list(clips.values()))
