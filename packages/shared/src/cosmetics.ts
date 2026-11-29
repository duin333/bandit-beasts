// Mỹ phẩm thuần trang trí (không đổi chỉ số): 18 khung tên, 30 hiệu ứng vệt/hào quang theo chủ đề skin, emote mở rộng.
// Mở khóa: "free" (có sẵn), "quest" (nhiệm vụ tiến trình) hoặc "sol" (mua bằng SOL devnet).
import type { SkinId } from "./skins";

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

// ---------- 18 KHUNG TÊN ----------
export type FrameId =
  | "bronze" | "silver" | "gold" | "diamond" | "fire" | "ice" | "thunder" | "sakura"
  | "neon" | "galaxy" | "dragon" | "rainbow" | "challenger" | "taskmaster"
  | "obsidian" | "solflare" | "cybergrid" | "celestial";
export type FrameStyle = "solid" | "double" | "glow" | "prism" | "royal" | "cyber";
export interface FrameDef { id: FrameId; name: string; rarity: Rarity; c: [string, string]; glow: string | null; style: FrameStyle; unlock: Unlock }

export const FRAMES: Record<FrameId, FrameDef> = {
  bronze:     { id: "bronze",     name: "Đồng",         rarity: "Thường",      c: ["#b5703a", "#f0b070"], glow: null,      style: "solid",  unlock: FREE },
  silver:     { id: "silver",     name: "Bạc",          rarity: "Thường",      c: ["#aeb7c4", "#ffffff"], glow: null,      style: "solid",  unlock: Q("matches", 1) },
  gold:       { id: "gold",       name: "Vàng",         rarity: "Hiếm",        c: ["#e8a700", "#fff1a0"], glow: "#7a5600", style: "royal",  unlock: Q("wins", 3) },
  diamond:    { id: "diamond",    name: "Kim Cương",    rarity: "Sử thi",      c: ["#56d8ff", "#e9fbff"], glow: "#1b7aa8", style: "prism",  unlock: SOL(0.05) },
  fire:       { id: "fire",       name: "Lửa",          rarity: "Hiếm",        c: ["#ff4a12", "#ffd23f"], glow: "#8a2200", style: "glow",   unlock: SOL(0.02) },
  ice:        { id: "ice",        name: "Băng",         rarity: "Hiếm",        c: ["#7fcdf5", "#ffffff"], glow: "#2a6fa0", style: "double", unlock: Q("level", 3) },
  thunder:    { id: "thunder",    name: "Sấm Sét",      rarity: "Sử thi",      c: ["#ffe600", "#7a5cff"], glow: "#3a2a8a", style: "cyber",  unlock: SOL(0.03) },
  sakura:     { id: "sakura",     name: "Hoa Anh Đào",  rarity: "Hiếm",        c: ["#ff9fc4", "#fff6fa"], glow: "#9b3b68", style: "double", unlock: Q("emotes", 15) },
  neon:       { id: "neon",       name: "Neon",         rarity: "Sử thi",      c: ["#1de9b6", "#ff3dfc"], glow: "#0a5a4a", style: "cyber",  unlock: SOL(0.03) },
  galaxy:     { id: "galaxy",     name: "Thiên Hà",     rarity: "Sử thi",      c: ["#7a5cff", "#ffd23f"], glow: "#1a1050", style: "prism",  unlock: SOL(0.05) },
  dragon:     { id: "dragon",     name: "Rồng Vàng",    rarity: "Huyền thoại", c: ["#d6173f", "#ffd23f"], glow: "#5a0a18", style: "royal",  unlock: SOL(0.08) },
  challenger: { id: "challenger", name: "Thử Thách",    rarity: "Hiếm",        c: ["#3ddc84", "#e8fff0"], glow: "#0d5a30", style: "double", unlock: Q("challenges", 3) },
  taskmaster: { id: "taskmaster", name: "Bậc Thầy",     rarity: "Sử thi",      c: ["#ffb347", "#fff4d6"], glow: "#8a4a00", style: "royal",  unlock: Q("level", 6) },
  rainbow:    { id: "rainbow",    name: "Cầu Vồng",     rarity: "Huyền thoại", c: ["#ff5a5a", "#5ad1ff"], glow: "#4a2a6a", style: "prism",  unlock: Q("wins", 15) },
  obsidian:   { id: "obsidian",   name: "Hắc Diện",     rarity: "Sử thi",      c: ["#4c1d95", "#c084fc"], glow: "#2e1065", style: "cyber",  unlock: Q("sold", 10) },
  solflare:   { id: "solflare",   name: "Solflare",     rarity: "Huyền thoại", c: ["#9945ff", "#14f195"], glow: "#14f195", style: "prism",  unlock: SOL(0.06) },
  cybergrid:  { id: "cybergrid",  name: "Cyber Grid",   rarity: "Sử thi",      c: ["#00f5d4", "#f15bb5"], glow: "#00bbf9", style: "cyber",  unlock: Q("animals", 10) },
  celestial:  { id: "celestial",  name: "Thiên Giới",   rarity: "Huyền thoại", c: ["#fde047", "#38bdf8"], glow: "#0284c7", style: "royal",  unlock: Q("level", 10) },
};
export const isFrame = (v: unknown): v is FrameId => typeof v === "string" && v in FRAMES;

