// Hệ thống 50 Lõi hoàn toàn mới: 10 Lõi Map + 15 Lõi Bạc + 15 Lõi Vàng + 10 Lõi Kim Cương.
// Đợt 1 (vào trận) luôn vote 5 Lõi Map; sau mỗi lần bán Kho Báu mở 1 đợt 5 lõi cùng bậc (Bạc/Vàng/Kim Cương), tối đa 9 đợt.
// Server áp modifier qua StatStack: base → add → mul → set.

export type Tier = "silver" | "gold" | "diamond";
export type AugmentTier = Tier | "map";
export type Scope = "team" | "map";

export type StatKey =
  // team-scope
  | "jumpMul" | "knockbackMul" | "staminaMul" | "staminaRegenMul" | "punchCdMul" | "dazeDealtMul"
  | "carryCap" | "dazeTimeMul" | "diveMul" | "diveCdMul" | "xray" | "pickupMul" | "skillCdMul"
  | "ledgeMul" | "gripTimeMul" | "throwMul" | "vaultDefenseMul" | "vaultStealMul" | "stealth" | "stealShield"
  | "respawnMul" | "sellSpeedMul" | "weaponHitsAdd" | "weaponMul" | "herd" | "magnetRadius"
  | "scale" | "massMul" | "knockTakenMul" | "speedMul" | "vaultStealPct" | "carryPenaltyMul"
  | "dazeCounter" | "dazeShield" | "clone"
  // map-scope
  | "fog" | "coinRainMul" | "slippery" | "balloons" | "crates" | "crateParty" | "wind" | "gravityMul"
  | "bridgeCollapse" | "lightningRich" | "gravityFlip" | "tideRise" | "centralBank" | "tornado" | "heavy" | "mapSkillCdMul";

export interface Modifier {
  stat: StatKey;
  op: "add" | "mul" | "set";
  value: number;
}

export interface AugmentDef {
  id: string;
  name: string;
  tier: AugmentTier;
  scope: Scope;
  icon: string; // tên ảnh có sẵn trong /assets/icons/<icon>.png
  desc: string;
  modifiers: Modifier[];
}

const T = (id: string, name: string, tier: Tier, icon: string, desc: string, ...modifiers: Modifier[]): AugmentDef =>
  ({ id, name, tier, scope: "team", icon, desc, modifiers });
const M = (id: string, name: string, icon: string, desc: string, ...modifiers: Modifier[]): AugmentDef =>
  ({ id, name, tier: "map", scope: "map", icon, desc, modifiers });
const on = (stat: StatKey): Modifier => ({ stat, op: "set", value: 1 });
const add = (stat: StatKey, value: number): Modifier => ({ stat, op: "add", value });
const mul = (stat: StatKey, value: number): Modifier => ({ stat, op: "mul", value });
const set = (stat: StatKey, value: number): Modifier => ({ stat, op: "set", value });

