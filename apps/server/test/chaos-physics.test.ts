import assert from "node:assert/strict";
import RAPIER from "@dimforge/rapier3d-compat";
import { ANIMALS, ANIMAL_ATTACK, FX, FX_SLOTS, FOAM, PHYS, PROFILES, SKINS, resolveFxSlots, stepHorizontalVel } from "@bb/shared";
import { ATTACK_SECONDS, speciesAttackClip } from "../../web/src/engine/clips.ts";
import { HIT_STOP_MS, SLOW_MOTION_MS, SlowMotionClock, smoothDamp } from "../../web/src/engine/game-feel.ts";
import { Match, type Player } from "../src/game/match.ts";
import { rayVsExpandedAABB } from "../src/game/swept-sphere.ts";

const dt = 1 / 60;
const zero = { x: 0, y: 0, z: 0 };
const near = (actual: number, expected: number, eps = 1e-4) =>
  assert.ok(Math.abs(actual - expected) < eps, `expected ${actual} ≈ ${expected}`);

// Slab entry, reverse direction, partial sweeps and motion parallel to a slab.
const box = { x: 0.25, y: 0, z: 0 };
const half = { x: 0.05, y: 1, z: 1 };
near(rayVsExpandedAABB(zero, { x: 0.5, y: 0, z: 0 }, box, half, 0.05)!, 0.3);
near(rayVsExpandedAABB({ x: 0.5, y: 0, z: 0 }, { x: -0.5, y: 0, z: 0 }, box, half, 0.05)!, 0.3);
assert.equal(rayVsExpandedAABB(zero, { x: 0.1, y: 0, z: 0 }, box, half, 0.05), null);
assert.equal(rayVsExpandedAABB({ x: 0, y: 2, z: 0 }, { x: 0.5, y: 0, z: 0 }, box, half, 0.05), null);

// Run the real projectile and impulse paths with isolated fixtures above the arena.
const match = new Match("C1PHYS", "duo", "host", true, PROFILES.hackathon_full, () => {}, "foam_range");
match.addPlayer("host", "Host", "panda", false, () => {});
match.addPlayer("opponent", "Opponent", "rabbit", false, () => {}, 1);
await match.start("host");
const test = match as unknown as {
  loop: ReturnType<typeof setInterval>;
  foamRespawn: number;
  foamProj: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: string; life: number }>;
  projectileBoxes: { collider: RAPIER.Collider; half: RAPIER.Vector }[];
  updateFoam(dt: number): void;
  hit(from: Player, to: Player, dir: { x: number; z: number }, force: number, up: number): boolean;
  syncCarrierMass(p: Player): void;
};
clearInterval(test.loop);
test.foamRespawn = Infinity;

const host = match.players.get("host")!;
const opponent = match.players.get("opponent")!;
assert.ok(opponent);
for (const [i, player] of [...match.players.values()].entries()) {
  player.body!.setTranslation({ x: 0, y: 200 + i * 10, z: 0 }, true);
}
const fixture = (x: number, y: number, z: number, half: RAPIER.Vector) => {
  const ground = match.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
  const collider = match.world.createCollider(RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z), ground);
  test.projectileBoxes.push({ collider, half });
  return collider;
};
const wall = fixture(0, 100, 0.25, { x: 2, y: 2, z: 0.05 });
const floor = fixture(5, 100.25, 0, { x: 2, y: 0.05, z: 2 });
const shoot = (x: number, y: number, z: number, vx: number, vy: number, vz: number) => {
  test.foamProj = [{ x, y, z, vx, vy, vz, owner: host.id, life: 1 }];
  test.updateFoam(dt);
  return test.foamProj.length;
};
assert.equal(shoot(0, 100, 0, 0, 0, FOAM.speed), 0, "foam stops at a thin wall between endpoints");
assert.equal(shoot(5, 100.50, 0, 0, -FOAM.speed, 0), 0, "foam stops at a thin floor between endpoints");
wall.setEnabled(false);
assert.equal(shoot(0, 100, 0, 0, 0, FOAM.speed), 1, "disabled walls let foam pass");
wall.setEnabled(true);

const body = opponent.body!;
body.setTranslation({ x: 10, y: 100, z: 0 }, true);
body.setLinvel(zero, true);
const baseMass = body.mass();
assert.notEqual(baseMass, host.body!.mass(), "animal mass affects its rigid body");
assert.ok(test.hit(host, opponent, { x: 1, z: 0 }, PHYS.punchImpulse, 2));
const normalKick = body.linvel();
assert.ok(normalKick.x > 0 && normalKick.y > 0);
near(normalKick.z, 0);
body.setLinvel(zero, true);
opponent.treasure = 0;
opponent.dmgLog = [];
assert.ok(test.hit(host, opponent, { x: 1, z: 0 }, PHYS.punchImpulse, 2));
near(body.mass() / baseMass, 1.35);
near(normalKick.x / body.linvel().x, 1.35);
opponent.treasure = null;
test.syncCarrierMass(opponent);
near(body.mass(), baseMass);
const takeoffY = body.translation().y;
for (let i = 0; i < 10; i++) match.world.step();
assert.ok(body.translation().x > 10 && body.translation().y > takeoffY);
for (let i = 0; i < 25; i++) match.world.step();
assert.ok(body.linvel().y < 0 && body.translation().y < takeoffY, "gravity bends the launch back down");

