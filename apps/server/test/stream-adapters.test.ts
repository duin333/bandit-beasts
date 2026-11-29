import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { SignatureMissingTokensError } from "tiktok-live-connector";
import { TikTokAdapter, mapTikTokGift, parseStreamVoteCommand } from "../src/stream/tiktok.js";
import { TwitchAdapter, mapTwitchEventSub, parseTwitchChatCommand } from "../src/stream/twitch.js";
import type { StreamTriggerEvent } from "@bb/shared";

assert.equal(mapTikTokGift({ giftName: "Rose", diamondCount: 1, repeatCount: 10 }).action, "cheer_burst");
assert.equal(mapTikTokGift({ giftName: "Lion", diamondCount: 29999 }).action, "combo_roulette");
assert.equal(mapTikTokGift({ giftName: "Lion", diamondCount: 29999 }).valueUsdEst, 299.99);
const nativeGift = mapTikTokGift({ common: { msgId: "native-rose" }, gift: { name: "Rose", diamondCount: 100, type: 1 }, repeatCount: 2 });
assert.equal(nativeGift.action, "trigger_event");
assert.equal(nativeGift.rawLabel, "TikTok · 2x Rose");
assert.equal(nativeGift.valueUsdEst, 2);
assert.equal(parseStreamVoteCommand("!vote 1"), 0);
assert.equal(parseStreamVoteCommand("!vote 3"), 2);
assert.equal(parseStreamVoteCommand("!vote 999"), null);
assert.equal(parseStreamVoteCommand("oops !vote 1"), null);
const offlineLikes: StreamTriggerEvent[] = [];
const likesOnly = new TikTokAdapter({ onEvent: e => offlineLikes.push(e) });
likesOnly.handleLike(100); assert.equal(offlineLikes.length, 1, "Like batching can be exercised without opening a network connection");
await likesOnly.disconnect(); likesOnly.handleLike(100); assert.equal(offlineLikes.length, 1);

class Transport extends EventEmitter {
  stops = 0;
  async connect() { return { roomId: "test-room" }; }
  disconnect() { this.stops++; }
}
const transport = new Transport(), events: StreamTriggerEvent[] = [], votes: number[] = [];
let now = 0;
const tik = new TikTokAdapter({ handle: "@streamer", now: () => now, createConnection: () => transport,
  onEvent: e => events.push(e), onVote: v => votes.push(v.optionIndex) });
await tik.connect();
tik.handleLike(60, "Fan"); assert.equal(events.length, 0);
tik.handleLike(140, "Fan"); assert.equal(events.length, 2);
assert.equal(events[0].hype, 5);
transport.emit("gift", { msgId: "progress", giftType: 1, repeatEnd: false, diamondCount: 1, repeatCount: 5 });
transport.emit("gift", { common: { msgId: "native-progress" }, gift: { type: 1, diamondCount: 100 }, repeatEnd: 0 });
assert.equal(events.length, 2, "In-progress gift streaks must not be counted repeatedly");
transport.emit("gift", { common: { msgId: "complete" }, giftDetails: { giftName: "Rose", diamondCount: 1, giftType: 1 }, repeatEnd: true, repeatCount: 5, user: { userId: "u1", nickname: "<b>Fan</b>" } });
assert.equal(events.length, 3); assert.equal(events[2].valueUsdEst, 0.05); assert.equal(events[2].senderName, "Fan");
transport.emit("chat", { user: { userId: "u1" }, comment: "!vote 1" });
transport.emit("chat", { user: { userId: "u1" }, comment: "!vote 2" });
assert.deepEqual(votes, [0]); now = 5000;
transport.emit("chat", { user: { userId: "u1" }, comment: "!vote 2" }); assert.deepEqual(votes, [0, 1]);
assert.doesNotThrow(() => transport.emit("error", new Error("network broken")));
await tik.disconnect(); assert.ok(transport.stops > 0); assert.equal(transport.listenerCount("gift"), 0);
transport.emit("gift", { diamondCount: 5000 }); assert.equal(events.length, 3);
const nativeTransport = new Transport(), nativeEvents: StreamTriggerEvent[] = [], nativeVotes: number[] = [];
const nativeLikes = new TikTokAdapter({ handle: "streamer", createConnection: () => nativeTransport,
  onEvent: e => nativeEvents.push(e), onVote: v => nativeVotes.push(v.optionIndex) });
await nativeLikes.connect();
nativeTransport.emit("like", { count: 80, total: "990" });
nativeTransport.emit("like", { count: 20, total: "1010" });
assert.equal(nativeEvents.length, 1);
assert.equal(nativeEvents[0].hype, 5);
nativeTransport.emit("chat", { user: { id: "native-viewer" }, comment: "!vote 2" });
nativeTransport.emit("chat", { user: { id: "native-viewer" }, comment: "!vote 3" });
assert.deepEqual(nativeVotes, [1]);
await nativeLikes.disconnect();

class MissingSignature extends Transport {
  override async connect(): Promise<never> {
    const exception = new SignatureMissingTokensError("private provider response");
    this.emit("error", { info: "Signing request", exception });
    throw exception;
  }
}
const signingMessages: string[] = [];
const unsigned = new TikTokAdapter({ handle: "streamer", createConnection: () => new MissingSignature(),
  onStatus: s => { if (s.message) signingMessages.push(s.message); } });
await unsigned.connect();
assert.deepEqual(signingMessages, ["Dịch vụ kết nối TikTok không cấp được phiên LIVE"]);
await unsigned.disconnect();

