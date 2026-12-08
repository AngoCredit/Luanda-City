"""Luanda City V2: modular Blender source and web exports.
Run: blender --background --factory-startup --python-exit-code 1 --python blender/gerar_ambiente_v2.py
Creates independent assets; does not modify existing map tiles.
Blender +Y negative = game +Z, all dimensions in metres.
"""
import bpy
import math
import json
import random
import struct
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "assets" / "ambiente-v2"
SOURCE = ROOT / "blender" / "ambiente-v2"
OUT.mkdir(parents=True, exist_ok=True)
SOURCE.mkdir(parents=True, exist_ok=True)
manifest = []
rng = random.Random(20261208)

def material(name, rgb, roughness=.8):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*rgb, 1)
    bs.inputs["Roughness"].default_value = roughness
    return m

def paint(obj, name, mat):
    obj.name = name
    obj.data.materials.append(mat)
    return obj

def box(name, loc, size, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return paint(ob, name, mat)

def cone(name, a, b, r1, r2, mat, sides=8):
    a, b = Vector(a), Vector(b)
    d = b-a
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r1, radius2=r2,
                                  depth=d.length, location=(a+b)/2)
    ob = bpy.context.object
    ob.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return paint(ob, name, mat)

def ico(name, loc, scale, mat, subdivisions=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, location=loc)
    ob = bpy.context.object
    ob.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return paint(ob, name, mat)

def mesh(name, verts, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    ob = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(ob)
    return paint(ob, name, mat)

asphalt=material("Asfalto", (.12,.13,.14))
concrete=material("Betao", (.58,.56,.51))
white=material("Marcacao branca", (.91,.91,.85))
yellow=material("Amarelo rodoviario", (.94,.67,.12))
earth=material("Terra vermelha", (.49,.25,.13))
sand=material("Areia", (.75,.61,.41))
grass=material("Relva", (.22,.40,.12))
leaf=material("Folha escura", (.13,.30,.10))
lightleaf=material("Folha clara", (.32,.48,.15))
bark=material("Tronco", (.27,.16,.09))
metal=material("Metal galvanizado", (.28,.32,.34))
red=material("Sinal vermelho", (.76,.045,.035))
blue=material("Sinal azul", (.05,.22,.59))
rockmat=material("Rocha", (.39,.37,.33))
water=material("Agua", (.035,.33,.43), .24)
fur=material("Pelo castanho", (.45,.25,.12))
darkfur=material("Pelo escuro", (.10,.075,.05))

def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for data in list(bpy.data.meshes):
        if not data.users:
            bpy.data.meshes.remove(data)
    for action in list(bpy.data.actions):
        if not action.users:
            bpy.data.actions.remove(action)
    bpy.context.scene.frame_end=250
    bpy.context.scene.frame_set(1)

def export(name, category, placement, collision, animated=False):
    sc=bpy.context.scene
    sc.frame_set(1)
    objects=[o for o in sc.objects if o.type=="MESH"]
    assert objects, name
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / (name+".blend")))
    bpy.ops.export_scene.gltf(filepath=str(OUT / (name+".glb")), export_format="GLB",
                              export_animations=animated, export_yup=True)
    # Static fallback for the existing interleaved position/RGB vertex stream.
    # Position is Blender (x,z,-y), RGB float32; no skinning or GLB parser needed.
    data=bytearray()
    tris=0
    dg=bpy.context.evaluated_depsgraph_get()
    for obj in objects:
        ev=obj.evaluated_get(dg)
        me=ev.to_mesh()
        try:
            me.calc_loop_triangles()
            for tri in me.loop_triangles:
                mat=me.materials[tri.material_index] if me.materials else None
                rgb=tuple(mat.diffuse_color[:3]) if mat else (.5,.5,.5)
                for vi in tri.vertices:
                    p=ev.matrix_world @ me.vertices[vi].co
                    data.extend(struct.pack("<6f", p.x,p.z,-p.y,*rgb))
                tris+=1
        finally:
            ev.to_mesh_clear()
    assert 0 < tris <= 20000, (name,tris)
    (OUT/(name+".bin")).write_bytes(data)
    manifest.append(dict(id=name,category=category,glb=name+".glb",bin=name+".bin",
                         triangles=tris,vertices=tris*3,stride=24,animated=animated,
                         placement=placement,collision=collision))

def asset(name, category, placement, collision, builder, animated=False):
    clear()
    builder()
    export(name,category,placement,collision,animated)

