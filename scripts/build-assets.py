#!/usr/bin/env python3
"""Biên dịch asset thô trong apps/web/assets-src/*.zip thành file nhẹ trong apps/web/public/assets.
Chạy:  python3 scripts/build-assets.py   (cần: ffmpeg, pip install pillow fonttools brotli)
Đầu ra được commit sẵn; chỉ cần chạy lại khi đổi nguồn."""
import io, json, os, re, shutil, subprocess, sys, zipfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(os.environ.get("ASSET_SRC", ROOT / "apps/web/assets-src"))
OUT = ROOT / "apps/web/public/assets"

def zread(zname, member):
    with zipfile.ZipFile(SRC / zname) as z:
        return z.read(member)

def zfind(zname, suffix):
    with zipfile.ZipFile(SRC / zname) as z:
        for n in z.namelist():
            if n.endswith(suffix):
                return z.read(n)
    raise FileNotFoundError(f"{zname}:{suffix}")

# ---------- 1. Thú: xem scripts/build-animals.py (Pack007) ----------

# ---------- 2. Props 3D (Kenney Pirate Kit) ----------
def build_props():
    d = OUT / "props"; (d / "Textures").mkdir(parents=True, exist_ok=True)
    for n in ["chest", "crate", "barrel", "cannon", "palm-straight", "rocks-a", "boat-row-large"]:
        (d / f"{n}.glb").write_bytes(zfind("kenney_pirate-kit.zip", f"GLB format/{n}.glb"))
    (d / "Textures/colormap.png").write_bytes(zfind("kenney_pirate-kit.zip", "GLB format/Textures/colormap.png"))

# ---------- 3. Âm thanh ----------
SFX = {  # tên -> (zip, tệp trong zip)
    "ui_click": ("kenney_interface-sounds.zip", "click_001.ogg"),
    "ui_hover": ("kenney_interface-sounds.zip", "tick_001.ogg"),
    "ui_back": ("kenney_interface-sounds.zip", "back_001.ogg"),
    "ui_open": ("kenney_interface-sounds.zip", "open_001.ogg"),
    "ui_ok": ("kenney_interface-sounds.zip", "confirmation_001.ogg"),
    "ui_error": ("kenney_interface-sounds.zip", "error_004.ogg"),
    "ui_toggle": ("kenney_interface-sounds.zip", "toggle_001.ogg"),
    "ui_select": ("kenney_interface-sounds.zip", "select_002.ogg"),
    "hit": ("kenney_impact-sounds.zip", "impactPunch_medium_001.ogg"),
    "hit_heavy": ("kenney_impact-sounds.zip", "impactPunch_heavy_001.ogg"),
    "daze": ("kenney_impact-sounds.zip", "impactBell_heavy_001.ogg"),
    "ringout": ("kenney_impact-sounds.zip", "impactSoft_heavy_002.ogg"),
    "shield": ("kenney_impact-sounds.zip", "impactMetal_light_001.ogg"),
    "pop": ("kenney_impact-sounds.zip", "impactGlass_light_001.ogg"),
    "lightning": ("kenney_impact-sounds.zip", "impactMetal_heavy_002.ogg"),
    "land": ("kenney_impact-sounds.zip", "impactWood_heavy_001.ogg"),
    "step": ("kenney_impact-sounds.zip", "footstep_wood_001.ogg"),
    "pickup": ("kenney_rpg-audio.zip", "handleCoins.ogg"),
    "deposit": ("kenney_rpg-audio.zip", "handleCoins2.ogg"),
    "steal": ("kenney_rpg-audio.zip", "drawKnife2.ogg"),
    "jump": ("kenney_rpg-audio.zip", "cloth1.ogg"),
    "throw": ("kenney_rpg-audio.zip", "cloth3.ogg"),
    "chest": ("kenney_rpg-audio.zip", "metalLatch.ogg"),
    "win": ("kenney_music-jingles.zip", "Hit jingles/jingles_HIT03.ogg"),
    "lose": ("kenney_music-jingles.zip", "Hit jingles/jingles_HIT12.ogg"),
    "alarm": ("kenney_interface-sounds.zip", "bong_001.ogg"),
}

