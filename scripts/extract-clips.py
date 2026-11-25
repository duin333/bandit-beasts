#!/usr/bin/env python3
"""Trích clip từ Quaternius Universal Animation Library (CC0) → apps/web/public/assets/animals/clips.json.
Mỗi clip lấy mẫu 20fps; với 6 bộ phận của thú lưu: xoay thế giới (delta so với Idle_Loop frame 0) của thân/đầu/2 tay,
vị trí mắt cá (delta, đã co theo chiều dài chân thú) và độ nhô của xương chậu. Không cần xương trên thú: client áp trực tiếp lên 6 bộ phận.
Dùng: python3 scripts/extract-clips.py <UAL1_Standard.glb> <out.json>"""
import json, struct, sys
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
CLIPS = ["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sprint_Loop", "Jump_Start", "Jump_Loop", "Jump_Land", "Punch_Jab", "Punch_Cross",
         "Hit_Head", "Hit_Chest", "Roll", "Interact", "Dance_Loop", "PickUp_Table", "Death01", "Push_Loop", "Swim_Idle_Loop", "Crouch_Idle_Loop"]
LOOPS = {"Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sprint_Loop", "Jump_Loop", "Dance_Loop", "Push_Loop", "Swim_Idle_Loop", "Crouch_Idle_Loop"}
FPS = 20
LEG_SCALE = 0.34   # chân thú ~0.3m / người ~0.9m
ROOT_SCALE = 0.45  # độ nhô xương chậu

raw = open(SRC, "rb").read()
jl = struct.unpack("<I", raw[12:16])[0]
J = json.loads(raw[20:20 + jl])
bin0 = 20 + jl + 8
BIN = raw[bin0:]

def acc(i):
    a = J["accessors"][i]; bv = J["bufferViews"][a["bufferView"]]
    n = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
    off = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.frombuffer(BIN, dtype=np.float32, count=a["count"] * n, offset=off).reshape(a["count"], n)

nodes = J["nodes"]
parent = {}
for i, n in enumerate(nodes):
    for c in n.get("children", []): parent[c] = i
byname = {n.get("name"): i for i, n in enumerate(nodes)}

def qmul(a, b):
    x1, y1, z1, w1 = a; x2, y2, z2, w2 = b
    return np.array([w1*x2 + x1*w2 + y1*z2 - z1*y2, w1*y2 - x1*z2 + y1*w2 + z1*x2, w1*z2 + x1*y2 - y1*x2 + z1*w2, w1*w2 - x1*x2 - y1*y2 - z1*z2])
def qinv(a): return np.array([-a[0], -a[1], -a[2], a[3]])
def qrot(q, v):
    return qmul(qmul(q, np.array([v[0], v[1], v[2], 0.0])), qinv(q))[:3]
def slerp(a, b, t):
    d = np.dot(a, b)
    if d < 0: b = -b; d = -d
    if d > 0.9995: r = a + t * (b - a); return r / np.linalg.norm(r)
    th = np.arccos(d); return (np.sin((1 - t) * th) * a + np.sin(t * th) * b) / np.sin(th)

def chan_sample(times, vals, t, is_rot):
    if t <= times[0]: return vals[0]
    if t >= times[-1]: return vals[-1]
    k = np.searchsorted(times, t) - 1
    f = (t - times[k]) / (times[k + 1] - times[k])
    return slerp(vals[k], vals[k + 1], f) if is_rot else vals[k] + (vals[k + 1] - vals[k]) * f

def pose_at(anim, t):
    """TRS cục bộ mọi node tại thời điểm t."""
    trs = {i: [np.array(n.get("translation", [0, 0, 0]), float), np.array(n.get("rotation", [0, 0, 0, 1]), float), np.array(n.get("scale", [1, 1, 1]), float)] for i, n in enumerate(nodes)}
    for ch in anim["channels"]:
        tg = ch["target"]; path = tg["path"]
        if path not in ("translation", "rotation"): continue
        s = anim["samplers"][ch["sampler"]]
        times, vals = acc(s["input"]).reshape(-1), acc(s["output"])
        trs[tg["node"]][0 if path == "translation" else 1] = chan_sample(times, vals.astype(float), t, path == "rotation")
    return trs

def world(trs, i, cache):
    if i in cache: return cache[i]
    T, R, S = trs[i]
    if i in parent:
        pp, pq = world(trs, parent[i], cache)
        p = pp + qrot(pq, T * trs[parent[i]][2]) ; q = qmul(pq, R)
    else:
        p, q = T, R
    cache[i] = (p, q); return cache[i]

def sample(anim, t):
    trs = pose_at(anim, t); c = {}
    return {k: world(trs, byname[k], c) for k in ["pelvis", "spine_02", "spine_03", "Head", "upperarm_l", "upperarm_r", "foot_l", "foot_r", "hand_r", "hand_l"]}

anims = {a["name"]: a for a in J["animations"]}
ref = sample(anims["Idle_Loop"], 0.0)
# hướng: kiểm tra UAL quay +Z và bên phải (_r) nằm ở −x (như thú: tay phải x=-0.52)
print("upperarm_r x:", round(float(ref["upperarm_r"][0][0]), 3), " hand z @ idle:", round(float(ref["hand_r"][0][2]), 3))
flipX = ref["upperarm_r"][0][0] > 0  # nếu _r ở +x thì hoán đổi trái/phải

def dq(cur, base): return qmul(cur, qinv(base))
out = {"fps": FPS, "clips": {}}
for name in CLIPS:
    a = anims[name]
    dur = max(float(acc(s["input"]).reshape(-1)[-1]) for s in a["samplers"])
    n = max(2, int(round(dur * FPS)) + 1)
    rec = {k: [] for k in ["torso", "head", "armR", "armL", "footR", "footL", "root"]}
    for k in range(n):
        t = min(dur, k / FPS); sm = sample(a, t)
        L, R_ = ("upperarm_l", "upperarm_r") if not flipX else ("upperarm_r", "upperarm_l")
        FL, FR = ("foot_l", "foot_r") if not flipX else ("foot_r", "foot_l")
        rec["torso"] += [round(float(x), 4) for x in dq(sm["spine_02"][1], ref["spine_02"][1])]
        rec["head"] += [round(float(x), 4) for x in dq(sm["Head"][1], ref["Head"][1])]
        rec["armR"] += [round(float(x), 4) for x in dq(sm[R_][1], ref[R_][1])]
        rec["armL"] += [round(float(x), 4) for x in dq(sm[L][1], ref[L][1])]
        for key, fn in (("footR", FR), ("footL", FL)):
            d = (sm[fn][0] - ref[fn][0]) * LEG_SCALE
            rec[key] += [round(float(d[0]), 4), round(float(d[1]), 4), round(float(d[2]), 4)]
        rp = (sm["pelvis"][0] - ref["pelvis"][0]) * ROOT_SCALE
        rec["root"] += [round(float(rp[1]), 4), round(float(rp[2]), 4)]
    out["clips"][name] = {"dur": round(dur, 3), "n": n, "loop": name in LOOPS, **rec}
    print(name, round(dur, 2), "s", n, "frames")
json.dump(out, open(OUT, "w"), separators=(",", ":"))
print("wrote", OUT, round(len(json.dumps(out)) / 1024), "KB")
