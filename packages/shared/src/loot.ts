// Hệ thống Rương (10 loại × 15 vật phẩm riêng = 150 vật phẩm độc quyền Solana),
// Chìa khóa (5 bậc), Vòng quay may mắn (Lucky Wheel) & Giá sàn (Base Min Floor Price) cho Chợ P2P.

export type LootRarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export const RARITY_ORDER: readonly LootRarity[] = ["common", "uncommon", "rare", "epic", "legendary"] as const;

export const RARITY_META: Record<LootRarity, { name: string; color: string; frame: string; dropWeight: number; floorLamports: number; keyLamports: number }> = {
  common:    { name: "Thường",      color: "#64748b", frame: "frame-grey.png",   dropWeight: 48, floorLamports:   4_000_000, keyLamports:   5_000_000 },
  uncommon:  { name: "Ít gặp",      color: "#16a34a", frame: "frame-green.png",  dropWeight: 34, floorLamports:  10_000_000, keyLamports:  12_000_000 },
  rare:      { name: "Hiếm",        color: "#0284c7", frame: "frame-blue.png",   dropWeight: 11, floorLamports:  25_000_000, keyLamports:  25_000_000 },
  epic:      { name: "Sử thi",      color: "#9333ea", frame: "frame-yellow.png", dropWeight:  5, floorLamports:  60_000_000, keyLamports:  50_000_000 },
  legendary: { name: "Huyền thoại", color: "#d97706", frame: "frame-red.png",    dropWeight:  2, floorLamports: 150_000_000, keyLamports: 100_000_000 },
};

export interface CrateDef {
  id: string;
  name: string;
  rarity: LootRarity;
  glb: string;
  desc: string;
  spinChance: number;
  spinQty: number;
}

/** 10 loại rương độc quyền (khớp 1-1 với 10 model .glb trích từ ZatAmazer_Voxel_Treasure_Pack_32) */
export const SOLANA_CRATES: readonly CrateDef[] = [
  { id: "classic", name: "Rương Cổ Điển",    rarity: "common",    glb: "/assets/loot/crates/classic.glb", desc: "15 món cổ điển & 2 NFT Tân Binh",       spinChance: 0.16, spinQty: 1 },
  { id: "jungle",  name: "Rương Rừng Rậm",   rarity: "common",    glb: "/assets/loot/crates/jungle.glb",  desc: "15 món săn bắt & 2 NFT Rừng Sâu",       spinChance: 0.16, spinQty: 1 },
  { id: "pirate",  name: "Rương Hải Tặc",    rarity: "uncommon",  glb: "/assets/loot/crates/pirate.glb",  desc: "15 món hải tặc & 2 NFT Đại Dương",      spinChance: 0.18, spinQty: 1 },
  { id: "ice",     name: "Rương Băng Giá",   rarity: "uncommon",  glb: "/assets/loot/crates/ice.glb",     desc: "15 món băng giá & 2 NFT Băng Vương",    spinChance: 0.18, spinQty: 1 },
  { id: "lava",    name: "Rương Dung Nham",  rarity: "rare",      glb: "/assets/loot/crates/lava.glb",    desc: "15 món hỏa ngục & 2 NFT Dung Nham",     spinChance: 0.20, spinQty: 2 },
  { id: "ancient", name: "Rương Cổ Đại",     rarity: "rare",      glb: "/assets/loot/crates/ancient.glb", desc: "15 món cổ đại & 2 NFT Di Tích",         spinChance: 0.20, spinQty: 2 },
  { id: "crystal", name: "Rương Pha Lê",     rarity: "epic",      glb: "/assets/loot/crates/crystal.glb", desc: "15 món pha lê & 2 NFT Tinh Thể Solana", spinChance: 0.22, spinQty: 2 },
  { id: "magic",   name: "Rương Ma Thuật",   rarity: "epic",      glb: "/assets/loot/crates/magic.glb",   desc: "15 món ma pháp & 2 NFT Đại Pháp Sư",    spinChance: 0.22, spinQty: 2 },
  { id: "royal",   name: "Rương Hoàng Gia",  rarity: "legendary", glb: "/assets/loot/crates/royal.glb",   desc: "15 món hoàng gia & 2 NFT Vương Miện",   spinChance: 0.25, spinQty: 3 },
  { id: "void",    name: "Rương Hư Không",   rarity: "legendary", glb: "/assets/loot/crates/void.glb",    desc: "15 món hư không & 2 NFT Chúa Tể Solana",spinChance: 0.25, spinQty: 3 },
] as const;