def ffmpeg(args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error"] + args, check=True)

def build_audio():
    d = OUT / "audio"; d.mkdir(parents=True, exist_ok=True)
    tmp = ROOT / ".tmp-audio"; tmp.mkdir(exist_ok=True)
    for name, (z, member) in SFX.items():
        raw = tmp / "in.ogg"; raw.write_bytes(zfind(z, member))
        ffmpeg(["-i", str(raw), "-ac", "1", "-c:a", "libvorbis", "-q:a", "3", str(d / f"{name}.ogg")])
    # nhạc menu: wav -> ogg ~80kbps mono giữ stereo nhẹ
    theme = SRC / "menu theme.wav"
    if theme.exists():
        ffmpeg(["-i", str(theme), "-ac", "2", "-c:a", "libvorbis", "-b:a", "80k", str(d / "menu.ogg")])
    shutil.rmtree(tmp, ignore_errors=True)

# ---------- 4. Font (woff2, chỉ Latin + tiếng Việt) ----------
UNI = "U+0020-007E,U+00A0-00FF,U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+1EA0-1EF9,U+2013-2014,U+2018-201D,U+2026,U+20AB,U+2190-2193,U+00D7"
FONTS = {
    "BeVietnamPro-Regular": ("Be_Vietnam_Pro.zip", "BeVietnamPro-Regular.ttf"),
    "BeVietnamPro-SemiBold": ("Be_Vietnam_Pro.zip", "BeVietnamPro-SemiBold.ttf"),
    "BeVietnamPro-Bold": ("Be_Vietnam_Pro.zip", "BeVietnamPro-Bold.ttf"),
    "Baloo2-ExtraBold": ("Baloo_2.zip", "static/Baloo2-ExtraBold.ttf"),
}

def build_fonts():
    d = OUT / "fonts"; d.mkdir(parents=True, exist_ok=True)
    tmp = ROOT / ".tmp-font"; tmp.mkdir(exist_ok=True)
    for name, (z, member) in FONTS.items():
        src = tmp / f"{name}.ttf"; src.write_bytes(zfind(z, member))
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(src), f"--unicodes={UNI}", "--flavor=woff2",
                        f"--output-file={d / (name + '.woff2')}", "--layout-features=*"], check=True)
    shutil.rmtree(tmp, ignore_errors=True)


