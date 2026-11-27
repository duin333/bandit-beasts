// N5: rớt mạng giữa trận → bot giữ chỗ; quay lại đúng token trong hạn thì lấy lại nhân vật, sai token / hết hạn thì không.
import assert from "node:assert/strict";
import { PROFILES } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const m = new Match("RSM1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
for (let i = 0; i < 2; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, () => {});
await m.start("h0");
clearInterval((m as any).loop);
const P = m.players.get("h1")!;
P.resumeToken = "tok123";
m.removePlayer("h1", true);
assert.equal(P.bot, true, "bot thay thế khi rớt mạng");
assert.ok(P.name.endsWith("(bot)"));
const got: string[] = [];
assert.equal(m.resumePlayer("sai", () => {}), null, "sai token bị từ chối");
const back = m.resumePlayer("tok123", (x) => got.push(x.t));
assert.equal(back, P, "đúng token lấy lại đúng nhân vật");
assert.equal(P.bot, false);
assert.equal(P.name, "P1");
m.resync(P);
assert.ok(got.includes("start"), "gửi lại start để client vào lại trận");
// hết hạn
const Q = m.players.get("h0")!;
Q.resumeToken = "tokQ";
m.removePlayer("h0", true);
Q.resumeUntil = Date.now() - 1;
assert.equal(m.resumePlayer("tokQ", () => {}), null, "quá hạn giữ chỗ thì không vào lại được");
// thoát chủ động (không resumable) không để lại token
const m2 = new Match("RSM2", "duo", "h0", false, PROFILES.hackathon_full, () => {});
for (let i = 0; i < 2; i++) m2.addPlayer(`h${i}`, `P${i}`, "bear", false, () => {});
await m2.start("h0"); clearInterval((m2 as any).loop);
const R = m2.players.get("h1")!; R.resumeToken = "tokR";
m2.removePlayer("h1", false);
assert.equal(m2.resumePlayer("tokR", () => {}), null, "rời chủ động không được giữ chỗ");
console.log("✅ resume: giữ chỗ, vào lại, hết hạn, rời chủ động");
process.exit(0);
