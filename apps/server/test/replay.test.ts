// V4 §3.9: server ghi replay (roster + snapshot + điểm nhấn), nén gzip, giải mã lại được, dọn sau 48h.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, utimesSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
process.env.REPLAY_DIR = mkdtempSync(join(tmpdir(), "rpl-"));
import { PROFILES, decodeSnapshot, type S2C } from "@bb/shared";
const { Match } = await import("../src/game/match.ts");
const { sweepReplays, replayExists, REPLAY_TTL_MS } = await import("../src/game/replay.ts");

const got: S2C[] = [];
const m = new Match("RPL1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
for (let i = 0; i < 4; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, (x) => got.push(x));
await m.start("h0");
clearInterval((m as any).loop);
for (let i = 0; i < 60 * 3; i++) (m as any).tick(1 / 60);
m.mark("steal", 1, "P1");
(m as any).end(0);
const end = got.filter((x) => x.t === "end").pop() as Extract<S2C, { t: "end" }>;
assert.equal(end.replayId, m.id, "end có replayId");
const { replayPending } = await import("../src/game/replay.ts");
await replayPending.get(m.id); // nén ghi nền
assert.ok(replayExists(m.id));
const buf = gunzipSync(readFileSync(join(process.env.REPLAY_DIR!, `${m.id}.bbr.gz`)));
assert.equal(buf.toString("ascii", 0, 4), "BBR1");
const hl = buf.readUInt32LE(4);
const header = JSON.parse(buf.toString("utf8", 8, 8 + hl));
assert.equal(header.id, m.id); assert.equal(header.mapId, m.map.id);
let o = 8 + hl, nS = 0, nR = 0; const marks: { k: string }[] = []; let roster: never[] = []; let lastT = 0;
while (o < buf.length) {
  const type = buf.readUInt8(o), len = buf.readUInt32LE(o + 1); o += 5;
  const data = buf.subarray(o, o + len); o += len;
  if (type === 0) { roster = JSON.parse(data.toString()); nR++; }
  else if (type === 1) { const ab = data.buffer.slice(data.byteOffset, data.byteOffset + data.length) as ArrayBuffer; const s = decodeSnapshot(ab, roster) as { time: number; players: unknown[] }; assert.ok(s.players.length === 4); assert.ok(s.time >= lastT); lastT = s.time; nS++; }
  else marks.push(JSON.parse(data.toString()));
}
assert.ok(nR >= 1 && nS > 30, `có roster + snapshot (roster ${nR}, snap ${nS})`);
assert.ok(marks.some((x) => x.k === "steal") && marks.some((x) => x.k === "win"), "có điểm nhấn");
// dọn sau 48h
const f = join(process.env.REPLAY_DIR!, `${m.id}.bbr.gz`);
assert.equal(sweepReplays(), 0);
const old = (Date.now() - REPLAY_TTL_MS - 60_000) / 1000; utimesSync(f, old, old);
assert.equal(sweepReplays(), 1); assert.ok(!existsSync(f));
console.log(`✅ replay: ${nS} snapshot, ${marks.length} điểm nhấn, dọn 48h`);
process.exit(0);
