// Chạy N trận bot-vs-bot (headless) trên mỗi map, thống kê thắng/bán theo đội → kiểm công bằng vị trí xuất phát.
// Dùng: MATCH_SECONDS=150 npx tsx test/fairness.ts <perMap> [mapId,...]
import { PROFILES, MAPS } from "@bb/shared";
import { Match } from "../src/game/match.ts";
const per = Number(process.argv[2] || 10);
const ids = (process.argv[3] ? process.argv[3].split(",") : Object.keys(MAPS)) as string[];
for (const id of ids) {
  const wins = [0, 0, 0, 0], banks = [0, 0, 0, 0]; let draws = 0, ring = 0;
  for (let n = 0; n < per; n++) {
    const m: any = new Match(`F${id}${n}`, "duo", "h", true, PROFILES.hackathon_full, () => {}, id as any);
    m.addPlayer("h", "H", "panda", false, () => {});
    m.players.get("h").bot = true; // host cũng do bot lái
    let winner = -1; const orig = m.end.bind(m); m.end = (w: number) => { winner = w; orig(w); };
    await m.start("h"); clearInterval(m.loop);
    if (process.env.SAMEANIMAL) for (const p of m.players.values()) p.animal = process.env.SAMEANIMAL; // loại ảnh hưởng chỉ số loài
    if (process.env.REVERSE) m.players = new Map([...m.players].reverse()); // thử đảo thứ tự xử lý người chơi
    for (let i = 0; i < 60 * 400 && m.state === "playing"; i++) m.tick(1 / 60);
    m.vaults.forEach((v: any, t: number) => { banks[t] += Math.floor(v.bank); });
    ring += m.stats.ringOuts;
    if (winner >= 0) wins[winner]++; else draws++;
  }
  const dec = wins.reduce((a, b) => a + b, 0), exp = dec / 4;
  const chi = exp ? wins.reduce((a, w) => a + (w - exp) ** 2 / exp, 0) : 0;
  console.log(JSON.stringify({ map: id, matches: per, wins, draws, banks, ringOutsPerMatch: +(ring / per).toFixed(1), chi2: +chi.toFixed(2) }));
}
process.exit(0);
