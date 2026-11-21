// Entry: HTTP (profile, API bị chặn theo vùng, phục vụ bản build web) + WebSocket game.
import { createServer, type IncomingMessage } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";
import { PROFILES, type C2S, type FeatureProfile, type ProfileId, type S2C } from "@bb/shared";
import { Match } from "./match.js";
import { makeNonce, siwsMessage, verifySiws } from "./siws.js";

const PORT = Number(process.env.PORT ?? 2567);
const matches = new Map<string, Match>();

/** Chọn profile (mục 18A.3): ENV ép cứng > Geo-IP VN > mặc định hackathon_full */
export function pickProfile(req: IncomingMessage): FeatureProfile {
  const forced = process.env.PROFILE as ProfileId | undefined;
  if (forced && PROFILES[forced]) return PROFILES[forced];
  const country = String(req.headers["cf-ipcountry"] ?? "").toUpperCase();
  if (country === "VN") return PROFILES.vn_demo;
  return PROFILES.hackathon_full;
}

const log = (sessionId: string, profile: FeatureProfile, what: string) =>
  console.log(`[audit] ${new Date().toISOString()} session=${sessionId} profile=${profile.profile} ${what}`);

// ---------- HTTP ----------
const WEB_DIST = resolve(import.meta.dirname, "../../web/dist");
const MIME: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" };

const http = createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const profile = pickProfile(req);
  const json = (code: number, body: unknown) => {
    res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*" });
    res.end(JSON.stringify(body));
  };
  if (url.pathname === "/health") return json(200, { ok: true, matches: matches.size });
  if (url.pathname === "/api/profile") return json(200, profile);
  // Server-side enforcement: không chỉ ẩn nút ở client
  const gated: Record<string, boolean> = {
    "/api/shop/buy": profile.shop.paid,
    "/api/vote/paid": profile.chaosVote.paid,
    "/api/nft/mint": profile.solana.enabled,
  };
  if (url.pathname in gated) {
    if (!gated[url.pathname]) {
      log("http", profile, `blocked ${url.pathname}`);
      return json(403, { code: "FEATURE_RESTRICTED_REGION" });
    }
    return json(501, { code: "NOT_IMPLEMENTED", msg: "Shop/mint NFT: làm ở giai đoạn tiếp theo (xem README)" });
  }
  // Phục vụ bản build client (khi deploy chung 1 service)
  if (existsSync(WEB_DIST)) {
    let file = normalize(join(WEB_DIST, url.pathname));
    if (!file.startsWith(WEB_DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(WEB_DIST, "index.html");
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
    return res.end(readFileSync(file));
  }
  json(404, { code: "NOT_FOUND" });
});

// ---------- WebSocket ----------
const wss = new WebSocketServer({ server: http, path: "/ws" });

const newCode = () => {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  do c = Array.from({ length: 6 }, () => A[Math.floor(Math.random() * A.length)]).join("");
  while (matches.has(c));
  return c;
};

wss.on("connection", (ws: WebSocket, req) => {
  const id = randomUUID().slice(0, 8);
  const profile = pickProfile(req);
  let match: Match | null = null;
  let spectating = false;
  let siws: { nonce: string; issuedAt: number } | null = null;
  let msgCount = 0;
  const rate = setInterval(() => (msgCount = 0), 1000);
  // NET_LAG_MS=150: giả lập ping (mỗi chiều một nửa) để test client prediction / nội suy
  const half = Number(process.env.NET_LAG_MS ?? 0) / 2;
  const later = (fn: () => void) => (half > 0 ? setTimeout(fn, half) : fn());
  const send = (m: S2C) => { const s = JSON.stringify(m); later(() => ws.readyState === ws.OPEN && ws.send(s)); };
  const sendBin = (b: Uint8Array) => later(() => ws.readyState === ws.OPEN && ws.send(b));
  const err = (code: string, msg: string) => send({ t: "error", code, msg });
  log(id, profile, "connect");
  send({ t: "welcome", id, profile });

  ws.on("message", (raw) => later(() => onMessage(raw)));
  const onMessage = (raw: unknown) => {
    if (++msgCount > 150) return; // rate-limit
    let m: C2S;
    try { m = JSON.parse(String(raw)); } catch { return; }
    switch (m.t) {
      case "create": {
        if (match) return;
        const code = newCode();
        const mm = new Match(code, m.mode === "duo" ? "duo" : "solo", id, m.bots !== false, profile, () => matches.delete(code), m.map);
        matches.set(code, mm);
        const r = mm.addPlayer(id, m.name, m.animal, false, send);
        if (typeof r === "string") return err("JOIN_FAILED", r);
        r.sendBin = sendBin;
        match = mm;
        break;
      }
      case "join": {
        if (match) return;
        const mm = matches.get(String(m.code).toUpperCase());
        if (!mm) return err("NOT_FOUND", "Không tìm thấy phòng");
        const r = mm.addPlayer(id, m.name, m.animal, false, send);
        if (typeof r === "string") return err("JOIN_FAILED", r);
        r.sendBin = sendBin;
        match = mm;
        break;
      }
      case "spectate": {
        if (match) return;
        const mm = matches.get(String(m.code).toUpperCase());
        if (!mm) return err("NOT_FOUND", "Không tìm thấy phòng");
        mm.spectators.set(id, send);
        mm.spectatorBin.set(id, sendBin);
        match = mm;
        spectating = true;
        mm.broadcastLobby();
        break;
      }
      case "start": void match?.start(id); break;
      case "input": match?.setInput(id, m.i); break;
      case "voteAug": match?.voteAug(id, m.cardId); break;
      case "voteEvent": match?.voteEvent(id, m.option); break;
      case "paidVote": {
        if (!profile.chaosVote.paid) { log(id, profile, "blocked paidVote"); return err("FEATURE_RESTRICTED_REGION", "Không khả dụng tại khu vực của bạn"); }
        void match?.paidVote(id, String(m.signature), m.option, Math.max(1, Math.min(10, m.qty | 0)));
        break;
      }
      case "siwsNonce": {
        if (!profile.wallet.siws) { log(id, profile, "blocked siws"); return err("FEATURE_RESTRICTED_REGION", "Kết nối ví không khả dụng ở chế độ này"); }
        siws = makeNonce();
        send({ t: "siwsNonce", nonce: siws.nonce, message: siwsMessage("{PUBKEY}", siws.nonce, siws.issuedAt) });
        break;
      }
      case "siwsVerify": {
        if (!profile.wallet.siws || !siws) return err("FEATURE_RESTRICTED_REGION", "Không khả dụng");
        const token = verifySiws({ ...m, ...siws });
        siws = null;
        if (!token) return err("SIWS_FAILED", "Chữ ký không hợp lệ");
        log(id, profile, `siws ok ${m.pubkey}`);
        send({ t: "siwsOk", pubkey: m.pubkey, token });
        break;
      }
    }
  };

  ws.on("close", () => {
    clearInterval(rate);
    if (!match) return;
    if (spectating) {
      match.spectators.delete(id);
      match.spectatorBin.delete(id);
      if (match.humans().length === 0 && match.spectators.size === 0) match.destroy();
    } else match.removePlayer(id);
  });
});

http.listen(PORT, () => console.log(`🐾 Bandit Beasts server: http://localhost:${PORT}  (ws: /ws, profile: ${process.env.PROFILE ?? "auto"})`));
