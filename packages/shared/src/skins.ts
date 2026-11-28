// Skin = bảng màu + shader hiệu ứng thời gian thực (thuần trang trí, không đổi hitbox/chỉ số).
// 24 skin độc đáo dùng được cho mọi thú, hỗ trợ Mint NFT Metaplex Core trên Solana Devnet.

export type SkinId = "gold" | "neon" | "galaxy" | "sakura" | "ice" | "lava" | "jungle" | "sunset" | "ocean" | "candy" | "shadow" | "platinum" | "emerald" | "ruby" | "silver" | "bronze" | "ghost" | "honey" | "lavender" | "mint" | "coral" | "cyber" | "autumn" | "aurora";
export type SkinShader = "holo" | "pulse" | "frost" | "chrome";

export interface SkinDef {
  id: SkinId;
  name: string;
  rarity: "Hiếm" | "Sử thi" | "Huyền thoại";
  body: string;
  accent: string;
  glow: string | null;
  /** Gradient-map theo độ sáng texture gốc: [tối, giữa, sáng] */
  ramp: [string, string, string];
  rim: string;
  sparkle?: boolean; // sao lấp lánh động theo thời gian
  metal?: boolean;   // ánh kim phản xạ quét sáng động
  shader?: SkinShader; // hiệu ứng bề mặt động: holo (cực quang), pulse (nhịp thở dung nham/năng lượng), frost (tinh thể băng), chrome (gương kim loại)
  priceLamports: number;
}

