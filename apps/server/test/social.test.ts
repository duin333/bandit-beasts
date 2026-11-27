// Ping / quick chat: chỉ đồng đội nhận, kiểm hợp lệ, giới hạn tốc độ, câu chat nhanh theo mã.
import assert from "node:assert/strict";
import { PROFILES } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const m = new Match("SOC1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
const got: Record<string, any[]> = {};
for (let i = 0; i < 4; i++) { got[`h${i}`] = []; const p = m.addPlayer(`h${i}`, `P${i}`, "bear", false, (x) => got[`h${i}`].push(x)) as { team: number }; p.team = i < 2 ? 0 : 1; }
await m.start("h0");
clearInterval((m as any).loop);
(m as any).tick(1 / 60);
const me = m.pos(m.players.get("h0")!);
const near: [number, number, number] = [me.x + 5, me.y, me.z + 5];
m.ping("h0", "danger", near);
assert.equal(got.h1.filter((x) => x.t === "ping").length, 1, "đồng đội nhận ping");
assert.equal(got.h0.filter((x) => x.t === "ping").length, 1, "người gửi cũng thấy ping của mình");
assert.equal(got.h2.filter((x) => x.t === "ping").length, 0, "đội khác KHÔNG nhận");
m.ping("h0", "go", near);
assert.equal(got.h1.filter((x) => x.t === "ping").length, 1, "giới hạn tốc độ: ping dồn bị bỏ");
(m as any).chatAt.clear();
for (const bad of [["xxx", near], ["go", [NaN, 0, 0]], ["go", [me.x + 500, 0, me.z]], ["go", "abc"], ["go", [1, 2]]] as const) {
  const before = got.h1.length; (m as any).chatAt.clear(); m.ping("h0", bad[0], bad[1]);
  assert.equal(got.h1.length, before, `ping sai bị bỏ: ${JSON.stringify(bad)}`);
}
m.quickChat("h0", "thanks");
assert.equal(got.h1.filter((x) => x.t === "qc" && x.code === "thanks").length, 1, "quick chat tới đồng đội");
assert.equal(got.h3.filter((x) => x.t === "qc").length, 0, "quick chat không tới đội khác");
m.quickChat("h0", "<script>");
assert.equal(got.h1.filter((x) => x.t === "qc").length, 1, "mã lạ bị bỏ");
console.log("✅ social: ping + quick chat");
process.exit(0);
