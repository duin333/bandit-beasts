// Integration test cho chế độ Byte AI Streamer cô lập (/api/byte/*)
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { Match } from "../src/game/match.ts";
import { handleByteHttp } from "../src/byte/router.ts";
import { finalizeByteWorld } from "../src/byte/store.ts";

process.env.NO_START_AUG = "1";

const matches = new Map<string, Match>();
let codeSeq = 1;
const newCode = () => `BYTE0${codeSeq++}`;

const srv = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  await handleByteHttp(req, res, url, matches, newCode, 32);
});

await new Promise<void>((r) => srv.listen(0, "127.0.0.1", () => r()));
const port = (srv.address() as { port: number }).port;
const base = `http://127.0.0.1:${port}`;

const post = async (path: string, body: unknown, token?: string) => {
  const res = await fetch(base + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() as Record<string, any> };
};

const get = async (path: string, token?: string) => {
  const res = await fetch(base + path, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  return { status: res.status, json: await res.json() as Record<string, any> };
};

try {
  // 1. Deploy Byte Agent 1 (creates isolated byteMode room)
  const d1 = await post("/api/byte/deploy", { callsign: "ByteFox", animal: "fox", map: "harbor_sunset", mode: "duo" });
  assert.equal(d1.status, 200, "deploy 1 must return 200");
  assert.ok(d1.json.apiKey, "deploy returns apiKey");
  assert.equal(d1.json.callsign, "ByteFox");
  assert.equal(d1.json.worldId, "BYTE01");
  assert.equal(d1.json.status, "playing");
  const mm = matches.get("BYTE01")!;
  assert.equal(mm.byteMode, true, "room must be isolated byteMode=true");
  assert.equal(mm.visibility, "private", "byte room must be private");

  // 2. Side-effect-free GET /api/byte/state & payload size < 16KB
  const s1 = await get("/api/byte/state", d1.json.apiKey);
  const s2 = await get("/api/byte/state", d1.json.apiKey);
  assert.equal(s1.status, 200);
  assert.equal(s1.json.moves, 0);
  assert.equal(s2.json.moves, 0, "GET state must be side-effect-free");
  assert.ok(JSON.stringify(s1.json).length < 16_384, "state JSON must be compact (<16KB)");
  assert.equal((s1.json as any).apiKey, undefined, "state must never leak apiKey");

  // 3. Multi-agent join into same worldId
  const d2 = await post("/api/byte/deploy", { callsign: "ByteBear", animal: "bear", world: "BYTE01" });
  assert.equal(d2.status, 200, "second agent joins same worldId");
  assert.equal(d2.json.worldId, "BYTE01");
  const labels = (d2.json.roster as { label: string }[]).map((r) => r.label);
  assert.ok(labels.includes("ByteFox") && labels.includes("ByteBear"), "both Byte callsigns in shared roster");

  // 4. Discrete tactic + idempotency + invalid error
  const t1 = await post("/api/byte/tactic", { tactic: "raid_enemy_vault", moveId: "m-1" }, d1.json.apiKey);
  assert.equal(t1.status, 200);
  assert.equal(t1.json.currentTactic, "raid_enemy_vault");
  assert.equal(t1.json.moves, 1);

  const tDup = await post("/api/byte/tactic", { tactic: "defend_vault", moveId: "m-1" }, d1.json.apiKey);
  assert.equal(tDup.status, 200);
  assert.equal(tDup.json.deduplicated, true, "duplicate moveId must be deduplicated");
  assert.equal(tDup.json.moves, 1);

  const tBad = await post("/api/byte/tactic", { tactic: "fly_to_moon" }, d1.json.apiKey);
  assert.equal(tBad.status, 400);
  assert.match(tBad.json.error, /Invalid tactic/);

  // 5. Skill & Emote
  const sk = await post("/api/byte/skill", {}, d1.json.apiKey);
  assert.equal(sk.status, 200);
  assert.equal(sk.json.moves, 2);
  const em = await post("/api/byte/emote", { emote: "star" }, d1.json.apiKey);
  assert.equal(em.status, 200);
  assert.equal(em.json.moves, 3);

  // 6. Sticky End: finalize match & destroy -> GET /api/byte/state still returns 200 with status="over", won, finalScore
  finalizeByteWorld(mm, d1.json.myTeam);
  mm.destroy();
  matches.delete("BYTE01");
  const over = await get("/api/byte/state", d1.json.apiKey);
  assert.equal(over.status, 200, "sticky end must not 404 after match destroy");
  assert.equal(over.json.status, "over");
  assert.equal(over.json.won, true);
  assert.equal(typeof over.json.finalScore, "number");
  assert.ok((over.json.roster as { done: boolean }[]).every((r) => r.done === true));

  console.log("✅ byte-api.test.ts: ALL 6 checks passed (deploy, multi-agent join, side-effect-free state, tactic/idempotency, skill/emote, sticky end)");
} finally {
  for (const m of matches.values()) m.destroy();
  srv.closeAllConnections();
  srv.close();
  srv.unref();
}
