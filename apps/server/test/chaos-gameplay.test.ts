import assert from "node:assert/strict";
import RAPIER from "@dimforge/rapier3d-compat";
import {
  BOWLING, MAPS, MAP_IDS, MIMIC, POWER_PAD_RADIUS, POWER_PAD_RESPAWN, POWER_WEAPONS, PROFILES, buildPowerPads, chaosFloor,
  decodeSnapshot, encodeSnapshot, type MapId, type PowerWeaponKind, type S2C, type Snapshot, type V3,
} from "@bb/shared";
import { EMPTY_INPUT, Match, type Player } from "../src/game/match.ts";
import type { Treasure } from "../src/game/treasure.ts";

process.env.NO_START_AUG ??= "1";
process.env.REPLAY_OFF ??= "1";

const dt = 1 / 60;
const zero = { x: 0, y: 0, z: 0 };
const close = (n: number, expected: number, eps = 0.03) => assert.ok(Math.abs(n - expected) <= eps, `${n} != ${expected}`);
function overWire(snap: Snapshot) {
  const roster = snap.players.map(p => ({ id: p.id, name: p.name, animal: p.animal, team: p.team, bot: p.bot }));
  return decodeSnapshot(encodeSnapshot(snap, roster).buffer as ArrayBuffer, roster);
}
const body = (p: Player) => p.body!;
const place = (p: Player, [x, y, z]: V3) => {
  body(p).setTranslation({ x, y, z }, true);
  body(p).setLinvel(zero, true);
  p.hist.length = 0;
};

async function match(map: MapId = "foam_range") {
  const messages: S2C[] = [];
  const m = new Match("C3TEST", "duo", "host", false, PROFILES.hackathon_full, () => {}, map);
  for (const [id, team] of [["host", 0], ["ally", 0], ["enemy", 1], ["other", 1]] as const) {
    m.addPlayer(id, id, "bear", false, msg => { if (id === "host") messages.push(msg); }, team);
  }
  await m.start("host");
  const inside = m as unknown as {
    loop: ReturnType<typeof setInterval>;
    tick(dt: number): void;
    sendSnapshot(): void;
    projectileBoxes: { collider: RAPIER.Collider; half: { x: number; y: number; z: number } }[];
  };
  clearInterval(inside.loop);
  const host = m.players.get("host")!, ally = m.players.get("ally")!, enemy = m.players.get("enemy")!, other = m.players.get("other")!;
  for (const [i, p] of [host, ally, enemy, other].entries()) place(p, [25 + i * 5, 100, 0]);
  const snapshot = () => {
    inside.sendSnapshot();
    const result = messages.filter(msg => msg.t === "snap").at(-1);
    assert.ok(result?.t === "snap");
    return result as Snapshot;
  };
  const grant = (kind: PowerWeaponKind, p = host) => {
    const pad = m.chaos.pads.find(pad => pad.weapon === kind && pad.readyAt <= m.time)!;
    assert.ok(pad, kind);
    const [x, y, z] = pad.pos;
    place(p, [x, y + 0.95 * p.colliderScale, z]);
    m.chaos.update(0);
    assert.equal(m.chaos.weapon(p)?.kind, kind);
    return pad;
  };
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      m.time += dt;
      m.world.propagateModifiedBodyPositionsToColliders();
      m.chaos.update(dt);
    }
  };
  return { m, inside, host, ally, enemy, other, snapshot, grant, step, messages };
}

function treasure(id: number, p: V3, carrier: Player | null = null): Treasure {
  if (carrier) carrier.treasure = id;
  return {
    id, kind: "normal", state: carrier ? "carried" : "ground", p, vel: null, carrier: carrier?.id ?? null,
    sellProgress: 0, sellTeam: -1, stolenFrom: -1, landAt: 0, groundSince: 0, lockId: null, lockUntil: 0,
    announcedAt: 0, firstPickTeam: -1,
  };
}

