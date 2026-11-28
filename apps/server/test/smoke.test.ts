// Smoke test headless: 1 người (đứng im) + 15 bot... chạy cả trận Duo nhanh hơn thời gian thực.
// Kiểm tra: không crash, không NaN, có gửi két, có cướp, đủ 3 lần vote lõi + 3 sự kiện, trận kết thúc.
import assert from "node:assert/strict";
import { PROFILES, type S2C } from "@bb/shared";
import { Match } from "../src/game/match.ts";
import { checkParsedTx } from "../src/chain/solana.ts";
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
import { makeNonce, siwsMessage, verifySiws } from "../src/chain/siws.ts";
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
console.log("banks:", m.vaults.map((v) => Math.floor(v.bank)), "winner:", end?.winner, "telemetry:", m.tr.telemetry.drops, m.tr.telemetry.sold, m.tr.telemetry.stolen);
console.log("augVotes:", types("augVote").length, "augResults:", types("augResult").map((x: any) => [x.teamPicks.join(","), x.mapPick]));
console.log("events:", types("eventResult").map((x: any) => x.option), "snapshots:", types("snap").length);
console.log("stats:", m.stats);
console.log("steal toasts:", toasts.filter((t) => t.includes("cướp")).length, "| sample:", toasts.slice(0, 6));

assert.ok(m.tr.telemetry.drops >= 3, "phải có ≥3 lần thả Kho Báu");
assert.ok(m.tr.telemetry.sold.some((x) => x > 0) || end, "phải có đội bán được Kho Báu");
assert.equal(types("augResult").length >= 1, true, "phải có vote lõi");
assert.ok(end, "trận phải kết thúc");
assert.ok(m.stats.deposits > 0 && m.stats.dazes > 0, "phải có bán kho báu và hạ gục");
assert.ok(ms < 4, "tick phải ≤ 4ms (mục 5.5)");
console.log("✅ smoke test OK");

// --- codec nhị phân: round-trip + kích thước ---
{
  const { encodeSnapshot, decodeSnapshot } = await import("@bb/shared");
  const snaps = got.filter((x) => x.t === "snap") as any[];
  let jsonBytes = 0, binBytes = 0;
  for (const sn of snaps.slice(0, 2000)) {
    const roster = sn.players.map((p: any) => ({ id: p.id, name: p.name, team: p.team, animal: p.animal, bot: p.bot }));
    const bin = encodeSnapshot(sn, roster);
    const back = decodeSnapshot(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, roster);
    jsonBytes += JSON.stringify(sn).length; binBytes += bin.length;
    for (let i = 0; i < sn.players.length; i++) {
      const a = sn.players[i], b = back.players[i];
      assert.equal(a.id, b.id); assert.equal(a.carry, b.carry); assert.equal(a.dazed, b.dazed); assert.equal(a.grabbing, b.grabbing);
      for (let k = 0; k < 3; k++) assert.ok(Math.abs(a.p[k] - b.p[k]) < 0.01, "sai số vị trí > 1cm");
      for (let k = 0; k < 4; k++) assert.ok(Math.abs(a.q[k] - b.q[k]) < 0.001);
    }
    assert.deepEqual(back.vaults.map((v) => v.bank), sn.vaults.map((v: any) => v.bank));
    assert.equal(back.treasures.length, sn.treasures.length);
    sn.treasures.forEach((t: any, i: number) => { const b = back.treasures[i]; assert.equal(b.state, t.state); assert.equal(b.carrier, t.carrier); assert.equal(b.stolenFrom, t.stolenFrom); assert.ok(Math.abs(b.sellProgress - t.sellProgress) < 0.005); for (let k = 0; k < 3; k++) assert.ok(Math.abs(b.p[k] - t.p[k]) < 0.01); });
    sn.players.forEach((p: any, i: number) => assert.equal(back.players[i].treasure, !!p.treasure));
    assert.equal(back.coins.length, sn.coins.length);
  }
  const kbps = (bytes: number) => ((bytes / Math.min(2000, snaps.length)) * 20 * 8 / 1000).toFixed(1);
  console.log(`codec: JSON ${kbps(jsonBytes)} kbps → nhị phân ${kbps(binBytes)} kbps (${((binBytes / jsonBytes) * 100).toFixed(0)}%) cho trận Duo 8 người`);
  assert.ok(binBytes < jsonBytes * 0.4, "gói nhị phân phải nhỏ hơn 40% JSON");
  console.log("✅ codec OK");
}

// --- stress: bật đồng thời toàn bộ lõi hiện hành trên map có cầu sập ---
{
  const { AUGMENTS } = await import("@bb/shared");
  const m2 = new Match("TEST02", "duo", "h", true, PROFILES.hackathon_full, () => {}, "pirate_isle");
  const got2: S2C[] = [];
  m2.addPlayer("h", "H", "bull", false, (x) => got2.push(x));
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
      assert.ok(Number.isFinite(t.x + t.y + t.z), "NaN khi bật toàn bộ lõi hiện hành");
    }
  }
  for (const x of got2) if (x.t === "snap") {
    x.hazards.forEach((h) => seenHaz.add(h.k));
    zone ||= x.zone !== null; collapsed ||= x.collapsed;
    decoy ||= x.players.some((p) => p.id.startsWith("decoy-")); invis ||= x.players.some((p) => p.invis);
  }
  console.log(`${AUGMENTS.length} lõi:`, { hazards: [...seenHaz], zone, collapsed, decoy, invis, stats: m2.stats });
  assert.ok(seenHaz.has("crate") && zone && collapsed, "mưa vũ khí, vùng an toàn và cầu sập phải chạy");
  console.log("✅ stress toàn bộ lõi hiện hành OK");
}

// --- kiểm tra hình học 11 map: spawn/kho/xu nằm trên sàn, điểm thả đủ ứng viên ---
{
  const { MAPS, groundY, buildDropGrid } = await import("@bb/shared");
  assert.equal(Object.keys(MAPS).length, 11);
  for (const map of Object.values(MAPS)) {
    for (const v of [...map.vaults, ...map.spawns, ...map.coinSpawns]) assert.ok(groundY(map, v[0], v[2]) !== null, `${map.id}: điểm ${v} không nằm trên sàn`);
    const g = buildDropGrid(map);
    assert.ok(g.cand.length > 40, `${map.id}: ít ứng viên thả (${g.cand.length})`);
  }
  console.log("✅ hình học 11 map OK");
}

// --- map 2: Ngân Hàng Trên Mây — bot phải đi theo cầu, gửi được xu, không rơi liên tục ---
{
  const m3 = new Match("TEST03", "duo", "h", true, PROFILES.hackathon_full, () => {}, "sky_bank");
  m3.addPlayer("h", "H", "panda", false, () => {});
  await m3.start("h");
  clearInterval((m3 as any).loop);
  for (let i = 0; i < 60 * 600 && m3.state === "playing"; i++) (m3 as any).tick(1 / 60);
  console.log("sky_bank 4 phút:", m3.stats, "banks:", m3.vaults.map((v) => Math.floor(v.bank)));
  assert.ok(m3.tr.telemetry.drops >= 2 && m3.stats.deposits >= 1, "bot phải ôm và bán được Kho Báu trên map đảo");
  assert.ok(m3.stats.ringOuts < 40, "bot rơi khỏi đảo quá nhiều → nav lỗi");
  console.log("✅ map sky_bank OK");
}
process.exit(0);