export const CRATE_BY_ID: Record<string, CrateDef> = Object.fromEntries(SOLANA_CRATES.map((c) => [c.id, c]));

export interface KeyDef {
  rarity: LootRarity;
  name: string;
  glb: string;
  lamports: number;
  questHint: string;
}

export const SOLANA_KEYS: Record<LootRarity, KeyDef> = {
  common:    { rarity: "common",    name: "Chìa Sắt",        glb: "/assets/loot/lootkeys/common.glb",    lamports: RARITY_META.common.keyLamports,    questHint: "Thử thách Ngày" },
  uncommon:  { rarity: "uncommon",  name: "Chìa Đồng",       glb: "/assets/loot/lootkeys/uncommon.glb",  lamports: RARITY_META.uncommon.keyLamports,  questHint: "2 Thử thách Ngày" },
  rare:      { rarity: "rare",      name: "Chìa Cổ Ngữ",     glb: "/assets/loot/lootkeys/rare.glb",      lamports: RARITY_META.rare.keyLamports,      questHint: "Thử thách Tuần" },
  epic:      { rarity: "epic",      name: "Chìa Bạc Thánh",  glb: "/assets/loot/lootkeys/epic.glb",      lamports: RARITY_META.epic.keyLamports,      questHint: "2 Thử thách Tuần" },
  legendary: { rarity: "legendary", name: "Chìa Hoàng Kim",  glb: "/assets/loot/lootkeys/legendary.glb", lamports: RARITY_META.legendary.keyLamports, questHint: "Vòng quay / SOL" },
};

export type LootCategory = "accessory" | "weapon_skin" | "armor" | "relic" | "nft";
export type LootSocket = "head" | "back" | "orbit" | "hand";

export const SEASON_ID = "S1" as const;
export const MAX_SUPPLY = { nft: 50, legendary: 100, epic: 250 } as const;
export const STREAM_DROP_DURATION_MS = 30_000;
export const STREAM_DROP_COOLDOWN_SEC = 30;
export const STREAM_DROP_MAX_PER_MATCH = 6;
export const STREAM_DROP_DEFAULT_SLOTS = 10;

export const CATEGORY_SOCKET: Record<LootCategory, LootSocket> = {
  accessory: "head",
  armor: "back",
  relic: "orbit",
  weapon_skin: "hand",
  nft: "orbit",
};

export interface SolanaItemDef {
  id: string;
  crateId: string;
  name: string;
  rarity: LootRarity;
  category: LootCategory;
  glb?: string;
  img?: string;
  floorLamports: number;
  desc: string;
}

type RawEntry = [id: string, name: string, rarity: LootRarity, category: LootCategory, isNft?: 1];

const mk = (crateId: string, list: RawEntry[]): SolanaItemDef[] =>
  list.map(([id, name, rarity, category, isNft]) => ({
    id,
    crateId,
    name,
    rarity,
    category,
    ...(isNft ? { img: `/assets/nfts/${id}.svg` } : { glb: `/assets/loot/items/${id}.glb` }),
    floorLamports: RARITY_META[rarity].floorLamports,
    desc: isNft ? "NFT độc quyền Solana · Mintable" : `${CATEGORY_LABEL[category]} độc quyền · Mintable`,
  }));

export const CATEGORY_LABEL: Record<LootCategory, string> = {
  accessory: "Phụ kiện 3D",
  weapon_skin: "Vũ khí 3D",
  armor: "Giáp 3D",
  relic: "Cổ vật 3D",
  nft: "NFT Solana",
};

