"""Export the open rigged Blender source for the Luanda City web renderer.
Run Blender in background mode with morador.blend or sedan.blend and -P exportar.py.
"""
import bpy
import struct
from pathlib import Path
from mathutils import Matrix

source=Path(bpy.data.filepath).resolve()
out=source.parent.parent/'docs'/'modelos'
out.mkdir(parents=True, exist_ok=True)

def bake(nome,rig,scale,frames):
    bones=list(rig.data.bones)
    change=Matrix(((scale,0,0,0),(0,0,scale,0),(0,-scale,0,0),(0,0,0,1)))
    data=bytearray();inds=[];mats=bytearray()
    for obj in bpy.context.scene.objects:
        if obj.type!='MESH':continue
        mesh=obj.data;mesh.calc_loop_triangles()
        base=len(data)//20
        material=obj.data.materials[0]
        color=material.diffuse_color[:3]
        if material.use_nodes:
            bs=next((n for n in material.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if bs:color=bs.inputs['Base Color'].default_value[:3]
        for v in mesh.vertices:
            weights=sorted([(g.weight,rig.data.bones.find(obj.vertex_groups[g.group].name)) for g in v.groups if g.weight>0],reverse=True)[:2]
            assert weights and all(i>=0 for _,i in weights),obj.name
            w,j=weights[0];w2,k=weights[1] if len(weights)>1 else (0,j)
            data.extend(struct.pack('<fff4B4B',*(change@obj.matrix_world@v.co),*[round(max(0,min(1,c))*255) for c in color],255,j,k,round(w/(w+w2)*255),0))
        for tri in mesh.loop_triangles:inds.extend(base+i for i in tri.vertices)
    for frame in frames:
        bpy.context.scene.frame_set(frame)
        for bone in bones:
            m=change@rig.matrix_world@rig.pose.bones[bone.name].matrix@bone.matrix_local.inverted()@rig.matrix_world.inverted()@change.inverted()
            mats.extend(struct.pack('<16f',*[m[i][j] for j in range(4) for i in range(4)]))
    assert len(data)//20<65536 and len(bones)<=20
    (out/(nome+'.bin')).write_bytes(struct.pack('<4I',len(data)//20,len(inds),len(bones),len(frames))+data+mats+struct.pack('<%dH'%len(inds),*inds))

rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
if source.stem=='morador':
    bake('morador',rig,.525,[0]+list(range(2,26,2)))
elif source.stem=='sedan':
    bake('sedan',rig,1,[1]+list(range(1,13)))
else:
    raise ValueError('Abrir morador.blend ou sedan.blend para exportar.')