/** 50 lõi hoàn toàn mới: 10 Map + 15 Bạc + 15 Vàng + 10 Kim Cương */
export const AUGMENTS: AugmentDef[] = [
  // 🗺️ 10 LÕI MAP (luôn xuất hiện ở Đợt 1 khi mới vào trận)
  M("MP01", "Đấu Trường Không Trọng Lực", "globe",  "Trọng lực toàn map giảm 35%, mọi cú nhảy và hất văng đều bay bổng hơn", mul("gravityMul", 0.65)),
  M("MP02", "Mưa Vũ Khí Party",          "star",   "Thùng vũ khí rơi nhanh gấp đôi và tối đa 5 thùng cùng lúc trên sân", on("crateParty")),
  M("MP03", "Sàn Băng Vô Cực",           "warn",   "Mặt sàn trơn trượt cực mạnh, trượt đà dài khi phanh hoặc đổi hướng", on("slippery")),
  M("MP04", "Đêm Săn Kho",               "eye",    "Sương mù bao phủ toàn bản đồ, giảm tầm nhìn và tăng kịch tính ẩn nấp", on("fog")),
  M("MP05", "Khu Vực Cấm Địa",           "target", "Mép bản đồ thu hẹp dần theo thời gian, đứng ngoài vùng an toàn sẽ bị choáng", on("tideRise")),
  M("MP06", "Cơn Bão Sa Mạc",            "flag",   "Cứ 20s nổi gió lớn 4s thổi ngang toàn bản đồ đẩy lệch hướng chạy", on("wind")),
  M("MP07", "Chợ Đen Tốc Độ",            "coin",   "Thời gian bán Kho Báu giảm 3 giây cho mọi đội, giao tranh dồn dập hơn", on("centralBank")),
  M("MP08", "Cầu Tử Thần",               "lock",   "Các nhịp cầu / bục trung tâm sập định kỳ 5s mỗi 35s (có cảnh báo trước)", on("bridgeCollapse")),
  M("MP09", "Kho Báu Ngàn Cân",          "trophy", "Mọi rương rơi đều siêu nặng, cần đồng đội đứng cạnh mới chạy và bán nhanh", on("heavy")),
  M("MP10", "Trường Đấu Siêu Năng",      "power",  "Thời gian hồi chiêu kỹ năng đặc trưng của mọi thú giảm 35% toàn trận", mul("mapSkillCdMul", 0.65)),

  // 🥈 15 LÕI BẠC
  T("SL01", "Bước Nhảy Lò Xo",          "silver", "play",   "Độ cao nhảy tăng thêm +20%", mul("jumpMul", 1.2)),
  T("SL02", "Đôi Chân Gió",             "silver", "next",   "Tốc độ di chuyển tăng +10%", mul("speedMul", 1.1)),
  T("SL03", "Nhịp Thở Dẻo Dai",         "silver", "power",  "Tốc độ hồi thể lực tăng +35%", mul("staminaRegenMul", 1.35)),
  T("SL04", "Bình Thể Lực Lớn",         "silver", "plus",   "Thể lực tối đa tăng +30%", mul("staminaMul", 1.3)),
  T("SL05", "Cú Đấm Gọn Gàng",          "silver", "fist",   "Hồi chiêu đấm giảm 18%", mul("punchCdMul", 0.82)),
  T("SL06", "Lộn Vòng Mượt",            "silver", "return", "Cú lặn (Dive) lao xa hơn +25%", mul("diveMul", 1.25)),
  T("SL07", "Tỉnh Táo Nhanh",           "silver", "check",  "Thời gian bị choáng giảm 25%", mul("dazeTimeMul", 0.75)),
  T("SL08", "Vác Rương Nhẹ Tênh",       "silver", "skin",   "Giảm 40% độ chậm khi đang ôm Kho Báu", mul("carryPenaltyMul", 0.6)),
  T("SL09", "Tay Bắt Nhạy",             "silver", "target", "Tầm nhặt Kho Báu và thùng vũ khí tăng +35%", mul("pickupMul", 1.35)),
  T("SL10", "Khởi Động Tức Thì",        "silver", "gear",   "Giảm 15% thời gian hồi kỹ năng đặc trưng", mul("skillCdMul", 0.85)),
  T("SL11", "Bám Mép Chuyên Nghiệp",    "silver", "wrench", "Thời gian bám mép lâu gấp đôi và tốn nửa thể lực", mul("ledgeMul", 2.0)),
  T("SL12", "Ném Xa Vượt Tầm",          "silver", "share",  "Lực ném đối thủ và tầm chuyền Kho Báu tăng +25%", mul("throwMul", 1.25)),
  T("SL13", "Trở Lại Nhanh",            "silver", "home",   "Thời gian hồi sinh sau khi rơi vực giảm 25%", mul("respawnMul", 0.75)),
  T("SL14", "Bán Hàng Chớp Nhoáng",     "silver", "coin",   "Tốc độ bán Kho Báu trong vòng base tăng +15%", mul("sellSpeedMul", 1.15)),
  T("SL15", "Thợ Săn Vũ Khí",           "silver", "search", "Mọi vũ khí nhặt từ thùng có thêm +1 lượt đánh", add("weaponHitsAdd", 1)),

  // 🥇 15 LÕI VÀNG
  T("GD01", "Cú Đấm Sấm Sét",           "gold",   "fist",   "Lực đẩy khi đấm +30% và tích choáng nhanh hơn +20%", mul("knockbackMul", 1.3), mul("dazeDealtMul", 1.2)),
  T("GD02", "Bầy Đàn Hung Hãn",         "gold",   "users",  "Có đồng đội trong 7m: tốc độ +18% và lực đẩy +15%", on("herd"), mul("knockbackMul", 1.15)),
  T("GD03", "Két Sắt Thép",             "gold",   "lock",   "Két đội mình khó phá hơn (+60% thời gian cướp)", mul("vaultDefenseMul", 1.6)),
  T("GD04", "Bàn Tay Siêu Trộm",        "gold",   "unlock", "Tốc độ cướp két địch nhanh hơn +45%", mul("vaultStealMul", 1.45)),
  T("GD05", "Màn Đêm Ẩn Mình",          "gold",   "eye",    "Cướp két xong tự động tàng hình 3.5 giây (đấm sẽ lộ)", on("stealth")),
  T("GD06", "Gọng Kìm Khóa Chặt",       "gold",   "wrench", "Tóm giữ địch lâu hơn +50% và ném xa hơn +35%", mul("gripTimeMul", 1.5), mul("throwMul", 1.35)),
  T("GD07", "Hồi Chiêu Thần Tốc",       "gold",   "power",  "Giảm 30% thời gian hồi kỹ năng đặc trưng của thú", mul("skillCdMul", 0.7)),
  T("GD08", "Cơ Thể Vững Chãi",         "gold",   "shield", "Khối lượng +35%, giảm 25% lực hất văng nhận vào", mul("massMul", 1.35), mul("knockTakenMul", 0.75)),
  T("GD09", "Ra Đa Truy Lùng",          "gold",   "search", "Nhìn thấy kẻ địch đang ôm Kho Báu xuyên tường trong 22m", on("xray")),
  T("GD10", "Lao Như Tên Bắn",          "gold",   "next",   "Lặn (Dive) hồi nhanh hơn 35% và lao xa hơn +35%", mul("diveCdMul", 0.65), mul("diveMul", 1.35)),
  T("GD11", "Đội Hình Bán Nhanh",       "gold",   "flag",   "Tốc độ bán Kho Báu tăng +30% khi đứng trong vòng base", mul("sellSpeedMul", 1.3)),
  T("GD12", "Không Thể Chặn Bước",      "gold",   "star",   "Ôm Kho Báu không còn bị giảm tốc độ chạy", set("carryPenaltyMul", 0)),
  T("GD13", "Bật Dậy Phản Công",        "gold",   "warn",   "Hết choáng nhận 2.5s miễn choáng và tăng +20% tốc độ", on("dazeCounter")),
  T("GD14", "Hồi Sinh Tức Khắc",        "gold",   "return", "Thời gian hồi sinh giảm mạnh 50%", mul("respawnMul", 0.5)),
  T("GD15", "Xung Kích Toàn Diện",      "gold",   "play",   "Tốc độ chạy +16% và độ cao nhảy +16%", mul("speedMul", 1.16), mul("jumpMul", 1.16)),

  // 💎 10 LÕI KIM CƯƠNG (đột biến mạnh, thay đổi cục diện)
  T("DM01", "Người Khổng Lồ Đấu Trường", "diamond", "trophy",  "To ×1.35, nặng ×2.2, lực đẩy +45% (đổi lại chạy chậm 12%)", set("scale", 1.35), mul("massMul", 2.2), mul("knockbackMul", 1.45), mul("speedMul", 0.88)),
  T("DM02", "Tí Hon Siêu Tốc",          "diamond", "play",    "Nhỏ ×0.75, chạy +28%, nhảy +22% (đổi lại nhẹ hơn, dễ bay xa)", set("scale", 0.75), mul("massMul", 0.72), mul("speedMul", 1.28), mul("jumpMul", 1.22)),
  T("DM03", "Giáp Bất Khuất",           "diamond", "lock",    "Chặn hoàn toàn lần choáng đầu mỗi mạng (rơi vực vẫn chết)", on("dazeShield")),
  T("DM04", "Bóng Ma Phân Thân",        "diamond", "users",   "Bị đánh khi ôm Kho Báu tách 1 bản sao giả chạy về két (hồi 25s)", on("clone")),
  T("DM05", "Đạo Chích Huyền Thoại",    "diamond", "unlock",  "Cướp két nhanh gấp đôi và nhận lá chắn 2s khi vừa cướp xong", mul("vaultStealMul", 2.0), on("stealShield")),
  T("DM06", "Bậc Thầy Kỹ Năng",         "diamond", "diamond", "Giảm 50% thời gian hồi chiêu kỹ năng đặc trưng toàn trận", mul("skillCdMul", 0.5)),
  T("DM07", "Cú Đấm Hủy Diệt",          "diamond", "fist",    "Lực đẩy khi đấm +55% nhưng hồi chiêu đấm chậm hơn 20%", mul("knockbackMul", 1.55), mul("punchCdMul", 1.2)),
  T("DM08", "Cơn Lốc Thể Lực",          "diamond", "power",   "Thể lực tối đa ×2, hồi ×2.5 và lặn hồi nhanh gấp đôi", mul("staminaMul", 2.0), mul("staminaRegenMul", 2.5), mul("diveCdMul", 0.5)),
  T("DM09", "Thương Gia Hoàng Kim",     "diamond", "coin",    "Tốc độ bán Kho Báu tăng +50% trong vòng base", mul("sellSpeedMul", 1.5)),
  T("DM10", "Vũ Khí Tối Thượng",        "diamond", "star",    "Vũ khí từ thùng có +2 lượt đánh và lực đẩy mạnh thêm +30%", add("weaponHitsAdd", 2), mul("weaponMul", 1.3)),
];

