// Cân bằng tính năng V4 bằng bot-vs-bot (solo 4 đội): bounty, rương nguyền, rương nặng, vũ khí.
// Chỉ so SÁNH giữa các biến thể (bot không biết phối hợp/ping), không thay cho thử người thật.
//   BALANCE_MATCHES=24 BALANCE_SEC=300 npx tsx test/balance-v4.ts
import { ANIMALS, BOUNTY, MAPS, OBJECTIVE, PROFILES, WEAPONS, TEAM_COUNT, type AnimalId, type MapId } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const N = Number(process.env.BALANCE_MATCHES ?? 24), SEC = Number(process.env.BALANCE_SEC ?? 300);
const ids = Object.keys(ANIMALS) as AnimalId[], maps = Object.keys(MAPS) as MapId[];
const base = { chance: OBJECTIVE.cursedChance, reward: BOUNTY.lead, crate: WEAPONS.crateEverySec, first: WEAPONS.crateFirstSec };
type Variant = { name: string; cursed: number; bounty: number; heavy: boolean; crates: boolean };
const variants: Variant[] = [
  { name: "gốc (không nguyền/bounty/thùng)", cursed: 0, bounty: 0, heavy: false, crates: false },
  { name: "bounty", cursed: 0, bounty: base.reward, heavy: false, crates: false },
  { name: "bounty + nguyền", cursed: base.chance, bounty: base.reward, heavy: false, crates: false },
  { name: "bounty + nguyền + thùng vũ khí", cursed: base.chance, bounty: base.reward, heavy: false, crates: true },
  { name: "thẻ Rương Nặng", cursed: 0, bounty: base.reward, heavy: true, crates: false },
];
console.log(`Bot-vs-bot · ${N} trận solo · ${SEC}s/trận`);
for (const v of variants) {
  (OBJECTIVE as any).cursedChance = v.cursed; (BOUNTY as any).lead = v.bounty ? base.reward : 1e9;
  (WEAPONS as any).crateEverySec = v.crates ? base.crate : 1e9; (WEAPONS as any).crateFirstSec = v.crates ? base.first : 1e9;
  let seed = 424242; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const agg = { ended: 0, dur: 0, sold: 0, drops: 0, cursed: 0, heavy: 0, spread: 0, leadWins: 0, leadN: 0, bountyPaid: 0, dazes: 0 };
  for (let i = 0; i < N; i++) {
    const pool = [...ids].sort(() => rnd() - 0.5).slice(0, TEAM_COUNT);
    const m = new Match(`BV${i}`, "duo", "bot-0", false, PROFILES.hackathon_full, () => {}, maps[i % maps.length]);
    pool.forEach((a, t) => { const p = m.addPlayer(`bot-${t}`, `B${t}`, a, true, () => {}) as { team: number }; p.team = t; });
    await m.start("bot-0"); clearInterval((m as any).loop);
    (m as any).nextWeaponCrate = v.crates ? base.first : 1e9;
    if (v.heavy) (m as any).mapStats.heavy = 1;
    let lead = -1, bounty0 = 0;
    for (let k = 0; k < SEC * 60 && m.state === "playing"; k++) {
      (m as any).tick(1 / 60);
      if (k === 120 * 60) { const b = (m as any).vaults.map((x: { bank: number }) => x.bank); const mx = Math.max(...b); if (b.filter((x: number) => x === mx).length === 1 && mx >= 1) lead = b.indexOf(mx); }
    }
    const banks: number[] = (m as any).vaults.map((x: { bank: number }) => x.bank);
    const tot = banks.reduce((a, b) => a + b, 0) || 1, best = Math.max(...banks);
    if (m.state === "ended") { agg.ended++; agg.dur += m.time; } else agg.dur += SEC;
    agg.sold += m.tr.telemetry.sold.reduce((a: number, b: number) => a + b, 0); agg.drops += m.tr.telemetry.drops; agg.cursed += m.tr.telemetry.cursed; agg.heavy += m.tr.telemetry.heavy;
    agg.spread += (best - Math.min(...banks)) / tot; agg.dazes += m.stats.dazes;
    if (lead >= 0) { agg.leadN++; if (banks[lead] === best) agg.leadWins++; }
    void bounty0; m.destroy?.();
  }
  const f = (x: number) => (x / N).toFixed(2);
  console.log(`\n▶ ${v.name}\n  kết thúc sớm ${(agg.ended / N * 100).toFixed(0)}% · thời lượng TB ${(agg.dur / N).toFixed(0)}s · bán TB ${f(agg.sold)}/${f(agg.drops)} lần thả · nguyền ${f(agg.cursed)} · nặng ${f(agg.heavy)} · hạ gục TB ${f(agg.dazes)}\n  chênh lệch két (max−min)/tổng ${f(agg.spread)} · đội dẫn ở phút 2 thắng ${agg.leadN ? (agg.leadWins / agg.leadN * 100).toFixed(0) + "%" : "n/a"} (${agg.leadN} trận)`);
}
process.exit(0);
