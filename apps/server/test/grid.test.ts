// M2: lưới không gian cho va chạm dự đoán phải cho kết quả GIỐNG HỆT duyệt toàn bộ hộp.
import assert from "node:assert/strict";
import { MAPS, PHYS, predictStep, resolveStats, type PredState } from "@bb/shared";
let total = 0, tG = 0, tL = 0;
for (const id of Object.keys(MAPS) as (keyof typeof MAPS)[]) {
  const md = MAPS[id];
  const boxes = md.boxes.filter((b) => !b.ghost);
  const stats = resolveStats([]);
  const mk = (): PredState => ({ x: md.vaults[0][0] * 0.6, y: 3, z: md.vaults[0][2] * 0.6, vx: 0, vy: 0, vz: 0, grounded: false, jumps: 0 } as PredState);
  const a = mk(), b = mk();
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  let pj = false, pj2 = false, mx = 0, mz = 0, run = false;
  for (let i = 0; i < 1500; i++) {
    if (i % 40 === 0) { const t = rnd() * 6.28; mx = Math.sin(t); mz = Math.cos(t); run = rnd() < 0.5; }
    const jump = i % 55 === 0;
    const base = { animal: "bear" as const, stats, carry: 0, scale: 1, gravity: PHYS.gravity, slippery: false, zones: md.zones };
    let t0 = performance.now();
    predictStep(a, 1 / 60, { mx, mz, run, jump }, pj, { ...base, boxes });
    tG += performance.now() - t0; pj = jump;
    t0 = performance.now();
    predictStep(b, 1 / 60, { mx, mz, run, jump }, pj2, { ...base, boxes: [], extra: boxes }); // không lưới: duyệt tuyến tính
    tL += performance.now() - t0; pj2 = jump;
    assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9 && Math.abs(a.z - b.z) < 1e-9, `${id} bước ${i}: lưới ≠ tuyến tính`);
    if (a.y < -20) { Object.assign(a, mk()); Object.assign(b, mk()); }
    total++;
  }
}
console.log(`✅ lưới không gian khớp tuyến tính (${total} bước, mọi map) · lưới ${tG.toFixed(0)}ms vs tuyến tính ${tL.toFixed(0)}ms`);