# ---------- 5. Giao diện Kenney: UI Pack, Game Icons, Input Prompts, Medals, Skyboxes, Kenney Future ----------
UI_ZIP = "kenney_ui-pack.zip"
UI_FILES = {  # tên ra -> đường dẫn trong zip (dùng bản Double cho nét)
    "btn-grey": "PNG/Grey/Double/button_rectangle_depth_flat.png",
    "btn-grey-line": "PNG/Grey/Double/button_rectangle_depth_border.png",
    "btn-blue": "PNG/Blue/Double/button_rectangle_depth_flat.png",
    "btn-green": "PNG/Green/Double/button_rectangle_depth_flat.png",
    "btn-red": "PNG/Red/Double/button_rectangle_depth_flat.png",
    "btn-yellow": "PNG/Yellow/Double/button_rectangle_depth_flat.png",
    "btn-yellow-gloss": "PNG/Yellow/Double/button_rectangle_depth_gloss.png",
    "btn-green-gloss": "PNG/Green/Double/button_rectangle_depth_gloss.png",
    "btn-blue-gloss": "PNG/Blue/Double/button_rectangle_depth_gloss.png",
    "btn-sq-grey": "PNG/Grey/Double/button_square_depth_flat.png",
    "btn-sq-blue": "PNG/Blue/Double/button_square_depth_flat.png",
    "btn-sq-yellow": "PNG/Yellow/Double/button_square_depth_flat.png",
    "btn-sq-green": "PNG/Green/Double/button_square_depth_flat.png",
    "btn-sq-red": "PNG/Red/Double/button_square_depth_flat.png",
    "arrow-left": "PNG/Blue/Double/arrow_basic_w.png",
    "arrow-right": "PNG/Blue/Double/arrow_basic_e.png",
    "arrow-left-y": "PNG/Yellow/Double/arrow_decorative_w.png",
    "arrow-right-y": "PNG/Yellow/Double/arrow_decorative_e.png",
    "tab-grey": "PNG/Grey/Double/button_rectangle_flat.png",
    "tab-blue": "PNG/Blue/Double/button_rectangle_flat.png",
    "frame-grey": "PNG/Grey/Double/button_rectangle_border.png",
    "frame-yellow": "PNG/Yellow/Double/button_rectangle_border.png",
    "frame-blue": "PNG/Blue/Double/button_rectangle_border.png",
    "frame-green": "PNG/Green/Double/button_rectangle_border.png",
    "frame-red": "PNG/Red/Double/button_rectangle_border.png",
    "input": "PNG/Extra/Double/input_rectangle.png",
    "check": "PNG/Grey/Double/check_square_grey.png",
    "check-on": "PNG/Green/Double/check_square_color_checkmark.png",
    "slide-grey": "PNG/Grey/Double/slide_horizontal_grey.png",
    "slide-blue": "PNG/Blue/Double/slide_horizontal_color.png",
    "hangle": "PNG/Blue/Double/slide_hangle.png",
    "star": "PNG/Yellow/Double/star.png",
    "star-off": "PNG/Grey/Double/star_outline_depth.png",
    "divider": "PNG/Extra/Double/divider.png",
}
ICONS = {  # tên ra -> (zip, tệp) — bản White 2x, tô màu bằng CSS mask
    "play": ("kenney_game-icons.zip", "PNG/White/2x/forward.png"), "search": ("kenney_game-icons.zip", "PNG/White/2x/zoom.png"),
    "gear": ("kenney_game-icons.zip", "PNG/White/2x/gear.png"), "power": ("kenney_game-icons.zip", "PNG/White/2x/power.png"),
    "back": ("kenney_game-icons.zip", "PNG/White/2x/arrowLeft.png"), "next": ("kenney_game-icons.zip", "PNG/White/2x/arrowRight.png"),
    "globe": ("kenney_game-icons.zip", "PNG/White/2x/massiveMultiplayer.png"), "wifi": ("kenney_game-icons.zip", "PNG/White/2x/signal3.png"),
    "lock": ("kenney_game-icons.zip", "PNG/White/2x/locked.png"), "unlock": ("kenney_game-icons.zip", "PNG/White/2x/unlocked.png"),
    "check": ("kenney_game-icons.zip", "PNG/White/2x/checkmark.png"), "x": ("kenney_game-icons.zip", "PNG/White/2x/cross.png"),
    "user": ("kenney_game-icons.zip", "PNG/White/2x/singleplayer.png"), "users": ("kenney_game-icons.zip", "PNG/White/2x/multiplayer.png"),
    "plus": ("kenney_game-icons.zip", "PNG/White/2x/plus.png"), "volume": ("kenney_game-icons.zip", "PNG/White/2x/audioOn.png"),
    "mute": ("kenney_game-icons.zip", "PNG/White/2x/audioOff.png"), "music": ("kenney_game-icons.zip", "PNG/White/2x/musicOn.png"),
    "map": ("kenney_game-icons.zip", "PNG/White/2x/menuGrid.png"), "bot": ("kenney_game-icons-expansion.zip", "PNG/White/2x/userRobot.png"),
    "eye": ("kenney_game-icons.zip", "PNG/White/2x/zoomIn.png"), "coin": ("kenney_game-icons-expansion.zip", "PNG/White/2x/coin.png"),
    "diamond": ("kenney_game-icons-expansion.zip", "PNG/White/2x/diamond.png"), "warn": ("kenney_game-icons.zip", "PNG/White/2x/warning.png"),
    "info": ("kenney_game-icons.zip", "PNG/White/2x/information.png"), "wallet": ("kenney_game-icons.zip", "PNG/White/2x/cart.png"),
    "skin": ("kenney_game-icons-expansion.zip", "PNG/White/2x/figurine.png"), "monitor": ("kenney_game-icons.zip", "PNG/White/2x/tablet.png"),
    "gamepad": ("kenney_game-icons.zip", "PNG/White/2x/gamepad.png"), "bars": ("kenney_game-icons.zip", "PNG/White/2x/barsVertical.png"),
    "trophy": ("kenney_game-icons.zip", "PNG/White/2x/trophy.png"), "home": ("kenney_game-icons.zip", "PNG/White/2x/home.png"),
    "flag": ("kenney_game-icons-expansion.zip", "PNG/White/2x/flag.png"), "fist": ("kenney_game-icons-expansion.zip", "PNG/White/2x/fightFist.png"),
    "key": ("kenney_game-icons-expansion.zip", "PNG/White/2x/key.png"), "target": ("kenney_game-icons.zip", "PNG/White/2x/target.png"),
    "share": ("kenney_game-icons.zip", "PNG/White/2x/share1.png"), "question": ("kenney_game-icons.zip", "PNG/White/2x/question.png"),
    "list": ("kenney_game-icons.zip", "PNG/White/2x/menuList.png"), "trash": ("kenney_game-icons.zip", "PNG/White/2x/trashcan.png"),
    "star": ("kenney_game-icons.zip", "PNG/White/2x/star.png"), "exit": ("kenney_game-icons.zip", "PNG/White/2x/exitRight.png"),
    "return": ("kenney_game-icons.zip", "PNG/White/2x/return.png"), "wrench": ("kenney_game-icons.zip", "PNG/White/2x/wrench.png"),
}
KEYS = ["keyboard_w", "keyboard_a", "keyboard_s", "keyboard_d", "keyboard_e", "keyboard_j", "keyboard_k", "keyboard_c", "keyboard_m", "keyboard_space",
        "keyboard_shift", "keyboard_ctrl", "keyboard_escape", "keyboard_f3", "keyboard_f4", "keyboard_1", "keyboard_2", "keyboard_3", "mouse_left", "mouse_right", "mouse_move"]