// A fast falling capsule must stop on the thin floor using the match's native CCD.
body.setTranslation({ x: 5, y: 101.5, z: 0 }, true);
body.setLinvel({ x: 0, y: -80, z: 0 }, true);
match.world.step();
assert.ok(floor.isEnabled() && body.translation().y > 101.1, "CCD keeps the capsule above the floor");
body.setTranslation({ x: 0, y: 100, z: -0.6 }, true);
body.setLinvel({ x: 0, y: 0, z: 30 }, true);
for (let i = 0; i < 4; i++) match.world.step();
assert.ok(body.translation().z < 0.2, "CCD keeps the launched capsule in front of the wall");

// Head-on contact conserves the direction of net momentum and separates the capsules.
match.world.gravity = zero;
const heavyBody = host.body!;
heavyBody.setTranslation({ x: -0.55, y: 120, z: 0 }, true);
body.setTranslation({ x: 0.55, y: 120, z: 0 }, true);
heavyBody.setLinvel({ x: 6, y: 0, z: 0 }, true);
body.setLinvel({ x: -6, y: 0, z: 0 }, true);
for (let i = 0; i < 8; i++) match.world.step();
assert.ok(body.translation().x - heavyBody.translation().x > 0.9, "contact separates both capsule centers");
assert.ok(body.linvel().x > heavyBody.linvel().x, "restitution leaves separating velocities");
near(heavyBody.mass() * (heavyBody.linvel().x - 6) + body.mass() * (body.linvel().x + 6), 0, 0.015);

const [ground] = stepHorizontalVel(0, 0, 20, 0, true, true, false, dt);
const [air] = stepHorizontalVel(0, 0, 20, 0, true, false, false, dt);
near(air / ground, 0.45);
const [dry] = stepHorizontalVel(10, 0, 0, 0, false, true, false, dt);
const [ice] = stepHorizontalVel(10, 0, 0, 0, false, true, true, dt);
assert.ok(dry < ice, "ice preserves more momentum");

const values = [30, 60, 120].map(fps => {
  const state = { x: 0, v: 0 };
  for (let frame = 0; frame < fps / 2; frame++) {
    smoothDamp(state, 1, 0.14, 1 / fps);
    assert.ok(state.x >= 0 && state.x <= 1, "a critically damped step does not overshoot");
  }
  return state;
});
for (const value of values) {
  near(value.x, values[0].x);
  near(value.v, values[0].v);
}
assert.equal(HIT_STOP_MS, 45);
console.log("✅ C1 physics, CCD and frame-rate-independent spring");

for (const fps of [30, 60, 120]) {
  const visual = new SlowMotionClock();
  const start = 1_000;
  visual.trigger(start);
  let prev = visual.at(start);
  for (let frame = 1; frame <= fps * 1.2; frame++) {
    const now = start + frame * 1_000 / fps;
    const at = visual.at(now);
    assert.ok(at >= prev && at <= now, "presentation never rewinds or overtakes real time");
    if (now <= start + SLOW_MOTION_MS) near(at - prev, 0.35 * 1_000 / fps, 1e-9);
    prev = at;
  }
  near(visual.at(start + SLOW_MOTION_MS) - start, 140, 1e-9);
  near(visual.at(start + 1_200), start + 1_200, 1e-9);
  visual.trigger(start + 1_300);
  visual.trigger(start + 1_400, true);
  assert.equal(visual.remaining(start + 1_400), 300, "a second cue cannot prolong an active highlight");
  visual.reset();
  assert.equal(visual.at(start + 1_501), start + 1_501);
}
console.log("✅ C4 slow motion, real-time duration and continuous recovery at 30/60/120 FPS");

assert.deepEqual(Object.keys(ANIMAL_ATTACK).sort(), Object.keys(ANIMALS).sort());
const styles = [...new Set(Object.values(ANIMAL_ATTACK))];
assert.equal(styles.length, 4);
for (const style of styles) for (const left of [false, true]) {
  const attack = speciesAttackClip(style, left);
  const scale = attack.tracks.find(t => t.name.endsWith(".scale"))!;
  const arm = attack.tracks.find(t => t.name === (left ? "shoulderL" : "shoulderR") + ".position")!;
  assert.ok(arm.values[8] > 0.14);
  assert.ok(arm.values.slice(-3).every(value => value === 0));
  assert.equal(attack.duration, ATTACK_SECONDS);
  near(scale.times[1] / ATTACK_SECONDS, 0.2);
  near(scale.times[3] / ATTACK_SECONDS, 0.45);
  near(Math.max(...scale.values), 0.35);
  assert.ok(scale.values.slice(-3).every(value => value === 0));
}
assert.equal(new Set(Object.values(SKINS).map(s => s.shader)).size, 6);
for (const slot of FX_SLOTS) assert.equal(Object.values(FX).filter(f => f.slot === slot).length, 10);
assert.deepEqual(resolveFxSlots(undefined, "stars"), { head: "stars" });
assert.deepEqual(resolveFxSlots({}, "stars"), {});
assert.deepEqual(resolveFxSlots({ head: "bubbles", body_hand: "flames", footprint: "leaves" }, "stars", id => id !== "flames"), { footprint: "leaves" });
assert.deepEqual(resolveFxSlots(Object.create({ head: "stars" }), "__proto__"), {});
console.log("✅ C5 27 species, four attack curves, six shader families and compatible effect slots");