/** 10 Rương × 15 Vật phẩm riêng = 150 Vật phẩm độc quyền (tên giả tưởng/codename riêng, không dùng nghĩa tiếng Việt thông thường) */
export const SOLANA_ITEMS: readonly SolanaItemDef[] = [
  // 1. Classic (15)
  ...mk("classic", [
    ["wood_log",              "Kaelor",    "common",    "relic"],
    ["wood_planks",           "Vexis",     "common",    "relic"],
    ["food_bread",            "Talyx",     "common",    "relic"],
    ["food_cheese",           "Onyxo",     "common",    "relic"],
    ["armour_cloth_boots",    "Rylos",     "common",    "armor"],
    ["armour_cloth_gloves",   "Zevra",     "uncommon",  "armor"],
    ["armour_leather_gloves", "Korin",     "uncommon",  "armor"],
    ["armour_leather_boots",  "Myrra",     "uncommon",  "armor"],
    ["sword_short",           "Draxel",    "uncommon",  "weapon_skin"],
    ["shield_buckler",        "Valtor",    "rare",      "armor"],
    ["armour_leather_chest",  "Syrak",     "rare",      "armor"],
    ["amulet_round",          "Ophir",     "rare",      "accessory"],
    ["amulet_star",           "Astronex",  "epic",      "accessory"],
    ["nft_classic_1",         "Kaelith #01","epic",     "nft", 1],
    ["nft_classic_2",         "Solvaris #X","legendary","nft", 1],
  ]),
  // 2. Jungle (15)
  ...mk("jungle", [
    ["feather",               "Zephyx",    "common",    "accessory"],
    ["food_apple",            "Bramor",    "common",    "relic"],
    ["leather_hide",          "Tornik",    "common",    "relic"],
    ["slingshot",             "Flynx",     "common",    "weapon_skin"],
    ["arrow_bundle",          "Quivra",    "common",    "accessory"],
    ["bow_short",             "Sylvar",    "uncommon",  "weapon_skin"],
    ["boomerang",             "Vortexa",   "uncommon",  "weapon_skin"],
    ["axe_hatchet",           "Kragor",    "uncommon",  "weapon_skin"],
    ["sickle",                "Reavix",    "uncommon",  "weapon_skin"],
    ["bola",                  "Snarok",    "rare",      "weapon_skin"],
    ["potion_poison",         "Venoxa",    "rare",      "relic"],
    ["bow_long",              "Verdyx",    "rare",      "weapon_skin"],
    ["spear",                 "Thornix",   "epic",      "weapon_skin"],
    ["nft_jungle_1",          "Sylphora #02","epic",    "nft", 1],
    ["nft_jungle_2",          "Verdantix #X","legendary","nft", 1],
  ]),
  // 3. Pirate (15)
  ...mk("pirate", [
    ["coin_copper",           "Branix",    "common",    "relic"],
    ["coin_silver",           "Argon",     "common",    "relic"],
    ["cloth_bolt",            "Velor",     "common",    "relic"],
    ["food_meat",             "Gromak",    "common",    "relic"],
    ["padlock",               "Kloxen",    "common",    "relic"],
    ["dagger",                "Shyrax",    "uncommon",  "weapon_skin"],
    ["boomerang_tri",         "Trivex",    "uncommon",  "weapon_skin"],
    ["scroll_map",            "Cartox",    "uncommon",  "relic"],
    ["bomb",                  "Blazok",    "uncommon",  "weapon_skin"],
    ["sword_cutlass",         "Corsyx",    "rare",      "weapon_skin"],
    ["axe_battle",            "Ravok",     "rare",      "weapon_skin"],
    ["chest_wood",            "Buxor",     "rare",      "relic"],
    ["trident",               "Nereyx",    "epic",      "weapon_skin"],
    ["nft_pirate_1",          "Corsarion #03","epic",   "nft", 1],
    ["nft_pirate_2",          "Krakenyx #X","legendary","nft", 1],
  ]),
  // 4. Ice (15)
  ...mk("ice", [
    ["potion_small",          "Nivra",     "common",    "relic"],
    ["potion_stamina",        "Glacix",    "common",    "relic"],
    ["ring_band",             "Frosin",    "common",    "accessory"],
    ["dagger_throwing",       "Shardo",    "common",    "weapon_skin"],
    ["throwing_star",         "Krylex",    "common",    "weapon_skin"],
    ["potion_frost",          "Crysla",    "uncommon",  "relic"],
    ["dagger_curved",         "Rimeva",    "uncommon",  "weapon_skin"],
    ["sword_rapier",          "Aurex",     "uncommon",  "weapon_skin"],
    ["shield_round",          "Boreas",    "uncommon",  "armor"],
    ["amulet_crescent",       "Lunyx",     "rare",      "accessory"],
    ["gem_sapphire",          "Azuron",    "rare",      "relic"],
    ["sword_katana",          "Kyorin",    "rare",      "weapon_skin"],
    ["staff_moon",            "Selenox",   "epic",      "weapon_skin"],
    ["nft_ice_1",             "Kryovex #04","epic",     "nft", 1],
    ["nft_ice_2",             "Glaciara #X","legendary","nft", 1],
  ]),
  // 5. Lava (15)
  ...mk("lava", [
    ["ingot_iron",            "Ferrok",    "common",    "relic"],
    ["fire_flask",            "Ignix",     "common",    "weapon_skin"],
    ["potion_fire",           "Pyron",     "common",    "relic"],
    ["axe_throwing",          "Cindrax",   "common",    "weapon_skin"],
    ["warpick",               "Vulkor",    "common",    "weapon_skin"],
    ["mace_spiked",           "Malgor",    "uncommon",  "weapon_skin"],
    ["hammer_war",            "Dravok",    "uncommon",  "weapon_skin"],
    ["dagger_kris",           "Skorix",    "uncommon",  "weapon_skin"],
    ["ring_spiked",           "Emberon",   "uncommon",  "accessory"],
    ["chakram",               "Pyroxa",    "rare",      "weapon_skin"],
    ["gem_ruby",              "Rubyx",     "rare",      "relic"],
    ["hammer_maul",           "Magmor",    "rare",      "weapon_skin"],
    ["sword_flamberge",       "Infernyx",  "epic",      "weapon_skin"],
    ["nft_lava_1",            "Volkaris #05","epic",    "nft", 1],
    ["nft_lava_2",            "Pyroclast #X","legendary","nft", 1],
  ]),
  // 6. Ancient (15)
  ...mk("ancient", [
    ["bone",                  "Ossa",      "common",    "relic"],
    ["scroll_rolled",         "Runik",     "common",    "relic"],
    ["scroll_open",           "Glyphor",   "common",    "relic"],
    ["key_iron",              "Varnok",    "common",    "relic"],
    ["key_bone",              "Skelix",    "common",    "relic"],
    ["sword_gladius",         "Caelix",    "uncommon",  "weapon_skin"],
    ["helmet_nasal",          "Tauron",    "uncommon",  "armor"],
    ["axe_bearded",           "Bjorik",    "uncommon",  "weapon_skin"],
    ["scroll_stack",          "Codexis",   "uncommon",  "relic"],
    ["book_chained",          "Grimox",    "rare",      "relic"],
    ["amulet_fang",           "Feralyx",   "rare",      "accessory"],
    ["shield_heater",         "Aegor",     "rare",      "armor"],
    ["halberd",               "Valyx",     "epic",      "weapon_skin"],
    ["nft_ancient_1",         "Chronox #06","epic",     "nft", 1],
    ["nft_ancient_2",         "Anubix #X",  "legendary","nft", 1],
  ]),
  // 7. Crystal (15)
  ...mk("crystal", [
    ["crystal_shard",         "Prismax",   "common",    "relic"],
    ["ore_mythril",           "Mythra",    "common",    "relic"],
    ["ingot_mythril",         "Lumenox",   "common",    "relic"],
    ["key_crystal",           "Vitrion",   "common",    "relic"],
    ["gem_emerald",           "Smarax",    "common",    "relic"],
    ["gem_topaz",             "Heliox",    "uncommon",  "relic"],
    ["dagger_sai",            "Vexor",     "uncommon",  "weapon_skin"],
    ["ring_gem",              "Opalix",    "uncommon",  "accessory"],
    ["armour_plate_boots",    "Tecton",    "uncommon",  "armor"],
    ["armour_gauntlet",       "Aegisx",    "rare",      "armor"],
    ["armour_chestplate",     "Bastionx",  "rare",      "armor"],
    ["axe_double",            "Crystor",   "rare",      "weapon_skin"],
    ["staff_crystal",         "Aethyra",   "epic",      "weapon_skin"],
    ["nft_crystal_1",         "Solprism #07","epic",    "nft", 1],
    ["nft_crystal_2",         "Eternyx #X", "legendary","nft", 1],
  ]),
  // 8. Magic (15)
  ...mk("magic", [
    ["potion_health",         "Vitax",     "common",    "relic"],
    ["potion_mana",           "Manix",     "common",    "relic"],
    ["wand_simple",           "Vira",      "common",    "weapon_skin"],
    ["book_closed",           "Arcanix",   "common",    "relic"],
    ["book_open",             "Lexor",     "common",    "relic"],
    ["book_stack",            "Tomex",     "uncommon",  "relic"],
    ["wand_twisted",          "Hexor",     "uncommon",  "weapon_skin"],
    ["wand_star",             "Stelix",    "uncommon",  "weapon_skin"],
    ["potion_elixir",         "Elixor",    "uncommon",  "relic"],
    ["wand_gem",              "Mystra",    "rare",      "weapon_skin"],
    ["ring_triple",           "Trilex",    "rare",      "accessory"],
    ["book_spell",            "Thaumix",   "rare",      "relic"],
    ["staff_orb",             "Orbisx",    "epic",      "weapon_skin"],
    ["nft_magic_1",           "Arcanor #08","epic",     "nft", 1],
    ["nft_magic_2",           "Nexaria #X", "legendary","nft", 1],
  ]),
  // 9. Royal (15)
  ...mk("royal", [
    ["coin",                  "Aurix",     "common",    "relic"],
    ["coin_stack",            "Sovran",    "common",    "relic"],
    ["ore_gold",              "Orichal",   "common",    "relic"],
    ["ingot_gold",            "Solbar",    "common",    "relic"],
    ["key_gold",              "Regix",     "common",    "relic"],
    ["ring_signet",           "Sigilx",    "uncommon",  "accessory"],
    ["sword_broad",           "Valen",     "uncommon",  "weapon_skin"],
    ["sword_long",            "Excalix",   "uncommon",  "weapon_skin"],
    ["shield_kite",           "Paladix",   "uncommon",  "armor"],
    ["helmet_great",          "Creston",   "rare",      "armor"],
    ["shield_tower",          "Monolith",  "rare",      "armor"],
    ["tiara",                 "Diademx",   "rare",      "accessory"],
    ["amulet_heart",          "Corvix",    "epic",      "accessory"],
    ["nft_royal_1",           "Imperix #09","epic",     "nft", 1],
    ["nft_royal_2",           "Aurelion #X","legendary","nft", 1],
  ]),
  // 10. Void (15)
  ...mk("void", [
    ["keyring",               "Nullix",    "common",    "accessory"],
    ["key_skeleton",          "Umbrax",    "common",    "relic"],
    ["chest_small",           "Valkyr",    "common",    "relic"],
    ["chest_iron",            "Noxor",     "common",    "relic"],
    ["sword_falchion",        "Zorath",    "common",    "weapon_skin"],
    ["sword_scimitar",        "Vespera",   "uncommon",  "weapon_skin"],
    ["axe_crescent",          "Nyxar",     "uncommon",  "weapon_skin"],
    ["glaive",                "Ecliptor",  "uncommon",  "weapon_skin"],
    ["naginata",              "Kurox",     "uncommon",  "weapon_skin"],
    ["scythe",                "Morvix",    "rare",      "weapon_skin"],
    ["sword_runeblade",       "Xelion",    "rare",      "weapon_skin"],
    ["staff_skull",           "Necryx",    "rare",      "weapon_skin"],
    ["axe_great",             "Oblivix",   "epic",      "weapon_skin"],
    ["nft_void_1",            "Nyxoria #10","epic",     "nft", 1],
    ["nft_void_2",            "Solvoid #X", "legendary","nft", 1],
  ]),
] as const;

