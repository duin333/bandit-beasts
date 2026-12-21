import { consume, hasPaymentNonce, issueNonce, release, MAX_TX_AGE_SEC } from "./storage/paystore.js";
import { grant, mayUse, ownedBy } from "./storage/cosstore.js";
import { flushProgress, flushStats, getProgress, getStats } from "./storage/profstore.js";
import "./env.js"; // phải đứng đầu: nạp .env trước khi module khác đọc process.env
import {requestLobbySkin} from './game/lobby-skin.js';
import {ContactsHub,type ContactSession} from './social/contacts-hub.js';
// Entry: HTTP (profile, API bị chặn theo vùng, phục vụ bản build web) + WebSocket game.
import { createServer, type IncomingMessage } from "node:http";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { randomBytes, randomUUID } from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";
import { DONATE, ELO, ITEM_BY_ID, SEASON_ID, SOLANA_KEYS, itemMaxSupply, keyBuyMemo, marketBuyMemo, isRegion, donateMemo, donateSplit, isDonatePack, isVietnamMap, MAPS, PROFILES, customMapId, SKINS, isFrame, resolveFxSlots, skinMemo, cosUnlock, cosMemo, type C2S, type EquipSkin, type FeatureProfile, type MapId, type ProfileId, type RoomInfo, type S2C, type SkinId } from "@bb/shared";
import { Match } from "./game/match.js";
import { matchesRoomMode, readRoomMode, type RoomMode } from "./game/modes/room-mode.js";
import { modeForTeamFormat } from "@bb/shared";
import { training, trainBots, stopTraining } from "./game/bot-training.js";
import { fanKey, flushFan } from "./storage/fanstore.js";
import { likeCommunityMap, topCommunityMaps } from "./storage/custommaps.js";
import { replayPath, replayPending, sweepReplays } from "./game/replay.js";
import { makeNonce, signToken, siwsMessage, verifySiws, verifyToken } from "./chain/siws.js";
import { executeCreatorWithdraw } from "./chain/payout.js";
import { badgeMetadata, badgeSvg, listOwnedSkins, lootMetadata, markSkinVerified, mintLootItemNft, mintSkin, nftEnabled, skinMetadata, skinSvg, verifySkinOwnership } from "./chain/nft.js";
import { claimQuestKeyOnce, claimStreamDropAtomic, equipLootItem, getEquippedLootVisual, getInventory, getOwnedItem, getStreamDrop, grantAdminInventory, grantKey, lootOwnerKey, markLootMinted, mergeFidToWallet, openCrateAtomic, spinLuckyWheelAtomic } from "./storage/lootstore.js";
import { acceptMarketOffer, cancelMarketListing, cancelMarketOffer, completeFixedBuy, createMarketListing, expireOffers, getListing, getMarketHistory, listActiveMarket, listDueAuctionsOnchain, listDueOffersOnchain, listOffersForWallet, makeMarketOffer, placeAuctionBid, settleExpiredAuctions } from "./storage/marketstore.js";
import { bindReferralOnchain, expireOfferOnchain, marketChainEnabled, registerCreatorOnchain, settleAuctionOnchain, syncMarketCursor, verifyAndIndexMarketTx } from "./chain/market.js";
import { eloKey, flushElo, getElo } from "./storage/elostore.js";
import { verifyDonation, verifyPayment } from "./chain/solana.js";
import { actionsCors, blinkGet, blinkPost, donationIntent, findByIdBytes, forgetDonationIntent, quoteDonation, registerIntent, startDonateWatch, verifyOnchainDonationTx } from "./chain/donatechain.js";
import { handleByteHttp } from "./byte/router.js";
import type { Player } from "./game/match.js";
import { EVENTS } from "@bb/shared";
import { roomStreams, sweepRoomStreams, closeRoomStreams, handoffRoomStreams } from "./stream/rooms.js";
import { bindReferral, creditRevenue, getAffiliate, getCreator, getCreatorData, mergeReferral, registerCreator, updateCreatorPolicy } from "./storage/creatorstore.js";
import { DEFAULT_STREAMER_POLICY } from "@bb/shared";

const PORT = Number(process.env.PORT ?? 2567);
const matches = new Map<string, Match>();
const policyHosts = new WeakMap<Match, string>();
function syncCreatorPolicy(match: Match) {
  const hostWallet = match.hostWallet(), owner = `${match.hostId}:${hostWallet ?? ""}`;
  if (policyHosts.get(match) === owner) return;
  policyHosts.set(match, owner);
  match.crowd.director.setPolicy((hostWallet && getCreator(hostWallet)?.policy) || DEFAULT_STREAMER_POLICY);
  match.broadcast({ t: "streamPolicy", policy: match.crowd.director.policy });
}

/** Chọn profile (mục 18A.3): ENV ép cứng > Geo-IP VN > mặc định hackathon_full */
export function pickProfile(req: IncomingMessage): FeatureProfile {
  const forced = process.env.PROFILE as ProfileId | undefined;
  if (forced && PROFILES[forced]) return PROFILES[forced];
  const country = String(req.headers["cf-ipcountry"] ?? "").toUpperCase();
  if (country === "VN") return PROFILES.vn_demo;
  return PROFILES.hackathon_full;
}

/** IP công khai của client (sau proxy/Cloudflare thì lấy từ header). Cùng IP = "cùng mạng" để hiện phòng private ở tab LAN. */
export function clientIp(req: IncomingMessage): string {
  const xf = String(req.headers["cf-connecting-ip"] ?? req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
  let ip = xf || req.socket.remoteAddress || "";
  ip = ip.replace(/^::ffff:/, "");
  return ip === "::1" ? "127.0.0.1" : ip;
}

const roomInfo = (m: Match): RoomInfo => ({
  code: m.code, name: m.roomName || `Phòng ${m.code}`, host: m.hostName(), map: m.map.id, mode: m.mode,
  gameMode: m.gameMode, teamFormat: m.teamFormat, mapPool: m.mapPool,
  humans: m.humans().length, maxHumans: m.maxHumans, state: m.state === "lobby" ? "lobby" : "playing", locked: m.locked, visibility: m.visibility,
});

/** Chống đoán mật khẩu: sai 5 lần → khoá 30s theo IP */
const badTries = new Map<string, { n: number; until: number }>();
const pwLocked = (ip: string) => (badTries.get(ip)?.until ?? 0) > Date.now();
const pwFail = (ip: string) => { const b = badTries.get(ip) ?? { n: 0, until: 0 }; b.n++; if (b.n >= 5) { b.until = Date.now() + 30_000; b.n = 0; } badTries.set(ip, b); };
const pwOk = (ip: string) => badTries.delete(ip);

const log = (sessionId: string, profile: FeatureProfile, what: string) =>
  console.log(`[audit] ${new Date().toISOString()} session=${sessionId} profile=${profile.profile} ${what}`);

// ---------- HTTP ----------
const WEB_DIST = resolve(import.meta.dirname, "../../web/dist");
const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".woff2": "font/woff2",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg",
};

