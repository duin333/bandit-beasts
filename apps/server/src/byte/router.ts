// Public HTTP API cho chế độ Byte AI Streamer (/api/byte/*).
// Hoàn toàn cô lập với người chơi thường: phòng byteMode=true là private, không hiện ở listRooms/quick, không ảnh hưởng Elo.
import type { IncomingMessage, ServerResponse } from "node:http";
import { ANIMALS, EMOTES, MAPS, PROFILES, type AnimalId, type EmoteId, type MapId, type ModeId } from "@bb/shared";
import { Match } from "../game/match.js";
import { BYTE_TACTICS, isByteTactic, recordByteHighlight } from "./autopilot.js";
import { buildByteState, countByteAgentsInWorld, createByteRun, finalizeByteWorld, getByteRunByKey, markByteRunEnded } from "./store.js";

const BYTE_CORS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "Content-Type, Authorization",
};

const sendJson = (res: ServerResponse, code: number, body: unknown) => {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8", ...BYTE_CORS });
  res.end(JSON.stringify(body));
};

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > 16_384) { req.destroy(); reject(new Error("Request body too large")); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>); }
      catch { reject(new Error("Invalid JSON body")); }
    });
    req.on("error", reject);
  });
}

function bearerToken(req: IncomingMessage): string | null {
  const h = String(req.headers.authorization ?? "");
  const m = /^Bearer\s+(.+)$/i.exec(h.trim());
  return m ? m[1].trim() : null;
}

const ANIMAL_KEYS = Object.keys(ANIMALS) as AnimalId[];
const MAP_KEYS = Object.keys(MAPS) as MapId[];
const BYTE_EMOTES: readonly EmoteId[] = ["faceHappy", "laugh", "faceAngry", "heart", "cash", "star"] as const;

function pickAnimal(raw: unknown): AnimalId {
  if (typeof raw === "string" && raw in ANIMALS) return raw as AnimalId;
  return ANIMAL_KEYS[Math.floor(Math.random() * ANIMAL_KEYS.length)];
}

function pickMap(raw: unknown): MapId {
  if (typeof raw === "string" && raw in MAPS) return raw as MapId;
  return MAP_KEYS[Math.floor(Math.random() * MAP_KEYS.length)];
}

