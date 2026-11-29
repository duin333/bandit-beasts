import assert from "node:assert/strict";
import { mock } from "node:test";
import { PROFILES, type S2C } from "@bb/shared";
import { createIsolatedEnv } from "./e2e/harness.ts";
const iso = await createIsolatedEnv(); Object.assign(process.env, iso.env, { REPLAY_OFF: "1", NO_START_AUG: "1" });
const { Match } = await import("../src/game/match.ts");
const { openDb } = await import("../src/storage/kvdb.ts");
const matches: InstanceType<typeof Match>[] = [];
async function setup() {
  const messages: S2C[] = [];
  const match = new Match(`POL${matches.length}`, "duo", "host", true, PROFILES.hackathon_full, () => {}); matches.push(match);
  match.addPlayer("host", "Policy Host", "cat", false, m => messages.push(m));
  await match.start("host"); clearInterval((match as any).loop);
  return { match, messages };
}
try {
  const { match, messages } = await setup();
  match.crowd.director.setPolicy({ dropHypeThreshold: 40, paused: true }); match.crowd.hype = 50;
  match.crowd.tickStream(); assert.equal(messages.filter(m => m.t === "streamDrop").length, 0);
  assert.equal(match.crowd.director.snapshot().items.filter(e => e.action === "stream_drop").length, 1, "Custom Hype threshold enqueues a single held drop");
  match.crowd.tickStream(); assert.equal(match.crowd.director.snapshot().items.length, 1);
  match.crowd.director.setPolicy({ paused: false }); match.crowd.tickStream();
  assert.equal(messages.filter(m => m.t === "streamDrop").length, 1); assert.equal(match.crowd.hype, 50, "Custom crate threshold must not consume the event Hype meter");
  const blocked = await setup(); blocked.match.crowd.hype = 100; blocked.match.crowd.director.setPolicy({ paused: true });
  blocked.match.crowd.tick(); assert.equal(blocked.messages.filter(m => m.t === "crowdEvent").length, 0, "Pause applies to automatic Hype events too");
  blocked.match.crowd.director.setPolicy({ paused: false, disabledEvents: [...blocked.match.map.allowedEvents] }); blocked.match.crowd.hype = 100;
  blocked.match.crowd.tick(); assert.equal(blocked.messages.filter(m => m.t === "crowdEvent").length, 0, "Automatic Hype cannot bypass disabled event policy");
  const shared = await setup();
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    const crowd = shared.match.crowd;
    crowd.hype = 100;
    assert.ok(crowd.director.enqueue({ platform: "twitch", eventId: "test-bits", senderName: "Fan", rawLabel: "Bits", action: "spawn_crate", valueUsdEst: 2 }));
    crowd.tick();
    assert.equal(crowd.hype, 100, "Full Hype gives an already queued paid effect priority");
    crowd.tickStream();
    mock.timers.tick(17_999);
    crowd.tick();
    assert.equal(crowd.hype, 100, "Full Hype waits through the shared 18-second cooldown");
    mock.timers.tick(1);
    crowd.tick();
    assert.equal(crowd.hype, 0, "Full Hype runs when the shared cooldown expires");
  } finally { mock.timers.reset(); }
  console.log("✅ Stream policy: custom Hype drop threshold, pause/resume, one queued drop, Hype preserved, disabled automatic events");
} finally { for (const m of matches) m.destroy(); openDb(iso.dbPath).close(); await iso.cleanup(); }
