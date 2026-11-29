// V4: rương nguyền (bán nổ choáng, không điểm), rương nặng (chậm, bán lâu, cần đồng đội), treo thưởng người dẫn đầu.
import assert from "node:assert/strict";
import { BOUNTY, OBJECTIVE, PROFILES, TREASURE_KINDS, encodeSnapshot, decodeSnapshot, type S2C } from "@bb/shared";
import { Match } from "../src/game/match.ts";
import { useFlatArena } from "./fixtures/arena.ts";

async function setup() {
  const got: S2C[] = [];
  const m = new Match("TK1", "duo", "h0", false, PROFILES.hackathon_full, () => {});
  useFlatArena(m);
  for (let i = 0; i < 8; i++) m.addPlayer(`h${i}`, `P${i}`, "bear", false, (x) => got.push(x));
  await m.start("h0");
  clearInterval((m as any).loop);
  m.map.sweepers = [];
  const tick = (sec: number) => { for (let i = 0; i < Math.round(sec * 60) && m.state === "playing"; i++) (m as any).tick(1 / 60); };
  const P = (i: number) => m.players.get(`h${i}`)!;
  const place = (i: number, x: number, z: number, y = 1) => { const b = P(i).body!; b.setTranslation({ x, y, z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); };
  const carry = (i: number, kind: "normal" | "cursed" | "heavy") => {
    tick(OBJECTIVE.firstDropAt + OBJECTIVE.warnSec + 0.2);
    const t = m.tr.list[0]; t.kind = kind;
    place(i, t.p[0], t.p[2]); tick(0.3);
    assert.equal(P(i).treasure, t.id, "phải nhặt được");
    return t;
  };
  return { m, got, tick, P, place, carry };
}
const team = (m: Match, i: number) => m.players.get(`h${i}`)!.team;

// 1) Rương nguyền: bán xong KHÔNG +1, nổ choáng người trong vòng nổ
{
  const { m, tick, P, place, carry, got } = await setup();
  const t = carry(0, "cursed");
  const tm = team(m, 0), [bx, , bz] = m.map.vaults[tm];
  place(0, bx, bz);
  const mate = [1, 2, 3, 4, 5, 6, 7].find((i) => team(m, i) === tm)!;
  const far = [1, 2, 3, 4, 5, 6, 7].find((i) => team(m, i) !== tm)!;
  place(mate, bx + 3, bz); place(far, 0, 0);
  const bank0 = m.vaults[tm].bank;
  for (let i = 0; i < 60 * 30 && m.tr.list.includes(t); i++) tick(1 / 60); // dừng ngay khi bán xong (choáng chỉ 1.5s)
  assert.ok(!m.tr.list.includes(t), "rương nguyền biến mất sau khi bán");
  const evs = got.filter((x) => x.t === "treasureEvent").map((x) => (x as { e: { k: string } }).e.k);
  assert.ok(evs.includes("cursed") && !evs.includes("sold"), "rương nguyền phát sự kiện riêng, không phải sold");
  assert.equal(m.vaults[tm].bank, bank0, "rương nguyền KHÔNG được điểm");
  assert.ok(m.isDazed(P(0)) && m.isDazed(P(mate)), "người trong vòng nổ bị choáng");
  assert.ok(!m.isDazed(P(far)), "người ở xa không bị choáng");
  console.log("✅ rương nguyền: không điểm, nổ choáng quanh két");
}

// 2) Rương nặng: chậm khi một mình, bình thường khi có đồng đội ≤ 2.5m, bán lâu hơn, không chuyền được
{
  const { m, tick, P, place, carry } = await setup();
  const t = carry(0, "heavy");
  const tm = team(m, 0);
  const mate = [1, 2, 3, 4, 5, 6, 7].find((i) => team(m, i) === tm)!;
  const me = m.pos(P(0));
  // A drop can itself be near (0,0); put the helper at the opposite arena corner.
  place(mate, me.x > 0 ? -45 : 45, me.z > 0 ? -45 : 45);
  assert.equal(m.tr.burdenOf(P(0)), "heavy", "một mình → nặng");
  place(mate, me.x + 1.5, me.z);
  assert.equal(m.tr.burdenOf(P(0)), true, "có đồng đội cùng khiêng → như rương thường");
  assert.equal(m.tr.pass(P(0)), false, "rương nặng không chuyền được");
  // bán: một mình ×1.5 lâu hơn
  const [bx, , bz] = m.map.vaults[tm];
  const sampleSec = OBJECTIVE.sellSec * 0.2;
  place(mate, 0, 0); place(0, bx, bz); tick(sampleSec);
  const alone = t.sellProgress;
  place(mate, bx + 1, bz);  const p0 = t.sellProgress; tick(sampleSec);
  const together = t.sellProgress - p0;
  assert.ok(t.sellProgress < 1 && m.tr.list.includes(t), "đo tốc độ trước khi rương bán xong");
  assert.ok(together > alone * 1.4, `có người khiêng cùng phải nhanh hơn rõ (một mình ${alone.toFixed(2)}, hai người ${together.toFixed(2)})`);
  console.log("✅ rương nặng: chậm / bán lâu / không chuyền, đồng đội cùng khiêng gỡ phạt");
}

// 3) Mã hoá kind qua snapshot nhị phân
{
  const { m, tick, carry } = await setup();
  const t = carry(0, "cursed");
  const snap = (m as any).buildSnapshotForTest?.() ?? null;
  const roster = [...m.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, animal: p.animal, bot: p.bot }));
  const s = { t: "snap" as const, time: 1, players: [], coins: [], vaults: [0, 1, 2, 3].map((i) => ({ team: i, bank: 0, cracked: false })), treasures: m.tr.snapshot(), ackSeq: 0, fx: [], hazards: [], zone: null, collapsed: false };
  const back = decodeSnapshot(encodeSnapshot(s as never, roster as never).buffer as ArrayBuffer, roster as never) as typeof s;
  assert.equal(back.treasures[0].kind, "cursed", "kind đi qua codec nhị phân");
  assert.equal(back.treasures[0].value, 1, "value không bị lẫn kind");
  assert.deepEqual(TREASURE_KINDS, ["normal", "cursed", "heavy"]);
  void snap; void tick; void t;
  console.log("✅ codec: kind rương");
}

