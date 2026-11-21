// Sign-In With Solana (rút gọn): server cấp nonce → ví ký message → server verify ed25519 → token.
import { createHmac, randomBytes } from "node:crypto";
import bs58 from "bs58";
import nacl from "tweetnacl";

const SECRET = process.env.AUTH_SECRET ?? randomBytes(32).toString("hex");
const DOMAIN = process.env.PUBLIC_DOMAIN ?? "localhost";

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
  const body = Buffer.from(JSON.stringify({ sub: pubkey, exp: Date.now() + 15 * 60_000 })).toString("base64url");
  const sig = createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}
