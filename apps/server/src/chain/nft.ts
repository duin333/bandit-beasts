// NFT Metaplex Core (devnet): huy hiệu vô địch (soulbound, đóng băng vĩnh viễn) và skin (chuyển nhượng được, royalty 5%).
// Server trả phí mint bằng SERVER_KEYPAIR. Chỉ bật khi profile cho phép (solana.enabled).
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { generateSigner, keypairIdentity, publicKey, type Umi } from "@metaplex-foundation/umi";
import { create, fetchAsset, mplCore } from "@metaplex-foundation/mpl-core";
import bs58 from "bs58";
import { ITEM_BY_ID, MARKET_FEES, RARITY_META, SEASON_ID, SKINS, itemMaxSupply, type SkinId } from "@bb/shared";
import { chain } from "./chain.js";
import { ensureAssetRegisteredOnchain, fetchMarketConfig, marketChainEnabled } from "./market.js";
import { RPC_URL, rpc } from "./solana.js";

const PUBLIC_URL = () => (process.env.PUBLIC_URL ?? "http://localhost:2567").replace(/\/+$/, "");

let umi: Umi | null = null;
function getUmi(): Umi | null {
  if (umi) return umi;
  if (!chain.authority) return null;
  umi = createUmi(RPC_URL, "confirmed").use(mplCore());
  umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(chain.authority.secretKey)));
  return umi;
}
export const nftEnabled = () => !!chain.authority;

export interface Minted { asset: string; signature: string }

/** Huy hiệu vô địch: không chuyển nhượng được (PermanentFreezeDelegate frozen) */
export async function mintBadge(owner: string, info: { matchId: string; code: string; mode: string; map: string; team: string }): Promise<Minted | null> {
  const u = getUmi();
  if (!u) return null;
  try {
    const asset = generateSigner(u);
    const res = await create(u, {
      asset,
      owner: publicKey(owner),
      name: `Bandit Beasts – Vô địch ${info.code}`,
      uri: `${PUBLIC_URL()}/meta/badge/${info.matchId}.json?team=${encodeURIComponent(info.team)}&mode=${info.mode}&map=${info.map}`,
      plugins: [{ type: "PermanentFreezeDelegate", frozen: true, authority: { type: "UpdateAuthority" } }],
    }).sendAndConfirm(u);
    return { asset: asset.publicKey.toString(), signature: bs58.encode(res.signature) };
  } catch (e) {
    console.warn("[nft] mint huy hiệu lỗi:", (e as Error).message);
    return null;
  }
}

/** Skin: chuyển nhượng được, royalty 5% cho kho bạc */
export async function mintSkin(owner: string, skin: SkinId): Promise<Minted | null> {
  const u = getUmi();
  if (!u) return null;
  try {
    const asset = generateSigner(u);
    const royaltyTo = process.env.TREASURY_PUBKEY ?? u.identity.publicKey.toString();
    const res = await create(u, {
      asset,
      owner: publicKey(owner),
      name: `Bandit Beasts Skin – ${SKINS[skin].name}`,
      uri: `${PUBLIC_URL()}/meta/skin/${skin}.json`,
      plugins: [{ type: "Royalties", basisPoints: 500, creators: [{ address: publicKey(royaltyTo), percentage: 100 }], ruleSet: { type: "None" } }],
    }).sendAndConfirm(u);
    return { asset: asset.publicKey.toString(), signature: bs58.encode(res.signature) };
  } catch (e) {
    console.warn("[nft] mint skin lỗi:", (e as Error).message);
    return null;
  }
}

/** Loot royalty metadata matches the market's total 3.5% fee; it is not an additional surcharge. */
export async function mintLootItemNft(
  owner: string,
  itemId: string,
  instanceId: string,
  opts?: { serialNo?: number | null; maxSupply?: number | null; seasonId?: string },
): Promise<Minted | null> {
  const def = ITEM_BY_ID[itemId];
  const u = getUmi();
  if (!u || !def) return null;
  try {
    const asset = generateSigner(u);
    const royaltyTo = process.env.TREASURY_PUBKEY ?? u.identity.publicKey.toString();
    const cfg = marketChainEnabled() ? await fetchMarketConfig() : null;
    const base = cfg?.metadataBase ? cfg.metadataBase.replace(/\/+$/, "") : PUBLIC_URL();
    const res = await create(u, {
      asset,
      owner: publicKey(owner),
      name: `Bandit Beasts – ${def.name}`,
      uri: `${base}/meta/loot/${itemId}.json?inst=${encodeURIComponent(instanceId)}`,
      plugins: [{ type: "Royalties", basisPoints: MARKET_FEES.totalFeeBps, creators: [{ address: publicKey(royaltyTo), percentage: 100 }], ruleSet: { type: "None" } }],
    }).sendAndConfirm(u);
    const assetAddr = asset.publicKey.toString();
    if (marketChainEnabled()) {
      const regSig = await ensureAssetRegisteredOnchain({
        asset: assetAddr,
        itemId,
        instanceId,
        rarity: def.rarity,
        serialNo: opts?.serialNo ?? 1,
        maxSupply: opts?.maxSupply ?? itemMaxSupply(def) ?? 0,
        seasonId: opts?.seasonId ?? SEASON_ID,
      });
      if (!regSig) console.warn(`[nft] register_asset cảnh báo cho ${instanceId} (${assetAddr})`);
    }
    return { asset: assetAddr, signature: bs58.encode(res.signature) };
  } catch (e) {
    console.warn("[nft] mint loot lỗi:", (e as Error).message);
    return null;
  }
}

