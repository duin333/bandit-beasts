import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { dbPathFor, openDb, tx } from "./kvdb.js";

export const NONCE_TTL_MS = 10 * 60 * 1000;
export const MAX_TX_AGE_SEC = 15 * 60;
const LEGACY = process.env.PAYSTORE_FILE ?? resolve(import.meta.dirname, "../data/paystore.json");

// E4: SQLite. Chữ ký giao dịch là KHOÁ DUY NHẤT (PRIMARY KEY) → không thể cấp trùng kể cả khi hai tiến trình chạy song song;
// nonce đã dùng cũng là khoá duy nhất. Ghi ngay trong giao dịch (không mất khi tắt máy đột ngột).
const db = openDb(dbPathFor(process.env.PAYSTORE_FILE));
// nhập file JSON cũ ({sigs:[], nonces:{}}) một lần
if (!db.prepare("SELECT 1 FROM meta WHERE name='imported:pay'").get()) {
  try {
    if (existsSync(LEGACY)) {
      const j = JSON.parse(readFileSync(LEGACY, "utf8")) as { sigs?: string[]; nonces?: Record<string, number> };
      tx(db, () => { for (const s of j.sigs ?? []) db.prepare("INSERT OR IGNORE INTO pay_sig(sig,t) VALUES (?,?)").run(s, 0); for (const [n, t] of Object.entries(j.nonces ?? {})) db.prepare("INSERT OR IGNORE INTO pay_nonce(nonce,t) VALUES (?,?)").run(n, t); });
    }
  } catch (e) { console.warn("[paystore] không nhập được file cũ:", (e as Error).message); }
  db.prepare("INSERT OR REPLACE INTO meta(name,v) VALUES ('imported:pay','1')").run();
}
const sigSet = { has: (s: string) => !!db.prepare("SELECT 1 FROM pay_sig WHERE sig=?").get(s) };
const issued = new Map<string, { wallet: string; exp: number }>();

/** Cấp nonce mới cho ví (một lần dùng) */
export function issueNonce(wallet: string): string;
export function issueNonce(wallet: string, admit: (nonce: string, expiresAt: number) => boolean): string | undefined;
export function issueNonce(wallet: string, admit?: (nonce: string, expiresAt: number) => boolean): string | undefined {
  const now = Date.now();
  const n = randomBytes(6).toString("hex"), exp = now + NONCE_TTL_MS;
  if (admit && !admit(n, exp)) return undefined;
  for (const [k, v] of issued) if (v.exp < now) issued.delete(k);
  if (issued.size > 20000) issued.clear();
  issued.set(n, { wallet, exp });
  return n;
}

export function hasPaymentNonce(wallet: string, nonce: string): boolean {
  const n = issued.get(nonce);
  return !!n && n.exp > Date.now() && n.wallet === wallet;
}

/** Tiêu thụ nonce + chữ ký nguyên tử: trả false nếu nonce lạ / hết hạn / sai ví / đã dùng, hoặc chữ ký đã dùng */
export function consume(wallet: string, nonce: string, sig: string): boolean {
  if (!hasPaymentNonce(wallet, nonce)) return false;
  try {
    tx(db, () => { db.prepare("INSERT INTO pay_nonce(nonce,t) VALUES (?,?)").run(nonce, Date.now()); db.prepare("INSERT INTO pay_sig(sig,t) VALUES (?,?)").run(sig, Date.now()); });
  } catch { return false; } // nonce hoặc chữ ký đã dùng (vi phạm khoá duy nhất) → từ chối, không ghi gì
  issued.delete(nonce);
  return true;
}

/** Hoàn lại khi thanh toán KHÔNG hợp lệ để người dùng thử lại (chữ ký vẫn bị khoá nếu đã thấy trên chain là giao dịch hợp lệ khác) */
export function release(nonce: string, sig: string, wallet: string) {
  tx(db, () => { db.prepare("DELETE FROM pay_nonce WHERE nonce=?").run(nonce); db.prepare("DELETE FROM pay_sig WHERE sig=?").run(sig); });
  issued.set(nonce, { wallet, exp: Date.now() + NONCE_TTL_MS });
}
export const _test = { sigSet, issued };