export const ITEM_BY_ID: Record<string, SolanaItemDef> = Object.fromEntries(SOLANA_ITEMS.map((i) => [i.id, i]));

export const itemSocket = (itemId: string): LootSocket =>
  CATEGORY_SOCKET[ITEM_BY_ID[itemId]?.category ?? "relic"] ?? "orbit";

export function itemMaxSupply(def: SolanaItemDef): number | null {
  if (def.category === "nft") return MAX_SUPPLY.nft;
  if (def.rarity === "legendary") return MAX_SUPPLY.legendary;
  if (def.rarity === "epic") return MAX_SUPPLY.epic;
  return null;
}

export const ITEMS_BY_CRATE: Record<string, SolanaItemDef[]> = Object.fromEntries(
  SOLANA_CRATES.map((c) => [c.id, SOLANA_ITEMS.filter((i) => i.crateId === c.id)]),
);

/** Xác suất rớt độ hiếm vật phẩm theo bậc của Rương mở (Thường + Ít gặp luôn ≥ 80%) */
export const CRATE_ODDS: Record<LootRarity, Record<LootRarity, number>> = {
  common:    { common: 56, uncommon: 30, rare:  9, epic: 4, legendary: 1 },
  uncommon:  { common: 48, uncommon: 36, rare: 10, epic: 5, legendary: 1 },
  rare:      { common: 44, uncommon: 38, rare: 12, epic: 4, legendary: 2 },
  epic:      { common: 42, uncommon: 39, rare: 11, epic: 6, legendary: 2 },
  legendary: { common: 40, uncommon: 40, rare: 10, epic: 6, legendary: 4 },
};

