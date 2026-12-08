"""Build a conservative candidate ground surface from the validated DSM.
This is a game-design approximation, not a surveyed bare-earth model.
Offline only: never write into docs or modify GPS coordinates.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
STEP = 50
AXIS_GRADE = .08

def sample(grid, bounds, x, z):
    west,north,east,south = bounds
    if not west <= x <= east or not north <= z <= south:
        return None
    u,v=(x-west)/STEP,(z-north)/STEP
    i,j=min(int(u),grid.shape[1]-2),min(int(v),grid.shape[0]-2)
    a,b=u-i,v-j
    return float((1-b)*((1-a)*grid[j,i]+a*grid[j,i+1])+b*((1-a)*grid[j+1,i]+a*grid[j+1,i+1]))

def prepare(dsm):
    # Lower percentile suppresses isolated high returns; low-pass reduces abrupt steps.
    # This is not a classification of buildings or vegetation.
    padded=np.pad(dsm,1,mode="edge")
    windows=np.lib.stride_tricks.sliding_window_view(padded,(3,3))
    low=np.percentile(windows,30,axis=(-2,-1)).astype(np.float32)
    padded=np.pad(low,1,mode="edge")
    smooth=np.lib.stride_tricks.sliding_window_view(padded,(3,3)).mean(axis=(-2,-1))
    # Preserve source zero-elevation cells (including sea); no invented coastline.
    pinned=dsm<=0
    surface=np.maximum(0,smooth).astype(np.float32)
    surface[pinned]=0
    # Lower-only slope envelope in decimetres: exact integer 4 m / 50 m.
    # Sweeps propagate constraints in all four axial directions.
    grid=np.rint(surface*10).astype(np.int32)
    limit=round(AXIS_GRADE*STEP*10)
    for i in range(1,grid.shape[1]):
        grid[:,i]=np.minimum(grid[:,i],grid[:,i-1]+limit)
    for i in range(grid.shape[1]-2,-1,-1):
        grid[:,i]=np.minimum(grid[:,i],grid[:,i+1]+limit)
    for j in range(1,grid.shape[0]):
        grid[j,:]=np.minimum(grid[j,:],grid[j-1,:]+limit)
    for j in range(grid.shape[0]-2,-1,-1):
        grid[j,:]=np.minimum(grid[j,:],grid[j+1,:]+limit)
    assert np.all(grid[pinned]==0)
    assert max(np.abs(np.diff(grid,axis=0)).max(),np.abs(np.diff(grid,axis=1)).max())<=limit
    return grid.astype("<i2")

def network(file):
    data=file.read_bytes()
    n,=struct.unpack_from("<I",data)
    if n<1 or 4+n*4>len(data): raise ValueError("Invalid GPS header")
    nodes=np.frombuffer(data,dtype="<i2",count=n*2,offset=4).reshape(-1,2).astype(np.int32)
    off=4+n*4
    while off<len(data):
        kind,direction,count=struct.unpack_from("<BBI",data,off);off+=6
        if not count or off+count*4>len(data): raise ValueError("Invalid GPS record")
        ids=np.frombuffer(data,dtype="<u4",count=count,offset=off);off+=count*4
        if np.any(ids>=n): raise ValueError("Invalid GPS index")
        if kind and direction and count>1:
            yield kind,nodes[ids[:-1]],nodes[ids[1:]]

def audit(grid,bounds,road_file,places):
    west,north,east,south=bounds
    def heights(points):
        u=(points[:,0]-west)/STEP;v=(points[:,1]-north)/STEP
        if np.any((u<0)|(u>grid.shape[1]-1)|(v<0)|(v>grid.shape[0]-1)):
            raise ValueError("Road outside grid")
        i=np.minimum(u.astype(int),grid.shape[1]-2);j=np.minimum(v.astype(int),grid.shape[0]-2)
        a,b=u-i,v-j
        return (1-b)*((1-a)*grid[j,i]+a*grid[j,i+1])+b*((1-a)*grid[j+1,i]+a*grid[j+1,i+1])
    grades=[];zero=0;segments=0;preview={name:[] for name in places}
    for kind,a,b in network(road_file):
        length=np.linalg.norm(b-a,axis=1)
        valid=length>0
        segments+=len(length);zero+=int(np.sum(~valid))
        if not np.any(valid): continue
        a,b,length=a[valid],b[valid],length[valid]
        h,k=heights(a),heights(b)
        grades.extend((100*np.abs(k-h)/length).tolist())
        # Preserve source segment endpoints in the 1 km preview; subdivide at render time.
        for name,(x,z) in places.items():
            inside=(np.abs(a[:,0]-x)<=500)&(np.abs(a[:,1]-z)<=500)&(np.abs(b[:,0]-x)<=500)&(np.abs(b[:,1]-z)<=500)
            for u,v in zip(a[inside],b[inside]):
                preview[name].append([int(u[0]),int(u[1]),int(v[0]),int(v[1]),kind])
    if not grades: raise ValueError("No roads")
    result={"segments_total":segments,"zero_length":zero,"sampled_segments":len(grades),
            "grade_percent_p50":float(np.percentile(grades,50)),
            "grade_percent_p95":float(np.percentile(grades,95)),
            "grade_percent_max":max(grades),"above_12_percent":sum(g>12 for g in grades)}
    if result["above_12_percent"]: raise ValueError("Grade limit violated")
    return result,preview

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--input",type=Path,required=True)
    p.add_argument("--output",type=Path,required=True)
    args=p.parse_args()
    manifest=json.loads((args.input/"manifest.json").read_text(encoding="utf-8"))
    raw=(args.input/"luanda-dsm-50m.bin").read_bytes()
    if manifest["step"]!=STEP or hashlib.sha256(raw).hexdigest()!=manifest["sha256"]:
        raise ValueError("DSM integrity")
    dsm=np.frombuffer(raw,dtype="<i2").reshape(manifest["height"],manifest["width"]).astype(np.float32)/10
    bounds=manifest["bounds"]
    region=json.loads((ROOT/"docs/regiao/regiao.json").read_text())
    if bounds!=region["bounds"]: raise ValueError("Map bounds mismatch")
    surface=prepare(dsm);grid=surface.astype(np.float32)/10
    places={n:region["places"][n] for n in ["Marginal","Talatona","Viana","Kilamba","Cacuaco"]}
    roads,preview=audit(grid,bounds,ROOT/"docs/gps.bin",places)
    diff=grid-dsm
    report={**manifest,"status":"experimental-ground-not-live","source_dsm_sha256":manifest["sha256"],
            "sha256":hashlib.sha256(surface.tobytes()).hexdigest(),"axis_grade_limit_percent":8,
            "max_bilinear_grade_percent":math.sqrt(2)*8,
            "min_m":float(grid.min()),"max_m":float(grid.max()),
            "max_change_m":float(np.max(np.abs(diff))),"mean_abs_change_m":float(np.mean(np.abs(diff))),
            "zero_elevation_cells_preserved":int(np.sum(dsm<=0)),
            "road_audit":roads,"places":{n:sample(grid,bounds,*xy) for n,xy in region["places"].items()}}
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/"luanda-ground-50m.bin").write_bytes(surface.tobytes())
    (args.output/"manifest.json").write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding="utf-8")
    # Compact, independently viewable sample patches, aligned to the same global grid.
    patches={}
    for name,(x,z) in places.items():
        w=math.floor((x-550)/STEP)*STEP;n=math.floor((z-550)/STEP)*STEP
        i,j=(w-bounds[0])//STEP,(n-bounds[1])//STEP
        patch=grid[j:j+24,i:i+24]
        if patch.shape!=(24,24): raise ValueError("Preview bounds")
        patches[name]={"origin":[w,n],"step":STEP,"size":24,"heights":patch.ravel().tolist(),"roads":preview[name],"center":[x,z]}
    (args.output/"preview-data.js").write_text("const TERRAIN_DATA="+json.dumps(patches,separators=(",",":"))+";\n",encoding="utf-8")
    print(json.dumps({k:report[k] for k in ["status","min_m","max_m","max_change_m","mean_abs_change_m","zero_elevation_cells_preserved","road_audit","places","sha256"]},indent=2))
if __name__=="__main__":
    main()
