"""Bake unified, coordinate-verified Wave 1 Vietnam landmarks, natural valley/bay vistas, and terrain proxies with Blender bmesh."""
import hashlib
import json
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps/web/public/assets/props/vietnam-terrain"
SOURCE = ROOT / "docs/reviews/bigupdate/wave1-terrain.blend"
DATA = ROOT / "packages/shared/src/maps/wave1-terrain-data.ts"
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0

MAT_CACHE = {}

def material(name, rgb, roughness=0.86, metallic=0.0, emission=None, emission_strength=0.0):
    key = (name, rgb, roughness, metallic, emission, emission_strength)
    if key in MAT_CACHE:
        return MAT_CACHE[key]
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    MAT_CACHE[key] = m
    return m

def to_b(p):
    """Game space (X, Y-up, Z) -> Blender space (X, -Z, Y)."""
    return (p[0], -p[2], p[1])

def noise2(x, z):
    """Deterministic smooth trigonometric noise for organic mountain/rock sculpting."""
    return (
        math.sin(x * 0.13 + z * 0.09) * 0.45
        + math.cos(x * 0.27 - z * 0.21 + 1.3) * 0.30
        + math.sin(x * 0.53 + z * 0.47 + 2.7) * 0.15
        + math.cos(x * 0.91 - z * 0.83 + 0.5) * 0.10
    )

