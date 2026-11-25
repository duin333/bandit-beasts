#!/usr/bin/env python3
"""Đóng gói mô hình thú JSON → nhị phân gọn (V4 §8 A2).
JSON nguồn: apps/web/public/assets/animals/<id>.json (do scripts/build-animals.py sinh) → <id>.abin cùng thư mục.
Định dạng: "BBA1" | u32 độ dài header | header JSON {parts:[{name,nv,ni,min,max}]} | với mỗi phần:
  position Int16×3×nv (lượng tử hoá theo hộp bao min..max) | uv Uint16×2×nv (0..1) | normal Int8×3×nv | index Uint16×ni  (mỗi đoạn căn 4 byte)
Chạy:  python3 scripts/pack-animals.py
"""
import json, struct, sys, glob, os
D = os.path.join(os.path.dirname(__file__), "../apps/web/public/assets/animals")
def pad(b): return b + b"\0" * (-len(b) % 4)
tot_j = tot_b = 0
for f in sorted(glob.glob(os.path.join(D, "*.json"))):
    nm = os.path.basename(f)[:-5]
    if nm in ("rig", "anim", "clips", "meta"): continue
    j = json.load(open(f))
    parts, blob = [], b""
    for k, d in j.items():
        p, u, n, ix = d["p"], d["u"], d["n"], d["i"]
        nv = len(p) // 3
        assert max(ix) < 65536
        mn = [min(p[a::3]) for a in range(3)]; mx = [max(p[a::3]) for a in range(3)]
        ext = [max(1e-9, mx[a] - mn[a]) for a in range(3)]
        q = [round((p[i] - mn[i % 3]) / ext[i % 3] * 65535) - 32768 for i in range(len(p))]
        blob += pad(struct.pack(f"<{len(q)}h", *q))
        blob += pad(struct.pack(f"<{len(u)}H", *[min(65535, max(0, round(x * 65535))) for x in u]))
        blob += pad(struct.pack(f"<{len(n)}b", *[max(-127, min(127, round(x * 127))) for x in n]))
        blob += pad(struct.pack(f"<{len(ix)}H", *ix))
        parts.append({"name": k, "nv": nv, "ni": len(ix), "min": mn, "max": mx})
    head = json.dumps({"parts": parts}).encode()
    head += b" " * (-len(head) % 4)
    out = b"BBA1" + struct.pack("<I", len(head)) + head + blob
    open(os.path.join(D, nm + ".abin"), "wb").write(out)
    tot_j += os.path.getsize(f); tot_b += len(out)
print(f"JSON {tot_j/1e6:.2f} MB → abin {tot_b/1e6:.2f} MB")
