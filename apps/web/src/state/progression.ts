// Kho lưu tiến trình người chơi: EXP, Coin, Cấp độ (thưởng Coin khi lên cấp), Thú đã mở khóa (5 thú mặc định), Danh hiệu & Lịch sử đấu.
import {
  ANIMALS, ANIMAL_PRICES, STARTER_ANIMALS, TITLES, calcMatchReward, isStarterAnimal, levelFromXp, levelUpCoinReward,
  type AnimalId, type MapId, type MatchHistoryEntry, type TitleId,
} from "@bb/shared";
import { setStat, stats } from "./loadout";

const KEY = "bb.prog.v1";

interface SavedProg {
  xp: number;
  coins: number;
  totalCoinsEarned: number;
  unlockedAnimals: AnimalId[];
  title: TitleId;
  history: MatchHistoryEntry[];
}

function load(): SavedProg {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<SavedProg> | null;
    const base = new Set<AnimalId>([...STARTER_ANIMALS]);
    if (Array.isArray(raw?.unlockedAnimals)) {
      for (const a of raw.unlockedAnimals) if (a in ANIMALS) base.add(a);
    }
    return {
      xp: Math.max(0, Number(raw?.xp) || 0),
      coins: Math.max(0, Number(raw?.coins) || 0),
      totalCoinsEarned: Math.max(0, Number(raw?.totalCoinsEarned) || 0),
      unlockedAnimals: [...base],
      title: (raw?.title && TITLES.some((t) => t.id === raw.title)) ? raw.title : "rookie",
      history: Array.isArray(raw?.history) ? raw.history.slice(0, 20) : [],
    };
  } catch {
    return { xp: 0, coins: 0, totalCoinsEarned: 0, unlockedAnimals: [...STARTER_ANIMALS], title: "rookie", history: [] };
  }
}

export const prog: SavedProg = load();

function syncStatsAndSave() {
  const lv = levelFromXp(prog.xp).level;
  setStat("level", lv);
  setStat("animals", prog.unlockedAnimals.length);
  try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch { /* riêng tư */ }
  dispatchEvent(new CustomEvent("bb:prog"));
}
// Đồng bộ ban đầu vào stats để nhiệm vụ Shop (level/animals) đọc đúng ngay lập tức
syncStatsAndSave();

export const getLevelInfo = () => levelFromXp(prog.xp);
export const isAnimalUnlocked = (id: AnimalId): boolean => isStarterAnimal(id) || prog.unlockedAnimals.includes(id);

/** Chế độ ?admin test: mở khóa toàn bộ 27 thú, 99.999 Xu & cấp cao */
export function grantAdminProgress() {
  prog.unlockedAnimals = Object.keys(ANIMALS) as AnimalId[];
  prog.xp = Math.max(prog.xp, 50_000);
  prog.coins = Math.max(prog.coins, 99_999);
  prog.totalCoinsEarned = Math.max(prog.totalCoinsEarned, 99_999);
  syncStatsAndSave();
}

export function buyAnimalWithCoins(id: AnimalId): { ok: boolean; msg: string } {
  if (isAnimalUnlocked(id)) return { ok: true, msg: `${ANIMALS[id].name} đã được mở khóa` };
  const price = ANIMAL_PRICES[id] ?? 0;
  if (prog.coins < price) return { ok: false, msg: `Cần ${price} Xu (hiện có ${prog.coins} Xu)` };
  prog.coins -= price;
  prog.unlockedAnimals.push(id);
  syncStatsAndSave();
  return { ok: true, msg: `Đã mở khóa ${ANIMALS[id].name} (-${price} Xu)!` };
}

/** Thưởng Xu & EXP trực tiếp (nhận thưởng Thử thách / Album thú) */
export function grantReward(coins: number, xp = 0) {
  const beforeLv = levelFromXp(prog.xp).level;
  prog.xp += Math.max(0, Math.floor(xp));
  const afterLv = levelFromXp(prog.xp).level;
  let levelBonusCoins = 0;
  for (let lv = beforeLv + 1; lv <= afterLv; lv++) levelBonusCoins += levelUpCoinReward(lv);
  const totalCoins = Math.max(0, Math.floor(coins)) + levelBonusCoins;
  prog.coins += totalCoins;
  prog.totalCoinsEarned += totalCoins;
  syncStatsAndSave();
  return { totalCoins, xp, levelUps: afterLv - beforeLv, levelBonusCoins, newLevel: afterLv };
}

export function awardMatch(input: { map: MapId; animal: AnimalId; win: boolean; sold: number; steals: number; dazes: number }) {
  const beforeLv = levelFromXp(prog.xp).level;
  const r = calcMatchReward(input);
  prog.xp += r.xp;
  const afterLv = levelFromXp(prog.xp).level;
  let levelBonusCoins = 0;
  for (let lv = beforeLv + 1; lv <= afterLv; lv++) levelBonusCoins += levelUpCoinReward(lv);
  const totalCoins = r.coins + levelBonusCoins;
  prog.coins += totalCoins;
  prog.totalCoinsEarned += totalCoins;
  const entry: MatchHistoryEntry = {
    at: Date.now(),
    map: input.map,
    animal: input.animal,
    win: input.win,
    sold: input.sold,
    steals: input.steals,
    dazes: input.dazes,
    xp: r.xp,
    coins: totalCoins,
    levelUps: afterLv - beforeLv,
  };
  prog.history.unshift(entry);
  if (prog.history.length > 20) prog.history.length = 20;
  syncStatsAndSave();
  return { xp: r.xp, coins: r.coins, levelBonusCoins, totalCoins, levelUps: afterLv - beforeLv, newLevel: afterLv };
}

export function titleCtx() {
  return {
    matches: stats.matches,
    wins: stats.wins,
    sold: stats.sold,
    level: levelFromXp(prog.xp).level,
    animals: prog.unlockedAnimals.length,
    totalCoinsEarned: prog.totalCoinsEarned,
  };
}

export const isTitleUnlocked = (id: TitleId): boolean => {
  const def = TITLES.find((t) => t.id === id);
  return def ? def.check(titleCtx()) : false;
};

export function setTitle(id: TitleId): boolean {
  if (!isTitleUnlocked(id)) return false;
  prog.title = id;
  syncStatsAndSave();
  return true;
}

export const currentTitle = () => TITLES.find((t) => t.id === prog.title) ?? TITLES[0];

// ---- Ảnh đại diện cá nhân (nén 96x96 JPEG ~5KB, lưu localStorage & gửi trong trận) ----
const AVATAR_KEY = "bb.avatar";
export function getUserAvatar(): string | undefined {
  try {
    const v = localStorage.getItem(AVATAR_KEY);
    return v && v.startsWith("data:image/") ? v : undefined;
  } catch { return undefined; }
}
export function setUserAvatar(dataUrl: string | null) {
  try {
    if (dataUrl) localStorage.setItem(AVATAR_KEY, dataUrl);
    else localStorage.removeItem(AVATAR_KEY);
  } catch { /* riêng tư */ }
  dispatchEvent(new CustomEvent("bb:prog"));
}
export function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const size = 96;
      const cv = document.createElement("canvas");
      cv.width = cv.height = size;
      const g = cv.getContext("2d")!;
      const side = Math.min(img.width, img.height);
      const sx = (img.width - side) / 2, sy = (img.height - side) / 2;
      g.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      resolve(cv.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Không đọc được file ảnh")); };
    img.src = url;
  });
}