import { liveList } from "./game/live.js";
const staticCompCache = new Map<string, Buffer>();
const http = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const profile = pickProfile(req);
  const json = (code: number, body: unknown) => {
    res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*" });
    res.end(JSON.stringify(body));
  };
  if (url.pathname.startsWith("/api/byte/")) {
    return await handleByteHttp(req, res, url, matches, newCode, MAX_ROOMS);
  }
  if (url.pathname.startsWith("/api/bot-training")) {
    const local = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "");
    if (!local || req.headers["sec-fetch-site"] === "cross-site") return json(403, { error: "Chỉ huấn luyện trên máy chủ cục bộ" });
    if (req.method === "POST") {
      if (req.headers["content-type"] !== "application/json") return json(415, { error: "Cần application/json" });
      if (url.pathname.endsWith("/stop")) stopTraining();
      else void trainBots();
    }
    return json(200, training);
  }
  if (url.pathname === "/api/live") return json(200, { matches: liveList(matches.values()) });
  if (url.pathname === "/health") {
    let players = 0, spectators = 0;
    for (const m of matches.values()) { players += m.humans().length; spectators += m.spectators.size; }
    const mu = process.memoryUsage();
    return json(200, { ok: !shuttingDown, matches: matches.size, maxRooms: MAX_ROOMS, players, spectators, uptimeSec: Math.round(process.uptime()), rssMB: Math.round(mu.rss / 1048576), heapMB: Math.round(mu.heapUsed / 1048576) });
  }
  if (url.pathname === "/api/telemetry" && req.method === "POST") { // G3: số liệu hiệu năng ẩn danh (người chơi tự bật)
    let size = 0; const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > 1024) { req.destroy(); return; } chunks.push(c); });
    req.on("end", () => {
      try {
        const b = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
        const num = (k: string) => (typeof b[k] === "number" && Number.isFinite(b[k]) ? Math.round(b[k] as number) : 0);
        const rec = { t: Date.now(), fps: num("fps"), worstMs: num("worstMs"), ping: num("ping"), quality: String(b.quality ?? "").slice(0, 8), touch: !!b.touch, w: num("w"), h: num("h"), pr: num("pr"), mapId: String(b.mapId ?? "").slice(0, 24), calls: num("calls") };
        appendTelemetry(rec); json(204, {});
      } catch { json(400, { error: "bad" }); }
    });
    return;
  }
  // Solana Actions (Blinks) cho donate: link dán lên X/Discord, ký ngay trong feed
  if (url.pathname === "/actions.json") { res.writeHead(200, { "content-type": "application/json", ...actionsCors }); return res.end(JSON.stringify({ rules: [{ pathPattern: "/api/actions/**", apiPath: "/api/actions/**" }] })); }
  if (url.pathname === "/api/actions/donate") {
    const act = (code: number, body: unknown) => { res.writeHead(code, { "content-type": "application/json", ...actionsCors }); res.end(JSON.stringify(body)); };
    if (req.method === "OPTIONS") { res.writeHead(204, actionsCors); return res.end(); }
    if (!profile.solana.enabled || !profile.shop.paid) return act(403, { code: "FEATURE_RESTRICTED_REGION", message: "Donate không khả dụng ở chế độ này" });
    const find = (c: string) => matches.get(c);
    const host = req.headers["x-forwarded-host"] ?? req.headers.host ?? "localhost";
    const origin = `${req.headers["x-forwarded-proto"] ?? "http"}://${host}`;
    const code = url.searchParams.get("code") ?? "";
    if (req.method === "GET") { const r = blinkGet(origin, code, find); return act(r.code, r.body); }
    if (req.method === "POST") {
      let size = 0; const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => { size += c.length; if (size > 2048) { req.destroy(); return; } chunks.push(c); });
      req.on("end", () => {
        void (async () => {
          try {
            const b = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { account?: string };
            const r = await blinkPost(code, url.searchParams.get("pack") ?? "", url.searchParams.get("event"), url.searchParams.get("msg"), String(b.account ?? ""), find);
            act(r.code, r.body);
          } catch { act(400, { message: "Yêu cầu không hợp lệ" }); }
        })();
      });
      return;
    }
    return act(405, { message: "Phương thức không hỗ trợ" });
  }
  if (url.pathname === "/api/profile") return json(200, profile);
  if (url.pathname === "/api/custommaps") return json(200, topCommunityMaps(20));
  if (url.pathname === "/api/stream-drop" && req.method === "GET") {
    const dropId = url.searchParams.get("dropId")?.trim() ?? "";
    if (!dropId) return json(400, { code: "BAD_REQUEST", error: "Thiếu dropId" });
    const drop = getStreamDrop(dropId);
    if (!drop) return json(404, { code: "DROP_NOT_FOUND", error: "Stream Drop không tồn tại" });
    return json(200, { drop });
  }
  if (url.pathname === "/api/stream-drop/claim") {
    if (req.method === "OPTIONS") {
      res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" });
      return res.end();
    }
    if (req.method !== "POST") return json(405, { code: "METHOD_NOT_ALLOWED", error: "Chỉ hỗ trợ POST" });
    let size = 0; const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => { size += c.length; if (size > 2048) { req.destroy(); return; } chunks.push(c); });
    req.on("end", () => {
      try {
        const b = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { dropId?: unknown; fid?: unknown; token?: unknown };
        let pubkey: string | null = null;
        if (typeof b.token === "string" && b.token.trim()) {
          pubkey = verifyToken(b.token.trim());
          if (!pubkey) return json(401, { ok: false, code: "SIWS_EXPIRED", error: "Token ví không hợp lệ hoặc đã hết hạn" });
        }
        const fidArg = typeof b.fid === "string" ? b.fid : undefined;
        const owner = lootOwnerKey(pubkey, fidArg);
        if (!owner) return json(400, { ok: false, code: "NO_OWNER", error: "Thiếu fid hoặc token ví hợp lệ" });
        const dropId = String(b.dropId ?? "").trim();
        if (!dropId) return json(400, { ok: false, code: "DROP_NOT_FOUND", error: "Thiếu dropId" });
        const r = claimStreamDropAtomic(owner, dropId);
        if (!r.ok) {
          const status = r.code === "DROP_NOT_FOUND" ? 404 : r.code === "DROP_EXPIRED" ? 410 : 409;
          return json(status, r);
        }
        const mmTarget = r.roomCode ? matches.get(r.roomCode) : undefined;
        if (mmTarget) {
          mmTarget.crowd.syncDropUpdate(r.dropId, r.claimedCount, r.totalSlots);
          mmTarget.broadcast({ t: "streamDropUpdate", dropId: r.dropId, claimedCount: r.claimedCount, totalSlots: r.totalSlots });
        }
        return json(200, r);
      } catch {
        return json(400, { ok: false, code: "BAD_REQUEST", error: "JSON không hợp lệ" });
      }
    });
    return;
  }
  // Replay trận (V4 §3.9): file gzip do server ghi, giữ 48h
  let mr: RegExpMatchArray | null;
  if ((mr = url.pathname.match(/^\/replay\/([\w-]{8,64})$/))) {
    const f = replayPath(mr[1]);
    const pend = replayPending.get(mr[1]);
    if (pend) await pend; // đang nén nền: chờ xong
    if (!f || !existsSync(f)) return json(404, { error: "NOT_FOUND" });
    // đọc hết file vào bộ nhớ rồi mới ghi tiêu đề: content-length luôn khớp dù file đang được ghi đè (Đại tiệc lưu nhiều hiệp)
    let buf: Buffer;
    try { buf = readFileSync(f); } catch { return json(404, { error: "NOT_FOUND" }); }
    res.writeHead(200, { "content-type": "application/octet-stream", "content-length": buf.length, "access-control-allow-origin": "*", "cache-control": "no-store" });
    return res.end(buf);
  }
  // Metadata NFT (Metaplex Core trỏ uri về đây)
  let mm: RegExpMatchArray | null;
  if ((mm = url.pathname.match(/^\/meta\/badge\/([\w-]+)\.json$/))) return json(200, badgeMetadata(mm[1], url.searchParams));
  if ((mm = url.pathname.match(/^\/meta\/skin\/(\w+)\.json$/)) && mm[1] in SKINS) return json(200, skinMetadata(mm[1] as SkinId));
  if ((mm = url.pathname.match(/^\/meta\/loot\/([\w-]+)\.json$/)) && mm[1] in ITEM_BY_ID) return json(200, lootMetadata(mm[1]));
  if (url.pathname === "/meta/badge.svg" || ((mm = url.pathname.match(/^\/meta\/skin\/(\w+)\.svg$/)) && mm[1] in SKINS)) {
    res.writeHead(200, { "content-type": "image/svg+xml", "access-control-allow-origin": "*" });
    return res.end(url.pathname === "/meta/badge.svg" ? badgeSvg() : skinSvg(mm![1] as SkinId));
  }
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
    if (url.pathname === "/index.html") { res.writeHead(301, { location: "/" + url.search }); return res.end(); }
    if (["/editor.html", "/overlay.html", "/train.html"].includes(url.pathname) || url.searchParams.has("viewer") || url.searchParams.has("menuedit")) res.setHeader("X-Robots-Tag", "noindex, nofollow");
    let file = normalize(join(WEB_DIST, url.pathname));
    const missing = !file.startsWith(WEB_DIST) || !existsSync(file) || statSync(file).isDirectory();
    if (missing) {
      // Không trả index.html cho file tĩnh bị thiếu (vd .glb/.png/.js) — tránh Service Worker cache nhầm HTML
      if (url.pathname !== "/") {
        return json(404, { code: "NOT_FOUND" });
      }
      file = join(WEB_DIST, "index.html");
    }
    const ext = extname(file).toLowerCase();
    const isHtml = ext === ".html" || /\/(robots\.txt|sitemap\.xml)$/.test(url.pathname);
    const isHashed = /^\/assets\/[^/]+-[A-Za-z0-9_-]{8}\.(js|css)$/.test(url.pathname);
    const cacheControl = isHtml
      ? "no-cache"
      : isHashed
        ? "public, max-age=31536000, immutable"
        : "public, max-age=86400";
    const compressible = /\.(js|css|html|json|svg|wasm|abin|glb|txt|xml|webmanifest)$/.test(ext);
    const ae = String(req.headers["accept-encoding"] ?? "");
    const enc = compressible && ae.includes("gzip") ? "gzip" : "";
    const cacheKey = `${file}|${enc}`;
    let payload = staticCompCache.get(cacheKey);
    if (!payload) {
      const raw = readFileSync(file);
      payload = enc === "gzip" ? gzipSync(raw, { level: 6 }) : raw;
      if (staticCompCache.size > 240) staticCompCache.clear();
      staticCompCache.set(cacheKey, payload);
    }
    const headers: Record<string, string | number> = {
      "content-type": MIME[ext] ?? "application/octet-stream",
      "cache-control": cacheControl,
      "content-length": payload.length,
    };
    if (enc) {
      headers["content-encoding"] = enc;
      headers["vary"] = "Accept-Encoding";
    }
    res.writeHead(200, headers);
    return res.end(payload);
  }
  json(404, { code: "NOT_FOUND" });
});

// ---------- WebSocket ----------
const TELEMETRY_FILE = process.env.TELEMETRY_FILE ?? resolve(import.meta.dirname, "../data/telemetry.ndjson");
function appendTelemetry(rec: object) {
  try { mkdirSync(dirname(TELEMETRY_FILE), { recursive: true }); if (existsSync(TELEMETRY_FILE) && statSync(TELEMETRY_FILE).size > 5 * 1024 * 1024) return; appendFileSync(TELEMETRY_FILE, JSON.stringify(rec) + "\n"); } catch { /* bỏ qua */ }
}
const wss = new WebSocketServer({ server: http, path: "/ws", maxPayload: Number(process.env.WS_MAX_PAYLOAD) || 64 * 1024 }); // tin client chỉ là JSON nhỏ; vượt thì ngắt
const contactsHub=new ContactsHub();
const contactsSweep=setInterval(()=>contactsHub.reconcile(),1000);contactsSweep.unref();

/** E3: trần số phòng — đo bằng test/load.ts: 40 phòng 8 thú ≈ 12.8 ms/16.7 ms mỗi tick trên 1 lõi → đặt 40 */
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 40;
const newCode = () => {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  do c = Array.from({ length: 6 }, () => A[Math.floor(Math.random() * A.length)]).join("");
  while (matches.has(c));
  return c;
};

/** N6: broadcast gửi CÙNG một object cho nhiều người → stringify một lần (WeakMap theo object) */
const jsonCache = new WeakMap<object, string>();
const jsonOnce = (m: S2C): string => { let s = jsonCache.get(m); if (s === undefined) { s = JSON.stringify(m); jsonCache.set(m, s); } return s; };