def road(width, rural=False, premium=False):
    surface=earth if rural else asphalt
    box("Via", (0,0,-.045),(width,10,.09),surface)
    for side in (-1,1):
        if rural:
            box("Berma",(side*(width/2+.5),0,-.055),(1,10,.08),sand)
        else:
            box("Lancil",(side*(width/2+.075),0,.05),(.15,10,.16),concrete)
            box("Passeio",(side*(width/2+.9),0,.025),(1.5,10,.13),concrete)
            if premium:
                box("Faixa verde",(side*(width/2+2),0,.03),(.7,10,.10),grass)
            box("Linha lateral",(side*(width/2-.23),0,.006),(.10,10,.012),white)
    if not rural:
        for y in (-3,1,5):
            box("Linha central",(0,min(y,4.2),.009),(.12,1.3,.014),white)

def junction(t=False):
    box("Cruzamento",(0,0,-.04),(7,10,.08),asphalt)
    box("Travessia",(1.75 if t else 0,0,-.04),(6.5 if t else 10,7,.08),asphalt)
    for y in (-4.2,4.2):
        for x in (-2.5,-1.5,-.5,.5,1.5,2.5):
            box("Passadeira",(x,y,.008),(.48,.75,.016),white)

def road_curve():
    v=[]; f=[]
    for i in range(13):
        a=math.pi*i/24
        for r in (8,15):
            v.append((r*math.cos(a),r*math.sin(a),0))
        if i: f.append((2*i-2,2*i-1,2*i+1,2*i))
    mesh("Curva 90 graus",v,f,asphalt)

def lamp(residential=False):
    h=5 if residential else 7.12
    arm=.95 if residential else 1.75
    box("Base",(0,0,.09),(.5,.5,.18),concrete)
    cone("Poste",(0,0,.18),(0,0,h),.095,.055,metal,12)
    cone("Braco",(0,0,h),(0,-arm,h),.05,.04,metal)
    box("Luminaria",(0,-arm,h),(.36,.68,.13),metal)
    box("Difusor",(0,-arm,h-.085),(.24,.5,.045),white)

def sign(kind):
    cone("Poste",(0,0,0),(0,0,2.5),.045,.045,metal)
    n=8 if kind=="stop" else 3 if kind=="prioridade" else 4
    radius=.38
    a0=math.pi/8 if n==8 else math.pi/2 if n==3 else math.pi/4
    vs=[(radius*math.cos(a0+i*2*math.pi/n),-.045,2.4+radius*math.sin(a0+i*2*math.pi/n)) for i in range(n)]
    mesh("Placa",vs,[tuple(range(n))],red if kind!="direcao" else blue)
    if kind=="stop":
        bpy.ops.object.text_add(location=(0,-.051,2.4),rotation=(math.pi/2,0,0))
        ob=bpy.context.object
        ob.data.body="STOP"; ob.data.align_x="CENTER"; ob.data.align_y="CENTER"; ob.data.size=.22
        bpy.ops.object.convert(target="MESH")
        paint(bpy.context.object,"Letras STOP",white)
    elif kind=="prioridade":
        inner=[(.72*x,-.052,2.4+.72*(z-2.4)) for x,y,z in vs]
        mesh("Centro branco",inner,[tuple(range(n))],white)
    else:
        mesh("Seta",[(-.22,-.052,2.34),(.02,-.052,2.34),(.02,-.052,2.23),(.25,-.052,2.4),
                     (.02,-.052,2.57),(.02,-.052,2.46),(-.22,-.052,2.46)],[(0,1,2,3,4,5,6)],white)

def traffic():
    cone("Poste",(0,0,0),(0,0,3.8),.07,.05,metal)
    box("Caixa",(0,0,3.45),(.32,.30,.96),darkfur)
    for z,col in [(3.77,red),(3.45,yellow),(3.13,material("Verde sinal",(.03,.65,.13)))]:
        ico("Lente",(0,-.16,z),(.11,.055,.11),col,2)

def tree(kind):
    h={"acacia":4.3,"mangueira":5.7,"palmeira":7.8,"baobab":6.2}[kind]
    trunk=.34 if kind=="baobab" else .13
    cone("Tronco",(0,0,0),(.1,0,h*.81),trunk,trunk*.55,bark,10)
    if kind=="palmeira":
        for i in range(9):
            a=i*math.tau/9
            dx,dy=math.cos(a),math.sin(a)
            mesh("Fronda",[(.1,0,h),(.1+dx*.8-dy*.27,dy*.8+dx*.27,h+.25),
                           (.1+dx*2.35,dy*2.35,h-.65),(.1+dx*.8+dy*.27,dy*.8-dx*.27,h+.25)],
                 [(0,1,2,3)],lightleaf if i%2 else leaf)
    else:
        for i in range(6):
            a=i*math.tau/6
            r=1.65 if kind=="acacia" else 1.1
            x,y=r*math.cos(a),r*math.sin(a)
            cone("Ramo",(0,0,h*.58),(x,y,h*.82),.075,.035,bark)
            ico("Copa",(x,y,h*.85),(1.45,1.25,.78 if kind=="acacia" else 1.3),leaf if i%2 else lightleaf,2)
        ico("Copa central",(0,0,h),(1.5,1.5,1.1),lightleaf,2)

