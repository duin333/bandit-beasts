// Mỹ phẩm thuần trang trí (không đổi chỉ số): khung tên, hiệu ứng vệt/hào quang, emote mở rộng.
// Mở khóa: "free" (có sẵn), "quest" (nhiệm vụ tiến trình: đạt chỉ số thống kê) hoặc "sol" (mua bằng SOL devnet, server xác minh giao dịch).

export type Rarity = "Thường" | "Hiếm" | "Sử thi" | "Huyền thoại";
export type StatId = "matches" | "wins" | "sold" | "emotes" | "challenges";
export type Unlock = { kind: "free" } | { kind: "quest"; stat: StatId; n: number } | { kind: "sol"; lamports: number };
export const STAT_LABEL: Record<StatId, string> = { matches: "Chơi {n} trận", wins: "Thắng {n} trận", sold: "Bán {n} Kho Báu", emotes: "Dùng {n} emote", challenges: "Hoàn thành {n} thử thách" };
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
  ice: { id: "ice", name: "Băng", rarity: "Hiếm", c: ["#7fcdf5", "#ffffff"], glow: "#2a6fa0", style: "double", unlock: Q("matches", 15) },
  thunder: { id: "thunder", name: "Sấm Sét", rarity: "Sử thi", c: ["#ffe600", "#7a5cff"], glow: "#3a2a8a", style: "glow", unlock: SOL(0.03) },
  sakura: { id: "sakura", name: "Hoa Anh Đào", rarity: "Hiếm", c: ["#ff9fc4", "#fff6fa"], glow: null, style: "double", unlock: Q("emotes", 30) },
  neon: { id: "neon", name: "Neon", rarity: "Sử thi", c: ["#1de9b6", "#ff3dfc"], glow: "#0a5a4a", style: "glow", unlock: SOL(0.03) },
  galaxy: { id: "galaxy", name: "Thiên Hà", rarity: "Sử thi", c: ["#7a5cff", "#ffd23f"], glow: "#1a1050", style: "glow", unlock: SOL(0.05) },
  dragon: { id: "dragon", name: "Rồng Vàng", rarity: "Huyền thoại", c: ["#d6173f", "#ffd23f"], glow: "#5a0a18", style: "double", unlock: SOL(0.08) },
  challenger: { id: "challenger", name: "Thử Thách", rarity: "Hiếm", c: ["#3ddc84", "#e8fff0"], glow: "#0d5a30", style: "double", unlock: Q("challenges", 5) },
  taskmaster: { id: "taskmaster", name: "Bậc Thầy Thử Thách", rarity: "Sử thi", c: ["#ffb347", "#fff4d6"], glow: "#8a4a00", style: "glow", unlock: Q("challenges", 20) },
  rainbow: { id: "rainbow", name: "Cầu Vồng", rarity: "Huyền thoại", c: ["#ff5a5a", "#5ad1ff"], glow: "#4a2a6a", style: "glow", unlock: Q("wins", 25) },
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
  stars: { id: "stars", name: "Sao Lấp Lánh", rarity: "Hiếm", colors: ["#ffe27a", "#fff6c8", "#ffd23f"], every: 0.09, up: 1.6, grav: 1.5, life: 0.7, size: 0.16, spread: 0.55, unlock: Q("matches", 3) },
  hearts: { id: "hearts", name: "Trái Tim", rarity: "Hiếm", colors: ["#ff6b9a", "#ff9ec0", "#ff4a82"], every: 0.12, up: 2.2, grav: -0.5, life: 1.0, size: 0.18, spread: 0.4, unlock: Q("emotes", 15) },
  flames: { id: "flames", name: "Lửa Cháy", rarity: "Sử thi", colors: ["#ff4a12", "#ff9a3c", "#ffd23f"], every: 0.05, up: 2.6, grav: -1, life: 0.55, size: 0.2, spread: 0.3, unlock: SOL(0.03) },
  snow: { id: "snow", name: "Tuyết Rơi", rarity: "Hiếm", colors: ["#ffffff", "#d9f3ff", "#bfe9ff"], every: 0.07, up: 0.6, grav: 1.2, life: 1.1, size: 0.14, spread: 0.9, unlock: Q("matches", 10) },
  bubbles: { id: "bubbles", name: "Bong Bóng", rarity: "Thường", colors: ["#9fe7ff", "#d6f6ff", "#6fd0ff"], every: 0.1, up: 1.8, grav: -1.2, life: 1.2, size: 0.17, spread: 0.5, unlock: FREE },
  leaves: { id: "leaves", name: "Lá Rơi", rarity: "Thường", colors: ["#4fbf5a", "#a6e06a", "#d9a53a"], every: 0.1, up: 1.2, grav: 1.0, life: 1.2, size: 0.16, spread: 0.8, unlock: FREE },
  sparks: { id: "sparks", name: "Tia Điện", rarity: "Sử thi", colors: ["#fff200", "#7ff0ff", "#ffffff"], every: 0.06, up: 2.0, grav: 4, life: 0.35, size: 0.12, spread: 0.7, unlock: SOL(0.03) },
  rainbow: { id: "rainbow", name: "Cầu Vồng", rarity: "Huyền thoại", colors: ["#ff5a5a", "#ffb15a", "#fff35a", "#5aff8a", "#5ad1ff", "#b05aff"], every: 0.045, up: 1.0, grav: 0.5, life: 0.8, size: 0.2, spread: 0.35, unlock: Q("wins", 10) },
  aura: { id: "aura", name: "Hào Quang", rarity: "Huyền thoại", colors: ["#ffe27a", "#fff1b8"], every: 0.05, up: 3.2, grav: -2, life: 0.9, size: 0.22, spread: 0.45, unlock: SOL(0.08) },
  wisps: { id: "wisps", name: "Bóng Ma", rarity: "Sử thi", colors: ["#b78bff", "#7a5cff", "#e3d0ff"], every: 0.08, up: 1.4, grav: -0.8, life: 1.3, size: 0.2, spread: 0.6, unlock: Q("sold", 40) },
};
export const isFx = (v: unknown): v is FxId => typeof v === "string" && v in FX;