export function lootMetadata(itemId: string) {
  const def = ITEM_BY_ID[itemId];
  if (!def) return null;
  const r = RARITY_META[def.rarity];
  return {
    name: `Bandit Beasts – ${def.name}`,
    symbol: "BBLOOT",
    description: def.desc,
    image: `${PUBLIC_URL()}/assets/nfts/${def.id}.svg`,
    attributes: [
      { trait_type: "Rarity", value: r.name },
      { trait_type: "Category", value: def.category },
      { trait_type: "Floor SOL", value: +(def.floorLamports / 1e9).toFixed(4) },
    ],
  };
}

const verifiedSkinCache = new Map<string, number>();
const SKIN_CACHE_TTL_MS = 10 * 60_000;
const skinCacheKey = (owner: string, asset: string, skin: SkinId) => `${owner}:${asset}:${skin}`;
export function markSkinVerified(owner: string, asset: string, skin: SkinId) {
  verifiedSkinCache.set(skinCacheKey(owner, asset, skin), Date.now() + SKIN_CACHE_TTL_MS);
}

/** Kiểm tra ví có thật sự sở hữu asset skin (đọc on-chain, có cache 10 phút + retry 3 lần chống lỗi mạng Devnet) */
export async function verifySkinOwnership(owner: string, asset: string, skin: SkinId): Promise<boolean> {
  const k = skinCacheKey(owner, asset, skin);
  const exp = verifiedSkinCache.get(k);
  if (exp && exp > Date.now()) return true;
  const u = getUmi();
  if (!u) return false;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const a = await fetchAsset(u, publicKey(asset));
      const ok = a.owner.toString() === owner && a.uri.endsWith(`/meta/skin/${skin}.json`) && a.updateAuthority.address?.toString() === u.identity.publicKey.toString();
      if (ok) markSkinVerified(owner, asset, skin);
      return ok;
    } catch {
      if (attempt < 2) await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return false;
}

/**
 * Liệt kê skin NFT ví đang sở hữu (DAS `getAssetsByOwner`) để đổi máy vẫn có đồ. Cần RPC hỗ trợ DAS (Helius, Triton…);
 * RPC công cộng của devnet không có → trả [] (client vẫn dùng sổ localStorage + xác minh từng asset khi vào phòng).
 */
export async function listOwnedSkins(owner: string): Promise<{ skin: SkinId; asset: string }[]> {
  const u = getUmi();
  if (!u) return [];
  try {
    const r = await rpc<{ items: { id: string; content?: { json_uri?: string }; ownership?: { owner?: string }; authorities?: { address: string }[] }[] }>("getAssetsByOwner", [{ ownerAddress: owner, page: 1, limit: 200 }]);
    const me = u.identity.publicKey.toString(), out: { skin: SkinId; asset: string }[] = [];
    for (const a of r.items ?? []) {
      const m = /\/meta\/skin\/([a-z0-9_]+)\.json$/i.exec(a.content?.json_uri ?? "");
      if (!m || !(m[1] in SKINS) || a.ownership?.owner !== owner || !(a.authorities ?? []).some((x) => x.address === me)) continue;
      markSkinVerified(owner, a.id, m[1] as SkinId);
      out.push({ skin: m[1] as SkinId, asset: a.id });
    }
    return out;
  } catch (e) {
    console.warn("[nft] DAS getAssetsByOwner không dùng được:", (e as Error).message);
    return [];
  }
}

// ---------- Metadata JSON + ảnh SVG phục vụ qua HTTP ----------
export function badgeMetadata(matchId: string, q: URLSearchParams) {
  return {
    name: "Bandit Beasts – Huy hiệu Vô địch",
    symbol: "BBEAST",
    description: "Huy hiệu không chuyển nhượng cho đội thắng một trận Bandit Beasts (devnet, không có giá trị).",
    image: `${PUBLIC_URL()}/meta/badge.svg`,
    attributes: [
      { trait_type: "Trận", value: matchId },
      { trait_type: "Đội", value: q.get("team") ?? "?" },
      { trait_type: "Chế độ", value: q.get("mode") ?? "?" },
      { trait_type: "Bản đồ", value: q.get("map") ?? "?" },
    ],
  };
}

export function skinMetadata(skin: SkinId) {
  const s = SKINS[skin];
  return {
    name: `Bandit Beasts Skin – ${s.name}`,
    symbol: "BBSKIN",
    description: "Skin trang trí, dùng được cho mọi thú. Không thay đổi chỉ số (không pay-to-win). Devnet, không có giá trị.",
    image: `${PUBLIC_URL()}/meta/skin/${skin}.svg`,
    attributes: [{ trait_type: "Độ hiếm", value: s.rarity }, { trait_type: "Màu", value: s.body }],
  };
}

export const badgeSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><radialGradient id="g"><stop offset="0" stop-color="#ffe680"/><stop offset="1" stop-color="#ff8a3d"/></radialGradient></defs><rect width="400" height="400" fill="#1d1430"/><circle cx="200" cy="190" r="140" fill="url(#g)" stroke="#fff" stroke-width="10"/><text x="200" y="215" font-size="110" text-anchor="middle">🏆</text><text x="200" y="370" font-size="34" font-family="Arial Black,Arial" fill="#fff" text-anchor="middle">VÔ ĐỊCH</text></svg>`;

export const skinSvg = (skin: SkinId) => {
  const s = SKINS[skin];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="${s.glow ?? "#2b1d3a"}"/><rect x="130" y="90" width="140" height="230" rx="70" fill="${s.body}" stroke="#1a1020" stroke-width="10"/><circle cx="175" cy="160" r="12" fill="#111"/><circle cx="225" cy="160" r="12" fill="#111"/><rect x="125" y="215" width="150" height="26" rx="13" fill="${s.accent}"/><text x="200" y="375" font-size="30" font-family="Arial Black,Arial" fill="#fff" text-anchor="middle">${s.name}</text></svg>`;
};
