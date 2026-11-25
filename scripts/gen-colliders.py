#!/usr/bin/env python3
"""Sinh bản vá va chạm map → packages/shared/src/maps/colliders.ts
 1) Prop trang trí không va chạm → thêm collider ẩn bám theo phần đặc thật của model.
 2) Hộp model có lối đi thật (cổng/mái/nhà kho…) → hộp gốc chỉ còn hình (ghost), phần đặc là các collider ẩn.
Chạy:  npx tsx apps/server/test/dump-maps.ts && python3 scripts/gen-colliders.py"""
import sys, os, json, math, numpy as np
__file__ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), "audit-collision.py"))
exec(open(__file__).read().split("maps = json.load")[0])
OUT = os.path.join(os.path.dirname(__file__), "../packages/shared/src/maps/colliders.ts")
maps = json.load(open("/tmp/maps.json"))
HEAD = 2.2   # chiều cao người (đi dưới mái/cổng được nếu cao hơn mức này)
C2 = 0.5     # độ phân giải ô collider (m)
def coarse(G, k=2):
    nx, nz = (G.shape[0] + k - 1) // k, (G.shape[1] + k - 1) // k; out = np.zeros((nx, nz), bool)
    for i in range(nx):
        for j in range(nz): out[i, j] = G[i*k:(i+1)*k, j*k:(j+1)*k].any()
    return out
def rects(G):
    """phủ ô True bằng hình chữ nhật (gộp dải ngang giống nhau liên tiếp)"""
    nx, nz = G.shape; res = []; open_runs = {}
    for j in range(nz + 1):
        runs = set()
        if j < nz:
            i = 0
            while i < nx:
                if G[i, j]:
                    k = i
                    while k < nx and G[k, j]: k += 1
                    runs.add((i, k)); i = k
                else: i += 1
        for r in list(open_runs):
            if r not in runs: res.append((r[0], open_runs.pop(r), r[1], j))
        for r in runs:
            if r not in open_runs: open_runs[r] = j
    return res  # (ix0, jz0, ix1, jz1) nửa mở theo ô
def world(rect, x0, z0, cell, ry):
    ix0, jz0, ix1, jz1 = rect
    lx0, lx1, lz0, lz1 = x0 + ix0 * cell, x0 + ix1 * cell, z0 + jz0 * cell, z0 + jz1 * cell
    c, s = math.cos(ry), math.sin(ry)
    pts = [(x * c + z * s, -x * s + z * c) for x in (lx0, lx1) for z in (lz0, lz1)]
    xs, zs = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), max(xs), min(zs), max(zs)
