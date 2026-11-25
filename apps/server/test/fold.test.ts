// V4 §7 mục 18: bấm vào bản sao đối xứng phải về đúng hộp gốc (cùng phép xoay với sym4)
import assert from "node:assert/strict";
import { sym4 } from "@bb/shared";
const fold = (x: number, z: number, k: number): [number, number] => { const p = sym4({ kind: "block", pos: [x, 0, z], size: [1, 1, 1] } as never)[(4 - k) % 4].pos; return [p[0], p[2]]; };
for (const [bx, bz] of [[10, 5], [-7, 12], [3, -9]]) {
  const imgs = sym4({ kind: "block", pos: [bx, 0, bz], size: [1, 1, 1] } as never);
  for (let k = 0; k < 4; k++) { const [fx, fz] = fold(imgs[k].pos[0], imgs[k].pos[2], k); assert.ok(Math.hypot(fx - bx, fz - bz) < 1e-9, `k=${k} (${bx},${bz}) → (${fx},${fz})`); }
}
console.log("✅ trình sửa map: bấm bản sao đối xứng về đúng hộp gốc");
