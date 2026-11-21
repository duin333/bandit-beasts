// Thông số gameplay & physics (mục 6.3 và 14 trong kế hoạch). Sửa ở đây để cân bằng.

export const TICK_HZ = 60;
export const SNAPSHOT_HZ = 20;
export const TEAM_COUNT = 4;
export const TEAM_COLORS = ["#ff5a5f", "#3fa7ff", "#ffd23f", "#4cd97b"] as const;
export const TEAM_NAMES = ["Đỏ", "Xanh", "Vàng", "Lục"] as const;

export type ModeId = "solo" | "duo";
export const MODES: Record<ModeId, { teamSize: number; target: number; durationSec: number }> = {
  solo: { teamSize: 1, target: 600, durationSec: 8 * 60 },
  duo: { teamSize: 2, target: 1000, durationSec: 10 * 60 },
};

export const PHYS = {
  gravity: -20,
  punchImpulse: 450, // N·s quy đổi, nhân hệ số bên dưới
  punchRange: 1.7,
  punchCooldown: 0.45,
  dazeThreshold: 900, // tổng lực đấm trong 2s
  dazeTime: 2.5,
  dazeRecover: 0.8,
  diveImpulseMul: 1.0,
  diveCooldown: 1.2,
  grabRange: 1.6,
  grabMaxTime: 3.0,
  throwSpeed: 9,
  ringOutY: -8,
  respawnBase: 4,
  respawnStep: 0.5,
  respawnMax: 8,
  ringOutRespawn: 5,
};

export const ECON = {
  carryCap: 150,
  slowPer5: 0.01,
  slowMax: 0.3,
  dropOnDaze: 0.6,
  dropOnRingOut: 1.0,
  stealHoldSec: 3,
  stealPct: 0.15,
  stealMax: 120,
  vaultCrackCooldown: 20,
  thiefMarkSec: 5,
  coinWaveEverySec: 30,
  catchupStealSpeed: 0.2,
  pickupRadius: 1.4,
  depositRadius: 3.2,
  stealRadius: 3.2,
};

export const STAMINA = { run: 6, grab: 10, regen: 14 };
