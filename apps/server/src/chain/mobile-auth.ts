// Mobile wallet handoffs may suspend a WebSocket. Keep the short-lived challenge
// independent of that connection, while retaining the existing SIWS verifier.
import type { IncomingMessage, ServerResponse } from "node:http";
import { makeNonce, siwsMessage, verifySiws } from "./siws.js";

const TTL = 5 * 60_000;
type Challenge = { pubkey: string; nonce: string; issuedAt: number };
export class MobileChallenges {
  private pending = new Map<string, Challenge>();
  issue(pubkey: string) {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(pubkey)) throw new Error("Invalid wallet address");
    for (const [id, c] of this.pending) if (Date.now() - c.issuedAt > TTL) this.pending.delete(id);
    if (this.pending.size >= 1000) throw new Error("Too many pending challenges");
    const c = { pubkey, ...makeNonce() };
    this.pending.set(c.nonce, c);
    return { challengeId: c.nonce, message: siwsMessage(pubkey, c.nonce, c.issuedAt), cluster: "devnet" };
  }
  verify(body: Record<string, unknown>) {
    const id = typeof body.challengeId === "string" ? body.challengeId : "";
    const c = this.pending.get(id);
    this.pending.delete(id); // One attempt, including invalid signatures; never replayable.
    if (!c || body.pubkey !== c.pubkey || typeof body.message !== "string" || typeof body.signature !== "string") return null;
    return verifySiws({ ...c, message: body.message, signature: body.signature });
  }
}
const challenges = new MobileChallenges();
const limits = new Map<string, { count: number; at: number }>();
function allowed(ip: string) {
  const now = Date.now();
  for (const [k, v] of limits) if (now - v.at >= 60_000) limits.delete(k);
  const v = limits.get(ip) ?? { count: 0, at: now };
  if (limits.size >= 5000 && !limits.has(ip)) return false;
  limits.set(ip, v);
  return ++v.count <= 30;
}
async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []; let size = 0, tooLarge = false;
    req.setTimeout(5000, () => { req.destroy(); reject(new Error("Request timed out")); });
    req.on("data", (chunk: Buffer) => { size += chunk.length; if (size > 4096) { tooLarge = true; chunks.length = 0; } else if (!tooLarge) chunks.push(chunk); });
    req.on("end", () => {
      if (tooLarge) return reject(new Error("Body exceeds 4096 bytes"));
      try { const v: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8")); if (!v || Array.isArray(v) || typeof v !== "object") throw new Error(); resolve(v as Record<string, unknown>); }
      catch { reject(new Error("Invalid JSON object")); }
    });
    req.on("error", reject);
  });
}
export async function handleMobileAuth(req: IncomingMessage, res: ServerResponse, path: string, enabled: boolean, ip: string) {
  const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
  if (!enabled) return send(403, { error: "Wallet sign-in is disabled for this profile" });
  if (path !== "/api/mobile/nonce" && path !== "/api/mobile/verify") return send(404, { error: "Not found" });
  if (req.method !== "POST") return send(405, { error: "Use POST" });
  if (!allowed(ip)) return send(429, { error: "Too many requests; retry in one minute" });
  if (!req.headers["content-type"]?.startsWith("application/json")) return send(415, { error: "Use application/json" });
  try {
    const body = await readBody(req);
    if (path.endsWith("/nonce")) return send(200, challenges.issue(typeof body.pubkey === "string" ? body.pubkey : ""));
    const token = challenges.verify(body);
    return token ? send(200, { pubkey: body.pubkey, token, cluster: "devnet" }) : send(401, { error: "Invalid, expired or already-used wallet signature. Request a new challenge." });
  } catch (e) { return send(400, { error: e instanceof Error ? e.message : "Invalid request" }); }
}
