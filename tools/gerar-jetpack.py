"""Build the Luanda City jetpack in Blender and export the browser meshes."""
import math
from pathlib import Path
import struct

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0


def material(name, color, metallic=0, glow=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = .38
    shader.inputs["Emission Color"].default_value = mat.diffuse_color
    shader.inputs["Emission Strength"].default_value = glow
    return mat


metal = material("Alumínio escovado", (.36, .44, .45), .7)
navy = material("Antracite azulado", (.033, .075, .096), .5)
gold = material("Âmbar Luanda", (.85, .36, .055), .35)
copper = material("Cobre isolado", (.42, .14, .065), .6)
mint = material("Indicadores de menta", (.11, .8, .63), .2, 1)
rubber = material("Arreios", (.036, .032, .027))
flame_orange = material("Chama · contorno", (1, .16, .017), glow=2)
flame_gold = material("Chama · núcleo", (1, .64, .06), glow=2)
flame_core = material("Chama · base", (.35, .76, 1), glow=2)
body, fire = [], []


def finish(name, mat, group=body):
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    group.append(obj)
    return obj


def box(name, pos, size, mat, bevel=.016, rotation=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = finish(name, mat)
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.y = rotation
    edge = obj.modifiers.new("Arestas arredondadas", "BEVEL")
    edge.width = bevel
    edge.segments = 2
    obj.modifiers.new("Normais das arestas", "WEIGHTED_NORMAL")
    return obj


def cone(name, pos, lower, upper, length, mat, group=body, sides=12):
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=lower, radius2=upper, depth=length, location=pos)
    return finish(name, mat, group)


def tube(name, points, radius, mat):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points)-1)
    for point, co in zip(spline.bezier_points, points):
        point.co = co
        point.handle_left_type = point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    body.append(obj)


box("Placa dorsal", (0,.145,1.20), (.40,.12,.49), rubber)
box("Carcaça central", (0,.238,1.21), (.36,.18,.44), navy, .043)
box("Painel superior", (0,.334,1.30), (.25,.033,.16), metal, .016)
box("Emblema LC", (0,.357,1.30), (.075,.014,.075), gold, .012, math.pi/4)
for i in [-1,0,1]:
    box("Indicador", (i*.063,.337,1.12), (.035,.019,.027), mint, .007)
for sign, side in [(-1,"esquerdo"), (1,"direito")]:
    x = sign*.212
    cone("Propulsor "+side, (x,.26,1.19), .090,.10,.31, metal)
    cone("Cúpula "+side, (x,.26,1.358), .10,.052,.048, navy)
    cone("Bocal "+side, (x,.26,.982), .069,.095,.105, navy)
    cone("Anel âmbar "+side, (x,.26,.961), .073,.073,.028, gold)
    box("Proteção "+side, (x,.345,1.23), (.087,.045,.18), gold, .014)
    box("Luz "+side, (x,.371,1.24), (.021,.012,.108), mint, .006, sign*.17)
    tube("Cabo "+side, [(sign*.09,.285,1.39),(sign*.115,.292,1.48),(x,.267,1.44),(x,.26,1.38)], .020, copper)
    tube("Arnês "+side, [(sign*.145,.115,.99),(sign*.183,-.10,.99),(sign*.181,-.145,1.36),
                          (sign*.16,-.04,1.50),(sign*.145,.15,1.41)], .018, rubber)
    # The flame tips share the nozzle origin so the game can pulse both jets.
    cone("Escape âmbar "+side, (x,.26,.665), .003,.060,.55, flame_orange, fire)
    cone("Escape dourado "+side, (x,.309,.747), .004,.030,.38, flame_gold, fire)
    cone("Base azul "+side, (x,.26,.895), .031,.061,.084, flame_core, fire)

scene = bpy.context.scene
scene.world.color = (.12,.12,.12)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blender/jetpack-luanda.blend"))


def pack(objects):
    result = []
    depsgraph = bpy.context.evaluated_depsgraph_get()
    light = Vector((-.5,.8,.9)).normalized()
    for obj in objects:
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh()
        mesh.calc_loop_triangles()
        normals = evaluated.matrix_world.to_3x3().inverted().transposed()
        color = obj.data.materials[0].diffuse_color
        for tri in mesh.loop_triangles:
            facing = (normals @ tri.normal).normalized().dot(light)
            shade = 1 if objects is fire else .78+.22*facing
            for index in tri.vertices:
                x,y,z = evaluated.matrix_world @ mesh.vertices[index].co
                result.extend((x,z,-y,color[0]*shade,color[1]*shade,color[2]*shade))
        evaluated.to_mesh_clear()
    return result


shell, flames = pack(body), pack(fire)
with (ROOT / "docs/jetpack-luanda.bin").open("wb") as file:
    file.write(struct.pack("<II", len(shell)//6, len(flames)//6))
    file.write(struct.pack(f"<{len(shell)+len(flames)}f", *shell, *flames))