/** CSS inline cho chip tên (lobby, shop, hồ sơ) — có viền đa tầng & hiệu ứng chuyển động/phát sáng sống động */
export const frameCss = (id: FrameId | undefined): string => {
  const f = id && FRAMES[id]; if (!f) return "";
  const grad = id === "rainbow"
    ? "linear-gradient(90deg,#ff5a5a,#ffd23f,#5aff8a,#5ad1ff,#b05aff,#ff5a5a)"
    : f.style === "prism"
      ? `linear-gradient(115deg,${f.c[0]},${f.c[1]},#ffffff,${f.c[0]},${f.c[1]})`
      : `linear-gradient(90deg,${f.c[0]},${f.c[1]},#ffffffaa,${f.c[1]},${f.c[0]})`;
  const ring = f.style === "double" || f.style === "royal"
    ? `,0 0 0 2px #0f1020,0 0 0 3.5px ${f.c[0]},0 0 16px ${f.glow ?? f.c[0]}`
    : f.style === "cyber"
      ? `,inset 0 0 10px ${f.c[0]}aa,0 0 16px ${f.c[1]}cc`
      : f.glow
        ? `,0 0 14px ${f.c[0]}`
        : `,0 0 8px ${f.c[0]}88`;
  const anim = f.style === "prism" || id === "rainbow"
    ? "animation:frameFlow 2.2s linear infinite,frameGlow 2.4s ease-in-out infinite;"
    : f.style === "cyber"
      ? "animation:frameFlow 1.8s linear infinite,frameCyber 1.6s ease-in-out infinite;"
      : f.style === "royal" || f.style === "glow"
        ? "animation:frameFlow 2.8s linear infinite,frameGlow 2.2s ease-in-out infinite;"
        : "animation:frameFlow 3.4s linear infinite;";
  return `--fc:${f.c[0]};border:2.5px solid transparent;border-radius:10px;padding:2px 10px;background:linear-gradient(180deg,#1b2038ee,#0e1124f2) padding-box,${grad} border-box;background-size:100% 100%,260% 100%;box-shadow:0 2px 0 #0008${ring};${anim}`;
};

// ---------- 30 HIỆU ỨNG CHÂN THỰC (giữ nguyên 18 hiệu ứng cũ + thêm 12 hiệu ứng theo bộ chủ đề skin) ----------
export type FxId =
  | "stars" | "hearts" | "flames" | "snow" | "bubbles" | "leaves" | "sparks" | "rainbow" | "aura" | "wisps"
  | "lightning" | "sakura_petals" | "void_rift" | "cyber_matrix" | "frost_nova" | "solar_flare" | "poison_mist" | "blood_moon"
  | "sakura_blossom" | "ice_shards" | "galaxy_nebula" | "gold_glory"
  | "magma_steps" | "galaxy_trail" | "gold_steps" | "aurora_steps"
  | "sakura_crown" | "frost_crown" | "cyber_halo" | "aurora_halo";
export type FxPattern = "trail" | "spiral" | "fountain" | "orbit" | "rain" | "pulse" | "ember";
export const FX_SLOTS = ["body_hand", "footprint", "head"] as const;
export type FxSlot = typeof FX_SLOTS[number];
export type FxSlots = Partial<Record<FxSlot, FxId>>;

