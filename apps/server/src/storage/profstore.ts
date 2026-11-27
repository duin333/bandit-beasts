// Tiến trình người chơi theo ví (matches/wins/sold/emotes), bền qua khởi động lại và dùng được khi đổi máy.
// Ghi bởi server khi trận kết thúc / dùng emote → client không tự khai để mở khoá nhiệm vụ cho ví đã liên kết.
import { resolve } from "node:path";
import { addMatchToProg, emptyAlbumEntry, emptyProg, rollProg, type Album, type AnimalId, type ChCounters, type PeriodProg, type StatId } from "@bb/shared";
import { Kv } from "./kvdb.js";

// E4: SQLite (ghi gộp theo lô); mỗi ví một dòng, không còn ghi đè cả file
const FILE = process.env.PROFSTORE_FILE ?? resolve(import.meta.dirname, "../data/profiles.json");
export type Stats = Record<StatId, number>;
const statsKv = new Kv<Stats>("stats", FILE, process.env.PROFSTORE_FILE);
const data = statsKv.data;
const saveSoon = (w: string) => statsKv.touch(w);
export const getStats = (wallet: string): Stats => Object.assign({ matches: 0, wins: 0, sold: 0, emotes: 0, challenges: 0, level: 1, animals: 5 }, data[wallet]);
export function addStat(wallet: string | undefined, k: StatId, n = 1) {
  if (!wallet || n <= 0) return;
  const s = (data[wallet] ??= { matches: 0, wins: 0, sold: 0, emotes: 0, challenges: 0, level: 1, animals: 5 });
  s[k] = (s[k] ?? 0) + n;
  saveSoon(wallet);
}
export function flushStats() { statsKv.flush(); }

// ---- Thử thách ngày/tuần + Album thú theo ví (V4 §3.8, §3.12): file riêng để không đổi định dạng cũ ----
const CH_FILE = process.env.CHSTORE_FILE ?? FILE.replace(/\.json$/, "") + "-ch.json";
const chKv = new Kv<{ prog: PeriodProg; album: Album }>("ch", CH_FILE, process.env.CHSTORE_FILE ?? process.env.PROFSTORE_FILE);
const chData = chKv.data;
export function getProgress(wallet: string, now = Date.now()): { prog: PeriodProg; album: Album } {
  const e = chData[wallet];
  return { prog: rollProg(e?.prog ?? emptyProg(now), now), album: e?.album ?? {} };
}
/** Ghi kết quả một trận cho ví; trả về số thử thách vừa hoàn thành (đã cộng vào thống kê "challenges") */
export function recordMatch(wallet: string | undefined, animal: AnimalId, s: Partial<ChCounters>, now = Date.now()): number {
  if (!wallet) return 0;
  const cur = getProgress(wallet, now);
  const { prog, completed } = addMatchToProg(cur.prog, s, now);
  const a = (cur.album[animal] ??= emptyAlbumEntry());
  a.matches += s.matches ?? 0; a.wins += s.wins ?? 0; a.sold += s.sold ?? 0; a.dazes += s.dazes ?? 0;
  chData[wallet] = { prog, album: cur.album };
  chKv.touch(wallet);
  if (completed) addStat(wallet, "challenges", completed);
  return completed;
}
export function flushProgress() { chKv.flush(); }
