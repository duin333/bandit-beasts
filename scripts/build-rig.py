#!/usr/bin/env python3
"""Gắn xương cho thú Pack007 và gắn clip UAL (Quaternius, CC0) → apps/web/public/models/<id>.glb
Bộ xương nhỏ cho thú tròn: hips → spine → head, vai R/L (con của spine), chân R/L (con của hips).
Lưới 6 bộ phận (đã áp rig.json) được gộp 1 mesh có skin: thân trộn hips/spine theo độ cao, đầu/tay/chân gắn cứng 1 xương.
Clip: lấy xoay thế giới (delta so với Idle_Loop frame 0) của xương UAL, giống extract-clips.py, nhưng ghi thành track xoay/dịch của từng xương
→ GLTFLoader + AnimationMixer phát trực tiếp, thân uốn mượt thay vì khối cứng.
Dùng: python3 scripts/build-rig.py <UAL1_Standard.glb> <id> [<id>...]   (id = rabbit, bear, … hoặc ALL)"""
import json, os, struct, sys
import numpy as np
from pygltflib import (GLTF2, Scene, Node, Mesh, Primitive, Attributes, Accessor, BufferView, Buffer, Skin, Animation, AnimationChannel,
                       AnimationSampler, AnimationChannelTarget, Material, PbrMetallicRoughness, TextureInfo, Texture, Image as GImage, Sampler)

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "apps", "web", "public")
ANI = os.path.join(ROOT, "assets", "animals")
OUTD = os.path.join(ROOT, "models")
UAL = sys.argv[1]
FPS = 20
LEG_SCALE, ROOT_SCALE, FS = 0.34, 0.45, 1.5
SINK_KNEE, SINK_SOFT = 0.06, 0.07
CLIPS = ["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sprint_Loop", "Jump_Start", "Jump_Loop", "Jump_Land", "Punch_Jab", "Punch_Cross",
         "Hit_Head", "Hit_Chest", "Roll", "Interact", "Dance_Loop", "PickUp_Table", "Death01", "Push_Loop", "Swim_Idle_Loop", "Crouch_Idle_Loop"]
HEAD_Y, ARM_X, ARM_Y = -0.1, 0.284, -0.17
REST = {"body": (0, 0, 0), "head": (0, HEAD_Y, 0), "armR": (-ARM_X, ARM_Y - 0.17, 0.05), "armL": (ARM_X, ARM_Y - 0.17, 0.05), "footR": (-0.24, -0.9, 0.05), "footL": (0.24, -0.9, 0.05)}
# xương: tên → (cha, vị trí thế giới lúc nghỉ)
BONES = [("hips", None, (0, -0.65, 0)), ("spine", "hips", (0, -0.4, 0)), ("head", "spine", (0, HEAD_Y, 0)),
         ("shoulderR", "spine", (-ARM_X, ARM_Y, 0.05)), ("shoulderL", "spine", (ARM_X, ARM_Y, 0.05)),
         ("footR", "hips", REST["footR"]), ("footL", "hips", REST["footL"])]
BI = {b[0]: i for i, b in enumerate(BONES)}

