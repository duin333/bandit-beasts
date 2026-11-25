#!/usr/bin/env python3
"""Pack007 "Rigged Cartoon Animal Pack1" (OBJ tĩnh, không xương) → public/assets/animals/<id>.json + <id>.jpg
Mỗi con = đầu riêng (model_H) + thân dùng chung (model_1) + texture BaseColor của đúng con đó.
Thân tách theo vùng: body / armR / armL / footR / footL; mảnh nhỏ đi kèm đầu ở thấp (đuôi) → tail.
Chạy: PACK=/đường/dẫn/thư-mục-đã-giải-nén python3 scripts/build-animals.py"""
import io, json, os, re, sys, zipfile, math
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "apps/web/assets-src/animal"
OUT = ROOT / "apps/web/public/assets/animals"
ZIP = next(iter(sorted(SRC.glob("*Rigged Cartoon Animal Pack*.zip"))), None)

# id game -> (model đầu, texture trong pack). Đối chiếu bằng render từng model với từng texture (xem docs).
ROSTER = {  # id: (model đầu, texture) — mọi model đầu của pack (27) đều thành một con thú. Đối chiếu bằng render từng đầu với từng texture.
    "bear": (0, "Bear"), "cat": (2, "Cat"), "pig": (4, "Pig"), "rabbit": (6, "Rabbit"), "raccoon": (8, "Raccoon"),
    "dog": (10, "Dog"), "tiger": (11, "Tiger"), "panda": (13, "Panda"), "lion": (16, "Lion"), "fox": (18, "Fox"),
    "cow": (20, "Cow"), "squirrel": (22, "Squirrel"), "monkey": (24, "Monkey"), "moose": (26, "Moose"), "elephant": (28, "Elelphant"),
    "hippo": (30, "Hippo"), "bull": (32, "Bull"), "koala": (34, "Koala"), "horse": (36, "Horse"), "rhino": (38, "Rhino"),
    "zebra": (40, "Zebra"), "unicorn": (42, "Unicorn"), "sheep": (43, "Sheep"), "bulldog": (46, "BullDog"), "deer": (48, "Deer"),
    "teddy": (50, "Dog"), "donkey": (52, "Donkey"),
}
BODY = 1
MAX_EDGE = 22.0  # đơn vị pack
S = 2.05 / 115.5          # đầu gấu cao 115.5 → tổng thể cao 2.05 (chân -0.9, đỉnh đầu +1.15)
FOOT_Y = -0.9
HEAD_PIVOT = (0.0, -0.1, 0.0)
HEAD_K = 0.8   # thu nhỏ đầu (đầu gốc cao bằng cả thân → che mất thân); cằm đặt sát đỉnh thân   # khớp HEAD_Y trong scene.ts: đầu xoay quanh CỔ (đỉnh thân), không xoay quanh tâm đầu
ARM_SH = (0.284, -0.17, 0.0)   # vai (x, y, z) trong không gian root; khớp ARM trong scene.ts
FOOT_REST = (0.24, FOOT_Y, 0.05)

class Src:
    def __init__(self): self.z = zipfile.ZipFile(ZIP) if ZIP else None
    def read(self, n):
        if os.environ.get("PACK"): return (Path(os.environ["PACK"]) / n).read_bytes()
        for m in self.z.namelist():
            if m.endswith("/" + n) or m == n: return self.z.read(m)
        raise FileNotFoundError(n)
src = Src()

def parse(n):
    v, vt, vn, F = [], [], [], []
    for ln in src.read(n).decode().splitlines():
        p = ln.split()
        if not p: continue
        if p[0] == "v": v.append(list(map(float, p[1:4])))
        elif p[0] == "vt": vt.append(list(map(float, p[1:3])))
        elif p[0] == "vn": vn.append(list(map(float, p[1:4])))
        elif p[0] == "f":
            t = [tuple(int(x) - 1 if x else 0 for x in (s.split("/") + ["", ""])[:3]) for s in p[1:]]
            for k in range(1, len(t) - 1): F.append((t[0], t[k], t[k + 1]))
    return np.array(v), np.array(vt), np.array(vn), F

