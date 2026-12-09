"""Luanda City Urban Assets V2.1 | Blender 5.x | original modular low-poly geometry.
Run in background with --python this_file.py -- --output PATH.
Creates a master .blend, 13 GLBs and a measured manifest; never overwrites game files.
"""
import argparse
import json
import math
import sys
from pathlib import Path
import bpy

parser = argparse.ArgumentParser()
parser.add_argument('--output', default=str(Path.home() / 'LuandaCity' / 'UrbanAssetsV2_1'))
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
OUT = Path(args.output).expanduser().resolve()
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

PALETTE = ['#D8C7A7','#8CBBCB','#83B6A2','#D9A08B','#A7ADB1','#E3DFD0']
COLORS = {'trim':'#E9E6DC','glass':'#486372','glass_light':'#91B9C9','roof':'#454E57',
          'metal':'#566066','wood':'#74523D','ground':'#A6A7A4','dark':'#293239',
          'water':'#49B8CA','pool_tile':'#B5DDE0','deck':'#B8A18A','lawn':'#7CA569','paving':'#C9C4B8','red':'#BF5945','yellow':'#E6B949','blue':'#3873AB','green':'#65916A','white':'#F3F0E7'}

def rgba(h):
    rgb = [int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb)+(1,)

def mat(name, color):
    m=bpy.data.materials.new(name);m.diffuse_color=rgba(color);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=m.diffuse_color
    bs.inputs['Roughness'].default_value=.82
    bs.inputs['Metallic'].default_value=0
    return m

M={k:mat('LC_'+k,v) for k,v in COLORS.items()}
M.update({f'facade{i}':mat(f'LC_Fachada_{i+1:02d}',c) for i,c in enumerate(PALETTE)})