def make_mesh(name, verts_game, faces, materials, mat_fn=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([to_b(v) for v in verts_game], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for m in materials:
        obj.data.materials.append(m)
    if mat_fn is not None:
        for poly in obj.data.polygons:
            c = poly.center  # Blender space (x, -z, y) -> game (c.x, c.z, -c.y)
            poly.material_index = mat_fn(poly.index, (c.x, c.z, -c.y), poly.normal)
    return obj

def set_smooth(obj):
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()
    return obj

def make_vietnam_star(name, center, outer_r, thickness, mat):
    """True 5-pointed golden Vietnamese star prism (exact golden-ratio inner/outer radii)."""
    cx, cy, cz = center
    inner_r = outer_r * 0.381966
    half_t = thickness * 0.5
    verts = [(cx, cy, cz + half_t), (cx, cy, cz - half_t)]  # 0: front center, 1: back center
    for side_z in (cz + half_t, cz - half_t):
        for k in range(10):
            ang = math.pi / 2.0 + k * math.tau / 10.0
            r = outer_r if (k % 2 == 0) else inner_r
            verts.append((cx + r * math.cos(ang), cy + r * math.sin(ang), side_z))
    faces = []
    # Front face fan (indices 2..11) + Back face fan (indices 12..21) + side rim quads
    for k in range(10):
        k2 = (k + 1) % 10
        f0, f1 = 2 + k, 2 + k2
        b0, b1 = 12 + k, 12 + k2
        faces.append((0, f0, f1))
        faces.append((1, b1, b0))
        faces.append((f0, b0, b1, f1))
    obj = make_mesh(name, verts, faces, [mat])
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return obj

def loft_rings(name, rings_game, materials, close_caps=True, mat_fn=None):
    """Create a single watertight welded mesh by lofting a list of closed vertex rings."""
    n = len(rings_game[0])
    verts = [v for ring in rings_game for v in ring]
    faces = []
    for r in range(len(rings_game) - 1):
        base0, base1 = r * n, (r + 1) * n
        for i in range(n):
            j = (i + 1) % n
            faces.append((base0 + i, base0 + j, base1 + j, base1 + i))
    if close_caps and len(rings_game) >= 2:
        c0 = len(verts)
        avg0 = tuple(sum(v[k] for v in rings_game[0]) / n for k in range(3))
        verts.append(avg0)
        for i in range(n):
            j = (i + 1) % n
            faces.append((c0, j, i))
        c1 = len(verts)
        last = (len(rings_game) - 1) * n
        avg1 = tuple(sum(v[k] for v in rings_game[-1]) / n for k in range(3))
        verts.append(avg1)
        for i in range(n):
            j = (i + 1) % n
            faces.append((c1, last + i, last + j))
    obj = make_mesh(name, verts, faces, materials, mat_fn=mat_fn)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    return obj

def add_box(name, center, size, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=to_b(center))
    obj = bpy.context.object
    obj.name = name
    obj.scale = (size[0], size[2], size[1])
    obj.rotation_euler = (rot[0], -rot[2], rot[1])
    obj.data.materials.append(mat)
    return obj

def add_cyl(name, center, radius, height, mat, verts=12, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=height, location=to_b(center))
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = (rot[0], -rot[2], rot[1])
    obj.data.materials.append(mat)
    return obj

def add_sphere(name, center, size, mat, subdiv=2, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1.0, location=to_b(center))
    obj = bpy.context.object
    obj.name = name
    obj.scale = (size[0], size[2], size[1])
    obj.rotation_euler = (rot[0], -rot[2], rot[1])
    obj.data.materials.append(mat)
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
    bpy.context.view_layer.update()
    min_y = min((obj.matrix_world @ Vector(corner)).z for obj in objects for corner in obj.bound_box)
    max_y = max((obj.matrix_world @ Vector(corner)).z for obj in objects for corner in obj.bound_box)
    print(f"[EXPORT] {name}: min_y={min_y:.3f}, max_y={max_y:.3f}")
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
    return make_mesh(name, vertices, faces, materials, mat_fn=lambda idx, _c, _n: 1 if ((idx // 2) * 31 + (idx // 2) // (w - 1)) % 7 == 0 else 0)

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

# ==============================================================================
# 0. SHARED PLAYABLE TERRAIN SURFACES (preserves exact Rapier collider contracts)
# ==============================================================================
ha_long = bake_surface(
    "ha-long-rock-bank", evenly(-5.4, 5.4, 8), evenly(-12.0, -2.0, 18),
    lambda x, z: 0.68 * max(0, 1 - abs(x) / 5.4) * math.sin(math.pi * (z + 12) / 10),
    [(0.34, 0.42, 0.28), (0.42, 0.46, 0.31)], "island")
hoi_an = bake_surface(
    "hoi-an-quay-ramp", [-4.0, 4.0], evenly(16.0, 21.0, 25),
    lambda _x, z: (21 - z) * 1.4 / 5,
    [(0.44, 0.34, 0.23), (0.50, 0.41, 0.30)], "stair")

# ==============================================================================
# 1. CAM RANH SUBMARINE (Unified lofted Kilo hull strictly below y=-0.04 deck!)
#    Gameplay coordinates:
#    - Main playable deck top: y = 0.0 (x in [-19.5..19.5], z in [-7..7])
#    - Ramps: y = 0.0 -> 2.4 (x in [-9.5..-3.5] and [3.5..9.5])
#    - Safe command deck top: y = 2.4 (x in [-3.5..3.5], z in [-3..3])
#    - Tide: baseY = -2.2 (dry) -> peakY = 1.32 (submerges main deck, leaves y=2.4 dry)
# ==============================================================================
sub_steel = material("SubNavySteel", (0.15, 0.19, 0.24), roughness=0.52, metallic=0.42)
sub_deck = material("SubDeckDark", (0.22, 0.27, 0.32), roughness=0.68, metallic=0.22)
sub_red = material("SubWaterlineRed", (0.48, 0.13, 0.12), roughness=0.64)
sub_brass = material("SubBrass", (0.76, 0.58, 0.24), roughness=0.30, metallic=0.82)
sub_glass = material("SubBridgeGlass", (0.18, 0.48, 0.62), roughness=0.16, emission=(0.18, 0.48, 0.62), emission_strength=0.55)
sub_accent = material("SubYellowAccent", (0.90, 0.66, 0.16), roughness=0.40)

# Unified lofted Kilo submarine hull from stern (-30m) to bow (+27m), flat top capped at y=-0.04
sub_stations = [
    (-30.0, 0.55, 0.55, -2.0),
    (-27.0, 2.2,  1.6,  -1.9),
    (-23.5, 4.8,  2.4,  -1.8),
    (-19.5, 7.6,  2.9,  -1.7),
    (-12.0, 8.1,  3.1,  -1.7),
    (0.0,   8.2,  3.1,  -1.7),
    (12.0,  8.0,  3.1,  -1.7),
    (19.5,  7.5,  2.9,  -1.7),
    (23.5,  5.0,  2.4,  -1.75),
    (26.2,  2.4,  1.5,  -1.85),
    (27.6,  0.6,  0.5,  -1.95),
]
sub_rings = []
for sx, wz, hy, cy in sub_stations:
    ring = []
    for i in range(16):
        ang = i * math.tau / 16
        z = math.cos(ang) * wz
        y = cy + math.sin(ang) * hy
        # Flatten the upper casing cleanly at y = -0.05 so it NEVER pokes through the playable deck (y = 0)
        if y > -0.05:
            y = -0.05
        ring.append((sx, y, z))
    sub_rings.append(ring)

sub_hull = loft_rings(
    "SubHullUnified", sub_rings, [sub_steel, sub_red], close_caps=True,
    mat_fn=lambda _idx, c, _n: 1 if c[1] < -2.35 else 0,
)

# Unified streamlined conning tower (sail) rising cleanly from safe platform back (z=-4.2, y=0..6.2)
sail_rings = []
for sy, sx_len, sz_wid in [(0.0, 4.6, 1.5), (2.4, 4.5, 1.45), (5.8, 4.0, 1.25), (6.1, 3.8, 1.15)]:
    ring = []
    for i in range(16):
        ang = i * math.tau / 16
        ring.append((math.cos(ang) * sx_len, sy, -4.5 + math.sin(ang) * sz_wid))
    sail_rings.append(ring)
sub_sail = loft_rings("SubSailUnified", sail_rings, [sub_steel], close_caps=True)

sub_parts = [
    sub_hull,
    sub_sail,
    # Integrated stern rudder + horizontal diving planes + brass propeller
    add_box("SubSternFinV", (-28.4, -1.1, 0), (3.2, 3.8, 0.35), sub_steel),
    add_box("SubSternFinH", (-28.0, -1.95, 0), (2.4, 0.32, 6.8), sub_steel),
    add_cyl("SubPropHub", (-30.4, -2.0, 0), 0.55, 1.1, sub_brass, verts=10, rot=(0, 0, math.pi / 2)),
    # Conning tower bridge window, diving planes, periscope, radar & snorkel
    add_box("SubSailBridgeGlass", (2.6, 4.9, -4.5), (2.6, 0.72, 2.65), sub_glass),
    add_box("SubSailPlanes", (0.8, 4.1, -4.5), (2.2, 0.28, 6.2), sub_steel),
    add_cyl("SubPeriscope", (1.2, 7.9, -4.5), 0.18, 3.8, sub_deck, verts=8),
    add_box("SubPeriscopeHead", (1.6, 9.7, -4.5), (0.8, 0.38, 0.36), sub_accent),
    add_cyl("SubRadarMast", (-1.1, 7.6, -4.5), 0.14, 3.2, sub_deck, verts=8),
    add_box("SubRadarDish", (-1.1, 9.1, -4.5), (1.6, 0.45, 0.22), sub_accent),
    add_cyl("SubSnorkel", (-2.6, 7.0, -4.5), 0.22, 2.0, sub_steel, verts=8),
    # Deck safety bollards at bow & stern corners (outside walkable lanes)
    add_cyl("SubBollardBowL", (22.5, 0.25, 3.4), 0.30, 0.65, sub_accent, verts=8),
    add_cyl("SubBollardBowR", (22.5, 0.25, -3.4), 0.30, 0.65, sub_accent, verts=8),
    add_cyl("SubBollardSternL", (-22.5, 0.25, 3.4), 0.30, 0.65, sub_accent, verts=8),
    add_cyl("SubBollardSternR", (-22.5, 0.25, -3.4), 0.30, 0.65, sub_accent, verts=8),
]
cam_sub_sha = export("cam-ranh-sub-hull", sub_parts)

# Natural organic Cam Ranh coastal mountain ridge (sculpted heightfield, NOT pointy cones!)
cr_rock = material("CamRanhGranite", (0.38, 0.37, 0.34), roughness=0.92)
cr_forest = material("CamRanhForest", (0.18, 0.35, 0.20), roughness=0.88)
cr_forest2 = material("CamRanhForestLight", (0.25, 0.43, 0.22), roughness=0.88)
cr_sand = material("CamRanhBeach", (0.76, 0.68, 0.52), roughness=0.9)

def make_ridge_terrain(name, width, depth, max_h, nx, nz, mats, seed=0.0):
    xs = evenly(-width / 2, width / 2, nx)
    zs = evenly(-depth / 2, depth / 2, nz)
    verts = []
    for z in zs:
        for x in xs:
            ex = 1.0 - (x / (width * 0.52)) ** 2
            ez = 1.0 - (z / (depth * 0.52)) ** 2
            env = max(0.0, ex) * max(0.0, ez)
            n = 0.55 + 0.45 * noise2(x * 0.65 + seed, z * 0.65 - seed)
            y = -4.5 + (max_h + 4.5) * (env ** 0.72) * max(0.15, n)
            verts.append((x, y, z))
    w = len(xs)
    faces = []
    for j in range(len(zs) - 1):
        for i in range(w - 1):
            a = j * w + i
            faces.append((a, a + w, a + w + 1, a + 1))
    def pick_mat(_idx, c, n):
        if c[1] < -0.5:
            return 0  # beach/shore
        if abs(n.z) < 0.72:
            return 1  # cliff rock
        return 2 if (int(c[0] * 0.2 + c[2] * 0.2) % 2 == 0) else 3
    return make_mesh(name, verts, faces, mats, mat_fn=pick_mat)

coast_ridge = make_ridge_terrain("CamRanhCoastalRidge", 76, 36, 19.0, 22, 12, [cr_sand, cr_rock, cr_forest, cr_forest2], seed=3.1)
coast_sha = export("cam-ranh-headland", [coast_ridge])

# ==============================================================================
# 2. HA LONG BAY (Organic eroded karst islets + crimson-sailed junk + island skirt)
# ==============================================================================
hl_rock = material("HaLongLimestone", (0.44, 0.46, 0.42), roughness=0.92)
hl_rock_dark = material("HaLongWetBase", (0.24, 0.28, 0.25), roughness=0.86)
hl_jungle = material("HaLongJungle", (0.15, 0.37, 0.20), roughness=0.88)
hl_jungle2 = material("HaLongJungleBright", (0.23, 0.47, 0.24), roughness=0.88)

shore = [(math.cos(a * math.tau / 16), math.sin(a * math.tau / 16)) for a in range(16)]
sc = [1.00, 0.88, 0.97, 0.86, 0.96, 0.89, 0.96, 0.91, 1.01, 0.88, 0.94, 0.90, 0.97, 0.93, 1.0, 0.87]
vertices = [
    (x * 6.7 * sc[i] * width, y + (i % 3) * 0.14, z * 13.6 * sc[i] * width)
    for y, width in [(0, 0.76), (1.3, 1.12), (3.1, 0.96)]
    for i, (x, z) in enumerate(shore)
]
faces = []
for layer in range(2):
    for i in range(16):
        a = layer * 16 + i
        b = layer * 16 + (i + 1) % 16
        faces.extend([(a, a + 16, b), (b, a + 16, b + 16)])
skirt = make_mesh("HaLongLimestoneSkirt", vertices, faces, [hl_rock, hl_jungle], mat_fn=lambda idx, _c, _n: int(idx > 31 and idx % 3 != 0))
skirt_sha = export("ha-long-limestone-shore", [skirt])

# Unified sculpted Ha Long karst island (organic undercut notch -> craggy limestone -> domed jungle)
karst_levels = [
    (-2.0, 5.4), (0.2, 4.4), (2.2, 5.8), (5.5, 5.5), (9.0, 4.9), (12.5, 3.8), (14.8, 2.2), (16.0, 0.5),
]
karst_rings = []
for ky, kr in karst_levels:
    ring = []
    for i in range(14):
        ang = i * math.tau / 14
        r = kr * (0.86 + 0.24 * math.sin(ang * 3 + ky * 0.25) + 0.12 * math.cos(ang * 5 - ky * 0.18))
        ring.append((math.cos(ang) * r, ky + 0.35 * math.sin(ang * 2), math.sin(ang) * r * 0.88))
    karst_rings.append(ring)
karst_mesh = loft_rings(
    "HaLongKarstUnified", karst_rings, [hl_rock_dark, hl_rock, hl_jungle, hl_jungle2], close_caps=True,
    mat_fn=lambda _idx, c, n: 0 if c[1] < 1.2 else (2 if c[1] > 11.5 or n.z > 0.65 else 1),
)
karst_sha = export("ha-long-karst", [karst_mesh])

# Unified curved Ha Long wooden junk boat with twin crimson sails
junk_wood = material("JunkTeak", (0.34, 0.20, 0.11), roughness=0.78)
junk_deck = material("JunkDeck", (0.54, 0.38, 0.22), roughness=0.80)
junk_sail = material("JunkCrimsonSail", (0.70, 0.23, 0.14), roughness=0.75)
junk_batten = material("JunkBatten", (0.24, 0.14, 0.08), roughness=0.80)
junk_stations = [(-5.4, 1.1, 1.5, 1.1), (-3.5, 1.9, 1.1, 0.5), (0.0, 2.2, 1.0, 0.3), (3.8, 1.7, 1.1, 0.5), (6.4, 0.25, 0.7, 1.4)]
junk_rings = []
for jz, jw, jh, jy in junk_stations:
    junk_rings.append([
        (-jw, jy + jh, jz), (-jw * 0.8, jy, jz), (0, jy - 0.35, jz), (jw * 0.8, jy, jz), (jw, jy + jh, jz), (0, jy + jh * 0.85, jz),
    ])
junk_hull = loft_rings("JunkHullUnified", junk_rings, [junk_wood], close_caps=True)
junk_parts = [
    junk_hull,
    add_box("JunkCabin", (0, 2.0, -2.2), (2.7, 1.4, 3.0), junk_deck),
    add_box("JunkRoof", (0, 2.8, -2.2), (3.0, 0.22, 3.4), junk_wood),
    add_cyl("JunkMastMain", (0, 5.2, 0.8), 0.13, 7.8, junk_batten, verts=8),
    add_box("JunkSailMain", (0.1, 5.6, 0.9), (0.12, 4.9, 4.2), junk_sail, rot=(0, 0.12, 0)),
    add_cyl("JunkMastFore", (0, 4.0, 3.9), 0.10, 5.4, junk_batten, verts=8),
    add_box("JunkSailFore", (0.1, 4.4, 4.0), (0.10, 3.2, 2.6), junk_sail, rot=(0, 0.16, 0)),
]
junk_sha = export("ha-long-junk", junk_parts)

# ==============================================================================
# 3. GOLDEN BRIDGE (Matches real photo: massive weathered stone hands CRADLING
#    the deck from below, 4 towering fingers behind -Z, huge thumb in front +Z,
#    green steel V-pillars underneath into the forested mountainside!)
# ==============================================================================
gb_stone = material("GoldenHandStone", (0.54, 0.53, 0.49), roughness=0.92)
gb_stone_dark = material("GoldenHandCrevice", (0.30, 0.32, 0.29), roughness=0.95)
gb_moss = material("GoldenHandMoss", (0.20, 0.38, 0.18), roughness=0.88)
gb_pillar = material("GoldenBridgePillarGreen", (0.18, 0.34, 0.20), roughness=0.55, metallic=0.35)
gb_gold = material("GoldenBridgeGold", (0.90, 0.70, 0.22), roughness=0.28, metallic=0.75)
gb_flower = material("LobeliaPurple", (0.48, 0.26, 0.70), roughness=0.82)
gb_leaf = material("PlanterGreen", (0.18, 0.42, 0.20), roughness=0.85)

# Monumental anatomically-correct weathered stone hands CRADLING the Golden Bridge:
# - Forearms emerge separately from the rear mountainside (-Z) angling ~58-62 deg up into the wrist
# - Broad continuous sculpted PALM (lòng bàn tay) stretches from the wrist (-Z) all the way under the
#   bridge deck (z = -7.5 .. +7.2, top at y = -0.72) to the outer knuckle ridge (+Z)
# - 1 massive THUMB rises on the INNER / MOUNTAIN / WRIST side (-Z = -6.8), curving up at ~62 deg
# - 4 towering FINGERS emerge from the OUTER / VALLEY knuckle ridge (+Z = +7.0), curving up at ~68 deg
def build_golden_hand(side_sign):
    """side_sign = -1 for Left Hand (thumb on -X outer), +1 for Right Hand (thumb on +X outer)."""
    tag = "L" if side_sign < 0 else "R"
    # Continuous forearm -> wrist -> WIDE cupped palm (z=-8.6..+8.6, wider than 14m deck!) -> outer knuckle ridge
    # Forearm splays outward (side_sign * 8.0) so even when hand is rotated tangent to the bridge curve, forearms stay wide apart!
    palm_stations = [
        (side_sign * 8.2, -22.5, -24.5, 4.4, 3.8),  # Deep forearm anchored in rear mountainside (-Z)
        (side_sign * 5.8, -15.5, -18.5, 4.1, 3.4),  # Mid forearm angling up at ~58 deg
        (side_sign * 3.2,  -9.2, -13.0, 4.0, 2.9),  # Upper forearm approaching wrist
        (side_sign * 1.1,  -4.2,  -8.0, 4.5, 2.2),  # Wrist joint snug outside rear bridge edge
        (0.0,              -2.3,  -3.6, 5.3, 1.55), # Heel of cupped palm under rear half of bridge
        (0.0,              -1.9,   1.0, 5.5, 1.18), # Broad cupped center of palm directly under bridge (top y=-0.72!)
        (0.0,              -2.1,   6.8, 5.2, 1.32), # Outer knuckle ridge snug at +6.9 bridge edge
        (0.0,              -1.4,   7.9, 4.6, 0.88), # Rounded front knuckle lip hugging outer rail
    ]
    rings = []
    for px, py, pz, hw, hh in palm_stations:
        ring = []
        for i in range(16):
            ang = i * math.tau / 16
            sy = math.sin(ang) * hh
            if pz > -7.0 and sy > 0:
                sy *= 0.72
            r_var = 0.94 + 0.08 * math.sin(ang * 3 + pz * 0.25)
            ring.append((px + math.cos(ang) * hw * r_var, py + sy, pz + math.sin(ang) * 0.35))
        rings.append(ring)
    palm_obj = set_smooth(loft_rings(
        f"GoldenHandPalm_{tag}", rings, [gb_stone, gb_moss, gb_stone_dark], close_caps=True,
        mat_fn=lambda _idx, c, n: 1 if (c[1] < -6.5 or (n.z > 0.45 and c[2] < -9.0)) else (2 if abs(n.x) > 0.72 else 0),
    ))

    def make_finger(name, x_off, z_base, z_lean, height_top, radius, tilt_x=0.0):
        segs = [
            (x_off,                   -2.1,               z_base,                 radius * 1.16),
            (x_off + tilt_x * 0.25,   -0.5,               z_base + z_lean * 0.40, radius * 1.04),
            (x_off + tilt_x * 0.55,    height_top * 0.44, z_base + z_lean * 0.82, radius * 0.92),
            (x_off + tilt_x * 0.82,    height_top * 0.78, z_base + z_lean * 1.00, radius * 0.78),
            (x_off + tilt_x,           height_top,        z_base + z_lean * 0.92, radius * 0.42),
        ]
        f_rings = []
        for fx, fy, fz, fr in segs:
            r = []
            for i in range(12):
                ang = i * math.tau / 12
                crag = 0.94 + 0.08 * math.sin(ang * 3 + fy)
                r.append((fx + math.cos(ang) * fr * crag, fy, fz + math.sin(ang) * fr * 1.12 * crag))
            f_rings.append(r)
        return set_smooth(loft_rings(
            name, f_rings, [gb_stone, gb_stone_dark, gb_moss], close_caps=True,
            mat_fn=lambda _idx, c, n: 2 if (c[1] < 0.6 and n.z > 0.3) else (1 if int((c[1] * 1.3 + c[0])) % 3 == 0 else 0),
        ))

    # 4 fingers on the OUTER / VALLEY side (+Z = +7.65, hugging snug against the +6.92 outer golden trim!)
    s = -side_sign  # +1 for Left hand, -1 for Right hand
    return [
        palm_obj,
        make_finger(f"Index_{tag}",  s * -3.1,  7.60,  1.65, 5.4, 0.88, s * -0.65),
        make_finger(f"Middle_{tag}", s * -1.0,  7.72,  1.75, 6.4, 0.94, s * -0.20),
        make_finger(f"Ring_{tag}",   s *  1.1,  7.72,  1.75, 5.9, 0.90, s *  0.22),
        make_finger(f"Pinky_{tag}",  s *  3.1,  7.55,  1.65, 4.7, 0.80, s *  0.65),
        # 1 massive THUMB on the INNER / MOUNTAIN / WRIST side (-Z = -7.75, hugging snug against rear rail!)
        make_finger(f"Thumb_{tag}",  side_sign * 3.1, -7.75, -1.75, 5.1, 1.05, side_sign * 0.85),
    ]

hand_sha = export("golden-bridge-stone-hand", build_golden_hand(-1))
hand_r_sha = export("golden-bridge-stone-hand-r", build_golden_hand(1))

# Long graceful curved Golden Bridge (100% UNIFIED Blender wooden-plank deck across the FULL 88m x=-44..+44!)
gb_deck_wood = material("GoldenBridgeDeckWood", (0.64, 0.36, 0.10), roughness=0.80)
gb_deck_plank = material("GoldenBridgeDeckPlank", (0.50, 0.27, 0.07), roughness=0.84)
def gb_curve_z(x):
    return 5.2 - (x * x) / 105.0

arch_parts = []
seg_xs = [(-44.0 + i * 2.75) for i in range(33)]
for i in range(len(seg_xs) - 1):
    x1, x2 = seg_xs[i], seg_xs[i + 1]
    z1, z2 = gb_curve_z(x1), gb_curve_z(x2)
    xm, zm = (x1 + x2) / 2.0, (z1 + z2) / 2.0
    dx, dz = x2 - x1, z2 - z1
    seg_len = math.hypot(dx, dz) + 0.24
    ang = math.atan2(dz, dx)
    nx, nz = -dz / math.hypot(dx, dz), dx / math.hypot(dx, dz)
    # Unified curved wooden deck across ALL 88m (top at y=+0.015 so it cleanly unifies the entire surface under y=0.04 wind arrows!)
    mat_d = gb_deck_wood if (i % 2 == 0) else gb_deck_plank
    arch_parts.append(add_box(f"GBFullDeck_{i}", (xm, -0.36, zm), (seg_len + 0.22, 0.75, 13.7), mat_d, rot=(0, -ang, 0)))
    arch_parts.append(add_box(f"GBTrimN_{i}", (xm + nx * 6.92, -0.18, zm + nz * 6.92), (seg_len + 0.24, 0.94, 0.44), gb_gold, rot=(0, -ang, 0)))
    arch_parts.append(add_box(f"GBTrimS_{i}", (xm - nx * 6.92, -0.18, zm - nz * 6.92), (seg_len + 0.24, 0.94, 0.44), gb_gold, rot=(0, -ang, 0)))
    for side in (-1.0, 1.0):
        rx, rz = xm + nx * side * 6.75, zm + nz * side * 6.75
        px, pz = x1 + nx * side * 6.75, z1 + nz * side * 6.75
        arch_parts.append(add_cyl(f"GBPost_{side}_{i}", (px, 0.95, pz), 0.11, 1.35, gb_gold, verts=8))
        arch_parts.append(add_box(f"GBRailTop_{side}_{i}", (rx, 1.55, rz), (seg_len, 0.14, 0.16), gb_gold, rot=(0, -ang, 0)))
        arch_parts.append(add_box(f"GBRailMid_{side}_{i}", (rx, 0.95, rz), (seg_len, 0.08, 0.10), gb_gold, rot=(0, -ang, 0)))
        arch_parts.append(add_box(f"GBPlanter_{side}_{i}", (rx - nx * side * 0.32, 0.42, rz - nz * side * 0.32), (seg_len * 0.94, 0.34, 0.45), gb_leaf, rot=(0, -ang, 0)))
        arch_parts.append(add_box(f"GBFlowers_{side}_{i}", (rx - nx * side * 0.32, 0.66, rz - nz * side * 0.32), (seg_len * 0.88, 0.22, 0.38), gb_flower, rot=(0, -ang, 0)))
# 5 iconic green steel support pillars + golden V-struts along the full 88m curved span
for px in (-34.0, -18.0, 0.0, 18.0, 34.0):
    pz = gb_curve_z(px)
    arch_parts.append(add_cyl(f"GBPillar_{px}", (px, -17.5, pz), 0.65, 34.0, gb_pillar, verts=10))
    arch_parts.append(add_cyl(f"GBStrutL_{px}", (px, -2.5, pz - 2.6), 0.28, 6.2, gb_gold, verts=8, rot=(0.68, 0, 0)))
    arch_parts.append(add_cyl(f"GBStrutR_{px}", (px, -2.5, pz + 2.6), 0.28, 6.2, gb_gold, verts=8, rot=(-0.68, 0, 0)))
gb_arch_sha = export("golden-bridge-arch", arch_parts)

# Lush Ba Na Hills forested mountain valley + multi-layer distant misty ridges (smooth-shaded, sky visible!)
bn_valley = material("BaNaValleyDeep", (0.10, 0.22, 0.12), roughness=0.95)
bn_mtn1 = material("BaNaRidgeDark", (0.15, 0.30, 0.16), roughness=0.93)
bn_mtn2 = material("BaNaRidgeSun", (0.24, 0.38, 0.18), roughness=0.90)
bn_haze = material("BaNaRidgeHaze", (0.42, 0.48, 0.36), roughness=0.94)
bn_canopy_d = material("BaNaCanopyDark", (0.11, 0.26, 0.11), roughness=0.90)
bn_canopy_m = material("BaNaCanopyMid", (0.19, 0.37, 0.14), roughness=0.88)
bn_canopy_s = material("BaNaCanopySun", (0.31, 0.48, 0.17), roughness=0.86)

def bana_height(x, z):
    # Multi-layered distinct ridges receding into the golden morning mist, keeping the upper sky open!
    r1 = max(0.0, math.exp(-((z + 44.0) / 24.0) ** 2)) * (16.0 + 7.5 * math.sin(x * 0.045 + 0.6))
    r2 = max(0.0, math.exp(-((z + 92.0) / 30.0) ** 2)) * (27.0 + 11.0 * math.cos(x * 0.032 - 0.8))
    r3 = max(0.0, math.exp(-((z + 145.0) / 36.0) ** 2)) * (36.0 + 13.0 * math.sin(x * 0.024 + 1.4))
    flank = max(0.0, (abs(x) - 32.0) / 72.0) ** 1.3 * 18.0 * (1.0 if z < 16.0 else max(0.0, 1.0 - (z - 16.0) / 32.0))
    undul = noise2(x * 0.32, z * 0.32) * 4.2
    y = -24.0 + r1 + r2 + r3 + flank + undul
    if z > 10.0:
        y = min(y, -18.0 + noise2(x * 0.25, z * 0.25) * 2.5)
    if abs(x) < 26 and abs(z - 4) < 16:
        y = min(y, -15.5)
    return y

xs = evenly(-175, 175, 48)
zs = evenly(-170, 95, 42)
valley_verts = [(x, bana_height(x, z), z) for z in zs for x in xs]
w = len(xs)
valley_faces = [(j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1, j * w + i + 1) for j in range(len(zs) - 1) for i in range(w - 1)]
bana_valley = set_smooth(make_mesh(
    "BaNaValleyUnified", valley_verts, valley_faces, [bn_valley, bn_mtn1, bn_mtn2, bn_haze],
    mat_fn=lambda _idx, c, _n: 3 if c[2] < -105 else (0 if c[1] < -17 else (2 if c[1] > -3 else 1)),
))

# Dense merged tropical rainforest canopy carpeting the steep slopes below & around Cầu Vàng (1 draw call!)
bm_forest = bmesh.new()
for idx_t in range(210):
    # Deterministic golden-angle / grid-jitter scatter across foreground & midground slopes
    fx = math.sin(idx_t * 12.9898 + 1.7) * 92.0
    fz = -88.0 + (idx_t / 210.0) * 116.0 + math.cos(idx_t * 78.233) * 6.0
    # Keep clear of the bridge deck itself & directly in front of camera lens
    if fz > 24.0 or (abs(fx) < 22.0 and -2.0 < fz < 12.0):
        continue
    fy = bana_height(fx, fz) + 1.2
    rad = 2.6 + (idx_t % 5) * 0.65
    mat_i = idx_t % 3
    ret = bmesh.ops.create_icosphere(
        bm_forest, subdivisions=1, radius=rad,
        matrix=Matrix.Translation(to_b((fx, fy, fz))) @ Matrix.Diagonal((1.15, 1.15, 0.72, 1.0)),
    )
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = mat_i
            f.smooth = True
forest_mesh = bpy.data.meshes.new("BaNaForestCanopy")
bm_forest.to_mesh(forest_mesh)
bm_forest.free()
forest_obj = bpy.data.objects.new("BaNaForestCanopy", forest_mesh)
bpy.context.collection.objects.link(forest_obj)
for m in (bn_canopy_d, bn_canopy_m, bn_canopy_s):
    forest_obj.data.materials.append(m)
bana_sha = export("bana-mountain-vista", [bana_valley, forest_obj])

# ==============================================================================
# 4. FANSIPAN PEAK (REBUILT FROM SCRATCH — Open-air granite summit terrace on
#    top of the jagged emerald Roof of Indochina, glass station UNDERNEATH the
#    deck, cliffside Buddhist temple pavilions, 3,143m steel pyramid, grand
#    octagonal flagpole with true 5-point gold star Vietnam flag, & sea of clouds!)
# ==============================================================================
fp_granite = material("FansipanGranite", (0.58, 0.57, 0.54), roughness=0.86)
fp_granite_dark = material("FansipanGraniteDark", (0.38, 0.39, 0.40), roughness=0.90)
fp_timber = material("FansipanTimber", (0.30, 0.19, 0.12), roughness=0.82)
fp_tile = material("FansipanTempleRoof", (0.28, 0.16, 0.11), roughness=0.78)
fp_glass_warm = material("FansipanLowerGlass", (0.76, 0.66, 0.46), roughness=0.25, emission=(0.95, 0.76, 0.44), emission_strength=0.45)
fp_steel = material("Fansipan3143Steel", (0.88, 0.91, 0.94), roughness=0.20, metallic=0.90)
fp_red = material("VietnamFlagRed", (0.84, 0.10, 0.10), roughness=0.65)
fp_gold = material("VietnamFlagGold", (0.98, 0.82, 0.12), roughness=0.30, metallic=0.65)
fp_rock_dark = material("HoangLienRock", (0.22, 0.27, 0.31), roughness=0.92)
fp_emerald = material("HoangLienEmerald", (0.16, 0.31, 0.14), roughness=0.92)
fp_emerald_sun = material("HoangLienEmeraldSun", (0.26, 0.42, 0.17), roughness=0.90)
fp_ridge_far = material("HoangLienFarIndigo", (0.20, 0.32, 0.46), roughness=0.94)
fp_cloud_w = material("FansipanCloudWhite", (0.95, 0.97, 1.00), roughness=0.96, emission=(0.90, 0.94, 0.99), emission_strength=0.22)
fp_cloud_s = material("FansipanCloudShade", (0.76, 0.84, 0.93), roughness=0.96)

# 1) Jagged emerald-green & granite mountain peak directly UNDERNEATH the open summit terrace (y=-28 -> -1.2)
peak_rings = []
for py, rx, rz in [(-28.0, 56.0, 48.0), (-17.0, 44.0, 37.0), (-9.0, 35.0, 29.0), (-3.5, 29.0, 23.0), (-1.2, 25.0, 20.0)]:
    ring = []
    for i in range(20):
        ang = i * math.tau / 20
        jag = 0.90 + 0.16 * math.sin(ang * 3 + py * 0.14) + 0.08 * math.cos(ang * 5 - py * 0.1)
        ring.append((math.cos(ang) * rx * jag, py, math.sin(ang) * rz * jag))
    peak_rings.append(ring)
fp_peak_base = set_smooth(loft_rings(
    "FPMountainPeakBase", peak_rings, [fp_emerald, fp_emerald_sun, fp_rock_dark], close_caps=True,
    mat_fn=lambda _idx, c, n: 2 if abs(n.z) < 0.52 else (1 if (n.x > 0.2 or c[1] > -6.0) else 0),
))

# 2) Glass & stone Fansipan summit building UNDERNEATH the open rooftop deck (matches real photo!)
fp_under_building = [
    add_box("FPLowerCore", (0, -4.1, -0.5), (39.6, 6.2, 31.2), fp_granite_dark),
    add_box("FPLowerGlassS", (0, -3.5, 15.2), (37.2, 4.4, 0.3), fp_glass_warm),
    add_box("FPLowerGlassW", (-19.9, -3.5, -0.5), (0.3, 4.4, 28.4), fp_glass_warm),
    add_box("FPLowerGlassE", ( 19.9, -3.5, -0.5), (0.3, 4.4, 28.4), fp_glass_warm),
]
for mx in (-15, -10, -5, 0, 5, 10, 15):
    fp_under_building.append(add_box(f"FPMullionS_{mx}", (mx, -3.5, 15.4), (0.45, 5.2, 0.45), fp_granite_dark))

# 3) Open-air carved stone balustrades around West, East & North edges (open sky — NO cage!)
fp_balustrades = [
    add_box("FPRailN", (0, 0.55, -16.1), (41.4, 0.95, 0.42), fp_granite),
    add_box("FPRailW", (-20.4, 0.55, -0.5), (0.42, 0.95, 31.6), fp_granite),
    add_box("FPRailE", ( 20.4, 0.55, -0.5), (0.42, 0.95, 31.6), fp_granite),
]
for bx in (-20.4, -10.2, 0.0, 10.2, 20.4):
    fp_balustrades.append(add_box(f"FPPostN_{bx}", (bx, 0.72, -16.1), (0.75, 1.32, 0.75), fp_granite))
for bz in (-8.0, 0.0, 8.0, 15.2):
    fp_balustrades.append(add_box(f"FPPostW_{bz}", (-20.4, 0.72, bz), (0.75, 1.32, 0.75), fp_granite))
    fp_balustrades.append(add_box(f"FPPostE_{bz}", ( 20.4, 0.72, bz), (0.75, 1.32, 0.75), fp_granite))

# 4) Lower cliffside stepped stone terrace (hosts Polyfork buddhist-temple-hall & temple-bell-tower!)
fp_temple = [
    add_box("FPTempleTerrace", (-27.5, -5.2, 2.5), (13.0, 3.6, 16.0), fp_granite_dark),
    # Upper rear viewing deck behind the main terrace (matches the upper summit platform in the real photo!)
    add_box("FPRearDeck", (-4.0, -0.8, -23.5), (18.0, 4.5, 10.5), fp_granite_dark),
    add_box("FPRearRailN", (-4.0, 1.9, -28.5), (18.2, 0.9, 0.4), fp_granite),
    add_box("FPRearRailW", (-13.0, 1.9, -23.5), (0.4, 0.9, 10.2), fp_granite),
    add_box("FPRearRailE", (  5.0, 1.9, -23.5), (0.4, 0.9, 10.2), fp_granite),
]

# 5) Grand octagonal stepped granite pedestal + towering flagpole + TRUE 5-pointed gold star Vietnam flag!
fp_flag_x, fp_flag_z = 11.5, -15.2
fp_flag_center = (fp_flag_x + 3.1, 13.8, fp_flag_z)
fp_flag = [
    add_cyl("FPFlagBase1", (fp_flag_x, 0.65, fp_flag_z), 3.6, 1.3, fp_granite, verts=8),
    add_cyl("FPFlagBase2", (fp_flag_x, 1.85, fp_flag_z), 2.2, 1.2, fp_granite, verts=8),
    add_cyl("FPFlagPlinth", (fp_flag_x, 3.35, fp_flag_z), 1.15, 2.0, fp_granite, verts=8),
    add_cyl("FPFlagPole", (fp_flag_x, 9.8, fp_flag_z), 0.16, 12.6, fp_steel, verts=10),
    add_sphere("FPFlagFinial", (fp_flag_x, 16.2, fp_flag_z), (0.28, 0.28, 0.28), fp_gold, subdiv=1),
    add_box("FPFlagCloth", fp_flag_center, (6.0, 3.8, 0.14), fp_red),
    make_vietnam_star("FPFlagVietnamStar", fp_flag_center, 1.22, 0.24, fp_gold),
]

# 6) Iconic 3,143m stainless-steel summit pyramid on stepped granite pedestal (north-left focal point)
fp_pyramid = [
    add_box("FP3143Base1", (-12.5, 0.55, -13.2), (4.6, 1.1, 4.6), fp_granite),
    add_box("FP3143Base2", (-12.5, 1.45, -13.2), (3.1, 0.75, 3.1), fp_granite),
    loft_rings("FP3143Pyramid", [
        [(-13.8, 1.82, -14.0), (-11.2, 1.82, -14.0), (-12.5, 1.82, -11.8)],
        [(-12.6, 6.2, -13.3), (-12.4, 6.2, -13.3), (-12.5, 6.2, -13.1)],
    ], [fp_steel], close_caps=True),
]

fp_landmark = [fp_peak_base, *fp_under_building, *fp_balustrades, *fp_temple, *fp_flag, *fp_pyramid]
fp_landmark_sha = export("fansipan-summit-landmark", fp_landmark)

# 7) Dramatic Hoang Lien Son alpine ridges + Sea of White Clouds below (clear blue sky above!)
def hoang_lien_height(x, z):
    # Deep cloud-filled gorge in the center; jagged dramatic ridges rise on the right, left, and far horizon
    ridge_r = max(0.0, math.exp(-((x - 58.0) / 30.0) ** 2)) * (26.0 + 10.0 * math.sin(z * 0.055)) * (1.0 if z < 20 else max(0.0, 1.0 - (z - 20) / 30))
    ridge_l = max(0.0, math.exp(-((x + 68.0) / 34.0) ** 2)) * (22.0 + 9.0 * math.cos(z * 0.048)) * (1.0 if z < 16 else max(0.0, 1.0 - (z - 16) / 30))
    far_peaks = max(0.0, math.exp(-((z + 132.0) / 32.0) ** 2)) * (32.0 + 14.0 * math.sin(x * 0.036 + 0.9) * math.cos(x * 0.019))
    jag = noise2(x * 0.36 + 2.0, z * 0.36 - 1.5) * 6.0
    y = -28.0 + ridge_r + ridge_l + far_peaks + jag
    if z > 16.0:
        y = min(y, -20.0 + noise2(x * 0.25, z * 0.25) * 2.5)
    if abs(x) < 28 and abs(z) < 24:
        y = min(y, -18.0)
    return y

xs = evenly(-180, 180, 50)
zs = evenly(-175, 95, 44)
hl_verts = [(x, hoang_lien_height(x, z), z) for z in zs for x in xs]
w = len(xs)
hl_faces = [(j * w + i, (j + 1) * w + i, (j + 1) * w + i + 1, j * w + i + 1) for j in range(len(zs) - 1) for i in range(w - 1)]
fp_peaks = set_smooth(make_mesh(
    "HoangLienRangeUnified", hl_verts, hl_faces, [fp_emerald, fp_emerald_sun, fp_rock_dark, fp_ridge_far],
    mat_fn=lambda _idx, c, n: 3 if c[2] < -95 else (2 if abs(n.z) < 0.52 else (1 if n.x > 0.25 else 0)),
))

# Billowy sculpted Sea of White Clouds (Biển Mây Fansipan) filling the valley below the summit (1 draw call!)
bm_clouds = bmesh.new()
for idx_c in range(95):
    cx = math.sin(idx_c * 19.31 + 0.5) * 145.0
    cz = -145.0 + (idx_c / 95.0) * 175.0 + math.cos(idx_c * 43.17) * 8.0
    # Keep clouds below the summit deck (-14m .. -10m) filling the gorge
    if abs(cx) < 24.0 and abs(cz) < 18.0:
        continue
    cy = -14.5 + math.sin(idx_c * 2.7) * 2.4
    rx = 16.0 + (idx_c % 5) * 4.5
    ry = 3.2 + (idx_c % 3) * 1.1
    rz = 13.0 + (idx_c % 4) * 3.8
    ret = bmesh.ops.create_icosphere(
        bm_clouds, subdivisions=2, radius=1.0,
        matrix=Matrix.Translation(to_b((cx, cy, cz))) @ Matrix.Diagonal((rx, rz, ry, 1.0)),
    )
    for v in ret["verts"]:
        for f in v.link_faces:
            f.material_index = 0 if f.normal.z > 0.25 else 1
            f.smooth = True
cloud_mesh = bpy.data.meshes.new("FansipanCloudSea")
bm_clouds.to_mesh(cloud_mesh)
bm_clouds.free()
cloud_obj = bpy.data.objects.new("FansipanCloudSea", cloud_mesh)
bpy.context.collection.objects.link(cloud_obj)
cloud_obj.data.materials.append(fp_cloud_w)
cloud_obj.data.materials.append(fp_cloud_s)
fp_peaks_sha = export("hoang-lien-peaks", [fp_peaks, cloud_obj])

# ==============================================================================
# 5. CAI RANG FLOATING MARKET (Unified curved wooden sampans + contoured riverbanks)
# ==============================================================================
cr_hull = material("SampanHullWood", (0.42, 0.25, 0.14), roughness=0.80)
cr_trim = material("SampanBowTeal", (0.14, 0.50, 0.58), roughness=0.65)
cr_eye_w = material("SampanEyeWhite", (0.96, 0.96, 0.94), roughness=0.50)
cr_eye_b = material("SampanEyePupil", (0.06, 0.06, 0.08), roughness=0.40)
cr_canopy = material("SampanCanopyBlue", (0.20, 0.44, 0.66), roughness=0.72)
cr_bamboo = material("CayBeoBamboo", (0.68, 0.58, 0.30), roughness=0.82)
cr_melon = material("WatermelonGreen", (0.16, 0.52, 0.20), roughness=0.65)
cr_pine = material("PineappleGold", (0.90, 0.68, 0.14), roughness=0.65)
cr_pumpkin = material("PumpkinOrange", (0.88, 0.40, 0.12), roughness=0.65)

# Unified curved Mekong ghe bầu hull (lofted bow-to-stern cross-sections, zero disjoint boxes!)
sampan_stations = [
    (-4.8, 0.25, 1.35, 0.45),
    (-3.2, 1.15, 1.05, 0.20),
    (-1.0, 1.35, 0.95, 0.15),
    (1.4,  1.30, 1.00, 0.18),
    (3.4,  0.95, 1.15, 0.30),
    (5.2,  0.18, 1.50, 0.65),
]
sampan_rings = []
for sz, sw, sy_top, sy_bot in sampan_stations:
    sampan_rings.append([
        (-sw, sy_top, sz), (-sw * 0.72, sy_bot, sz), (0, sy_bot - 0.18, sz),
        (sw * 0.72, sy_bot, sz), (sw, sy_top, sz), (0, sy_top - 0.12, sz),
    ])
sampan_hull = loft_rings(
    "SampanHullUnified", sampan_rings, [cr_hull, cr_trim], close_caps=True,
    mat_fn=lambda _idx, c, _n: 1 if c[2] > 2.4 else 0,
)
sampan_parts = [
    sampan_hull,
    add_sphere("BoatEyeWL", (-0.65, 1.12, 3.85), (0.16, 0.18, 0.28), cr_eye_w, subdiv=1),
    add_sphere("BoatEyeWR", (0.65, 1.12, 3.85), (0.16, 0.18, 0.28), cr_eye_w, subdiv=1),
    add_sphere("BoatEyeBL", (-0.73, 1.12, 3.92), (0.08, 0.09, 0.12), cr_eye_b, subdiv=1),
    add_sphere("BoatEyeBR", (0.73, 1.12, 3.92), (0.08, 0.09, 0.12), cr_eye_b, subdiv=1),
    add_cyl("SampanCanopy", (0, 1.45, -1.2), 1.25, 3.3, cr_canopy, verts=10, rot=(math.pi / 2, 0, 0)),
    add_cyl("CayBeoPole", (0, 3.3, 2.3), 0.07, 4.9, cr_bamboo, verts=6, rot=(0.10, 0, 0)),
    add_box("CayBeoCross", (0, 5.0, 2.55), (1.7, 0.07, 0.07), cr_bamboo),
    add_sphere("FruitMelon", (-0.62, 4.72, 2.55), (0.34, 0.40, 0.34), cr_melon, subdiv=1),
    add_sphere("FruitPine", (0.04, 4.82, 2.55), (0.26, 0.36, 0.26), cr_pine, subdiv=1),
    add_sphere("FruitPumpkin", (0.64, 4.72, 2.55), (0.32, 0.28, 0.32), cr_pumpkin, subdiv=1),
]
sampan_sha = export("cai-rang-sampan", sampan_parts)

mk_mud = material("MekongBank", (0.34, 0.29, 0.20), roughness=0.92)
mk_bush = material("MekongMangrove", (0.15, 0.38, 0.16), roughness=0.88)
mk_bush2 = material("MekongNipa", (0.24, 0.48, 0.18), roughness=0.88)
mk_stilt = material("StiltHouseWood", (0.48, 0.35, 0.22), roughness=0.85)
mk_tin = material("StiltRoofTin", (0.56, 0.30, 0.22), roughness=0.65)
bank_terrain = set_smooth(make_ridge_terrain("MekongBankTerrain", 60, 22, 4.8, 16, 8, [mk_mud, mk_mud, mk_bush, mk_bush2], seed=7.2))
bank_sha = export("mekong-riverbank", [bank_terrain])

# ==============================================================================
# 6. HOI AN LANTERNS (Chùa Cầu + glowing lanterns/hoa đăng + 4-corner Old Town skyline)
# ==============================================================================
ha_yellow = material("HoiAnOchreYellow", (0.85, 0.64, 0.24), roughness=0.82)
ha_wood = material("HoiAnDarkWood", (0.28, 0.16, 0.10), roughness=0.80)
ha_roof = material("HoiAnTerracotta", (0.44, 0.24, 0.18), roughness=0.86)
ha_stone = material("HoiAnBridgeStone", (0.50, 0.47, 0.42), roughness=0.90)
ha_glow_red = material("LanternRedGlow", (0.95, 0.22, 0.18), roughness=0.4, emission=(1.0, 0.28, 0.18), emission_strength=2.2)
ha_glow_gold = material("LanternGoldGlow", (0.98, 0.78, 0.22), roughness=0.4, emission=(1.0, 0.80, 0.24), emission_strength=2.2)
ha_glow_pink = material("LanternPinkGlow", (0.96, 0.36, 0.66), roughness=0.4, emission=(1.0, 0.38, 0.68), emission_strength=2.0)
ha_glow_teal = material("LanternTealGlow", (0.22, 0.84, 0.78), roughness=0.4, emission=(0.24, 0.88, 0.82), emission_strength=2.0)
ha_win_glow = material("HoiAnWarmWindow", (0.98, 0.76, 0.36), roughness=0.3, emission=(1.0, 0.74, 0.32), emission_strength=1.8)

# Authentic gabled Chùa Cầu (Japanese Covered Bridge)
chua_cau = [
    add_box("CCPierL", (-6.0, 0.5, 0), (3.4, 3.2, 4.4), ha_stone),
    add_box("CCPierR", (6.0, 0.5, 0), (3.4, 3.2, 4.4), ha_stone),
    add_box("CCDeck", (0, 2.2, 0), (15.6, 0.7, 4.2), ha_stone),
    add_box("CCGallery", (0, 4.0, 0), (14.4, 2.8, 3.8), ha_wood),
    add_box("CCInnerGlow", (0, 3.8, 0), (11.6, 1.4, 3.92), ha_win_glow),
    loft_rings("CCRoofMain", [
        [(-8.2, 5.4, -2.5), (8.2, 5.4, -2.5), (8.2, 5.4, 2.5), (-8.2, 5.4, 2.5)],
        [(-7.4, 7.6, -0.2), (7.4, 7.6, -0.2), (7.4, 7.6, 0.2), (-7.4, 7.6, 0.2)],
    ], [ha_roof], close_caps=True),
    add_sphere("CCLanternL", (-5.2, 4.2, 2.1), (0.42, 0.52, 0.42), ha_glow_red, subdiv=1),
    add_sphere("CCLanternR", (5.2, 4.2, 2.1), (0.42, 0.52, 0.42), ha_glow_gold, subdiv=1),
]
chua_cau_sha = export("hoi-an-chua-cau", chua_cau)

lantern_mats = [ha_glow_red, ha_glow_gold, ha_glow_pink, ha_glow_teal]
lantern_parts = []
for row_i, z in enumerate((-11.0, -4.5, 2.5, 9.5)):
    for i in range(9):
        x = -16.0 + i * 4.0
        sag = 0.75 * math.sin(math.pi * i / 8)
        m = lantern_mats[(i + row_i) % len(lantern_mats)]
        lantern_parts.append(add_sphere(f"SilkLantern_{row_i}_{i}", (x, 5.8 - sag, z), (0.44, 0.54, 0.44), m, subdiv=1))
for i, (hx, hz) in enumerate([
    (-17, 23), (-10, 26), (-4, 29), (3, 27), (11, 25), (18, 28),
    (-22, 18), (22, 19), (-14, 33), (6, 35), (16, 32), (-6, 22),
]):
    lantern_parts.append(add_sphere(f"HoaDang_{i}", (hx, -0.75, hz), (0.42, 0.22, 0.42), lantern_mats[i % len(lantern_mats)], subdiv=1))
lantern_row_sha = export("hoi-an-lantern-row", lantern_parts)

# Authentic gabled two-story Hoi An yellow shophouse row (no pyramid roofs!)
ha_bank = [add_box("HABankQuay", (0, -0.2, 0), (54, 2.2, 14), ha_stone)]
for i in range(7):
    hx = -21 + i * 7.0
    h_var = 6.0 + (i % 2) * 1.3
    ha_bank.extend([
        add_box(f"HAShop{i}", (hx, h_var / 2 + 0.8, -1.5), (6.4, h_var, 7.0), ha_yellow),
        add_box(f"HAShopWin1_{i}", (hx - 1.5, 2.6, 2.08), (1.4, 1.5, 0.14), ha_win_glow),
        add_box(f"HAShopWin2_{i}", (hx + 1.5, 2.6, 2.08), (1.4, 1.5, 0.14), ha_win_glow),
        add_box(f"HAShopBalc_{i}", (hx, 4.7, 2.15), (4.6, 1.0, 0.38), ha_wood),
        loft_rings(f"HAShopRoof{i}", [
            [(hx - 3.5, h_var + 0.8, -5.4), (hx + 3.5, h_var + 0.8, -5.4), (hx + 3.5, h_var + 0.8, 2.4), (hx - 3.5, h_var + 0.8, 2.4)],
            [(hx - 3.4, h_var + 2.9, -1.7), (hx + 3.4, h_var + 2.9, -1.7), (hx + 3.4, h_var + 2.9, -1.3), (hx - 3.4, h_var + 2.9, -1.3)],
        ], [ha_roof], close_caps=True),
        add_sphere(f"HAShopLantern{i}", (hx, 4.0, 2.7), (0.46, 0.54, 0.46), lantern_mats[i % len(lantern_mats)], subdiv=1),
    ])
ha_bank_sha = export("hoi-an-riverbank", ha_bank)

# ==============================================================================
# WRITE SHARED TERRAIN & CHECKSUM DATA
# ==============================================================================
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
data += f"export const wave1LandmarkChecksums = {json.dumps({\
    'cam-ranh-sub-hull': cam_sub_sha,\
    'ha-long-karst': karst_sha,\
    'ha-long-junk': junk_sha,\
    'golden-bridge-arch': gb_arch_sha,\
    'bana-mountain-vista': bana_sha,\
    'fansipan-summit-landmark': fp_landmark_sha,\
    'hoang-lien-peaks': fp_peaks_sha,\
    'cai-rang-sampan': sampan_sha,\
    'mekong-riverbank': bank_sha,\
    'hoi-an-chua-cau': chua_cau_sha,\
    'hoi-an-lantern-row': lantern_row_sha,\
    'hoi-an-riverbank': ha_bank_sha,\
}, indent=2)} as const;\n"
DATA.write_text(data, encoding="utf-8")
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE), compress=True)
print("Unified Wave 1 bmesh landmarks & valleys exported:", SOURCE)