def to_game(P):  # pack (x ngang, y trước = -y, z lên) → three (x, y lên, z trước)
    return np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)

def mesh(v, vt, vn, faces, xf, clean=True):
    """faces → mảng đỉnh riêng (theo bộ (v,vt,vn)); xf: hàm đổi vị trí (N,3) trong không gian pack → game-local."""
    cache, pos, uv, nor, idx = {}, [], [], [], []
    def _long(tri):  # mặt sợi mảnh nối đỉnh lạc (cạnh dài bất thường) → hiện thành "lưỡi dao" mỏng; bỏ đi
        P = [np.asarray(v[t[0]], float) for t in tri]
        return max(np.linalg.norm(P[0] - P[1]), np.linalg.norm(P[1] - P[2]), np.linalg.norm(P[2] - P[0])) > MAX_EDGE
    n0 = len(faces); faces = [t for t in faces if not (clean and _long(t))]
    if len(faces) != n0: print("   bỏ", n0 - len(faces), "mặt dài")
    for tri in faces:
        for t in tri:
            if t not in cache:
                cache[t] = len(pos); pos.append(v[t[0]]); uv.append(vt[t[1]] if t[1] >= 0 and len(vt) else (0, 0))
                nor.append(vn[t[2]] if t[2] >= 0 and len(vn) else (0, 0, 1))
        idx += [cache[t] for t in tri]
    pos = xf(np.array(pos)); n = to_game(np.array(nor, dtype=float))
    return pos, np.array(uv), n, idx

def pack_json(m):
    pos, uv, n, idx = m
    return {"p": [round(float(x), 4) for x in pos.ravel()], "u": [round(float(x), 4) for x in np.asarray(uv).ravel()],
            "n": [round(float(x), 3) for x in n.ravel()], "i": [int(i) for i in idx]}

