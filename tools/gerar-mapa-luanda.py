"""Generate the GPS background from the same sectors as the 3D city."""
import json
import math
import struct
import zlib
from pathlib import Path


DOCS = Path(__file__).resolve().parents[1] / "docs"
OUTPUT = DOCS / "regiao" / "mapa"
TILE_PIXELS = 400
OVERVIEW_PIXELS = 100
PALETTE = bytes((28, 48, 61, 29, 34, 39, 38, 55, 48, 56, 61, 67))
LAYERS = {0xC5B790: 1, 0x99AC78: 2, 0xC79C84: 3, 0xC8B89C: 3, 0xB8AFA3: 3}


def fill_triangle(image, points, layer):
    edges = list(zip(points, points[1:] + points[:1]))
    start = max(0, math.ceil(min(y for _, y in points) - .5))
    stop = min(TILE_PIXELS, math.ceil(max(y for _, y in points) - .5))
    for row in range(start, stop):
        y = row + .5
        intersections = [a + (b - a) * (y - u) / (v - u)
                         for (a, u), (b, v) in edges if min(u, v) <= y < max(u, v)]
        if len(intersections) != 2:
            continue
        left, right = sorted(intersections)
        first = max(0, math.ceil(left - .5))
        end = min(TILE_PIXELS, math.ceil(right - .5))
        if first < end:
            offset = row * TILE_PIXELS
            image[offset + first:offset + end] = bytes([layer]) * (end - first)


def render_sector(data, x, z, size):
    layers = [[], [], []]
    parts, = struct.unpack_from("<I", data)
    offset = 4
    scale = TILE_PIXELS / size
    for _ in range(parts):
        color = int.from_bytes(data[offset:offset + 3], "big")
        count, = struct.unpack_from("<I", data, offset + 4)
        offset += 8
        end = offset + count * 12
        if layer := LAYERS.get(color):
            for ax, ay, az, bx, by, bz, cx, cy, cz in struct.iter_unpack("<9f", memoryview(data)[offset:end]):
                if layer == 3 and (ay != by or ay != cy or ay < 1):
                    continue
                layers[layer - 1].append([((u - x) * scale, (v - z) * scale)
                                          for u, v in ((ax, az), (bx, bz), (cx, cz))])
        offset = end
    image = bytearray(TILE_PIXELS ** 2)
    for layer, triangles in enumerate(layers, 1):
        for points in triangles:
            fill_triangle(image, points, layer)
    return image


def write_png(path, width, height, image):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    rows = b"".join(b"\0" + image[y * width:(y + 1) * width] for y in range(height))
    head = struct.pack(">IIBBBBB", width, height, 8, 3, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", head) + chunk(b"PLTE", PALETTE)
                     + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def main():
    region = json.loads((DOCS / "regiao" / "regiao.json").read_text(encoding="utf-8"))
    size = region["size"]
    west, north, east, south = region["bounds"]
    width = (east - west) // size * OVERVIEW_PIXELS
    height = (south - north) // size * OVERVIEW_PIXELS
    overview = bytearray(width * height)
    factor = TILE_PIXELS // OVERVIEW_PIXELS
    OUTPUT.mkdir(exist_ok=True)
    for name in region["tiles"]:
        ix, iz = map(int, name.split("_"))
        x, z = ix * size, iz * size
        data = (OUTPUT.parent / (name + ".bin")).read_bytes()
        tile = render_sector(data, x, z, size)
        write_png(OUTPUT / (name + ".png"), TILE_PIXELS, TILE_PIXELS, tile)
        column = (x - west) // size * OVERVIEW_PIXELS
        row = (z - north) // size * OVERVIEW_PIXELS
        for y in range(OVERVIEW_PIXELS):
            start = y * factor * TILE_PIXELS
            target = (row + y) * width + column
            overview[target:target + OVERVIEW_PIXELS] = tile[start:start + TILE_PIXELS:factor]
    write_png(OUTPUT / "luanda.png", width, height, overview)
    print(f"Mapa gerado para {len(region['tiles'])} setores.")


if __name__ == "__main__":
    main()