export interface WheelSlot {
  id: string;
  label: string;
  rarity: LootRarity;
  kind: "item" | "key" | "crate" | "coins";
  refId: string;
  qty: number;
  weight: number;
}

/** 10 ô của Vòng Quay May Mắn — xen kẽ độ hiếm đều quanh vòng, Thường + Ít gặp chiếm 82% */
export const LUCKY_WHEEL_SLOTS: readonly WheelSlot[] = [
  { id: "w_coin_s",  label: "+250 Xu",        rarity: "common",    kind: "coins", refId: "coins",         qty: 250, weight: 26 },
  { id: "w_item_r",  label: "Pyroxa",         rarity: "rare",      kind: "item",  refId: "chakram",       qty: 1,   weight:  5 },
  { id: "w_key_u",   label: "Chìa Đồng",      rarity: "uncommon",  kind: "key",   refId: "uncommon",      qty: 1,   weight: 18 },
  { id: "w_item_e",  label: "Solprism #07",   rarity: "epic",      kind: "item",  refId: "nft_crystal_1", qty: 1,   weight:  2 },
  { id: "w_key_c",   label: "Chìa Sắt",       rarity: "common",    kind: "key",   refId: "common",        qty: 1,   weight: 22 },
  { id: "w_item_l",  label: "Solvoid #X",     rarity: "legendary", kind: "item",  refId: "nft_void_2",    qty: 1,   weight:  1 },
  { id: "w_coin_m",  label: "+500 Xu",        rarity: "uncommon",  kind: "coins", refId: "coins",         qty: 500, weight: 16 },
  { id: "w_key_r",   label: "Chìa Cổ Ngữ",    rarity: "rare",      kind: "key",   refId: "rare",          qty: 1,   weight:  6 },
  { id: "w_key_e",   label: "Chìa Bạc Thánh", rarity: "epic",      kind: "key",   refId: "epic",          qty: 1,   weight:  3 },
  { id: "w_crate_l", label: "Rương Hư Không", rarity: "legendary", kind: "crate", refId: "void",          qty: 1,   weight:  1 },
] as const;