assert.equal(MAP_IDS.length, 11);
for (const map of MAP_IDS) {
  const defs = buildPowerPads(MAPS[map]);
  assert.ok(defs.length >= 2 && defs.length <= 4, map);
  assert.equal(new Set(defs.map(p => p.weapon)).size, 3, map);
  for (const pad of defs) {
    assert.equal(pad.respawnSec, POWER_PAD_RESPAWN);
    assert.equal(chaosFloor(MAPS[map], pad.pos[0], pad.pos[2], POWER_PAD_RADIUS), pad.pos[1]);
  }
  const { m, grant, host, snapshot } = await match(map);
  const pad = grant("rocket");
  close(snapshot().powerPads!.find(p => p.id === pad.id)!.readyIn, POWER_PAD_RESPAWN);
  m.chaos.disarm(host);
  m.time = pad.readyAt - dt;
  m.chaos.update(0);
  assert.equal(m.chaos.weapon(host), undefined, map);
  m.time = pad.readyAt;
  m.chaos.update(0);
  assert.equal(m.chaos.weapon(host)?.ammo, POWER_WEAPONS.rocket.ammo, map);
  m.world.free();
}
console.log(`✅ power-pad placement and ${POWER_PAD_RESPAWN}-second respawn on all 11 maps`);

{
  const { m, inside, host, ally, enemy, other, grant, step, snapshot } = await match();
  const pad = m.chaos.pads.find(p => p.weapon === "rocket")!;
  place(host, [pad.pos[0], pad.pos[1] + 1, pad.pos[2]]);
  host.treasure = 999;
  m.chaos.update(0);
  assert.equal(m.chaos.weapon(host), undefined, "a carrier cannot take a power weapon");
  host.treasure = null;
  grant("rocket");
  place(host, [0, 100, 0]);
  place(enemy, [2.7, 100, 1.7]);
  place(other, [0, 100, 5.2]);
  place(ally, [-2.6, 100, 0.8]);
  enemy.stunImmuneUntil = 10;
  m.tr.list.push(treasure(1, [2.7, 100, 1.7], enemy));
  const wall = m.world.createCollider(RAPIER.ColliderDesc.cuboid(1.6, 2, 0.03).setTranslation(0, 100.4, 0.25));
  inside.projectileBoxes.push({ collider: wall, half: { x: 1.6, y: 2, z: 0.03 } });
  assert.ok(m.chaos.attack(host));
  close(m.chaos.projectileSnapshot()[0].v[2], 22);
  assert.equal(overWire(snapshot()).projectiles?.[0].kind, "rocket");
  assert.equal(m.chaos.weapon(host), undefined, "the single rocket is consumed");
  step();
  assert.equal(m.chaos.projectileSnapshot().length, 0, "rocket stops on a thin wall within one tick");
  assert.ok(body(enemy).linvel().x > 10 && body(enemy).linvel().y > 7);
  assert.equal(enemy.treasure, null, "rockets force a chest drop even during stun immunity");
  close(ally.dazedUntil - m.time, POWER_WEAPONS.rocket.daze);
  close(body(other).linvel().y, 0);
  assert.equal(m.isDazed(host), false, "self splash never stuns the shooter");
  assert.ok(overWire(snapshot()).fx.some(f => f.k === "explosion" && f.p[2] < 0.25 && f.slowmo));
  assert.deepEqual(m.chaos.awards(), [{ id: "friendlyHits", playerName: host.name, count: 1 }]);
  grant("rocket");
  place(host, [10, 100, 0]);
  const floor = m.world.createCollider(RAPIER.ColliderDesc.cuboid(3, 0.05, 3).setTranslation(10, 99.05, 0));
  inside.projectileBoxes.push({ collider: floor, half: { x: 3, y: 0.05, z: 3 } });
  host.input = { ...EMPTY_INPUT, pitch: 1 };
  assert.ok(m.chaos.attack(host));
  assert.equal(m.chaos.weapon(host), undefined);
  assert.equal(m.chaos.attack(host), false);
  step(4);
  assert.ok(body(host).linvel().y >= 7.4 && !m.isDazed(host), "aiming down produces a rocket jump");
  assert.ok(!snapshot().fx.some(f => f.slowmo), "Rocket Jump alone is not a multi-hit");
  m.world.free();
}
console.log("✅ rocket ammo, swept collision, knockback, chest drop and rocket jump");

