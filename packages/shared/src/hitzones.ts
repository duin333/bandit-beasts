// Hitbox từng bộ phận + lag compensation (kế hoạch mục 5.2).
// Input chỉ có yaw (không có pitch) nên vùng trúng suy ra từ độ cao tương đối attacker/mục tiêu, không phải ngắm thật.
export type HitZone = "head" | "body" | "legs";

/** dy = (y attacker − y mục tiêu) / scale mục tiêu. Đòn từ trên xuống (đang rơi) và cao hơn 0.8 → đầu; đòn từ dưới lên (mục tiêu ≥ 0.8 trên) → chân. */
export function hitZone(attackerY: number, targetY: number, targetScale: number, attackerFalling: boolean): HitZone {
  const dy = (attackerY - targetY) / targetScale;
  if (dy > 0.8 && attackerFalling) return "head";
  if (dy < -0.8) return "legs";
  return "body";
}

export interface Pose { t: number; x: number; y: number; z: number; s: number }
export const POSE_HISTORY_SEC = 0.6;
export const MAX_REWIND_SEC = 0.35; // trần bù trễ: ping cao hơn thì chịu thiệt, chống lợi dụng

/** Nội suy tư thế tại thời điểm t từ lịch sử (cũ → mới). Ngoài khoảng → kẹp về đầu/cuối. */
export function poseAt(hist: Pose[], t: number): Pose | null {
  const n = hist.length;
  if (!n) return null;
  if (t >= hist[n - 1].t) return hist[n - 1];
  if (t <= hist[0].t) return hist[0];
  let i = n - 1;
  while (i > 0 && hist[i - 1].t > t) i--;
  const a = hist[i - 1], b = hist[i];
  const k = (t - a.t) / Math.max(1e-6, b.t - a.t);
  return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, s: b.s };
}

/** Thời điểm cần tua: viewTime do client báo, kẹp trong [now − MAX_REWIND, now]. */
export function rewindTime(now: number, viewTime: number | undefined): number {
  if (viewTime === undefined || !Number.isFinite(viewTime)) return now;
  return Math.min(now, Math.max(now - MAX_REWIND_SEC, viewTime));
}
