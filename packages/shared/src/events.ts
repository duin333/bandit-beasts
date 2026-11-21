// Sự kiện Hỗn loạn (mục 10.2): luôn đối xứng, tác động như nhau lên mọi đội.

export type EventId = "fog" | "coin_rain" | "wind" | "quake" | "big_head" | "low_grav";

export const EVENTS: Record<EventId, { name: string; desc: string; durationSec: number }> = {
  fog: { name: "Sương Mù", desc: "Tầm nhìn giảm mạnh", durationSec: 40 },
  coin_rain: { name: "Mưa Xu Vàng", desc: "Xu rơi tại 4 điểm cách đều 4 két", durationSec: 1 },
  wind: { name: "Gió Lốc", desc: "Gió đẩy mọi người theo 1 hướng mỗi 8s", durationSec: 40 },
  quake: { name: "Động Đất", desc: "Mặt đất rung, hất tung mọi thứ", durationSec: 20 },
  big_head: { name: "Đầu To", desc: "Ai cũng đầu to (chỉ hình ảnh)", durationSec: 45 },
  low_grav: { name: "Trọng Lực Thấp", desc: "Bay bổng 30s", durationSec: 30 },
};

export const EVENT_TIMES_SEC = [120, 300, 480];
export const EVENT_VOTE_SEC = 20;
