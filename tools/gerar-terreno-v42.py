"""Build an offline, georeferenced DSM and audit the existing road network.
No game files are modified. The source is a surface model, not surveyed road grade.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import urllib.request

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
LON0, LAT0 = 13.2305, -8.8085
MX, MZ = 110007.2, 111320.0
STEP = 50
NOTICE = ("produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 "
          "and © Airbus Defence and Space GmbH 2014-2018 provided under "
          "COPERNICUS by the European Union and ESA; all rights reserved")

def geo(x, z):
    return LON0 + x / MX, LAT0 - z / MZ

def source_url(lat, lon):
    ns = ("N" if lat >= 0 else "S") + f"{abs(lat):02d}"
    ew = ("E" if lon >= 0 else "W") + f"{abs(lon):03d}"
    name = f"Copernicus_DSM_COG_10_{ns}_00_{ew}_00_DEM"
    return f"https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif"

def download(url, cache):
    path = cache / url.rsplit("/", 1)[-1]
    if not path.exists():
        temp = path.with_suffix(".tmp")
        try:
            with urllib.request.urlopen(url, timeout=120) as response, temp.open("wb") as target:
                total = 0
                while data := response.read(1024 * 1024):
                    total += len(data)
                    if total > 160 * 1024 * 1024:
                        raise ValueError("Unexpected source size")
                    target.write(data)
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)
    return path

def build(bounds, cache):
    west, north, east, south = bounds
    if (east-west) % STEP or (south-north) % STEP:
        raise ValueError("Grid bounds must align with step")
    width, height = (east-west)//STEP+1, (south-north)//STEP+1
    lon_w, lat_n = geo(west, north)
    lon_e, lat_s = geo(east, south)
    dx, dy = STEP/MX, STEP/MZ
    transform = from_origin(lon_w-dx/2, lat_n+dy/2, dx, dy)
    grid = np.full((height, width), np.nan, np.float32)
    sources = []
    for lat in range(math.floor(lat_s-dy/2), math.floor(lat_n+dy/2)+1):
        for lon in range(math.floor(lon_w-dx/2), math.floor(lon_e+dx/2)+1):
            url = source_url(lat, lon)
            file = download(url, cache)
            with rasterio.open(file) as src:
                if not src.crs or src.count < 1:
                    raise ValueError("Invalid source raster")
                tile = np.full_like(grid, np.nan)
                reproject(source=rasterio.band(src, 1), destination=tile,
                          src_transform=src.transform, src_crs=src.crs,
                          src_nodata=src.nodata, dst_transform=transform,
                          dst_crs="EPSG:4326", dst_nodata=np.nan,
                          resampling=Resampling.bilinear)
                valid = np.isfinite(tile)
                grid[valid] = tile[valid]
            sources.append({"url":url,"sha256":hashlib.sha256(file.read_bytes()).hexdigest()})
    if not np.isfinite(grid).all():
        raise ValueError(f"Missing elevation samples: {np.count_nonzero(~np.isfinite(grid))}")
    if grid.min() < -100 or grid.max() > 1500 or np.ptp(grid) < 10:
        raise ValueError("Unexpected elevation range")
    return grid, sources

def sample(grid, bounds, x, z):
    west,north,east,south = bounds
    if not west <= x <= east or not north <= z <= south:
        return None
    u,v=(x-west)/STEP,(z-north)/STEP
    i,j=min(int(u),grid.shape[1]-2),min(int(v),grid.shape[0]-2)
    a,b=u-i,v-j
    return float((1-b)*((1-a)*grid[j,i]+a*grid[j,i+1])+b*((1-a)*grid[j+1,i]+a*grid[j+1,i+1]))

def audit_roads(grid, bounds, file):
    data = file.read_bytes()
    n, = struct.unpack_from("<I",data)
    if n < 1 or 4+n*4 > len(data):
        raise ValueError("Invalid GPS header")
    nodes = np.frombuffer(data,dtype="<i2",count=n*2,offset=4).reshape(-1,2)
    grades, outside, short, total = [], 0, 0, 0
    off = 4+n*4
    while off < len(data):
        kind,direction,count = struct.unpack_from("<BBI",data,off)
        off+=6
        if count < 1 or off+count*4 > len(data):
            raise ValueError("Invalid GPS record")
        ids=np.frombuffer(data,dtype="<u4",count=count,offset=off)
        if np.any(ids>=n):
            raise ValueError("Invalid GPS node index")
        off+=count*4
        if not direction or not kind:
            continue
        for a,b in zip(ids[:-1],ids[1:]):
            x,z=map(int,nodes[a]);u,v=map(int,nodes[b])
            length=math.hypot(u-x,v-z)
            total+=1
            if length<STEP:
                short+=1
                continue
            h,k=sample(grid,bounds,x,z),sample(grid,bounds,u,v)
            if h is None or k is None:
                outside+=1
                continue
            grades.append(abs(k-h)/length*100)
    if not grades:
        raise ValueError("No road grades sampled")
    return {"segments_total":total,"segments_under_50m":short,"outside":outside,
            "sampled_segments":len(grades),"grade_percent_p50":float(np.percentile(grades,50)),
            "grade_percent_p95":float(np.percentile(grades,95)),
            "grade_percent_max":max(grades),
            "above_12_percent":sum(g>12 for g in grades)}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=Path,required=True)
    parser.add_argument("--cache",type=Path,required=True)
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    args.cache.mkdir(parents=True,exist_ok=True)
    region=json.loads((DOCS/"regiao/regiao.json").read_text(encoding="utf-8"))
    bounds=region["bounds"]
    grid,sources=build(bounds,args.cache)
    raw=np.rint(grid*10).astype("<i2").tobytes()
    (args.output/"luanda-dsm-50m.bin").write_bytes(raw)
    report={"schema":1,"status":"offline-audit-only","source":"Copernicus GLO-30 DSM",
            "attribution":NOTICE,"vertical_datum":"EGM2008","units":"decimetres signed int16 little-endian",
            "origin":{"lat":LAT0,"lon":LON0,"metres_per_lon":MX,"metres_per_lat":MZ},
            "bounds":bounds,"step":STEP,"width":grid.shape[1],"height":grid.shape[0],
            "samples":grid.size,"min_m":float(grid.min()),"max_m":float(grid.max()),
            "sha256":hashlib.sha256(raw).hexdigest(),"sources":sources,
            "places":{name:sample(grid,bounds,*xy) for name,xy in region["places"].items()},
            "road_audit":audit_roads(grid,bounds,DOCS/"gps.bin")}
    (args.output/"manifest.json").write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding="utf-8")
    print(json.dumps(report,indent=2,ensure_ascii=False))

if __name__=="__main__":
    main()
