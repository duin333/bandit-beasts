import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { PROFILES, type S2C } from "@bb/shared";
import { TikTokLiveConnection } from "tiktok-live-connector";

const handle = process.argv[2];
assert.match(handle ?? "", /^@?[a-z0-9_.]{2,24}$/i, "Pass a public TikTok LIVE handle");
const store = fs.mkdtempSync(path.join(os.tmpdir(), "bb-tiktok-room-"));
process.env.FANSTORE_FILE = path.join(store, "isolated.sqlite");
process.env.KVDB_FILE = path.join(store, "isolated.sqlite");
process.env.REPLAY_OFF = "1";
process.env.NO_START_AUG = "1";
const { Match } = await import("../apps/server/src/game/match.ts");
const { closeRoomStreams, roomStreams, sweepRoomStreams } = await import("../apps/server/src/stream/rooms.ts");
const out = path.resolve("docs/reviews/track-b", `tiktok-live-room-${handle.replace(/^@/, "").toLowerCase()}.json`);
const requireGift = process.argv.includes("--require-gift");
const report: Record<string, unknown> = { handle, scope: "Public TikTok events through the live adapter, normal room session and local match. Only timings and counts retained." };

let state = "disconnected";
let statusMessage: string | undefined;
let connectedAt: number | undefined;
const pending = new Map<string, number>();
const latency = { gift: [] as number[], likes: [] as number[] };
const onMessage = (message: S2C) => {
  if (message.t === "streamStatus" && message.platform === "tiktok") {
    state = message.state;
    statusMessage = message.message;
    if (state === "connected") connectedAt ??= performance.now();
  }
  if (message.t !== "streamAlert" || message.event.platform !== "tiktok" || message.event.simulated) return;
  const elapsed = performance.now() - (pending.get(message.event.eventId) ?? NaN);
  pending.delete(message.event.eventId);
  if (!Number.isFinite(elapsed)) return;
  if (message.event.hype) latency.likes.push(elapsed);
  else if (message.event.rawLabel !== "TikTok · Follow") latency.gift.push(elapsed);
};
const match = new Match("LIVE", "duo", "host", false, PROFILES.hackathon_full, () => {});
for (const id of ["host", "guest-1", "guest-2", "guest-3"]) match.addPlayer(id, id, "bear", false, onMessage);
const director = match.crowd.director;
const enqueue = director.enqueue.bind(director);
director.enqueue = (event, now, nonce) => {
  const accepted = enqueue(event, now, nonce);
  if (accepted && event.platform === "tiktok") pending.set(event.eventId, performance.now());
  return accepted;
};
const originalConnect = TikTokLiveConnection.prototype.connect;
let transport: TikTokLiveConnection | undefined;
TikTokLiveConnection.prototype.connect = function (roomId) {
  transport = this;
  return originalConnect.call(this, roomId);
};
let timer: ReturnType<typeof setInterval> | undefined;
try {
  await match.start("host");
  timer = setInterval(() => match.crowd.tickStream(), 100);
  const started = performance.now();
  const session = roomStreams(match);
  await session.connect("tiktok", handle);
  while (connectedAt === undefined && performance.now() - started < 10000) await delay(50);
  report.connection = { state, message: statusMessage, connectedMs: connectedAt === undefined ? undefined : Math.round(connectedAt - started) };
  assert.ok(connectedAt !== undefined && connectedAt - started < 10000, "TikTok did not connect within 10 seconds");
  const hasLiveEffect = () => requireGift ? latency.gift.length > 0 : latency.gift.length + latency.likes.length > 0;
  for (const deadline = Date.now() + 55_000; Date.now() < deadline && !hasLiveEffect(); ) await delay(100);
  const measured = requireGift ? latency.gift : [...latency.gift, ...latency.likes];
  assert.ok(measured.some(ms => ms < 1500), "Expected a live effect to reach the match within 1.5 seconds");
  report.status = "passed";
} catch (error) {
  report.error = String(error); report.status = "failed"; throw error;
} finally {
  clearInterval(timer);
  match.destroy();
  sweepRoomStreams(new Map());
  const closeDeadline = Date.now() + 3000;
  while (transport && (transport.isConnected || transport.isConnecting) && Date.now() < closeDeadline) await delay(25);
  report.providerSocketClosed = connectedAt !== undefined && transport !== undefined && !transport.isConnected && !transport.isConnecting;
  await closeRoomStreams();
  report.latencyMs = Object.fromEntries(Object.entries(latency).map(([name, values]) => [name, values.map(Math.round)]));
  TikTokLiveConnection.prototype.connect = originalConnect;
  const closureFailed = report.status === "passed" && report.providerSocketClosed !== true;
  if (closureFailed) { report.status = "failed"; report.error = "The provider socket was still open after shutdown"; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
  assert.equal(closureFailed, false);
}
