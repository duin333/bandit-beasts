#!/usr/bin/env python3
"""V4 §8 G1: đo hiệu năng bằng trình duyệt headless. Vào trận tập, chờ ổn định, lấy mẫu `renderer.info` + thời gian khung trong N giây.
Cần: server (cổng 2567) và vite (cổng 5199) đang chạy.   python3 scripts/perf-headless.py [map] [giây] [chất_lượng low|medium|high] [rộng] [cao]
Chú ý: SwiftShader (CPU) nên FPS/ms không đại diện GPU thật; draw call và tam giác thì độc lập thiết bị → dùng để so sánh trước/sau."""
import sys, time, json, statistics
from playwright.sync_api import sync_playwright
mp = sys.argv[1] if len(sys.argv) > 1 else "harbor_sunset"
secs = int(sys.argv[2]) if len(sys.argv) > 2 else 20
q = sys.argv[3] if len(sys.argv) > 3 else "medium"
W = int(sys.argv[4]) if len(sys.argv) > 4 else 1280
H = int(sys.argv[5]) if len(sys.argv) > 5 else 720
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": W, "height": H})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:5199/")
    pg.evaluate("(q)=>{localStorage.setItem('bb.name','Perf');localStorage.setItem('bb.settings',JSON.stringify({quality:q,showFps:true}));localStorage.setItem('bb.draft',JSON.stringify({maps:['%s']}))}" % mp, q)
    pg.reload(); time.sleep(5)
    pg.evaluate("()=>document.querySelector('[data-go=play]').click()"); time.sleep(1)
    pg.wait_for_selector("[data-practice]", state="attached"); pg.evaluate("()=>document.querySelector('[data-practice]').click()"); time.sleep(14)
    samples = []
    t0 = time.time()
    while time.time() - t0 < secs:
        s = pg.evaluate("()=>{const g=window.__gs;const i=g.renderer.info;return {calls:i.render.calls,tri:i.render.triangles,geo:i.memory.geometries,tex:i.memory.textures,cpu:g.cpuMs}}")
        samples.append(s); time.sleep(0.5)
    fr = pg.evaluate("()=>new Promise(r=>{const a=[];let l=performance.now();const f=()=>{const n=performance.now();a.push(n-l);l=n;a.length<120?requestAnimationFrame(f):r(a)};requestAnimationFrame(f)})")
    fr.sort()
    out = {"map": mp, "quality": q, "size": f"{W}x{H}", "calls_avg": round(statistics.mean(s["calls"] for s in samples)), "tri_k_avg": round(statistics.mean(s["tri"] for s in samples) / 1000),
           "geo": samples[-1]["geo"], "tex": samples[-1]["tex"], "cpu_ms_avg": round(statistics.mean(s["cpu"] for s in samples), 1), "frame_ms_avg": round(statistics.mean(fr), 1), "frame_ms_p95": round(fr[int(len(fr) * .95)], 1), "errors": errs[:3]}
    print(json.dumps(out, ensure_ascii=False)); b.close()
