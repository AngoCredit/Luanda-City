"""Substitui a malha do protagonista pelo Weyni fornecido, mantendo os clips."""
import bpy
from pathlib import Path

root = Path(__file__).parent.parent
novo = Path(r'C:/Users/Ivan Lima/Downloads/3d para o jogo/jogadores e personagens do jogo/Weyni.glb')
animado = root / 'godot/marginal/Weyni_animado.glb'

# Importa primeiro o novo visual e guarda a sua armature/malha.
bpy.ops.import_scene.gltf(filepath=str(novo))
target = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.context.scene.objects if o.type == 'MESH' and o.find_armature() == target)

# Importa os clips já validados e copia-os para a nova armature.
bpy.ops.import_scene.gltf(filepath=str(animado))
source = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE' and o != target)
actions = list(bpy.data.actions)
target.animation_data_create()
for action in actions:
    slot = action.slots[0] if action.slots else None
    if slot:
        target.animation_data.action = action
        target.animation_data.action_slot = slot

# Limpa a cena, mantendo apenas o novo visual e a armature que o controla.
for obj in list(bpy.context.scene.objects):
    if obj not in (target, mesh):
        bpy.data.objects.remove(obj, do_unlink=True)

bpy.ops.object.select_all(action='DESELECT')
target.select_set(True)
mesh.select_set(True)
bpy.context.view_layer.objects.active = target
bpy.ops.export_scene.gltf(filepath=str(animado), export_format='GLB', use_selection=True,
                           export_animations=True, export_animation_mode='ACTIONS',
                           export_nla_strips=False)
print('WEYNI_SUBSTITUIDO', target.name, mesh.name, len(actions))
