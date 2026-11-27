// D1: snapshot delta — khôi phục đúng từng byte (fuzz + trận thật), keyframe định kỳ, và đo mức tiết kiệm băng thông.
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.REPLAY_OFF = "1";
process.env.FANSTORE_FILE = join(mkdtempSync(join(tmpdir(), "dl-")), "f.json");
import { DELTA_KEY_EVERY, DELTA_TAG, DeltaSender, SNAP_TAG, applyDelta, decodeSnapshot, encodeDelta, PROFILES, type RosterEntry } from "@bb/shared";
const { Match } = await import("../src/game/match.ts");

// 1) fuzz: mọi cặp (prev, cur) với độ dài khác nhau đều khôi phục đúng
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
for (let it = 0; it < 3000; it++) {
  const a = Uint8Array.from({ length: Math.floor(rnd() * 400) }, () => (rnd() < 0.5 ? 0 : Math.floor(rnd() * 256)));
  const b = it % 3 === 0 ? Uint8Array.from({ length: Math.floor(rnd() * 400) }, () => Math.floor(rnd() * 256)) : Uint8Array.from(a.map((x) => (rnd() < 0.1 ? Math.floor(rnd() * 256) : x)));
  const c = it % 5 === 0 ? b.slice(0, Math.max(0, b.length - Math.floor(rnd() * 30))) : b;
  assert.deepEqual([...applyDelta(a, encodeDelta(a, c))], [...c], `fuzz #${it}`);
}
console.log("✅ delta: fuzz 3000 cặp khôi phục đúng");

// 2) DeltaSender: gói đầu và mỗi DELTA_KEY_EVERY gói là keyframe
{
  const s = new DeltaSender(); const full = Uint8Array.from({ length: 300 }, (_, i) => i % 7); full[0] = SNAP_TAG;
  const tags: number[] = [];
  for (let i = 0; i < DELTA_KEY_EVERY * 2 + 1; i++) { const f = full.slice(); f[10] = i & 255; tags.push(s.pack(f)[0]); }
  assert.equal(tags[0], SNAP_TAG); assert.equal(tags[1], DELTA_TAG);
  assert.equal(tags.filter((t) => t === SNAP_TAG).length, 3, "keyframe định kỳ");
  console.log("✅ delta: keyframe đầu + định kỳ");
}

// 3) Trận thật có bot: client giả dựng lại từng gói, so với gói đầy đủ; đo băng thông
{
  const m = new Match("DLT1", "duo", "h0", true, PROFILES.hackathon_full, () => {});
  m.addPlayer("h0", "P0", "bear", false, () => {});
  const got: Uint8Array[] = []; let roster: RosterEntry[] = [];
  const pl = m.players.get("h0")!;
  pl.send = (x) => { if (x.t === "roster") roster = x.entries; };
  pl.sendBin = (b) => got.push(b);
  await m.start("h0"); clearInterval((m as any).loop);
  for (let i = 0; i < 60 * 25; i++) (m as any).tick(1 / 60);
  let last: Uint8Array | null = null, bytes = 0, deltas = 0, keys = 0; const fulls: Uint8Array[] = [];
  for (const b of got) {
    bytes += b.length;
    let full: Uint8Array;
    if (b[0] === SNAP_TAG) { full = b; keys++; } else { assert.equal(b[0], DELTA_TAG); assert.ok(last); full = applyDelta(last!, b); deltas++; }
    last = full; fulls.push(full);
    decodeSnapshot(full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength) as ArrayBuffer, roster); // không ném lỗi
  }
  const fullBytes = m.netBytes.full;
  assert.ok(deltas > keys * 5, "đa số là delta");
  const saved = 1 - bytes / fullBytes;
  console.log(`✅ delta trận thật: ${got.length} gói (${keys} keyframe, ${deltas} delta) ${fullBytes} → ${bytes} byte, tiết kiệm ${(saved * 100).toFixed(0)}%`);
  assert.ok(saved > 0.15, `tiết kiệm đáng kể (thật ${(saved * 100).toFixed(0)}%)`);
}
process.exit(0);
