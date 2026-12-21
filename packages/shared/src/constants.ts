// Thông số gameplay & physics (mục 6.3 và 14 trong kế hoạch). Sửa ở đây để cân bằng.

export const TICK_HZ = 60;
export const SNAPSHOT_HZ = 20;
export const TEAM_COUNT = 4;
export const TEAM_COLORS = ["#ff5a5f", "#3fa7ff", "#ffd23f", "#4cd97b"] as const;
export const TEAM_NAMES = ["Đỏ", "Xanh", "Vàng", "Lục"] as const;

export type ModeId = "squad" | "duo";
export const MODES: Record<ModeId, { teamCount: number; teamSize: number; durationSec: number }> = {
  squad: { teamCount: 2, teamSize: 4, durationSec: 10 * 60 },
  duo: { teamCount: 4, teamSize: 2, durationSec: 10 * 60 },
};

export const PHYS = {
  gravity: -20,
  punchImpulse: 450, // N·s quy đổi, nhân hệ số bên dưới
  punchRange: 1.7,
  punchCooldown: 0.45,
  dazeThreshold: 900, // tổng lực đấm trong 2s
  dazeTime: 4.0,
  dazeRecover: 0.8,
  sweeperDaze: 4.5, // choáng khi bị xe/tàu cán trúng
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
  /** v2: xu rải bị tắt, thay bằng Kho Báu (OBJECTIVE). Bật lại để thử nghiệm. */
  ambientCoins: false,
};

export const STAMINA = { run: 6, grab: 10, regen: 14 };

/** Leo bám mép (V4 §3.5): đang rơi + giữ Chộp, mép trên của hộp ở tầm tay & trong tầm với ⇒ bám; Nhảy ⇒ leo lên */
export const LEDGE = { reach: 0.95, handBelow: 0.5, handAbove: 0.7, hangSec: 3, cooldown: 0.5, climbForward: 0.55, staminaPerSec: 5 } as const;

/** Vũ khí vui nhặt từ thùng (phong cách Party Animals) */
export const WEAPONS = {
  fish: { hits: 3, mul: 1.6 },
  bat: { hits: 3, mul: 2.0, windup: 0.3 }, // hất xa ×2, vung chậm
  pan: { guardSec: 15, counterDazeSec: 2.5 }, // đỡ 1 cú đấm từ phía trước rồi phản choáng
  balloon: { shots: 2, range: 8, flightSec: 0.7, radius: 2, dazeSec: 3.0 }, // ném vòng cung, choáng vùng
  shovel: { hits: 4, mul: 1.75, upPop: 3.5 }, // xẻng sắt: hất tung đối thủ lên trời
  hammer: { hits: 2, mul: 2.45, windup: 0.36 }, // búa tạ: vung chậm, đòn nện bay cực xa
  lollipop: { hits: 4, mul: 1.5, cd: 0.28 }, // kẹo mút khổng lồ: vung siêu nhanh liên hoàn
  plunger: { hits: 3, mul: 1.4, bonusDaze: 350 }, // cây thông cống: gõ dễ gây choáng mạnh
  crateEverySec: 22, crateFirstSec: 18, crateMaxLive: 3, // thùng vũ khí rơi đều đặn khắp bản đồ
} as const;

/** Kho Báu thả dù (kế hoạch v2, mục 6) */
export const OBJECTIVE = {
  winCount: 3, // đội đầu tiên bán đủ 3 kho báu thắng
  firstDropAt: 15, // giây: lần thả đầu tiên
  dropEverySec: 90, // thời gian dự phòng (chỉ thả khi chưa có rương drop nào trên sân)
  maxLive: 1, // tuyệt đối chỉ 1 rương drop cho tới khi được bán (cướp két mới có thể tạo rương thứ 2)
  warnSec: 8, // báo trước khi rương chạm đất
  afterSaleDelay: 5, // nghỉ sau khi bán xong
  pickupRadius: 1.6,
  dropLockSec: 1, // người vừa làm rơi không nhặt lại ngay
  groundTimeoutSec: 30, // nằm đất không ai chạm → thả lại vị trí mới
  sellSec: 3,
  sellRadius: 5.2, // vùng bán quanh két (to hơn)
  sellAllyBonus: 0.15, // mỗi đồng đội trong vòng bán nhanh thêm
  sellAllyMax: 2,
  sellDecayMul: 0, // ra khỏi vòng/nhả E: GIỮ nguyên % đã bán (đội khác nhặt được thì mới bị reset)
  passRange: 12,
  passSpeed: 14,
  passCooldownSec: 1,
  burdenSpeed: 0.75,
  burdenJump: 0.7,
  stealHoldSec: 5, // cướp 1 kho báu từ két địch
  vaultImmuneSec: 60,
  kickH: 5, // văng khi bị đánh rơi
  kickV: 4,
  overtimeMaxSec: 30,
  suddenDeathSec: 90,
  maxStolen: 4,
  // Rương đặc biệt (V4 §3.4)
  cursedFromSec: 240, // rương nguyền chỉ thả từ phút 4
  cursedChance: 0.1,
  cursedStunSec: 3.5, // bán xong nổ choáng quanh két, KHÔNG tính điểm
  cursedBlastRadius: 11,
  cursedHintRadius: 3, // client hiện ánh tím khi lại gần trong bán kính này
  heavySpeedMul: 0.8, // rương nặng: chậm thêm 20% nếu không có đồng đội cùng khiêng
  heavySellMul: 1.5, // bán lâu hơn 1.5 lần nếu không có người khiêng cùng
  heavyHelpRange: 2.5, // đồng đội trong tầm này = cùng khiêng
} as const;

