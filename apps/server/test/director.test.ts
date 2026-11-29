import assert from "node:assert/strict";
import { DIRECTOR_LIMITS, DEFAULT_STREAMER_POLICY, sanitizeStreamText, type StreamTriggerEvent } from "@bb/shared";
import { ChaosDirector } from "../src/stream/director.js";

const event = (eventId: string, action: StreamTriggerEvent["action"] = "trigger_event"): StreamTriggerEvent => ({
  eventId, platform: "tiktok", senderName: "Fan", action, preferredEvent: "quake", valueUsdEst: 1, rawLabel: "Rose",
});
const playing = (now: number, extra = {}) => ({ now, playing: true, remainingSec: 100, activeEvents: [] as string[], ...extra });

// Small gifts are batched, every accepted gift is represented, and packets stay bounded.
const fired: StreamTriggerEvent[] = [];
let largestQueue = 0;
const d = new ChaosDirector({ execute: e => fired.push(e), onQueue: q => { largestQueue = Math.max(largestQueue, q.items.length); } });
for (let i = 0; i < 50; i++) {
  assert.equal(d.enqueue(event(`gift-${i}`, "cheer_burst"), i * 100), true);
  d.tick(playing(i * 100));
}
d.tick(playing(5500));
assert.ok(fired.length <= 10 && fired.length > 0);
assert.equal(fired.reduce((n, e) => n + (e.count ?? 1), 0), 50);
assert.equal(fired.reduce((n, e) => n + e.valueUsdEst, 0), 50);
assert.ok(largestQueue <= DIRECTOR_LIMITS.maxQueueLen);
assert.equal(d.enqueue(event("gift-0", "cheer_burst"), 6000), false, "Replay must not execute again");

// Cooldown is global across platforms and heavy action types; safe mode retains pending gifts.
fired.length = 0; d.clear();
assert.equal(d.enqueue(event("first"), 0), true); d.tick(playing(0));
assert.equal(fired.length, 1);
d.enqueue({ ...event("second", "stream_drop"), platform: "twitch" }, 1);
d.tick(playing(17999)); assert.equal(fired.length, 1);
d.tick(playing(18000, { remainingSec: 29 })); assert.equal(fired.length, 1);
assert.equal(d.snapshot(18000).items.length, 1);
d.setPolicy({ safeLast30s: false }); d.tick(playing(18001, { remainingSec: 29 }));
assert.equal(fired.length, 2);
d.setPolicy({ paused: true }); d.enqueue(event("paused"), 36001); d.tick(playing(36001));
assert.equal(fired.length, 2);
d.setPolicy({ paused: false }); d.tick(playing(36001, { activeEvents: ["wind"] }));
assert.equal(fired.length, 2, "Quake cannot overlap wind");
d.tick(playing(36002)); assert.equal(fired.length, 3);

// A disabled event cannot be smuggled in through the queue; no major effect fires in a lobby.
d.clear(); fired.length = 0;
d.setPolicy({ ...DEFAULT_STREAMER_POLICY, disabledEvents: ["quake"] });
assert.equal(d.enqueue(event("disabled"), 0), false);
d.setPolicy({ disabledEvents: [] }); d.enqueue(event("lobby"), 0);
d.tick(playing(0, { playing: false })); assert.equal(fired.length, 0);
d.tick(playing(0)); assert.equal(fired.length, 1);

// Bound the queue without allowing an already rejected event ID to be replayed later.
d.clear(); fired.length = 0;
for (let i = 0; i < 12; i++) assert.equal(d.enqueue(event(`queued-${i}`), 0), true);
assert.equal(d.enqueue(event("overflow"), 0), false);
d.tick(playing(0));
assert.equal(d.enqueue(event("overflow"), 1), true, "Capacity rejection must allow provider retry");
assert.equal(d.snapshot(1).items.length, 12);

// A quote owns a slot without appearing as a paid event or blocking existing events.
d.clear();
assert.equal(d.reserveDonation("quote", 500, 0), true);
for (let i = 0; i < 11; i++) assert.equal(d.enqueue(event(`burst-${i}`), 0), true);
assert.equal(d.enqueue(event("would-take-paid-slot"), 1), false);
assert.equal(d.snapshot(1).items.length, 11);
const paid = { ...event("receipt"), platform: "solana", donatePack: "call" } as const;
assert.equal(d.enqueue(paid, 2, "wrong-nonce"), false);
assert.equal(d.enqueue(paid, 2, "quote"), true);
assert.equal(d.enqueue(paid, 3, "quote"), false);
assert.equal(d.snapshot(3).items.length, 12);
d.clear();
assert.equal(d.reserveDonation("expired", 500, 0), true);
for (let i = 0; i < 12; i++) assert.equal(d.enqueue(event(`after-expiry-${i}`), 500), true);

// Queued caller objects and public snapshots cannot mutate authoritative state.
d.clear(); const input = event("immutable"); d.enqueue(input, 0); input.preferredEvent = "wind";
const publicView = d.snapshot(0); publicView.items[0].senderName = "Changed";
d.tick(playing(0)); assert.equal(fired.at(-1)?.preferredEvent, "quake"); assert.equal(fired.at(-1)?.senderName, "Fan");
assert.equal(sanitizeStreamText("  Go team! +100  "), "Go team! +100");
assert.ok(!sanitizeStreamText('<img src=x onerror="alert(1)"> hi\u202e').includes("<"));
assert.equal(sanitizeStreamText("a".repeat(200)).length, 80);
assert.ok(!sanitizeStreamText("fuck").includes("fuck"));

// Callback errors must not escape into the physics tick or retry the same effect.
const errors: unknown[] = [];
const broken = new ChaosDirector({ execute: () => { throw new Error("effect failed"); }, onError: e => errors.push(e) });
broken.enqueue(event("broken"), 0); assert.doesNotThrow(() => broken.tick(playing(0)));
broken.tick(playing(18000)); assert.equal(errors.length, 1);
assert.equal(broken.snapshot(18000).items.length, 0);
// Safe Mode gifts, policy, replay protection and the global cooldown survive a rematch.
const before = new ChaosDirector({ execute: e => fired.push(e) });
const after = new ChaosDirector({ execute: e => fired.push(e) });
before.enqueue(event("already-fired"), 0); before.tick(playing(0));
before.setPolicy({ paused: true }); before.enqueue(event("held-for-next"), 1);
before.carryTo(after, 1000);
assert.equal(before.snapshot(1000).items.length, 0);
assert.equal(after.snapshot(1000).items.length, 1);
assert.equal(after.policy.paused, true);
assert.equal(after.enqueue(event("already-fired"), 1000), false);
before.clear(); // Disposing the previous match must not erase the new queue.
after.setPolicy({ paused: false }); const count = fired.length;
after.tick(playing(17999)); assert.equal(fired.length, count);
after.tick(playing(18000)); assert.equal(fired.length, count + 1);
assert.equal(fired.at(-1)?.eventId, "held-for-next");
console.log("✅ Chaos Director: batching, dedupe, cooldown, cap, policy, safe mode, conflict guards, sanitization, isolation");
