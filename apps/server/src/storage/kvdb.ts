// E4: lưu trữ bền bằng SQLite (node:sqlite, một file, ghi theo giao dịch) thay cho ghi đè cả file JSON.
// - Kv: bảng khoá-giá trị theo "không gian tên"; ghi gộp theo lô (giao dịch) hoặc ghi ngay.
// - File JSON cũ được nhập một lần (đánh dấu trong bảng meta) rồi giữ nguyên làm bản sao lưu.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { applySchema } from "./schema.js";

const dbs = new Map<string, DatabaseSync>();
export const defaultDb = () => process.env.BB_DB ?? resolve(import.meta.dirname, "../data/bb.sqlite");

export function openDb(path: string): DatabaseSync {
  let db = dbs.get(path);
  if (db) return db;
  mkdirSync(dirname(path), { recursive: true });
  db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000; PRAGMA foreign_keys=ON;");
  db.exec(`CREATE TABLE IF NOT EXISTS kv (ns TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (ns, k));
           CREATE TABLE IF NOT EXISTS meta (name TEXT PRIMARY KEY, v TEXT);
           CREATE TABLE IF NOT EXISTS pay_sig (sig TEXT PRIMARY KEY, t INTEGER NOT NULL);
           CREATE TABLE IF NOT EXISTS pay_nonce (nonce TEXT PRIMARY KEY, t INTEGER NOT NULL);`);
  applySchema(db);
  dbs.set(path, db);
  return db;
}
/** Đường dẫn DB cho một kho: biến môi trường `*_FILE` (dùng trong test) → file .sqlite cạnh nó; mặc định một DB chung */
export const dbPathFor = (envFile: string | undefined) => (envFile ? envFile.replace(/\.json$/, "") + ".sqlite" : defaultDb());

const tx = <T>(db: DatabaseSync, fn: () => T): T => { db.exec("BEGIN IMMEDIATE"); try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } };
export { tx };

/** Nhập file JSON cũ (dạng {khoá: giá trị}) vào ns một lần */
export function importLegacy(db: DatabaseSync, ns: string, file: string) {
  if (db.prepare("SELECT 1 FROM meta WHERE name=?").get(`imported:${ns}`)) return;
  if (existsSync(file)) {
    try {
      const j = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
      tx(db, () => { const ins = db.prepare("INSERT OR REPLACE INTO kv(ns,k,v) VALUES (?,?,?)"); for (const [k, v] of Object.entries(j)) ins.run(ns, k, JSON.stringify(v)); });
      console.log(`[kvdb] nhập ${Object.keys(j).length} mục từ ${file} → ${ns}`);
    } catch (e) { console.warn("[kvdb] không nhập được", file, (e as Error).message); return; }
  }
  db.prepare("INSERT OR REPLACE INTO meta(name,v) VALUES (?,?)").run(`imported:${ns}`, String(Date.now()));
}

export class Kv<T> {
  readonly data: Record<string, T> = {};
  private dirty = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private db: DatabaseSync;
  constructor(readonly ns: string, legacyFile: string, envFile: string | undefined, private delayMs = 500) {
    this.db = openDb(dbPathFor(envFile));
    importLegacy(this.db, ns, legacyFile);
    for (const r of this.db.prepare("SELECT k,v FROM kv WHERE ns=?").all(ns) as { k: string; v: string }[]) { try { this.data[r.k] = JSON.parse(r.v) as T; } catch { /* bỏ mục hỏng */ } }
  }
  /** Đánh dấu khoá đã đổi (giá trị lấy từ this.data) */
  touch(k: string) {
    this.dirty.add(k);
    if (this.delayMs <= 0) return this.flush();
    if (!this.timer) { this.timer = setTimeout(() => { this.timer = null; this.flush(); }, this.delayMs); this.timer.unref?.(); }
  }
  flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (!this.dirty.size) return;
    const keys = [...this.dirty]; this.dirty.clear();
    try {
      tx(this.db, () => {
        const up = this.db.prepare("INSERT INTO kv(ns,k,v) VALUES (?,?,?) ON CONFLICT(ns,k) DO UPDATE SET v=excluded.v"), del = this.db.prepare("DELETE FROM kv WHERE ns=? AND k=?");
        for (const k of keys) { if (k in this.data) up.run(this.ns, k, JSON.stringify(this.data[k])); else del.run(this.ns, k); }
      });
    } catch (e) { for (const k of keys) this.dirty.add(k); console.warn(`[kvdb] ghi ${this.ns} lỗi:`, (e as Error).message); }
  }
}
