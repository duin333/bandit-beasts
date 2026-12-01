"""Bake Wave 2 uniquely Vietnamese architectural landmarks (not available in Polyfork) with Blender bmesh.

All exported GLBs enforce min_y == 0.0 (ground-level origin) and emit SHA-256 checksums
into packages/shared/src/maps/wave2-terrain-data.ts for automated validator verification.
"""
import hashlib
import math
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "apps/web/public/assets/props/vietnam-terrain"
SOURCE = ROOT / "docs/reviews/bigupdate/wave2-terrain.blend"
DATA = ROOT / "packages/shared/src/maps/wave2-terrain-data.ts"
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0

MAT_CACHE = {}


def material(name, rgb, roughness=0.82, metallic=0.0, emission=None, emission_strength=0.0):
    key = (name, rgb, roughness, metallic, emission, emission_strength)
    if key in MAT_CACHE:
        return MAT_CACHE[key]
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1.0)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    MAT_CACHE[key] = m
    return m


def to_b(p):
    """Game space (X, Y-up, Z) -> Blender space (X, -Z, Y)."""
    return (p[0], -p[2], p[1])


def add_box(name, center, size, mat, rot_y=0.0, rot_x=0.0):
    """Create a box in game-space coordinates (center=[x,y,z], size=[w,h,d])."""
    cx, cy, cz = center
    sx, sy, sz = size
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=to_b((cx, cy, cz)))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sz, sy)
    obj.rotation_euler = (rot_x, 0.0, rot_y)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def add_cyl(name, center, radius, depth, mat, verts=20, axis="Y", rot_x=0.0):
    """Create a cylinder in game space along axis 'Y' (vertical) or 'Z' (horizontal)."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=to_b(center))
    obj = bpy.context.active_object
    obj.name = name
    if axis == "Z":
        obj.rotation_euler = (math.pi / 2 + rot_x, 0.0, 0.0)
    elif axis == "X":
        obj.rotation_euler = (0.0, math.pi / 2, 0.0)
    else:
        obj.rotation_euler = (rot_x, 0.0, 0.0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.materials.append(mat)
    return obj


def export_group(filename, objs):
    """Normalize min_y to 0.0 (game Y == Blender Z) and export selected objects as GLB."""
    min_z = min(min((o.matrix_world @ Vector(c)).z for c in o.bound_box) for o in objs)
    if abs(min_z) > 1e-5:
        for o in objs:
            o.location.z -= min_z
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    out_path = OUT / filename
    bpy.ops.export_scene.gltf(
        filepath=str(out_path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    sha = hashlib.sha256(out_path.read_bytes()).hexdigest()
    # Compute final game-space bounds (X, Y=Blender Z, Z=-Blender Y)
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    xs = [p.x for p in pts]
    ys = [p.z for p in pts]
    zs = [-p.y for p in pts]
    print(
        f"EXPORTED {filename}: size=({max(xs)-min(xs):.2f}, {max(ys)-min(ys):.2f}, {max(zs)-min(zs):.2f}) "
        f"min_y={min(ys):.4f} sha256={sha[:12]}..."
    )
    return sha


def build_ben_thanh_facade():
    ochre = material("BT_Ochre", (0.88, 0.72, 0.34), roughness=0.84)
    cream = material("BT_Cream", (0.95, 0.90, 0.76), roughness=0.80)
    roof = material("BT_Roof", (0.68, 0.24, 0.14), roughness=0.78)
    trim = material("BT_Trim", (0.48, 0.22, 0.12), roughness=0.82)
    clock_face = material("BT_Clock", (0.97, 0.96, 0.92), roughness=0.4, emission=(1.0, 0.96, 0.85), emission_strength=0.4)
    dark = material("BT_Dark", (0.14, 0.12, 0.12), roughness=0.6)
    objs = []
    # Main 3-bay colonial facade wings (left & right of central arch)
    objs.append(add_box("bt_wing_l", (-5.0, 3.0, 0.0), (4.4, 6.0, 2.2), ochre))
    objs.append(add_box("bt_wing_r", (5.0, 3.0, 0.0), (4.4, 6.0, 2.2), ochre))
    # Central arch piers + top lintel (open 5.6m archway)
    objs.append(add_box("bt_pier_l", (-3.1, 3.2, 0.0), (1.0, 6.4, 2.6), cream))
    objs.append(add_box("bt_pier_r", (3.1, 3.2, 0.0), (1.0, 6.4, 2.6), cream))
    objs.append(add_box("bt_lintel", (0.0, 6.1, 0.0), (14.4, 1.4, 2.6), ochre))
    objs.append(add_box("bt_cornice", (0.0, 6.95, 0.0), (15.0, 0.45, 3.0), cream))
    # Wing pitched terracotta roofs
    objs.append(add_box("bt_roof_l", (-5.1, 7.6, 0.0), (4.8, 1.2, 3.2), roof))
    objs.append(add_box("bt_roof_r", (5.1, 7.6, 0.0), (4.8, 1.2, 3.2), roof))
    # Iconic central clock tower shaft + roof + finial
    objs.append(add_box("bt_tower", (0.0, 9.2, 0.0), (4.6, 4.4, 2.8), ochre))
    objs.append(add_box("bt_tower_trim", (0.0, 11.4, 0.0), (5.0, 0.4, 3.2), cream))
    objs.append(add_box("bt_tower_roof", (0.0, 12.4, 0.0), (4.4, 1.7, 3.0), roof))
    objs.append(add_cyl("bt_finial", (0.0, 13.8, 0.0), 0.22, 1.3, trim, verts=12))
    # Round Ben Thanh clock face on both +Z and -Z faces + colonial arched shutters & crimson signboard
    shutter = material("BT_Shutter", (0.14, 0.36, 0.24), roughness=0.72)
    gold = material("BT_Gold", (0.94, 0.76, 0.22), roughness=0.35, metallic=0.55)
    for wx in (-6.2, -3.9, 3.9, 6.2):
        for sz in (1.14, -1.14):
            objs.append(add_box(f"bt_win_{wx}_{sz}", (wx, 3.4, sz), (1.1, 2.2, 0.14), shutter))
            objs.append(add_box(f"bt_sil_{wx}_{sz}", (wx, 2.25, sz), (1.28, 0.18, 0.22), cream))
    for sz in (1.36, -1.36):
        objs.append(add_box(f"bt_banner_{sz}", (0.0, 6.1, sz), (7.2, 0.9, 0.12), roof))
        objs.append(add_box(f"bt_banner_g_{sz}", (0.0, 6.1, sz + (0.08 if sz > 0 else -0.08)), (6.0, 0.28, 0.08), gold))
    for sz in (1.42, -1.42):
        objs.append(add_cyl(f"bt_clock_rim_{sz}", (0.0, 9.3, sz - (0.04 if sz > 0 else -0.04)), 1.48, 0.12, gold, verts=24, axis="Z"))
        objs.append(add_cyl(f"bt_clock_{sz}", (0.0, 9.3, sz), 1.35, 0.14, clock_face, verts=24, axis="Z"))
        objs.append(add_box(f"bt_hand_h_{sz}", (0.0, 9.55, sz + (0.09 if sz > 0 else -0.09)), (0.14, 0.68, 0.06), dark))
        objs.append(add_box(f"bt_hand_m_{sz}", (0.35, 9.3, sz + (0.09 if sz > 0 else -0.09)), (0.82, 0.11, 0.06), dark))
    return export_group("ben-thanh-gate-facade.glb", objs)


def build_hanoi_station_facade():
    ochre = material("HN_Ochre", (0.90, 0.80, 0.56), roughness=0.84)
    cream = material("HN_Cream", (0.96, 0.93, 0.84), roughness=0.78)
    crimson = material("HN_Crimson", (0.72, 0.16, 0.14), roughness=0.72)
    gold = material("HN_Gold", (0.95, 0.78, 0.20), roughness=0.45, metallic=0.35, emission=(0.95, 0.78, 0.20), emission_strength=0.25)
    steel = material("HN_Steel", (0.30, 0.34, 0.40), roughness=0.55, metallic=0.5)
    clock = material("HN_Clock", (0.98, 0.98, 0.95), roughness=0.4, emission=(1.0, 0.96, 0.88), emission_strength=0.35)
    objs = []
    # Side colonial wings
    objs.append(add_box("hn_wing_l", (-6.2, 3.4, 0.0), (4.6, 6.8, 2.2), ochre))
    objs.append(add_box("hn_wing_r", (6.2, 3.4, 0.0), (4.6, 6.8, 2.2), ochre))
    # Central arched portal columns
    objs.append(add_box("hn_col_l", (-3.5, 3.8, 0.0), (1.1, 7.6, 2.6), cream))
    objs.append(add_box("hn_col_r", (3.5, 3.8, 0.0), (1.1, 7.6, 2.6), cream))
    # Upper cornice + iconic red "GA HA NOI" header signboard
    objs.append(add_box("hn_header", (0.0, 7.4, 0.0), (17.2, 1.5, 2.6), ochre))
    objs.append(add_box("hn_sign_bg", (0.0, 8.6, 0.0), (9.6, 1.35, 2.8), crimson))
    objs.append(add_box("hn_sign_bar", (0.0, 8.6, 1.44), (8.2, 0.36, 0.12), gold))
    objs.append(add_box("hn_sign_bar_b", (0.0, 8.6, -1.44), (8.2, 0.36, 0.12), gold))
    # Arched steel roof crown + colonial windows + station clock
    shutter = material("HN_Shutter", (0.18, 0.34, 0.24), roughness=0.72)
    for wx in (-7.4, -5.0, 5.0, 7.4):
        for wy in (2.3, 5.0):
            objs.append(add_box(f"hn_win_{wx}_{wy}", (wx, wy, 1.16), (1.1, 1.6, 0.14), shutter))
            objs.append(add_box(f"hn_sil_{wx}_{wy}", (wx, wy - 0.85, 1.18), (1.3, 0.16, 0.20), cream))
    objs.append(add_box("hn_crown", (0.0, 10.1, 0.0), (12.0, 1.6, 2.8), steel))
    objs.append(add_cyl("hn_clock_f", (0.0, 10.1, 1.46), 0.95, 0.14, clock, verts=20, axis="Z"))
    objs.append(add_cyl("hn_clock_b", (0.0, 10.1, -1.46), 0.95, 0.14, clock, verts=20, axis="Z"))
    return export_group("hanoi-station-facade.glb", objs)


def build_hue_imperial_cannon():
    bronze = material("Hue_Bronze", (0.36, 0.44, 0.34), roughness=0.42, metallic=0.72)
    gold = material("Hue_Gold", (0.86, 0.68, 0.22), roughness=0.35, metallic=0.80)
    lacquer = material("Hue_Lacquer", (0.64, 0.11, 0.10), roughness=0.55)
    iron = material("Hue_Iron", (0.20, 0.20, 0.22), roughness=0.5, metallic=0.65)
    objs = []
    # Vermilion wooden carriage cheeks + axle
    objs.append(add_box("hue_cheek_l", (-0.52, 0.62, -0.15), (0.22, 0.72, 2.4), lacquer))
    objs.append(add_box("hue_cheek_r", (0.52, 0.62, -0.15), (0.22, 0.72, 2.4), lacquer))
    objs.append(add_box("hue_base", (0.0, 0.40, -0.15), (1.15, 0.24, 2.2), lacquer))
    # 4 iron-rimmed wheels
    for sx in (-0.72, 0.72):
        for sz in (-0.85, 0.65):
            objs.append(add_cyl(f"hue_w_{sx}_{sz}", (sx, 0.42, sz), 0.42, 0.18, iron, verts=16, axis="X"))
            objs.append(add_cyl(f"hue_hub_{sx}_{sz}", (sx, 0.42, sz), 0.16, 0.22, gold, verts=12, axis="X"))
    # Tapered bronze barrel angled slightly upward (+12 deg)
    objs.append(add_cyl("hue_barrel", (0.0, 1.18, 0.20), 0.34, 3.1, bronze, verts=20, axis="Z", rot_x=-0.18))
    # Decorative imperial bronze rings + muzzle rim
    for dz, r in ((-1.15, 0.40), (-0.35, 0.38), (0.55, 0.37), (1.45, 0.41)):
        objs.append(add_cyl(f"hue_ring_{dz}", (0.0, 1.18 + dz * 0.18, 0.20 + dz), r, 0.14, gold, verts=20, axis="Z", rot_x=-0.18))
    return export_group("hue-imperial-cannon.glb", objs)


def build_landmark81_spire():
    glass = material("L81_Glass", (0.46, 0.72, 0.88), roughness=0.18, metallic=0.35)
    frame = material("L81_Frame", (0.78, 0.86, 0.94), roughness=0.35, metallic=0.55)
    glow = material("L81_Glow", (0.35, 0.84, 1.0), roughness=0.2, emission=(0.35, 0.84, 1.0), emission_strength=1.2)
    objs = []
    # Iconic 5x5 bundled-tube stepped heights inspired by Landmark 81
    heights = [
        [18, 24, 30, 22, 16],
        [25, 36, 44, 34, 24],
        [32, 46, 56, 42, 30],
        [22, 34, 40, 32, 20],
        [16, 22, 28, 20, 14],
    ]
    step = 2.6
    for ix in range(5):
        for iz in range(5):
            h = heights[ix][iz]
            x = (ix - 2) * step
            z = (iz - 2) * step
            objs.append(add_box(f"l81_t_{ix}_{iz}", (x, h * 0.5, z), (2.42, h, 2.42), glass))
            objs.append(add_box(f"l81_cap_{ix}_{iz}", (x, h + 0.15, z), (2.46, 0.3, 2.46), glow if h >= 36 else frame))
    # Central spire needle
    objs.append(add_cyl("l81_needle", (0.0, 59.5, 0.0), 0.18, 7.0, glow, verts=12))
    return export_group("landmark81-spire.glb", objs)


def build_my_dinh_pitch_lines():
    """Crisp white indoor pitch lines (center circle, halfway line, penalty boxes) + overhead steel stadium trusses."""
    white = material("MD_Line", (0.96, 0.98, 0.96), roughness=0.5, emission=(0.95, 0.98, 0.95), emission_strength=0.18)
    truss = material("MD_Truss", (0.82, 0.86, 0.92), roughness=0.45, metallic=0.45)
    lamp = material("MD_Lamp", (1.0, 0.97, 0.86), roughness=0.2, emission=(1.0, 0.96, 0.82), emission_strength=1.4)
    objs = []
    # Touchlines & goal lines (42m x 24m pitch)
    objs.append(add_box("md_line_n", (0.0, 0.03, -12.0), (42.0, 0.04, 0.22), white))
    objs.append(add_box("md_line_s", (0.0, 0.03, 12.0), (42.0, 0.04, 0.22), white))
    objs.append(add_box("md_line_w", (-21.0, 0.03, 0.0), (0.22, 0.04, 24.2), white))
    objs.append(add_box("md_line_e", (21.0, 0.03, 0.0), (0.22, 0.04, 24.2), white))
    # Halfway line + center circle ring (16 segments, radius 4.5m)
    objs.append(add_box("md_half", (0.0, 0.03, 0.0), (0.22, 0.04, 24.0), white))
    segs = 20
    r = 4.5
    for i in range(segs):
        a0 = i * math.tau / segs
        a1 = (i + 1) * math.tau / segs
        mx = r * (math.cos(a0) + math.cos(a1)) * 0.5
        mz = r * (math.sin(a0) + math.sin(a1)) * 0.5
        seg_len = 2 * r * math.sin(math.pi / segs) + 0.06
        objs.append(add_box(f"md_cc_{i}", (mx, 0.03, mz), (seg_len, 0.04, 0.20), white, rot_y=-(a0 + a1) * 0.5 + math.pi / 2))
    # Penalty boxes (West & East)
    for sx in (-1, 1):
        objs.append(add_box(f"md_pb_v_{sx}", (sx * 15.0, 0.03, 0.0), (0.22, 0.04, 13.0), white))
        objs.append(add_box(f"md_pb_n_{sx}", (sx * 18.0, 0.03, -6.5), (6.0, 0.04, 0.22), white))
        objs.append(add_box(f"md_pb_s_{sx}", (sx * 18.0, 0.03, 6.5), (6.0, 0.04, 0.22), white))
    return export_group("my-dinh-pitch-lines.glb", objs)


def build_my_dinh_arch_canopy():
    """Real My Dinh National Stadium: curved elliptical outer bowl wall + North sweeping arch canopy + 180m Hanoi stadium plaza."""
    white = material("MD_Arch", (0.94, 0.96, 0.98), roughness=0.38, metallic=0.30)
    steel = material("MD_Rib", (0.68, 0.74, 0.82), roughness=0.45, metallic=0.55)
    bowl = material("MD_Bowl", (0.76, 0.80, 0.85), roughness=0.72)
    fin = material("MD_Fin", (0.34, 0.42, 0.54), roughness=0.55, metallic=0.35)
    lamp = material("MD_ArchLamp", (1.0, 0.96, 0.84), roughness=0.2, emission=(1.0, 0.95, 0.80), emission_strength=1.4)
    grass = material("MD_Park", (0.20, 0.34, 0.22), roughness=0.92)
    plaza = material("MD_Plaza", (0.44, 0.47, 0.50), roughness=0.86)
    road = material("MD_Road", (0.18, 0.20, 0.23), roughness=0.88)
    objs = []
    # Grounded 180x180m Hanoi stadium park, concrete plaza & perimeter road (y = 0 in GLB -> placed at p[1] = -0.45)
    objs.append(add_box("md_park", (0.0, 0.05, 0.0), (190.0, 0.1, 190.0), grass))
    objs.append(add_cyl("md_plaza_oval", (0.0, 0.12, 0.0), 42.0, 0.12, plaza, verts=32))
    objs.append(add_box("md_road_n", (0.0, 0.15, -42.0), (190.0, 0.08, 12.0), road))
    objs.append(add_box("md_road_s", (0.0, 0.15, 42.0), (190.0, 0.08, 12.0), road))
    # Curved elliptical stadium outer bowl wall (wrapping North, East, West + low curved South rim!)
    rx, rz = 29.5, 22.8
    segs = 32
    for i in range(segs):
        a0 = i * math.tau / segs
        a1 = (i + 1) * math.tau / segs
        am = (a0 + a1) * 0.5
        mx, mz = rx * math.cos(am), rz * math.sin(am)
        seg_len = math.hypot(rx * (math.cos(a1) - math.cos(a0)), rz * (math.sin(a1) - math.sin(a0))) + 0.35
        yaw = -math.atan2(rz * math.cos(am), -rx * math.sin(am))
        # Tall curved outer bowl on North/East/West (h = 7.8m), low rim on South (z > 13) so gameplay camera is never blocked
        h = 3.0 if mz > 13.0 else 7.8
        objs.append(add_box(f"md_bowl_{i}", (mx, h * 0.5 + 0.15, mz), (seg_len, h, 1.4), bowl, rot_y=yaw))
        objs.append(add_box(f"md_fin_{i}", (mx * 1.03, h * 0.5 + 0.15, mz * 1.03), (0.45, h + 0.6, 1.8), fin, rot_y=yaw))
    # Sweeping curved white steel arch canopy over North Stand A (z = -17.2)
    side = -1
    z_outer = side * 19.6
    z_inner = side * 14.4
    z_mid = (z_outer + z_inner) * 0.5
    for x in (-16.0, -8.0, 0.0, 8.0, 16.0):
        objs.append(add_box(f"md_col_{x}", (x, 5.5, z_outer), (0.65, 10.6, 0.75), steel))
    arc_segs = 11
    for i in range(arc_segs):
        u = (i / (arc_segs - 1)) * 2.0 - 1.0
        x = u * 18.0
        arch_y = 12.8 - 2.8 * (u * u)
        tilt = side * 0.14
        objs.append(add_box(f"md_roof_{i}", (x, arch_y, z_mid), (3.85, 0.42, 6.4), white, rot_x=tilt))
        objs.append(add_box(f"md_rib_{i}", (x, arch_y + 0.55, z_mid), (0.35, 0.65, 6.8), steel, rot_x=tilt))
        if i % 2 == 1:
            objs.append(add_box(f"md_lmp_{i}", (x, arch_y - 0.30, z_inner + side * 0.4), (2.4, 0.16, 0.35), lamp))
    return export_group("my-dinh-arch-canopy.glb", objs)


def build_hue_mountains():
    """Grounded Dai Noi Hue on LAND: 190m royal green parkland + narrow rectangular Ho Thai Dich moat + stone bridges + Ngu Binh hills."""
    grass = material("Hue_Grass", (0.30, 0.46, 0.24), roughness=0.92)
    moat = material("Hue_MoatWater", (0.18, 0.45, 0.46), roughness=0.22, metallic=0.10)
    stone = material("Hue_MoatStone", (0.66, 0.60, 0.50), roughness=0.86)
    brick = material("Hue_CitadelWall", (0.58, 0.22, 0.18), roughness=0.84)
    hill1 = material("Hue_Hill1", (0.26, 0.44, 0.28), roughness=0.92)
    hill2 = material("Hue_Hill2", (0.20, 0.36, 0.25), roughness=0.92)
    objs = []
    # Expansive grassy land surround (NO ocean!)
    objs.append(add_box("hue_land", (0.0, 0.05, 0.0), (200.0, 0.1, 200.0), grass))
    # Narrow rectangular Ho Thai Dich moat canal wrapping outside the 48x38m courtyard
    objs.append(add_box("hue_moat_n", (0.0, 0.14, -25.5), (68.0, 0.12, 9.0), moat))
    objs.append(add_box("hue_moat_s", (0.0, 0.14, 25.5), (68.0, 0.12, 9.0), moat))
    objs.append(add_box("hue_moat_w", (-29.5, 0.14, 0.0), (9.0, 0.12, 46.0), moat))
    objs.append(add_box("hue_moat_e", (29.5, 0.14, 0.0), (9.0, 0.12, 46.0), moat))
    # Stone Trung Dao bridges crossing the moat on North, South, East, West
    objs.append(add_box("hue_br_n", (0.0, 0.28, -25.5), (6.5, 0.28, 10.5), stone))
    objs.append(add_box("hue_br_s", (0.0, 0.28, 25.5), (6.5, 0.28, 10.5), stone))
    objs.append(add_box("hue_br_w", (-29.5, 0.28, 0.0), (10.5, 0.28, 6.0), stone))
    objs.append(add_box("hue_br_e", (29.5, 0.28, 0.0), (10.5, 0.28, 6.0), stone))
    # Outer Hoang Thanh low brick perimeter wall beyond the moat
    objs.append(add_box("hue_outer_n", (0.0, 1.3, -32.0), (74.0, 2.4, 1.2), brick))
    # Natural rolling Ngu Binh mountain range on land in the background
    peaks = [
        (-56, -68, 32, 14, hill2), (-28, -74, 36, 18, hill1), (0, -78, 42, 17, hill2),
        (30, -74, 36, 19, hill1), (58, -66, 32, 14, hill2),
        (-74, -26, 28, 12, hill1), (74, -26, 28, 12, hill1),
    ]
    for idx, (x, z, r, sy, mat) in enumerate(peaks):
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=r * 0.72, radius2=r * 0.14, depth=sy, location=to_b((x, sy * 0.48, z)))
        obj = bpy.context.active_object
        obj.name = f"hue_mt_{idx}"
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
        obj.data.materials.append(mat)
        objs.append(obj)
    return export_group("hue-imperial-mountains.glb", objs)


def build_hanoi_urban_ground():
    """Grounded 190m Hanoi city surround around Ga Ha Noi: gravel rail corridor + Le Duan avenue + sidewalks + green parks."""
    asphalt = material("HN_Asphalt", (0.24, 0.25, 0.28), roughness=0.88)
    sidewalk = material("HN_Sidewalk", (0.64, 0.61, 0.56), roughness=0.86)
    gravel = material("HN_Gravel", (0.36, 0.34, 0.32), roughness=0.92)
    park = material("HN_Park", (0.26, 0.42, 0.24), roughness=0.92)
    stripe = material("HN_Stripe", (0.94, 0.92, 0.86), roughness=0.7)
    objs = []
    objs.append(add_box("hn_city_base", (0.0, 0.05, 0.0), (190.0, 0.1, 190.0), sidewalk))
    objs.append(add_box("hn_rail_corridor", (0.0, 0.12, 0.0), (190.0, 0.10, 24.0), gravel))
    objs.append(add_box("hn_le_duan", (0.0, 0.14, -27.0), (190.0, 0.08, 12.0), asphalt))
    objs.append(add_box("hn_south_rd", (0.0, 0.14, 28.0), (190.0, 0.08, 10.0), asphalt))
    objs.append(add_box("hn_park_n", (0.0, 0.12, -55.0), (190.0, 0.08, 36.0), park))
    for x in range(-60, 65, 10):
        objs.append(add_box(f"hn_dash_{x}", (float(x), 0.19, -27.0), (4.5, 0.04, 0.28), stripe))
    return export_group("hanoi-urban-ground.glb", objs)


def build_ben_thanh_plaza_ground():
    """Grounded 190m Saigon District 1 urban surround around Cho Ben Thanh & Quach Thi Trang Roundabout."""
    asphalt = material("BT_Asphalt", (0.24, 0.25, 0.28), roughness=0.88)
    plaza = material("BT_Plaza", (0.68, 0.64, 0.57), roughness=0.84)
    park = material("BT_Green", (0.24, 0.44, 0.24), roughness=0.92)
    stripe = material("BT_Stripe", (0.95, 0.94, 0.88), roughness=0.7)
    objs = []
    objs.append(add_box("bt_city_base", (0.0, 0.05, 0.0), (190.0, 0.1, 190.0), plaza))
    # Four radiating Saigon avenues (Le Loi, Ham Nghi, Tran Hung Dao, Le Thanh Ton)
    objs.append(add_box("bt_ave_ew", (0.0, 0.12, -29.0), (190.0, 0.08, 13.0), asphalt))
    objs.append(add_box("bt_ave_ew2", (0.0, 0.12, 29.0), (190.0, 0.08, 11.0), asphalt))
    objs.append(add_box("bt_ave_ns1", (-31.0, 0.12, 0.0), (12.0, 0.08, 190.0), asphalt))
    objs.append(add_box("bt_ave_ns2", (31.0, 0.12, 0.0), (12.0, 0.08, 190.0), asphalt))
    # Quach Thi Trang roundabout green center island in front of South Gate
    objs.append(add_cyl("bt_roundabout", (0.0, 0.18, -32.0), 7.5, 0.16, park, verts=24))
    for x in range(-60, 65, 10):
        objs.append(add_box(f"bt_dash_{x}", (float(x), 0.17, -29.0), (4.5, 0.04, 0.28), stripe))
    return export_group("ben-thanh-plaza-ground.glb", objs)


def build_ben_tre_river_ground():
    """Grounded 190m Ben Tre Mekong landscape: lush green coconut-grove riverbanks flanking a winding Mekong river canal (NOT an ocean!)."""
    land = material("BTr_Land", (0.26, 0.45, 0.22), roughness=0.92)
    bank = material("BTr_Bank", (0.48, 0.40, 0.28), roughness=0.90)
    river = material("BTr_River", (0.24, 0.48, 0.46), roughness=0.22, metallic=0.08)
    objs = []
    # Alluvial Mekong river surface base
    objs.append(add_box("btr_river", (0.0, 0.05, 0.0), (200.0, 0.1, 200.0), river))
    # Expansive lush green Ben Tre coconut island riverbanks on North, South, and far West/East
    objs.append(add_box("btr_bank_n", (0.0, 0.35, -58.0), (200.0, 0.6, 68.0), land))
    objs.append(add_box("btr_edge_n", (0.0, 0.22, -23.5), (200.0, 0.35, 3.0), bank))
    objs.append(add_box("btr_bank_s", (0.0, 0.35, 62.0), (200.0, 0.6, 64.0), land))
    objs.append(add_box("btr_edge_s", (0.0, 0.22, 29.5), (200.0, 0.35, 3.0), bank))
    objs.append(add_box("btr_isle_w", (-62.0, 0.35, 0.0), (54.0, 0.6, 46.0), land))
    objs.append(add_box("btr_isle_e", (62.0, 0.35, 0.0), (54.0, 0.6, 46.0), land))
    return export_group("ben-tre-river-ground.glb", objs)


def build_landmark81_tower_interior():
    """Inside Landmark 81 Skyview (Floors 79-81): authentic 4-sided curtain-wall windows, coffered architectural ceiling with recessed LED strips, and stepped bundled-tube corner pilasters matching real Landmark 81."""
    steel = material("L81I_Steel", (0.18, 0.25, 0.34), roughness=0.32, metallic=0.72)
    chrome = material("L81I_Chrome", (0.68, 0.78, 0.88), roughness=0.22, metallic=0.78)
    soffit = material("L81I_Soffit", (0.86, 0.90, 0.95), roughness=0.45, metallic=0.12)
    tube_glass = material("L81I_TubeBlue", (0.14, 0.34, 0.50), roughness=0.18, metallic=0.55)
    glow = material("L81I_Glow", (0.42, 0.88, 1.0), roughness=0.2, emission=(0.42, 0.88, 1.0), emission_strength=1.6)
    warm_led = material("L81I_WarmLED", (0.94, 0.97, 1.0), roughness=0.2, emission=(0.94, 0.97, 1.0), emission_strength=1.4)
    objs = []
    h = 11.5

    # 1. ALL 4 SIDES (North, South, West, East) floor-to-ceiling curtain-wall window frames!
    for y in (0.25, 3.8, 7.6, h):
        objs.append(add_box(f"l81i_hn_{y}", (0.0, y, -20.2), (46.8, 0.26, 0.36), steel))
        objs.append(add_box(f"l81i_hs_{y}", (0.0, y, 20.2), (46.8, 0.24, 0.32), steel))
        objs.append(add_box(f"l81i_hw_{y}", (-23.2, y, 0.0), (0.36, 0.26, 40.8), steel))
        objs.append(add_box(f"l81i_he_{y}", (23.2, y, 0.0), (0.36, 0.26, 40.8), steel))
    # Vertical window mullions on all 4 facades
    for x in (-23.0, -18.4, -13.8, -9.2, -4.6, 0.0, 4.6, 9.2, 13.8, 18.4, 23.0):
        mat = chrome if abs(x) % 9.2 < 0.5 else steel
        objs.append(add_box(f"l81i_vn_{x}", (x, h * 0.5, -20.2), (0.28, h, 0.40), mat))
        objs.append(add_box(f"l81i_vs_{x}", (x, h * 0.5, 20.2), (0.24, h, 0.32), mat))
    for z in (-15.0, -10.0, -5.0, 0.0, 5.0, 10.0, 15.0):
        mat = chrome if abs(z) % 10.0 < 0.5 else steel
        objs.append(add_box(f"l81i_vw_{z}", (-23.2, h * 0.5, z), (0.40, h, 0.28), mat))
        objs.append(add_box(f"l81i_ve_{z}", (23.2, h * 0.5, z), (0.40, h, 0.28), mat))

    # 2. REAL ARCHITECTURAL CEILING (Trần nhà Skyview) at y = h:
    # Wide perimeter dropped ceiling soffit ring wrapping all 4 sides (leaves clear central glass skylight for overhead gameplay camera!)
    objs.append(add_box("l81i_ceil_n", (0.0, h + 0.18, -17.8), (46.8, 0.50, 5.2), soffit))
    objs.append(add_box("l81i_ceil_s", (0.0, h + 0.18, 17.8), (46.8, 0.50, 5.2), soffit))
    objs.append(add_box("l81i_ceil_w", (-20.8, h + 0.18, 0.0), (5.2, 0.50, 30.4), soffit))
    objs.append(add_box("l81i_ceil_e", (20.8, h + 0.18, 0.0), (5.2, 0.50, 30.4), soffit))
    # Cross-spanning architectural ceiling beams (coffered sky-atrium ceiling structure)
    for x in (-11.5, 0.0, 11.5):
        objs.append(add_box(f"l81i_beam_x_{x}", (x, h + 0.12, 0.0), (0.55, 0.42, 40.4), soffit))
        objs.append(add_box(f"l81i_led_x_{x}", (x, h - 0.12, 0.0), (0.18, 0.10, 39.2), warm_led))
    for z in (-9.0, 0.0, 9.0):
        objs.append(add_box(f"l81i_beam_z_{z}", (0.0, h + 0.12, z), (46.4, 0.42, 0.55), soffit))
        objs.append(add_box(f"l81i_led_z_{z}", (0.0, h - 0.12, z), (45.2, 0.10, 0.18), warm_led))

    # 3. Landmark 81 Signature Glowing Cyan LED Crown Perimeter (all 4 sides!)
    objs.append(add_box("l81i_glow_n", (0.0, h - 0.18, -19.8), (46.0, 0.20, 0.20), glow))
    objs.append(add_box("l81i_glow_s", (0.0, h - 0.18, 19.8), (46.0, 0.20, 0.20), glow))
    objs.append(add_box("l81i_glow_w", (-22.8, h - 0.18, 0.0), (0.20, 0.20, 40.0), glow))
    objs.append(add_box("l81i_glow_e", (22.8, h - 0.18, 0.0), (0.20, 0.20, 40.0), glow))

    # 4. Iconic Landmark 81 Stepped Bundled-Tube ("Bó Tre") Blue-Glass Exterior Corner Shafts & North Crown
    for sx in (-1, 1):
        for sz in (-1, 1):
            objs.append(add_box(f"l81i_tube_c_{sx}_{sz}", (sx * 24.4, h * 0.55, sz * 21.2), (2.2, h + 3.2, 2.2), tube_glass))
            objs.append(add_box(f"l81i_tube_trim_{sx}_{sz}", (sx * 24.4, h + 2.2, sz * 21.2), (2.3, 0.25, 2.3), glow))
    # Stepped bundled-tube crown fins rising behind North facade (exact stepped bamboo-bundle silhouette from real Landmark 81!)
    for x, fh in ((-16.0, 4.5), (-9.0, 7.5), (0.0, 12.0), (9.0, 7.5), (16.0, 4.5)):
        objs.append(add_box(f"l81i_crown_{x}", (x, h + fh * 0.5, -21.2), (5.2, fh, 1.8), tube_glass))
        objs.append(add_box(f"l81i_crown_led_{x}", (x, h + fh + 0.12, -21.2), (5.3, 0.22, 1.9), glow))
    # Slender central Landmark 81 spire tip at top-center North
    objs.append(add_box("l81i_spire_tip", (0.0, h + 15.5, -21.2), (1.4, 7.0, 1.4), chrome))
    return export_group("landmark81-tower-interior.glb", objs)


def main():
    checksums = {
        "myDinhPitchChecksum": build_my_dinh_pitch_lines(),
        "myDinhArchChecksum": build_my_dinh_arch_canopy(),
        "benThanhGateChecksum": build_ben_thanh_facade(),
        "benThanhPlazaChecksum": build_ben_thanh_plaza_ground(),
        "hanoiStationChecksum": build_hanoi_station_facade(),
        "hanoiUrbanChecksum": build_hanoi_urban_ground(),
        "hueCannonChecksum": build_hue_imperial_cannon(),
        "hueMountainsChecksum": build_hue_mountains(),
        "benTreRiverChecksum": build_ben_tre_river_ground(),
        "landmark81SpireChecksum": build_landmark81_spire(),
        "landmark81InteriorChecksum": build_landmark81_tower_interior(),
    }
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE))
    lines = [
        "// Auto-generated by scripts/build-wave2-terrain.py — SHA-256 checksums for Wave 2 Blender landmarks.",
        *(f'export const {k} = "{v}";' for k, v in checksums.items()),
        "",
    ]
    DATA.write_text("\n".join(lines), encoding="utf-8")
    print(f"WROTE {DATA} and {SOURCE}")


if __name__ == "__main__":
    main()
