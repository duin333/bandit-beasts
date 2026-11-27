import { ANIMALS, MAPS, PROFILES, rng, type AnimalId, type MapId } from "@bb/shared";
import { Match } from "./match.js";
import { currentPolicy, promote, setTrainingPolicies, type BotPolicy } from "./bot-policy.js";

export const training = { running: false, completed: 0, total: 0, wins: 0, draws: 0, promoted: false, error: "", policy: currentPolicy(), candidate: currentPolicy(), rounds: [] as { map: string; side: number; sold: number[]; seconds: number }[] };
let cancelled = false;
export function stopTraining() { cancelled = true; }
const yieldTick = () => new Promise<void>(resolve => setImmediate(resolve));
export async function trainBots() {
  if (training.running) return;
  Object.assign(training, { running: true, completed: 0, total: 12, wins: 0, draws: 0, promoted: false, error: "", rounds: [] });
  cancelled = false;
  const incumbent = currentPolicy();
  const candidate: BotPolicy = {
    navigation: true,
    steal: Math.max(0.05, Math.min(0.8, incumbent.steal + (Math.random() - 0.5) * 0.3)),
    chase: Math.max(0.1, Math.min(0.95, incumbent.chase + (Math.random() - 0.5) * 0.3)),
    fight: Math.max(0.1, Math.min(0.95, incumbent.fight + (Math.random() - 0.5) * 0.3)),
    sprint: Math.max(15, Math.min(70, incumbent.sprint + (Math.random() - 0.5) * 20)),
  };
  // Lần nâng cấp thuật toán đầu tiên chỉ thay bộ điều hướng, giữ tham số để so sánh có đối chứng.
  if (!incumbent.navigation) Object.assign(candidate, incumbent, { navigation: true });
  training.candidate = candidate;
  try {
    const maps = Object.keys(MAPS) as MapId[];
    const animals = Object.keys(ANIMALS) as AnimalId[];
    for (let round = 0; round < training.total && !cancelled; round++) {
      const side = round % 2;
      const m = new Match(`TRAIN${round}`, "squad", "bot-0", false, PROFILES.hackathon_full, () => {}, maps[Math.floor(round / 2) % maps.length]);
      // Cùng nguồn ngẫu nhiên cho hai trận đổi bên để giảm sai lệch do loot và bot.
      m.rand = rng(73001 + Math.floor(round / 2));
      m.botRand = rng(91001 + Math.floor(round / 2));
      setTrainingPolicies(m, side === 0 ? [candidate, incumbent] : [incumbent, candidate]);
      try {
        for (let i = 0; i < 8; i++) {
          const p = m.addPlayer(`bot-${i}`, `Bot ${i}`, animals[(Math.floor(round / 2) * 4 + i % 4) % animals.length], true, () => {});
          if (typeof p === "string") throw new Error(p);
          p.team = Math.floor(i / 4);
        }
        await m.start("bot-0");
        const sim = m as unknown as { loop: ReturnType<typeof setInterval>; tick(dt: number): void; tr: { telemetry: { sold: number[] } } };
        clearInterval(sim.loop);
        for (let tick = 0; tick < 180 * 60 && m.state === "playing" && !cancelled; tick++) {
          sim.tick(1 / 60);
          if (tick % 30 === 0) await yieldTick();
        }
        if (cancelled) break;
        const sold = sim.tr.telemetry.sold;
        training.rounds.push({ map: m.map.id, side, sold: [...sold], seconds: m.time });
        if (sold[side] > sold[1 - side]) training.wins++;
        else if (sold[side] === sold[1 - side]) training.draws++;
        training.completed++;
      } finally { m.destroy(); }
      await yieldTick();
    }
    if (!cancelled && training.completed === training.total && training.wins >= 8) {
      promote(candidate);
      training.promoted = true;
    }
    training.policy = currentPolicy();
  } catch (error) { training.error = String(error); }
  finally { training.running = false; }
}