export const SKINS: Record<SkinId, SkinDef> = {
  sakura:   { id: "sakura",   name: "Hoa Anh Đào",  rarity: "Hiếm",        body: "#ffb7d0", accent: "#ffffff", glow: "#3a1024", ramp: ["#7a3354", "#ff9fc4", "#fff6fa"], rim: "#ffd6e8", sparkle: true, priceLamports: 50_000_000 },
  neon:     { id: "neon",     name: "Neon Đêm",     rarity: "Sử thi",      body: "#1de9b6", accent: "#ff3dfc", glow: "#0a5a4a", ramp: ["#050b24", "#10d6ae", "#d4fff6"], rim: "#ff3dfc", shader: "holo", priceLamports: 100_000_000 },
  galaxy:   { id: "galaxy",   name: "Thiên Hà",     rarity: "Sử thi",      body: "#3b2a8f", accent: "#ffd23f", glow: "#1a1050", ramp: ["#070420", "#4630b0", "#c9b8ff"], rim: "#7fa8ff", sparkle: true, shader: "holo", priceLamports: 100_000_000 },
  ice:      { id: "ice",      name: "Băng Giá",     rarity: "Hiếm",        body: "#bfe9ff", accent: "#ffffff", glow: "#0c3554", ramp: ["#173a63", "#7fcdf5", "#f2fbff"], rim: "#d9f3ff", sparkle: true, shader: "frost", priceLamports: 50_000_000 },
  lava:     { id: "lava",     name: "Dung Nham",    rarity: "Sử thi",      body: "#ff5a1f", accent: "#ffd23f", glow: "#6a1600", ramp: ["#1c0603", "#ff4a12", "#ffe27a"], rim: "#ff9a3c", shader: "pulse", priceLamports: 100_000_000 },
  jungle:   { id: "jungle",   name: "Rừng Xanh",    rarity: "Hiếm",        body: "#3f9e4a", accent: "#e8ff9a", glow: "#0d3514", ramp: ["#0b2a12", "#43a84f", "#e9ffc4"], rim: "#c9f27a", priceLamports: 50_000_000 },
  sunset:   { id: "sunset",   name: "Hoàng Hôn",    rarity: "Hiếm",        body: "#ff8a5c", accent: "#ffd1a1", glow: "#4a1c14", ramp: ["#3a1550", "#ff7a59", "#ffe9b0"], rim: "#ffb36b", shader: "pulse", priceLamports: 50_000_000 },
  ocean:    { id: "ocean",    name: "Đại Dương",    rarity: "Hiếm",        body: "#1b78c9", accent: "#7ff0ff", glow: "#08305a", ramp: ["#051a3a", "#1f7fd1", "#b8f4ff"], rim: "#6fe3ff", shader: "frost", priceLamports: 50_000_000 },
  candy:    { id: "candy",    name: "Kẹo Ngọt",     rarity: "Hiếm",        body: "#ff7ad9", accent: "#7af0ff", glow: "#4a123e", ramp: ["#6a1b5c", "#ff7fd8", "#fff0fb"], rim: "#8ff3ff", sparkle: true, shader: "holo", priceLamports: 50_000_000 },
  shadow:   { id: "shadow",   name: "Bóng Đêm",     rarity: "Sử thi",      body: "#2a2538", accent: "#a65bff", glow: "#1c0a3a", ramp: ["#020104", "#2d2740", "#8a7fb5"], rim: "#a65bff", shader: "pulse", priceLamports: 100_000_000 },
  platinum: { id: "platinum", name: "Bạch Kim",     rarity: "Huyền thoại", body: "#e6edf5", accent: "#ffffff", glow: "#2a3140", ramp: ["#2b3342", "#cdd8e6", "#ffffff"], rim: "#ffffff", metal: true, sparkle: true, shader: "chrome", priceLamports: 200_000_000 },
  emerald:  { id: "emerald",  name: "Ngọc Lục Bảo", rarity: "Sử thi",      body: "#18c27a", accent: "#d4fff0", glow: "#04402a", ramp: ["#021f14", "#14b872", "#c8ffe9"], rim: "#7dffc4", sparkle: true, shader: "frost", priceLamports: 100_000_000 },
  ruby:     { id: "ruby",     name: "Hồng Ngọc",    rarity: "Sử thi",      body: "#d6173f", accent: "#ffc2d0", glow: "#4a0618", ramp: ["#26020d", "#d01540", "#ffc7d4"], rim: "#ff7a98", sparkle: true, shader: "pulse", priceLamports: 100_000_000 },
  silver:   { id: "silver",   name: "Bạc Sáng",     rarity: "Sử thi",      body: "#c3cad4", accent: "#ffffff", glow: "#242c3a", ramp: ["#343b47", "#b9c1cd", "#f7fbff"], rim: "#e8eef7", metal: true, shader: "chrome", priceLamports: 100_000_000 },
  bronze:   { id: "bronze",   name: "Đồng Cổ",      rarity: "Hiếm",        body: "#b5703a", accent: "#ffd6a0", glow: "#2c1404", ramp: ["#2c1504", "#b36a32", "#ffe0b0"], rim: "#f0b070", metal: true, shader: "chrome", priceLamports: 50_000_000 },
  ghost:    { id: "ghost",    name: "Ma Quái",      rarity: "Sử thi",      body: "#d9fff5", accent: "#7fffd4", glow: "#1b5a4c", ramp: ["#0b3a33", "#8ff2d8", "#f4fffc"], rim: "#b8fff0", sparkle: true, shader: "pulse", priceLamports: 100_000_000 },
  honey:    { id: "honey",    name: "Mật Ong",      rarity: "Hiếm",        body: "#f4b324", accent: "#fff0a8", glow: "#4a2a00", ramp: ["#4a2a02", "#f2ad1a", "#fff4b8"], rim: "#ffd45a", metal: true, priceLamports: 50_000_000 },
  lavender: { id: "lavender", name: "Oải Hương",    rarity: "Hiếm",        body: "#b79bf0", accent: "#fff3ff", glow: "#2e1f58", ramp: ["#3a2a6b", "#b59af0", "#fbf4ff"], rim: "#dccbff", sparkle: true, priceLamports: 50_000_000 },
  mint:     { id: "mint",     name: "Bạc Hà",       rarity: "Hiếm",        body: "#7fe8c0", accent: "#ffffff", glow: "#0d4034", ramp: ["#12514a", "#7fe6bf", "#f2fff9"], rim: "#c5fbe9", shader: "frost", priceLamports: 50_000_000 },
  coral:    { id: "coral",    name: "San Hô",       rarity: "Hiếm",        body: "#ff6f6f", accent: "#ffe0d0", glow: "#4a121a", ramp: ["#5a1420", "#ff6e6e", "#fff0e6"], rim: "#ffa9a0", priceLamports: 50_000_000 },
  cyber:    { id: "cyber",    name: "Cyber Punk",   rarity: "Sử thi",      body: "#0f1a3a", accent: "#fff200", glow: "#141a55", ramp: ["#04051a", "#1b2a8f", "#37f2ff"], rim: "#fff200", shader: "holo", priceLamports: 100_000_000 },
  autumn:   { id: "autumn",   name: "Lá Thu",       rarity: "Hiếm",        body: "#d9791e", accent: "#ffe08a", glow: "#3a1404", ramp: ["#3a1204", "#d8741a", "#ffe9a8"], rim: "#ffb04a", priceLamports: 50_000_000 },
  aurora:   { id: "aurora",   name: "Cực Quang",    rarity: "Huyền thoại", body: "#3de0b0", accent: "#b06bff", glow: "#0c3a52", ramp: ["#08143a", "#27d8a8", "#e8b8ff"], rim: "#b06bff", sparkle: true, shader: "holo", priceLamports: 200_000_000 },
  gold:     { id: "gold",     name: "Hoàng Kim",    rarity: "Huyền thoại", body: "#ffcc33", accent: "#fff4c2", glow: "#4a3400", ramp: ["#4a2f04", "#f2b21e", "#fff3b8"], rim: "#fff0a0", metal: true, sparkle: true, shader: "chrome", priceLamports: 200_000_000 },
};

export const skinMemo = (skin: SkinId, nonce: string) => `bb:skin:${skin}:${nonce}`;
