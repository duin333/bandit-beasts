// Công cụ cân bằng: cho bot đấu bot (chế độ solo, mỗi trận 4 thú ngẫu nhiên) và thống kê theo từng thú.
// Lưu ý: đây là bot, KHÔNG phải người — số liệu chỉ để phát hiện thú "quá mạnh/quá yếu" so với nhau, không thay cho thử nghiệm thật.
//   BALANCE_MATCHES=60 BALANCE_SEC=240 npx tsx test/balance.ts
import { ANIMALS, MAPS, PROFILES, TEAM_COUNT, type AnimalId, type MapId } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const N = Number(process.env.BALANCE_MATCHES ?? 40), SEC = Number(process.env.BALANCE_SEC ?? 240);
const ids = Object.keys(ANIMALS) as AnimalId[], maps = Object.keys(MAPS) as MapId[];
let seed = 20260101; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const st = new Map<AnimalId, { n: number; wins: number; share: number }>(ids.map((a) => [a, { n: 0, wins: 0, share: 0 }]));
for (let i = 0; i < N; i++) {
  const pool = [...ids].sort(() => rnd() - 0.5).slice(0, TEAM_COUNT);
  const m = new Match(`B${i}`, "duo", "bot-0", false, PROFILES.hackathon_full, () => {}, maps[i % maps.length]);
  pool.forEach((a, t) => { const p = m.addPlayer(`bot-${t}`, `B${t}`, a, true, () => {}) as { team: number }; p.team = t; });
  await m.start("bot-0");
  clearInterval((m as any).loop);
  for (let k = 0; k < SEC * 60 && m.state === "playing"; k++) (m as any).tick(1 / 60);
  const banks: number[] = (m as any).vaults.map((v: { bank: number }) => v.bank);
  const total = banks.reduce((a, b) => a + b, 0) || 1, best = Math.max(...banks);
  pool.forEach((a, t) => { const s = st.get(a)!; s.n++; s.share += banks[t] / total; if (banks[t] === best && best > 0) s.wins++; });
  m.destroy?.();
}
const rows = [...st].filter(([, s]) => s.n).map(([a, s]) => ({ a, n: s.n, win: s.wins / s.n, share: s.share / s.n })).sort((x, y) => y.share - x.share);
console.log(`Bot-vs-bot · ${N} trận solo · ${SEC}s/trận · kỳ vọng thị phần ≈ ${(100 / TEAM_COUNT).toFixed(0)}%`);
for (const r of rows) console.log(`${r.a.padEnd(10)} n=${String(r.n).padStart(2)}  thắng ${(r.win * 100).toFixed(0).padStart(3)}%  thị phần két ${(r.share * 100).toFixed(1).padStart(5)}%`);
process.exit(0);