export interface FxDef {
  slot: FxSlot;
  id: FxId;
  name: string;
  rarity: Rarity;
  /** Chủ đề skin đồng bộ (tùy chọn) để ghép bộ Skin + Hiệu ứng */
  theme?: SkinId;
  pattern: FxPattern;
  colors: string[];
  every: number;
  up: number;
  grav: number;
  life: number;
  size: number;
  spread: number;
  unlock: Unlock;
}

export const FX: Record<FxId, FxDef> = {
  // --- 18 hiệu ứng gốc (giữ nguyên ID, slot, mở khóa) ---
  bubbles:        { id: "bubbles",       slot: "body_hand", theme: "ocean",   name: "Bong Bóng",       rarity: "Thường",      pattern: "fountain", colors: ["#9fe7ff", "#d6f6ff", "#38bdf8"], every: 0.08, up: 2.2, grav: -1.4, life: 1.15, size: 0.22, spread: 0.55, unlock: FREE },
  leaves:         { id: "leaves",        slot: "footprint", theme: "jungle",  name: "Lá Rơi",          rarity: "Thường",      pattern: "rain",     colors: ["#4fbf5a", "#a6e06a", "#d9a53a"], every: 0.08, up: 0.4, grav: -1.6, life: 1.35, size: 0.2,  spread: 0.95, unlock: FREE },
  stars:          { id: "stars",         slot: "head",      theme: "galaxy",  name: "Sao Lấp Lánh",    rarity: "Hiếm",        pattern: "orbit",    colors: ["#ffe27a", "#fff6c8", "#ffd23f"], every: 0.06, up: 1.2, grav: -0.4, life: 0.85, size: 0.2,  spread: 0.7,  unlock: Q("matches", 2) },
  hearts:         { id: "hearts",        slot: "body_hand", theme: "candy",   name: "Trái Tim",        rarity: "Hiếm",        pattern: "fountain", colors: ["#ff6b9a", "#ff9ec0", "#ff2e73"], every: 0.09, up: 2.6, grav: -0.8, life: 1.05, size: 0.22, spread: 0.45, unlock: Q("emotes", 10) },
  snow:           { id: "snow",          slot: "footprint", theme: "ice",     name: "Tuyết Rơi",       rarity: "Hiếm",        pattern: "rain",     colors: ["#ffffff", "#e0f2fe", "#bae6fd"], every: 0.05, up: 0.2, grav: -1.4, life: 1.3,  size: 0.17, spread: 1.1,  unlock: Q("level", 4) },
  sakura_petals:  { id: "sakura_petals", slot: "footprint", theme: "sakura",  name: "Cánh Anh Đào",    rarity: "Hiếm",        pattern: "rain",     colors: ["#fbcfe8", "#f472b6", "#ffffff"], every: 0.06, up: 0.5, grav: -1.2, life: 1.4,  size: 0.2,  spread: 1.05, unlock: Q("matches", 5) },
  poison_mist:    { id: "poison_mist",   slot: "body_hand", theme: "jungle",  name: "Khói Độc",        rarity: "Hiếm",        pattern: "ember",    colors: ["#22c55e", "#84cc16", "#14532d"], every: 0.06, up: 1.8, grav: -0.6, life: 1.1,  size: 0.26, spread: 0.65, unlock: Q("sold", 6) },
  flames:         { id: "flames",        slot: "body_hand", theme: "lava",    name: "Lửa Cháy",        rarity: "Sử thi",      pattern: "ember",    colors: ["#ff3b0a", "#ff9a3c", "#fde047"], every: 0.04, up: 3.4, grav: -1.8, life: 0.65, size: 0.25, spread: 0.4,  unlock: SOL(0.03) },
  sparks:         { id: "sparks",        slot: "footprint", theme: "cyber",   name: "Tia Điện",        rarity: "Sử thi",      pattern: "pulse",    colors: ["#fff200", "#38bdf8", "#ffffff"], every: 0.05, up: 2.2, grav: -5.5, life: 0.4,  size: 0.16, spread: 0.8,  unlock: SOL(0.03) },
  wisps:          { id: "wisps",         slot: "head",      theme: "ghost",   name: "Bóng Ma",         rarity: "Sử thi",      pattern: "orbit",    colors: ["#c084fc", "#7c3aed", "#e9d5ff"], every: 0.06, up: 1.5, grav: -0.9, life: 1.25, size: 0.24, spread: 0.75, unlock: Q("sold", 15) },
  frost_nova:     { id: "frost_nova",    slot: "footprint", theme: "ice",     name: "Bão Tinh Thể",    rarity: "Sử thi",      pattern: "pulse",    colors: ["#38bdf8", "#e0f2fe", "#0284c7"], every: 0.05, up: 1.8, grav: -2.2, life: 0.75, size: 0.21, spread: 0.9,  unlock: Q("level", 5) },
  cyber_matrix:   { id: "cyber_matrix",  slot: "body_hand", theme: "cyber",   name: "Cyber Matrix",    rarity: "Sử thi",      pattern: "spiral",   colors: ["#00f5d4", "#14f195", "#38bdf8"], every: 0.045,up: 2.8, grav: -0.5, life: 0.9,  size: 0.19, spread: 0.75, unlock: SOL(0.04) },
  lightning:      { id: "lightning",     slot: "head",      theme: "neon",    name: "Lôi Đình",        rarity: "Sử thi",      pattern: "pulse",    colors: ["#fde047", "#ffffff", "#818cf8"], every: 0.04, up: 2.8, grav: -6.0, life: 0.35, size: 0.18, spread: 0.95, unlock: Q("wins", 6) },
  blood_moon:     { id: "blood_moon",    slot: "head",      theme: "ruby",    name: "Huyết Nguyệt",    rarity: "Sử thi",      pattern: "orbit",    colors: ["#ef4444", "#991b1b", "#fca5a5"], every: 0.05, up: 1.6, grav: -0.6, life: 1.0,  size: 0.24, spread: 0.8,  unlock: SOL(0.04) },
  rainbow:        { id: "rainbow",       slot: "footprint", theme: "candy",   name: "Cầu Vồng",        rarity: "Huyền thoại", pattern: "fountain", colors: ["#ff5a5a", "#ffb15a", "#fff35a", "#5aff8a", "#5ad1ff", "#b05aff"], every: 0.035, up: 1.6, grav: -0.8, life: 0.95, size: 0.24, spread: 0.45, unlock: Q("wins", 8) },
  aura:           { id: "aura",          slot: "head",      theme: "gold",    name: "Hào Quang",       rarity: "Huyền thoại", pattern: "spiral",   colors: ["#fde047", "#fff7cc", "#f59e0b"], every: 0.04, up: 3.4, grav: -1.5, life: 0.95, size: 0.25, spread: 0.7,  unlock: SOL(0.08) },
  void_rift:      { id: "void_rift",     slot: "body_hand", theme: "shadow",  name: "Khe Hư Không",    rarity: "Huyền thoại", pattern: "spiral",   colors: ["#9945ff", "#14f195", "#1e1b4b"], every: 0.04, up: 2.9, grav: -1.2, life: 1.05, size: 0.26, spread: 0.8,  unlock: SOL(0.08) },
  solar_flare:    { id: "solar_flare",   slot: "head",      theme: "lava",    name: "Nhật Thực",       rarity: "Huyền thoại", pattern: "spiral",   colors: ["#fbbf24", "#f97316", "#ffffff"], every: 0.038,up: 3.6, grav: -1.6, life: 0.88, size: 0.26, spread: 0.8,  unlock: Q("level", 10) },

  // --- 12 hiệu ứng mới theo bộ chủ đề Skin (đủ bộ 3 slot: Tay & Thân · Dấu Chân · Đầu) ---
  sakura_blossom: { id: "sakura_blossom", slot: "body_hand", theme: "sakura", name: "Cánh Đào Tay",    rarity: "Hiếm",        pattern: "fountain", colors: ["#ff9ec4", "#ffd6e8", "#ffffff"], every: 0.055, up: 2.1, grav: -0.9, life: 0.95, size: 0.24, spread: 0.55, unlock: Q("matches", 6) },
  ice_shards:     { id: "ice_shards",     slot: "body_hand", theme: "ice",    name: "Băng Quyền",      rarity: "Hiếm",        pattern: "pulse",    colors: ["#76d0ff", "#e0f7ff", "#ffffff"], every: 0.05,  up: 2.3, grav: -1.2, life: 0.85, size: 0.24, spread: 0.55, unlock: Q("level", 5) },
  galaxy_nebula:  { id: "galaxy_nebula",  slot: "body_hand", theme: "galaxy", name: "Tinh Vân Quyền",  rarity: "Sử thi",      pattern: "spiral",   colors: ["#8b5cf6", "#ffd23f", "#c4b5fd"], every: 0.045, up: 2.6, grav: -0.6, life: 0.95, size: 0.26, spread: 0.65, unlock: SOL(0.04) },
  gold_glory:     { id: "gold_glory",     slot: "body_hand", theme: "gold",   name: "Hoàng Kim Quyền", rarity: "Huyền thoại", pattern: "spiral",   colors: ["#ffd23f", "#fff6c2", "#f59e0b"], every: 0.04,  up: 2.9, grav: -0.8, life: 0.95, size: 0.26, spread: 0.65, unlock: SOL(0.08) },

  magma_steps:    { id: "magma_steps",    slot: "footprint", theme: "lava",   name: "Bước Dung Nham",  rarity: "Sử thi",      pattern: "ember",    colors: ["#ff4a12", "#ff9a3c", "#ffe047"], every: 0.05,  up: 1.9, grav: -1.4, life: 0.85, size: 0.23, spread: 0.75, unlock: SOL(0.03) },
  galaxy_trail:   { id: "galaxy_trail",   slot: "footprint", theme: "galaxy", name: "Bước Thiên Hà",   rarity: "Sử thi",      pattern: "orbit",    colors: ["#6366f1", "#ffd23f", "#c4b5fd"], every: 0.05,  up: 1.4, grav: -0.5, life: 1.05, size: 0.22, spread: 0.8,  unlock: SOL(0.04) },
  gold_steps:     { id: "gold_steps",     slot: "footprint", theme: "gold",   name: "Bước Hoàng Kim",  rarity: "Huyền thoại", pattern: "pulse",    colors: ["#ffd23f", "#fff7cc", "#f59e0b"], every: 0.045, up: 1.6, grav: -0.8, life: 1.1,  size: 0.24, spread: 0.8,  unlock: SOL(0.08) },
  aurora_steps:   { id: "aurora_steps",   slot: "footprint", theme: "aurora", name: "Bước Cực Quang",  rarity: "Huyền thoại", pattern: "rain",     colors: ["#2ce3b2", "#c47dff", "#7dd3fc"], every: 0.045, up: 1.5, grav: -0.6, life: 1.15, size: 0.24, spread: 0.85, unlock: Q("wins", 12) },

  sakura_crown:   { id: "sakura_crown",   slot: "head",      theme: "sakura", name: "Vòng Anh Đào",    rarity: "Hiếm",        pattern: "orbit",    colors: ["#ff9ec4", "#ffd6e8", "#ffffff"], every: 0.06,  up: 1.1, grav: -0.4, life: 0.95, size: 0.22, spread: 0.75, unlock: Q("emotes", 12) },
  frost_crown:    { id: "frost_crown",    slot: "head",      theme: "ice",    name: "Vương Miện Băng", rarity: "Sử thi",      pattern: "orbit",    colors: ["#76d0ff", "#e0f7ff", "#ffffff"], every: 0.055, up: 1.2, grav: -0.4, life: 0.95, size: 0.23, spread: 0.75, unlock: Q("level", 7) },
  cyber_halo:     { id: "cyber_halo",     slot: "head",      theme: "cyber",  name: "Vòng Cyber",      rarity: "Sử thi",      pattern: "spiral",   colors: ["#00f5d4", "#fff200", "#38bdf8"], every: 0.05,  up: 1.4, grav: -0.5, life: 0.9,  size: 0.23, spread: 0.8,  unlock: SOL(0.04) },
  aurora_halo:    { id: "aurora_halo",    slot: "head",      theme: "aurora", name: "Vầng Cực Quang",  rarity: "Huyền thoại", pattern: "orbit",    colors: ["#2ce3b2", "#c47dff", "#e0f2fe"], every: 0.045, up: 1.5, grav: -0.4, life: 1.0,  size: 0.25, spread: 0.8,  unlock: SOL(0.08) },
};
export const isFx = (v: unknown): v is FxId => typeof v === "string" && Object.hasOwn(FX, v);