export const MARKET_FEES = {
  totalFeeBps: 350, affiliateShareBps: 175, antiSnipeSec: 60, antiSnipeMaxExtSec: 600,
  minBidStepPct: 0.05, minBidStepLamports: 5_000_000, resellCooldownSec: 300,
} as const;
export const MARKET_FEE_PCT = MARKET_FEES.totalFeeBps / 100;
export const BB_MARKET_PROGRAM_ID = "6bfuqxsYX7Vgg3TAc91PE5TDcAEvnes3kviQiGryqBB6";
/** Integer lamports match the program's u128 multiplication, including odd fee remainders. */
export function splitSaleProceeds(grossLamports: number, hasAffiliate: boolean) {
  if (!Number.isSafeInteger(grossLamports) || grossLamports < 0) throw new Error("Invalid lamport amount");
  const fee = BigInt(grossLamports) * BigInt(MARKET_FEES.totalFeeBps) / 10_000n;
  const affiliate = hasAffiliate ? fee / 2n : 0n;
  return { sellerNet: Number(BigInt(grossLamports) - fee), platformFee: Number(fee - affiliate), affiliateFee: Number(affiliate) };
}
export const AUCTION_DURATIONS_SEC = [300, 1800, 7200, 86400] as const;

export const keyBuyMemo = (rarity: LootRarity, nonce: string) => `bb:key:${rarity}:${nonce}`;
export const marketBuyMemo = (listingId: string, nonce: string) => `bb:mkt:${listingId}:${nonce}`;

