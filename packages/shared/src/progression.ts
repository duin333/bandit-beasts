// Hệ thống EXP, Coin, Cấp độ (Level-up thưởng Coin), Mở khóa Thú (5 thú mặc định, 22 thú mua bằng Coin), Danh hiệu & Lịch sử đấu.
import type { AnimalId } from "./animals";
import type { MapId } from "./map";

/** 5 thú mặc định miễn phí (đủ 5 vai trò: Tank, Trộm, Runner, Bruiser, Hỗ trợ) */
export const STARTER_ANIMALS: readonly AnimalId[] = ["bear", "cat", "rabbit", "pig", "panda"] as const;
export const isStarterAnimal = (id: AnimalId): boolean => (STARTER_ANIMALS as readonly string[]).includes(id);

/** Giá mở khóa bằng Coin cho 27 thú (5 thú mặc định = 0 Coin) */
export const ANIMAL_PRICES: Record<AnimalId, number> = {
  bear: 0, cat: 0, rabbit: 0, pig: 0, panda: 0,
  dog: 250, sheep: 250, cow: 250, deer: 250, donkey: 250, squirrel: 250, teddy: 250,
  fox: 400, bull: 400, raccoon: 400, zebra: 400, monkey: 400, koala: 400, bulldog: 400,
  tiger: 600, horse: 600, moose: 600, hippo: 600, rhino: 600,
  lion: 800, elephant: 800, unicorn: 800,
};

/** EXP cần để lên từ cấp lv → lv + 1 */
export const xpForLevel = (lv: number) => 100 + Math.max(0, lv - 1) * 50;

/** Coin thưởng mỗi khi lên cấp mới */
export const levelUpCoinReward = (newLevel: number) => 100 + newLevel * 25;

/** Quy đổi tổng EXP thành cấp hiện tại + tiến độ trong cấp */
export function levelFromXp(totalXp: number) {
  let xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (xp >= xpForLevel(level)) {
    xp -= xpForLevel(level);
    level++;
  }
  const xpNeed = xpForLevel(level);
  return { level, xpInLevel: xp, xpNeed, progress: Math.min(1, xp / xpNeed) };
}

/** Tính thưởng EXP & Coin sau mỗi trận đấu */
export function calcMatchReward(input: { win: boolean; sold: number; steals: number; dazes: number }) {
  const xp = 40 + (input.win ? 60 : 0) + Math.min(5, input.sold) * 25 + Math.min(5, input.steals) * 20 + Math.min(12, input.dazes) * 5;
  const coins = 35 + (input.win ? 55 : 0) + Math.min(5, input.sold) * 20 + Math.min(5, input.steals) * 15 + Math.min(12, input.dazes) * 4;
  return { xp, coins };
}

export interface MatchHistoryEntry {
  at: number;
  map: MapId;
  animal: AnimalId;
  win: boolean;
  sold: number;
  steals: number;
  dazes: number;
  xp: number;
  coins: number;
  levelUps: number;
}

export type TitleId = "rookie" | "thief" | "hunter" | "victor" | "veteran" | "collector" | "tycoon" | "legend";

export interface TitleDef {
  id: TitleId;
  name: string;
  color: string;
  cond: string;
  check: (p: { matches: number; wins: number; sold: number; level: number; animals: number; totalCoinsEarned: number }) => boolean;
}

export const TITLES: TitleDef[] = [
  { id: "rookie",    name: "Tân Binh Đấu Trường", color: "#94a3b8", cond: "Mặc định",           check: () => true },
  { id: "thief",     name: "Kẻ Cướp Két",         color: "#f59e0b", cond: "Chơi 3 trận",        check: (p) => p.matches >= 3 },
  { id: "hunter",    name: "Thợ Săn Kho Báu",     color: "#eab308", cond: "Bán 5 Kho Báu",      check: (p) => p.sold >= 5 },
  { id: "victor",    name: "Chiến Binh Bất Bại",  color: "#22c55e", cond: "Thắng 3 trận",       check: (p) => p.wins >= 3 },
  { id: "veteran",   name: "Lão Làng Đấu Trường", color: "#38bdf8", cond: "Đạt Cấp 5",          check: (p) => p.level >= 5 },
  { id: "collector", name: "Nhà Sưu Tầm Thú",     color: "#ec4899", cond: "Sở hữu 10 thú",      check: (p) => p.animals >= 10 },
  { id: "tycoon",    name: "Triệu Phú Xu",        color: "#fbbf24", cond: "Kiếm tổng 1.000 Xu", check: (p) => p.totalCoinsEarned >= 1000 },
  { id: "legend",    name: "Huyền Thoại Bandit",  color: "#a855f7", cond: "Thắng 15 trận hoặc Cấp 10", check: (p) => p.wins >= 15 || p.level >= 10 },
];