const ipConns = new Map<string, number>();
const MAX_CONN_PER_IP = Number(process.env.MAX_CONN_PER_IP) || 24;
const walletSends = new Map<string, Set<(m: S2C) => void>>();
const marketWatchers = new Set<(m: S2C) => void>();
function addWalletSend(w: string, fn: (m: S2C) => void) {
  let set = walletSends.get(w);
  if (!set) { set = new Set(); walletSends.set(w, set); }
  set.add(fn);
}
function removeWalletSend(w: string | null, fn: (m: S2C) => void) {
  if (!w) return;
  const set = walletSends.get(w);
  if (!set) return;
  set.delete(fn);
  if (set.size === 0) walletSends.delete(w);
}
function pushWalletInv(w: string | null | undefined) {
  if (!w) return;
  const set = walletSends.get(w);
  if (!set || set.size === 0) return;
  const invMsg: S2C = { t: "invState", ...getInventory(`w:${w}`) };
  const offersMsg: S2C = { t: "marketOffers", offers: listOffersForWallet(w) };
  for (const fn of set) { fn(invMsg); fn(offersMsg); }
}
function broadcastMarketState() {
  if (marketWatchers.size === 0) return;
  const msg: S2C = { t: "marketState", listings: listActiveMarket() };
  for (const fn of marketWatchers) fn(msg);
}
wss.on("connection", (ws: WebSocket, req) => {
  let id = randomUUID().slice(0, 8);
  const ip = clientIp(req);
  if ((ipConns.get(ip) ?? 0) >= MAX_CONN_PER_IP) { ws.close(1013, "TOO_MANY_CONNECTIONS"); return; }
  ipConns.set(ip, (ipConns.get(ip) ?? 0) + 1);
  ws.on("close", () => { const n = (ipConns.get(ip) ?? 1) - 1; if (n <= 0) ipConns.delete(ip); else ipConns.set(ip, n); });
  const profile = pickProfile(req);
  let roomCode: string | null = null;
  let spectating = false;
  let jsonOnly = false;
  let connFid: string | undefined; // mã ẩn danh của trình duyệt (Điểm Fan, Elo ẩn)
  let overlayOf: Match | null = null; // kết nối này là trang overlay OBS của phòng nào
  /** Phòng hiện tại của kết nối này (luôn tra lại theo mã để theo kịp trận kế tiếp trong phòng) */
  const cur = (): Match | null => {
    const mm = roomCode ? matches.get(roomCode) ?? null : null;
    if (mm && (mm.players.has(id) || mm.spectators.has(id))) return mm;
    roomCode = null;
    return null;
  };
  let siws: { nonce: string; issuedAt: number } | null = null;
  let wallet: string | null = null; // pubkey đã xác thực bằng SIWS
  let adminMode = false; // chế độ ?admin test: bỏ qua kiểm tra sở hữu skin/frame/fx & cấp full kho đồ
  let pendingSkin: EquipSkin | undefined; // nhớ skin nếu client vào phòng trước khi SIWS/admin hoàn tất
  let skinRevision=0;
  const applySkin = (p: Player, mm: Match, skin?: EquipSkin) => {
    if (!skin || !Object.hasOwn(SKINS,skin.id)) return;
    const revision=++skinRevision,owner=wallet;
    if (adminMode) {
      p.skin = skin.id;
      pendingSkin = undefined;
      mm.broadcastLobby();
    } else if (skin.asset === "admin-test") {
      // Chờ adminGrant hoàn tất (tránh race khi create/practice gửi trước hoặc đồng thời với adminGrant)
      pendingSkin = skin;
    } else if (wallet && profile.solana.enabled) {
      pendingSkin = undefined;
      void verifySkinOwnership(wallet, skin.asset, skin.id).then((ok) => {
        if(revision!==skinRevision||wallet!==owner||cur()!==mm||mm.players.get(id)!==p)return;
        if (ok) { p.skin = skin.id; mm.broadcastLobby(); }
        else {
          console.warn(`[skin] verify failed wallet=${wallet} skin=${skin.id} asset=${skin.asset}`);
          send({ t: "toast", msg: "Không xác minh được skin NFT trong ví", kind: "warn" });
        }
      });
    } else {
      pendingSkin = skin;
    }
  };
  /** Gắn ví + skin cho người chơi; skin chỉ nhận khi đọc chain thấy ví thật sự sở hữu asset */
  const attach = (p: Player, mm: Match, skin?: EquipSkin, cos?: { frame?: unknown; fx?: unknown; fxSlots?: unknown; avatar?: unknown }) => {
    jsonOnly = false;
    p.sendBin = sendBin;
    { const rk = eloKey(wallet ?? undefined, connFid); if (rk) mm.ratingKeys.set(p.id, rk); }
    p.resumeToken = randomBytes(12).toString("hex");
    send({ t: "resumeToken", code: mm.code, token: p.resumeToken });
    if (cos) { // X2: vật phẩm bán bằng SOL chỉ dùng được khi ví đã mua (server xác minh); còn lại chỉ cần id hợp lệ
      p.frame = isFrame(cos.frame) && (adminMode || mayUse(wallet ?? undefined, "frame", cos.frame)) ? cos.frame : undefined;
      p.fxSlots = resolveFxSlots(cos.fxSlots, cos.fx, id => adminMode || mayUse(wallet ?? undefined, "fx", id));
      p.fx = Object.values(p.fxSlots)[0];
      p.avatar = typeof cos.avatar === "string" && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]{16,24000}$/.test(cos.avatar) ? cos.avatar : undefined;
    }
    if (wallet) p.wallet = wallet;
    if (!mm.byteMode) syncCreatorPolicy(mm);
    {
      const owner = lootOwnerKey(wallet, connFid);
      p.equippedItem = owner ? getEquippedLootVisual(owner) : undefined;
    }
    applySkin(p, mm, skin);
  };
  let msgCount = 0;
  const rate = setInterval(() => (msgCount = 0), 1000);
  // Heartbeat WS mỗi 10s: tự đóng kết nối chết (F5 / rớt mạng qua proxy) để không kẹt bóng ma trong phòng chờ
  let wsAlive = true;
  ws.on("pong", () => { wsAlive = true; });
  const hb = setInterval(() => {
    if (!wsAlive) { ws.terminate(); return; }
    wsAlive = false;
    try { ws.ping(); } catch { ws.terminate(); }
  }, 10000);
  // NET_LAG_MS=150: giả lập ping (mỗi chiều một nửa) để test client prediction / nội suy
  const half = Number(process.env.NET_LAG_MS ?? 0) / 2;
  const later = (fn: () => void) => (half > 0 ? setTimeout(fn, half) : fn());
  const send = (m: S2C) => { const s = jsonOnce(m); later(() => ws.readyState === ws.OPEN && ws.send(s)); };
  const sendBin = (b: Uint8Array) => { if (!jsonOnly) later(() => ws.readyState === ws.OPEN && ws.send(b)); };
  const err = (code: string, msg: string) => send({ t: "error", code, msg });
  const contactSession:ContactSession={id:()=>id,wallet:()=>wallet,room:()=>{const mm=cur(),player=mm?.players.get(id);return mm&&!spectating&&player&&!player.bot&&player.send===send?mm.code:null;},send};
  contactsHub.register(contactSession);
  marketWatchers.add(send);
  const creatorDashboard = () => {
    if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví (SIWS) trước");
    const data = getCreatorData(wallet); if (!data) return err("CREATOR_NOT_REGISTERED", "Chưa đăng ký Creator");
    let origin = "http://localhost:5173";
    try { const url = new URL(process.env.PUBLIC_URL ?? String(req.headers.origin ?? `http://${req.headers.host}`)); if (["http:", "https:"].includes(url.protocol)) origin = url.origin; } catch { /* local fallback */ }
    const shareUrl = new URL("/", origin); shareUrl.searchParams.set("ref", data.code);
    const mm = cur(); let overlayUrl = "";
    if (mm && mm.hostId === id && mm.hostWallet() === wallet && !spectating) {
      const url = new URL("/overlay.html", origin); url.searchParams.set("code", mm.code); url.searchParams.set("key", mm.overlayKey); overlayUrl = url.href;
    }
    send({ t: "creatorDashboard", code: data.code, shareUrl: shareUrl.href, overlayUrl, balanceLamports: data.balanceLamports,
      totalDonateLamports: data.totalDonateLamports, totalAffiliateLamports: data.totalAffiliateLamports,
      activeReferrals: data.activeReferrals, topDonors: [], policy: data.policy });
  };
  log(id, profile, "connect");
  send({ t: "welcome", id, profile, treasury: profile.solana.enabled ? process.env.TREASURY_PUBKEY ?? null : null, explorerCluster: process.env.SOLANA_CLUSTER ?? "devnet" });

  ws.on("error", (e) => { console.warn("[ws] lỗi socket:", (e as Error).message); }); // tin quá lớn/giao thức sai chỉ ngắt kết nối đó, không làm sập server
  ws.on("message", (raw) => later(() => onMessage(raw)));
  const onMessage = (raw: unknown) => {
    if (++msgCount > 400) return; // rate-limit
    let m: C2S;
    try { m = JSON.parse(String(raw)); } catch { return; }
    if (!m || typeof m !== "object") return;
    if(contactsHub.handle(contactSession,m))return;
    { const f = (m as { fid?: unknown }).fid; if (typeof f === "string" && /^[\w-]{8,64}$/.test(f)) connFid = f; }
    let requested: RoomMode | undefined;
    if (m.t === "create" || m.t === "quick" || m.t === "practice" || m.t === "join") {
      if (m.gameMode !== undefined || m.teamFormat !== undefined || m.mapPool !== undefined) {
        const selected = m.t === "create" ? m.mapPool ?? m.room?.maps ?? (m.map ? [m.map] : undefined) : m.mapPool;
        const parsed = readRoomMode(m.gameMode === undefined ? "classic" : m.gameMode, m.teamFormat, selected);
        if (!parsed || (m.t === "create" && m.map !== undefined && !parsed.mapPool.includes(m.map))) {
          return err("BAD_MODE", "Chế độ, đội hoặc bản đồ không hợp lệ");
        }
        requested = parsed;
      }
    }
    switch (m.t) {
      case "create": {
        if (cur()) return;
        if (!requested && isVietnamMap(m.map)) return err("BAD_MODE", "Chế độ, đội hoặc bản đồ không hợp lệ");
        if (matches.size >= MAX_ROOMS) return err("SERVER_FULL", "Máy chủ đang đầy, thử lại sau ít phút");
        const name = String(m.name ?? "").trim().slice(0, 16);
        if (name.length < 2) return err("BAD_NAME", "Tên cần 2–16 ký tự");
        const vis = m.room?.visibility === "private" ? "private" : "public";
        const pw = typeof m.room?.password === "string" ? m.room.password : undefined;
        if (vis === "private" && (!pw || pw.length < 4 || pw.length > 20)) return err("BAD_PASSWORD", "Phòng private cần mật khẩu 4–20 ký tự");
        const code = newCode();
        const mm = new Match(code, requested ? modeForTeamFormat(requested.teamFormat) : m.mode === "duo" ? "duo" : "squad", id, m.bots !== false, profile, () => { if (matches.get(code) === mm) matches.delete(code); }, m.map ?? requested?.mapPool[0], requested);
        mm.roomName = String(m.room?.name ?? `Phòng của ${name}`).replace(/[<>]/g, "").trim().slice(0, 24) || `Phòng ${code}`;
        mm.visibility = vis;
        if (vis === "private") mm.setPassword(pw);
        if (!requested && Array.isArray(m.room?.maps)) mm.setRoom(id, { maps: m.room!.maps });
        mm.night = !!m.room?.night;
        { const d = m.room?.durationSec; if (typeof d === "number" && (d === 0 || (d >= 120 && d <= 3600))) mm.matchSec = Math.round(d); }
        mm.ipKey = ip;
        mm.onRematch = (map) => rematch(mm, map);
        const r = mm.addPlayer(id, name, m.animal, false, send);
        if (typeof r === "string") return err("JOIN_FAILED", r);
        matches.set(code, mm);
        roomCode = code;
        attach(r, mm, m.skin, m);
        mm.broadcastLobby();
        break;
      }
      case "quick": { // T2/T6: vào nhanh — ghép phòng công khai đang chờ (đông người nhất trước), không có thì dựng phòng có bot và tự bắt đầu
        if (cur()) return;
        const name = String(m.name ?? "").trim().slice(0, 16);
        if (name.length < 2) return err("BAD_NAME", "Tên cần 2–16 ký tự");
        const region = isRegion(m.region) ? m.region : "other", rkey = eloKey(wallet ?? undefined, connFid), myElo = getElo(rkey);
        // T6: ưu tiên cùng vùng + cùng trình (Elo ±200) → cùng vùng → vùng khác chỉ khi phòng đã có ≥ 2 người; trong mỗi nhóm đông người nhất trước
        const tier = (r: Match) => (r.region === region ? (Math.abs(r.avgElo() - myElo) <= ELO.closeBand ? 0 : 1) : r.humans().length >= 2 ? 2 : 9);
        const cands = [...matches.values()].filter((r) => r.state === "lobby" && r.visibility === "public" && !r.locked && !r.party && !r.practice && !r.byteMode && matchesRoomMode(r.roomMode, requested) && (!requested || requested.mapPool.includes(r.map.id)) && r.humans().length > 0 && tier(r) < 9)
          .sort((a, b) => tier(a) - tier(b) || b.humans().length - a.humans().length);
        for (const mm of cands) {
          const r = mm.addPlayer(id, name, m.animal, false, send);
          if (typeof r === "string") continue; // đầy → thử phòng khác
          roomCode = mm.code;
          attach(r, mm, m.skin, m);
          return;
        }
        if (matches.size >= MAX_ROOMS) return err("SERVER_FULL", "Máy chủ đang đầy, thử lại sau ít phút");
        const code = newCode();
        const mm = new Match(code, requested ? modeForTeamFormat(requested.teamFormat) : "squad", id, true, profile, () => { if (matches.get(code) === mm) matches.delete(code); }, requested?.mapPool[0], requested);
        mm.roomName = `Phòng của ${name}`; mm.visibility = "public"; mm.ipKey = ip; mm.quickAuto = true; mm.region = region;
        mm.onRematch = (map) => rematch(mm, map);
        const r = mm.addPlayer(id, name, m.animal, false, send);
        if (typeof r === "string") return err("JOIN_FAILED", r);
        matches.set(code, mm);
        roomCode = code;
        attach(r, mm, m.skin, m);
        mm.broadcastLobby();
        setTimeout(() => { if (matches.get(code) === mm && mm.state === "lobby" && mm.humans().length > 0) void mm.start(mm.hostId); }, 4000); // 4 giây chờ người khác ghép vào rồi bot lấp chỗ
        break;
      }
      case "practice": {
        if (cur()) return;
        const name = String(m.name ?? "").trim().slice(0, 16);
        if (name.length < 2) return err("BAD_NAME", "Tên cần 2–16 ký tự");
        if (matches.size >= MAX_ROOMS) return err("SERVER_FULL", "Máy chủ đang đầy, thử lại sau ít phút");
        const code = newCode();
        const mm = new Match(code, "squad", id, true, profile, () => { if (matches.get(code) === mm) matches.delete(code); });
        mm.roomName = "Sân luyện tập"; mm.visibility = "private"; mm.matchSec = 0; mm.practice = true; mm.ipKey = ip;
        mm.onRematch = (map) => rematch(mm, map);
        const r = mm.addPlayer(id, name, m.animal, false, send);
        if (typeof r === "string") return err("JOIN_FAILED", r);
        matches.set(code, mm);
        roomCode = code;
        attach(r, mm, m.skin, m);
        mm.broadcastLobby();
        setTimeout(() => { if (matches.get(code) === mm && mm.state === "lobby") void mm.start(mm.hostId); }, 600);
        break;
      }
      case "join": {
        if (cur()) return;
        const mm = matches.get(String(m.code).toUpperCase());
        if (!mm || mm.practice) return err("NOT_FOUND", "Không tìm thấy phòng");
        if (requested && (!matchesRoomMode(mm.roomMode, requested) || !requested.mapPool.includes(mm.map.id))) return err("BAD_MODE", "Phòng không khớp lựa chọn");
        if (mm.locked) {
          if (pwLocked(ip)) return err("PW_LOCKED", "Nhập sai nhiều lần, thử lại sau 30 giây");
          if (!mm.checkPassword(m.password)) { pwFail(ip); return err("BAD_PASSWORD", "Sai mật khẩu"); }
          pwOk(ip);
        }
        const name = String(m.name ?? "").trim().slice(0, 16);
        if (name.length < 2) return err("BAD_NAME", "Tên cần 2–16 ký tự");
        const r = mm.addPlayer(id, name, m.animal, false, send);
        if (typeof r === "string") return err("JOIN_FAILED", r);
        roomCode = mm.code;
        attach(r, mm, m.skin, m);
        break;
      }
      case "resume": {
        if (cur()) return;
        const mm = matches.get(String(m.code).toUpperCase());
        const pl = mm?.resumePlayer(String(m.token), send, sendBin);
        if (!mm || !pl) return err("RESUME_FAILED", "Không vào lại được trận");
        id = pl.id;
        roomCode = mm.code;
        spectating = false;
        send({ t: "resumed", id });
        mm.resync(pl);
        break;
      }
      case "spectate": {
        if (cur()) return;
        const mm = matches.get(String(m.code).toUpperCase());
        if (!mm) return err("NOT_FOUND", "Không tìm thấy phòng");
        if (mm.state === "ended") return err("MATCH_ENDED", "Trận đấu đã kết thúc");
        if (mm.visibility === "private" && !mm.byteMode && mm.ipKey !== ip) return err("PRIVATE", "Phòng private: chỉ xem được khi cùng mạng");
        jsonOnly = m.remote === true;
        mm.spectators.set(id, send);
        mm.spectatorBin.set(id, sendBin);
        roomCode = mm.code;
        spectating = true;
        mm.crowd.join(id, fanKey(wallet ?? undefined, typeof m.fid === "string" ? m.fid : undefined, id), send);
        mm.broadcastLobby();
        mm.sendStartTo(send); // vào xem giữa trận: nhận thông tin trận đang chơi
        break;
      }
      case "listLive": send({ t: "live", matches: liveList(matches.values(), ip) }); break;
      case "listRooms": {
        const all = [...matches.values()].filter((r) => !r.byteMode);
        send({
          t: "rooms",
          public: all.filter((r) => r.visibility === "public" && r.state !== "ended").map(roomInfo),
          lan: all.filter((r) => r.ipKey === ip && r.state !== "ended").map(roomInfo),
        });
        break;
      }
      case "setRoom": {
        const mm = cur();
        if (!mm || !m.patch || typeof m.patch !== "object") return;
        const patch = { ...m.patch };
        if (patch.map !== undefined && !Object.hasOwn(MAPS, patch.map)) return err("ROOM_DENIED", "Bản đồ không hợp lệ");
        const e = mm.setRoom(id, patch);
        if (e) err("ROOM_DENIED", e);
        break;
      }
      case "kick": if (!cur()?.kick(id, String(m.playerId))) break; break;
      case "setTeam": cur()?.setTeam(id, String(m.playerId), m.team | 0); break;
      case "ready": cur()?.setReady(id, !!m.on); break;
      case "practiceLook": cur()?.practiceLook(id, m.animal, m.skin, m.reset); break;
      case "pickAnimal": cur()?.pickAnimal(id, m.animal); break;
      case 'pickSkin': {
        const mm=cur(),player=mm?.players.get(id);
        if(!mm||!player||spectating||mm.state!=='lobby'||!mm.allow(id+'skin',6,5000))break;
        const revision=++skinRevision,owner=wallet;pendingSkin=undefined;
        void requestLobbySkin(m.skin,{
          admin:adminMode,
          isCurrent:()=>skinRevision===revision&&wallet===owner&&cur()===mm&&mm.state==='lobby'&&mm.players.get(id)===player,
          verify:skin=>owner&&profile.solana.enabled?verifySkinOwnership(owner,skin.asset,skin.id):Promise.resolve(false),
          apply:skin=>{player.skin=skin;mm.broadcastLobby();},
        }).then(status=>{if(status==='denied'||status==='invalid')send({t:'toast',msg:'Không xác minh được skin NFT trong ví',kind:'warn'});});
        break;
      }

      case "likeMap": { const mm = cur(); if (mm?.customSpec && m.id === customMapId(mm.customSpec) && mm.allow(id + "L", 3, 10000)) { const n = likeCommunityMap(m.id, wallet ?? ip); if (n >= 0) send({ t: "toast", msg: "👍 Đã bình chọn bản đồ!", kind: "good" }); } break; }
      case "leaveRoom": leave(); break;
      case "start": {
        const mm = cur();
        if (!mm) break;
        if (mm.hostId === id && mm.unreadyHumans().length > 0) {
          err("NOT_READY", "Chờ tất cả người chơi bấm Sẵn sàng trước khi bắt đầu!");
          break;
        }
        void mm.start(id);
        break;
      }
      case "startMapVote": {
        const e = cur()?.startMapVote(id);
        if (e) err("NOT_READY", e);
        break;
      }
      case "voteMap": cur()?.voteMap(id, m.map); break;
      case "input": cur()?.setInput(id, m.i); break;
      case "inputs": { const mm = cur(); if (mm && Array.isArray(m.l)) for (const st of m.l.slice(-12)) mm.setInput(id, st); break; }
      case "chat": cur()?.chat(id, m.text); break;
      case "emote": cur()?.emote(id, m.id); break;
      case "ping": cur()?.ping(id, m.k, m.p); break;
      case "qc": cur()?.quickChat(id, m.code); break;
      case "voteAug": cur()?.voteAug(id, m.cardId); break;
      case "cheer": { const mm = cur(); if (mm && spectating) mm.crowd.cheer(id, Number(m.team)); break; }
      case "predict": { const mm = cur(); if (mm && spectating && mm.allow(id + "P", 8, 5000)) mm.crowd.predict(id, String(m.qid), Number(m.option), Number(m.points)); break; }
      case "specChaos": {
        const mm = cur();
        if (!mm || !spectating) return err("NOT_SPECTATOR", "Chỉ khán giả mới dùng được Phá Sân");
        if (!mm.allow(id + "SC", 4, 5000)) return;
        const e = mm.crowd.triggerFreeChaos(id, m.kind, m.event);
        if (e) err("CHAOS_DENIED", e);
        break;
      }
      case "donate": {
        const mm = cur();
        if (!mm || !spectating) return err("NOT_SPECTATOR", "Chỉ khán giả mới donate được (người chơi không được, chống pay-to-win)");
        if (!profile.shop.paid || !profile.solana.enabled) { log(id, profile, "blocked donate"); return err("FEATURE_RESTRICTED_REGION", "Donate không khả dụng ở chế độ này"); }
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví (SIWS) trước");
        if (!isDonatePack(m.pack)) return err("BAD_PACK", "Gói không hợp lệ");
        const sig = String(m.signature), nonce = String(m.nonce), pack = m.pack, donor = wallet;
        const intent = donationIntent(nonce, donor, mm, pack);
        const deny = intent?.reserved ? null : mm.crowd.donateCheck(pack, donor);
        if (deny) return err("DONATE_DENIED", deny);
        if (!process.env.TREASURY_PUBKEY) return err("SHOP_OFF", "Server chưa cấu hình kho bạc (TREASURY_PUBKEY)");
        if (!mm.allow(id + "D", 3, 10000)) return;
        if (m.onchain) {
          void verifyOnchainDonationTx(sig, findByIdBytes(matches)).then((why) => {
            if (why && !why.includes("đã dùng")) err("PAYMENT_NOT_FOUND", `Không xác minh được giao dịch: ${why}`);
          });
          break;
        }
        const total = DONATE.packs[pack].lamports, hw = mm.hostWallet(), sp = donateSplit(total, mm.donate.pct, !!hw && hw !== donor);
        if (!consume(donor, nonce, sig)) return err("PAYMENT_REPLAY", "Nonce/chữ ký không hợp lệ hoặc đã dùng — hãy thanh toán lại");
        void (async () => {
          const ok = await verifyDonation({ signature: sig, memo: donateMemo(mm.id, pack, nonce), from: donor, host: sp.host > 0 ? hw : null, hostLamports: sp.host, treasuryLamports: sp.treasury, maxAgeSec: MAX_TX_AGE_SEC });
          if (!ok) { release(nonce, sig, donor); return err("PAYMENT_NOT_FOUND", "Không thấy giao dịch donate hợp lệ"); }
          log(id, profile, `donate ${pack} ${total} → ${donor} room=${mm.code}`);
          forgetDonationIntent(nonce);
          mm.crowd.applyDonation(id, donor, pack, intent?.reserved ? intent.msg : typeof m.msg === "string" ? m.msg : undefined,
            intent?.reserved ? intent.event : m.event, sig, intent?.reserved ? nonce : undefined);
        })();
        break;
      }
      case "streamConnect":
      case "streamDisconnect": {
        const mm = cur();
        if (!mm || spectating || mm.hostId !== id || mm.byteMode || mm.state === "ended") return err("STREAM_DENIED", "Chỉ chủ phòng được thử tương tác stream");
        if (m.platform !== "tiktok" && m.platform !== "twitch") return err("STREAM_INVALID", "Sự kiện không hợp lệ");
        if (!mm.allow(id + ":stream-connect", 4, 10000)) return err("STREAM_RATE", "Hãy chờ trước khi thử tiếp");
        const session = roomStreams(mm);
        if (m.t === "streamDisconnect") void session.disconnect(m.platform);
        else if (typeof m.handle !== "string" || m.handle.length > 32) return err("STREAM_INVALID", "Sự kiện không hợp lệ");
        else void session.connect(m.platform, m.handle).catch(() => err("STREAM_INVALID", "Sự kiện không hợp lệ"));
        break;
      }
      case "streamGetStatus": { const mm = cur(); if (mm) roomStreams(mm).replay(send); break; }
      case "streamOpenVote": {
        const mm = cur();
        if (!mm || spectating || mm.hostId !== id || mm.byteMode) return err("STREAM_DENIED", "Chỉ chủ phòng được thử tương tác stream");
        if (!mm.allow(id + ":stream-vote", 3, 10000)) return err("STREAM_RATE", "Hãy chờ trước khi thử tiếp");
        if (!roomStreams(mm).openVote()) return err("STREAM_VOTE_UNAVAILABLE", "Chưa thể mở vote chat");
        break;
      }
      case "creatorRegisterCode": {
        if (!wallet || !profile.wallet.siws) return err("NEED_WALLET", "Hãy kết nối ví (SIWS) trước");
        try {
          const creator = registerCreator(wallet, String(m.code ?? ""));
          if (marketChainEnabled() && profile.solana.enabled) void registerCreatorOnchain(wallet, creator.code);
          const mm = cur();
          if (mm && mm.hostId === id && !mm.byteMode) { mm.crowd.director.setPolicy(creator.policy); mm.broadcast({ t: "streamPolicy", policy: creator.policy }); }
          creatorDashboard();
        }
        catch (e) {
          const msg = (e as Error).message;
          if (/3–16|3-16/.test(msg)) err("INVALID_CODE", "Mã Creator cần 3–16 ký tự A-Z, 0-9 hoặc _");
          else if (/đã được dùng/i.test(msg)) err("CODE_TAKEN", "Mã Creator đã được dùng");
          else err("CREATOR_INVALID", "Không thể đổi mã Creator đã đăng ký");
        }
        break;
      }
      case "creatorGetDashboard": { creatorDashboard(); break; }
      case "creatorWithdraw": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví (SIWS) trước khi rút SOL");
        void executeCreatorWithdraw(wallet, Number(m.amountLamports), m.withdrawId)
          .then((res) => {
            send({ t: "creatorWithdrawn", amountLamports: res.amountLamports, txSig: res.txSig, explorerUrl: res.explorerUrl, balanceLamports: res.balanceLamports });
            creatorDashboard();
          })
          .catch((e) => err("CREATOR_WITHDRAW_FAILED", (e as Error).message));
        break;
      }
      case "creatorBindRef": {
        const owner = lootOwnerKey(wallet, connFid); if (!owner) return err("NO_OWNER", "Không xác định được tài khoản");
        if (typeof m.code !== "string" || !bindReferral(owner, m.code, Date.now(), m.renew === true)) return err("CREATOR_REF_INVALID", "Mã giới thiệu không hợp lệ hoặc là mã của bạn");
        if (wallet && owner === `w:${wallet}` && marketChainEnabled() && profile.solana.enabled) {
          const aff = getAffiliate(owner, wallet);
          if (aff) void bindReferralOnchain(wallet, aff.wallet, aff.code);
        }
        send({ t: "creatorRefBound", code: m.code.trim().toUpperCase() }); break;
      }
      case "creatorUpdatePolicy": {
        const mm = cur();
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví (SIWS) trước");
        if (!mm || spectating || mm.hostId !== id || mm.hostWallet() !== wallet || mm.byteMode) return err("CREATOR_DENIED", "Chỉ chủ phòng được chỉnh chính sách stream");
        if (!m.policy || typeof m.policy !== "object" || Array.isArray(m.policy)) return err("CREATOR_INVALID", "Chính sách không hợp lệ");
        try {
          const policy = updateCreatorPolicy(wallet, m.policy); mm.crowd.director.setPolicy(policy);
          mm.broadcast({ t: "streamPolicy", policy }); creatorDashboard();
        } catch (e) { err("CREATOR_INVALID", (e as Error).message); }
        break;
      }
      case "streamTestTrigger": {
        const mm = cur();
        if (!mm || spectating || mm.hostId !== id || mm.byteMode || process.env.ENABLE_STREAM_SIMULATOR === "0") return err("STREAM_DENIED", "Chỉ chủ phòng được thử tương tác stream");
        if (!mm.allow(id + ":stream-sim", 60, 5000)) return err("STREAM_RATE", "Hãy chờ trước khi thử tiếp");
        if (m.preferredEvent && !Object.hasOwn(EVENTS, m.preferredEvent)) return err("STREAM_INVALID", "Sự kiện không hợp lệ");
        const accepted = mm.crowd.director.enqueue({
          eventId: `sim:${String(m.eventId ?? randomUUID()).slice(0, 100)}`, platform: m.platform,
          action: m.action, preferredEvent: m.preferredEvent, senderName: m.senderName,
          rawLabel: m.rawLabel, message: m.message, valueUsdEst: m.valueUsdEst, simulated: true,
        });
        if (!accepted) return err("STREAM_REJECTED", "Hàng đợi đầy, sự kiện trùng hoặc dữ liệu không hợp lệ");
        break;
      }
      case "hostCmd": {
        const mm = cur();
        if (!mm || spectating || mm.hostId !== id) return;
        if (m.cmd === "pauseDonate" || m.cmd === "resumeDonate") { mm.donate.paused = m.cmd === "pauseDonate"; mm.crowd.pushDonateCfg(); mm.toastAll(mm.donate.paused ? "Chủ phòng tạm dừng nhận donate" : "Chủ phòng mở lại donate"); }
        else if (m.cmd === "cancelPredict") { mm.crowd.cancelAll(); mm.toastAll("Chủ phòng huỷ các dự đoán (hoàn điểm)"); }
        else if (m.cmd === "overlayLink") send({ t: "overlayKey", code: mm.code, key: mm.overlayKey });
        break;
      }
      case "overlaySub": {
        const mm = matches.get(String(m.code).toUpperCase());
        if (!mm || typeof m.key !== "string" || m.key !== mm.overlayKey) return err("OVERLAY_DENIED", "Sai mã phòng hoặc khoá overlay");
        if (overlayOf) overlayOf.overlays.delete(id);
        overlayOf = mm; mm.overlays.set(id, send); mm.crowd.joinOverlay(send);
        roomStreams(mm).replay(send);
        break;
      }
      case "donateIntent": {
        const mm = cur();
        if (!mm || !spectating || !wallet || !isDonatePack(m.pack)) return;
        if (typeof m.nonce !== "string" || !hasPaymentNonce(wallet, m.nonce)) return;
        const deny = mm.crowd.donateCheck(m.pack, wallet);
        if (deny) return err("DONATE_DENIED", deny);
        registerIntent(String(m.nonce), { id, msg: typeof m.msg === "string" ? m.msg.slice(0, DONATE.msgMax) : undefined, event: m.event, wallet, matchId: mm.id, pack: m.pack });
        break;
      }
      case "donateQuote": {
        if (typeof m.requestId !== "string" || m.requestId.length > 64) return;
        const reply = (nonce: string | null, error?: string) => send({ t: "donateQuote", requestId: m.requestId, nonce, error });
        const mm = cur();
        if (!mm || !spectating || !wallet || !isDonatePack(m.pack)) return reply(null, "Chỉ khán giả đã kết nối ví mới có thể donate");
        if (m.matchId !== mm.id) return reply(null, "Trận đã thay đổi");
        if (!profile.shop.paid || !profile.solana.enabled || !process.env.TREASURY_PUBKEY) return reply(null, "Donate không khả dụng");
        if (!mm.allow(id + ":donate-quote", 3, 10000)) return reply(null, "Hãy chờ trước khi thử lại");
        const quote = quoteDonation(mm, m.pack, wallet, { id, msg: typeof m.msg === "string" ? m.msg.slice(0, DONATE.msgMax) : undefined, event: m.event });
        reply(quote.nonce ?? null, quote.denied);
        break;
      }
      case "donateQuoteCancel": {
        const mm = cur();
        if (!mm || !wallet || typeof m.nonce !== "string" || !isDonatePack(m.pack) || !hasPaymentNonce(wallet, m.nonce)) return;
        if (donationIntent(m.nonce, wallet, mm, m.pack)?.reserved) {
          mm.crowd.director.releaseDonation(m.nonce);
          forgetDonationIntent(m.nonce);
        }
        break;
      }
      case "specAct": { const mm = cur(); if (mm && spectating) mm.crowd.act(id); break; }
      case "voteEvent": cur()?.voteEvent(id, m.option); break;
      case "paidVote": {
        if (!profile.chaosVote.paid) { log(id, profile, "blocked paidVote"); return err("FEATURE_RESTRICTED_REGION", "Không khả dụng tại khu vực của bạn"); }
        void cur()?.paidVote(id, String(m.signature), m.option, Math.max(1, Math.min(10, m.qty | 0)));
        break;
      }
      case "siwsNonce": {
        if (!profile.wallet.siws) { log(id, profile, "blocked siws"); return err("FEATURE_RESTRICTED_REGION", "Kết nối ví không khả dụng ở chế độ này"); }
        siws = makeNonce();
        send({ t: "siwsNonce", nonce: siws.nonce, message: siwsMessage("{PUBKEY}", siws.nonce, siws.issuedAt) });
        break;
      }
      case "siwsLogout": {
        removeWalletSend(wallet,send);wallet=null;skinRevision++;pendingSkin=undefined;
        const mm=cur(),me=mm?.players.get(id);if(me){me.wallet=undefined;mm?.broadcastLobby();}
        contactsHub.identityChanged(contactSession);break;
      }
      case "siwsVerify": {
        if (!profile.wallet.siws || !siws) return err("FEATURE_RESTRICTED_REGION", "Không khả dụng");
        const token = verifySiws({ ...m, ...siws });
        siws = null;
        if (!token) return err("SIWS_FAILED", "Chữ ký không hợp lệ");
        log(id, profile, `siws ok ${m.pubkey}`);
        if (wallet && wallet !== m.pubkey) removeWalletSend(wallet, send);
        wallet = m.pubkey;
        contactsHub.identityChanged(contactSession);
        addWalletSend(wallet, send);
        const fid = typeof m.fid === "string" && /^[\w-]{8,64}$/.test(m.fid) ? m.fid : connFid;
        if (fid) connFid = fid;
        const mergeRes = mergeFidToWallet(fid, wallet);
        if (fid) mergeReferral(fid, wallet);
        if (marketChainEnabled() && profile.solana.enabled) {
          const aff = getAffiliate(`w:${wallet}`, wallet);
          if (aff) void bindReferralOnchain(wallet, aff.wallet, aff.code);
        }
        const wOwner = `w:${wallet}`;
        if (adminMode) grantAdminInventory(wOwner);
        const mmCur = cur();
        const me = mmCur?.players.get(id);
        if (me) {
          me.wallet = wallet;
          me.equippedItem = getEquippedLootVisual(wOwner);
          if (pendingSkin && mmCur) applySkin(me, mmCur, pendingSkin);
          mmCur?.broadcastLobby();
        }
        if (profile.solana.enabled) void listOwnedSkins(m.pubkey).then((items) => { if (items.length) send({ t: "skinsOwned", items }); }); // X: đọc túi đồ on-chain (DAS)
        send({ t: "stats", stats: getStats(m.pubkey) });
        send({ t: "prog", ...getProgress(m.pubkey) });
        for (const k of ownedBy(wallet)) { const [kind, cid] = k.split(":"); send({ t: "cosOwned", kind: kind as "frame" | "fx" | "emote", id: cid }); } // đổi máy vẫn có đồ đã mua
        send({ t: "invState", ...getInventory(wOwner) });
        send({ t: "marketOffers", offers: listOffersForWallet(wallet) });
        send({ t: "siwsOk", pubkey: m.pubkey, token });
        if (mergeRes.merged) {
          send({ t: "toast", msg: "Đã gộp vật phẩm & rương từ phiên xem vào ví!", kind: "good" });
        }
        break;
      }
      case "siwsResume": {
        if (!profile.wallet.siws) break;
        const pubkey = verifyToken(String(m.token ?? ""));
        if (!pubkey) { err("SIWS_EXPIRED", "Phiên ví đã hết hạn, vui lòng kết nối lại ví"); break; }
        log(id, profile, `siws resume ${pubkey}`);
        if (wallet && wallet !== pubkey) removeWalletSend(wallet, send);
        wallet = pubkey;
        contactsHub.identityChanged(contactSession);
        addWalletSend(wallet, send);
        const fid = typeof m.fid === "string" && /^[\w-]{8,64}$/.test(m.fid) ? m.fid : connFid;
        if (fid) connFid = fid;
        const mergeRes = mergeFidToWallet(fid, wallet);
        if (fid) mergeReferral(fid, wallet);
        if (marketChainEnabled() && profile.solana.enabled) {
          const aff = getAffiliate(`w:${wallet}`, wallet);
          if (aff) void bindReferralOnchain(wallet, aff.wallet, aff.code);
        }
        const wOwner = `w:${wallet}`;
        if (adminMode) grantAdminInventory(wOwner);
        const mmCur = cur();
        const me = mmCur?.players.get(id);
        if (me) {
          me.wallet = wallet;
          me.equippedItem = getEquippedLootVisual(wOwner);
          if (pendingSkin && mmCur) applySkin(me, mmCur, pendingSkin);
          mmCur?.broadcastLobby();
        }
        if (profile.solana.enabled) void listOwnedSkins(pubkey).then((items) => { if (items.length) send({ t: "skinsOwned", items }); });
        send({ t: "stats", stats: getStats(pubkey) });
        send({ t: "prog", ...getProgress(pubkey) });
        for (const k of ownedBy(wallet)) { const [kind, cid] = k.split(":"); send({ t: "cosOwned", kind: kind as "frame" | "fx" | "emote", id: cid }); }
        send({ t: "invState", ...getInventory(wOwner) });
        send({ t: "marketOffers", offers: listOffersForWallet(wallet) });
        send({ t: "siwsOk", pubkey, token: signToken(pubkey) });
        if (mergeRes.merged) {
          send({ t: "toast", msg: "Đã gộp vật phẩm & rương từ phiên xem vào ví!", kind: "good" });
        }
        break;
      }
      case "payNonce": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví (SIWS) trước");
        send({ t: "payNonce", nonce: issueNonce(wallet) });
        break;
      }
      case "buyCos": {
        if (!profile.shop.paid || !profile.solana.enabled) { log(id, profile, "blocked buyCos"); return err("FEATURE_RESTRICTED_REGION", "Cửa hàng không khả dụng ở chế độ này"); }
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví (SIWS) trước");
        const u = cosUnlock(m.kind, String(m.id));
        if (!u || u.kind !== "sol") return err("NOT_FOR_SALE", "Vật phẩm này không bán");
        const sig = String(m.signature), nonce = String(m.nonce);
        const buyer = wallet;
        if (!consume(buyer, nonce, sig)) return err("PAYMENT_REPLAY", "Nonce/chữ ký không hợp lệ hoặc đã dùng — hãy thanh toán lại");
        void (async () => {
          const paid = await verifyPayment({ signature: sig, memo: cosMemo(m.kind, String(m.id), nonce), minLamports: u.lamports, from: buyer, maxAgeSec: MAX_TX_AGE_SEC });
          if (!paid) { release(nonce, sig, buyer); return err("PAYMENT_NOT_FOUND", "Không thấy giao dịch thanh toán hợp lệ"); }
          log(id, profile, `cos ${m.kind}:${m.id} → ${buyer}`);
          grant(buyer, m.kind, String(m.id));
          send({ t: "cosOwned", kind: m.kind, id: String(m.id) });
        })();
        break;
      }
      case "buySkin": {
        if (!profile.shop.paid || !profile.solana.enabled) { log(id, profile, "blocked buySkin"); return err("FEATURE_RESTRICTED_REGION", "Cửa hàng không khả dụng ở chế độ này"); }
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví (SIWS) trước");
        if (!(m.skin in SKINS) || !nftEnabled()) return err("SHOP_OFF", "Shop chưa được cấu hình (SERVER_KEYPAIR)");
        const sig = String(m.signature), nonce = String(m.nonce);
        const buyer = wallet;
        if (!consume(buyer, nonce, sig)) return err("PAYMENT_REPLAY", "Nonce/chữ ký không hợp lệ hoặc đã dùng — hãy thanh toán lại");
        void (async () => {
          const paid = await verifyPayment({ signature: sig, memo: skinMemo(m.skin, nonce), minLamports: SKINS[m.skin].priceLamports, from: buyer, maxAgeSec: MAX_TX_AGE_SEC });
          if (!paid) { release(nonce, sig, buyer); return err("PAYMENT_NOT_FOUND", "Không thấy giao dịch thanh toán hợp lệ"); }
          const r = await mintSkin(buyer, m.skin);
          if (!r) return err("MINT_FAILED", "Mint skin thất bại — đã nhận tiền, liên hệ hỗ trợ kèm chữ ký " + sig.slice(0, 12)); // chữ ký đã khoá: không tự mint lại để tránh trùng
          markSkinVerified(buyer, r.asset, m.skin);
          log(id, profile, `skin ${m.skin} → ${buyer} asset=${r.asset}`);
          send({ t: "nftMinted", kind: "skin", skin: m.skin, ...r, cluster: process.env.SOLANA_CLUSTER ?? "devnet" });
        })();
        break;
      }
      // ---- Kho đồ, Rương CS:GO, Chìa khóa, Vòng quay may mắn & Chợ Reselling/Đấu giá Solana ----
      case "getInv": {
        const owner = lootOwnerKey(wallet, m.fid ?? connFid);
        if (!owner) return err("NO_OWNER", "Không xác định được tài khoản kho đồ");
        send({ t: "invState", ...getInventory(owner) });
        break;
      }
      case "buyKey": {
        if (!profile.shop.paid || !profile.solana.enabled) return err("FEATURE_RESTRICTED_REGION", "Cửa hàng không khả dụng ở chế độ này");
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana (SIWS) trước");
        const kdef = SOLANA_KEYS[m.rarity];
        if (!kdef) return err("INVALID_KEY", "Loại chìa khóa không hợp lệ");
        const sig = String(m.signature), nonce = String(m.nonce), buyer = wallet;
        const affiliate = getAffiliate(`w:${buyer}`, buyer);
        if (!consume(buyer, nonce, sig)) return err("PAYMENT_REPLAY", "Nonce/chữ ký đã dùng — hãy thanh toán lại");
        void (async () => {
          const paid = await verifyPayment({ signature: sig, memo: keyBuyMemo(m.rarity, nonce), minLamports: kdef.lamports, from: buyer, maxAgeSec: MAX_TX_AGE_SEC });
          if (!paid) { release(nonce, sig, buyer); return err("PAYMENT_NOT_FOUND", "Không thấy giao dịch thanh toán hợp lệ"); }
          const owner = `w:${buyer}`;
          grantKey(owner, m.rarity, 1);
          if (affiliate) creditRevenue({ creatorWallet: affiliate.wallet, source: "key_affiliate", amountLamports: Math.floor(kdef.lamports * 175 / 10000), refId: `key:${sig}`, settledOnchain: false });
          send({ t: "invState", ...getInventory(owner) });
          send({ t: "toast", msg: `Đã mua +1 ${kdef.name}!`, kind: "good" });
        })();
        break;
      }
      case "claimQuestKey": {
        const owner = lootOwnerKey(wallet, m.fid ?? connFid);
        if (!owner || !(m.rarity in SOLANA_KEYS) || !m.questKey) return err("INVALID_REQ", "Yêu cầu không hợp lệ");
        if (!claimQuestKeyOnce(owner, m.rarity, String(m.questKey).slice(0, 64))) {
          return err("ALREADY_CLAIMED", "Đã nhận chìa nhiệm vụ này rồi");
        }
        send({ t: "invState", ...getInventory(owner) });
        send({ t: "toast", msg: `Nhận thưởng +1 ${SOLANA_KEYS[m.rarity].name}!`, kind: "good" });
        break;
      }
      case "openCrate": {
        const owner = lootOwnerKey(wallet, m.fid ?? connFid);
        if (!owner) return err("NO_OWNER", "Không xác định được tài khoản kho đồ");
        const res = openCrateAtomic(owner, String(m.crateId));
        if (!res.ok) return err("OPEN_FAILED", res.error);
        send({ t: "crateOpened", crateId: String(m.crateId), instance: res.instance, bonusSpins: res.bonusSpins });
        send({ t: "invState", ...getInventory(owner) });
        break;
      }
      case "spinWheel": {
        const owner = lootOwnerKey(wallet, m.fid ?? connFid);
        if (!owner) return err("NO_OWNER", "Không xác định được tài khoản kho đồ");
        const res = spinLuckyWheelAtomic(owner);
        if (!res.ok) return err("SPIN_FAILED", res.error);
        send({ t: "wheelResult", slotIndex: res.slotIndex, slotId: res.slotId, rewardLabel: res.rewardLabel, rarity: res.rarity, instance: res.instance, coins: res.coins });
        send({ t: "invState", ...getInventory(owner) });
        break;
      }
      case "equipLoot": {
        const owner = lootOwnerKey(wallet, m.fid ?? connFid);
        if (!owner) return err("NO_OWNER", "Không xác định được tài khoản kho đồ");
        const res = equipLootItem(owner, m.instanceId ?? null);
        if (!res.ok) return err("EQUIP_FAILED", res.error);
        const mmCur = cur();
        const me = mmCur?.players.get(id);
        if (me) {
          me.equippedItem = res.equipped;
          mmCur?.broadcastLobby();
        }
        send({ t: "invState", ...getInventory(owner) });
        break;
      }
      case "mintLoot": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana để Mint NFT");
        if (!nftEnabled()) return err("NFT_OFF", "Server chưa cấu hình SERVER_KEYPAIR để Mint NFT");
        const owner = `w:${wallet}`;
        const item = getOwnedItem(owner, String(m.instanceId));
        if (!item) return err("NOT_FOUND", "Không tìm thấy vật phẩm trong Kho đồ ví này");
        if (item.mintAddress) return err("ALREADY_MINTED", "Vật phẩm này đã được Mint trên Solana rồi");
        const minter = wallet;
        void (async () => {
          const def = ITEM_BY_ID[item.itemId];
          const maxSupply = item.maxSupply ?? (def ? itemMaxSupply(def) : null) ?? 0;
          const r = await mintLootItemNft(minter, item.itemId, item.instanceId, {
            serialNo: item.serialNo,
            maxSupply,
            seasonId: item.seasonId ?? SEASON_ID,
          });
          if (!r) return err("MINT_FAILED", "Mint NFT lên Solana Devnet thất bại (kiểm tra số dư SOL ví server)");
          markLootMinted(owner, item.instanceId, r.asset, r.signature);
          send({ t: "nftMinted", kind: "loot", instanceId: item.instanceId, ...r, cluster: process.env.SOLANA_CLUSTER ?? "devnet" });
          send({ t: "invState", ...getInventory(owner) });
        })();
        break;
      }
      case "getMarket": {
        send({ t: "marketState", listings: listActiveMarket() });
        if (wallet) send({ t: "marketOffers", offers: listOffersForWallet(wallet) });
        break;
      }
      case "marketCommitTx": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana trước");
        const curWallet = wallet;
        const txSig = String(m.txSig ?? "").trim();
        void (async () => {
          const r = await verifyAndIndexMarketTx(txSig);
          if (!r.ok) return err("MARKET_TX_FAILED", r.error);
          const mmCur = cur();
          const me = mmCur?.players.get(id);
          if (me) {
            me.equippedItem = getEquippedLootVisual(`w:${curWallet}`);
            mmCur?.broadcastLobby();
          }
          for (const w of new Set([curWallet, ...r.touchedWallets])) pushWalletInv(w);
          broadcastMarketState();
          send({ t: "toast", msg: "Đã đồng bộ giao dịch Chợ Solana!", kind: "good" });
        })();
        break;
      }
      case "marketList": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana để đăng bán / đấu giá");
        const curWallet = wallet;
        const owner = `w:${curWallet}`;
        const sellerName = String(m.sellerName || `${curWallet.slice(0, 4)}…${curWallet.slice(-4)}`);
        const onchainReq = marketChainEnabled() && profile.solana.enabled;
        if (m.txSig) {
          void (async () => {
            const r = await verifyAndIndexMarketTx(String(m.txSig), ["ListingChanged"], { sellerNameHint: sellerName });
            if (!r.ok) return err("LIST_FAILED", r.error);
            const mmCur = cur();
            const me = mmCur?.players.get(id);
            if (me) {
              me.equippedItem = getEquippedLootVisual(owner);
              mmCur?.broadcastLobby();
            }
            pushWalletInv(curWallet);
            broadcastMarketState();
            send({ t: "toast", msg: m.kind === "auction" ? "Đã mở phiên đấu giá trên Chợ Solana!" : "Đã đăng bán vật phẩm lên Chợ Solana!", kind: "good" });
          })();
          break;
        }
        if (onchainReq) return err("LIST_FAILED", "Thiếu chữ ký giao dịch Solana (txSig)");
        const res = createMarketListing({
          playerId: owner,
          wallet: curWallet,
          sellerName,
          instanceId: String(m.instanceId),
          kind: m.kind === "auction" ? "auction" : "fixed",
          priceLamports: Number(m.priceLamports) || 0,
          durationSec: m.durationSec,
        });
        if (!res.ok) return err("LIST_FAILED", res.error);
        {
          const mmCur = cur();
          const me = mmCur?.players.get(id);
          if (me) {
            me.equippedItem = getEquippedLootVisual(owner);
            mmCur?.broadcastLobby();
          }
        }
        pushWalletInv(curWallet);
        broadcastMarketState();
        send({ t: "toast", msg: m.kind === "auction" ? "Đã mở phiên đấu giá trên Chợ Solana!" : "Đã đăng bán vật phẩm lên Chợ Solana!", kind: "good" });
        break;
      }
      case "marketCancel": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana trước");
        const curWallet = wallet;
        const owner = `w:${curWallet}`;
        const onchainReq = marketChainEnabled() && profile.solana.enabled;
        if (m.txSig) {
          void (async () => {
            const r = await verifyAndIndexMarketTx(String(m.txSig), ["ListingChanged"]);
            if (!r.ok) return err("CANCEL_FAILED", r.error);
            pushWalletInv(curWallet);
            broadcastMarketState();
            send({ t: "toast", msg: "Đã hủy tin rao trên Chợ Solana!", kind: "good" });
          })();
          break;
        }
        if (onchainReq) return err("CANCEL_FAILED", "Thiếu chữ ký giao dịch Solana (txSig)");
        const res = cancelMarketListing(owner, String(m.listingId));
        if (!res.ok) return err("CANCEL_FAILED", res.error ?? "Không thể hủy");
        pushWalletInv(curWallet);
        broadcastMarketState();
        break;
      }
      case "marketBuy": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana để mua");
        const buyer = wallet;
        const onchainReq = marketChainEnabled() && profile.solana.enabled;
        if (m.txSig) {
          void (async () => {
            const r = await verifyAndIndexMarketTx(String(m.txSig), ["TradeSettled"]);
            if (!r.ok) return err("BUY_FAILED", r.error);
            for (const w of new Set([buyer, ...r.touchedWallets])) pushWalletInv(w);
            broadcastMarketState();
            send({ t: "toast", msg: "Đã đồng bộ giao dịch Chợ Solana!", kind: "good" });
          })();
          break;
        }
        if (onchainReq) return err("BUY_FAILED", "Thiếu chữ ký giao dịch Solana (txSig)");
        const listing = getListing(String(m.listingId));
        if (!listing || listing.kind !== "fixed") return err("NOT_FOUND", "Món đồ không còn bán");
        const sig = String(m.signature ?? ""), nonce = String(m.nonce ?? "");
        if (!consume(buyer, nonce, sig)) return err("PAYMENT_REPLAY", "Nonce/chữ ký đã dùng");
        void (async () => {
          const paid = await verifyPayment({ signature: sig, memo: marketBuyMemo(listing.listingId, nonce), minLamports: listing.priceLamports, from: buyer, maxAgeSec: MAX_TX_AGE_SEC });
          if (!paid) { release(nonce, sig, buyer); return err("PAYMENT_NOT_FOUND", "Không thấy giao dịch thanh toán hợp lệ trên Solana"); }
          const buyerOwner = `w:${buyer}`;
          const done = completeFixedBuy(buyerOwner, listing.listingId, { buyerWallet: buyer, txSig: sig });
          if (!done.ok) {
            if (done.code === "ALREADY_SOLD") return err("ALREADY_SOLD", "Món đồ đã được người khác mua");
            return err("BUY_FAILED", done.error ?? "Mua thất bại");
          }
          pushWalletInv(buyer);
          if (listing.sellerWallet && listing.sellerWallet !== buyer) pushWalletInv(listing.sellerWallet);
          broadcastMarketState();
          send({ t: "toast", msg: `Đã mua thành công ${ITEM_BY_ID[listing.itemId]?.name ?? listing.itemId}!`, kind: "good" });
        })();
        break;
      }
      case "marketBid": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana để đặt giá đấu giá");
        const curWallet = wallet;
        const bidderOwner = `w:${curWallet}`;
        const bidderName = String(m.bidderName || `${curWallet.slice(0, 4)}…${curWallet.slice(-4)}`);
        const onchainReq = marketChainEnabled() && profile.solana.enabled;
        if (m.txSig) {
          void (async () => {
            const r = await verifyAndIndexMarketTx(String(m.txSig), ["BidPlaced"], { bidderNameHint: bidderName });
            if (!r.ok) return err("BID_FAILED", r.error);
            broadcastMarketState();
            send({ t: "toast", msg: "Đã đặt giá đấu giá cao nhất!", kind: "good" });
          })();
          break;
        }
        if (onchainReq) return err("BID_FAILED", "Thiếu chữ ký giao dịch Solana (txSig)");
        const res = placeAuctionBid({
          bidderId: bidderOwner,
          bidderWallet: curWallet,
          bidderName,
          listingId: String(m.listingId),
          bidLamports: Number(m.bidLamports) || 0,
        });
        if (!res.ok) return err("BID_FAILED", res.error ?? "Đặt giá thất bại");
        broadcastMarketState();
        send({ t: "toast", msg: "Đã đặt giá đấu giá cao nhất!", kind: "good" });
        break;
      }
      case "marketOffer": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana để gửi hoặc quản lý Offer");
        const curWallet = wallet;
        const priceLamports = Math.floor(Number(m.priceLamports ?? m.amountLamports) || 0);
        const expiresInSec = typeof m.expiresInSec === "number" && Number.isFinite(m.expiresInSec) ? Math.floor(m.expiresInSec) : 86400;
        const onchainReq = marketChainEnabled() && profile.solana.enabled;
        if (m.txSig) {
          void (async () => {
            const r = await verifyAndIndexMarketTx(String(m.txSig), ["OfferChanged"], {
              buyerNameHint: `${curWallet.slice(0, 4)}…${curWallet.slice(-4)}`,
            });
            if (!r.ok) return err("OFFER_FAILED", r.error);
            const buyerOffers = listOffersForWallet(curWallet);
            const created = buyerOffers[0];
            if (created) send({ t: "marketOfferCreated", offer: created, offerId: created.offerId });
            send({ t: "marketOffers", offers: buyerOffers });
            for (const w of r.touchedWallets) {
              if (w !== curWallet) pushWalletInv(w);
            }
            send({ t: "toast", msg: "Đã gửi Offer lên Chợ Solana!", kind: "good" });
          })();
          break;
        }
        if (onchainReq) return err("OFFER_FAILED", "Thiếu chữ ký giao dịch Solana (txSig)");
        const res = makeMarketOffer({
          buyerId: `w:${curWallet}`,
          buyerWallet: curWallet,
          buyerName: `${curWallet.slice(0, 4)}…${curWallet.slice(-4)}`,
          instanceId: m.instanceId,
          itemId: m.itemId,
          mintAddress: m.mintAddress,
          priceLamports,
          expiresInSec,
        });
        if (!res.ok) return err("OFFER_FAILED", res.error);
        send({ t: "marketOfferCreated", offer: res.offer, offerId: res.offer.offerId });
        send({ t: "marketOffers", offers: listOffersForWallet(curWallet) });
        if (res.offer.sellerWallet) {
          const sellerSockets = walletSends.get(res.offer.sellerWallet);
          if (sellerSockets && sellerSockets.size > 0) {
            const sellerOffersMsg: S2C = { t: "marketOffers", offers: listOffersForWallet(res.offer.sellerWallet) };
            for (const fn of sellerSockets) fn(sellerOffersMsg);
          }
        }
        send({ t: "toast", msg: "Đã gửi Offer lên Chợ Solana!", kind: "good" });
        break;
      }
      case "marketAcceptOffer": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana để gửi hoặc quản lý Offer");
        const curWallet = wallet;
        const onchainReq = marketChainEnabled() && profile.solana.enabled;
        if (m.txSig) {
          void (async () => {
            const r = await verifyAndIndexMarketTx(String(m.txSig), ["TradeSettled", "OfferChanged"]);
            if (!r.ok) return err("OFFER_FAILED", r.error);
            const mmCur = cur();
            const me = mmCur?.players.get(id);
            if (me) {
              me.equippedItem = getEquippedLootVisual(`w:${curWallet}`);
              mmCur?.broadcastLobby();
            }
            for (const w of new Set([curWallet, ...r.touchedWallets])) pushWalletInv(w);
            broadcastMarketState();
            send({ t: "toast", msg: "Đã chấp nhận Offer và chuyển giao vật phẩm!", kind: "good" });
          })();
          break;
        }
        if (onchainReq) return err("OFFER_FAILED", "Thiếu chữ ký giao dịch Solana (txSig)");
        const res = acceptMarketOffer(curWallet, String(m.offerId ?? ""));
        if (!res.ok) return err("OFFER_FAILED", res.error);
        {
          const mmCur = cur();
          const me = mmCur?.players.get(id);
          if (me) {
            me.equippedItem = getEquippedLootVisual(`w:${curWallet}`);
            mmCur?.broadcastLobby();
          }
        }
        pushWalletInv(curWallet);
        if (res.buyerWallet && res.buyerWallet !== curWallet) pushWalletInv(res.buyerWallet);
        broadcastMarketState();
        send({ t: "toast", msg: "Đã chấp nhận Offer và chuyển giao vật phẩm!", kind: "good" });
        break;
      }
      case "marketCancelOffer": {
        if (!wallet) return err("NEED_WALLET", "Hãy kết nối ví Solana để gửi hoặc quản lý Offer");
        const curWallet = wallet;
        const onchainReq = marketChainEnabled() && profile.solana.enabled;
        if (m.txSig) {
          void (async () => {
            const r = await verifyAndIndexMarketTx(String(m.txSig), ["OfferChanged"]);
            if (!r.ok) return err("OFFER_FAILED", r.error);
            for (const w of new Set([curWallet, ...r.touchedWallets])) pushWalletInv(w);
            send({ t: "toast", msg: "Đã hủy Offer và hoàn SOL ký quỹ!", kind: "good" });
          })();
          break;
        }
        if (onchainReq) return err("OFFER_FAILED", "Thiếu chữ ký giao dịch Solana (txSig)");
        const res = cancelMarketOffer(curWallet, String(m.offerId ?? ""));
        if (!res.ok) return err("OFFER_FAILED", res.error ?? "Hủy Offer thất bại");
        pushWalletInv(curWallet);
        if (res.offer?.sellerWallet && res.offer.sellerWallet !== curWallet) pushWalletInv(res.offer.sellerWallet);
        send({ t: "toast", msg: "Đã hủy Offer và hoàn SOL ký quỹ!", kind: "good" });
        break;
      }
      case "marketHistory": {
        const itemId = String(m.itemId ?? "").trim();
        const h = getMarketHistory(itemId);
        send({ t: "marketHistory", itemId, floorPrice: h.floorPrice, lastSale: h.lastSale, history: h.history });
        break;
      }
      case "claimStreamDrop": {
        const owner = lootOwnerKey(wallet, m.fid ?? connFid);
        if (!owner) return err("NO_OWNER", "Không xác định được tài khoản kho đồ");
        const res = claimStreamDropAtomic(owner, String(m.dropId ?? ""));
        if (!res.ok) return err(res.code, res.error);
        send({
          t: "streamDropClaimed",
          dropId: res.dropId,
          crateId: res.crateId,
          rarity: res.rarity,
          claimedCount: res.claimedCount,
          totalSlots: res.totalSlots,
          streamerTag: res.streamerTag,
        });
        send({ t: "invState", ...getInventory(owner) });
        const mmTarget = res.roomCode ? matches.get(res.roomCode) : undefined;
        if (mmTarget) {
          mmTarget.crowd.syncDropUpdate(res.dropId, res.claimedCount, res.totalSlots);
          mmTarget.broadcast({ t: "streamDropUpdate", dropId: res.dropId, claimedCount: res.claimedCount, totalSlots: res.totalSlots });
        }
        break;
      }
      case "adminGrant": {
        if (process.env.ENABLE_ADMIN_GRANT !== "1") return err("ADMIN_DISABLED", "Chế độ thử Kho đồ chưa được bật trên server");
        adminMode = true;
        if (pendingSkin) {
          const mmCur = cur();
          const me = mmCur?.players.get(id);
          if (me && mmCur) applySkin(me, mmCur, pendingSkin);
        }
        if (m.fid) connFid = m.fid;
        const owner = lootOwnerKey(wallet, m.fid ?? connFid);
        if (owner) {
          grantAdminInventory(owner);
          send({ t: "invState", ...getInventory(owner) });
          const mmCur = cur();
          const me = mmCur?.players.get(id);
          if (me) {
            me.equippedItem = getEquippedLootVisual(owner);
            mmCur?.broadcastLobby();
          }
        }
        send({ t: "toast", msg: "Admin Mode: Đã cấp full Thú, Skin, Khung, FX, Rương, Chìa, Vé quay & 150 Vật phẩm!", kind: "good" });
        break;
      }
    }
  };

  const leave = (resumable = false) => {
    contactsHub.leaveVoice(contactSession);
    const mm = cur();
    if (!mm) return;
    // kết nối cũ đóng muộn sau khi người chơi đã vào lại bằng kết nối mới → không được gỡ nhân vật
    if (!spectating) { const pl = mm.players.get(id); if (pl && !pl.bot && pl.send !== send) return; }
    if (spectating) {
      mm.spectators.delete(id);
      mm.spectatorBin.delete(id);
      mm.crowd.leave(id);
      mm.cleanupIfVacant();
    } else mm.removePlayer(id, resumable);
    roomCode = null;
    spectating = false;
    send({ t: "left" });
  };

  ws.on("close", () => {
    contactsHub.unregister(contactSession);
    clearInterval(rate);
    clearInterval(hb);
    marketWatchers.delete(send);
    removeWalletSend(wallet, send);
    overlayOf?.overlays.delete(id);
    leave(true);
  });
});

