// V4 §7: các lỗi đã sửa — treo thưởng khi rơi map, vũ khí thu lại khi chết, Đại tiệc tính một trận, kết thúc sớm, trả chủ phòng.
process.env.PARTY_BREAK_SEC = "0.05";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "v4f-"));
process.env.PROFSTORE_FILE = join(dir, "prof.json"); process.env.CHSTORE_FILE = join(dir, "ch.json"); process.env.REPLAY_OFF = "1";
import assert from "node:assert/strict";
import { OBJECTIVE, PROFILES, PHYS, type S2C } from "@bb/shared";
const { Match } = await import("../src/match.ts");
const { getStats } = await import("../src/profstore.ts");

// 1) Treo thưởng cũng tính khi người đó bị đẩy rơi khỏi map (trong 3s sau cú đánh); vũ khí bị thu lại khi rơi
{
  const got: S2C[] = [];
  const m = new Match("V4F1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  for (let i = 0; i < 8; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, (x) => got.push(x));
  await m.start("h0"); clearInterval((m as any).loop);
  const tick = (sec: number) => { for (let i = 0; i < Math.round(sec * 60) && m.state === "playing"; i++) (m as any).tick(1 / 60); };
  const P = (i: number) => m.players.get(`h${i}`)!;
  tick(OBJECTIVE.firstDropAt + OBJECTIVE.warnSec + 0.2);
  const t = m.tr.list[0]; t.kind = "normal";
  const bt = (i: number) => P(i).team;
  P(0).body!.setTranslation({ x: t.p[0], y: 1, z: t.p[2] }, true); tick(0.3);
  assert.equal(P(0).treasure, t.id, "h0 nhặt được rương");
  m.vaults[bt(0)].bank = 3; tick(0.1);
  assert.ok(m.bountyIds.has("h0"), "h0 đang bị treo thưởng");
  const hunter = [1, 2, 3, 4, 5, 6, 7].find((i) => bt(i) !== bt(0))!;
  P(0).weaponKind = "bat"; P(0).weaponHits = 2;
  P(0).lastHit = { id: `h${hunter}`, t: m.time };
  P(hunter).body!.setTranslation({ x: 40, y: 3, z: 40 }, true); // hunter đứng xa chỗ h0 ngã
  tick(0.1); P(0).lastHit = { id: `h${hunter}`, t: m.time };
  const bankH = m.vaults[bt(hunter)].bank;
  const crates0 = ((m as any).hazards as { k: string }[]).filter((h) => h.k === "crate").length;
  P(0).body!.setTranslation({ x: 0, y: PHYS.ringOutY - 5, z: 0 }, true);
  tick(0.1);
  const crates = ((m as any).hazards as { k: string; team?: number }[]).filter((h) => h.k === "crate");
  assert.equal(crates.length, crates0 + 1, "rơi khỏi map vì bị đánh → vẫn rơi thùng thưởng");
  assert.equal(crates[crates.length - 1].team, bt(hunter));
  assert.equal(m.vaults[bt(hunter)].bank, bankH, "Kho Báu không đổi");
  assert.equal(P(0).weaponHits, 0, "vũ khí bị thu lại khi rơi khỏi map");
  const ro = got.map((x) => (x.t === "snap" ? x.fx : [])).flat().filter((f) => f.k === "ringout" && f.id === "h0").pop();
  assert.equal(ro?.by, `h${hunter}`, "sự kiện rơi báo người đánh cuối (cho killcam)");
  console.log("✅ treo thưởng khi rơi map + thu vũ khí + killcam biết người đánh");
}

// 2) Đại tiệc: ba hiệp chỉ tính MỘT trận cho ví; chủ phòng được trả lại
{
  let cur = new Match("V4F2", "solo", "h0", false, PROFILES.hackathon_full, () => {});
  cur.party = true; cur.pool = ["harbor_sunset"] as never;
  const got: S2C[] = [];
  for (let i = 0; i < 4; i++) { const p = cur.addPlayer(`h${i}`, `P${i}`, "bear", false, (x) => got.push(x)) as { wallet?: string }; p.wallet = `W${i}`; }
  const wire = (m: InstanceType<typeof Match>) => { m.onRematch = (map) => { cur = m.rematch(map, () => {}); wire(cur); }; };
  wire(cur);
  const round = async (banks: number[], winner: number) => {
    await cur.start(cur.hostId); clearInterval((cur as any).loop);
    banks.forEach((b, t) => (cur.vaults[t].bank = b));
    (cur as any).end(winner);
    await new Promise((r) => setTimeout(r, 300));
  };
  await round([0, 3, 2, 5], 3); // đội 0 (của chủ phòng h0) thấp nhất → bị loại
  assert.equal(getStats("W1").matches, 0, "hiệp giữa chưa tính là một trận");
  assert.notEqual(cur.hostId, "h0", "chủ phòng bị loại: quyền chuyển cho người khác");
  await round([0, 0, 4, 5], 3);
  assert.equal(getStats("W2").matches, 0);
  await round([0, 0, 1, 5], 3);
  assert.equal(getStats("W3").matches, 1, "cả Đại tiệc = một trận");
  assert.equal(getStats("W3").wins, 1, "vô địch = một trận thắng");
  assert.equal(getStats("W0").matches, 1, "người bị loại sớm cũng được tính một trận");
  assert.equal(getStats("W0").wins, 0);
  const after = cur.rematch("harbor_sunset", () => {});
  assert.equal(after.hostId, "h0", "Đại tiệc xong: trả quyền chủ phòng");
  console.log("✅ Đại tiệc: một trận cho thống kê, trả chủ phòng");
}

// 3) Đại tiệc một người với bot: bị loại thì kết thúc sớm, không ngồi xem bot
{
  const got: S2C[] = [];
  const cur = new Match("V4F3", "solo", "h0", true, PROFILES.hackathon_full, () => {});
  cur.party = true; cur.pool = ["harbor_sunset"] as never;
  cur.addPlayer("h0", "P0", "bear", false, (x) => got.push(x));
  await cur.start("h0"); clearInterval((cur as any).loop);
  const mine = cur.players.get("h0")!.team;
  const banks = [4, 4, 4, 4]; banks[mine] = 0;
  const winner = (mine + 1) % 4; banks[winner] = 9;
  banks.forEach((b, t) => (cur.vaults[t].bank = b));
  (cur as any).end(winner);
  const p = got.filter((x) => x.t === "party").pop() as Extract<S2C, { t: "party" }>;
  assert.equal(p.champion, winner, "không còn người thật → kết thúc Đại tiệc ngay");
  assert.equal(cur.ps, null);
  const end = got.filter((x) => x.t === "end").pop() as Extract<S2C, { t: "end" }>;
  assert.ok(!end.partyMid, "không còn hiệp sau");
  console.log("✅ Đại tiệc: hết người thật thì kết thúc sớm");
}
process.exit(0);
