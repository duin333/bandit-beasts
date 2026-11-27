// Hệ thống Lõi (mục 9): 30 lõi, 3 bậc. Mỗi tay 5 thẻ = 3 thẻ S + 2 thẻ M.
// Server áp modifier qua StatStack: base → add → mul → set.

export type Tier = "silver" | "gold" | "diamond";
export type Scope = "team" | "map";

export type StatKey =
  // team-scope (thẻ S)
  | "jumpMul" | "knockbackMul" | "staminaMul" | "carryCap" | "dazeTimeMul" | "diveMul" | "xray"
  | "gripTimeMul" | "throwMul" | "vaultDefenseMul" | "stealth" | "respawnMul" | "herd" | "magnetRadius"
  | "scale" | "massMul" | "speedMul" | "vaultStealPct" | "carryPenaltyMul" | "dazeShield" | "clone"
  // map-scope (thẻ M)
  | "fog" | "coinRainMul" | "slippery" | "balloons" | "crates" | "wind" | "gravityMul" | "bridgeCollapse"
  | "lightningRich" | "gravityFlip" | "tideRise" | "centralBank" | "tornado" | "heavy";

export interface Modifier {
  stat: StatKey;
  op: "add" | "mul" | "set";
  value: number;
}

export interface AugmentDef {
  id: string;
  name: string;
  tier: Tier;
  scope: Scope;
  desc: string;
  modifiers: Modifier[];
}

const S = (id: string, name: string, tier: Tier, desc: string, ...modifiers: Modifier[]): AugmentDef => ({ id, name, tier, scope: "team", desc, modifiers });
const M = (id: string, name: string, tier: Tier, desc: string, ...modifiers: Modifier[]): AugmentDef => ({ id, name, tier, scope: "map", desc, modifiers });
const on = (stat: StatKey): Modifier => ({ stat, op: "set", value: 1 });
const mul = (stat: StatKey, value: number): Modifier => ({ stat, op: "mul", value });

/** 30 lõi đúng danh sách mục 9.3: Bạc 7S+5M, Vàng 6S+4M, Kim cương 4S+4M */
export const AUGMENTS: AugmentDef[] = [
  // 🥈 BẠC
  S("S01", "Chân Lò Xo", "silver", "Nhảy cao +25%", mul("jumpMul", 1.25)),
  S("S02", "Nắm Đấm Sắt", "silver", "Đấm đẩy lùi +15%", mul("knockbackMul", 1.15)),
  S("S03", "Phổi Thép", "silver", "Stamina tối đa +20%", mul("staminaMul", 1.2)),
  S("S04", "Tay Khỏe", "silver", "Ôm Kho Báu chỉ chậm một nửa so với bình thường", mul("carryPenaltyMul", 0.5)),
  S("S05", "Đứng Dậy Nhanh", "silver", "Thời gian choáng −30%", mul("dazeTimeMul", 0.7)),
  S("S06", "Lướt Gió", "silver", "Lặn xa hơn 30%", mul("diveMul", 1.3)),
  S("S07", "Giác Quan Thú", "silver", "Thấy địch ôm Kho Báu xuyên tường trong 15m", on("xray")),
  M("M01", "Sương Mù Nhẹ", "silver", "Giảm tầm nhìn toàn map", on("fog")),
  M("M02", "Hàng Rơi Nhanh", "silver", "Nghỉ giữa hai lần thả Kho Báu ngắn hơn 38%", mul("coinRainMul", 1.6)),
  M("M03", "Sàn Trơn", "silver", "Mặt đất trơn, khó dừng/đổi hướng", on("slippery")),
  M("M04", "Bóng Bay Hỗn Loạn", "silver", "4 bóng bay mỗi 30s, chạm vào sẽ bay lên", on("balloons")),
  M("M05", "Thùng Gỗ Rơi", "silver", "4 thùng mỗi 40s: nhặt được cá khô, 3 cú đấm cực mạnh", on("crates")),
  // 🥇 VÀNG
  S("S08", "Ôm Chặt", "gold", "Tóm lâu +40%, ném xa +25%", mul("gripTimeMul", 1.4), mul("throwMul", 1.25)),
  S("S09", "Khóa Két", "gold", "Két đội mình khó phá (+50% thời gian)", mul("vaultDefenseMul", 1.5)),
  S("S10", "Bóng Đêm", "gold", "Tàng hình 3s sau khi cướp két (đấm sẽ lộ)", on("stealth")),
  S("S11", "Hồi Sinh Nhanh", "gold", "Hồi sinh nhanh hơn 40%", mul("respawnMul", 0.6)),
  S("S12", "Đàn Trâu", "gold", "Có đồng đội trong 6m: tốc độ +15%", on("herd")),
  S("S13", "Tay Dính", "gold", "Nhặt Kho Báu từ xa 4m", { stat: "magnetRadius", op: "set", value: 4 }),
  M("M06", "Gió Lốc", "gold", "Mỗi 25s gió đẩy theo hướng ngẫu nhiên 4s", on("wind")),
  M("M07", "Trọng Lực Thấp", "gold", "g × 0.6", mul("gravityMul", 0.6)),
  M("M08", "Cầu Sập", "gold", "Bục/cầu giữa sụp 6s mỗi 40s (báo trước 3s)", on("bridgeCollapse")),
  M("M09", "Sét Đánh Kẻ Ôm Kho", "gold", "Sét đánh người đang ôm Kho Báu", on("lightningRich")),
  // 💎 KIM CƯƠNG (luôn có nhược điểm/counterplay)
  S("S14", "Khổng Lồ", "diamond", "To ×1.4, nặng ×2, chậm −15% (hitbox to, dễ bị tóm)", { stat: "scale", op: "set", value: 1.4 }, mul("massMul", 2), mul("speedMul", 0.85)),
  S("S15", "Vua Cướp Biển", "diamond", "Cướp két nhanh gấp đôi, nhưng ôm Kho Báu chậm hơn", { stat: "vaultStealPct", op: "set", value: 0.3 }, mul("carryPenaltyMul", 1.2)),
  S("S16", "Khiên Bất Khuất", "diamond", "Chặn lần choáng đầu mỗi mạng (rơi biển vẫn chết)", on("dazeShield")),
  S("S17", "Phân Thân", "diamond", "Bị đánh khi ôm Kho Báu: thả bản sao giả chạy về két (hồi 30s)", on("clone")),
  M("M10", "Đảo Ngược Trọng Lực", "diamond", "Mỗi 60s mọi người bị hút lên trời 2.5s (báo trước 3s)", on("gravityFlip")),
  M("M11", "Thủy Triều Dâng", "diamond", "Mép map ngập dần 3 bậc, đứng ngoài bị choáng", on("tideRise")),
  M("M12", "Chợ Đêm", "diamond", "Mọi đội bán Kho Báu nhanh hơn 3 giây", on("centralBank")),
  M("M13", "Lốc Xoáy Kép", "diamond", "2 cơn lốc đi lang thang hất tung mọi người", on("tornado")),
  M("M14", "Rương Nặng", "gold", "Kho Báu thả dù rất nặng: ôm chậm, bán lâu — cần đồng đội đứng cạnh cùng khiêng", on("heavy")),
];

