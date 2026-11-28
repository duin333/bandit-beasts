// Sign-In With Solana (rút gọn): server cấp nonce → ví ký message → server verify ed25519 → token.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { dbPathFor, openDb } from "../storage/kvdb.js";

/** Lưu secret bền trong SQLite meta nếu không có AUTH_SECRET — khởi động lại server không làm mất phiên ví SIWS */
let _secret: string | null = process.env.AUTH_SECRET ?? null;
function getSecret(): string {
  if (_secret) return _secret;
  try {
    const d = openDb(dbPathFor(undefined));
    const row = d.prepare("SELECT v FROM meta WHERE name = 'siws_secret'").get() as { v: string } | undefined;
    if (row?.v) { _secret = row.v; return _secret; }
    _secret = randomBytes(32).toString("hex");
    d.prepare("INSERT OR REPLACE INTO meta (name, v) VALUES ('siws_secret', ?)").run(_secret);
    return _secret;
  } catch {
    _secret = randomBytes(32).toString("hex");
    return _secret;
  }
}
const DOMAIN = process.env.PUBLIC_DOMAIN ?? "localhost";
const TOKEN_TTL_MS = 7 * 24 * 60 * 60_000; // giữ phiên ví 7 ngày trên máy người dùng

export function makeNonce() {
  const nonce = randomBytes(12).toString("hex");
  return { nonce, issuedAt: Date.now() };
}

export function siwsMessage(pubkey: string, nonce: string, issuedAt: number) {
  return `${DOMAIN} muốn bạn đăng nhập Bandit Beasts bằng ví Solana:\n${pubkey}\n\nNonce: ${nonce}\nIssued At: ${new Date(issuedAt).toISOString()}\nCluster: devnet`;
}

export function verifySiws(opts: { pubkey: string; message: string; signature: string; nonce: string; issuedAt: number }): string | null {
  if (Date.now() - opts.issuedAt > 5 * 60_000) return null; // nonce hết hạn sau 5 phút
  if (opts.message !== siwsMessage(opts.pubkey, opts.nonce, opts.issuedAt)) return null;
  try {
    const ok = nacl.sign.detached.verify(new TextEncoder().encode(opts.message), bs58.decode(opts.signature), bs58.decode(opts.pubkey));
    if (!ok) return null;
  } catch {
    return null;
  }
  return signToken(opts.pubkey);
}

export function signToken(pubkey: string) {
  const body = Buffer.from(JSON.stringify({ sub: pubkey, exp: Date.now() + TOKEN_TTL_MS })).toString("base64url");
  const sig = createHmac("sha256", getSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token: string): string | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = createHmac("sha256", getSecret()).update(body).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { sub?: string; exp?: number };
    if (!payload.sub || typeof payload.exp !== "number" || Date.now() > payload.exp) return null;
    return payload.sub;
  } catch {
    return null;
  }
}