def components(faces):
    par = {}
    def f(a):
        while par.setdefault(a, a) != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in faces:
        for a in t[1:]: par[f(t[0][0])] = f(a[0])
    comp = {}
    for i, t in enumerate(faces): comp.setdefault(f(t[0][0]), []).append(i)
    return list(comp.values())

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    bv, bvt, bvn, bF = parse(f"model_{BODY}.obj")
    cen = lambda idxs, V, F: np.array([np.mean([V[a[0]] for a in F[i]], 0) for i in idxs])
    cent = np.array([np.mean([bv[a[0]] for a in t], 0) for t in bF])
    arm_face = (np.abs(cent[:, 0]) > 15.5) & (cent[:, 2] > 13)
    # dải mỏng dọc hông (x≈±16) là đường may của thân, không phải tay: trả về thân, chỉ giữ cánh tay hình quạt
    maxx = np.array([max(abs(bv[a[0]][0]) for a in t) for t in bF])
    arm_face &= maxx > 17.5
    foot_face = (cent[:, 2] < 8) & ~arm_face
    meta = {}; meta_sh = {}
    for aid, (hm, tex) in ROSTER.items():
        parts = {}
        # thân
        T = lambda P: to_game(P) * S + np.array([0, FOOT_Y, 0])
        sel = lambda mask: [bF[i] for i in np.where(mask)[0]]
        parts["body"] = pack_json(mesh(bv, bvt, bvn, sel(~arm_face & ~foot_face), T))
        # tay: xoay quanh vai cho thõng xuống; gốc geometry = vai - ARM_SH, cộng (0, +0.17, 0) để khớp pivot của animateBody
        for side, name in ((-1, "armR"), (1, "armL")):
            m = arm_face & (np.sign(cent[:, 0]) == side)
            av = np.array([bv[a[0]] for i in np.where(m)[0] for a in bF[i]])
            av = av[np.abs(av[:, 0]) > 10]  # bỏ đỉnh lạc của tam giác lớn
            ax = np.abs(av[:, 0]); hi = ax.max()
            SH = np.array([16.0 * side, 0.0, 41.0])  # vai (pack): đỉnh cánh quạt sát thân
            pc = av.mean(0); d = pc - SH
            ang = math.atan2(abs(d[0]), -d[2])        # góc lệch khỏi phương thẳng đứng (~45°)
            phi = -(ang - math.radians(7)) * side      # xoay cho thõng xuống, còn xòe ra ngoài ~7°
            c, s_ = math.cos(phi), math.sin(phi)
            sh = SH
            def xf(P, sh=sh, c=c, s_=s_, side=side):
                Q = P - sh
                R = np.stack([Q[:, 0] * c - Q[:, 2] * s_, Q[:, 1], Q[:, 0] * s_ + Q[:, 2] * c], 1)
                return to_game(R) * S + np.array([side * 0.0, 0.17, ARM_SH[2]]) + np.array([0, 0, 0])
            parts[name] = pack_json(mesh(bv, bvt, bvn, sel(m), xf))
            meta_sh[name] = [round(float(x), 2) for x in sh]
        # chân: gốc geometry = vị trí nghỉ của chân
        for side, name in ((-1, "footR"), (1, "footL")):
            m = foot_face & (np.sign(cent[:, 0]) == side)
            xf = lambda P, side=side: to_game(P) * S - np.array([side * FOOT_REST[0], 0.0, FOOT_REST[2]])
            parts[name] = pack_json(mesh(bv, bvt, bvn, sel(m), xf))
        # đầu (+ đuôi)
        hv, hvt, hvn, hF = parse(f"model_{hm}.obj")
        if hm == 0: hF = [t for t in hF if np.mean([hv[a[0]][2] for a in t]) >= 44]  # model_0 là gấu nguyên con: chỉ giữ đầu
        comps = components(hF)
        head_f, tail_f = [], []
        for c in comps:
            pts = np.array([hv[a[0]] for i in c for a in hF[i]])
            if pts[:, 2].mean() < 25 and (pts.max(0) - pts.min(0)).max() < 22: tail_f += [hF[i] for i in c]
            else: head_f += [hF[i] for i in c]
        _hp = to_game(np.array([hv[x[0]] for f in head_f for x in f])) * S
        _hy = np.sort(_hp[_hp[:, 2] > 0.0, 1])  # chỉ nửa mặt trước: loại đuôi/mảnh lạc dính vào mesh đầu ở phía sau
        chin = float(np.percentile(_hy, 1.0))
        Th = lambda P: (to_game(P) * S - np.array([0, chin, 0])) * HEAD_K + np.array([0, -0.02, 0])  # tọa độ cục bộ quanh cổ; cằm ≈ gốc
        parts["head"] = pack_json(mesh(hv, hvt, hvn, head_f, Th, clean=False))
        if tail_f: parts["tail"] = pack_json(mesh(hv, hvt, hvn, tail_f, lambda P: to_game(P) * S + np.array([0, FOOT_Y, 0])))
        (OUT / f"{aid}.json").write_text(json.dumps(parts, separators=(",", ":")))
        im = Image.open(io.BytesIO(src.read(f"{tex}_BaseColor.png"))).convert("RGB").resize((1024, 1024), Image.LANCZOS)
        im.save(OUT / f"{aid}.jpg", quality=88)
        meta[aid] = {"parts": [k for k in parts], "tex": tex, "head": hm}
        print(aid, hm, tex, {k: len(v["i"]) // 3 for k, v in parts.items()})
    (OUT / "meta.json").write_text(json.dumps(meta, indent=1)); print("shoulders(pack)", meta_sh, "-> y", {k: round(v[2]*S+FOOT_Y,3) for k,v in meta_sh.items()}, "x", {k: round(abs(v[0])*S,3) for k,v in meta_sh.items()})

if __name__ == "__main__": main()
