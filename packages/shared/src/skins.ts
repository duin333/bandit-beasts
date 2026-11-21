// Skin = bảng màu thuần trang trí (không đổi hitbox/chỉ số → không pay-to-win, mục 10.1).
// Dùng được cho mọi thú. Ở bản hackathon: NFT Metaplex Core trên devnet, mua bằng SOL devnet.

export type SkinId = "gold" | "neon" | "galaxy" | "sakura";

export interface SkinDef {
  id: SkinId;
  name: string;
  rarity: "Hiếm" | "Sử thi" | "Huyền thoại";
  body: string;
  accent: string;
  glow: string | null; // phát sáng nhẹ
  priceLamports: number; // SOL devnet
}

export const SKINS: Record<SkinId, SkinDef> = {
  sakura: { id: "sakura", name: "Hoa Anh Đào", rarity: "Hiếm", body: "#ffb7d0", accent: "#ffffff", glow: null, priceLamports: 50_000_000 },
  neon: { id: "neon", name: "Neon Đêm", rarity: "Sử thi", body: "#1de9b6", accent: "#ff3dfc", glow: "#0b6b56", priceLamports: 100_000_000 },
  galaxy: { id: "galaxy", name: "Thiên Hà", rarity: "Sử thi", body: "#3b2a8f", accent: "#ffd23f", glow: "#1a1050", priceLamports: 100_000_000 },
  gold: { id: "gold", name: "Hoàng Kim", rarity: "Huyền thoại", body: "#ffcc33", accent: "#fff4c2", glow: "#5a4200", priceLamports: 200_000_000 },
};

export const skinMemo = (skin: SkinId, nonce: string) => `bb:skin:${skin}:${nonce}`;