# ---------- UAL ----------
raw = open(UAL, "rb").read()
jl = struct.unpack("<I", raw[12:16])[0]
J = json.loads(raw[20:20 + jl]); BIN = raw[20 + jl + 8:]
def acc(i):
    a = J["accessors"][i]; bv = J["bufferViews"][a["bufferView"]]
    n = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
    return np.frombuffer(BIN, dtype=np.float32, count=a["count"] * n, offset=bv.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(a["count"], n)
nodes = J["nodes"]; parent = {}
for i, n in enumerate(nodes):
    for c in n.get("children", []): parent[c] = i
byname = {n.get("name"): i for i, n in enumerate(nodes)}
def qmul(a, b):
    x1, y1, z1, w1 = a; x2, y2, z2, w2 = b
    return np.array([w1*x2 + x1*w2 + y1*z2 - z1*y2, w1*y2 - x1*z2 + y1*w2 + z1*x2, w1*z2 + x1*y2 - y1*x2 + z1*w2, w1*w2 - x1*x2 - y1*y2 - z1*z2])
def qinv(a): return np.array([-a[0], -a[1], -a[2], a[3]])
def qrot(q, v): return qmul(qmul(q, np.array([v[0], v[1], v[2], 0.0])), qinv(q))[:3]
def slerp(a, b, t):
    d = np.dot(a, b)
    if d < 0: b = -b; d = -d
    if d > 0.9995: r = a + t * (b - a); return r / np.linalg.norm(r)
    th = np.arccos(d); return (np.sin((1 - t) * th) * a + np.sin(t * th) * b) / np.sin(th)
IDQ = np.array([0, 0, 0, 1.0])
def chan_sample(times, vals, t, is_rot):
    if t <= times[0]: return vals[0]
    if t >= times[-1]: return vals[-1]
    k = np.searchsorted(times, t) - 1; f = (t - times[k]) / (times[k + 1] - times[k])
    return slerp(vals[k], vals[k + 1], f) if is_rot else vals[k] + (vals[k + 1] - vals[k]) * f
def pose_at(anim, t):
    trs = {i: [np.array(n.get("translation", [0, 0, 0]), float), np.array(n.get("rotation", [0, 0, 0, 1]), float), np.array(n.get("scale", [1, 1, 1]), float)] for i, n in enumerate(nodes)}
    for ch in anim["channels"]:
        tg = ch["target"]; path = tg["path"]
        if path not in ("translation", "rotation"): continue
        s = anim["samplers"][ch["sampler"]]
        trs[tg["node"]][0 if path == "translation" else 1] = chan_sample(acc(s["input"]).reshape(-1), acc(s["output"]).astype(float), t, path == "rotation")
    return trs
def world(trs, i, cache):
    if i in cache: return cache[i]
    T, R, S = trs[i]
    if i in parent:
        pp, pq = world(trs, parent[i], cache); p = pp + qrot(pq, T * trs[parent[i]][2]); q = qmul(pq, R)
    else: p, q = T, R
    cache[i] = (p, q); return cache[i]
NEED = ["pelvis", "spine_02", "Head", "upperarm_l", "upperarm_r", "foot_l", "foot_r"]
def sample(anim, t):
    trs = pose_at(anim, t); c = {}
    return {k: world(trs, byname[k], c) for k in NEED}
anims = {a["name"]: a for a in J["animations"]}
ref = sample(anims["Idle_Loop"], 0.0)
flipX = ref["upperarm_r"][0][0] > 0   # _r ở +x thì hoán đổi trái/phải
def dq(cur, base): return qmul(cur, qinv(base))
def euler_yxz(q):  # quaternion → (x,y,z) góc YXZ
    x, y, z, w = q
    sx = 2 * (w * x - y * z); ex = np.arcsin(np.clip(sx, -1, 1))
    ey = np.arctan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)); ez = np.arctan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))
    return ex, ey, ez
def from_euler_yxz(ex, ey, ez):
    def aq(ax, a): s = np.sin(a / 2); return np.array([ax[0] * s, ax[1] * s, ax[2] * s, np.cos(a / 2)])
    return qmul(qmul(aq((0, 1, 0), ey), aq((1, 0, 0), ex)), aq((0, 0, 1), ez))
def head_filter(q):  # clip dáng người: chỉ giữ gật nhẹ, giảm xoay ngang, bỏ nghiêng (roll)
    ex, ey, ez = euler_yxz(q)
    return from_euler_yxz(float(np.clip(ex * 0.6, -0.35, 0.35)), float(np.clip(ey * 0.3, -0.2, 0.2)), 0.0)

