"""Bake Wave 1 preview meshes and the matching shared collision proxies with Blender."""
import hashlib
import json
import math
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps/web/public/assets/props/vietnam-terrain"
SOURCE = ROOT / "docs/reviews/bigupdate/wave1-terrain.blend"
DATA = ROOT / "packages/shared/src/maps/wave1-terrain-data.ts"
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0

def material(name, rgb):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (*rgb, 1)
    m.node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value = 0.89
    return m

def object_mesh(name, vertices, faces, materials):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x, -z, y) for x, y, z in vertices], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for m in materials:
        obj.data.materials.append(m)
    return obj

def export(name, objects):
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    for obj in objects:
        for source in list(obj.users_collection):
            source.objects.unlink(obj)
        collection.objects.link(obj)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    target = OUT / (name + ".glb")
    bpy.ops.export_scene.gltf(filepath=str(target), use_selection=True, export_yup=True)
    return hashlib.sha256(target.read_bytes()).hexdigest()

def surface(name, xs, zs, height, colors):
    vertices = [(x, height(x, z), z) for z in zs for x in xs]
    w = len(xs)
    faces = []
    for j in range(len(zs) - 1):
        for i in range(w - 1):
            a = j * w + i
            b, c, d = a + 1, a + w, a + w + 1
            faces.extend([(a, c, b), (b, c, d)])
    materials = [material(name + str(i), rgb) for i, rgb in enumerate(colors)]
    obj = object_mesh(name, vertices, faces, materials)
    for poly in obj.data.polygons:
        band = poly.index // 2
        poly.material_index = 1 if (band * 31 + band // (w - 1)) % 7 == 0 else 0
    return obj

def bake_surface(name, xs, zs, height, colors, kind):
    obj = surface(name, xs, zs, height, colors)
    pieces, error = [], 0.0
    for x0, x1 in zip(xs, xs[1:]):
        for z0, z1 in zip(zs, zs[1:]):
            x, z = (x0 + x1) / 2, (z0 + z1) / 2
            y = height(x, z)
            error = max(error, *(abs(height(a, b) - y) for a in (x0, x1) for b in (z0, z1)))
            pieces.append([round(v, 4) for v in (x, z, x1 - x0, z1 - z0, y)])
    return {
        "asset": "vietnam-terrain/" + name,
        "kind": kind,
        "sha256": export(name, [obj]),
        "maxProxyErrorM": round(error, 4),
        "strips": pieces,
        "samples": {"x": xs, "z": zs, "heights": [round(height(x, z), 4) for x in xs for z in zs]},
        "marker": [0, round(height(0, zs[len(zs) // 2]), 4), round(zs[len(zs) // 2], 4)],
    }

def evenly(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]

ha_long = bake_surface(
    "ha-long-rock-bank", evenly(-5.4, 5.4, 8), evenly(-12.0, -2.0, 18),
    lambda x, z: 0.68 * max(0, 1 - abs(x) / 5.4) * math.sin(math.pi * (z + 12) / 10),
    [(0.30, 0.38, 0.28), (0.36, 0.41, 0.30)], "island")
hoi_an = bake_surface(
    "hoi-an-quay-ramp", [-4.0, 4.0], evenly(16.0, 21.0, 25),
    lambda _x, z: (21 - z) * 1.4 / 5,
    [(0.40, 0.32, 0.23), (0.46, 0.39, 0.29)], "stair")

def ellipsoid(name, center, size, mat, angle=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(center[0], -center[2], center[1]))
    obj = bpy.context.object
    obj.name = name
    obj.scale = (size[0], size[2], size[1])
    obj.rotation_euler.y = angle
    obj.data.materials.append(mat)
    return obj

stone = material("Weathered gray stone", (0.28, 0.32, 0.29))
moss = material("Moss on shaded rock", (0.20, 0.27, 0.16))
hand = [
    ellipsoid("Wrist", (0, 2.6, 0), (1.6, 2.6, 1.55), stone, 0.26),
    ellipsoid("Palm", (0.45, 5.8, 0), (2.35, 1.65, 1.75), stone, 0.32),
    ellipsoid("Thumb", (-1.55, 6.6, 0.9), (0.58, 1.43, 0.6), stone, -0.55),
]
for i, (x, y) in enumerate(zip((-1.1, 0.0, 1.12, 2.12), (7, 7.35, 7.15, 6.62))):
    hand.append(ellipsoid("Finger " + str(i + 1), (x, y, -0.85), (0.48, 1.72, 0.52), stone, 0.13))
    hand.append(ellipsoid("Curled tip " + str(i + 1), (x + 0.17, y + 1.32, -0.42), (0.47, 0.63, 0.77), stone))
hand.append(ellipsoid("Moss", (0.8, 6.1, 1.35), (1.15, 0.42, 0.45), moss))
hand_sha = export("golden-bridge-stone-hand", hand)

coast_mat = material("Coastal rock", (0.16, 0.23, 0.18))
canopy = material("Coastal scrub", (0.19, 0.30, 0.18))
coast = [
    ellipsoid("Headland", (0, 1, 0), (14, 4.3, 5), coast_mat),
    ellipsoid("North ridge", (-3, 4.4, 0.8), (9.8, 5.1, 5.8), canopy, 0.21),
    ellipsoid("East ridge", (6, 3.3, -1.2), (8.1, 3.9, 4.5), canopy, -0.18),
]
coast_sha = export("cam-ranh-headland", coast)

rock = material("Limestone talus", (0.31, 0.35, 0.29))
rim = material("Moss on limestone edges", (0.27, 0.33, 0.17))
shore = [(math.cos(a * math.tau / 16), math.sin(a * math.tau / 16)) for a in range(16)]
scale = [1.00, 0.88, 0.97, 0.86, 0.96, 0.89, 0.96, 0.91, 1.01, 0.88, 0.94, 0.90, 0.97, 0.93, 1.0, 0.87]
vertices = [
    (x * 6.65 * scale[i] * width, y + (i % 3) * 0.13, z * 13.5 * scale[i] * width)
    for y, width in [(0, 0.78), (1.3, 1.09), (3.1, 0.94)]
    for i, (x, z) in enumerate(shore)
]
faces = []
for layer in range(2):
    for i in range(16):
        a = layer * 16 + i
        b = layer * 16 + (i + 1) % 16
        faces.extend([(a, a + 16, b), (b, a + 16, b + 16)])
skirt = object_mesh("Hạ Long limestone skirt", vertices, faces, [rock, rim])
for poly in skirt.data.polygons:
    poly.material_index = int(poly.index > 31 and poly.index % 3 != 0)
skirt_sha = export("ha-long-limestone-shore", [skirt])

entries = {"haLongTerrain": ha_long, "hoiAnTerrain": hoi_an}
data = "// Generated by scripts/build-wave1-terrain.py. Coordinates are game-space metres.\n"
for name, payload in entries.items():
    meta = {k: v for k, v in payload.items() if k != "strips"}
    rows = ",\n    ".join(json.dumps(row) for row in payload["strips"])
    data += f"export const {name} = {{\n"
    for k, v in meta.items():
        data += f"  {k}: {json.dumps(v)},\n"
    data += "  strips: [\n    " + rows + ",\n  ],\n} as const;\n\n"
data += f"export const goldenHandChecksum = {json.dumps(hand_sha)};\n"
data += f"export const camRanhCoastChecksum = {json.dumps(coast_sha)};\n"
data += f"export const haLongSkirtChecksum = {json.dumps(skirt_sha)};\n"
DATA.write_text(data, encoding="utf-8")
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE), compress=True)
print("Terrain exported", SOURCE)
