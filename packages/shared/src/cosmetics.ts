// Mỹ phẩm thuần trang trí (không đổi chỉ số): khung tên, hiệu ứng vệt/hào quang, emote mở rộng.
// Mở khóa: "free" (có sẵn), "quest" (nhiệm vụ tiến trình: đạt chỉ số thống kê) hoặc "sol" (mua bằng SOL devnet, server xác minh giao dịch).

export type Rarity = "Thường" | "Hiếm" | "Sử thi" | "Huyền thoại";
export type StatId = "matches" | "wins" | "sold" | "emotes" | "challenges" | "level" | "animals";
export type Unlock = { kind: "free" } | { kind: "quest"; stat: StatId; n: number } | { kind: "sol"; lamports: number };
export const STAT_LABEL: Record<StatId, string> = {
  matches: "Chơi {n} trận",
  wins: "Thắng {n} trận",
  sold: "Bán {n} Kho Báu",
  emotes: "Dùng {n} emote",
  challenges: "Hoàn thành {n} thử thách",
  level: "Đạt Cấp {n}",
  animals: "Sở hữu {n} thú",
};
const Q = (stat: StatId, n: number): Unlock => ({ kind: "quest", stat, n });
const SOL = (sol: number): Unlock => ({ kind: "sol", lamports: Math.round(sol * 1e9) });
const FREE: Unlock = { kind: "free" };

// ---------- KHUNG TÊN ----------
export type FrameId = "bronze" | "silver" | "gold" | "diamond" | "fire" | "ice" | "thunder" | "sakura" | "neon" | "galaxy" | "dragon" | "rainbow" | "challenger" | "taskmaster";
export interface FrameDef { id: FrameId; name: string; rarity: Rarity; c: [string, string]; glow: string | null; style: "solid" | "double" | "glow"; unlock: Unlock }
export const FRAMES: Record<FrameId, FrameDef> = {
  bronze: { id: "bronze", name: "Đồng", rarity: "Thường", c: ["#b5703a", "#f0b070"], glow: null, style: "solid", unlock: FREE },
  silver: { id: "silver", name: "Bạc", rarity: "Thường", c: ["#aeb7c4", "#ffffff"], glow: null, style: "solid", unlock: Q("matches", 1) },
  gold: { id: "gold", name: "Vàng", rarity: "Hiếm", c: ["#e8a700", "#fff1a0"], glow: "#7a5600", style: "double", unlock: Q("wins", 3) },
  diamond: { id: "diamond", name: "Kim Cương", rarity: "Sử thi", c: ["#56d8ff", "#e9fbff"], glow: "#1b7aa8", style: "glow", unlock: SOL(0.05) },
  fire: { id: "fire", name: "Lửa", rarity: "Hiếm", c: ["#ff4a12", "#ffd23f"], glow: "#8a2200", style: "glow", unlock: SOL(0.02) },
  ice: { id: "ice", name: "Băng", rarity: "Hiếm", c: ["#7fcdf5", "#ffffff"], glow: "#2a6fa0", style: "double", unlock: Q("level", 3) },
  thunder: { id: "thunder", name: "Sấm Sét", rarity: "Sử thi", c: ["#ffe600", "#7a5cff"], glow: "#3a2a8a", style: "glow", unlock: SOL(0.03) },
  sakura: { id: "sakura", name: "Hoa Anh Đào", rarity: "Hiếm", c: ["#ff9fc4", "#fff6fa"], glow: null, style: "double", unlock: Q("emotes", 15) },
  neon: { id: "neon", name: "Neon", rarity: "Sử thi", c: ["#1de9b6", "#ff3dfc"], glow: "#0a5a4a", style: "glow", unlock: SOL(0.03) },
  galaxy: { id: "galaxy", name: "Thiên Hà", rarity: "Sử thi", c: ["#7a5cff", "#ffd23f"], glow: "#1a1050", style: "glow", unlock: SOL(0.05) },
  dragon: { id: "dragon", name: "Rồng Vàng", rarity: "Huyền thoại", c: ["#d6173f", "#ffd23f"], glow: "#5a0a18", style: "double", unlock: SOL(0.08) },
  challenger: { id: "challenger", name: "Thử Thách", rarity: "Hiếm", c: ["#3ddc84", "#e8fff0"], glow: "#0d5a30", style: "double", unlock: Q("challenges", 3) },
  taskmaster: { id: "taskmaster", name: "Bậc Thầy Thử Thách", rarity: "Sử thi", c: ["#ffb347", "#fff4d6"], glow: "#8a4a00", style: "glow", unlock: Q("level", 6) },
  rainbow: { id: "rainbow", name: "Cầu Vồng", rarity: "Huyền thoại", c: ["#ff5a5a", "#5ad1ff"], glow: "#4a2a6a", style: "glow", unlock: Q("wins", 15) },
};
export const isFrame = (v: unknown): v is FrameId => typeof v === "string" && v in FRAMES;
/** CSS inline cho chip tên (lobby, shop, bảng điểm) */
export const frameCss = (id: FrameId | undefined): string => {
  const f = id && FRAMES[id]; if (!f) return "";
  const grad = id === "rainbow" ? "linear-gradient(90deg,#ff5a5a,#ffd23f,#5aff8a,#5ad1ff,#b05aff)" : `linear-gradient(90deg,${f.c[0]},${f.c[1]},${f.c[0]})`;
  const ring = f.style === "double" ? `,0 0 0 1.5px #0008,0 0 0 3px ${f.c[0]}` : f.glow ? `,0 0 8px ${f.c[0]}` : "";
  return `border:2px solid transparent;border-radius:8px;padding:1px 8px;background:linear-gradient(#141a2ecc,#141a2ecc) padding-box,${grad} border-box;box-shadow:0 1.5px 0 #0006${ring}`;
};