export async function handleByteHttp(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  matches: Map<string, Match>,
  newCode: () => string,
  maxRooms: number,
): Promise<void> {
  if (req.method === "OPTIONS") {
    res.writeHead(204, BYTE_CORS);
    res.end();
    return;
  }

  const path = url.pathname;

  // 1) POST /api/byte/deploy — 1 lời gọi duy nhất để tạo phòng mới hoặc join {{world}} có sẵn
  if (path === "/api/byte/deploy" && req.method === "POST") {
    let body: Record<string, unknown>;
    try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: (e as Error).message }); }

    const rawName = String(body.callsign ?? body.agentName ?? "ByteAgent").replace(/[<>]/g, "").trim().slice(0, 16);
    const callsign = rawName.length >= 2 ? rawName : "ByteAgent";
    const worldReq = typeof body.world === "string" ? body.world.trim().toUpperCase() : "";
    const animal = pickAnimal(body.animal);

    let mm: Match | undefined;
    let playerId = "";

    if (worldReq) {
      const existing = matches.get(worldReq);
      if (!existing || !existing.byteMode || existing.state === "ended") {
        return sendJson(res, 404, { error: `World "${worldReq}" not found or already ended` });
      }
      if (countByteAgentsInWorld(worldReq) >= existing.maxHumans) {
        return sendJson(res, 409, { error: `World "${worldReq}" is full (${existing.maxHumans}/${existing.maxHumans})` });
      }
      mm = existing;
      // Nếu trận đã bắt đầu và đầy bot, thay thế 1 bot thường bằng Byte Agent (giữ nguyên tên callsign!)
      const replaceableBot = [...mm.players.values()].find((p) => p.bot && !p.byteAgent);
      if (replaceableBot) {
        replaceableBot.name = callsign;
        replaceableBot.animal = animal;
        replaceableBot.byteAgent = true;
        replaceableBot.byteTactic = "hunt_treasure";
        playerId = replaceableBot.id;
      } else {
        const pid = `byte_${Math.random().toString(36).slice(2, 8)}`;
        const added = mm.addPlayer(pid, callsign, animal, true, () => {});
        if (typeof added === "string") return sendJson(res, 409, { error: added });
        added.byteAgent = true;
        added.byteTactic = "hunt_treasure";
        playerId = added.id;
      }
      recordByteHighlight(mm.code, `${callsign} joined the arena as ${ANIMALS[animal].name}!`);
    } else {
      if (matches.size >= maxRooms) {
        return sendJson(res, 503, { error: "Server is at room capacity, try again shortly" });
      }
      const code = newCode();
      const mode: ModeId = body.mode === "squad" ? "squad" : "duo";
      const mapId = pickMap(body.map);
      mm = new Match(code, mode, "byte_host", true, PROFILES.hackathon_full, () => {
        if (matches.get(code) === mm) matches.delete(code);
      }, mapId);
      mm.roomName = `Byte Arena · ${callsign}`;
      mm.visibility = "private";
      mm.byteMode = true;
      mm.matchSec = 180; // 3 phút sôi động, tối ưu cho stream Byte
      mm.onByteEnd = (finishedMatch, winner) => finalizeByteWorld(finishedMatch, winner);

      const pid = `byte_${Math.random().toString(36).slice(2, 8)}`;
      const p = mm.addPlayer(pid, callsign, animal, true, () => {});
      if (typeof p === "string") return sendJson(res, 500, { error: p });
      p.byteAgent = true;
      p.byteTactic = "hunt_treasure";
      playerId = p.id;
      matches.set(code, mm);
      await mm.start(mm.hostId);
      recordByteHighlight(mm.code, `${callsign} entered ${MAPS[mapId].name} as ${ANIMALS[animal].name}!`);
    }

    const run = createByteRun({ worldId: mm.code, playerId, callsign });
    const state = buildByteState(run, mm);
    return sendJson(res, 200, { apiKey: run.apiKey, ...state });
  }

  // Các endpoint còn lại yêu cầu Bearer {{apiKey}}
  const key = bearerToken(req);
  if (!key) return sendJson(res, 401, { error: "Missing Authorization: Bearer <apiKey> header" });
  const run = getByteRunByKey(key);
  if (!run) return sendJson(res, 401, { error: "Invalid or expired apiKey" });
  const mm = matches.get(run.worldId) ?? null;

  // 2) GET /api/byte/state — side-effect-free, sticky end (không bao giờ 404 sau khi trận kết thúc)
  if (path === "/api/byte/state" && req.method === "GET") {
    return sendJson(res, 200, buildByteState(run, mm));
  }

  if (req.method !== "POST") {
    return sendJson(res, 405, { error: `Method ${req.method} not allowed on ${path}` });
  }

  let body: Record<string, unknown>;
  try { body = await readJsonBody(req); } catch (e) { return sendJson(res, 400, { error: (e as Error).message }); }

  // Chống áp dụng trùng khi mạng retry cùng moveId (§5)
  const moveId = typeof body.moveId === "string" && body.moveId.trim() ? body.moveId.trim() : undefined;
  if (moveId && run.lastMoveId === moveId) {
    return sendJson(res, 200, { ...buildByteState(run, mm), deduplicated: true });
  }

  if (run.stickyState || !mm || mm.state === "ended") {
    if (!run.stickyState) markByteRunEnded(run, mm);
    return sendJson(res, 200, buildByteState(run, mm));
  }

  const me = mm.players.get(run.playerId);
  if (!me) {
    markByteRunEnded(run, mm);
    return sendJson(res, 200, buildByteState(run, mm));
  }

  // 3) POST /api/byte/tactic
  if (path === "/api/byte/tactic") {
    const tactic = body.tactic;
    if (!isByteTactic(tactic)) {
      return sendJson(res, 400, { error: `Invalid tactic "${String(tactic)}". Choose one of: ${BYTE_TACTICS.join(", ")}` });
    }
    me.byteTactic = tactic;
    run.moves++;
    if (moveId) run.lastMoveId = moveId;
    recordByteHighlight(mm.code, `${run.callsign} switched tactic to ${tactic}`);
    return sendJson(res, 200, buildByteState(run, mm));
  }

  // 4) POST /api/byte/skill
  if (path === "/api/byte/skill") {
    if (mm.time < me.skillCdUntil) {
      const wait = Math.ceil(me.skillCdUntil - mm.time);
      return sendJson(res, 400, { error: `Skill is on cooldown (${wait}s remaining)`, ...buildByteState(run, mm) });
    }
    if (mm.isDazed(me) || mm.isDead(me)) {
      return sendJson(res, 400, { error: "Cannot use skill while dazed or respawning", ...buildByteState(run, mm) });
    }
    me.bytePendingSkill = true;
    run.moves++;
    if (moveId) run.lastMoveId = moveId;
    recordByteHighlight(mm.code, `${run.callsign} activated their Beast Skill!`);
    return sendJson(res, 200, buildByteState(run, mm));
  }

  // 5) POST /api/byte/pass
  if (path === "/api/byte/pass") {
    if (me.treasure == null) {
      return sendJson(res, 400, { error: "You are not carrying a Treasure Chest to pass", ...buildByteState(run, mm) });
    }
    me.bytePendingPass = true;
    run.moves++;
    if (moveId) run.lastMoveId = moveId;
    recordByteHighlight(mm.code, `${run.callsign} passed the Treasure Chest to a teammate!`);
    return sendJson(res, 200, buildByteState(run, mm));
  }

  // 6) POST /api/byte/augment (decision: true — trận đang đóng băng 20s khi chọn Lõi)
  if (path === "/api/byte/augment") {
    const aug = (mm as unknown as { aug: { cards: { id: string; name: string }[] } | null }).aug;
    if (!aug) {
      return sendJson(res, 400, { error: "No augment vote is currently open", ...buildByteState(run, mm) });
    }
    const idx = Number(body.cardIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= aug.cards.length) {
      return sendJson(res, 400, { error: `Invalid cardIndex "${String(body.cardIndex)}". Choose 0..${aug.cards.length - 1}` });
    }
    const chosen = aug.cards[idx];
    mm.voteAug(me.id, chosen.id);
    run.moves++;
    if (moveId) run.lastMoveId = moveId;
    recordByteHighlight(mm.code, `${run.callsign} voted for Augment "${chosen.name}"!`);
    return sendJson(res, 200, buildByteState(run, mm));
  }

  // 7) POST /api/byte/emote
  if (path === "/api/byte/emote") {
    const emote = String(body.emote ?? "") as EmoteId;
    if (!BYTE_EMOTES.includes(emote)) {
      return sendJson(res, 400, { error: `Invalid emote "${emote}". Choose one of: ${BYTE_EMOTES.join(", ")}` });
    }
    mm.emote(me.id, emote);
    run.moves++;
    if (moveId) run.lastMoveId = moveId;
    return sendJson(res, 200, buildByteState(run, mm));
  }

  // 8) POST /api/byte/leave (terminal: true)
  if (path === "/api/byte/leave") {
    me.byteAgent = false;
    run.moves++;
    if (moveId) run.lastMoveId = moveId;
    markByteRunEnded(run, mm);
    // Nếu không còn Byte Agent nào hoạt động và không có khán giả, dọn phòng
    const anyByteLeft = [...mm.players.values()].some((p) => p.byteAgent);
    if (!anyByteLeft && mm.spectators.size === 0) mm.destroy();
    return sendJson(res, 200, buildByteState(run, mm));
  }

  return sendJson(res, 404, { error: `Unknown Byte endpoint: ${path}` });
}