{
  const { m, inside, host, ally, enemy, other, grant, step, snapshot } = await match();
  grant("hot_potato");
  place(host, [0, 100, 0]);
  place(enemy, [0, 100.7, 3]);
  place(ally, [10, 100, 0]);
  m.chaos.attack(host);
  close(Math.hypot(...m.chaos.projectileSnapshot()[0].v), 18);
  for (let i = 0; i < 23 && m.chaos.bombTime(enemy) === undefined; i++) step();
  close(m.chaos.bombTime(enemy)!, POWER_WEAPONS.hot_potato.fuse);
  close(overWire(snapshot()).players.find(p => p.id === enemy.id)!.bombT!, POWER_WEAPONS.hot_potato.fuse);
  assert.equal(m.chaos.passBomb(enemy, ally), false);
  const fuseEnds = m.time + POWER_WEAPONS.hot_potato.fuse;
  m.setInput(enemy.id, { ...EMPTY_INPUT, seq: 15, mx: 1 });
  m.setInput(other.id, { ...EMPTY_INPUT, seq: 15, mx: 1 });
  for (let i = 0; i < 34; i++) inside.tick(dt);
  close(body(enemy).linvel().x / body(other).linvel().x, 1.15);
  m.setInput(enemy.id, { ...EMPTY_INPUT, seq: 16 });
  place(enemy, [0, 100.7, 3]);
  place(ally, [0, 100.7, 3.9]);
  step();
  assert.equal(m.chaos.bombTime(enemy), undefined, "touch transfers the bomb after cooldown");
  close(m.chaos.bombTime(ally)!, fuseEnds - m.time, 0.04);
  place(enemy, [0, 100.7, 3]);
  place(ally, [0, 100.7, 4.45]);
  body(ally).setLinvel(zero, true);
  step(28);
  const before = m.time;
  ally.punchCd = 0;
  m.setInput(ally.id, { ...EMPTY_INPUT, seq: 25, yaw: Math.PI, punch: true });
  inside.tick(dt);
  assert.ok(m.time > before);
  assert.equal(m.chaos.bombTime(ally), undefined, "attack input transfers a bomb across punching range");
  close(m.chaos.bombTime(enemy)!, fuseEnds - m.time, 0.05);
  place(ally, [3.8, 100.7, 3]);
  place(other, [5.05, 100.7, 3]);
  m.time = fuseEnds + dt;
  m.chaos.update(0);
  assert.ok(m.isDazed(enemy) && m.isDazed(ally) && !m.isDazed(other));
  close(enemy.dazedUntil - m.time, POWER_WEAPONS.hot_potato.daze);
  assert.ok(overWire(snapshot()).fx.some(f => f.k === "explosion" && f.slowmo));
  assert.ok(m.chaos.awards().some(a => a.id === "bombsPassed" && a.count === 1));
  m.world.free();
}
console.log("✅ Hot Potato attaches, passes by contact and attack, keeps its fuse and explodes");

{
  // Lựu đạn ném trúng tường phải nảy bật ngược lại, rơi xuống sàn và lăn (không bao giờ dính tường)
  const { m, inside, host, grant, step } = await match();
  grant("hot_potato");
  place(host, [0, 100, 0]);
  const wall = m.world.createCollider(RAPIER.ColliderDesc.cuboid(3, 4, 0.2).setTranslation(0, 101.5, 2.5));
  const floor = m.world.createCollider(RAPIER.ColliderDesc.cuboid(6, 0.1, 6).setTranslation(0, 99.0, 0));
  inside.projectileBoxes.push(
    { collider: wall, half: { x: 3, y: 4, z: 0.2 } },
    { collider: floor, half: { x: 6, y: 0.1, z: 6 } },
  );
  host.input = { ...EMPTY_INPUT, yaw: 0, pitch: 0.3 };
  assert.ok(m.chaos.attack(host));
  // Bay tới tường (z ≈ 2.3) rồi bật ngược (vz < 0)
  let bounced = false;
  for (let i = 0; i < 30; i++) {
    step();
    const s = m.chaos.projectileSnapshot()[0];
    assert.ok(s, "grenade should still be alive before fuse ends");
    if (s.v[2] < -2) { bounced = true; break; }
  }
  assert.ok(bounced, "grenade must bounce back off vertical wall instead of sticking");
  const afterWallZ = m.chaos.projectileSnapshot()[0].p[2];
  step(60); // rơi xuống sàn và lăn lùi xa tường
  const settled = m.chaos.projectileSnapshot()[0];
  assert.ok(settled, "grenade still alive before 2.6s fuse");
  assert.ok(settled.p[2] < afterWallZ - 0.8, `grenade must roll away from wall (${settled.p[2].toFixed(2)} vs ${afterWallZ.toFixed(2)})`);
  assert.ok(settled.p[1] < 99.6 && settled.p[1] > 99.2, `grenade must fall onto floor (y=${settled.p[1].toFixed(2)})`);
  m.world.free();
}
console.log("✅ Hot Potato bounces off vertical walls, falls under gravity and rolls on floor without sticking");

