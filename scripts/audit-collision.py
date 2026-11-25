#!/usr/bin/env python3
"""Soát va chạm map: (1) props (KHÔNG va chạm) to/cao mà không có collider → đi xuyên được;
(2) hộp có model (collider đặc) nhưng model có khoảng trống đi lọt → "thấy đường mà bị chặn".
Dùng: tsx apps/server/test/dump-maps.ts (xuất /tmp/maps.json) rồi  python3 scripts/audit-collision.py [mapId]"""
import json, sys, os, math, numpy as np
from pygltflib import GLTF2
PROPS = os.path.join(os.path.dirname(__file__), "../apps/web/public/assets/props")
CELL = 0.25
_cache = {}
def quat_mat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 0], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 0], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y), 0], [0, 0, 0, 1]])
def tris(key):
    if key in _cache: return _cache[key]
    p = os.path.join(PROPS, key + ".glb")
    if not os.path.exists(p): _cache[key] = None; return None
    g = GLTF2().load(p); blob = g.binary_blob(); out = []
    def acc(i):
        a = g.accessors[i]; bv = g.bufferViews[a.bufferView]
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a.type]
        dt = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a.componentType]
        return np.frombuffer(blob, dtype=dt, count=a.count * n, offset=(bv.byteOffset or 0) + (a.byteOffset or 0)).reshape(a.count, n)
    def walk(ni, M):
        n = g.nodes[ni]; L = np.eye(4)
        if n.matrix: L = np.array(n.matrix).reshape(4, 4).T
        else:
            T = np.eye(4); T[:3, 3] = n.translation or [0, 0, 0]
            R = quat_mat(n.rotation or [0, 0, 0, 1]); S = np.diag(list(n.scale or [1, 1, 1]) + [1])
            L = T @ R @ S
        W = M @ L
        if n.mesh is not None:
            for pr in g.meshes[n.mesh].primitives:
                P = acc(pr.attributes.POSITION).astype(float); P = (W @ np.c_[P, np.ones(len(P))].T).T[:, :3]
                I = acc(pr.indices).reshape(-1) if pr.indices is not None else np.arange(len(P))
                out.append(P[I].reshape(-1, 3, 3))
        for c in n.children or []: walk(c, W)
    for ni in g.scenes[g.scene or 0].nodes: walk(ni, np.eye(4))
    _cache[key] = np.concatenate(out) if out else None
    return _cache[key]
def raster(T, x0, z0, nx, nz, y_lo, y_hi):
    """lưới chiếm chỗ XZ: lấy mẫu dày (≤ nửa ô) trên từng tam giác, giữ điểm có y trong [y_lo,y_hi]"""
    G = np.zeros((nx, nz), bool)
    for t in T:
        if t[:, 1].max() < y_lo or t[:, 1].min() > y_hi: continue
        e = max(np.linalg.norm(t[0]-t[1]), np.linalg.norm(t[1]-t[2]), np.linalg.norm(t[2]-t[0]))
        n = max(2, int(math.ceil(e / (CELL * 0.4))))
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1)); m = i + j <= n
        u, v = (i[m] / n)[:, None], (j[m] / n)[:, None]
        P = t[0] * u + t[1] * v + t[2] * (1 - u - v)
        P = P[(P[:, 1] >= y_lo) & (P[:, 1] <= y_hi)]
        if len(P) == 0: continue
        ix = ((P[:, 0] - x0) / CELL).astype(int); iz = ((P[:, 2] - z0) / CELL).astype(int)
        ok = (ix >= 0) & (ix < nx) & (iz >= 0) & (iz < nz)
        G[ix[ok], iz[ok]] = True
    return G
def open_air(G):
    """ô trống nối được ra ngoài (lối đi thật); ô trống bị bao kín (ruột container…) coi là đặc"""
    nx, nz = G.shape; seen = np.zeros_like(G); st = []
    for i in range(nx):
        for j in (0, nz - 1):
            if not G[i, j] and not seen[i, j]: seen[i, j] = True; st.append((i, j))
    for j in range(nz):
        for i in (0, nx - 1):
            if not G[i, j] and not seen[i, j]: seen[i, j] = True; st.append((i, j))
    while st:
        i, j = st.pop()
        for a, b in ((i+1,j),(i-1,j),(i,j+1),(i,j-1)):
            if 0 <= a < nx and 0 <= b < nz and not G[a, b] and not seen[a, b]: seen[a, b] = True; st.append((a, b))
    return seen
def place_prop(T, pd):
    lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); sz = hi - lo
    k = pd["h"] / (sz[1] or 1) if pd.get("h") else pd.get("s", 1)
    ry = pd.get("ry", 0); c, s = math.cos(ry), math.sin(ry)
    V = (T - np.array([0, lo[1], 0])) * k
    X = V[..., 0] * c + V[..., 2] * s; Z = -V[..., 0] * s + V[..., 2] * c
    W = np.stack([X + pd["p"][0], V[..., 1] + pd["p"][1], Z + pd["p"][2]], -1)
    return W