def clip_tracks():
    out = {}
    L, R_ = ("upperarm_l", "upperarm_r") if not flipX else ("upperarm_r", "upperarm_l")
    FL, FR = ("foot_l", "foot_r") if not flipX else ("foot_r", "foot_l")
    for name in CLIPS:
        a = anims[name]
        dur = max(float(acc(s["input"]).reshape(-1)[-1]) for s in a["samplers"])
        n = max(2, int(round(dur * FPS)) + 1)
        tr = {k: [] for k in ["t", "hipsT", "hipsR", "spineR", "headR", "shR", "shL", "footR", "footL"]}
        for k in range(n):
            t = min(dur, k / FPS); sm = sample(a, t)
            dPel = dq(sm["pelvis"][1], ref["pelvis"][1]); dSp = dq(sm["spine_02"][1], ref["spine_02"][1]); dHd = dq(sm["Head"][1], ref["Head"][1])
            hips = slerp(IDQ, dPel, 0.5)
            spW = slerp(IDQ, dSp, 0.8)                       # xoay thế giới của spine
            spL = qmul(qinv(hips), spW)
            hdL = head_filter(qmul(qinv(dSp), dHd))            # đầu so với thân
            def arm(nm): return qmul(qinv(spW), slerp(IDQ, dq(sm[nm][1], ref[nm][1]), 0.9))
            rp = (sm["pelvis"][0] - ref["pelvis"][0]) * ROOT_SCALE
            ry = rp[1]
            if name not in ("Death01", "Roll") and ry < -SINK_KNEE:   # thân hạ quá sâu (Swim/Crouch/Push…) làm chân chìm vào bụng: nén mềm, tối đa SINK_KNEE+SINK_SOFT
                ry = -SINK_KNEE - SINK_SOFT * np.tanh((-ry - SINK_KNEE) / SINK_SOFT)
            hipsT = np.array([0.0, ry, rp[2]])
            def foot(fn):
                d = (sm[fn][0] - ref[fn][0]) * LEG_SCALE * FS
                d = np.array([np.clip(d[0], -0.08, 0.08), np.clip(d[1], -0.02, 0.16), np.clip(d[2], -0.2, 0.2)])
                return d - hipsT                               # cục bộ so với hips (hips không xoay quanh trục chân)
            tr["t"].append(t); tr["hipsT"].append(hipsT); tr["hipsR"].append(hips); tr["spineR"].append(spL); tr["headR"].append(hdL)
            tr["shR"].append(arm(R_)); tr["shL"].append(arm(L)); tr["footR"].append(foot(FR)); tr["footL"].append(foot(FL))
        out[name] = tr
    return out

# ---------- hình học ----------
def euler_mat(r):
    cx, cy, cz = [np.cos(x) for x in r]; sx, sy, sz = [np.sin(x) for x in r]
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rx @ Ry @ Rz   # three.js Euler XYZ: R = Rx·Ry·Rz

def cap_loops(p, n, u, idx, min_verts=6, max_size=0.45):
    """Tự sinh mảnh vá bịt mọi vòng biên (lỗ) có ≥ min_verts đỉnh: chỗ chân bị cắt, ổ vai trên thân, đầu hở của tay/chân, cổ.
    Vòng lỗ → tâm vòng + quạt tam giác; pháp tuyến = pháp tuyến mặt phẳng vòng hướng ra ngoài; UV lấy trung bình quanh vòng.
    Vòng nhỏ (mắt/mũi cắt rời, <min_verts) và vòng quá lớn (max_size) bị bỏ qua."""
    import collections
    key, mid, first = {}, [], {}
    for i, v in enumerate(p):
        k = tuple(np.round(v, 4)); m = key.setdefault(k, len(key)); mid.append(m); first.setdefault(m, i)
    E = collections.Counter()
    for t in idx.reshape(-1, 3):
        for x, y in ((0, 1), (1, 2), (2, 0)): E[tuple(sorted((mid[t[x]], mid[t[y]])))] += 1
    edges_b = [e for e, c in E.items() if c == 1]
    par = {}
    def f(x):
        par.setdefault(x, x)
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for a, b in edges_b: par[f(a)] = f(b)
    comps = collections.defaultdict(list)
    for e in edges_b: comps[f(e[0])].append(e)
    mesh_c = p.mean(0)
    P, N, U, Ix = [p], [n], [u], [idx]; base = len(p)
    for edges in comps.values():
        vs = sorted({x for e in edges for x in e})
        if len(vs) < min_verts: continue
        pts = np.array([p[first[x]] for x in vs])
        if (pts.max(0) - pts.min(0)).max() > max_size: continue
        c = pts.mean(0); uc = np.mean([u[first[x]] for x in vs], 0)
        w, V = np.linalg.eigh(np.cov((pts - c).T)); nn = V[:, 0]            # pháp tuyến mặt phẳng vòng
        if np.dot(nn, c - mesh_c) < 0: nn = -nn
        P.append(c[None]); N.append(nn[None]); U.append(uc[None]); ci = base; base += 1
        loc = {x: base + i for i, x in enumerate(vs)}
        tris = []
        for a, b in edges:
            pa, pb = p[first[a]], p[first[b]]
            tri = (ci, loc[a], loc[b])
            if np.dot(np.cross(pb - pa, c - pa), nn) < 0: tri = (ci, loc[b], loc[a])
            tris += list(tri)
        for x in vs: P.append(p[first[x]][None]); N.append(nn[None]); U.append(u[first[x]][None])
        base += len(vs); Ix.append(np.array(tris, int))
    return np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(Ix)

