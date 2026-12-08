"""Build real glTF pilot surfaces from existing sector triangles and candidate ground.
Preserves the XZ footprint and existing surface offsets. Offline; no game deployment.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
SURFACES={0xc5b790:"Terreno",0x545b60:"Asfalto",0xa99b83:"Caminhos",
          0xe1dac6:"Passeios",0x75a17b:"Relva",0x99ac78:"Vegetacao",
          0x78996b:"Vegetacao_2",0xe4c997:"Areia",0xede8d5:"Pavimento"}
EPS=1e-8

def clip(poly,a,b,c):
    """Keep points where a*x+b*z+c>=0."""
    out=[]
    if not poly: return out
    p=poly[-1];d=a*p[0]+b*p[1]+c
    for q in poly:
        e=a*q[0]+b*q[1]+c
        if (d>=-EPS)!=(e>=-EPS):
            t=d/(d-e)
            out.append((p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])))
        if e>=-EPS: out.append(q)
        p,d=q,e
    return out

def area(poly):
    if len(poly)<3:return 0.
    x,z=poly[0]
    return abs(sum((a[0]-x)*(b[1]-z)-(b[0]-x)*(a[1]-z)
                   for a,b in zip(poly[1:-1],poly[2:])))/2

def sector(file,grid,bounds,step,key):
    west,north,east,south=bounds
    tx,tz=map(int,key.split("_"));ox,oz=tx*2000,tz*2000
    data=file.read_bytes();n,=struct.unpack_from("<I",data);off=4
    batches={};stats={}
    for _ in range(n):
        color=int.from_bytes(data[off:off+3],"big")
        count,=struct.unpack_from("<I",data,off+4);off+=8
        if count%3 or off+count*12>len(data):raise ValueError("Invalid sector part")
        src=np.frombuffer(data,dtype="<f4",count=count*3,offset=off).reshape(-1,3,3);off+=count*12
        if color not in SURFACES:continue
        output=[];original_area=0.;new_area=0.
        for tri in src:
            if not np.isfinite(tri).all():raise ValueError("Invalid coordinates")
            if np.ptp(tri[:,1])>1e-4:raise ValueError("Non-horizontal source surface")
            y=float(tri[0,1]);p=[(float(v[0]),float(v[2])) for v in tri]
            # Clip consistently to the tile; do not extend geometry outside its footprint.
            for a,b,c in [(1,0,-ox),(-1,0,ox+2000),(0,1,-oz),(0,-1,oz+2000)]:
                p=clip(p,a,b,c)
            pa=area(p)
            if pa<1e-6:continue
            original_area+=pa
            i0=max(0,math.floor((min(v[0] for v in p)-west)/step))
            i1=min(grid.shape[1]-2,math.floor((max(v[0] for v in p)-west)/step))
            j0=max(0,math.floor((min(v[1] for v in p)-north)/step))
            j1=min(grid.shape[0]-2,math.floor((max(v[1] for v in p)-north)/step))
            for j in range(j0,j1+1):
                z=north+j*step
                row=clip(clip(p,0,1,-z),0,-1,z+step)
                if len(row)<3:continue
                for i in range(i0,i1+1):
                    x=west+i*step
                    rect=clip(clip(row,1,0,-x),-1,0,x+step)
                    if len(rect)<3:continue
                    h00,h10,h01,h11=map(float,(grid[j,i],grid[j,i+1],grid[j+1,i],grid[j+1,i+1]))
                    for side in (1,-1):
                        poly=clip(rect,side,-side,side*(z-x))
                        if area(poly)<1e-7:continue
                        def height(v):
                            u=(v[0]-x)/step;w=(v[1]-z)/step
                            if side==1:return h00+(h10-h00)*u+(h11-h10)*w
                            return h00+(h11-h01)*u+(h01-h00)*w
                        for a,b in zip(poly[1:-1],poly[2:]):
                            face=[poly[0],a,b];fa=area(face)
                            if fa<1e-7:continue
                            new_area+=fa
                            if (a[0]-face[0][0])*(b[1]-face[0][1])-(b[0]-face[0][0])*(a[1]-face[0][1])>0:
                                face.reverse()
                            output.extend((u-ox,height((u,v))+y,v-oz) for u,v in face)
        if not output:continue
        if abs(new_area-original_area)>max(.02,original_area*1e-6):
            raise ValueError(f"Footprint mismatch {key} {color:x}: {new_area} {original_area}")
        arr=np.array(output,dtype="<f4")
        # Validate triangle slope after float conversion, ignoring near-degenerate projected triangles.
        faces=arr.reshape(-1,3,3).astype(np.float64)
        normals=np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0])
        reliable=normals[:,1]>.01
        slopes=np.linalg.norm(normals[reliable][:,[0,2]],axis=1)/normals[reliable,1]
        if len(slopes) and np.max(slopes)>.135:raise ValueError("Pilot slope check")
        batches[color]=arr
        stats[SURFACES[color]]={"triangles":len(arr)//3,"area_m2":round(new_area,3),"source_area_m2":round(original_area,3),
                                "max_face_grade_percent":round(float(np.max(slopes))*100,4) if len(slopes) else None}
    if off!=len(data):raise ValueError("Unexpected trailing sector bytes")
    if 0xc5b790 not in batches or not any(c in batches for c in (0x545b60,0xa99b83)):raise ValueError("Missing pilot ground/roads")
    return batches,stats,[ox,oz]

def glb(batches,origin,file):
    blob=bytearray();views=[];accessors=[];materials=[];primitives=[]
    for color,arr in batches.items():
        raw=arr.tobytes();off=len(blob);blob.extend(raw)
        views.append({"buffer":0,"byteOffset":off,"byteLength":len(raw),"target":34962})
        accessors.append({"bufferView":len(views)-1,"componentType":5126,"count":len(arr),"type":"VEC3",
                          "min":arr.min(axis=0).tolist(),"max":arr.max(axis=0).tolist()})
        srgb=[((color>>s)&255)/255 for s in (16,8,0)]
        linear=[u/12.92 if u<=.04045 else ((u+.055)/1.055)**2.4 for u in srgb]
        materials.append({"name":SURFACES[color],"doubleSided":True,"pbrMetallicRoughness":{"baseColorFactor":linear+[1],"metallicFactor":0,"roughnessFactor":.9}})
        primitives.append({"attributes":{"POSITION":len(accessors)-1},"material":len(materials)-1,"mode":4})
    doc={"asset":{"version":"2.0","generator":"Luanda City terrain pilot"},
         "scene":0,"scenes":[{"nodes":[0]}],"nodes":[{"mesh":0,"name":"Terreno_e_vias","extras":{"game_origin_xz":origin}}],
         "meshes":[{"primitives":primitives}],"materials":materials,"accessors":accessors,"bufferViews":views,
         "buffers":[{"byteLength":len(blob)}]}
    j=json.dumps(doc,separators=(",",":")).encode();j+=b" "*(-len(j)%4)
    header=struct.pack("<4sII",b"glTF",2,12+8+len(j)+8+len(blob))
    file.write_bytes(header+struct.pack("<I4s",len(j),b"JSON")+j+struct.pack("<I4s",len(blob),b"BIN\0")+blob)
    raw=file.read_bytes()
    assert struct.unpack_from("<4sII",raw)==(b"glTF",2,len(raw))
    return hashlib.sha256(raw).hexdigest()

def main():
    p=argparse.ArgumentParser();p.add_argument("--surface",type=Path,required=True);args=p.parse_args()
    folder=args.surface;meta=json.loads((folder/"manifest.json").read_text())
    raw=(folder/"luanda-ground-50m.bin").read_bytes()
    if hashlib.sha256(raw).hexdigest()!=meta["sha256"]:raise ValueError("Ground integrity")
    grid=np.frombuffer(raw,dtype="<i2").reshape(meta["height"],meta["width"]).astype(np.float32)/10
    report={}
    for name,key in [("marginal","-1_0"),("talatona","-3_6")]:
        batches,stats,origin=sector(ROOT/"docs/regiao"/(key+".bin"),grid,meta["bounds"],meta["step"],key)
        file=folder/(name+"-terreno-v42.glb")
        report[name]={"sector":key,"origin_xz":origin,"sha256":glb(batches,origin,file),"bytes":file.stat().st_size,"surfaces":stats}
    (folder/"pilotos.json").write_text(json.dumps(report,indent=2),encoding="utf-8")
    print(json.dumps(report,indent=2))
if __name__=="__main__":main()
