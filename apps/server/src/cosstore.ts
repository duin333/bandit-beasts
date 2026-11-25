// X2: quyền sở hữu khung / hiệu ứng / emote trả phí, lưu theo ví và BỀN (ghi file).
// Server là nguồn sự thật: chỉ giao dịch SOL đã xác minh mới thêm vào; client không tự khai được.
import { resolve } from "node:path";
import { cosUnlock, type CosKind } from "@bb/shared";
import { Kv } from "./kvdb.js";

// E4: SQLite, ghi NGAY (tiền thật đã trả: không được mất khi tắt máy đột ngột)
const kv = new Kv<string[]>("cos", process.env.COSSTORE_FILE ?? resolve(import.meta.dirname, "../data/cosstore.json"), process.env.COSSTORE_FILE, 0);
const data = kv.data;

export function grant(wallet: string, kind: CosKind, id: string) {
  const l = (data[wallet] ??= []);
  const k = `${kind}:${id}`;
  if (!l.includes(k)) { l.push(k); kv.touch(wallet); }
}
export const ownedBy = (wallet: string | undefined): string[] => (wallet ? [...(data[wallet] ?? [])] : []);
/**
 * Người chơi (có ví hoặc không) được dùng vật phẩm này không?
 * - miễn phí / mở khoá theo nhiệm vụ: server không có tiến trình nhiệm vụ (nằm ở client) → cho dùng;
 * - bán bằng SOL: bắt buộc ví đã mua (đã được server xác minh giao dịch).
 */
export function mayUse(wallet: string | undefined, kind: CosKind, id: string): boolean {
  const u = cosUnlock(kind, id);
  if (!u) return false;
  if (u.kind !== "sol") return true;
  return !!wallet && (data[wallet] ?? []).includes(`${kind}:${id}`);
}
