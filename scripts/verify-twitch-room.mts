import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseEnv } from "node:util";
import { PROFILES, type S2C } from "@bb/shared";

const [handle, envPath = ".env"] = process.argv.slice(2);
const chatOnly = process.argv.includes("--chat-only");
assert.match(handle ?? "", /^[a-z0-9_]{2,25}$/i, "Pass a Twitch broadcaster login and optionally a local .env path");
const envFile = path.resolve(envPath);
const local = fs.existsSync(envFile) ? parseEnv(fs.readFileSync(envFile, "utf8")) : {};
for (const key of ["TWITCH_CLIENT_ID", "TWITCH_OAUTH_TOKEN"]) {
  if (!process.env[key] && local[key]) process.env[key] = local[key];
  assert.ok(process.env[key], `Missing ${key} in the local environment`);
}
// Send the broadcaster token only to the official Twitch endpoints.
for (const key of ["TWITCH_VALIDATE_URL", "TWITCH_API_BASE_URL", "TWITCH_EVENTSUB_WS_URL"]) delete process.env[key];
const store = fs.mkdtempSync(path.join(os.tmpdir(), "bb-twitch-room-"));
process.env.KVDB_FILE = path.join(store, "isolated.sqlite");
process.env.FANSTORE_FILE = process.env.KVDB_FILE;
process.env.REPLAY_OFF = "1";
process.env.NO_START_AUG = "1";
delete process.env.BB_VOTE_PROGRAM_ID;
delete process.env.SERVER_KEYPAIR;
const { Match } = await import("../apps/server/src/game/match.ts");
const { roomStreams, sweepRoomStreams } = await import("../apps/server/src/stream/rooms.ts");
const { TwitchAdapter } = await import("../apps/server/src/stream/twitch.ts");
const output = path.resolve("docs/reviews/track-b", chatOnly ? "twitch-live-chat.json" : "twitch-live-room.json");

type Kind = "bits" | "points" | "subscription";
const samples = new Map<Kind | "vote", number>();
const received = new Map<string, number>();
let notificationAt: number | undefined;
let voteReceivedAt: number | undefined;
const proto = TwitchAdapter.prototype;
const receiveNotification = proto["notification"];
proto["notification"] = function (kind, payload, eventId) {
  notificationAt = performance.now();
  const message = payload.message as { text?: string } | undefined;
  if (kind === "channel.chat.message" && message?.text?.trim().toLowerCase() === "!vote 1") voteReceivedAt ??= notificationAt;
  try { return receiveNotification.call(this, kind, payload, eventId); }
  finally { notificationAt = undefined; }
};
const report: Record<string, unknown> = { scope: "Official Twitch EventSub over WebSocket into a local match. Only timings and counts retained.", chatOnly };
let lastStatus: Extract<S2C, { t: "streamStatus" }> | undefined;
const match = new Match("LIVE", "duo", "host", false, PROFILES.hackathon_full, () => {});
const observe = (m: S2C) => {
  if (m.t === "streamStatus" && m.platform === "twitch") lastStatus = m;
  if (m.t === "streamVote" && m.vote?.counts[0] && voteReceivedAt !== undefined && !samples.has("vote")) {
    samples.set("vote", Math.round(performance.now() - voteReceivedAt));
  }
  if (m.t !== "streamAlert" || m.event.platform !== "twitch" || m.event.simulated) return;
  const timestamp = received.get(m.event.eventId);
  received.delete(m.event.eventId);
  if (timestamp === undefined) return;
  const label = m.event.rawLabel;
  const kind = label.startsWith("Twitch · Points ·") ? "points" : / Bits$/.test(label) ? "bits" : /x Sub$/.test(label) ? "subscription" : undefined;
  if (kind && !samples.has(kind)) samples.set(kind, Math.round(performance.now() - timestamp));
};
match.addPlayer("host", "Host", "bear", false, observe);
for (const id of ["guest-1", "guest-2", "guest-3"]) match.addPlayer(id, id, "bear", false, () => {});
const director = match.crowd.director;
const enqueue = director.enqueue.bind(director);
director.enqueue = (event, now, nonce) => {
  const accepted = enqueue(event, now, nonce);
  if (accepted && event.platform === "twitch" && notificationAt !== undefined && received.size < 1000) received.set(event.eventId, notificationAt);
  return accepted;
};

async function until(label: string, maxMs: number, check: () => boolean) {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline && !check()) await delay(50);
  assert.ok(check(), `Timed out waiting for ${label}`);
}

const session = roomStreams(match);
let timer: ReturnType<typeof setInterval> | undefined;
try {
  await match.start("host");
  match.durationSec = 900;
  timer = setInterval(() => { match.crowd.tickStream(); session.tickVote(); }, 100);
  const start = performance.now();
  await session.connect("twitch", handle);
  assert.equal(lastStatus?.state, "connected", lastStatus?.message);
  report.connectedMs = Math.round(performance.now() - start);
  const paidEvents = [["bits", "Bits Cheer"], ["points", "Channel Points redemption"], ["subscription", "subscription event"]] as const;
  for (const [kind, label] of chatOnly ? [] : paidEvents) {
    await until("the Director cooldown to end", 25000, () => director.snapshot().cooldownLeftSec === 0);
    if (!samples.has(kind)) console.log(`Waiting for a ${label} from the authorized Twitch channel.`);
    await until(kind, 120000, () => samples.has(kind));
    assert.ok(samples.get(kind)! < 1500, `${kind} took longer than 1.5 seconds from receipt to execution`);
  }
  const voteDeadline = Date.now() + 120000;
  console.log("Waiting for !vote 1 in the authorized Twitch channel chat.");
  while (Date.now() < voteDeadline && !samples.has("vote")) {
    if (session.openVote()) voteReceivedAt = undefined;
    await delay(100);
  }
  assert.ok(samples.has("vote") && samples.get("vote")! < 1500, "No timely Twitch vote reached the local ballot");
  report.status = "passed";
} catch (error) {
  report.status = "failed";
  report.error = error instanceof Error ? error.message : "Unexpected error";
  throw error;
} finally {
  proto["notification"] = receiveNotification;
  clearInterval(timer);
  match.destroy();
  sweepRoomStreams(new Map());
  try {
    await until("room teardown", 4000, () => session.snapshot().some(s => s.platform === "twitch" && s.state === "disconnected"));
    report.roomDisconnected = true;
  } catch {
    report.roomDisconnected = false;
    report.status = "failed";
    process.exitCode = 1;
  }
  report.latencyMs = Object.fromEntries(samples);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
}