// Tỉ lệ bậc theo giai đoạn (mục 9.2)
export const PHASE_TIER_ODDS: Record<1 | 2 | 3, Record<Tier, number>> = {
  1: { silver: 0.7, gold: 0.3, diamond: 0 },
  2: { silver: 0.25, gold: 0.6, diamond: 0.15 },
  3: { silver: 0, gold: 0.45, diamond: 0.55 },
};

// Giai đoạn mở Lõi theo nhịp trận (không bật ngay lúc vừa spawn): 45s → 135s → 225s (mặc định trận 5 phút)
export const PHASE_TIMES_SEC = [45, 135, 225];
export const AUGMENT_VOTE_SEC = 30;

export const BASE_TEAM_STATS: Record<StatKey, number> = {
  jumpMul: 1, knockbackMul: 1, staminaMul: 1, carryCap: 0, dazeTimeMul: 1, diveMul: 1, xray: 0,
  gripTimeMul: 1, throwMul: 1, vaultDefenseMul: 1, stealth: 0, respawnMul: 1, herd: 0, magnetRadius: 0,
  scale: 1, massMul: 1, speedMul: 1, vaultStealPct: 0.15, carryPenaltyMul: 1, dazeShield: 0, clone: 0,
  fog: 0, coinRainMul: 1, slippery: 0, balloons: 0, crates: 0, wind: 0, gravityMul: 1, bridgeCollapse: 0,
  lightningRich: 0, gravityFlip: 0, tideRise: 0, centralBank: 0, tornado: 0, heavy: 0,
};

// Kiểm tra cấu trúc pool: mỗi bậc có ≥3 thẻ S và ≥2 thẻ M, đúng 31 lõi (17 thẻ đội + 14 thẻ map: bạc 7+5, vàng 6+5, kim cương 4+4)
{
  const ids = new Set(AUGMENTS.map((a) => a.id));
  if (AUGMENTS.length !== 31 || ids.size !== 31) throw new Error("Pool lõi phải có đúng 31 lõi, không trùng id");
  for (const t of ["silver", "gold", "diamond"] as Tier[]) {
    const n = (sc: Scope) => AUGMENTS.filter((a) => a.tier === t && a.scope === sc).length;
    if (n("team") < 3 || n("map") < 2) throw new Error(`Bậc ${t} thiếu thẻ`);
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
