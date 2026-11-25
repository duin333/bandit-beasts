// Sự kiện Hỗn loạn (mục 10.2): luôn đối xứng, tác động như nhau lên mọi đội.

export type EventId = "fog" | "coin_rain" | "wind" | "quake" | "big_head" | "low_grav" | "foam_drop";

export const EVENTS: Record<EventId, { name: string; desc: string; durationSec: number }> = {
  fog: { name: "Sương Mù", desc: "Tầm nhìn giảm mạnh", durationSec: 40 },
  coin_rain: { name: "Máy Bay Đến Sớm", desc: "Kho Báu kế tiếp được thả ngay", durationSec: 1 },
  wind: { name: "Gió Lốc", desc: "Gió đẩy mọi người theo 1 hướng mỗi 8s", durationSec: 40 },
  quake: { name: "Động Đất", desc: "Mặt đất rung, hất tung mọi thứ", durationSec: 20 },
  big_head: { name: "Đầu To", desc: "Ai cũng đầu to (chỉ hình ảnh)", durationSec: 45 },
  low_grav: { name: "Trọng Lực Thấp", desc: "Bay bổng 30s", durationSec: 30 },
  foam_drop: { name: "Thả Súng Xốp", desc: "4 súng xốp rơi xuống: bắn đầu là choáng", durationSec: 30 },

};

/** Súng xốp (mục 6.5) */
export const FOAM = { ammo: 6, cooldown: 0.6, holdSec: 25, speed: 30, gravity: 2.5, rangeSec: 0.7, headStun: 0.5, bodyImpulse: 5, pickupRadius: 1.6, maxGuns: 4 } as const;

export const EVENT_TIMES_SEC = [120, 300, 480];
export const EVENT_VOTE_SEC = 20;