def build(animal, rig):
    P, N, U, I, W, JI = [], [], [], [], [], []
    base = 0
    jm = json.load(open(os.path.join(ANI, f"{animal}.json")))
    for part in ["body", "head", "armR", "armL", "footR", "footL"]:
        g = jm[part]; p = np.array(g["p"], float).reshape(-1, 3); n = np.array(g["n"], float).reshape(-1, 3); u = np.array(g["u"], float).reshape(-1, 2); idx = np.array(g["i"], int)
        t = rig.get(animal, {}).get(part)
        if t and not (all(abs(x) < 1e-5 for x in t["p"]) and all(abs(x) < 1e-5 for x in t["r"]) and all(abs(x - 1) < 1e-5 for x in t["s"])):
            M3 = euler_mat(t["r"]) @ np.diag(t["s"]); p = p @ M3.T + np.array(t["p"]); n = n @ np.linalg.inv(M3).T
            n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            if np.linalg.det(M3) < 0: idx = idx.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
        if part != "head":  # lưới pack hở ở chỗ cắt rời (đáy thân, ổ vai, đầu tay/chân) → tự vá; đầu giữ nguyên (lỗ nhỏ là mắt/mũi)
            p, n, u, idx = cap_loops(p, n, u, idx, 6 if part == "body" else 8)
        p = p + np.array(REST[part])
        j = np.zeros((len(p), 4), np.uint8); w = np.zeros((len(p), 4), np.float32)
        if part == "body":
            s = np.clip((p[:, 1] + 0.7) / 0.5, 0, 1); s = s * s * (3 - 2 * s)
            j[:, 0] = BI["hips"]; j[:, 1] = BI["spine"]; w[:, 0] = 1 - s; w[:, 1] = s
        else:
            j[:, 0] = BI[{"head": "head", "armR": "shoulderR", "armL": "shoulderL", "footR": "footR", "footL": "footL"}[part]]; w[:, 0] = 1
        P.append(p); N.append(n); U.append(np.stack([u[:, 0], 1 - u[:, 1]], 1)); I.append(idx + base); W.append(w); JI.append(j); base += len(p)
    return [np.concatenate(x) for x in (P, N, U, I, W, JI)]