export function resolveFxSlots(value: unknown, legacy?: unknown, allowed: (id: FxId) => boolean = () => true): FxSlots {
  const result: FxSlots = {};
  if (value === undefined && isFx(legacy) && allowed(legacy)) result[FX[legacy].slot] = legacy;
  if (!value || typeof value !== "object") return result;
  for (const slot of FX_SLOTS) {
    if (!Object.hasOwn(value, slot)) continue;
    const id = (value as Record<string, unknown>)[slot];
    if (isFx(id) && FX[id].slot === slot && allowed(id)) result[slot] = id;
  }
  return result;
}

// ---------- EMOTE MỞ RỘNG ----------
export const EMOTE_EXTRA = [
  "heartBroken", "hearts", "alert", "anger", "drop", "exclamations", "music", "sleep", "stars", "swirl", "circle", "cross", "dots", "cloud", "bars",
  "bunny1", "bunny2", "bunny3", "bunny4", "bunny5", "bunny6", "bunny7", "bunny8", "bunny9", "bunny10", "bunny11", "bunny12", "bunny13",
  "bunny14", "bunny15", "bunny16", "bunny17", "bunny18", "bunny19", "bunny20", "bunny21", "bunny22", "bunny23", "bunny24", "bunny25", "bunny26",
  "fox1", "fox2", "fox3", "fox4", "fox5", "fox6", "fox7", "fox8", "fox9", "fox10", "fox11", "fox12", "fox13", "fox14", "fox15", "fox16", "fox17", "fox18", "fox19",
  "viral1", "viral2", "viral3", "viral4",
] as const;
export type ExtraEmoteId = (typeof EMOTE_EXTRA)[number];
export const isExtraEmote = (v: unknown): v is ExtraEmoteId => typeof v === "string" && (EMOTE_EXTRA as readonly string[]).includes(v);