SOLID_KINDS = {"crate", "wall", "block", "platform", "stair", "bridge"}
def covered(boxes, x, z, y_lo, y_hi):
    for b in boxes:
        if b["kind"] in ("dock", "floor", "island"): continue
        if abs(x - b["pos"][0]) <= b["size"][0] / 2 + 0.05 and abs(z - b["pos"][2]) <= b["size"][2] / 2 + 0.05 and b["pos"][1] - b["size"][1] / 2 < y_hi and b["pos"][1] + b["size"][1] / 2 > y_lo: return True
    return False
def floor_top(boxes, x, z):
    t = None
    for b in boxes:
        if abs(x - b["pos"][0]) <= b["size"][0] / 2 and abs(z - b["pos"][2]) <= b["size"][2] / 2:
            h = b["pos"][1] + b["size"][1] / 2
            if b["kind"] in ("dock", "floor", "island", "bridge", "platform") and (t is None or h > t): t = h
    return t
maps = json.load(open("/tmp/maps.json")); only = sys.argv[1] if len(sys.argv) > 1 else None
for mid, m in maps.items():
    if only and mid != only: continue
    print(f"\n=== {mid} ===")
    boxes = m["boxes"]
    print("-- Prop không va chạm nhưng có thể đứng chặn đường (xuyên được):")
    rows = []
    for pd in m["props"]:
        T = tris(pd["a"])
        if T is None: continue
        W = place_prop(T, pd); lo, hi = W.reshape(-1, 3).min(0), W.reshape(-1, 3).max(0)
        base = floor_top(boxes, pd["p"][0], pd["p"][2])
        if base is None: continue                  # đứng ngoài sàn → không ai chạm
        h = hi[1] - lo[1]; wx, wz = hi[0] - lo[0], hi[2] - lo[2]
        if h < 0.7 or max(wx, wz) < 0.9: continue  # nhỏ/thấp: bỏ qua
        y_lo, y_hi = lo[1] + 0.15, min(lo[1] + 1.8, hi[1])
        x0, z0 = lo[0], lo[2]; nx, nz = int((hi[0] - x0) / CELL) + 1, int((hi[2] - z0) / CELL) + 1
        G = raster(W, x0, z0, nx, nz, y_lo, y_hi)
        occ = int(G.sum())
        if occ < 4: continue
        unc = 0
        for ix, iz in zip(*np.nonzero(G)):
            if not covered(boxes, x0 + (ix + .5) * CELL, z0 + (iz + .5) * CELL, y_lo, y_hi): unc += 1
        if unc / occ > 0.6: rows.append((unc * CELL * CELL, pd["a"], pd["p"], round(wx, 1), round(h, 1), round(wz, 1), round(unc / occ * 100)))
    for r in sorted(rows, reverse=True)[:25]: print(f"   {r[1]:28s} tại {[round(v,1) for v in r[2]]}  {r[3]}×{r[4]}×{r[5]}m  không-collider {r[6]}%  (diện tích {r[0]:.1f}m²)")
    print(f"   → {len(rows)} prop nghi xuyên được")
    print("-- Hộp có model nhưng thân model rỗng nhiều (có thể thấy đường mà bị chặn):")
    n2 = 0
    for b in boxes:
        if not b.get("m") or b["kind"] in ("dock", "floor", "island", "bridge", "platform", "stair"): continue
        T = tris(b["m"])
        if T is None: continue
        lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); sz = hi - lo
        ry = b.get("ry", 0); odd = round(ry / (math.pi / 2)) % 2 != 0
        tw, td = (b["size"][2], b["size"][0]) if odd else (b["size"][0], b["size"][2])
        V = (T - (lo + hi) / 2 * np.array([1, 0, 1]) - np.array([0, lo[1], 0])) * np.array([tw / (sz[0] or 1), b["size"][1] / (sz[1] or 1), td / (sz[2] or 1)])
        if b["size"][0] * b["size"][2] < 2.0 or min(b["size"][0], b["size"][2]) < 0.9: continue
        y_lo, y_hi = 0.25, min(1.9, b["size"][1])
        nx, nz = int(tw / CELL) + 1, int(td / CELL) + 1; x0, z0 = -tw / 2, -td / 2
        G = raster(V, x0, z0, nx, nz, y_lo, y_hi)
        tot = nx * nz; empty = open_air(G).sum() / tot
        if empty > 0.45: n2 += 1; print(f"   {b['m']:28s} hộp {[round(v,1) for v in b['pos']]} {b['size']}  hở lối đi {round(empty*100)}% ở tầm người")
    print(f"   → {n2} hộp nghi chặn vô lý")