def write_glb(animal, geom, tracks, tex_path, out):
    P, N, U, I, W, JI = geom
    g = GLTF2(); blob = bytearray()
    def view(data, target=None):
        while len(blob) % 4: blob.append(0)
        off = len(blob); blob.extend(data.tobytes())
        g.bufferViews.append(BufferView(buffer=0, byteOffset=off, byteLength=data.nbytes, target=target)); return len(g.bufferViews) - 1
    def accessor(data, ctype, typ, target=None, minmax=False):
        bv = view(data, target); a = Accessor(bufferView=bv, componentType=ctype, count=int(data.shape[0]), type=typ)
        if minmax: a.min = np.atleast_1d(data.min(0)).tolist(); a.max = np.atleast_1d(data.max(0)).tolist()
        g.accessors.append(a); return len(g.accessors) - 1
    f32 = np.float32
    pa = accessor(P.astype(f32), 5126, "VEC3", 34962, True); na = accessor(N.astype(f32), 5126, "VEC3", 34962); ua = accessor(U.astype(f32), 5126, "VEC2", 34962)
    ja = accessor(JI.astype(np.uint8), 5121, "VEC4", 34962); wa = accessor(W.astype(f32), 5126, "VEC4", 34962)
    ia = accessor(I.astype(np.uint32).reshape(-1), 5125, "SCALAR", 34963)
    # ảnh + vật liệu
    jpg = np.frombuffer(open(tex_path, "rb").read(), np.uint8); ibv = view(jpg)
    g.images.append(GImage(bufferView=ibv, mimeType="image/jpeg")); g.samplers.append(Sampler(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497))
    g.textures.append(Texture(source=0, sampler=0))
    g.materials.append(Material(name=animal, pbrMetallicRoughness=PbrMetallicRoughness(baseColorTexture=TextureInfo(index=0), metallicFactor=0, roughnessFactor=1), doubleSided=False))
    g.meshes.append(Mesh(name=animal, primitives=[Primitive(attributes=Attributes(POSITION=pa, NORMAL=na, TEXCOORD_0=ua, JOINTS_0=ja, WEIGHTS_0=wa), indices=ia, material=0)]))
    # nodes: 0 = root, 1.. = xương, cuối = mesh
    g.nodes.append(Node(name="Rig", children=[]))
    wpos = {b[0]: np.array(b[2], float) for b in BONES}
    for name, par, wp in BONES:
        lp = wpos[name] - (wpos[par] if par else 0)
        g.nodes.append(Node(name=name, translation=[float(x) for x in lp], children=[]))
    for name, par, _ in BONES:
        (g.nodes[1 + BI[par]] if par else g.nodes[0]).children.append(1 + BI[name])
    mesh_node = len(g.nodes); g.nodes.append(Node(name=animal, mesh=0, skin=0)); g.nodes[0].children.append(mesh_node)
    ibm = np.zeros((len(BONES), 4, 4), f32)
    for i, (name, _, wp) in enumerate(BONES):
        m = np.eye(4); m[:3, 3] = -np.array(wp); ibm[i] = m.T   # glTF cột-chính: lưu theo cột
    g.skins.append(Skin(joints=[1 + i for i in range(len(BONES))], inverseBindMatrices=accessor(ibm, 5126, "MAT4"), skeleton=0))
    g.scenes.append(Scene(nodes=[0])); g.scene = 0
    # animation
    for cname, tr in tracks.items():
        an = Animation(name=cname); ta = accessor(np.array(tr["t"], f32), 5126, "SCALAR", None, True)
        def add(node_i, path, arr, typ):
            si = len(an.samplers); data = np.array(arr, f32)
            an.samplers.append(AnimationSampler(input=ta, output=accessor(data, 5126, typ), interpolation="LINEAR"))
            an.channels.append(AnimationChannel(sampler=si, target=AnimationChannelTarget(node=node_i, path=path)))
        add(1 + BI["hips"], "translation", [t + (wpos["hips"] - 0) for t in tr["hipsT"]], "VEC3")  # hips: vị trí nghỉ + delta
        for key, bone in (("hipsR", "hips"), ("spineR", "spine"), ("headR", "head"), ("shR", "shoulderR"), ("shL", "shoulderL")): add(1 + BI[bone], "rotation", tr[key], "VEC4")
        for key, bone in (("footR", "footR"), ("footL", "footL")):
            rest = wpos[bone] - wpos["hips"]; add(1 + BI[bone], "translation", [rest + d for d in tr[key]], "VEC3")
        g.animations.append(an)
    g.buffers.append(Buffer(byteLength=len(blob))); g.set_binary_blob(bytes(blob))
    os.makedirs(os.path.dirname(out), exist_ok=True); g.save_binary(out)

if __name__ == "__main__":
    ids = sys.argv[2:]
    rig = json.load(open(os.path.join(ANI, "rig.json"))) if os.path.exists(os.path.join(ANI, "rig.json")) else {}
    if ids == ["ALL"]: ids = [f[:-5] for f in sorted(os.listdir(ANI)) if f.endswith(".json") and f not in ("meta.json", "rig.json", "clips.json")]
    tracks = clip_tracks()
    for a in ids:
        out = os.path.join(OUTD, f"{a}.glb")
        write_glb(a, build(a, rig), tracks, os.path.join(ANI, f"{a}.jpg"), out)
        print("wrote", out, round(os.path.getsize(out) / 1024), "KB")
