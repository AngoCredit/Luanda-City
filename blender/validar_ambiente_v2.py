"""Verify the Blender V2 output before allowing integration. Standard Python only."""
import json
import math
import struct
from pathlib import Path

root = Path(__file__).resolve().parents[1]
folder = root / "docs" / "assets" / "ambiente-v2"
manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
assert manifest["schema"] == 1 and manifest["units"] == "metres"
assert manifest["axis"] == "x,y_up,z_forward"
expected = set("""
estrada_urbana estrada_talatona rua_bairro estrada_rural cruzamento_x cruzamento_t curva_90
poste_urbano poste_residencial sinal_stop sinal_prioridade sinal_direcao semaforo
arvore_acacia arvore_mangueira arvore_palmeira arvore_baobab arbusto relvado
terreno_urbano terreno_rural terreno_praia terreno_talude rochas_pequenas rochas_grandes
mar_ondas cachorro talatona_luxury talatona_exclusive
""".split())
seen = set()
total = 0
for asset in manifest["assets"]:
    name = asset["id"]
    assert name in expected and name not in seen, name
    seen.add(name)
    assert asset["bin"] == name + ".bin" and asset["glb"] == name + ".glb", name
    triangles = asset["triangles"]
    assert type(triangles) is int and 0 < triangles <= 20000, name
    assert asset["stride"] == 24 and asset["vertices"] == triangles * 3, name
    data = (folder / asset["bin"]).read_bytes()
    assert len(data) == triangles * 3 * 24, name
    low = [float("inf")] * 3
    high = [float("-inf")] * 3
    for *xyz, r, g, b in struct.iter_unpack("<6f", data):
        assert all(math.isfinite(v) for v in xyz + [r,g,b]), name
        assert all(0 <= v <= 1 for v in [r,g,b]), name
        for i,v in enumerate(xyz):
            low[i] = min(low[i], v)
            high[i] = max(high[i], v)
    assert all(abs(v) < 100 for v in low+high), name
    raw = (folder / asset["glb"]).read_bytes()
    magic, version, length = struct.unpack_from("<4sII", raw)
    assert magic == b"glTF" and version == 2 and length == len(raw), name
    size, typ = struct.unpack_from("<II",raw,12)
    assert typ == 0x4E4F534A and 20 + size <= len(raw), name
    gltf = json.loads(raw[20:20+size])
    assert gltf.get("meshes") and gltf.get("nodes"), name
    if name in {"mar_ondas","cachorro"}:
        assert asset["animated"] and gltf.get("animations"), name
    assert (root / "blender" / "ambiente-v2" / (name+".blend")).is_file(), name
    total += triangles
    print(name, triangles, "triangles; bounds", [round(v,2) for v in low], [round(v,2) for v in high])
assert seen == expected, expected - seen
print("OK:", len(seen), "assets;", total, "triangles")