const states: string[] = [];
let release!: () => void;
class Delayed extends Transport { override connect() { return new Promise<{ roomId: string }>(r => { release = () => r({ roomId: "late" }); }); } }
const delayed = new Delayed();
const cancelled = new TikTokAdapter({ handle: "streamer", createConnection: () => delayed, onStatus: s => states.push(s.state) });
const connecting = cancelled.connect(); await new Promise(r => setImmediate(r));
await cancelled.disconnect(); release(); await connecting;
assert.equal(states.at(-1), "disconnected"); assert.equal(states.includes("connected"), false);

assert.equal(mapTwitchEventSub("channel.cheer", { bits: 50 })?.action, "cheer_burst");
assert.equal(mapTwitchEventSub("channel.cheer", { bits: 200 })?.action, "trigger_event");
assert.equal(mapTwitchEventSub("channel.cheer", { bits: 500 })?.valueUsdEst, 5);
assert.equal(mapTwitchEventSub("channel.subscription.gift", { total: 5 })?.valueUsdEst, 25);
assert.equal(mapTwitchEventSub("unknown", {})?.action, undefined);
assert.equal(parseTwitchChatCommand("fan", "!vote 2")?.optionIndex, 1);
assert.equal(parseTwitchChatCommand("fan", "!drop")?.kind, "drop");

// Exercise the actual EventSub wire lifecycle and subscriptions against an isolated mock provider.
const requests: string[] = [];
const api = createServer((req, res) => {
  requests.push(`${req.method} ${req.url}`);
  assert.ok(req.headers.authorization?.includes("test-oauth"));
  res.setHeader("content-type", "application/json");
  if (req.url === "/validate") res.end(JSON.stringify({ client_id: "test-client", user_id: "broadcaster", login: "streamer", scopes: ["bits:read", "channel:read:subscriptions", "channel:read:redemptions", "user:read:chat"] }));
  else if (req.url?.startsWith("/helix/users")) res.end(JSON.stringify({ data: [{ id: "broadcaster", login: "streamer" }] }));
  else { res.statusCode = 202; res.end(JSON.stringify({ data: [{ id: "subscription" }] })); }
});
await new Promise<void>(r => api.listen(0, "127.0.0.1", r));
const apiPort = (api.address() as { port: number }).port;
const wsProvider = new WebSocketServer({ port: 0, host: "127.0.0.1" });
await new Promise<void>(r => wsProvider.once("listening", r));
const wsPort = (wsProvider.address() as { port: number }).port;
wsProvider.on("connection", (ws, req) => {
  if (req.url === "/silent") return;
  ws.send(JSON.stringify({ metadata: { message_id: "welcome", message_type: "session_welcome" }, payload: { session: { id: "test-session", keepalive_timeout_seconds: 10 } } }));
});
const twEvents: StreamTriggerEvent[] = [];
const twitch = new TwitchAdapter({ handle: "streamer", clientId: "test-client", oauthToken: "test-oauth",
  apiBaseUrl: `http://127.0.0.1:${apiPort}/helix`, validateUrl: `http://127.0.0.1:${apiPort}/validate`, wsUrl: `ws://127.0.0.1:${wsPort}`,
  onEvent: e => twEvents.push(e) });
try {
  await twitch.connect();
  assert.equal(requests.filter(r => r === "POST /helix/eventsub/subscriptions").length, 6);
  for (const ws of wsProvider.clients) ws.send(JSON.stringify({ metadata: { message_id: "cheer-1", message_type: "notification" }, payload: { subscription: { type: "channel.cheer" }, event: { user_name: "Fan", bits: 500, message: "<img src=x>Hi" } } }));
  for (let i = 0; i < 50 && !twEvents.length; i++) await new Promise(r => setTimeout(r, 10));
  assert.equal(twEvents.length, 1); assert.equal(twEvents[0].eventId, "cheer-1"); assert.equal(twEvents[0].message, "Hi");
  assert.ok(!JSON.stringify(twEvents).includes("test-oauth"));
  for (const ws of wsProvider.clients) ws.send(JSON.stringify({ metadata: { message_type: "session_reconnect" }, payload: { session: { reconnect_url: `ws://127.0.0.1:${wsPort}/handoff` } } }));
  await new Promise(r => setTimeout(r, 100));
  assert.equal(requests.filter(r => r === "POST /helix/eventsub/subscriptions").length, 6, "A Twitch handoff carries existing subscriptions");
  const pending = new TwitchAdapter({ handle: "streamer", clientId: "test-client", oauthToken: "test-oauth",
    apiBaseUrl: `http://127.0.0.1:${apiPort}/helix`, validateUrl: `http://127.0.0.1:${apiPort}/validate`, wsUrl: `ws://127.0.0.1:${wsPort}/silent` });
  const waiting = pending.connect(); await new Promise(r => setTimeout(r, 100)); await pending.disconnect();
  assert.equal(await Promise.race([waiting.then(() => "closed"), new Promise(r => setTimeout(() => r("timeout"), 500))]), "closed", "Disconnect cancels a pending welcome deadline");
} finally {
  await twitch.disconnect(); for (const ws of wsProvider.clients) ws.terminate();
  await new Promise<void>(r => wsProvider.close(() => r())); await new Promise<void>(r => api.close(() => r()));
}
console.log("✅ Stream adapters: gift tiers/streaks, 100-like batches, votes/cooldowns, cancellation, errors, EventSub auth/subscriptions/events/cleanup");