export const AUGMENT_VOTE_SEC = 20;
export const AUGMENT_MAX_ROUNDS = 9;
export const AUGMENT_CARDS_PER_ROUND = 5;

// Giữ export tương thích ngược cho các module cũ nếu có tham chiếu
export const PHASE_TIER_ODDS: Record<1 | 2 | 3, Record<Tier, number>> = {
  1: { silver: 0.5, gold: 0.35, diamond: 0.15 },
  2: { silver: 0.3, gold: 0.45, diamond: 0.25 },
  3: { silver: 0.15, gold: 0.45, diamond: 0.4 },
};
export const PHASE_TIMES_SEC = [0, 90, 180];

export const BASE_TEAM_STATS: Record<StatKey, number> = {
  jumpMul: 1, knockbackMul: 1, staminaMul: 1, staminaRegenMul: 1, punchCdMul: 1, dazeDealtMul: 1,
  carryCap: 0, dazeTimeMul: 1, diveMul: 1, diveCdMul: 1, xray: 0, pickupMul: 1, skillCdMul: 1,
  ledgeMul: 1, gripTimeMul: 1, throwMul: 1, vaultDefenseMul: 1, vaultStealMul: 1, stealth: 0, stealShield: 0,
  respawnMul: 1, sellSpeedMul: 1, weaponHitsAdd: 0, weaponMul: 1, herd: 0, magnetRadius: 0,
  scale: 1, massMul: 1, knockTakenMul: 1, speedMul: 1, vaultStealPct: 0.15, carryPenaltyMul: 1,
  dazeCounter: 0, dazeShield: 0, clone: 0,
  fog: 0, coinRainMul: 1, slippery: 0, balloons: 0, crates: 0, crateParty: 0, wind: 0, gravityMul: 1,
  bridgeCollapse: 0, lightningRich: 0, gravityFlip: 0, tideRise: 0, centralBank: 0, tornado: 0, heavy: 0, mapSkillCdMul: 1,
};