{
  const { m, host, ally, enemy, other, grant, snapshot } = await match();
  grant("blower");
  place(host, [0, 100, 0]); place(enemy, [0, 100, 5.9]);
  place(other, [2.6, 100, 3]); place(ally, [0, 100, 3.8]);
  const loose = treasure(1, [1, 100, 4]);
  const carried = treasure(2, [0, 100, 3.8], ally);
  m.tr.list.push(loose, carried);
  assert.ok(m.chaos.attack(host));
  assert.equal(m.chaos.weapon(host)?.ammo, 2);
  close(body(enemy).linvel().z, 15);
  close(body(enemy).linvel().y, 4.5);
  close(body(other).linvel().z, 0);
  close(body(ally).linvel().z, 0);
  assert.ok(body(host).linvel().z < 0);
  assert.deepEqual(loose.vel, [0, 4.5, 15]);
  assert.deepEqual(carried.vel, [0, 4.5, 15]);
  assert.equal(ally.treasure, null);
  assert.ok(snapshot().fx.some(f => f.k === "blower"));
  m.daze(host, enemy, 0.9);
  assert.equal(m.chaos.weapon(host), undefined, "daze clears the remaining ammo");
  m.world.free();
}
console.log("✅ blower cone, recoil, loose/carried chest and loss on daze");

{
  const { m, inside, host, ally, enemy, other, snapshot, messages } = await match();
  place(host, [0, 100, 0]); place(ally, [0, 100, 1.15]);
  place(enemy, [0, 101.15, 4.2]); place(other, [10, 100, 0]);
  m.tr.list.push(treasure(3, [0, 100, 1.15], ally));
  m.setInput(host.id, { ...EMPTY_INPUT, seq: 1, grab: true });
  inside.tick(dt);
  assert.equal(host.grabTarget, ally.id);
  assert.equal(ally.treasure, 3, "a grabbed ally keeps the carried chest");
  m.setInput(host.id, { ...EMPTY_INPUT, seq: 2, grab: true, punch: true });
  inside.tick(dt);
  assert.equal(host.grabTarget, null);
  assert.ok(m.chaos.isCannonball(ally));
  close(body(ally).linvel().z, BOWLING.speed, 0.2);
  assert.ok(body(ally).linvel().y > 6);
  for (let i = 0; i < 18 && !m.isDazed(enemy); i++) inside.tick(dt);
  assert.ok(m.isDazed(enemy));
  close(enemy.dazedUntil - m.time, BOWLING.daze);
  assert.equal(ally.treasure, 3);
  snapshot();
  assert.ok(messages.some(msg => msg.t === "snap" && msg.fx.some(f => f.k === "bowling" && f.by === host.id && f.id === enemy.id)));
  assert.equal(m.chaos.launchPlayer(host, other), false, "a standing enemy is not a cannonball");
  assert.equal(m.chaos.launchPlayer(host, enemy), true, "a dazed enemy can be launched");
  m.world.free();
}
console.log("✅ real grab/attack input, chest carrier throw, Bowling Strike and enemy eligibility");