export const EMOTE_FRAMES: Partial<Record<string, readonly string[]>> = {
  dots: ["dots1", "dots2", "dots3"],
  drop: ["drop", "drops"],
  sleep: ["sleep", "sleeps"],
};
export const emoteFrames = (id: string): readonly string[] => EMOTE_FRAMES[id] ?? [id];

export const EMOTE_UNLOCK: Record<ExtraEmoteId, Unlock> = {
  heartBroken: FREE, hearts: FREE, alert: FREE, anger: Q("matches", 2), drop: Q("matches", 4),
  exclamations: Q("emotes", 8), music: Q("emotes", 15), sleep: Q("level", 2),
  stars: Q("wins", 2), swirl: Q("wins", 5), circle: SOL(0.005), cross: SOL(0.005), dots: Q("emotes", 4),
  cloud: SOL(0.01), bars: Q("animals", 7),
  bunny1: SOL(0.01), bunny2: SOL(0.01), bunny3: SOL(0.01), bunny4: SOL(0.01), bunny5: SOL(0.01), bunny6: SOL(0.01),
  bunny7: SOL(0.01), bunny8: SOL(0.01), bunny9: SOL(0.01), bunny10: SOL(0.01), bunny11: SOL(0.01), bunny12: SOL(0.01),
  bunny13: SOL(0.01), bunny14: SOL(0.01), bunny15: SOL(0.01), bunny16: SOL(0.01), bunny17: SOL(0.01), bunny18: SOL(0.01),
  bunny19: SOL(0.01), bunny20: SOL(0.01), bunny21: SOL(0.01), bunny22: SOL(0.01), bunny23: SOL(0.01), bunny24: SOL(0.01),
  bunny25: SOL(0.01), bunny26: SOL(0.01),
  fox1: SOL(0.015), fox2: SOL(0.015), fox3: SOL(0.015), fox4: SOL(0.015), fox5: SOL(0.015), fox6: SOL(0.015),
  fox7: SOL(0.015), fox8: SOL(0.015), fox9: SOL(0.015), fox10: SOL(0.015), fox11: SOL(0.015), fox12: SOL(0.015),
  fox13: SOL(0.015), fox14: SOL(0.015), fox15: SOL(0.015), fox16: SOL(0.015), fox17: SOL(0.015), fox18: SOL(0.015),
  fox19: SOL(0.015),
  viral1: SOL(0.02), viral2: SOL(0.02), viral3: SOL(0.02), viral4: SOL(0.02),
};
export type CosKind = "frame" | "fx" | "emote";
export const cosUnlock = (kind: CosKind, id: string): Unlock | undefined => (kind === "frame" ? FRAMES[id as FrameId]?.unlock : kind === "fx" ? FX[id as FxId]?.unlock : EMOTE_UNLOCK[id as ExtraEmoteId]);
export const cosMemo = (kind: CosKind, id: string, nonce: string) => `bb:cos:${kind}:${id}:${nonce}`;