def build_ui():
    d = OUT / "ui"; d.mkdir(parents=True, exist_ok=True)
    for name, member in UI_FILES.items():
        (d / f"{name}.png").write_bytes(zread(UI_ZIP, member))
    di = OUT / "icons"; di.mkdir(parents=True, exist_ok=True)
    for name, (z, member) in ICONS.items():
        try:
            data = zread(z, member)
        except KeyError:  # một số icon chỉ có bản 1x
            data = zread(z, member.replace("/2x/", "/1x/"))
        (di / f"{name}.png").write_bytes(data)
    dk = OUT / "keys"; dk.mkdir(parents=True, exist_ok=True)
    for k in KEYS:
        (dk / f"{k}.png").write_bytes(zfind("kenney_input-prompts_1.5.zip", f"Keyboard & Mouse/Double/{k}.png"))
    dm = OUT / "medals"; dm.mkdir(parents=True, exist_ok=True)
    for i in range(1, 10):
        (dm / f"medal{i}.png").write_bytes(zread("kenney_medals.zip", f"PNG/flatshadow_medal{i}.png"))
    # Kenney Future: chỉ ASCII (không có dấu tiếng Việt) → dùng cho số/đồng hồ/logo ASCII
    ttf = OUT.parent.parent / ".tmp-kf.ttf"; ttf.write_bytes(zread(UI_ZIP, "Font/Kenney Future.ttf"))
    subprocess.run([sys.executable, "-m", "fontTools.subset", str(ttf), "--unicodes=U+0020-007E", "--flavor=woff2",
                    f"--output-file={OUT / 'fonts' / 'KenneyFuture.woff2'}"], check=True)
    ttf.unlink()