// ---------- HIỆU ỨNG (vệt chân / hào quang) ----------
export type FxId = "stars" | "hearts" | "flames" | "snow" | "bubbles" | "leaves" | "sparks" | "rainbow" | "aura" | "wisps";
export interface FxDef { id: FxId; name: string; rarity: Rarity; colors: string[]; every: number; up: number; grav: number; life: number; size: number; spread: number; unlock: Unlock }
export const FX: Record<FxId, FxDef> = {
  stars: { id: "stars", name: "Sao Lấp Lánh", rarity: "Hiếm", colors: ["#ffe27a", "#fff6c8", "#ffd23f"], every: 0.09, up: 1.6, grav: 1.5, life: 0.7, size: 0.16, spread: 0.55, unlock: Q("matches", 2) },
  hearts: { id: "hearts", name: "Trái Tim", rarity: "Hiếm", colors: ["#ff6b9a", "#ff9ec0", "#ff4a82"], every: 0.12, up: 2.2, grav: -0.5, life: 1.0, size: 0.18, spread: 0.4, unlock: Q("emotes", 10) },
  flames: { id: "flames", name: "Lửa Cháy", rarity: "Sử thi", colors: ["#ff4a12", "#ff9a3c", "#ffd23f"], every: 0.05, up: 2.6, grav: -1, life: 0.55, size: 0.2, spread: 0.3, unlock: SOL(0.03) },
  snow: { id: "snow", name: "Tuyết Rơi", rarity: "Hiếm", colors: ["#ffffff", "#d9f3ff", "#bfe9ff"], every: 0.07, up: 0.6, grav: 1.2, life: 1.1, size: 0.14, spread: 0.9, unlock: Q("level", 4) },
  bubbles: { id: "bubbles", name: "Bong Bóng", rarity: "Thường", colors: ["#9fe7ff", "#d6f6ff", "#6fd0ff"], every: 0.1, up: 1.8, grav: -1.2, life: 1.2, size: 0.17, spread: 0.5, unlock: FREE },
  leaves: { id: "leaves", name: "Lá Rơi", rarity: "Thường", colors: ["#4fbf5a", "#a6e06a", "#d9a53a"], every: 0.1, up: 1.2, grav: 1.0, life: 1.2, size: 0.16, spread: 0.8, unlock: FREE },
  sparks: { id: "sparks", name: "Tia Điện", rarity: "Sử thi", colors: ["#fff200", "#7ff0ff", "#ffffff"], every: 0.06, up: 2.0, grav: 4, life: 0.35, size: 0.12, spread: 0.7, unlock: SOL(0.03) },
  rainbow: { id: "rainbow", name: "Cầu Vồng", rarity: "Huyền thoại", colors: ["#ff5a5a", "#ffb15a", "#fff35a", "#5aff8a", "#5ad1ff", "#b05aff"], every: 0.045, up: 1.0, grav: 0.5, life: 0.8, size: 0.2, spread: 0.35, unlock: Q("wins", 8) },
  aura: { id: "aura", name: "Hào Quang", rarity: "Huyền thoại", colors: ["#ffe27a", "#fff1b8"], every: 0.05, up: 3.2, grav: -2, life: 0.9, size: 0.22, spread: 0.45, unlock: SOL(0.08) },
  wisps: { id: "wisps", name: "Bóng Ma", rarity: "Sử thi", colors: ["#b78bff", "#7a5cff", "#e3d0ff"], every: 0.08, up: 1.4, grav: -0.8, life: 1.3, size: 0.2, spread: 0.6, unlock: Q("sold", 15) },
};
export const isFx = (v: unknown): v is FxId => typeof v === "string" && v in FX;

