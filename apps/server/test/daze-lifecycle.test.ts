import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { decodeSnapshot, encodeSnapshot, PROFILES, type S2C, type Snapshot } from "@bb/shared";
import { EMPTY_INPUT, Match, type Player } from "../src/game/match.ts";
import { createDazeAnimState, stepDazeAnim, type DazeTraceEntry } from "../../../apps/web/src/engine/daze-anim.ts";

process.env.NO_START_AUG ??= "1";
process.env.REPLAY_OFF ??= "1";

const dt = 1 / 60;

async function setupMatch() {
  const messages: S2C[] = [];
  const m = new Match("C2DAZE", "duo", "host", false, PROFILES.hackathon_full, () => {}, "foam_range");
  m.addPlayer("host", "Host", "bear", false, (msg) => messages.push(msg), 0);
  m.addPlayer("ally", "Ally", "panda", false, () => {}, 0); // panda has heal skill
  m.addPlayer("enemy", "Enemy", "fox", false, () => {}, 1);
  m.addPlayer("other", "Other", "rabbit", false, () => {}, 1);
  await m.start("host");
  const inside = m as unknown as {
    loop: ReturnType<typeof setInterval>;
    tick(dt: number): void;
    sendSnapshot(): void;
  };
  clearInterval(inside.loop);
  const host = m.players.get("host")!;
  const ally = m.players.get("ally")!;
  const enemy = m.players.get("enemy")!;
  const other = m.players.get("other")!;
  const place = (p: Player, x: number, y: number, z: number) => {
    p.body!.setTranslation({ x, y, z }, true);
    p.body!.setLinvel({ x: 0, y: 0, z: 0 }, true);
    p.hist.length = 0;
  };
  place(host, 0, 100, 0);
  place(ally, 1.5, 100, 0);
  place(enemy, 0, 100, 1.4);
  place(other, 10, 100, 0);
  const snap = (): Snapshot => {
    inside.sendSnapshot();
    const s = messages.filter((x) => x.t === "snap").at(-1);
    assert.ok(s && s.t === "snap");
    return s as Snapshot;
  };
  return { m, inside, host, ally, enemy, other, place, snap };
}

// 1. Consecutive hits during daze CANNOT shorten deadline, dmgLog does not pile up, and recovery resets rotation upright
{
  const { m, inside, host, enemy, snap } = await setupMatch();
  m.daze(enemy, host, 2.0);
  assert.ok(m.isDazed(enemy), "enemy enters daze");
  const initialDeadline = enemy.dazedUntil;
  assert.ok(initialDeadline - m.time >= 1.5, "initial daze duration applied");

  // Consecutive shorter hits (head 0.6s, leg 0.3s, bowling) must NOT shorten dazedUntil
  m.daze(enemy, host, 0.3);
  m.daze(enemy, host, 0.6);
  assert.equal(enemy.dazedUntil, initialDeadline, "shorter consecutive daze calls cannot shorten deadline");
  assert.ok(
    m.dazeTrace.some((e) => e.playerId === enemy.id && e.action === "blocked" && e.reason === "already_dazed"),
    "trace records blocked/already_dazed",
  );

  // Verify snapshot JSON + binary round-trip preserves dazed=true
  const s1 = snap();
  const roster = s1.players.map((p) => ({ id: p.id, name: p.name, animal: p.animal, team: p.team, bot: p.bot }));
  const bin = decodeSnapshot(encodeSnapshot(s1, roster).buffer as ArrayBuffer, roster);
  assert.equal(bin.players.find((p) => p.id === enemy.id)?.dazed, true, "binary snapshot preserves dazed=true");

  // Tilt body artificially while dazed, then step until natural expiry
  enemy.body!.setRotation({ x: 0.5, y: 0.2, z: 0.4, w: 0.74 }, true);
  while (m.time < initialDeadline + dt) inside.tick(dt);
  assert.equal(m.isDazed(enemy), false, "enemy recovers after deadline");
  assert.equal(enemy.dazedUntil, 0, "dazedUntil cleared on expiry");
  const rot = enemy.body!.rotation();
  assert.ok(Math.abs(rot.x) < 0.01 && Math.abs(rot.z) < 0.01 && Math.abs(rot.w - 1) < 0.01, "rotation reset upright on daze recovery");
  assert.ok(m.time < enemy.stunImmuneUntil, "post-daze stun immunity active");
  assert.ok(
    m.dazeTrace.some((e) => e.playerId === enemy.id && e.action === "end" && e.reason === "end_expired"),
    "trace records end_expired",
  );

  // Hit during immunity is blocked and logged
  m.daze(enemy, host, 1.5);
  assert.equal(m.isDazed(enemy), false, "cannot re-daze during stun immunity");
  assert.ok(
    m.dazeTrace.some((e) => e.playerId === enemy.id && e.action === "blocked" && e.reason === "stun_immune"),
    "trace records blocked/stun_immune",
  );
  m.world.free();
}