def build_sky():
    d = OUT / "sky"; d.mkdir(parents=True, exist_ok=True)
    for n in ["morning", "day", "night", "space", "alien"]:
        im = Image.open(io.BytesIO(zfind("kenney_skyboxes.zip", f"skybox-{n}.png"))).convert("RGB").resize((2048, 1024), Image.LANCZOS)
        im.save(d / f"{n}.jpg", quality=84)

def build_props2():
    d = OUT / "props"; d.mkdir(parents=True, exist_ok=True)
    for n in ["boat-fishing-small", "boat-sail-a", "boat-tug-a", "ship-cargo-a", "buoy", "buoy-flag", "cargo-container-a", "cargo-pile-a"]:
        (d / f"{n}.glb").write_bytes(zfind("kenney_watercraft-pack.zip", f"{n}.glb"))
    for n in ["rock_smallA", "rock_tallC", "stone_tallA", "tree_palmBend", "plant_bush"]:
        (d / f"{n}.glb").write_bytes(zfind("kenney_nature-kit.zip", f"{n}.glb"))

# ---------- 7. Model cho map: quét packages/shared/src/maps/*.ts lấy mọi khoá "kit/tên" rồi trích GLB từ kit tương ứng ----------
KITS = {"factory": "kenney_factory-kit_3.0.zip", "fantasy": "kenney_fantasy-town-kit_2.0.zip", "suburb": "kenney_city-kit-suburban_20.zip",
        "car": "kenney_car-kit.zip", "train": "kenney_train-kit.zip", "space": "kenney_space-kit.zip", "survival": "kenney_survival-kit.zip",
        "toy": "kenney_toy-car-kit.zip", "blaster": "kenney_blaster-kit_2.1.zip", "pirate": "kenney_pirate-kit.zip",
        "water": "kenney_watercraft-pack.zip", "nature": "kenney_nature-kit.zip"}
def build_mapprops():
    keys = set()
    for f in (ROOT / "packages/shared/src/maps").glob("*.ts"):
        keys |= set(re.findall(r'"(' + "|".join(KITS) + r')/([A-Za-z0-9_\-]+)"', f.read_text(encoding="utf-8")))
    d = OUT / "props"
    n = 0
    for kit, name in sorted(keys):
        kd = d / kit; (kd / "Textures").mkdir(parents=True, exist_ok=True)
        try: (kd / f"{name}.glb").write_bytes(zfind(KITS[kit], f"/{name}.glb")); n += 1
        except FileNotFoundError: print("THIẾU", kit, name)
        tex = kd / "Textures/colormap.png"
        if not tex.exists():
            try: tex.write_bytes(zfind(KITS[kit], "GLB format/Textures/colormap.png"))
            except FileNotFoundError: pass
    for kit in KITS:  # bỏ thư mục kit không dùng
        kd = d / kit
        if kd.exists() and not any(kd.glob("*.glb")): shutil.rmtree(kd)
    print(f"  {n} model từ {len(keys)} khoá")

EMOTES = ["faceHappy", "laugh", "faceAngry", "faceSad", "heart", "exclamation", "question", "cash", "idea", "star"]
def build_emotes():
    d = OUT / "emotes"; d.mkdir(parents=True, exist_ok=True)
    for n in EMOTES:
        im = Image.open(io.BytesIO(zfind("kenney_emotes-pack.zip", f"Vector/Style 3/emote_{n}.png"))).convert("RGBA")
        im.resize((im.width * 3, im.height * 3), Image.LANCZOS).save(d / f"{n}.png", optimize=True)

if __name__ == "__main__":
    which = sys.argv[1:] or ["props", "audio", "fonts", "ui", "sky", "props2", "emotes", "mapprops"]
    for w in which:
        {"props": build_props, "audio": build_audio, "fonts": build_fonts, "ui": build_ui, "sky": build_sky, "props2": build_props2, "emotes": build_emotes, "mapprops": build_mapprops}[w]()
        print("ok", w)
