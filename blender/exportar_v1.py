"""Run inside protagonista-v1.blend. Bake skinned clips in millimetres for WebGL."""
import bpy, math, struct, json
from mathutils import Matrix
from pathlib import Path
import numpy as np
out=Path(bpy.data.filepath).parent.parent/'docs/modelos'
rig=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
obj=next(o for o in bpy.context.scene.objects if o.type=='MESH' and o.find_armature()==rig)
mesh=obj.data;mesh.calc_loop_triangles()
uv=mesh.uv_layers.active.data
mapping={};indices=[]
for tri in mesh.loop_triangles:
    for loop in tri.loops:
        u,v=uv[loop].uv
        key=(mesh.loops[loop].vertex_index,round(u,6),round(v,6))
        indices.append(mapping.setdefault(key,len(mapping)))
assert len(mapping)<65536
verts=np.array([k[0] for k in mapping])
uvs=np.array([k[1:] for k in mapping],dtype='<f4')
poses=[];rig.animation_data.use_nla=False
grips=[]
targets=[]
for side in ('Left','Right'):
    target=bpy.data.objects.new('Pega '+side,None);bpy.context.scene.collection.objects.link(target)
    bone=rig.pose.bones[side+'_Hand'];ik=bone.constraints.new('IK');ik.target=target;ik.chain_count=3;ik.use_stretch=False;ik.influence=0
    targets.append((target,ik,bone))
for clip in ['Idle','Caminhada com apoio plantar','Run','Wave','CrouchIdle','CrouchWalk','Jump','Reach','Hold','Carry','Lift','OverBoot','Stow','SwimIdle']:
    source={'Reach':'CrouchIdle','Hold':'Idle','Lift':'Idle','OverBoot':'Idle','Stow':'Idle','Carry':'Caminhada com apoio plantar'}.get(clip,clip)
    action=bpy.data.actions[source];rig.animation_data.action=action;rig.animation_data.action_slot=action.slots[0]
    start,end=action.frame_range
    for i in range(12):
        t=start+(end-start)*i/12
        bpy.context.scene.frame_set(math.floor(t),subframe=t%1)
        holding=clip in ('Reach','Hold','Carry','Lift','OverBoot','Stow')
        if clip in ('Reach','OverBoot','Stow'):
            spine=rig.pose.bones['Spine']
            world=rig.matrix_world@spine.matrix
            bent=Matrix.Rotation(math.radians(80 if clip=="Reach" else 53),4,'X')@world
            bent.translation=world.translation
            spine.matrix=rig.matrix_world.inverted()@bent
        for sign,(target,ik,bone) in zip((1,-1),targets):
            ik.influence=float(holding)
            if holding:
                depth,height={'Reach':(.45,.29),'Lift':(.38,1.39),'OverBoot':(.84,1.38),'Stow':(.84,1.04)}.get(clip,(.34,.99))
                target.location=(sign*.30/scale,-depth/scale,floor+height/scale)
        bpy.context.view_layer.update()
        obj_eval=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        coords=np.empty(len(mesh.vertices)*3,dtype=np.float32);obj_eval.data.vertices.foreach_get('co',coords)
        m=np.array(obj_eval.matrix_world);arr=coords.reshape(-1,3)@m[:3,:3].T+m[:3,3]
        if not poses:
            scale=1.8/(arr[:,2].max()-arr[:,2].min());floor=arr[:,2].min()
        ground=arr[:,2].min() if clip in ('CrouchIdle','CrouchWalk','Reach','Jump') else floor
        arr[:,2]-=ground
        hands=[rig.matrix_world@bone.tail for _,_,bone in targets]
        mid=(hands[0]+hands[1])*.5
        grips.append([round(float(v),5) for v in (mid.x*scale,(mid.z-ground)*scale,-mid.y*scale)])
        pos=arr[verts][:,[0,2,1]]*scale*1000;pos[:,2]*=-1
        assert np.isfinite(pos).all() and np.abs(pos).max()<32767
        poses.append(pos.round().astype('<i2').tobytes())
(out/'protagonista-v1.bin').write_bytes(struct.pack('<III',len(mapping),len(indices),12)+uvs.tobytes()+b''.join(poses)+np.array(indices,dtype='<u2').tobytes())
(out/'pegas-v1.json').write_text(json.dumps(grips,separators=(',',':')))
image=next(i for i in bpy.data.images if 'basecolor' in i.name.lower())
image.filepath_raw=str(out/'protagonista-v1.jpg');image.file_format='JPEG';image.save()
print('PROTAGONISTA',len(mapping),len(indices),len(poses),[len(rig.data.bones),scale])
