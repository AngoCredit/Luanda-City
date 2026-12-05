"""Build the distant view from the game's terrain and road network."""
import json
import math
from pathlib import Path
import struct
import zlib

DOCS = Path(__file__).resolve().parents[1] / "docs"
LAND = 0xC5B790
ROOFS = {0xC79C84, 0xC8B89C, 0xB8AFA3}
WIDTH, HEIGHT = 1100, 1000
west, north, east, south = json.loads((DOCS / "regiao/regiao.json").read_text())["bounds"]
land = bytearray(WIDTH * HEIGHT)
city = bytearray(WIDTH * HEIGHT)
roads = bytearray(WIDTH * HEIGHT)


def pixel(x, z):
    return ((x - west) * WIDTH / (east - west), (z - north) * HEIGHT / (south - north))


def triangle(points):
    for y in range(max(0, math.ceil(min(z for _, z in points) - .5)),
                   min(HEIGHT, math.ceil(max(z for _, z in points) - .5))):
        line = y + .5
        sides = [a + (b - a) * (line - u) / (v - u)
                 for (a, u), (b, v) in zip(points, points[1:] + points[:1])
                 if min(u, v) <= line < max(u, v)]
        if len(sides) == 2:
            start = max(0, math.ceil(min(sides) - .5))
            end = min(WIDTH, math.ceil(max(sides) - .5))
            if start < end:
                land[y * WIDTH + start:y * WIDTH + end] = b"\x01" * (end - start)


for tile in sorted((DOCS / "regiao").glob("*.bin")):
    with tile.open("rb") as f:
        parts, = struct.unpack("<I", f.read(4))
        for _ in range(parts):
            header = f.read(8)
            color = int.from_bytes(header[:3], "big")
            count, = struct.unpack_from("<I", header, 4)
            if color != LAND and color not in ROOFS:
                f.seek(count * 12, 1)
                continue
            for ax, ay, az, bx, by, bz, cx, cy, cz in struct.iter_unpack("<9f", f.read(count * 12)):
                if color == LAND:
                    triangle([pixel(ax, az), pixel(bx, bz), pixel(cx, cz)])
                elif ay == by == cy and ay >= 1:
                    x, y = map(int, pixel((ax + bx + cx) / 3, (az + bz + cz) / 3))
                    if 0 <= x < WIDTH and 0 <= y < HEIGHT:
                        k = y * WIDTH + x
                        city[k] = min(255, city[k] + 1)


def road(a, b, importance):
    x, y = map(round, pixel(*a))
    u, v = map(round, pixel(*b))
    steps = max(abs(u - x), abs(v - y), 1)
    for i in range(steps + 1):
        col, row = round(x + (u - x) * i / steps), round(y + (v - y) * i / steps)
        if 0 <= col < WIDTH and 0 <= row < HEIGHT:
            idx = row * WIDTH + col
            roads[idx] = max(roads[idx], importance)


network = (DOCS / "gps.bin").read_bytes()
count, = struct.unpack_from("<I", network)
nodes = memoryview(network)[4:4 + count * 4].cast("h")
offset = 4 + count * 4
while offset < len(network):
    kind, direction, count = struct.unpack_from("<BBI", network, offset)
    offset += 6
    if kind and direction:
        indexes = memoryview(network)[offset:offset + count * 4].cast("I")
        for a, b in zip(indexes, indexes[1:]):
            road((nodes[2 * a], nodes[2 * a + 1]), (nodes[2 * b], nodes[2 * b + 1]), kind)
    offset += count * 4

rows = bytearray()
for y in range(HEIGHT):
    rows.append(0)
    for x in range(WIDTH):
        i = y * WIDTH + x
        density = city[i]
        if not land[i] and not density:
            color = (31, 76, 94)
        elif roads[i] == 2:
            color = (211, 191, 143)
        elif density or roads[i]:
            shade = min(30, 2 * density + 4 * roads[i])
            color = (184 - shade, 165 - shade, 134 - shade // 2)
        else:
            color = (151, 158, 111)
        rows.extend(color)


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))


png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", WIDTH, HEIGHT, 8, 2, 0, 0, 0))
png += chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b"")
(DOCS / "regiao/panorama.png").write_bytes(png)
