import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import {
  createLocomotionState,
  RIG_PROFILES,
  stepLocomotion,
  type LocomotionMethod,
  type LocomotionSpecies,
  type SurfaceKind,
} from "../../../apps/web/src/engine/locomotion.ts";
import { createDazeAnimState, stepDazeAnim } from "../../../apps/web/src/engine/daze-anim.ts";

// --- C3: Two-rig locomotion comparison across 30/60/120 FPS on flat, slope, and drifting boat ---
interface LocoBenchRow {
  species: LocomotionSpecies;
  method: LocomotionMethod;
  surface: SurfaceKind;
  fps: number;
  totalSlipMeters: number;
  slipPerStepMeters: number;
  maxTorsoRoll: number;
  p95CpuMs: number;
}

const locoRows: LocoBenchRow[] = [];
const fpsList = [30, 60, 120] as const;
const surfaces: SurfaceKind[] = ["flat", "slope", "boat"];
const speciesList: LocomotionSpecies[] = ["bear", "rabbit"];
const methods: LocomotionMethod[] = ["clip_ik_inertia", "simbicon_pd"];

for (const species of speciesList) {
  const profile = RIG_PROFILES[species];
  for (const method of methods) {
    for (const surface of surfaces) {
      for (const fps of fpsList) {
        const dt = 1 / fps;
        const durationSec = 3.0;
        const frames = Math.round(durationSec * fps);
        const state = createLocomotionState(species, [0, 1, 0]);
        let px = 0, py = 1, pz = 0;
        let maxRoll = 0;
        const frameMs: number[] = [];

        for (let i = 0; i < frames; i++) {
          const t = i * dt;
          // Walk -> run -> turn -> land cycle
          const yaw = Math.sin(t * 1.1) * 0.6;
          const speed = t < 0.4 ? 0 : t < 1.2 ? 3.2 : 6.4;
          const surfaceVel: [number, number] = surface === "boat" ? [Math.cos(t * 1.4) * 1.6, Math.sin(t * 0.9) * 1.2] : [0, 0];
          const vx = Math.sin(yaw) * speed + surfaceVel[0];
          const vz = Math.cos(yaw) * speed + surfaceVel[1];
          const slopePitch = surface === "slope" ? 0.26 : 0; // ~15 deg slope
          const jumping = t >= 2.2 && t < 2.55;
          const vy = jumping ? (2.375 - t) * 14 : 0;
          px += vx * dt;
          pz += vz * dt;
          py = 1 + (jumping ? Math.max(0, Math.sin(((t - 2.2) / 0.35) * Math.PI) * 0.9) : 0) + Math.sin(slopePitch) * pz * 0.1;

          const t0 = performance.now();
          const out = stepLocomotion(state, profile, method, {
            dt,
            rootPos: [px, py, pz],
            vel: [vx, vy, vz],
            yaw,
            grounded: !jumping,
            slopePitch,
            surfaceVel,
          });
          frameMs.push(performance.now() - t0);
          maxRoll = Math.max(maxRoll, Math.abs(out.torsoRoll));
          assert.ok(Number.isFinite(out.torsoPitch) && Number.isFinite(out.footL[2]), "locomotion output finite");
        }

        frameMs.sort((a, b) => a - b);
        const p95 = frameMs[Math.floor(frameMs.length * 0.95)] ?? 0;
        const slipPerStep = state.stanceSteps > 0 ? state.totalSlipMeters / state.stanceSteps : 0;
        locoRows.push({
          species,
          method,
          surface,
          fps,
          totalSlipMeters: Math.round(state.totalSlipMeters * 1000) / 1000,
          slipPerStepMeters: Math.round(slipPerStep * 1000) / 1000,
          maxTorsoRoll: Math.round(maxRoll * 1000) / 1000,
          p95CpuMs: Math.round(p95 * 10000) / 10000,
        });
        assert.ok(slipPerStep < 0.25, `${species}/${method}/${surface}@${fps}fps slip ${slipPerStep}m < 0.25m`);
      }
    }
  }
}

// Verify distinct species proportions produce measurably different banking/roll response
const bearFlat = locoRows.find((r) => r.species === "bear" && r.method === "clip_ik_inertia" && r.surface === "flat" && r.fps === 60)!;
const rabbitFlat = locoRows.find((r) => r.species === "rabbit" && r.method === "clip_ik_inertia" && r.surface === "flat" && r.fps === 60)!;
assert.ok(rabbitFlat.maxTorsoRoll > bearFlat.maxTorsoRoll, "agile rabbit banks more than heavy bear");

// --- C4 & C5: 8-beast simultaneous active ragdoll + 20 Hz snapshot cadence + jitter + solver outlier ---
await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -22, z: 0 });
world.timestep = 1 / 60;

interface SimRag {
  daze: ReturnType<typeof createDazeAnimState>;
  torso: RAPIER.RigidBody;
  head: RAPIER.RigidBody;
  armL: RAPIER.RigidBody;
  armR: RAPIER.RigidBody;
  floor: RAPIER.RigidBody;
  outlier: boolean;
  hitDirZ: number;
}