class Asset:
    def __init__(self,name,category,w,d,facade):
        self.name=name;self.category=category;self.w=w;self.d=d;self.facade=facade;self.cy=0
        self.v=[];self.f=[];self.mi=[];self.labels=[]
        self.collection=bpy.data.collections.new(name);scene.collection.children.link(self.collection)
    def poly(self,pts,faces,m):
        off=len(self.v);self.v.extend(pts);self.f.extend(tuple(i+off for i in f) for f in faces)
        self.mi.extend([m]*len(faces))
    def box(self,x,y,z,w,d,h,m):
        if min(w,d,h)<=0:raise ValueError('invalid box')
        v=[(x+a*w/2,y+b*d/2,z+c*h) for a,b,c in [(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        self.poly(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
    def facebox(self,side,u,z,w,h,depth,m,offset=0):
        # Front is Blender -Y = glTF +Z. Positive offset is outward.
        if side=='front':self.box(u,self.cy-self.d/2-offset-depth/2,z,w,depth,h,m)
        elif side=='back':self.box(u,self.cy+self.d/2+offset+depth/2,z,w,depth,h,m)
        elif side=='left':self.box(-self.w/2-offset-depth/2,self.cy+u,z,depth,w,h,m)
        elif side=='right':self.box(self.w/2+offset+depth/2,self.cy+u,z,depth,w,h,m)
    def panel(self,side,u,z,w,h,m,offset):
        # Single-sided glass/trim quad, normal faces outwards.
        if side=='front':pts=[(u-w/2,self.cy-self.d/2-offset,z),(u+w/2,self.cy-self.d/2-offset,z),(u+w/2,self.cy-self.d/2-offset,z+h),(u-w/2,self.cy-self.d/2-offset,z+h)]
        elif side=='back':pts=[(u+w/2,self.cy+self.d/2+offset,z),(u-w/2,self.cy+self.d/2+offset,z),(u-w/2,self.cy+self.d/2+offset,z+h),(u+w/2,self.cy+self.d/2+offset,z+h)]
        elif side=='left':pts=[(-self.w/2-offset,self.cy+u+w/2,z),(-self.w/2-offset,self.cy+u-w/2,z),(-self.w/2-offset,self.cy+u-w/2,z+h),(-self.w/2-offset,self.cy+u+w/2,z+h)]
        else:pts=[(self.w/2+offset,self.cy+u-w/2,z),(self.w/2+offset,self.cy+u+w/2,z),(self.w/2+offset,self.cy+u+w/2,z+h),(self.w/2+offset,self.cy+u-w/2,z+h)]
        self.poly(pts,[(0,1,2,3)],m)
    def window(self,side,u,z,w,h,split=True,awning=False):
        self.facebox(side,u,z-.065,w+.13,h+.13,.08,'trim')
        self.panel(side,u,z,w,h,'glass',.083)
        self.panel(side,u,z+h*.66,w,.035,'glass_light',.086)
        if split:
            self.panel(side,u,z,.045,h,'trim',.087)
            self.facebox(side,u,z-.10,w+.22,.075,.15,'trim')
        if awning:self.facebox(side,u,z+h+.10,w+.24,.09,.38,'roof')
    def door(self,u=0,z=.15,w=1.0,h=2.15,glass=False):
        self.facebox('front',u,z-.04,w+.16,h+.12,.08,'trim')
        self.facebox('front',u,z,w,h,.035,'glass' if glass else 'wood',.08)
        self.facebox('front',u+w*.30,z+1.00,.07,.07,.025,'yellow',.12)
    def slab(self,z,h=.14,over=.08,m='trim'):
        self.box(0,self.cy,z,self.w+over*2,self.d+over*2,h,m)
    def parapet(self,z,over=.08,h=.28):
        w,d=self.w+2*over,self.d+2*over
        self.box(0,self.cy-d/2+.065,z,w,.13,h,'roof');self.box(0,self.cy+d/2-.065,z,w,.13,h,'roof')
        for x in (-w/2+.065,w/2-.065):self.box(x,self.cy,z,.13,d-.26,h,'roof')
    def gable(self,z,rise=.85,over=.08):
        w,d=self.w/2+over,self.d/2+over
        # Triangular gable walls, then two sloping roof panels with eaves.
        self.poly([(x,y+self.cy,h) for x,y,h in [(-w,-d,z),(w,-d,z),(0,-d,z+rise),(-w,d,z),(w,d,z),(0,d,z+rise)]],[(0,1,2),(3,5,4),(0,3,4,1)],self.facade)
        for sign in (-1,1):
            x=sign*w
            v=[(0,self.cy-d,z+rise),(x,self.cy-d,z),(x,self.cy+d,z),(0,self.cy+d,z+rise)]
            if sign>0:v.reverse()
            top=[(a,b,c+.09) for a,b,c in v]
            self.poly(v+top,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],'roof')
    def balcony(self,u,z,w=2.0,depth=.70):
        # Actual slab and low rail, not a painted line.
        self.facebox('front',u,z,w,.13,depth,'trim')
        self.facebox('front',u,z+.96,w,.07,.08,'metal',depth-.08)
        for i in range(5):self.facebox('front',u-w*.45+i*w*.225,z+.13,.045,.83,.05,'metal',depth-.05)
    def roof_unit(self,z,x=0,y=0):
        self.box(x,y,z,.95,.75,.48,'metal');self.box(x,y-.385,z+.12,.76,.045,.22,'dark')
    def sign(self,label,z,w=3.0,color='red'):
        self.facebox('front',0,z,w,.56,.11,color)
        # Text is converted to a mesh before export; no external font dependency.
        self.labels.append((label,0,-self.d/2-.125,z+.105,min(.30,(w-.18)/(max(1,len(label))*.62))))
    def finish(self):
        mesh=bpy.data.meshes.new(self.name+'_mesh');mesh.from_pydata(self.v,[],self.f);mesh.update()
        ob=bpy.data.objects.new(self.name,mesh);self.collection.objects.link(ob)
        keys=list(dict.fromkeys(self.mi))
        for k in keys:mesh.materials.append(M[k])
        ix={k:i for i,k in enumerate(keys)}
        for p,k in zip(mesh.polygons,self.mi):p.material_index=ix[k];p.use_smooth=False
        ob['asset_id']=self.name;ob['category']=self.category;ob['front']='glTF +Z';ob['units']='metres'
        objects=[ob]
        for label,x,y,z,size in self.labels:
            curve=bpy.data.curves.new(self.name+'_sign','FONT');curve.body=label;curve.align_x='CENTER';curve.size=size;curve.resolution_u=1
            t=bpy.data.objects.new(self.name+'_sign',curve);self.collection.objects.link(t);t.location=(x,y,z);t.rotation_euler=(math.pi/2,0,0);curve.materials.append(M['white'])
            bpy.ops.object.select_all(action='DESELECT');t.select_set(True);bpy.context.view_layer.objects.active=t;bpy.ops.object.convert(target='MESH');objects.append(bpy.context.object)
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=ob
        folder=OUT/'glb'/self.category;folder.mkdir(parents=True,exist_ok=True);target=folder/(self.name+'.glb')
        bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',use_selection=True,export_extras=True,export_yup=True)
        if not target.is_file() or target.stat().st_size<20:raise RuntimeError('Export failed: '+str(target))
        # Read actual triangles from Blender meshes, including signs.
        tris=0;points=[]
        bpy.context.view_layer.update()
        for o in objects:
            o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
            points.extend(tuple(o.matrix_world @ v.co) for v in o.data.vertices)
        bounds=[[round(min(p[i] for p in points),3),round(max(p[i] for p in points),3)] for i in range(3)]
        info={'id':self.name,'category':self.category,'file':target.relative_to(OUT).as_posix(),'triangles':tris,'bytes':target.stat().st_size,'bounds_blender_xyz':bounds,'facade_material':M[self.facade].name,'front_gltf':'+Z','ground_y_gltf':0}
        if self.category=='residencias':info.update({'door_world_local_gltf':[0,0,3.58],'interior':'shared-existing','catalogue_price_class':self.name.removeprefix('residencia_').removesuffix('_01')})
        if hasattr(self,'site_metadata'):info.update(self.site_metadata)
        print('LC_ASSET_OK',json.dumps(info,ensure_ascii=False),flush=True)
        return objects,info

# Residences retain the original building footprint (5.8 x 3.8 m) and doorway approach.
def casa(t):
    name=['popular','intermedia','premium'][t];a=Asset('residencia_'+name+'_01','residencias',5.8,3.8,['facade0','facade2','facade5'][t])
    h=2.95 if t<2 else 5.65
    a.box(0,0,0,6.6,4.7,.14,'ground');a.box(0,-2.62,0,1.67,1.12,.14,'ground')
    a.box(0,.25,.14,5.8,3.8,h-.14,a.facade)
    # Preserve the original body centre and front plane (Blender -Y = -1.65).
    a.cy=.25
    a.door(w=1.04)
    for x in (-1.72,1.72):a.window('front',x,.92 if t else 1.13,1.30 if t else .94,1.12 if t else .82,awning=t==1)
    for side in ('left','right'):a.window(side,0,1.12,1.05,.95)
    if t==0:
        a.gable(h,.82,.08)
    elif t==1:
        a.slab(h,.18,.10,'roof');a.parapet(h+.18,.10,.25)
        a.facebox('front',0,2.38,1.72,.13,.68,'roof')
    else:
        for x in (-1.62,1.62):a.window('front',x,3.37,1.35,1.42)
        a.balcony(0,3.02,2.3,.52)
        a.facebox('front',-2.60,.14,.26,h-.14,.13,'trim')
        a.facebox('front',2.60,.14,.26,h-.14,.13,'trim')
        a.slab(h,.17,.10,'roof');a.parapet(h+.17,.10,.30)
    return a

def edificio(name,floors,w,d,style,facade):
    a=Asset(name,'edificios',w,d,facade);floor_h=3.0 if style<2 else 3.25;h=.12+floor_h*floors
    a.box(0,0,0,w+.12,d+.12,.12,'ground');a.box(0,0,.12,w,d,h-.12,facade)
    a.door(w=1.45 if style<2 else 1.9,glass=True)
    for f in range(floors):
        base=.12+f*floor_h
        for side,span in [('front',w),('back',w),('left',d),('right',d)]:
            n=max(2,min(6,int(span/2.65)))
            for k in range(n):
                u=(k+.5)*span/n-span/2
                if f==0 and side=='front' and abs(u)<1.9:continue
                ww=min(span/n-.42,1.5 if style==0 else 1.78 if style==1 else 2.12)
                a.window(side,u,base+(.80 if style<2 else .50),ww,1.40 if style<2 else 2.12,split=style<2)
        if f>0 and style==1 and f%2==1:a.balcony(-w*.26,base+.02,2.0,.62)
        if style>0 or f==floors-1:a.slab(base+floor_h-.13,.12,.08,'trim' if style==1 else 'metal')
    a.slab(h,.18,.12,'roof');a.parapet(h+.18,.12,.32)
    a.roof_unit(h+.18,-w*.22,0)
    if style==2:a.box(w*.23,0,h+.18,2.0,2.1,1.25,'metal')
    return a

def toldo(a,w,z):
    # Alternating strips on a sloped awning with real depth.
    n=8;sw=w/n;front=-a.d/2
    for i in range(n):
        l=-w/2+i*sw;r=l+sw;pts=[(l,front-.05,z+.36),(r,front-.05,z+.36),(r,front-.85,z),(l,front-.85,z)]
        a.poly(pts,[(0,1,2,3),(3,2,1,0)],'red' if i%2==0 else 'white')
        a.box((l+r)/2,front-.85,z-.13,sw,.06,.13,'red' if i%2==0 else 'white')

def loja(name,label,w,d,facade,awning=False,police=False):
    a=Asset(name,'servicos' if police else 'comercio',w,d,facade)
    h=4.0 if not police else 5.7
    a.box(0,0,0,w+.20,d+.20,.14,'ground');a.box(0,0,.14,w,d,h-.14,facade)
    a.door(w=1.55,glass=True)
    for x in (-w*.29,w*.29):a.window('front',x,.55,w*.32,1.9,split=True)
    for s in ('left','right'):a.window(s,0,.85,min(2.4,d*.6),1.5)
    a.sign(label,3.0,min(w-.45,6.8),'blue' if police else 'red')
    if awning:toldo(a,w-.50,2.62)
    if police:
        for x in (-w*.25,w*.25):a.window('front',x,4.05,1.3,1.05)
    a.slab(h,.17,.10,'roof');a.parapet(h+.17,.10,.30);a.roof_unit(h+.17,-w*.23,0)
    return a

def estacionamento():
    a=Asset('parque_estacionamento_01','servicos',15,11,'facade4');w,d=a.w,a.d
    for f in range(4):
        z=f*3.1;a.slab(z,.20,0,'ground' if f==0 else 'metal')
        for x in (-w/2+.35,0,w/2-.35):
            for y in (-d/2+.35,0,d/2-.35):
                if f<3:a.box(x,y,z+.2,.48,.48,2.9,'trim')
        for side in ('front','back','left','right'):
            a.facebox(side,0,z+.20,w if side in ('front','back') else d,.30,.10,'metal')
        for k in range(6):
            for y in (-d*.29,d*.29):a.box(-w*.40+k*w*.16,y,z+.205,.045,d*.28,.012,'yellow')
    a.sign('P',.68,1.05,'blue');return a

# Talatona: two original luxury villas. Large lots need verified free sites;
# these are standalone assets, not drop-in replacements for the small houses.
def villa_talatona(t):
    name=['residencia_luxo_talatona_01','residencia_luxo_talatona_02'][t]
    w,d=(8.8,6.8) if t==0 else (10.0,7.5)
    a=Asset(name,'residencias',w,d,'facade5' if t==0 else 'facade1')
    # The origin is the lot centre; front is -Y (GLB +Z).
    a.cy=2.0
    lot_w,lot_d=22.0,22.0
    xmin,xmax,ymin,ymax=-11,11,-11,11
    px,py,pw,pd=7.6,3.8,4.0,7.0
    x0,x1,y0,y1=px-pw/2,px+pw/2,py-pd/2,py+pd/2
    # Subdivide ground around pool opening: no solid slab over the basin.
    for l,r,b,f in [(xmin,x0,ymin,ymax),(x1,xmax,ymin,ymax),(x0,x1,ymin,y0),(x0,x1,y1,ymax)]:
        a.box((l+r)/2,(b+f)/2,-.12,r-l,f-b,.12,'lawn')
    # Recessed tiled basin, coping and opaque, low-cost water surface.
    a.box(px,py,-1.30,pw,pd,.12,'pool_tile')
    for xx in (x0+.10,x1-.10):a.box(xx,py,-1.18,.20,pd,1.18,'pool_tile')
    for yy in (y0+.10,y1-.10):a.box(px,yy,-1.18,pw-.4,.20,1.18,'pool_tile')
    a.box(px,py,-.19,pw-.40,pd-.40,.025,'water')
    for xx in (x0-.12,x1+.12):a.box(xx,py,0,.24,pd+.48,.10,'trim')
    for yy in (y0-.12,y1+.12):a.box(px,yy,0,pw,.24,.10,'trim')
    # Three submerged steps at the shallow end, plus ladder handrails.
    for k in range(3):a.box(px,y0+.48+k*.34,-.98,1.30,.34,.82-k*.23,'pool_tile')
    for xx in (px-.48,px+.48):
        a.box(xx,y0-.22,.08,.055,.055,.62,'metal')
        a.box(xx,y0+.35,-.65,.055,.055,1.35,'metal')
        a.box(xx,y0+.065,.65,.055,.63,.055,'metal')
    # Villa, two floors, geometrical modern roof and entrance.
    h=5.9 if t==0 else 6.25
    a.box(0,a.cy,0,w,d,.18,'paving')
    a.box(0,a.cy,.18,w,d,h-.18,a.facade)
    a.door(u=-1.05,z=.18,w=1.18,h=2.28,glass=True)
    # Wide garage door and pedestrian entry on the same facade.
    a.facebox('front',w*.27,.18,2.85,2.25,.085,'trim')
    a.facebox('front',w*.27,.22,2.67,2.12,.035,'metal',.09)
    for k in range(7):a.panel('front',w*.27,.38+k*.26,2.61,.035,'dark',.13)
    a.window('front',-w*.36,.88,1.45,1.35)
    for xx in (-w*.29,w*.29):a.window('front',xx,3.45,2.05,1.72,split=True)
    for side,span in [('left',d),('right',d),('back',w)]:
        for f in (0,1):
            for u in (-span*.25,span*.25):a.window(side,u,.78+3.0*f,min(1.7,span*.30),1.60,split=True)
    a.slab(h,.18,.12,'roof');a.parapet(h+.18,.12,.32)
    a.balcony(-w*.26,3.12,2.65,.76 if t==0 else .92)
    a.facebox('front',-1.05,2.52,2.4,.15,1.1,'roof')
    a.facebox('front',-w/2+.24,.18,.34,h-.18,.13,'wood')
    if t==1:
        a.balcony(w*.26,3.12,2.65,.83)
        a.box(-w*.22,a.cy,h+.18,w*.50,d*.70,.60,'trim')
        a.box(-w*.22,a.cy,h+.78,w*.51,d*.71,.12,'roof')
        a.roof_unit(h+.18,w*.32,a.cy)
    # Front access: separate pedestrian and vehicle gaps in the perimeter.
    a.box(w*.27,-6.2,.005,3.05,9.3,.055,'paving')
    a.box(-1.05,-6.2,.006,1.35,9.3,.055,'paving')
    # Terrace outside the rear of the villa and seating near the pool.
    a.box(0,7.55,.006,w,1.55,.075,'deck')
    a.box(px,-1.05,.006,pw+.65,2.2,.075,'deck')
    for xx in (px-1.10,px+1.10):
        a.box(xx,-1.05,.08,.63,1.45,.32,'wood')
        a.box(xx,-1.05,.40,.65,1.40,.10,'white')
        a.box(xx,-1.60,.50,.65,.32,.28,'white')
    # Pergola and lounge area with real posts and open roof slats.
    for xx in (-8.4,-5.7):
        for yy in (5.6,8.5):a.box(xx,yy,.02,.15,.15,2.36,'wood')
    for yy in (5.6,8.5):a.box(-7.05,yy,2.38,3.1,.17,.16,'wood')
    for k in range(8):a.box(-8.40+k*.385,7.05,2.54,.10,3.2,.12,'wood')
    a.box(-7.05,7.9,.05,2.0,.62,.40,'wood');a.box(-7.05,7.9,.45,1.9,.58,.13,'white')
    a.box(-7.05,7.0,.08,1.05,.58,.42,'wood')
    # Perimeter walls, capped masonry, and recessed openings.
    def muro(x,y,w,d):
        a.box(x,y,0,w,d,1.55,'facade4');a.box(x,y,1.55,w+.06,d+.06,.12,'trim')
    for xx in (-10.9,10.9):muro(xx,0,.20,22)
    muro(0,10.9,21.6,.20)
    # Gate openings: car x=[0.6,4.8], pedestrian x=[-2,-.4].
    for l,r in [(-10.8,-2),(-.4,.6),(4.8,10.8)]:muro((l+r)/2,-10.9,r-l,.20)
    for xx in (-2,-.4,.6,4.8):a.box(xx,-10.9,0,.28,.32,1.9,'trim')
    # Open sliding gate panels sit beside (not across) the driveway.
    a.box(7.0,-10.75,.12,3.9,.085,1.38,'metal')
    for k in range(11):a.box(5.15+k*.37,-10.69,.13,.04,.04,1.30,'dark')
    # Low planters and clipped greenery (low-poly, no textures).
    for xx,yy in [(-8.8,-6.0),(8.6,-7.0),(-8.8,1.0)]:
        a.box(xx,yy,0,1.2,1.2,.25,'paving');a.box(xx,yy,.25,.87,.87,.60,'green')
    a.site_metadata={'region_preferred':'Talatona','catalogue_price_class':'luxo','site_size_m':[lot_w,lot_d],
        'requires_verified_lot':True,'interior':'shared-existing','door_world_local_gltf':[-1.05,0,round(d/2-a.cy+.7,3)],
        'gate_world_local_gltf':[-1.2,0,10.9], 'pool':{'size_m':[pw,pd],'depth_m':1.18,'center_gltf':[px,-.165,-py],'visual_only':True},
        'collision_integration_required':True}
    return a

assets=[casa(0),casa(1),casa(2),
        edificio('edificio_residencial_baixo_01',3,10,8,0,'facade2'),
        edificio('edificio_residencial_medio_01',5,13,10,1,'facade3'),
        edificio('edificio_torre_01',9,15,12,2,'facade1'),
        loja('supermercado_01','SUPERMERCADO',12,8,'facade4'),
        loja('cafe_01','CAFE',6,5,'facade0',True),
        loja('burger_01','BURGER',7,5.5,'facade3',True),
        loja('posto_policia_01','POLICIA',8,6,'facade5',False,True),
        estacionamento(),villa_talatona(0),villa_talatona(1)]

manifest={'version':'2.1','units':'metres','gltf_up':'+Y','gltf_front':'+Z','palette_srgb':PALETTE,'assets':[]}
for i,a in enumerate(assets):
    objects,info=a.finish();manifest['assets'].append(info)
    # Place master-file samples in a spaced grid only after the standalone GLB is exported.
    offset=(i%4*30,i//4*30,0)
    for o in objects:o.location.x+=offset[0];o.location.y+=offset[1]
    a.collection['preview_offset_blender']=list(offset)
scene['asset_library']='Luanda City Urban Assets V2.1';scene['preview_note']='GLBs exported at original origin before preview arrangement.'
# Useful material-colour view on opening the .blend.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='MATERIAL'
            area.spaces.active.region_3d.view_distance=160
            from mathutils import Euler
            area.spaces.active.region_3d.view_rotation=Euler((math.radians(62),0,math.radians(32)),'XYZ').to_quaternion()
            area.spaces.active.region_3d.view_location=(45,45,4)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'luanda_urban_assets_v2_1.blend'))
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print('LUANDA_URBAN_V2_1_OK',len(manifest['assets']),str(OUT),flush=True)
