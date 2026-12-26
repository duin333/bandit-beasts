import assert from "node:assert/strict";
import { test } from "node:test";
import { LUCKY_WHEEL_SLOTS } from "@bb/shared";
import { wheelRewards } from "../../web/src/ui/screens/wheel-rewards";

test("wheel legend groups real prizes without changing the order used by the server", () => {
  const ids = LUCKY_WHEEL_SLOTS.map(s => s.id);
  const rows = wheelRewards(LUCKY_WHEEL_SLOTS);
  assert.deepEqual(rows.map(r => r.percent), [2, 5, 11, 34, 48]);
  assert.deepEqual(rows.map(r => r.prizes[0].kind), ["crate", "key", "key", "key", "key"]);
  assert.deepEqual(LUCKY_WHEEL_SLOTS.map(s => s.id), ids);
  assert.deepEqual(rows.flatMap(r => r.prizes.map(s => s.id)).sort(), ids.sort());
});

test("normalizes new weights and distributes rounding remainder", () => {
  const slots = LUCKY_WHEEL_SLOTS.map(s => ({...s, weight: 1}));
  slots[0].weight = 4;
  const rows = wheelRewards(slots);
  assert.equal(rows.find(r => r.rarity === "common")?.percent, 38.46);
  assert.equal(rows.reduce((n, r) => n + Math.round(r.percent * 100), 0), 10000);
  assert.deepEqual(wheelRewards([]), []);
});
