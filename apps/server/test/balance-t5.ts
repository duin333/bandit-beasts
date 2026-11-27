// T5: nhịp trận — quét thời điểm thả rương (dropEverySec / firstDropAt) và bounty, đo "đội dẫn ở phút 2 thắng bao nhiêu %" (mục tiêu < 70%).
// Bot-vs-bot chỉ so sánh BIẾN THỂ với nhau; không thay cho thử người thật.
//   BALANCE_MATCHES=16 BALANCE_SEC=420 npx tsx test/balance-t5.ts
import { ANIMALS, BOUNTY, MAPS, OBJECTIVE, PROFILES, TEAM_COUNT, type AnimalId, type MapId } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const N = Number(process.env.BALANCE_MATCHES ?? 16), SEC = Number(process.env.BALANCE_SEC ?? 420);
const ids = Object.keys(ANIMALS) as AnimalId[], maps = Object.keys(MAPS) as MapId[];
const base = { every: OBJECTIVE.dropEverySec, first: OBJECTIVE.firstDropAt, lead: BOUNTY.lead };
const variants = (process.env.T5_VARIANTS ?? "90:15:1,60:15:1,60:15:0,45:15:1,60:30:1,120:15:1").split(",").map((s) => { const [e, f, b] = s.split(":").map(Number); return { every: e, first: f, bounty: b === 1 }; });
console.log(`T5 · ${N} trận solo · ${SEC}s/trận`);
for (const v of variants) {
  (OBJECTIVE as any).dropEverySec = v.every; (OBJECTIVE as any).firstDropAt = v.first; (BOUNTY as any).lead = v.bounty ? base.lead : 1e9;
  let seed = 424242; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  let leadN = 0, leadWins = 0, ended = 0, dur = 0, sold = 0;
  for (let i = 0; i < N; i++) {
    const pool = [...ids].sort(() => rnd() - 0.5).slice(0, TEAM_COUNT);
    const m = new Match(`T5${i}`, "duo", "bot-0", false, PROFILES.hackathon_full, () => {}, maps[i % maps.length]);
    pool.forEach((a, t) => { const p = m.addPlayer(`bot-${t}`, `B${t}`, a, true, () => {}) as { team: number }; p.team = t; });
    await m.start("bot-0"); clearInterval((m as any).loop);
    let lead = -1;
    for (let k = 0; k < SEC * 60 && m.state === "playing"; k++) {
      (m as any).tick(1 / 60);
      if (k === 120 * 60) { const b = (m as any).vaults.map((x: { bank: number }) => x.bank); const mx = Math.max(...b); if (b.filter((x: number) => x === mx).length === 1 && mx >= 1) lead = b.indexOf(mx); }
    }
    const banks: number[] = (m as any).vaults.map((x: { bank: number }) => x.bank);
    const winner = m.state === "ended" ? (m as any).winner as number : banks.indexOf(Math.max(...banks));
    if (m.state === "ended") { ended++; dur += m.time; } else dur += SEC;
    sold += m.tr.telemetry.sold.reduce((a: number, b: number) => a + b, 0);
    if (lead >= 0) { leadN++; if (winner === lead) leadWins++; }
    m.destroy?.();
  }
  console.log(`▶ drop mỗi ${v.every}s · lần đầu ${v.first}s · bounty ${v.bounty ? "bật" : "tắt"}: kết thúc ${(ended / N * 100).toFixed(0)}% · TB ${(dur / N).toFixed(0)}s · bán TB ${(sold / N).toFixed(1)} · đội dẫn ở phút 2 thắng ${leadN ? (leadWins / leadN * 100).toFixed(0) : "?"}% (${leadN} trận)`);
}
process.exit(0);
