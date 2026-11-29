import assert from "node:assert/strict";
import { spawnIsolatedServer, WsClient } from "./e2e/harness.ts";

const srv = await spawnIsolatedServer({ NO_START_AUG: "1" });
const clients: WsClient[] = [];
const connect = async () => { const c = await WsClient.connect(srv.wsUrl); clients.push(c); await c.waitForMsg("welcome"); return c; };
try {
  const host = await connect();
  host.sendRaw({ t: "create", name: "Stream Host", animal: "bear", mode: "duo", bots: true, map: "moon_base" });
  const lobby = await host.waitForMsg("lobby");
  host.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
  const key = await host.waitForMsg("overlayKey");
  const overlay = await connect(); overlay.sendRaw({ t: "overlaySub", code: lobby.code, key: key.key });
  await overlay.waitForMsg("hype");
  host.sendRaw({ t: "start" }); await host.waitForMsg("start");
  const viewer = await connect(); viewer.sendRaw({ t: "spectate", code: lobby.code, fid: "stream-test-viewer" }); await viewer.waitForMsg("start");
  const trigger = { t: "streamTestTrigger", platform: "tiktok", action: "trigger_event", preferredEvent: "ice_floor", senderName: '<img src=x onerror="boom">Fan', valueUsdEst: 1, rawLabel: "Test Gift", message: '<script>alert(1)</script>Go!' };
  viewer.sendRaw(trigger);
  const denied = await viewer.waitForMsg("error"); assert.equal(denied.code, "STREAM_DENIED");
  const at = Date.now(); host.sendRaw(trigger);
  await viewer.waitForMsg(m => m.t === "crowdEvent" && m.option === "ice_floor");
  const alert = await overlay.waitForMsg("streamAlert");
  assert.ok(Date.now() - at < 1500);
  const ev = alert.event as { senderName: string; message: string; simulated: boolean };
  assert.equal(ev.senderName, "Fan"); assert.ok(!ev.message.includes("<")); assert.equal(ev.simulated, true);
  await overlay.waitForMsg("chaosQueue"); await overlay.waitForMsg("donated");
  // Rejected malformed input cannot crash the physics loop or execute an arbitrary event.
  host.sendRaw({ ...trigger, preferredEvent: "not_a_real_event" });
  assert.equal((await host.waitForMsg("error")).code, "STREAM_INVALID");
  host.sendRaw({ ...trigger, eventId: "drop-replay", action: "stream_drop", preferredEvent: undefined });
  // New major effects wait for the shared 18s cooldown. A separate room proves direct drop handling.
  const host2 = await connect(); host2.sendRaw({ t: "create", name: "Drop Host", animal: "cat", bots: true });
  await host2.waitForMsg("lobby"); host2.sendRaw({ t: "start" }); await host2.waitForMsg("start");
  host2.sendRaw({ ...trigger, action: "stream_drop", preferredEvent: undefined });
  const drop = await host2.waitForMsg("streamDrop"); assert.equal((drop.drop as { triggeredBy: string }).triggeredBy, "Fan");
  console.log("✅ Stream WS: host authorization, real match effect, overlay alert/queue, sanitization, simulator marker, malformed event rejection, stream drop");
} finally { await Promise.all(clients.map(c => c.close())); await srv.close(); }
