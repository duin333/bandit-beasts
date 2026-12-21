/**
 * Two-rig procedural locomotion & foot-contact comparison (C3):
 * Compares Method A (`clip_ik_inertia`: stride cycle + stance foot-lock IK + CoM/head inertia)
 * against Method B (`simbicon_pd`: contact-driven finite-state PD joint controller with balance feedback).
 *
 * Pure math (zero DOM/WebGL) so it runs both in Three.js rendering and deterministic 30/60/120 FPS benchmarks.
 */

export type LocomotionSpecies = "bear" | "rabbit";
export type LocomotionMethod = "clip_ik_inertia" | "simbicon_pd";
export type SurfaceKind = "flat" | "slope" | "boat";

export interface RigProfile {
  species: LocomotionSpecies;
  /** Mass in kg (scales inertia & landing squash). */
  massKg: number;
  /** Center-of-mass height ratio (0..1 of character height). */
  comHeight: number;
  /** Hip lateral half-spacing (m). */
  stanceHalfWidth: number;
  /** Leg length from hip to sole (m). */
  legLength: number;
  /** Base stride length at reference speed (m). */
  strideLength: number;
  /** Stride lift clearance (m). */
  stepHeight: number;
  /** Torso lean sensitivity to forward acceleration. */
  leanGain: number;
  /** Bank sensitivity to lateral turning acceleration. */
  bankGain: number;
  /** Head/ear inertia spring stiffness & damping. */
  headStiffness: number;
  headDamping: number;
}

export const RIG_PROFILES: Record<LocomotionSpecies, RigProfile> = {
  bear: {
    species: "bear",
    massKg: 115,
    comHeight: 0.44,
    stanceHalfWidth: 0.28,
    legLength: 0.46,
    strideLength: 0.56,
    stepHeight: 0.11,
    leanGain: 0.032,
    bankGain: 0.0085,
    headStiffness: 95,
    headDamping: 11,
  },
  rabbit: {
    species: "rabbit",
    massKg: 42,
    comHeight: 0.58,
    stanceHalfWidth: 0.19,
    legLength: 0.56,
    strideLength: 0.78,
    stepHeight: 0.19,
    leanGain: 0.048,
    bankGain: 0.013,
    headStiffness: 155,
    headDamping: 9.5,
  },
};

export interface LocomotionInput {
  dt: number;
  /** World root position [x, y, z]. */
  rootPos: [number, number, number];
  /** World horizontal velocity [vx, vy, vz]. */
  vel: [number, number, number];
  /** Facing yaw (radians). */
  yaw: number;
  grounded: boolean;
  /** Surface slope pitch along facing direction (radians, + = uphill). */
  slopePitch?: number;
  /** Moving platform (boat) horizontal velocity [vx, vz] in m/s. */
  surfaceVel?: [number, number];
}

export interface FootContactState {
  planted: boolean;
  worldPos: [number, number, number];
  localOffset: [number, number, number];
  slipMeters: number;
}

export interface LocomotionState {
  phase: number;
  /** SIMBICON FSM state: 0 = left stance / right swing, 1 = right stance / left swing. */
  fsmState: 0 | 1;
  fsmTime: number;
  prevVelX: number;
  prevVelZ: number;
  prevVy: number;
  torsoPitch: number;
  torsoPitchVel: number;
  torsoRoll: number;
  torsoRollVel: number;
  headPitch: number;
  headPitchVel: number;
  headRoll: number;
  headRollVel: number;
  landSquash: number;
  landSquashVel: number;
  hipSwingL: number;
  hipSwingR: number;
  hipVelL: number;
  hipVelR: number;
  footL: FootContactState;
  footR: FootContactState;
  totalSlipMeters: number;
  stanceSteps: number;
}

