// Hệ thống Lõi (mục 9). Mỗi bậc có đúng 3 thẻ S + 2 thẻ M để luôn ra đủ tay 5 thẻ.
// Server áp modifier qua StatStack: base → add → mul → set.

export type Tier = "silver" | "gold" | "diamond";
export type Scope = "team" | "map";

export type StatKey =
  | "jumpMul"
  | "knockbackMul"
  | "carryCap"
  | "dazeTimeMul"
  | "vaultDefenseMul"
  | "magnetRadius"
  | "respawnMul"
  | "scale"
  | "massMul"
  | "speedMul"
  | "vaultStealPct"
  | "carryPenaltyMul"
  | "dazeShield"
  // map-scope
  | "fog"
  | "coinRainMul"
  | "gravityMul"
  | "lightningRich"
  | "centralBank";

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

export const AUGMENTS: AugmentDef[] = [
  // 🥈 BẠC
  { id: "S01", name: "Chân Lò Xo", tier: "silver", scope: "team", desc: "Nhảy cao +25%", modifiers: [{ stat: "jumpMul", op: "mul", value: 1.25 }] },
  { id: "S02", name: "Nắm Đấm Sắt", tier: "silver", scope: "team", desc: "Đấm đẩy lùi +15%", modifiers: [{ stat: "knockbackMul", op: "mul", value: 1.15 }] },
  { id: "S04", name: "Túi Rộng", tier: "silver", scope: "team", desc: "Mang thêm 40 xu", modifiers: [{ stat: "carryCap", op: "add", value: 40 }] },
  { id: "M01", name: "Sương Mù Nhẹ", tier: "silver", scope: "map", desc: "Giảm tầm nhìn toàn map", modifiers: [{ stat: "fog", op: "set", value: 1 }] },
  { id: "M02", name: "Mưa Xu", tier: "silver", scope: "map", desc: "Xu trung lập spawn +30%", modifiers: [{ stat: "coinRainMul", op: "mul", value: 1.3 }] },
  // 🥇 VÀNG
  { id: "S09", name: "Khóa Két", tier: "gold", scope: "team", desc: "Két đội mình khó phá (+50% thời gian)", modifiers: [{ stat: "vaultDefenseMul", op: "mul", value: 1.5 }] },
  { id: "S11", name: "Hồi Sinh Nhanh", tier: "gold", scope: "team", desc: "Respawn nhanh hơn 40%", modifiers: [{ stat: "respawnMul", op: "mul", value: 0.6 }] },
  { id: "S13", name: "Nam Châm Xu", tier: "gold", scope: "team", desc: "Tự hút xu trong 4m", modifiers: [{ stat: "magnetRadius", op: "set", value: 4 }] },
  { id: "M07", name: "Trọng Lực Thấp", tier: "gold", scope: "map", desc: "g × 0.6", modifiers: [{ stat: "gravityMul", op: "mul", value: 0.6 }] },
  { id: "M09", name: "Sét Đánh Kẻ Giàu", tier: "gold", scope: "map", desc: "Sét đánh người mang >100 xu", modifiers: [{ stat: "lightningRich", op: "set", value: 1 }] },
  // 💎 KIM CƯƠNG
  { id: "S14", name: "Khổng Lồ", tier: "diamond", scope: "team", desc: "To ×1.4, nặng ×2, chậm −15%", modifiers: [{ stat: "scale", op: "set", value: 1.4 }, { stat: "massMul", op: "mul", value: 2 }, { stat: "speedMul", op: "mul", value: 0.85 }] },
  { id: "S15", name: "Vua Cướp Biển", tier: "diamond", scope: "team", desc: "Cướp 30% két, nhưng mang tiền chậm thêm", modifiers: [{ stat: "vaultStealPct", op: "set", value: 0.3 }, { stat: "carryPenaltyMul", op: "mul", value: 1.2 }] },
  { id: "S16", name: "Khiên Bất Khuất", tier: "diamond", scope: "team", desc: "Chặn lần daze đầu mỗi mạng", modifiers: [{ stat: "dazeShield", op: "set", value: 1 }] },
  { id: "M12", name: "Ngân Hàng Trung Ương", tier: "diamond", scope: "map", desc: "Đứng giữ tâm map: +5 xu/s cho đội", modifiers: [{ stat: "centralBank", op: "set", value: 1 }] },
  { id: "M13", name: "Đảo Gió", tier: "diamond", scope: "map", desc: "Trọng lực thấp + mưa xu ×2", modifiers: [{ stat: "gravityMul", op: "mul", value: 0.7 }, { stat: "coinRainMul", op: "mul", value: 2 }] },
];

// Tỉ lệ bậc theo giai đoạn (mục 9.2)
export const PHASE_TIER_ODDS: Record<1 | 2 | 3, Record<Tier, number>> = {
  1: { silver: 0.7, gold: 0.3, diamond: 0 },
  2: { silver: 0.25, gold: 0.6, diamond: 0.15 },
  3: { silver: 0, gold: 0.45, diamond: 0.55 },
};

export const PHASE_TIMES_SEC = [5, 180, 360]; // giai đoạn 1 mở ngay đầu trận (MVP)
export const AUGMENT_VOTE_SEC = 15;

export const BASE_TEAM_STATS: Record<StatKey, number> = {
  jumpMul: 1, knockbackMul: 1, carryCap: 0, dazeTimeMul: 1, vaultDefenseMul: 1, magnetRadius: 0,
  respawnMul: 1, scale: 1, massMul: 1, speedMul: 1, vaultStealPct: 0.15, carryPenaltyMul: 1, dazeShield: 0,
  fog: 0, coinRainMul: 1, gravityMul: 1, lightningRich: 0, centralBank: 0,
};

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