// Kiểm tra cấu trúc pool: đúng 50 lõi (10 Map + 15 Bạc + 15 Vàng + 10 Kim Cương), không trùng ID
{
  const ids = new Set(AUGMENTS.map((a) => a.id));
  if (AUGMENTS.length !== 50 || ids.size !== 50) throw new Error(`Pool lõi phải có đúng 50 lõi, hiện có ${AUGMENTS.length}`);
  const cnt = (t: AugmentTier) => AUGMENTS.filter((a) => a.tier === t).length;
  if (cnt("map") !== 10 || cnt("silver") !== 15 || cnt("gold") !== 15 || cnt("diamond") !== 10) {
    throw new Error(`Phân bổ bậc lõi sai: map=${cnt("map")}, silver=${cnt("silver")}, gold=${cnt("gold")}, diamond=${cnt("diamond")}`);
  }
}

/** StatStack: base → add → mul → set */
export function resolveStats(mods: Modifier[]): Record<StatKey, number> {
  const out = { ...BASE_TEAM_STATS };
  for (const op of ["add", "mul", "set"] as const) {
    for (const m of mods) {
      if (m.op !== op) continue;
      if (op === "add") out[m.stat] += m.value;
      else if (op === "mul") out[m.stat] *= m.value;
      else out[m.stat] = m.value;
    }
  }
  return out;
}