export interface LocomotionOutput {
  torsoPitch: number;
  torsoRoll: number;
  rootBobY: number;
  headPitch: number;
  headRoll: number;
  footL: [number, number, number];
  footR: [number, number, number];
  footLPlanted: boolean;
  footRPlanted: boolean;
  stepSlipMeters: number;
  landSquash: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function stepPd(x: number, v: number, target: number, k: number, c: number, dt: number): [number, number] {
  const a = k * (target - x) - c * v;
  const nv = v + a * dt;
  const nx = x + nv * dt;
  return [nx, nv];
}

export function createLocomotionState(species: LocomotionSpecies, rootPos: [number, number, number] = [0, 0, 0]): LocomotionState {
  const p = RIG_PROFILES[species];
  return {
    phase: 0,
    fsmState: 0,
    fsmTime: 0,
    prevVelX: 0,
    prevVelZ: 0,
    prevVy: 0,
    torsoPitch: 0,
    torsoPitchVel: 0,
    torsoRoll: 0,
    torsoRollVel: 0,
    headPitch: 0,
    headPitchVel: 0,
    headRoll: 0,
    headRollVel: 0,
    landSquash: 0,
    landSquashVel: 0,
    hipSwingL: 0,
    hipSwingR: 0,
    hipVelL: 0,
    hipVelR: 0,
    footL: { planted: true, worldPos: [rootPos[0] + p.stanceHalfWidth, rootPos[1] - 0.9, rootPos[2]], localOffset: [p.stanceHalfWidth, -0.9, 0.05], slipMeters: 0 },
    footR: { planted: true, worldPos: [rootPos[0] - p.stanceHalfWidth, rootPos[1] - 0.9, rootPos[2]], localOffset: [-p.stanceHalfWidth, -0.9, 0.05], slipMeters: 0 },
    totalSlipMeters: 0,
    stanceSteps: 0,
  };
}

function localToWorldXZ(root: [number, number, number], yaw: number, lx: number, lz: number): [number, number] {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return [root[0] + lx * c + lz * s, root[2] - lx * s + lz * c];
}

function worldToLocalXZ(root: [number, number, number], yaw: number, wx: number, wz: number): [number, number] {
  const dx = wx - root[0], dz = wz - root[2];
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

/**
 * Step locomotion for a given species rig and method.
 * Automatically tracks relative velocity over moving surfaces (e.g. drifting boats)
 * and locks stance foot world coordinates to minimize foot sliding.
 */
export function stepLocomotion(
  state: LocomotionState,
  profile: RigProfile,
  method: LocomotionMethod,
  input: LocomotionInput,
): LocomotionOutput {
  const dt = clamp(input.dt, 1 / 240, 0.05);
  const [svx, svz] = input.surfaceVel ?? [0, 0];
  const relVx = input.vel[0] - svx;
  const relVz = input.vel[2] - svz;
  const speed = Math.hypot(relVx, relVz);

  const sinY = Math.sin(input.yaw), cosY = Math.cos(input.yaw);
  const fwdX = sinY, fwdZ = cosY;
  const rightX = cosY, rightZ = -sinY;

  const ax = clamp((relVx - state.prevVelX) / dt, -40, 40);
  const az = clamp((relVz - state.prevVelZ) / dt, -40, 40);
  const accFwd = ax * fwdX + az * fwdZ;
  const accRight = ax * rightX + az * rightZ;
  const velFwd = relVx * fwdX + relVz * fwdZ;

  // Landing impact detection
  if (input.grounded && state.prevVy < -2.2 && Math.abs(input.vel[1]) < 1.2) {
    const impact = clamp(-state.prevVy * (profile.massKg / 80) * 0.045, 0, 0.28);
    state.landSquashVel -= impact * 14;
  }
  state.prevVelX = relVx;
  state.prevVelZ = relVz;
  state.prevVy = input.vel[1];

  const slopePitch = clamp(input.slopePitch ?? 0, -0.5, 0.5);
  const targetPitch = clamp(velFwd * profile.leanGain + accFwd * 0.005 + slopePitch * 0.45, -0.35, 0.4);
  const targetRoll = clamp(-accRight * profile.bankGain, -0.28, 0.28);

  [state.torsoPitch, state.torsoPitchVel] = stepPd(state.torsoPitch, state.torsoPitchVel, targetPitch, 110, 14, dt);
  [state.torsoRoll, state.torsoRollVel] = stepPd(state.torsoRoll, state.torsoRollVel, targetRoll, 110, 14, dt);
  [state.headPitch, state.headPitchVel] = stepPd(state.headPitch, state.headPitchVel, -accFwd * 0.006, profile.headStiffness, profile.headDamping, dt);
  [state.headRoll, state.headRollVel] = stepPd(state.headRoll, state.headRollVel, clamp(accRight * 0.007, -0.22, 0.22), profile.headStiffness, profile.headDamping, dt);
  [state.landSquash, state.landSquashVel] = stepPd(state.landSquash, state.landSquashVel, 0, 140, 16, dt);

  const moving = input.grounded && speed > 0.25;
  let footLPlanted = true;
  let footRPlanted = true;
  let rawSwingL = 0;
  let rawSwingR = 0;
  let liftL = 0;
  let liftR = 0;

  if (method === "clip_ik_inertia") {
    const freq = moving ? clamp(speed / profile.strideLength, 1.2, 5.2) : 0;
    state.phase += dt * freq * Math.PI * 2;
    const s = Math.sin(state.phase);
    const amp = moving ? clamp(speed / 5.5, 0.2, 1) * (profile.strideLength * 0.52) : 0;
    footLPlanted = !moving || s <= 0;
    footRPlanted = !moving || s >= 0;
    rawSwingL = s * amp;
    rawSwingR = -s * amp;
    liftL = !footLPlanted ? Math.max(0, s) * profile.stepHeight : 0;
    liftR = !footRPlanted ? Math.max(0, -s) * profile.stepHeight : 0;
  } else {
    // SIMBICON-inspired contact-driven finite-state PD controller:
    // θ_d = θ_0 + c_d * d + c_v * v (Yin et al. 2007 [R31])
    const stepDuration = moving ? clamp(profile.strideLength / Math.max(1.1, speed), 0.11, 0.45) : 0.35;
    if (moving) {
      state.fsmTime += dt;
      if (state.fsmTime >= stepDuration) {
        state.fsmTime -= stepDuration;
        state.fsmState = state.fsmState === 0 ? 1 : 0;
      }
    } else {
      state.fsmTime = 0;
    }
    const u = moving ? clamp(state.fsmTime / stepDuration, 0, 1) : 0;
    footLPlanted = !moving || state.fsmState === 0;
    footRPlanted = !moving || state.fsmState === 1;

    // Balance feedback target hip angle (rad)
    const c_v = 0.085;
    const swingTarget = moving ? clamp(0.45 + c_v * velFwd, -0.85, 0.95) : 0;
    const stanceTarget = moving ? clamp(-0.32 - c_v * velFwd * 0.5, -0.75, 0.35) : 0;
    const targetL = footLPlanted ? stanceTarget : swingTarget;
    const targetR = footRPlanted ? stanceTarget : swingTarget;
    const kp = 160, kd = 22;
    [state.hipSwingL, state.hipVelL] = stepPd(state.hipSwingL, state.hipVelL, targetL, kp, kd, dt);
    [state.hipSwingR, state.hipVelR] = stepPd(state.hipSwingR, state.hipVelR, targetR, kp, kd, dt);
    rawSwingL = Math.sin(state.hipSwingL) * profile.legLength;
    rawSwingR = Math.sin(state.hipSwingR) * profile.legLength;
    liftL = !footLPlanted ? Math.sin(u * Math.PI) * profile.stepHeight : 0;
    liftR = !footRPlanted ? Math.sin(u * Math.PI) * profile.stepHeight : 0;
  }

  // Foot-contact lock IK & slip measurement
  let stepSlip = 0;
  const maxReach = profile.strideLength * 0.85;
  const updateFoot = (foot: FootContactState, side: 1 | -1, planted: boolean, swingZ: number, liftY: number): [number, number, number] => {
    const restX = side * profile.stanceHalfWidth;
    const slopeY = Math.sin(slopePitch) * swingZ;
    if (!input.grounded) {
      foot.planted = false;
      const lx = restX;
      const ly = -0.9 + 0.08;
      const lz = 0.05 + swingZ * 0.4;
      const [wx, wz] = localToWorldXZ(input.rootPos, input.yaw, lx, lz);
      foot.worldPos = [wx, input.rootPos[1] + ly, wz];
      foot.localOffset = [lx, ly, lz];
      return foot.localOffset;
    }

    if (planted) {
      if (!foot.planted) {
        // Fresh heel strike: anchor foot on surface at current ideal placement
        const [wx, wz] = localToWorldXZ(input.rootPos, input.yaw, restX, 0.05 + swingZ);
        foot.worldPos = [wx, input.rootPos[1] - 0.9 + slopeY, wz];
        foot.planted = true;
        state.stanceSteps++;
      } else {
        // Carry planted foot with moving surface (boat)
        foot.worldPos[0] += svx * dt;
        foot.worldPos[2] += svz * dt;
      }
      // Project anchored world foot back to character local space and clamp to leg reach
      const [lxRaw, lzRaw] = worldToLocalXZ(input.rootPos, input.yaw, foot.worldPos[0], foot.worldPos[2]);
      const lx = clamp(lxRaw, restX - 0.14, restX + 0.14);
      const lz = clamp(lzRaw, -maxReach, maxReach);
      const clampedWorld = localToWorldXZ(input.rootPos, input.yaw, lx, lz);
      // Slip = distance between ideal anchored world pos and clamped world pos
      const slip = Math.hypot(clampedWorld[0] - foot.worldPos[0], clampedWorld[1] - foot.worldPos[2]);
      foot.slipMeters = slip;
      stepSlip += slip;
      state.totalSlipMeters += slip;
      foot.worldPos[0] = clampedWorld[0];
      foot.worldPos[2] = clampedWorld[1];
      const ly = -0.9 + Math.sin(slopePitch) * lz;
      foot.localOffset = [lx, ly, lz];
      return foot.localOffset;
    } else {
      foot.planted = false;
      foot.slipMeters = 0;
      const lx = restX;
      const lz = clamp(0.05 + swingZ, -maxReach, maxReach);
      const ly = -0.9 + liftY + slopeY;
      const [wx, wz] = localToWorldXZ(input.rootPos, input.yaw, lx, lz);
      foot.worldPos = [wx, input.rootPos[1] + ly, wz];
      foot.localOffset = [lx, ly, lz];
      return foot.localOffset;
    }
  };

  const outL = updateFoot(state.footL, 1, footLPlanted, rawSwingL, liftL);
  const outR = updateFoot(state.footR, -1, footRPlanted, rawSwingR, liftR);
  const rootBobY = (moving ? Math.abs(Math.sin(state.phase)) * 0.05 * (profile.comHeight / 0.5) : 0) + state.landSquash;

  return {
    torsoPitch: state.torsoPitch,
    torsoRoll: state.torsoRoll,
    rootBobY,
    headPitch: state.headPitch,
    headRoll: state.headRoll,
    footL: outL,
    footR: outR,
    footLPlanted,
    footRPlanted,
    stepSlipMeters: stepSlip,
    landSquash: state.landSquash,
  };
}
