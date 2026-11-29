import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { PROFILES } from "@bb/shared";
import { createIsolatedEnv } from "./e2e/harness.ts";

const iso = await createIsolatedEnv(); Object.assign(process.env, iso.env, { REPLAY_OFF: "1" });
const api = createServer((req, res) => {
  res.setHeader("content-type", "application/json");
  if (req.url === "/validate") res.end(JSON.stringify({ client_id: "handoff-client", user_id: "owner", login: "streamer", scopes: ["bits:read", "channel:read:subscriptions", "channel:read:redemptions", "user:read:chat"] }));
  else if (req.url?.startsWith("/helix/users")) res.end(JSON.stringify({ data: [{ id: "owner", login: "streamer" }] }));
  else { res.statusCode = 202; res.end(JSON.stringify({ data: [{ id: "sub" }] })); }
});
await new Promise<void>(r => api.listen(0, "127.0.0.1", r));
const provider = new WebSocketServer({ port: 0, host: "127.0.0.1" });
await new Promise<void>(r => provider.once("listening", r));
let connections = 0;
provider.on("connection", ws => {
  connections++;
  ws.send(JSON.stringify({ metadata: { message_type: "session_welcome" }, payload: { session: { id: "handoff-session", keepalive_timeout_seconds: 10 } } }));
});
Object.assign(process.env, { TWITCH_CLIENT_ID: "handoff-client", TWITCH_OAUTH_TOKEN: "handoff-private-token",
  TWITCH_API_BASE_URL: `http://127.0.0.1:${(api.address() as { port: number }).port}/helix`,
  TWITCH_VALIDATE_URL: `http://127.0.0.1:${(api.address() as { port: number }).port}/validate`,
  TWITCH_EVENTSUB_WS_URL: `ws://127.0.0.1:${(provider.address() as { port: number }).port}` });
const { Match } = await import("../src/game/match.ts");
const { roomStreams, sweepRoomStreams, handoffRoomStreams, closeRoomStreams } = await import("../src/stream/rooms.ts");
const until = async (check: () => boolean) => { for (let i = 0; i < 200; i++) { if (check()) return; await new Promise(r => setTimeout(r, 10)); } assert.ok(check()); };
const old = new Match("HANDOFF", "duo", "host", false, PROFILES.hackathon_full, () => {});
old.addPlayer("host", "Host", "cat", false, () => {});
const rooms = new Map([[old.code, old]]);
try {
  const session = roomStreams(old); await session.connect("twitch", "streamer");
  assert.equal(session.snapshot().find(s => s.platform === "twitch")?.state, "connected");
  old.crowd.director.setPolicy({ paused: true }); old.state = "ended";
  old.crowd.tickStream(); sweepRoomStreams(rooms);
  for (const ws of provider.clients) ws.send(JSON.stringify({ metadata: { message_id: "between-rounds", message_type: "notification" }, payload: { subscription: { type: "channel.cheer" }, event: { bits: 200, user_name: "Patient Fan" } } }));
  await until(() => old.crowd.director.snapshot().items.length === 1);
  const next = old.rematch("harbor_sunset", () => {}); rooms.set(next.code, next);
  handoffRoomStreams(old, next); old.destroy(); sweepRoomStreams(rooms);
  assert.equal(next.crowd.director.snapshot().items.length, 1);
  assert.equal(next.crowd.director.policy.paused, true);
  assert.equal(roomStreams(next), session, "Provider session is retained, not recreated");
  assert.equal(connections, 1); assert.equal(provider.clients.size, 1);
  for (const ws of provider.clients) ws.send(JSON.stringify({ metadata: { message_id: "next-round", message_type: "notification" }, payload: { subscription: { type: "channel.cheer" }, event: { bits: 500, user_name: "Next Fan" } } }));
  await until(() => next.crowd.director.snapshot().items.length === 2);
  assert.equal(old.crowd.director.snapshot().items.length, 0);
  next.hostId = "replacement-host"; sweepRoomStreams(rooms);
  await until(() => provider.clients.size === 0);
  assert.equal(next.crowd.director.snapshot().items.length, 0, "Host change revokes the old host's stream session");
  next.destroy();
  console.log("✅ Stream handoff: end screen gifts held, same-host rematch retains queue/policy/socket, host replacement revokes adapters");
} finally {
  old.destroy(); await closeRoomStreams(); for (const ws of provider.clients) ws.terminate();
  await new Promise<void>(r => provider.close(() => r())); await new Promise<void>(r => api.close(() => r()));
  const { openDb } = await import("../src/storage/kvdb.ts"); openDb(iso.dbPath).close();
  await iso.cleanup();
}
