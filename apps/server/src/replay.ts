// Ghi lại trận (V4 §3.9): luồng snapshot nhị phân + điểm nhấn, nén gzip, giữ 48 giờ.
// Định dạng (trước khi nén): "BBR1" | u32 độ dài header | header JSON | chuỗi khung [u8 loại | u32 độ dài | dữ liệu]
//   loại 0 = roster (JSON), 1 = snapshot nhị phân, 2 = điểm nhấn (JSON {t, k, team?, name?}).
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { gzip } from "node:zlib";
import { promisify } from "node:util";
const gzipAsync = promisify(gzip);
/** Bản ghi đang nén/ghi nền: /replay/<id> chờ xong rồi mới trả (không chặn vòng lặp game) */
export const replayPending = new Map<string, Promise<void>>();

export const REPLAY_DIR = process.env.REPLAY_DIR ?? resolve(import.meta.dirname, "../data/replays");
export const REPLAY_TTL_MS = 48 * 3600 * 1000;
const MAX_BYTES = 48 * 1024 * 1024; // trần bộ nhớ một trận

export interface ReplayHeader { id: string; mapId: string; night: boolean; mode: string; seedCommit: string; startedAt: number }
export type ReplayMark = { t: number; k: "steal" | "sold" | "bounty" | "ringout" | "win"; team?: number; name?: string };

export class ReplayRecorder {
  private chunks: Buffer[] = [];
  private bytes = 0;
  private skip = 0;
  truncated = false;
  marks = 0;
  constructor(private header: ReplayHeader) {}
  private frame(type: number, data: Uint8Array, thin = false) {
    // Gần trần: giảm xuống 1/3 tần số snapshot (còn ~7 Hz) thay vì cắt cụt; chạm trần hẳn mới bỏ và đánh dấu
    if (thin && this.bytes > MAX_BYTES * 0.85 && (this.skip++ % 3) !== 0) { this.truncated = true; return; }
    if (this.bytes + data.length > MAX_BYTES) { this.truncated = true; return; }
    const h = Buffer.allocUnsafe(5); h.writeUInt8(type, 0); h.writeUInt32LE(data.length, 1);
    this.chunks.push(h, Buffer.from(data)); this.bytes += data.length + 5;
  }
  roster(entries: unknown) { this.frame(0, Buffer.from(JSON.stringify(entries))); }
  snap(bin: Uint8Array) { this.frame(1, bin, true); }
  mark(m: ReplayMark) { this.marks++; this.frame(2, Buffer.from(JSON.stringify(m))); }
  /**
   * Nén và ghi file ở nền (zlib chạy trên luồng của libuv, không chặn vòng lặp game). Trả về đường dẫn ngay;
   * file xuất hiện sau khi xong (ghi tạm rồi đổi tên). /replay/<id> chờ `replayPending` nên không bao giờ thấy file dở.
   */
  save(): string | null {
    if (!this.chunks.length) return null;
    const head = Buffer.from(JSON.stringify({ ...this.header, truncated: this.truncated || undefined }));
    const pre = Buffer.alloc(8); pre.write("BBR1", 0, "ascii"); pre.writeUInt32LE(head.length, 4);
    const raw = Buffer.concat([pre, head, ...this.chunks]);
    this.chunks = [];
    const file = join(REPLAY_DIR, `${this.header.id}.bbr.gz`);
    const job = (async () => {
      try {
        await mkdir(dirname(file), { recursive: true });
        const tmp = file + ".tmp";
        await writeFile(tmp, await gzipAsync(raw, { level: 6 }));
        await rename(tmp, file);
      } catch (e) { console.warn("[replay] ghi lỗi:", (e as Error).message); }
    })().finally(() => replayPending.delete(this.header.id));
    replayPending.set(this.header.id, job);
    return file;
  }
}
/** Xoá replay quá 48 giờ */
export function sweepReplays(now = Date.now()): number {
  let n = 0;
  try {
    for (const f of readdirSync(REPLAY_DIR)) {
      if (!f.endsWith(".bbr.gz") && !f.endsWith(".tmp")) continue;
      const p = join(REPLAY_DIR, f);
      if (now - statSync(p).mtimeMs > REPLAY_TTL_MS) { unlinkSync(p); n++; }
    }
  } catch { /* chưa có thư mục */ }
  return n;
}
export const replayPath = (id: string) => (/^[\w-]{8,64}$/.test(id) ? join(REPLAY_DIR, `${id}.bbr.gz`) : null);
export const replayExists = (id: string) => { const p = replayPath(id); return !!p && existsSync(p); };
