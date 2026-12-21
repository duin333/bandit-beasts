// Sự kiện Hỗn loạn (luôn đối xứng, tác động công bằng lên mọi đội — dùng cho Hype & Donate Livestream).

export type EventId =
  | "fog"
  | "coin_rain"
  | "wind"
  | "quake"
  | "big_head"
  | "low_grav"
  | "foam_drop"
  | "ice_floor"
  | "mega_knockback"
  | "turbo_rush"
  | "treasure_rush";

export const EVENTS: Record<EventId, { name: string; desc: string; durationSec: number }> = {
  big_head:       { name: "Đầu To Khổng Lồ",  desc: "Đầu mọi thú phình to ×1.8 siêu hài",          durationSec: 45 },
  low_grav:       { name: "Trọng Lực Thấp",   desc: "Nhảy cao bay bổng 30s trên không",            durationSec: 30 },
  foam_drop:      { name: "Mưa Súng Xốp",     desc: "Thả 4 súng xốp: bắn đầu là choáng ngay",      durationSec: 30 },
  ice_floor:      { name: "Sàn Băng Trơn",    desc: "Cả sân hóa băng trơn trượt 25s",              durationSec: 25 },
  mega_knockback: { name: "Đấm Siêu Văng",    desc: "Mọi cú đấm & húc tăng ×1.8 lực văng 20s",     durationSec: 20 },
  turbo_rush:     { name: "Tăng Tốc Hỗn Loạn",desc: "Toàn sân chạy nhanh ×1.55 trong 20s",         durationSec: 20 },
  quake:          { name: "Động Đất Nảy Tưng",desc: "Mặt đất rung lắc hất tung mọi thứ",           durationSec: 20 },
  wind:           { name: "Gió Lốc Cuốn Bay", desc: "Gió mạnh đổi hướng liên tục đẩy trượt sân",   durationSec: 35 },
  fog:            { name: "Sương Mù Huyền Bí",desc: "Phủ sương mù dày đặc toàn đấu trường",        durationSec: 35 },
  treasure_rush:  { name: "Phi Đội Kho Báu",  desc: "Thả ngay Kho Báu kế tiếp + mưa xu vàng!",     durationSec: 2 },
  coin_rain:      { name: "Máy Bay Đến Sớm",  desc: "Kho Báu kế tiếp được thả ngay",               durationSec: 1 },
};

/** 10 sự kiện vui nhộn cho khán giả chọn khi Donate */
export const DONATE_EVENTS: readonly EventId[] = [
  "big_head", "low_grav", "foam_drop", "ice_floor", "mega_knockback",
  "turbo_rush", "quake", "wind", "fog", "treasure_rush",
] as const;

/** Súng xốp (mục 6.5) */
export const FOAM = { ammo: 6, cooldown: 0.6, holdSec: 25, speed: 30, gravity: 2.5, rangeSec: 0.7, headStun: 2.5, bodyStun: 1.8, bodyImpulse: 5, pickupRadius: 1.6, maxGuns: 4 } as const;

export const EVENT_TIMES_SEC = [120, 300, 480];
export const EVENT_VOTE_SEC = 20;