// ---------- EMOTE MỞ RỘNG ----------
// 10 emote gốc (emotes.ts) luôn có. Các emote dưới đây tự mở khi file PNG tồn tại ở /assets/emotes/<id>.png
// (Kenney "Emotes Pack" — CC0). Thả file vào đúng tên là dùng được, không cần sửa code.
export const EMOTE_EXTRA = ["heartBroken", "hearts", "alert", "anger", "drop", "drops", "exclamations", "music", "sleep", "sleeps", "stars", "swirl", "circle", "cross", "dots1", "dots2", "dots3", "cloud", "bars"] as const;
export type ExtraEmoteId = (typeof EMOTE_EXTRA)[number];
export const isExtraEmote = (v: unknown): v is ExtraEmoteId => typeof v === "string" && (EMOTE_EXTRA as readonly string[]).includes(v);

/** Emote mở rộng: 10 cái đầu mở theo số emote đã dùng, còn lại theo nhiệm vụ khác hoặc mua */
export const EMOTE_UNLOCK: Record<ExtraEmoteId, Unlock> = {
  heartBroken: FREE, hearts: FREE, alert: FREE, anger: Q("matches", 2), drop: Q("matches", 4), drops: Q("matches", 6),
  exclamations: Q("emotes", 10), music: Q("emotes", 20), sleep: Q("matches", 8), sleeps: Q("matches", 12),
  stars: Q("wins", 2), swirl: Q("wins", 5), circle: SOL(0.005), cross: SOL(0.005), dots1: Q("emotes", 5), dots2: Q("emotes", 5), dots3: Q("emotes", 5),
  cloud: SOL(0.01), bars: Q("sold", 20),
};
export type CosKind = "frame" | "fx" | "emote";
export const cosUnlock = (kind: CosKind, id: string): Unlock | undefined => (kind === "frame" ? FRAMES[id as FrameId]?.unlock : kind === "fx" ? FX[id as FxId]?.unlock : EMOTE_UNLOCK[id as ExtraEmoteId]);
export const cosMemo = (kind: CosKind, id: string, nonce: string) => `bb:cos:${kind}:${id}:${nonce}`;
