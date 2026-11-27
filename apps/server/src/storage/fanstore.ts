// Điểm Fan của khán giả (V4 §2.3B): lưu theo ví nếu có, không thì theo mã ẩn danh của trình duyệt.
// Chỉ dùng cho dự đoán và đồ trang trí khán giả; không mua bằng SOL, không rút, không chuyển.
// E4: lưu bằng SQLite (ghi gộp theo lô 500 ms).
import { resolve } from "node:path";
import { CROWD } from "@bb/shared";
import { Kv } from "./kvdb.js";

const LEGACY = process.env.FANSTORE_FILE ?? resolve(import.meta.dirname, "../data/fan.json");
const kv = new Kv<number>("fan", LEGACY, process.env.FANSTORE_FILE);
const data = kv.data;
export const flushFan = () => kv.flush();
/** Khoá lưu: ví đã liên kết, hoặc mã ẩn danh `fid` (chuỗi 8–64 ký tự chữ-số) */
export const fanKey = (wallet: string | undefined, fid: string | undefined, id: string) => (wallet ? `w:${wallet}` : fid && /^[\w-]{8,64}$/.test(fid) ? `f:${fid}` : `s:${id}`);
export const getFan = (key: string) => data[key] ?? CROWD.startFan;
export function addFan(key: string, n: number): number {
  const v = Math.max(0, Math.floor(getFan(key) + n));
  data[key] = v;
  if (!key.startsWith("s:")) kv.touch(key); // khoá theo kết nối chỉ sống trong phiên
  return v;
}