def shrub():
    for i in range(7):
        a=i*math.tau/7
        ico("Folhagem",(.45*math.cos(a),.45*math.sin(a),.38),(.42,.42,.49),leaf if i%2 else lightleaf,1)

def grasses():
    for i in range(48):
        x,y=rng.uniform(-1,1),rng.uniform(-1,1)
        h=rng.uniform(.10,.24)
        mesh("Lamina",[(x-.035,y,0),(x+.035,y,0),(x+.045,y+.025,h)],[(0,1,2)],grass if i%2 else lightleaf)

def stone(size):
    for i in range(3):
        ico("Rocha",(size*.55*i,0,size*.35),(size*.66,size*.52,size*.53),rockmat,1).rotation_euler.z=i*.6

def terrain(kind):
    # Local 16m samples only: never replace authoritative geography with invented elevations.
    mat={"urbano":earth,"rural":earth,"praia":sand,"talude":earth}[kind]
    verts=[]
    for j in range(9):
        for i in range(9):
            z=0 if kind=="urbano" else (.08*math.sin(i)*math.cos(j) if kind in ("rural","praia") else 1.5*max(0,(j-3)/5))
            verts.append((i*2-8,j*2-8,z))
    mesh("Terreno",verts,[(j*9+i,j*9+i+1,(j+1)*9+i+1,(j+1)*9+i) for j in range(8) for i in range(8)],mat)

def sea():
    n=24
    verts=[(i-12,j-12,.08*math.sin(i*.65+j*.37)) for j in range(n+1) for i in range(n+1)]
    ob=mesh("Onda",verts,[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)],water)
    basis=ob.shape_key_add(name="Basis")
    wave=ob.shape_key_add(name="Onda")
    for v in wave.data:
        v.co.z=-v.co.z
    for frame,value in [(1,0),(25,1),(49,0)]:
        wave.value=value; wave.keyframe_insert(data_path="value",frame=frame)
    bpy.context.scene.frame_end=49

def dog():
    ico("Corpo",(0,.05,.52),(.18,.39,.20),fur,2)
    ico("Cabeca",(0,-.41,.68),(.15,.16,.16),fur,2)
    ico("Focinho",(0,-.56,.63),(.105,.12,.08),darkfur,1)
    for side in (-1,1):
        ico("Orelha",(side*.13,-.39,.79),(.065,.085,.15),darkfur,1)
        ico("Olho",(side*.10,-.50,.72),(.025,.025,.025),darkfur,1)
        for fore in (-1,1):
            x,y=side*.12,fore*.24
            leg=cone("Pata",(x,y,.47),(x,y,.075),.065,.042,fur)
            bpy.context.view_layer.objects.active=leg
            bpy.ops.object.select_all(action="DESELECT")
            leg.select_set(True)
            bpy.context.scene.cursor.location=(x,y,.47)
            bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
            base=leg.rotation_euler.copy()
            for frame,phase in [(1,0),(7,1),(13,0),(19,-1),(25,0)]:
                leg.rotation_euler=base
                leg.rotation_euler.x+=.38*side*fore*phase
                leg.keyframe_insert(data_path="rotation_euler",frame=frame)
    cone("Cauda",(0,.37,.55),(0,.68,.74),.045,.018,darkfur)
    bpy.context.scene.frame_end=25

for name,width,rural,premium in [("estrada_urbana",7,False,False),("estrada_talatona",7,False,True),("rua_bairro",5.5,False,False),("estrada_rural",5,True,False)]:
    asset(name,"vias","road_center","surface",lambda w=width,r=rural,p=premium:road(w,r,p))
asset("cruzamento_x","vias","junction","surface",junction)
asset("cruzamento_t","vias","junction","surface",lambda:junction(True))
asset("curva_90","vias","road_curve","surface",road_curve)
asset("poste_urbano","iluminacao","roadside","base",lamp)
asset("poste_residencial","iluminacao","roadside","base",lambda:lamp(True))
for k in ("stop","prioridade","direcao"):
    asset("sinal_"+k,"sinalizacao","verified_junction","base",lambda k=k:sign(k))