// 4) Treo thưởng
{
  const { m, got, tick, P, place, carry } = await setup();
  const t = carry(0, "normal");
  const tm = team(m, 0);
  m.vaults[tm].bank = 3; // dẫn ≥ 2 so với các đội còn lại (0)
  tick(0.1);
  const b = got.filter((x) => x.t === "bounty").pop() as { ids: string[] } | undefined;
  assert.ok(b && b.ids.includes("h0"), "người ôm rương của đội dẫn đầu bị treo thưởng");
  const hunter = [1, 2, 3, 4, 5, 6, 7].find((i) => team(m, i) !== tm)!;
  const before = m.vaults[team(m, hunter)].bank;
  const crates0 = ((m as any).hazards as { k: string }[]).filter((h) => h.k === "crate").length;
  m.daze(P(0), P(hunter));
  assert.equal(m.vaults[team(m, hunter)].bank, before, "treo thưởng không cộng Kho Báu nữa");
  const crates = ((m as any).hazards as { k: string; p: number[]; team?: number; exUntil?: number }[]).filter((h) => h.k === "crate");
  assert.equal(crates.length, crates0 + 1, "hạ gục người treo thưởng → rơi một thùng vũ khí");
  const bc = crates[crates.length - 1];
  assert.equal(bc.team, team(m, hunter), "thùng dành cho đội hạ gục");
  // 5 giây đầu: đội khác đứng ngay thùng vẫn không nhặt được; đội hạ gục thì nhặt được
  const other = [1, 2, 3, 4, 5, 6, 7].find((i) => team(m, i) !== team(m, hunter) && team(m, i) !== tm)!;
  place(other, bc.p[0], bc.p[2]); (P(other) as any).body.setTranslation({ x: bc.p[0], y: bc.p[1], z: bc.p[2] }, true);
  tick(0.3);
  assert.equal(P(other).weaponHits + (P(other).panUntil > 0 ? 1 : 0), 0, "đội khác không nhặt được trong 5 giây");
  (P(other) as any).body.setTranslation({ x: 0, y: 30, z: 0 }, true);
  place(hunter, bc.p[0], bc.p[2]); (P(hunter) as any).body.setTranslation({ x: bc.p[0], y: bc.p[1], z: bc.p[2] }, true);
  tick(0.3);
  assert.ok(P(hunter).weaponHits > 0 || P(hunter).panUntil > 0, "đội hạ gục nhặt được ngay");
  // hồi 30s: choáng lần nữa liền sau đó không có thùng thứ hai
  const nCr = ((m as any).hazards as { k: string }[]).filter((h) => h.k === "crate").length;
  P(0).dazedUntil = 0; P(0).stunImmuneUntil = 0; m.tr.byCarrier(P(0)) ?? (P(0).treasure = t.id, t.carrier = "h0", t.state = "carried");
  m.daze(P(0), P(hunter));
  assert.equal(((m as any).hazards as { k: string }[]).filter((h) => h.k === "crate").length, nCr, "trong thời gian hồi không rơi thùng thứ hai");
  // đồng đội đánh nhau không có thưởng
  m.vaults[tm].bank = 0; tick(0.1);
  const b2 = got.filter((x) => x.t === "bounty").pop() as { ids: string[] };
  assert.equal(b2.ids.length, 0, "hết dẫn đầu → hết treo thưởng");
  console.log("✅ treo thưởng: đánh dấu, thưởng, hồi chiêu, tự gỡ");
}
process.exit(0);