/** Dựng trận mới trong cùng phòng (sau vote map): giữ người chơi, đội và cài đặt */
function rematch(old: Match, map: MapId) {
  const code = old.code;
  const next = old.rematch(map, () => { if (matches.get(code) === next) matches.delete(code); });
  matches.set(code, next);
  handoffRoomStreams(old, next);
  policyHosts.set(next, `${next.hostId}:${next.hostWallet() ?? ""}`); // Same-host handoff already carries the authoritative policy.
  old.destroy(); // onEmpty của trận cũ không xoá trận mới (đã so sánh tham chiếu)
  next.broadcastLobby();
  if (next.ps) setTimeout(() => { if (matches.get(code) === next) void next.start(next.hostId); }, 3000); // Đại tiệc: tự vào hiệp kế tiếp
}

/** E5: tắt êm — báo người chơi, đợi replay đang ghi xong rồi thoát (Ctrl+C / systemd stop / deploy) */
let shuttingDown = false;
async function shutdown(sig: string) {
  if (shuttingDown) return; shuttingDown = true; stopDonateWatch?.();
  console.log(`⏹  ${sig}: tắt server, đợi replay đang lưu…`);
  clearInterval(streamLoop); clearInterval(marketKeeperLoop); await closeRoomStreams();
  for (const m of matches.values()) { try { m.toastAll("Máy chủ sắp khởi động lại, trận này sẽ dừng. Xin lỗi bạn!"); } catch { /* bỏ qua */ } }
  const force = setTimeout(() => process.exit(1), 8000); force.unref();
  try { await Promise.allSettled([...replayPending.values()]); } catch { /* bỏ qua */ }
  try { flushStats(); flushProgress(); flushFan(); flushElo(); } catch { /* bỏ qua */ } // E4: ghi nốt hồ sơ/thử thách/điểm fan (đều ghi nguyên tử: file tạm rồi đổi tên)
  wss.clients.forEach((c) => c.close(1012, "restart"));
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on("SIGTERM", () => void shutdown("SIGTERM")); process.on("SIGINT", () => void shutdown("SIGINT"));

/** E6: chạy nóng một trận giả lúc mở máy chủ → trận thật đầu tiên không bị khựng (JIT, khởi tạo Rapier) */
async function warmUp() {
  const t0 = performance.now();
  try {
    const m = new Match("WARMUP", "squad", "w0", true, PROFILES.hackathon_full, () => {});
    m.addPlayer("w0", "Warm", "bear", false, () => {});
    await m.start("w0"); clearInterval((m as unknown as { loop: NodeJS.Timeout }).loop);
    for (let i = 0; i < 180; i++) (m as unknown as { tick(dt: number): void }).tick(1 / 60);
    m.destroy();
    console.log(`🔥 warm-up xong ${Math.round(performance.now() - t0)} ms`);
  } catch (e) { console.warn("warm-up lỗi:", (e as Error).message); }
}
void warmUp();

sweepReplays(); setInterval(sweepReplays, 3600_000).unref(); // dọn replay quá 48h
// Stream scheduling is isolated from the 60Hz physics loop and the private Byte mode.
const streamLoop = setInterval(() => {
  for (const m of matches.values()) if (!m.byteMode) { syncCreatorPolicy(m); m.crowd.tickStream(); }
  sweepRoomStreams(matches);
}, 100).unref();
let keeperInFlight = false;
async function marketKeeperTick() {
  if (shuttingDown || keeperInFlight) return;
  keeperInFlight = true;
  try {
    if (marketChainEnabled()) {
      const synced = await syncMarketCursor();
      let settled = 0;
      for (const a of listDueAuctionsOnchain()) {
        if (await settleAuctionOnchain(a.mintAddress)) settled++;
      }
      for (const o of listDueOffersOnchain()) {
        await expireOfferOnchain(o.mintAddress, o.buyerWallet);
      }
      const localSettled = settleExpiredAuctions();
      expireOffers();
      if (synced > 0 || settled > 0 || localSettled > 0) broadcastMarketState();
    } else {
      const settled = settleExpiredAuctions();
      expireOffers();
      if (settled > 0) broadcastMarketState();
    }
  } catch (e) {
    console.warn("[market-keeper] lỗi:", (e as Error).message);
  } finally {
    keeperInFlight = false;
  }
}
const marketKeeperLoop = setInterval(() => { void marketKeeperTick(); }, 5000);
marketKeeperLoop.unref?.();
const stopDonateWatch = startDonateWatch(findByIdBytes(matches));
http.listen(PORT, () => console.log(`🐾 Bandit Beasts server: http://localhost:${PORT}  (ws: /ws, profile: ${process.env.PROFILE ?? "auto"})`));
