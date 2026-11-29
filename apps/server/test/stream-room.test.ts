import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { spawnIsolatedServer, WsClient } from "./e2e/harness.ts";

const api = createServer((req, res) => {
  res.setHeader("content-type", "application/json");
  if (req.url === "/validate") res.end(JSON.stringify({ client_id: "room-client", user_id: "owner", login: "streamer", scopes: ["bits:read", "channel:read:subscriptions", "channel:read:redemptions", "user:read:chat"] }));
  else if (req.url?.startsWith("/helix/users")) res.end(JSON.stringify({ data: [{ id: "owner", login: "streamer" }] }));
  else { res.statusCode = 202; res.end(JSON.stringify({ data: [{ id: "sub" }] })); }
});
await new Promise<void>(r => api.listen(0, "127.0.0.1", r));
const port = (api.address() as { port: number }).port;
const provider = new WebSocketServer({ port: 0, host: "127.0.0.1" });
await new Promise<void>(r => provider.once("listening", r));
const wsPort = (provider.address() as { port: number }).port;
provider.on("connection", ws => ws.send(JSON.stringify({ metadata: { message_type: "session_welcome" }, payload: { session: { id: "session", keepalive_timeout_seconds: 10 } } })));
const srv = await spawnIsolatedServer({ NO_START_AUG: "1", TWITCH_CLIENT_ID: "room-client", TWITCH_OAUTH_TOKEN: "room-private-token",
  TWITCH_API_BASE_URL: `http://127.0.0.1:${port}/helix`, TWITCH_VALIDATE_URL: `http://127.0.0.1:${port}/validate`, TWITCH_EVENTSUB_WS_URL: `ws://127.0.0.1:${wsPort}` });
const clients: WsClient[] = [];
const connect = async () => { const c = await WsClient.connect(srv.wsUrl); clients.push(c); await c.waitForMsg("welcome"); return c; };
const notification = (id: string, type: string, event: Record<string, unknown>) => {
  assert.equal(provider.clients.size, 1);
  const message = JSON.stringify({ metadata: { message_id: id, message_type: "notification" }, payload: { subscription: { type }, event } });
  for (const ws of provider.clients) ws.send(message);
};
const closeRoom = async (host: WsClient) => {
  host.sendRaw({ t: "leaveRoom" }); await host.waitForMsg("left");
  for (let i = 0; i < 100 && provider.clients.size; i++) await new Promise(r => setTimeout(r, 10));
  assert.equal(provider.clients.size, 0, "Closing the room must close its provider socket");
};
try {
  const host = await connect(); host.sendRaw({ t: "create", name: "Stream Host", animal: "bear", bots: true });
  const lobby = await host.waitForMsg("lobby"); host.sendRaw({ t: "start" }); await host.waitForMsg("start");
  const viewer = await connect(); viewer.sendRaw({ t: "spectate", code: lobby.code, fid: "room-stream-viewer" }); await viewer.waitForMsg("start");
  viewer.sendRaw({ t: "streamConnect", platform: "twitch", handle: "streamer" });
  assert.equal((await viewer.waitForMsg("error")).code, "STREAM_DENIED");
  host.sendRaw({ t: "streamConnect", platform: "twitch", handle: "streamer" });
  const connected = await host.waitForMsg(m => m.t === "streamStatus" && m.state === "connected");
  assert.ok(!JSON.stringify(connected).includes("room-private-token"));
  const at = Date.now();
  notification("room-gift", "channel.cheer", { bits: 200, user_name: "Fan" });
  await viewer.waitForMsg("crowdEvent"); assert.ok(Date.now() - at < 1500);
  viewer.sendRaw({ t: "streamOpenVote" });
  assert.equal((await viewer.waitForMsg("error")).code, "STREAM_DENIED");
  host.sendRaw({ t: "streamOpenVote" });
  const ballot = await viewer.waitForMsg(m => m.t === "streamVote" && m.vote !== null);
  const { options } = ballot.vote as { options: string[] };
  assert.ok(options.length >= 1 && options.length <= 3);
  const voteAt = Date.now();
  notification("room-vote", "channel.chat.message", { chatter_user_id: "guest", message: { text: "!vote 1" } });
  await viewer.waitForMsg(m => m.t === "streamVote" && (m.vote as { counts: number[] } | null)?.counts[0] === 1);
  const voteMs = Date.now() - voteAt;
  assert.ok(voteMs < 1500);
  await viewer.waitForMsg(m => m.t === "crowdEvent" && m.option === options[0], 28000);
  console.log(`✅ Chat !vote counted in ${voteMs}ms; the winning effect executed through the Director`);
  assert.equal(provider.clients.size, 1);
  await viewer.close(); await closeRoom(host);
  // Independent rooms give Points and subscription events an idle Director.
  const cases = [
    { type: "channel.channel_points_custom_reward_redemption.add", payload: { user_name: "Fan", reward: { title: "Foam" } },
      effect: (m: Record<string, unknown>) => m.t === "crowdEvent" && m.option === "foam_drop" },
    { type: "channel.subscribe", payload: { user_name: "Fan", tier: "1000", is_gift: false },
      effect: (m: Record<string, unknown>) => m.t === "streamDrop" },
    { type: "channel.subscription.gift", payload: { user_name: "Fan", tier: "1000", total: 5 },
      effect: (m: Record<string, unknown>) => m.t === "streamDrop" },
  ];
  for (const scenario of cases) {
    host.drain();
    host.sendRaw({ t: "create", name: "EventSub Check", animal: "bear", bots: true });
    await host.waitForMsg("lobby"); host.sendRaw({ t: "start" }); await host.waitForMsg("start");
    host.sendRaw({ t: "streamConnect", platform: "twitch", handle: "streamer" });
    await host.waitForMsg(m => m.t === "streamStatus" && m.state === "connected");
    const started = Date.now();
    notification(scenario.type, scenario.type, scenario.payload);
    await host.waitForMsg(scenario.effect, 1500);
    console.log(`✅ ${scenario.type} reached the match in ${Date.now() - started}ms`);
    await closeRoom(host);
  }
  host.sendRaw({ t: "create", name: "Cancel Race", animal: "bear", bots: true }); await host.waitForMsg("lobby");
  host.sendRaw({ t: "streamConnect", platform: "twitch", handle: "streamer" });
  host.sendRaw({ t: "streamConnect", platform: "twitch", handle: "streamer" });
  host.sendRaw({ t: "streamDisconnect", platform: "twitch" });
  await host.waitForMsg(m => m.t === "streamStatus" && m.state === "disconnected");
  await new Promise(r => setTimeout(r, 500));
  assert.equal(provider.clients.size, 0, "Rapid connect/connect/disconnect must not resurrect a provider connection");
  console.log("✅ Stream room: host authorization, credential secrecy, provider -> actual match <1.5s, room destruction closes adapters");
} finally {
  await Promise.all(clients.map(c => c.close())); await srv.close();
  for (const ws of provider.clients) ws.terminate();
  await new Promise<void>(r => provider.close(() => r())); await new Promise<void>(r => api.close(() => r()));
}