asset("semaforo","sinalizacao","verified_junction","base",traffic)
for k in ("acacia","mangueira","palmeira","baobab"):
    asset("arvore_"+k,"vegetacao","landscape","trunk",lambda k=k:tree(k))
asset("arbusto","vegetacao","landscape","none",shrub)
asset("relvado","vegetacao","landscape","none",grasses)
for k in ("urbano","rural","praia","talude"):
    asset("terreno_"+k,"terreno","verified_terrain","surface",lambda k=k:terrain(k))
asset("rochas_pequenas","costa","verified_rocky_land","bounds",lambda:stone(.5))
asset("rochas_grandes","costa","verified_rocky_land","bounds",lambda:stone(1.7))
asset("mar_ondas","costa","verified_water","none",sea,True)
asset("cachorro","fauna","walkable_land","dynamic",dog,True)

def villa(exclusive=False):
    wall=material("Fachada luxo",(.83,.82,.76) if exclusive else (.78,.74,.66))
    glass=material("Vidro escuro",(.065,.15,.20),.24)
    roof=material("Cobertura",(.15,.16,.17))
    wood=material("Madeira",(.40,.23,.11))
    # Preserve the existing residence origin and front door (+Z in game).
    box("Base",(0,0,.09),(6.6,4.7,.18),concrete)
    box("Piso terreo",(0,.25,1.575),(5.8,3.8,2.77),wall)
    box("Laje",(0,.25,3.08),(6.1,4.1,.24),roof)
    box("Piso superior",(0,.35,4.525),(5.55,3.52,2.65),wall)
    box("Cobertura",(0,.35,5.97),(6.02,4,.24),roof)
    box("Porta",(0,-1.69,1.275),(1.04,.06,2.17),wood)
    for z,y in ((1.575,-1.69),(4.5,-1.425)):
        for x in (-1.65,1.65):
            box("Moldura",(x,y,z),(1.66,.08,1.51),concrete)
            box("Janela",(x,y-.055,z),(1.5,.04,1.36),glass)
    box("Varanda",(0,-1.89,3.24),(5.65,.86,.18),concrete)
    for x in (-2.7,-1.35,0,1.35,2.7):
        box("Guarda",(x,-2.29,3.8),(.05,.05,.89),metal)
    box("Corrimao",(0,-2.29,4.25),(5.6,.06,.065),metal)
    box("Quintal",(0,3.85,.012),(11.16,13.45,.025),grass)
    box("Corredor",(4.27,0,.04),(2.48,5.1,.06),concrete)
    box("Base piscina",(-1.05,6.8,.09),(7.6,4.6,.10),concrete)
    box("Agua piscina",(-1.05,6.8,.153),(7,4,.022),water)
    for side in (-1,1):
        box("Bordo",(-1.05+side*3.62,6.8,.21),(.24,4.48,.14),concrete)
        box("Bordo",(-1.05,6.8+side*2.12,.21),(7,.24,.14),concrete)
    for x,y,w,d in [(-5.7,3.85,.22,13.7),(5.7,3.85,.22,13.7),(0,10.7,11.4,.22),(-3.5,-2.95,4.4,.22),(2.15,-2.95,1.8,.22)]:
        box("Muro",(x,y,.795),(w,d,1.55),wall)
    for x in (3.18,5.35):
        for y in (-2.25,2.25):
            box("Pilar garagem",(x,y,1.375),(.18,.18,2.55),metal)
    box("Garagem",(4.265,0,2.73),(2.62,4.85,.16),roof)
    box("Deck",(3.83,6.8,.08),(2.05,4.6,.08),wood)
    for y in (5.95,7.65):
        box("Espreguicadeira",(3.84,y,.235),(1.52,.69,.23),wood)
        box("Almofada",(3.84,y,.40),(1.4,.60,.095),concrete)
    if exclusive:
        for x in (-2.65,2.65):
            box("Friso vertical",(x,-1.74,2.9),(.16,.15,5.4),wood)
        box("Pergola",(3.83,6.8,2.4),(2.05,4.6,.12),wood)
        for x in (3.0,4.65):
            for y in (4.65,8.95):
                box("Suporte pergola",(x,y,1.25),(.12,.12,2.3),wood)

asset("talatona_luxury","residencias","verified_existing_lot","existing_lot",villa)
asset("talatona_exclusive","residencias","verified_existing_lot","existing_lot",lambda:villa(True))

(OUT/"manifest.json").write_text(json.dumps({"schema":1,"units":"metres","axis":"x,y_up,z_forward","assets":manifest},indent=2),encoding="utf-8")
print("AMBIENTE V2:",len(manifest),"assets exportados")
