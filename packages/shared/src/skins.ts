// Skin = bảng màu + shader hiệu ứng thời gian thực (thuần trang trí, không đổi hitbox/chỉ số).
// 24 skin độc đáo dùng được cho mọi thú, hỗ trợ Mint NFT Metaplex Core trên Solana Devnet.

export type SkinId = "gold" | "neon" | "galaxy" | "sakura" | "ice" | "lava" | "jungle" | "sunset" | "ocean" | "candy" | "shadow" | "platinum" | "emerald" | "ruby" | "silver" | "bronze" | "ghost" | "honey" | "lavender" | "mint" | "coral" | "cyber" | "autumn" | "aurora";
export type SkinShader = "holo" | "magma" | "frost" | "chrome" | "comic" | "glitch";
export type SkinPattern = "blossom" | "nebula" | "veins" | "crystal" | "circuit" | "wave" | "brushed" | "swirl" | "aurora";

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
  shader: SkinShader;
  pattern: SkinPattern;
  priceLamports: number;
}

export const SKINS: Record<SkinId, SkinDef> = {
  sakura:   { id: "sakura",   name: "Hoa Anh Đào",  rarity: "Hiếm",        body: "#ffb7d0", accent: "#fff0f6", glow: "#521634", ramp: ["#8a3860", "#ff9ac2", "#fff7fb"], rim: "#ff85c0", sparkle: true, shader: "comic",  pattern: "blossom", priceLamports: 50_000_000 },
  neon:     { id: "neon",     name: "Neon Đêm",     rarity: "Sử thi",      body: "#1de9b6", accent: "#ff3dfc", glow: "#0d6e5a", ramp: ["#07102e", "#10e6bc", "#d8fff8"], rim: "#ff4dff", sparkle: true, shader: "holo",   pattern: "circuit", priceLamports: 100_000_000 },
  galaxy:   { id: "galaxy",   name: "Thiên Hà",     rarity: "Sử thi",      body: "#3b2a8f", accent: "#ffd23f", glow: "#23146b", ramp: ["#080528", "#4f36c8", "#d2c2ff"], rim: "#8fb8ff", sparkle: true, shader: "holo",   pattern: "nebula",  priceLamports: 100_000_000 },
  ice:      { id: "ice",      name: "Băng Giá",     rarity: "Hiếm",        body: "#bfe9ff", accent: "#ffffff", glow: "#104a73", ramp: ["#154070", "#76d0ff", "#f4fcff"], rim: "#c4f2ff", sparkle: true, shader: "frost",  pattern: "crystal", priceLamports: 50_000_000 },
  lava:     { id: "lava",     name: "Dung Nham",    rarity: "Sử thi",      body: "#ff5a1f", accent: "#ffe047", glow: "#7d1c00", ramp: ["#210703", "#ff4a12", "#ffeb85"], rim: "#ffaa3c", shader: "magma",  pattern: "veins",   priceLamports: 100_000_000 },
  jungle:   { id: "jungle",   name: "Rừng Xanh",    rarity: "Hiếm",        body: "#3f9e4a", accent: "#e8ff9a", glow: "#104519", ramp: ["#0c3214", "#44b352", "#ecffc9"], rim: "#c9f578", shader: "comic",  pattern: "blossom", priceLamports: 50_000_000 },
  sunset:   { id: "sunset",   name: "Hoàng Hôn",    rarity: "Hiếm",        body: "#ff8a5c", accent: "#ffe08a", glow: "#5e2218", ramp: ["#441860", "#ff7754", "#ffedb5"], rim: "#ffba6b", shader: "magma",  pattern: "wave",    priceLamports: 50_000_000 },
  ocean:    { id: "ocean",    name: "Đại Dương",    rarity: "Hiếm",        body: "#1b78c9", accent: "#7ff4ff", glow: "#0a3e73", ramp: ["#062047", "#1e88e0", "#c2f7ff"], rim: "#72ebff", sparkle: true, shader: "frost",  pattern: "wave",    priceLamports: 50_000_000 },
  candy:    { id: "candy",    name: "Kẹo Ngọt",     rarity: "Hiếm",        body: "#ff7ad9", accent: "#7af0ff", glow: "#5c174d", ramp: ["#731d63", "#ff7ad8", "#fff2fc"], rim: "#8ff5ff", sparkle: true, shader: "comic",  pattern: "swirl",   priceLamports: 50_000_000 },
  shadow:   { id: "shadow",   name: "Bóng Đêm",     rarity: "Sử thi",      body: "#2a2538", accent: "#b66bff", glow: "#2a0e54", ramp: ["#04020a", "#32284d", "#9a88cf"], rim: "#bc75ff", sparkle: true, shader: "glitch", pattern: "veins",   priceLamports: 100_000_000 },
  platinum: { id: "platinum", name: "Bạch Kim",     rarity: "Huyền thoại", body: "#e6edf5", accent: "#ffffff", glow: "#323c52", ramp: ["#2d374a", "#d2deed", "#ffffff"], rim: "#ffffff", metal: true, sparkle: true, shader: "chrome", pattern: "brushed", priceLamports: 200_000_000 },
  emerald:  { id: "emerald",  name: "Ngọc Lục Bảo", rarity: "Sử thi",      body: "#18c27a", accent: "#d4fff0", glow: "#065436", ramp: ["#032618", "#15c47a", "#d0ffed"], rim: "#85ffc9", sparkle: true, shader: "frost",  pattern: "crystal", priceLamports: 100_000_000 },
  ruby:     { id: "ruby",     name: "Hồng Ngọc",    rarity: "Sử thi",      body: "#d6173f", accent: "#ffc2d0", glow: "#5e0820", ramp: ["#2e0210", "#de1645", "#ffd0dc"], rim: "#ff7da0", sparkle: true, shader: "magma",  pattern: "crystal", priceLamports: 100_000_000 },
  silver:   { id: "silver",   name: "Bạc Sáng",     rarity: "Sử thi",      body: "#c3cad4", accent: "#ffffff", glow: "#2c364a", ramp: ["#36404f", "#c0c9d6", "#f8fcff"], rim: "#edf3fc", metal: true, shader: "chrome", pattern: "brushed", priceLamports: 100_000_000 },
  bronze:   { id: "bronze",   name: "Đồng Cổ",      rarity: "Hiếm",        body: "#b5703a", accent: "#ffd6a0", glow: "#3b1b06", ramp: ["#331804", "#bd7036", "#ffe3b8"], rim: "#f5b878", metal: true, shader: "chrome", pattern: "brushed", priceLamports: 50_000_000 },
  ghost:    { id: "ghost",    name: "Ma Quái",      rarity: "Sử thi",      body: "#d9fff5", accent: "#7fffd4", glow: "#20705e", ramp: ["#0d453d", "#8ff5dc", "#f5fffd"], rim: "#bffff2", sparkle: true, shader: "holo",   pattern: "aurora",  priceLamports: 100_000_000 },
  honey:    { id: "honey",    name: "Mật Ong",      rarity: "Hiếm",        body: "#f4b324", accent: "#fff0a8", glow: "#5e3600", ramp: ["#543002", "#f7b31c", "#fff6c2"], rim: "#ffda66", metal: true, sparkle: true, shader: "chrome", pattern: "swirl",   priceLamports: 50_000_000 },
  lavender: { id: "lavender", name: "Oải Hương",    rarity: "Hiếm",        body: "#b79bf0", accent: "#fff3ff", glow: "#3b2770", ramp: ["#402d78", "#bc9ff5", "#fcf6ff"], rim: "#e2d0ff", sparkle: true, shader: "holo",   pattern: "blossom", priceLamports: 50_000_000 },
  mint:     { id: "mint",     name: "Bạc Hà",       rarity: "Hiếm",        body: "#7fe8c0", accent: "#ffffff", glow: "#105242", ramp: ["#145c54", "#82ebc3", "#f4fffa"], rim: "#cbfcec", shader: "frost",  pattern: "swirl",   priceLamports: 50_000_000 },
  coral:    { id: "coral",    name: "San Hô",       rarity: "Hiếm",        body: "#ff6f6f", accent: "#ffe0d0", glow: "#5e1722", ramp: ["#631724", "#ff7070", "#fff2e8"], rim: "#ffb0a6", shader: "comic",  pattern: "wave",    priceLamports: 50_000_000 },
  cyber:    { id: "cyber",    name: "Cyber Punk",   rarity: "Sử thi",      body: "#0f1a3a", accent: "#fff200", glow: "#1a2373", ramp: ["#050724", "#1f32a8", "#3df5ff"], rim: "#fff200", sparkle: true, shader: "glitch", pattern: "circuit", priceLamports: 100_000_000 },
  autumn:   { id: "autumn",   name: "Lá Thu",       rarity: "Hiếm",        body: "#d9791e", accent: "#ffe08a", glow: "#4d1b06", ramp: ["#441504", "#e07b1c", "#ffedb0"], rim: "#ffb852", shader: "comic",  pattern: "blossom", priceLamports: 50_000_000 },
  aurora:   { id: "aurora",   name: "Cực Quang",    rarity: "Huyền thoại", body: "#3de0b0", accent: "#c47dff", glow: "#104c6b", ramp: ["#0a1847", "#2ce3b2", "#ecc2ff"], rim: "#c47dff", sparkle: true, shader: "holo",   pattern: "aurora",  priceLamports: 200_000_000 },
  gold:     { id: "gold",     name: "Hoàng Kim",    rarity: "Huyền thoại", body: "#ffcc33", accent: "#fff7cc", glow: "#634500", ramp: ["#543504", "#f7b81e", "#fff6c4"], rim: "#fff3a6", metal: true, sparkle: true, shader: "chrome", pattern: "brushed", priceLamports: 200_000_000 },
};

export const skinMemo = (skin: SkinId, nonce: string) => `bb:skin:${skin}:${nonce}`;