res = {}; log = []
for mid, m in maps.items():
    boxes = m["boxes"]; ghost = []; add = []
    keep = [m["spawns"], m["vaults"], m["coinSpawns"], m["dropPoints"]]
    pts = [p for g in keep for p in g]
    def near(x0, x1, z0, z1, pad=1.0):
        return any(x0 - pad < p[0] < x1 + pad and z0 - pad < p[2] < z1 + pad for p in pts)
    # 1) hộp model có lối đi thật
    for bi, b in enumerate(boxes):
        if not b.get("m") or b["kind"] in ("dock", "floor", "island", "bridge", "platform", "stair", "wall") and not b["m"].startswith(("factory/structure-wall", "fantasy/wall-block")): continue
        if b["kind"] in ("dock", "floor", "island", "bridge", "platform", "stair"): continue
        T = tris(b["m"])
        if T is None or b["size"][0] * b["size"][2] < 2.0 or min(b["size"][0], b["size"][2]) < 0.9 and b["kind"] != "wall": continue
        lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); sz = hi - lo
        ry = b.get("ry", 0); odd = round(ry / (math.pi / 2)) % 2 != 0
        tw, td = (b["size"][2], b["size"][0]) if odd else (b["size"][0], b["size"][2]); H = b["size"][1]
        V = (T - (lo + hi) / 2 * np.array([1, 0, 1]) - np.array([0, lo[1], 0])) * np.array([tw / (sz[0] or 1), H / (sz[1] or 1), td / (sz[2] or 1)])
        nx, nz = int(tw / CELL) + 1, int(td / CELL) + 1; x0, z0 = -tw / 2, -td / 2
        band = raster(V, x0, z0, nx, nz, 0.25, min(HEAD, H)); openf = open_air(band).sum() / (nx * nz)
        if openf < 0.35: continue
        solid = ~open_air(band)                                   # đặc + ruột kín
        up = raster(V, x0, z0, nx, nz, HEAD, H) if H > HEAD + 0.3 else np.zeros_like(band)
        up = up & ~solid
        bot = b["pos"][1] - H / 2; added = 0
        for G, y0, y1 in ((solid, bot, bot + H), (up, bot + HEAD, bot + H)):
            if y1 - y0 < 0.3 or not G.any(): continue
            for r in rects(coarse(G)):
                wx0, wx1, wz0, wz1 = world(r, x0, z0, CELL * 2, ry)
                wx0 += b["pos"][0]; wx1 += b["pos"][0]; wz0 += b["pos"][2]; wz1 += b["pos"][2]
                wx1 = min(wx1, wx0 + 99); 
                add.append([round((wx0 + wx1) / 2, 2), round((y0 + y1) / 2, 2), round((wz0 + wz1) / 2, 2), round(wx1 - wx0, 2), round(y1 - y0, 2), round(wz1 - wz0, 2)]); added += 1
        if added: ghost.append(bi); log.append(f"{mid}: hộp #{bi} {b['m']} → ghost + {added} collider")
    cur = [bb for i, bb in enumerate(boxes) if i not in set(ghost)] + [{"kind": "block", "pos": a[:3], "size": a[3:]} for a in add]
    # 2) prop không va chạm
    nprop = 0
    for pd in m["props"]:
        T = tris(pd["a"])
        if T is None: continue
        W = place_prop(T, pd); lo, hi = W.reshape(-1, 3).min(0), W.reshape(-1, 3).max(0)
        if floor_top(boxes, pd["p"][0], pd["p"][2]) is None: continue
        h = hi[1] - lo[1]
        if h < 0.7: continue
        y_lo, y_hi = lo[1] + 0.15, min(lo[1] + HEAD, hi[1])
        x0, z0 = lo[0], lo[2]; nx, nz = int((hi[0] - x0) / CELL) + 1, int((hi[2] - z0) / CELL) + 1
        G = raster(W, x0, z0, nx, nz, y_lo, y_hi)
        for ix, iz in zip(*np.nonzero(G)):
            if covered(cur, x0 + (ix + .5) * CELL, z0 + (iz + .5) * CELL, y_lo, y_hi): G[ix, iz] = False
        if G.sum() * CELL * CELL < 0.3: continue
        Rs = rects(coarse(G)); Rs = [r for r in Rs if (r[2]-r[0]) * (r[3]-r[1]) * (CELL*2)**2 >= 0.2]
        if len(Rs) > 3:  # quá rời rạc → 1 hộp bao
            ii, jj = np.nonzero(G); Rs = [(ii.min() // 2, jj.min() // 2, ii.max() // 2 + 1, jj.max() // 2 + 1)]
        for r in Rs:
            wx0, wx1, wz0, wz1 = x0 + r[0] * CELL * 2, x0 + r[2] * CELL * 2, z0 + r[1] * CELL * 2, z0 + r[3] * CELL * 2
            if near(wx0, wx1, wz0, wz1, 0.8): log.append(f"{mid}: bỏ collider {pd['a']} tại {[round(v,1) for v in pd['p']]} vì sát spawn/két/điểm thả"); continue
            y0, y1 = lo[1], min(hi[1], lo[1] + 3.0)
            a = [round((wx0 + wx1) / 2, 2), round((y0 + y1) / 2, 2), round((wz0 + wz1) / 2, 2), round(wx1 - wx0, 2), round(y1 - y0, 2), round(wz1 - wz0, 2)]
            add.append(a); cur.append({"kind": "block", "pos": a[:3], "size": a[3:]}); nprop += 1
    # đối xứng xoay 90° (công bằng 4 đội): chỉ giữ collider ở góc phần tư 0 rồi xoay ra 4 bản
    sym = []
    for a in add:
        cx, cz = a[0], a[2]
        if math.hypot(cx, cz) < 0.6:
            q = max(a[3], a[5]); sym.append([0, a[1], 0, q, a[4], q]); continue
        ang = math.atan2(cz, cx)
        if not (0 <= ang < math.pi / 2): continue
        x, z = cx, cz; sx, sz = a[3], a[5]
        for k in range(4):
            sym.append([round(x, 2), a[1], round(z, 2), sx, a[4], sz]); x, z = -z, x; sx, sz = sz, sx
    add = sym
    log.append(f"{mid}: +{nprop} collider cho prop, ghost {len(ghost)} hộp, tổng collider thêm {len(add)}")
    res[mid] = {"ghost": ghost, "add": add}
ts = "// Sinh tự động bởi scripts/gen-colliders.py — đừng sửa tay.\nexport const COLLIDERS: Record<string, { ghost: number[]; add: [number, number, number, number, number, number][] }> = " + json.dumps(res, separators=(",", ":")) + ";\n"
open(OUT, "w").write(ts); print("\n".join(log))

# ---- kiểm tra thông đường: spawn → mọi két, trước/sau khi vá (ô 0.5m, vật cao >1.9m so với mặt sàn = chắn) ----
def reach(m, boxes_extra, ghost):
    S = 0.5; N = 260; off = 65.0
    blk = np.zeros((N, N), bool)
    solids = [b for i, b in enumerate(m["boxes"]) if i not in ghost and b["kind"] not in ("dock", "floor", "island", "bridge", "stair", "platform")] + boxes_extra
    for b in solids:
        top = b["pos"][1] + b["size"][1] / 2
        if top < 1.9 and b["kind"] != "wall": continue         # nhảy qua được
        i0 = int((b["pos"][0] - b["size"][0] / 2 - 0.3 + off) / S); i1 = int((b["pos"][0] + b["size"][0] / 2 + 0.3 + off) / S)
        j0 = int((b["pos"][2] - b["size"][2] / 2 - 0.3 + off) / S); j1 = int((b["pos"][2] + b["size"][2] / 2 + 0.3 + off) / S)
        blk[max(i0, 0):i1 + 1, max(j0, 0):j1 + 1] = True
    def cell(p): return int((p[0] + off) / S), int((p[2] + off) / S)
    res = []
    for sp in m["spawns"][:4]:
        a = cell(sp); blk[a] = False; seen = np.zeros_like(blk); st = [a]; seen[a] = True
        while st:
            i, j = st.pop()
            for q in ((i+1,j),(i-1,j),(i,j+1),(i,j-1)):
                if 0 <= q[0] < N and 0 <= q[1] < N and not blk[q] and not seen[q]: seen[q] = True; st.append(q)
        res.append(sum(1 for v in m["vaults"] if seen[cell(v)]))
    return res, int(blk.sum())
print("\n== thông đường spawn→két (số két tới được / 4) trước → sau ==")
for mid, m in maps.items():
    r0 = reach(m, [], set()); r1 = reach(m, [{"kind": "block", "pos": a[:3], "size": a[3:]} for a in res[mid]["add"]], set(res[mid]["ghost"]))
    print(f"{mid:14s} trước {r0[0]} ô chắn {r0[1]:5d} | sau {r1[0]} ô chắn {r1[1]:5d}")