// ---------- EMOTE MỞ RỘNG ----------
// 10 emote gốc (emotes.ts) luôn có. Các emote dưới đây tự mở khi file PNG tồn tại ở /assets/emotes/<id>.png
// (Kenney "Emotes Pack" — CC0). Thả file vào đúng tên là dùng được, không cần sửa code.
export const EMOTE_EXTRA = [
  "heartBroken", "hearts", "alert", "anger", "drop", "exclamations", "music", "sleep", "stars", "swirl", "circle", "cross", "dots", "cloud", "bars",
  "bunny1", "bunny2", "bunny3", "bunny4", "bunny5", "bunny6", "bunny7", "bunny8", "bunny9", "bunny10", "bunny11", "bunny12", "bunny13",
  "bunny14", "bunny15", "bunny16", "bunny17", "bunny18", "bunny19", "bunny20", "bunny21", "bunny22", "bunny23", "bunny24", "bunny25", "bunny26",
  "fox1", "fox2", "fox3", "fox4", "fox5", "fox6", "fox7", "fox8", "fox9", "fox10", "fox11", "fox12", "fox13", "fox14", "fox15", "fox16", "fox17", "fox18", "fox19",
  "viral1", "viral2", "viral3", "viral4",
] as const;
export type ExtraEmoteId = (typeof EMOTE_EXTRA)[number];
export const isExtraEmote = (v: unknown): v is ExtraEmoteId => typeof v === "string" && (EMOTE_EXTRA as readonly string[]).includes(v);

/** Các emote dạng chuỗi hành động nhiều khung hình (hiển thị lặp liên tiếp trong Cửa hàng, thanh nhanh & bong bóng 3D) */
export const EMOTE_FRAMES: Partial<Record<string, readonly string[]>> = {
  dots: ["dots1", "dots2", "dots3"],
  drop: ["drop", "drops"],
  sleep: ["sleep", "sleeps"],
};
export const emoteFrames = (id: string): readonly string[] => EMOTE_FRAMES[id] ?? [id];

/** Emote mở rộng: gồm Kenney Emotes (chuỗi động), Bộ Thỏ (26) và Bộ Cáo (19) */
export const EMOTE_UNLOCK: Record<ExtraEmoteId, Unlock> = {
  heartBroken: FREE, hearts: FREE, alert: FREE, anger: Q("matches", 2), drop: Q("matches", 4),
  exclamations: Q("emotes", 8), music: Q("emotes", 15), sleep: Q("level", 2),
  stars: Q("wins", 2), swirl: Q("wins", 5), circle: SOL(0.005), cross: SOL(0.005), dots: Q("emotes", 4),
  cloud: SOL(0.01), bars: Q("animals", 7),
  // Bộ Thỏ (Bunny Emotes Pack — 26, mở bằng SOL)
  bunny1: SOL(0.01), bunny2: SOL(0.01), bunny3: SOL(0.01), bunny4: SOL(0.01), bunny5: SOL(0.01), bunny6: SOL(0.01),
  bunny7: SOL(0.01), bunny8: SOL(0.01), bunny9: SOL(0.01), bunny10: SOL(0.01), bunny11: SOL(0.01),
  bunny12: SOL(0.01), bunny13: SOL(0.01), bunny14: SOL(0.01), bunny15: SOL(0.01), bunny16: SOL(0.01),
  bunny17: SOL(0.01), bunny18: SOL(0.01), bunny19: SOL(0.01), bunny20: SOL(0.01), bunny21: SOL(0.01),
  bunny22: SOL(0.01), bunny23: SOL(0.01), bunny24: SOL(0.01), bunny25: SOL(0.01), bunny26: SOL(0.01),
  // Bộ Cáo (Fox Mood Emotes Pack — 19, mở bằng SOL)
  fox1: SOL(0.015), fox2: SOL(0.015), fox3: SOL(0.015), fox4: SOL(0.015), fox5: SOL(0.015), fox6: SOL(0.015),
  fox7: SOL(0.015), fox8: SOL(0.015), fox9: SOL(0.015), fox10: SOL(0.015), fox11: SOL(0.015),
  fox12: SOL(0.015), fox13: SOL(0.015), fox14: SOL(0.015), fox15: SOL(0.015), fox16: SOL(0.015),
  fox17: SOL(0.015), fox18: SOL(0.015), fox19: SOL(0.015),
  // Bộ Viral Emojis (4, mở bằng SOL)
  viral1: SOL(0.02), viral2: SOL(0.02), viral3: SOL(0.02), viral4: SOL(0.02),
};
export type CosKind = "frame" | "fx" | "emote";
export const cosUnlock = (kind: CosKind, id: string): Unlock | undefined => (kind === "frame" ? FRAMES[id as FrameId]?.unlock : kind === "fx" ? FX[id as FxId]?.unlock : EMOTE_UNLOCK[id as ExtraEmoteId]);
export const cosMemo = (kind: CosKind, id: string, nonce: string) => `bb:cos:${kind}:${id}:${nonce}`;
