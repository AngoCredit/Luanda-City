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

for image in bpy.data.images:
    if image.size[0] and image.name != 'weyni_basecolor':
        # A primeira imagem de cor do GLB é usada pelo material exportado.
        if 'normal' not in image.name.lower() and 'rm' not in image.name.lower():
            image.name = 'weyni_basecolor'
            break

source = Path(__file__).with_name('exportar_v1.py').read_text(encoding='utf-8')
source = source.replace("protagonista-v1.bin", "protagonista-weyni.bin")
source = source.replace("pegas-v1.json", "pegas-weyni.json")
source = source.replace("protagonista-v1.jpg", "protagonista-weyni.jpg")
exec(compile(source, 'exportar_weyni_runtime.py', 'exec'), globals(), globals())