/** Chế độ Đại tiệc (V4 §3.7): nhiều hiệp, đội thấp nhất bị loại sau hiệp 1 và 2 */
export const PARTY = { rounds: 3, roundSec: 180, breakSec: 10 } as const;

/** Treo thưởng người dẫn đầu (V4 §3.3): đội dẫn ≥ lead kho so với đội nhì (và ≥ minBank) → người ôm rương của đội đó bị đánh dấu */
export const BOUNTY = { lead: 2, minBank: 2, crateExclusiveSec: 5, cooldownSec: 30 } as const;

/** Số bản đồ tối đa host chọn cho một phòng */
export const MAX_MAP_POOL = 1;

/** Khán giả tương tác (V4 §2): cổ vũ, Thanh Hype, Điểm Fan, dự đoán */
export const CROWD = {
  delaySec: 3,            // độ trễ snapshot gửi cho khán giả (chống lộ thông tin cho người chơi qua stream)
  hypeMax: 100, hypeDecayEverySec: 5,
  cheerCdSec: 3, cheerMaxPerMatch: 20, cheerHype: 2, cheerFan: 3,
  predictHype: 3, joinHype: 5,
  maxCrowdEvents: 6, crowdEventGapSec: 35, endGuardSec: 30,
  watchFan: 12, watchEverySec: 60, activeWindowSec: 300,
  startFan: 120, maxStake: 500, winnerBonusFan: 25,
  winnerLockSec: 180, soldLockAfterLandSec: 10, raidLockSec: 15, raidWindowSec: 60, eventLockBeforeEndSec: 5,
} as const;

/** Tương tác Phá Sân MIỄN PHÍ / bằng Điểm Fan cho mọi khán giả xem stream (không cần donate) */
export const FREE_CHAOS = {
  hypeBoost: 14,
  hypeCdSec: 15,
  crateFan: 35,
  crateCdSec: 20,
  eventFan: 60,
  rouletteFan: 100,
  eventCdSec: 25,
} as const;

/** Donate cho khán giả (V4 §2.3 E): trả SOL để làm trận vui hơn, không mua lợi thế (devnet, chỉ profile có ví) */
export const DONATE = {
  packs: {
    fireworks: { lamports: 1_000_000,  hype: 10, name: "Pháo Hoa",        desc: "Pháo hoa + Alert tin nhắn nổi bật" },
    call:      { lamports: 5_000_000,  hype: 30, name: "Gọi Hỗn Loạn",    desc: "Kích hoạt ngay 1 trong 10 sự kiện vui" },
    bounty:    { lamports: 10_000_000, hype: 20, name: "Treo Thưởng",     desc: "Gắn vương miện truy nã kẻ dẫn đầu" },
    now:       { lamports: 20_000_000, hype: 60, name: "Vòng Quay Combo", desc: "Quay ngẫu nhiên 2 sự kiện cùng lúc!" },
  },
  msgMax: 48, eventCdSec: 25, maxEvents: 8, maxNowPerWallet: 6, defaultHostPct: 70, callVotes: 3,
} as const;
export type DonatePack = keyof typeof DONATE.packs;
export const isDonatePack = (x: unknown): x is DonatePack => typeof x === "string" && x in DONATE.packs;
export const donateMemo = (matchId: string, pack: DonatePack, nonce: string) => `bb:don:${matchId}:${pack}:${nonce}`;
/** Chia tiền: phần host làm tròn xuống, kho bạc nhận phần còn lại (tổng luôn đúng giá gói) */
export function donateSplit(total: number, hostPct: number, hasHost: boolean): { host: number; treasury: number } {
  if (!hasHost) return { host: 0, treasury: total };
  const host = Math.floor((total * Math.max(0, Math.min(100, hostPct))) / 100);
  return { host, treasury: total - host };
}
