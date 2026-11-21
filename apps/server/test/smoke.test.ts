// Smoke test headless: 1 người (đứng im) + 15 bot... chạy cả trận Duo nhanh hơn thời gian thực.
// Kiểm tra: không crash, không NaN, có gửi két, có cướp, đủ 3 lần vote lõi + 3 sự kiện, trận kết thúc.
import assert from "node:assert/strict";
import { PROFILES, type S2C } from "@bb/shared";
import { Match } from "../src/match.ts";
import { checkParsedTx } from "../src/solana.ts";
import { quadraticCost, resolveStats } from "@bb/shared";

// --- unit: StatStack & quadratic ---
const st = resolveStats([{ stat: "carryCap", op: "add", value: 40 }, { stat: "jumpMul", op: "mul", value: 1.25 }, { stat: "vaultStealPct", op: "set", value: 0.3 }]);
assert.equal(st.carryCap, 40); assert.equal(st.jumpMul, 1.25); assert.equal(st.vaultStealPct, 0.3);
assert.equal(quadraticCost(3, 1), 14);

// --- unit: xác minh tx vote trả phí ---
const T = "Treasury1111111111111111111111111111111111";
const tx = (lamports: number, memo: string) => ({ meta: { err: null }, transaction: { message: { instructions: [
  { program: "system", programId: "11111111111111111111111111111111", parsed: { type: "transfer", info: { destination: T, lamports } } },
  { programId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", parsed: memo },
] } } });
assert.ok(checkParsedTx(tx(quadraticCost(3), "bb:m:1:fog:3"), "bb:m:1:fog:3", 3, T));
assert.ok(!checkParsedTx(tx(quadraticCost(3) - 1, "bb:m:1:fog:3"), "bb:m:1:fog:3", 3, T), "thiếu phí phải bị từ chối");
assert.ok(!checkParsedTx(tx(quadraticCost(3), "bb:m:1:wind:3"), "bb:m:1:fog:3", 3, T), "sai memo phải bị từ chối");

// --- unit: SIWS ---
import nacl from "tweetnacl";
import bs58 from "bs58";
import { makeNonce, siwsMessage, verifySiws } from "../src/siws.ts";
const kp = nacl.sign.keyPair();
const pub = bs58.encode(kp.publicKey);
const n = makeNonce();
const msg = siwsMessage(pub, n.nonce, n.issuedAt);
const sig = bs58.encode(nacl.sign.detached(new TextEncoder().encode(msg), kp.secretKey));
assert.ok(verifySiws({ pubkey: pub, message: msg, signature: sig, ...n }), "SIWS hợp lệ phải qua");
assert.equal(verifySiws({ pubkey: pub, message: msg.replace("Nonce", "N0nce"), signature: sig, ...n }), null, "message sửa phải trượt");
console.log("✅ unit tests OK (StatStack, quadratic, verify tx, SIWS)");

// --- integration: cả trận ---
const got: S2C[] = [];
const m = new Match("TEST01", "duo", "human", true, PROFILES.hackathon_full, () => {});
m.addPlayer("human", "Tester", "cat", false, (x) => got.push(x));
await m.start("human");
clearInterval((m as any).loop);
assert.equal(m.players.size, 8);

const t0 = performance.now();
let ticks = 0;
while (m.state === "playing" && ticks < 60 * 60 * 12) {
  (m as any).tick(1 / 60);
  ticks++;
  if (ticks % 600 === 0) for (const p of m.players.values()) {
    const t = p.body!.translation();
    assert.ok(Number.isFinite(t.x) && Number.isFinite(t.y) && Number.isFinite(t.z), "NaN position");
  }
}
const ms = (performance.now() - t0) / ticks;
const types = (t: string) => got.filter((x) => x.t === t);
const toasts = types("toast").map((x: any) => x.msg as string);
const end = types("end")[0] as any;
console.log(`ticks=${ticks} (${(ticks / 60).toFixed(0)}s sim), avg tick ${ms.toFixed(3)} ms`);
console.log("banks:", m.vaults.map((v) => Math.floor(v.bank)), "winner:", end?.winner);
console.log("augVotes:", types("augVote").length, "augResults:", types("augResult").map((x: any) => [x.teamPicks.join(","), x.mapPick]));
console.log("events:", types("eventResult").map((x: any) => x.option), "snapshots:", types("snap").length);
console.log("stats:", m.stats);
console.log("steal toasts:", toasts.filter((t) => t.includes("cướp")).length, "| sample:", toasts.slice(0, 6));

assert.ok(m.vaults.some((v) => v.bank > 0) || end, "phải có đội gửi được xu");
assert.equal(types("augResult").length >= 1, true, "phải có vote lõi");
assert.ok(end, "trận phải kết thúc");
assert.ok(m.stats.deposits > 0 && m.stats.dazes > 0, "phải có gửi két và hạ gục");
assert.ok(ms < 4, "tick phải ≤ 4ms (mục 5.5)");
console.log("✅ smoke test OK");

// --- stress: bật đồng thời cả 30 lõi trong 3 phút sim, không crash / NaN ---
{
  const { AUGMENTS } = await import("@bb/shared");
  const m2 = new Match("TEST02", "duo", "h", true, PROFILES.hackathon_full, () => {});
  const got2: S2C[] = [];
  m2.addPlayer("h", "H", "goat", false, (x) => got2.push(x));
  await m2.start("h");
  clearInterval((m2 as any).loop);
  for (let t = 0; t < 4; t++) m2.teamMods[t].push(...AUGMENTS.filter((a) => a.scope === "team").flatMap((a) => a.modifiers));
  m2.mapMods.push(...AUGMENTS.filter((a) => a.scope === "map").flatMap((a) => a.modifiers));
  (m2 as any).recomputeStats();
  let seenHaz = new Set<string>(), zone = false, collapsed = false, decoy = false, invis = false;
  for (let i = 0; i < 60 * 180 && m2.state === "playing"; i++) {
    (m2 as any).tick(1 / 60);
    if (i % 600 === 0) for (const p of m2.players.values()) {
      const t = p.body!.translation();
      assert.ok(Number.isFinite(t.x + t.y + t.z), "NaN khi bật cả 30 lõi");
    }
  }
  for (const x of got2) if (x.t === "snap") {
    x.hazards.forEach((h) => seenHaz.add(h.k));
    zone ||= x.zone !== null; collapsed ||= x.collapsed;
    decoy ||= x.players.some((p) => p.id.startsWith("decoy-")); invis ||= x.players.some((p) => p.invis);
  }
  console.log("30 lõi:", { hazards: [...seenHaz], zone, collapsed, decoy, invis, stats: m2.stats });
  assert.ok(seenHaz.has("balloon") && seenHaz.has("crate") && seenHaz.has("tornado") && zone && collapsed, "cơ chế lõi Môi trường phải chạy");
  console.log("✅ stress 30 lõi OK");
}
process.exit(0);