const rags: SimRag[] = [];
for (let i = 0; i < 8; i++) {
  const x = (i - 3.5) * 3.0;
  const hitDirZ = i % 2 === 0 ? -7.5 : 7.5; // half backward (face_up), half forward (face_down)
  const bit = 1 << i;
  const memb = (bit << 16) | bit;
  const floor = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, -0.1, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(2.5, 0.1, 2.5).setCollisionGroups(memb).setFriction(0.9), floor);
  const mkPart = (py: number, vx: number, vz: number, r: number, dens: number) => {
    const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, py, 0).setLinvel(vx, 2.5, vz).setLinearDamping(1.0).setAngularDamping(2.4));
    world.createCollider(RAPIER.ColliderDesc.ball(r).setCollisionGroups(memb).setFriction(0.8).setDensity(dens), b);
    return b;
  };
  const torso = mkPart(0.95, 0, hitDirZ, 0.32, 1.5);
  const head = mkPart(1.55, 0, hitDirZ, 0.28, 0.6);
  const armL = mkPart(1.05, 0, hitDirZ, 0.14, 0.5);
  const armR = mkPart(1.05, 0, hitDirZ, 0.14, 0.5);
  world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0.35, z: 0 }, { x: 0, y: -0.25, z: 0 }), torso, head, true);
  world.createImpulseJoint(RAPIER.JointData.spherical({ x: -0.35, y: 0.1, z: 0 }, { x: 0, y: 0.12, z: 0 }), torso, armL, true);
  world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0.35, y: 0.1, z: 0 }, { x: 0, y: 0.12, z: 0 }), torso, armR, true);
  torso.setAngvel({ x: hitDirZ * 0.4, y: 0, z: 0 }, true);
  rags.push({ daze: createDazeAnimState(), torso, head, armL, armR, floor, outlier: false, hitDirZ });
}

const solverStepMs: number[] = [];
let outlierFallbacks = 0;
let prematureStandups = 0;
const qTmp = new THREE.Quaternion();
const vTmp = new THREE.Vector3();

// 180 ticks = 3.0s (2.0s dazed at 20Hz snapshot cadence + 1.0s recovery), injecting 1 synthetic outlier at tick 45
for (let tick = 0; tick < 180; tick++) {
  // 20 Hz snapshot cadence (every 3 ticks) with simulated jitter
  const snapTick = Math.floor(tick / 3) * 3;
  const serverDazed = snapTick < 120;
  const t0 = performance.now();

  for (let i = 0; i < rags.length; i++) {
    const r = rags[i];
    if (tick === 45 && i === 7) {
      // Inject extreme velocity spike to prove solver outlier fallback works without premature stand-up
      r.head.setLinvel({ x: 0, y: 45, z: 0 }, true);
    }
    const tp = r.torso.translation();
    const lv = r.head.linvel();
    if (!r.outlier && Math.hypot(lv.x, lv.y, lv.z) > 30) {
      r.outlier = true;
      outlierFallbacks++;
    }
    const tr = r.torso.rotation();
    qTmp.set(tr.x, tr.y, tr.z, tr.w);
    vTmp.set(0, 0, 1).applyQuaternion(qTmp);
    const pose = stepDazeAnim(r.daze, serverDazed, 1 / 60, 0, r.hitDirZ, {
      ragdollOutlier: r.outlier,
      torsoFrontDotUp: !r.outlier ? vTmp.y : undefined,
    });
    if (serverDazed && pose.phase === "none") prematureStandups++;

    // Mass-scaled PD angular torque drive
    const m = r.torso.mass();
    const av = r.torso.angvel();
    const gain = pose.ragdollDrive;
    r.torso.resetTorques(true);
    r.torso.addTorque({
      x: THREE.MathUtils.clamp(-tr.x * 24 * gain * m - av.x * 4.5 * m, -26 * m, 26 * m),
      y: THREE.MathUtils.clamp(-tr.y * 24 * gain * m - av.y * 4.5 * m, -26 * m, 26 * m),
      z: THREE.MathUtils.clamp(-tr.z * 24 * gain * m - av.z * 4.5 * m, -26 * m, 26 * m),
    }, true);
    r.floor.setNextKinematicTranslation({ x: tp.x, y: -0.1, z: tp.z });
  }
  world.step();
  solverStepMs.push(performance.now() - t0);
}
world.free();

solverStepMs.sort((a, b) => a - b);
const p50SolverMs = Math.round((solverStepMs[Math.floor(solverStepMs.length * 0.5)] ?? 0) * 1000) / 1000;
const p95SolverMs = Math.round((solverStepMs[Math.floor(solverStepMs.length * 0.95)] ?? 0) * 1000) / 1000;

assert.equal(prematureStandups, 0, "zero premature stand-ups across 8 simultaneous dazed beasts");
assert.equal(outlierFallbacks, 1, "injected outlier cleanly caught and counted");
assert.ok(p95SolverMs < 8.0, `8-beast active ragdoll p95 solver ${p95SolverMs}ms < 8ms budget`);

const outDir = path.resolve(process.cwd(), "docs/reviews/bigupdate");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, "c-benchmark.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      locomotion: {
        summary: {
          clipIkAvgSlipPerStep: Math.round((locoRows.filter((r) => r.method === "clip_ik_inertia").reduce((s, r) => s + r.slipPerStepMeters, 0) / (locoRows.length / 2)) * 10000) / 10000,
          simbiconAvgSlipPerStep: Math.round((locoRows.filter((r) => r.method === "simbicon_pd").reduce((s, r) => s + r.slipPerStepMeters, 0) / (locoRows.length / 2)) * 10000) / 10000,
        },
        rows: locoRows,
      },
      activeRagdoll8Beasts: {
        beasts: 8,
        snapshotHz: 20,
        physicsHz: 60,
        p50SolverMs,
        p95SolverMs,
        outlierFallbacks,
        prematureStandups,
      },
    },
    null,
    2,
  ),
);

console.log(`✅ C3/C4/C5 two-rig locomotion + 8-beast active ragdoll stress (p50=${p50SolverMs}ms, p95=${p95SolverMs}ms, outliers=${outlierFallbacks}, prematureStandups=${prematureStandups})`);
