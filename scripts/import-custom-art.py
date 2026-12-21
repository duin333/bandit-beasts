"""Slice & optimize custom ZoozDays artwork from apps/web/assets-src/image/ into public/assets/."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "apps/web/assets-src/image"
OUT_BEASTS = ROOT / "apps/web/public/assets/avatars/beasts"
OUT_LOCKED = ROOT / "apps/web/public/assets/avatars/beasts-locked"
OUT_MAPS = ROOT / "apps/web/public/assets/map-thumbs"
OUT_MODES = ROOT / "apps/web/public/assets/mode-thumbs"

for d in (OUT_BEASTS, OUT_LOCKED, OUT_MAPS, OUT_MODES):
    d.mkdir(parents=True, exist_ok=True)

BEAST_GRIDS = [
    ("zoozdays_3x3_full_1.png", "zoozdays_3x3_locked_full_1.png",
     ["bear", "cat", "rabbit", "pig", "bull", "fox", "panda", "tiger", "teddy"]),
    ("zoozdays_3x3_full_2.png", "zoozdays_3x3_locked_full_2.png",
     ["sheep", "raccoon", "zebra", "dog", "bulldog", "lion", "cow", "monkey", "moose"]),
    ("zoozdays_3x3_full_3.png", "zoozdays_3x3_locked_full_3.png",
     ["elephant", "koala", "unicorn", "hippo", "horse", "rhino", "squirrel", "deer", "donkey"]),
]

for full_name, lock_name, ids in BEAST_GRIDS:
    for fname, out_dir in ((full_name, OUT_BEASTS), (lock_name, OUT_LOCKED)):
        im = Image.open(SRC / fname).convert("RGB")
        w, h = im.size
        cw, ch = w / 3.0, h / 3.0
        for idx, bid in enumerate(ids):
            r, c = divmod(idx, 3)
            box = (int(round(c * cw)), int(round(r * ch)), int(round((c + 1) * cw)), int(round((r + 1) * ch)))
            tile = im.crop(box).resize((256, 256), Image.LANCZOS)
            tile.save(out_dir / f"{bid}.png", optimize=True)
print("Sliced 27 unlocked + 27 locked beast avatars (256x256 PNG).")

MAP_GRIDS = [
    ("maps_vietnam_part1_25d_2x3_full.png",
     ["cam_ranh_sub", "ha_long_bay", "golden_bridge", "fansipan_peak", "cai_rang_market", "hoi_an_lantern"]),
    ("maps_vietnam_part2_25d_2x3_full.png",
     ["my_dinh_arena", "hanoi_station", "ben_thanh_hall", "hue_citadel", "landmark_81", "ben_tre_factory"]),
    ("maps_classic_part1_25d_2x3_full.png",
     ["harbor_sunset", "sky_bank", "pirate_isle", "factory", "fairy_town", "suburb"]),
    ("maps_classic_part2_25d_2x3_full.png",
     ["rail_yard", "moon_base", "wild_forest", "toy_room", "foam_range"]),
]

for fname, ids in MAP_GRIDS:
    im = Image.open(SRC / fname).convert("RGB")
    w, h = im.size
    cw, ch = w / 2.0, h / 3.0
    for idx, mid in enumerate(ids):
        r, c = divmod(idx, 2)
        box = (int(round(c * cw)), int(round(r * ch)), int(round((c + 1) * cw)), int(round((r + 1) * ch)))
        tile = im.crop(box).resize((480, 270), Image.LANCZOS)
        tile.save(OUT_MAPS / f"{mid}.jpg", quality=88, optimize=True)
print("Sliced 23 map thumbnails (12 Vietnam + 11 Classic, 480x270 JPG).")

MODES = ["last_stand", "team_score", "heist_rush", "chaos_lab", "classic"]
for mode in MODES:
    im = Image.open(SRC / f"{mode}.png").convert("RGB")
    im.thumbnail((640, 480), Image.LANCZOS)
    im.save(OUT_MODES / f"{mode}.jpg", quality=88, optimize=True)
print("Optimized 5 mode thumbnails (JPG).")
