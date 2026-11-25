// V4 §3.7 Đại tiệc: 3 hiệp, đội thấp nhất bị loại sau hiệp 1 & 2 (thành khán giả), hiệp cuối có nhà vô địch, người bị loại được trả lại.
process.env.PARTY_BREAK_SEC = "0.05";
import assert from "node:assert/strict";
import { PARTY, PROFILES, type S2C } from "@bb/shared";
import { Match } from "../src/match.ts";

const got: S2C[] = [];
let cur = new Match("PARTY1", "solo", "h0", false, PROFILES.hackathon_full, () => {});
cur.party = true; cur.pool = ["harbor_sunset"] as never;
for (let i = 0; i < 4; i++) cur.addPlayer(`h${i}`, `P${i}`, "bear", false, (x) => got.push(x));
const wire = (m: Match) => { m.onRematch = (map) => { cur = m.rematch(map, () => {}); wire(cur); }; };
wire(cur);
const runRound = async (banks: number[], winner: number) => {
  await cur.start(cur.hostId);
  clearInterval((cur as any).loop);
  assert.equal(cur.state, "playing");
  banks.forEach((b, t) => (cur.vaults[t].bank = b));
  (cur as any).end(winner);
  await new Promise((r) => setTimeout(r, 400));
};

// Hiệp 1: 4 đội, đội 3 thấp nhất → bị loại
await runRound([5, 3, 2, 0], 0);
let p = got.filter((x) => x.t === "party").pop() as Extract<S2C, { t: "party" }>;
assert.equal(p.round, 1); assert.equal(p.out, 3); assert.deepEqual(p.eliminated, [3]);
assert.ok(cur.ps && cur.ps.round === 2, "sang hiệp 2");
assert.ok(cur.spectators.has("h3") && !cur.players.has("h3"), "người của đội bị loại ngồi ghế khán giả");
assert.equal(cur.players.size, 3, "chỉ còn 3 đội, không thêm bot cho đội đã loại");
console.log("✅ hiệp 1: loại đội thấp nhất");

// Hiệp 2: còn 3 đội, đội 1 thấp nhất → bị loại
await runRound([4, 0, 2, 0], 0);
p = got.filter((x) => x.t === "party").pop() as Extract<S2C, { t: "party" }>;
assert.equal(p.round, 2); assert.equal(p.out, 1); assert.deepEqual(p.eliminated.sort(), [1, 3]);
assert.ok(cur.spectators.has("h1") && cur.spectators.has("h3"));
console.log("✅ hiệp 2: loại tiếp");

// Hiệp cuối: 2 đội; có nhà vô địch; mọi người được trả lại ghế người chơi sau đó
await runRound([5, 0, 3, 0], 0);
p = got.filter((x) => x.t === "party").pop() as Extract<S2C, { t: "party" }>;
assert.equal(p.round, PARTY.rounds); assert.equal(p.champion, 0);
assert.equal(cur.ps, null);
// kết thúc Đại tiệc → vote map/rematch bình thường: gọi thẳng rematch để kiểm trả người
const after = cur.rematch("harbor_sunset", () => {});
assert.equal(after.players.size, 4, "người bị loại được trả về làm người chơi");
assert.equal(after.spectators.size, 0);
console.log("✅ hiệp cuối: vô địch + trả người bị loại");
process.exit(0);