export function rollWinCrate(rand = Math.random): CrateDef {
  const total = RARITY_ORDER.reduce((s, r) => s + RARITY_META[r].dropWeight, 0);
  let x = rand() * total;
  let rarity: LootRarity = "common";
  for (const r of RARITY_ORDER) {
    x -= RARITY_META[r].dropWeight;
    if (x <= 0) { rarity = r; break; }
  }
  const pool = SOLANA_CRATES.filter((c) => c.rarity === rarity);
  return pool[Math.floor(rand() * pool.length)] ?? SOLANA_CRATES[0];
}

/** Roll kết quả mở 1 rương — chỉ roll trong đúng các món khả dụng của rương đó, giữ nguyên tỷ lệ độ hiếm */
export function rollCrateOpenFrom(
  crateId: string,
  allowedItemIds?: Set<string>,
  rand = Math.random,
): { item: SolanaItemDef; bonusSpins: number } {
  const crate = CRATE_BY_ID[crateId] ?? SOLANA_CRATES[0];
  const allCrateItems = ITEMS_BY_CRATE[crate.id] ?? SOLANA_ITEMS.slice(0, 15);
  const crateItems = allowedItemIds ? allCrateItems.filter((i) => allowedItemIds.has(i.id)) : allCrateItems;
  if (!crateItems.length) throw new Error("CRATE_EXHAUSTED");
  const odds = CRATE_ODDS[crate.rarity];
  const availRarities = RARITY_ORDER.filter((r) => crateItems.some((i) => i.rarity === r));
  const total = availRarities.reduce((s, r) => s + odds[r], 0);
  let x = rand() * total;
  let rarity: LootRarity = availRarities[0] ?? crate.rarity;
  for (const r of availRarities) {
    x -= odds[r];
    if (x <= 0) { rarity = r; break; }
  }
  const byRar = crateItems.filter((i) => i.rarity === rarity);
  const pool = byRar.length ? byRar : crateItems;
  const item = pool[Math.floor(rand() * pool.length)] ?? crateItems[0];
  const bonusSpins = rand() < crate.spinChance ? crate.spinQty : 0;
  return { item, bonusSpins };
}

/** Roll kết quả mở 1 rương — chỉ roll trong đúng 15 món riêng của rương đó */
export function rollCrateOpen(crateId: string, rand = Math.random): { item: SolanaItemDef; bonusSpins: number } {
  return rollCrateOpenFrom(crateId, undefined, rand);
}

export function rollLuckyWheel(rand = Math.random): { index: number; slot: WheelSlot } {
  const total = LUCKY_WHEEL_SLOTS.reduce((s, w) => s + w.weight, 0);
  let x = rand() * total;
  for (let i = 0; i < LUCKY_WHEEL_SLOTS.length; i++) {
    x -= LUCKY_WHEEL_SLOTS[i].weight;
    if (x <= 0) return { index: i, slot: LUCKY_WHEEL_SLOTS[i] };
  }
  return { index: 0, slot: LUCKY_WHEEL_SLOTS[0] };
}

export const formatSol = (lamports: number) => `${+(lamports / 1e9).toFixed(4)} SOL`;