for (const branch of ["arming", "fleeing"] as const) {
  const { m, host, ally, enemy, grant, step, snapshot } = await match();
  grant("rocket", ally);
  place(ally, [25, 100, 0]);
  m.time = MIMIC.interval - dt;
  m.chaos.update(0);
  assert.equal(m.chaos.mimicSnapshot().length, 0);
  step();
  const mimics = m.chaos.mimicSnapshot();
  assert.equal(mimics.length, 1);
  step(160);
  const original = m.chaos.mimicSnapshot().find(t => t.id === mimics[0].id)!;
  assert.ok(original.p[1] < mimics[0].p[1] - 9, "the parachute lands before the mimic can trigger");
  const [x, y, z] = original.p;
  place(host, [x, y + 0.55, z - 0.6]);
  place(enemy, [x + 2.7, y + 0.55, z]);
  m.rand = () => branch === "arming" ? 0.1 : 0.9;
  m.chaos.update(0);
  assert.equal(host.treasure, null);
  assert.ok(m.isDazed(host), "Mimic bites and dazes the player who opens it");
  assert.equal(m.chaos.mimicSnapshot().find(t => t.id === original.id)?.mimicState, branch);
  const snap = snapshot();
  const roundTrip = overWire(snap);
  assert.deepEqual(roundTrip.powerPads, snap.powerPads);
  assert.equal(roundTrip.players.find(p => p.id === ally.id)?.pw?.ammo, POWER_WEAPONS.rocket.ammo);
  assert.equal(roundTrip.treasures.find(t => t.id === original.id)?.mimicState, branch);
  if (branch === "fleeing") {
    step(30);
    const moved = m.chaos.mimicSnapshot().find(t => t.id === original.id)!;
    assert.ok(Math.hypot(moved.p[0] - x, moved.p[2] - z) > 0.7);
    assert.ok(m.isDazed(enemy), "active Mimic chases and bites nearby players");
    m.time += MIMIC.flee;
    m.chaos.update(0);
    assert.ok(snapshot().fx.some(f => f.k === "mimic_pop" && f.v === 2));
  } else {
    m.time += MIMIC.fuse + dt;
    m.chaos.update(0);
    assert.ok(body(host).linvel().y > 0 && body(enemy).linvel().y > 0);
    assert.ok(m.isDazed(enemy), "Mimic explosion dazes players inside its larger blast radius");
    assert.ok(snapshot().fx.some(f => f.k === "explosion" && f.v === MIMIC.radius && !f.slowmo));
  }
  assert.ok(m.chaos.awards().some(a => a.id === "mimicsOpened" && a.playerName === host.name && a.count === 1));
  assert.ok(!m.chaos.mimicSnapshot().some(t => t.id === original.id));
  m.world.free();
}
console.log("✅ Mimic spawn, reveal, explosion/flee branches, despawn and binary snapshot");

{
  const { m, host, ally, enemy, other, snapshot, step } = await match();
  place(host, [10, 100, 0]);
  place(ally, [0, 100, 0]);
  place(enemy, [0.4, 100, 0.8]);
  place(other, [-0.4, 100, 0.8]);
  assert.ok(m.chaos.launchPlayer(host, ally));
  step();
  const hits = overWire(snapshot()).fx.filter(f => f.k === "bowling");
  assert.equal(hits.length, 2);
  assert.equal(hits.filter(f => f.slowmo).length, 1, "one cue per throw for two distinct opponents");
  step(2);
  assert.equal(snapshot().fx.filter(f => f.k === "bowling").length, 0);
  assert.deepEqual(m.chaos.awards(), [{ id: "bowlingHits", playerName: host.name, count: 2 }]);
  m.world.free();
}

{
  const { m, inside, host, ally, enemy, messages, snapshot } = await match();
  m.durationSec = 90;
  m.time = 84;
  m.checkWin(host.team);
  assert.ok(!snapshot().fx.some(f => f.slowmo), "normal score outside the final five seconds");
  m.time = 85;
  m.checkWin(host.team);
  assert.ok(overWire(snapshot()).fx.some(f => f.k === "photo_finish" && f.slowmo));
  assert.equal(m.state, "playing");
  place(enemy, [10, -100, 0]);
  inside.tick(dt);
  m.chaos.count(host, "bowlingHits");
  m.chaos.count(host, "bowlingHits");
  m.chaos.count(ally, "bombsPassed");
  m.chaos.count(host, "bombsPassed");
  m.chaos.count(host, "mimicsOpened");
  m.durationSec = 200;
  const start = messages.find(msg => msg.t === "start");
  assert.ok(start?.t === "start");
  m.tr.telemetry.sold[host.team] = start.target;
  m.checkWin(host.team);
  const endIndex = messages.findIndex(msg => msg.t === "end");
  assert.ok(endIndex > 0);
  const end = messages[endIndex];
  assert.equal(m.state, "ended", "the server finishes immediately");
  const finalSnap = messages.slice(0, endIndex).filter(msg => msg.t === "snap").at(-1);
  assert.ok(finalSnap?.t === "snap");
  close(finalSnap.time, m.time, 0.0001);
  assert.ok(overWire(finalSnap).fx.some(f => f.k === "photo_finish" && f.slowmo));
  assert.deepEqual(end.t === "end" && end.awards, [
    { id: "bowlingHits", playerName: host.name, count: 2 },
    { id: "ringOuts", playerName: enemy.name, count: 1 },
    { id: "bombsPassed", playerName: ally.name, count: 1 },
  ]);
  m.world.free();
}
console.log("✅ C4 Bowling cue, late/decisive photo finish and deterministic match awards");