// 2. Intentional heal skill cleanses daze immediately with reason end_heal and grants immunity
{
  const { m, inside, host, ally, enemy } = await setupMatch();
  m.daze(host, enemy, 2.5);
  assert.ok(m.isDazed(host), "host is dazed");
  host.body!.setRotation({ x: 0.6, y: 0, z: 0.3, w: 0.74 }, true);
  ally.skillCdUntil = 0;
  m.setInput(ally.id, { ...EMPTY_INPUT, seq: 1, skill: true });
  inside.tick(dt);
  assert.equal(m.isDazed(host), false, "heal cleanses ally daze immediately");
  assert.equal(host.dazedUntil, 0, "dazedUntil cleared on heal");
  assert.ok(host.stunImmuneUntil >= m.time + 1.0, "heal grants post-cleanse stun immunity");
  const rot = host.body!.rotation();
  assert.ok(Math.abs(rot.x) < 0.01 && Math.abs(rot.z) < 0.01, "heal restores upright rotation");
  assert.ok(
    m.dazeTrace.some((e) => e.playerId === host.id && e.action === "end" && e.reason === "end_heal"),
    "trace records end_heal",
  );
  m.world.free();
}

// 3. Ring-out clears dazedUntil cleanly (no stale daze while dead or on respawn)
{
  const { m, inside, host, enemy, place } = await setupMatch();
  m.daze(enemy, host, 3.0);
  assert.ok(m.isDazed(enemy));
  place(enemy, 0, -50, 0);
  inside.tick(dt);
  assert.equal(enemy.dazedUntil, 0, "ring-out clears dazedUntil");
  assert.ok(
    m.dazeTrace.some((e) => e.playerId === enemy.id && e.action === "end" && e.reason === "end_ring_out"),
    "trace records end_ring_out",
  );
  m.world.free();
}

// 4. Client daze presentation state machine (glTF, blocky, solver outlier, reduceMotion, reconnect)
{
  const trace: DazeTraceEntry[] = [];
  for (const scenario of [
    { name: "gltf_backward", modelKind: "gltf" as const, vx: 0.4, vz: -6, outlierAt: -1, reduceMotion: false, expectedOrient: "face_up" as const },
    { name: "gltf_forward", modelKind: "gltf" as const, vx: -0.3, vz: 6, outlierAt: -1, reduceMotion: false, expectedOrient: "face_down" as const },
    { name: "blocky_outlier_fallback", modelKind: "blocky" as const, vx: 1.0, vz: -9, outlierAt: 20, reduceMotion: false, expectedOrient: "face_up" as const },
    { name: "mobile_reduce_motion", modelKind: "gltf" as const, vx: 0, vz: -4, outlierAt: -1, reduceMotion: true, expectedOrient: "face_up" as const },
  ]) {
    const state = createDazeAnimState();
    const downHeadRolls: number[] = [];
    let sawImpact = false, sawFall = false, sawDown = false, sawGetUp = false;
    // 2.0s dazed (120 frames at 60Hz), then 0.5s recovery (30 frames)
    for (let f = 0; f < 150; f++) {
      const dazed = f < 120;
      const outlier = scenario.outlierAt >= 0 && f >= scenario.outlierAt;
      const out = stepDazeAnim(state, dazed, dt, scenario.vx, scenario.vz, {
        reduceMotion: scenario.reduceMotion,
        ragdollOutlier: outlier,
      });
      if (f % 10 === 0 && scenario.name === "blocky_outlier_fallback") {
        trace.push({
          frame: f,
          time: Math.round(f * dt * 1000) / 1000,
          dazed,
          modelKind: scenario.modelKind,
          phase: out.phase,
          ragdollActive: scenario.modelKind === "blocky" && !state.outlierFallback && dazed,
          fallbackActive: state.outlierFallback || scenario.modelKind === "gltf",
          getUpOrientation: out.orientation,
          poseBlend: Math.round(out.blend * 1000) / 1000,
        });
      }
      if (dazed) {
        assert.notEqual(out.phase, "none", `${scenario.name} frame ${f}: never standing while server dazed=true`);
        if (f >= 8) assert.ok(out.blend >= 0.9, `${scenario.name} frame ${f}: daze blend stays full while dazed`);
        if (out.phase === "impact") sawImpact = true;
        if (out.phase === "fall") sawFall = true;
        if (out.phase === "down") {
          sawDown = true;
          downHeadRolls.push(out.headRoll);
        }
      } else {
        if (out.phase === "get_up") sawGetUp = true;
      }
    }
    assert.ok(sawImpact && sawFall && sawDown && sawGetUp, `${scenario.name} visits all 4 phases`);
    assert.equal(state.orientation, scenario.expectedOrient, `${scenario.name} picks expected get-up orientation`);
    assert.equal(state.phase, "none", `${scenario.name} returns cleanly to none after get-up`);
    // Head/limbs never freeze dead during down phase
    const minRoll = Math.min(...downHeadRolls), maxRoll = Math.max(...downHeadRolls);
    assert.ok(maxRoll - minRoll > 0.05, `${scenario.name} keeps living head/limb motion while down`);
  }

  // Persist C1/C2 verifiable trace JSON
  const outDir = path.resolve(process.cwd(), "docs/reviews/bigupdate");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "daze-trace.json"), JSON.stringify({ generatedAt: new Date().toISOString(), trace }, null, 2));
}

console.log("✅ C1/C2 daze lifecycle (server trace, consecutive hit guard, heal cleanse, ring-out clear, client 4-phase & outlier fallback)");
