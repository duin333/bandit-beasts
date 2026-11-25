// Thử thách ngày/tuần (V4 §3.8) + Album thú (V4 §3.12): định nghĩa dùng chung, chọn theo hạt giống ngày (UTC+7).
import { rng } from "./index";
import type { AnimalId } from "./animals";

export const CH_STATS = ["matches", "wins", "sold", "passes", "steals", "dazes", "bounty", "climbs", "pings"] as const;
export type ChStat = (typeof CH_STATS)[number];
export type ChCounters = Record<ChStat, number>;
export const emptyCh = (): ChCounters => ({ matches: 0, wins: 0, sold: 0, passes: 0, steals: 0, dazes: 0, bounty: 0, climbs: 0, pings: 0 });

export interface ChallengeDef { id: string; scope: "day" | "week"; stat: ChStat; n: number; label: string }
const D = (id: string, stat: ChStat, n: number, label: string): ChallengeDef => ({ id, scope: "day", stat, n, label });
const W = (id: string, stat: ChStat, n: number, label: string): ChallengeDef => ({ id, scope: "week", stat, n, label });
/** Nhãn dùng {n} — bản dịch ở bảng PATTERNS phía client */
export const DAILY_POOL: ChallengeDef[] = [
  D("d_play", "matches", 2, "Chơi {n} trận"), D("d_win", "wins", 1, "Thắng {n} trận"), D("d_sold", "sold", 3, "Bán {n} rương"),
  D("d_pass", "passes", 5, "Chuyền rương {n} lần"), D("d_steal", "steals", 2, "Cướp két {n} lần"), D("d_daze", "dazes", 6, "Hạ gục {n} đối thủ"),
  D("d_ping", "pings", 8, "Đánh dấu {n} lần"), D("d_climb", "climbs", 3, "Leo bám mép {n} lần"), D("d_bounty", "bounty", 1, "Hạ gục {n} mục tiêu treo thưởng"),
];
export const WEEKLY_POOL: ChallengeDef[] = [
  W("w_play", "matches", 12, "Chơi {n} trận"), W("w_win", "wins", 5, "Thắng {n} trận"), W("w_sold", "sold", 15, "Bán {n} rương"),
  W("w_pass", "passes", 25, "Chuyền rương {n} lần"), W("w_steal", "steals", 10, "Cướp két {n} lần"), W("w_daze", "dazes", 40, "Hạ gục {n} đối thủ"),
  W("w_climb", "climbs", 15, "Leo bám mép {n} lần"), W("w_bounty", "bounty", 5, "Hạ gục {n} mục tiêu treo thưởng"),
];
export const CHALLENGES_PER_PERIOD = 3;

const VN = 7 * 3600 * 1000;
/** Khoá ngày theo giờ Việt Nam: yyyymmdd */
export const dayKey = (ms: number): string => new Date(ms + VN).toISOString().slice(0, 10).replace(/-/g, "");
/** Khoá tuần (bắt đầu thứ Hai, giờ VN): yyyymmdd của ngày thứ Hai */
export function weekKey(ms: number): string {
  const d = new Date(ms + VN);
  const back = (d.getUTCDay() + 6) % 7; // 0 = thứ Hai
  return dayKey(ms - back * 86400000);
}
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** 3 thử thách của kỳ: xáo theo hạt giống khoá kỳ, không trùng loại chỉ số */
export function challengesFor(scope: "day" | "week", key: string): ChallengeDef[] {
  const pool = [...(scope === "day" ? DAILY_POOL : WEEKLY_POOL)];
  const r = rng(hash(scope + key));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const out: ChallengeDef[] = [];
  for (const c of pool) { if (!out.some((o) => o.stat === c.stat)) out.push(c); if (out.length >= CHALLENGES_PER_PERIOD) break; }
  return out;
}
export const chDone = (c: ChallengeDef, cnt: ChCounters) => cnt[c.stat] >= c.n;

/** Tiến trình theo kỳ lưu ở server/client */
export interface PeriodProg { dayKey: string; weekKey: string; d: ChCounters; w: ChCounters }
export const emptyProg = (now: number): PeriodProg => ({ dayKey: dayKey(now), weekKey: weekKey(now), d: emptyCh(), w: emptyCh() });
/** Cuộn kỳ: sang ngày/tuần mới thì xoá bộ đếm cũ */
export function rollProg(p: PeriodProg, now: number): PeriodProg {
  const dk = dayKey(now), wk = weekKey(now);
  return { dayKey: dk, weekKey: wk, d: p.dayKey === dk ? p.d : emptyCh(), w: p.weekKey === wk ? p.w : emptyCh() };
}
/** Cộng số liệu một trận và trả về số thử thách vừa hoàn thành (để tính thưởng) */
export function addMatchToProg(p: PeriodProg, s: Partial<ChCounters>, now: number): { prog: PeriodProg; completed: number } {
  const before = rollProg(p, now);
  const doneN = (pp: PeriodProg) => challengesFor("day", pp.dayKey).filter((c) => chDone(c, pp.d)).length + challengesFor("week", pp.weekKey).filter((c) => chDone(c, pp.w)).length;
  const prev = doneN(before);
  const next: PeriodProg = { ...before, d: { ...before.d }, w: { ...before.w } };
  for (const k of CH_STATS) { const n = s[k] ?? 0; next.d[k] += n; next.w[k] += n; }
  return { prog: next, completed: Math.max(0, doneN(next) - prev) };
}

/** Album thú (V4 §3.12): thống kê tích luỹ theo từng loài */
export interface AlbumEntry { matches: number; wins: number; sold: number; dazes: number }
export type Album = Partial<Record<AnimalId, AlbumEntry>>;
export const emptyAlbumEntry = (): AlbumEntry => ({ matches: 0, wins: 0, sold: 0, dazes: 0 });
