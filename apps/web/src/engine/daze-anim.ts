/**
 * Client-side daze presentation state machine & directional recovery pose solver (C1/C2/C4).
 * Pure math (no DOM/WebGL dependency) so it runs identically in Three.js rendering and Node tests.
 *
 * Guarantees:
 * - While server `dazed === true`, visual phase NEVER returns to `none` (standing/idle),
 *   even for glTF models, Low/Mobile quality, reduceMotion, or Rapier solver outlier fallback.
 * - Tracks 4 explicit phases: `impact` -> `fall` -> `down` -> `get_up` -> `none`.
 * - Selects `face_up` vs `face_down` get-up based on lying orientation so recovery does not pop.
 */

export type DazePhase = "none" | "impact" | "fall" | "down" | "get_up";
export type GetUpOrientation = "face_up" | "face_down";
export type DazeModelKind = "gltf" | "blocky";

export interface DazeTraceEntry {
  frame: number;
  time: number;
  dazed: boolean;
  modelKind: DazeModelKind;
  phase: DazePhase;
  ragdollActive: boolean;
  fallbackActive: boolean;
  getUpOrientation: GetUpOrientation;
  poseBlend: number;
}

export interface DazeAnimState {
  phase: DazePhase;
  phaseTime: number;
  totalDazeTime: number;
  /** Normalized horizontal impact direction in character local space (+Z = pushed backward, +X = pushed right). */
  impactLocalX: number;
  impactLocalZ: number;
  /** Whether the lying pose ended face-up (fell backward) or face-down (fell forward). */
  orientation: GetUpOrientation;
  /** True when Rapier ragdoll hit solver outlier and handed off to procedural down pose. */
  outlierFallback: boolean;
  /** Smooth 0..1 blend weight of the daze pose (1 during impact/fall/down, ramps 1->0 during get_up). */
  poseBlend: number;
  /** Previous server dazed flag for edge detection. */
  prevDazed: boolean;
}

export interface DazePoseOutput {
  phase: DazePhase;
  /** 0..1 weight to blend daze pose over normal locomotion/idle. */
  blend: number;
  /** Spine pitch (rad): negative = leaning/falling backward, positive = forward. */
  spinePitch: number;
  /** Spine roll (rad): sideways tilt from impact direction. */
  spineRoll: number;
  /** Vertical root drop (meters, <= 0) to bring body down toward floor while slumped. */
  rootDropY: number;
  /** Head pitch & roll (rad) with gentle living wobble while down (never frozen). */
  headPitch: number;
  headRoll: number;
  /** Arm pitch & splay (rad). */
  armRPitch: number;
  armLPitch: number;
  armOut: number;
  /** Recommended active ragdoll PD drive gain (0..1). */
  ragdollDrive: number;
  orientation: GetUpOrientation;
}

export const DAZE_TIMING = {
  impactSec: 0.14,
  fallSec: 0.34,
  getUpSec: 0.38,
} as const;

export function createDazeAnimState(): DazeAnimState {
  return {
    phase: "none",
    phaseTime: 0,
    totalDazeTime: 0,
    impactLocalX: 0,
    impactLocalZ: 1,
    orientation: "face_up",
    outlierFallback: false,
    poseBlend: 0,
    prevDazed: false,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Step the daze presentation state machine by `dt` seconds.
 * @param state Mutable per-entity state
 * @param dazed Authoritative server `b.dazed` boolean
 * @param dt Frame delta in seconds
 * @param localVelX Horizontal velocity in character local X (+right)
 * @param localVelZ Horizontal velocity in character local Z (+forward)
 * @param opts Optional overrides (reduceMotion, ragdollOutlier, torsoUpDot)
 */
export function stepDazeAnim(
  state: DazeAnimState,
  dazed: boolean,
  dt: number,
  localVelX = 0,
  localVelZ = 0,
  opts?: {
    reduceMotion?: boolean;
    ragdollOutlier?: boolean;
    /** Dot product of torso local +Z (front) with world +Y (up): > 0 means face-up, <= 0 means face-down. */
    torsoFrontDotUp?: number;
  },
): DazePoseOutput {
  const safeDt = clamp(dt, 0, 0.1);
  const reduceMotion = !!opts?.reduceMotion;

  if (opts?.ragdollOutlier) {
    state.outlierFallback = true;
  }

  if (dazed) {
    if (!state.prevDazed || state.phase === "none" || state.phase === "get_up") {
      // Fresh daze entry (or reconnect while already dazed)
      const mag = Math.hypot(localVelX, localVelZ);
      if (mag > 0.35) {
        state.impactLocalX = clamp(localVelX / mag, -1, 1);
        state.impactLocalZ = clamp(localVelZ / mag, -1, 1);
      } else {
        state.impactLocalX = 0;
        state.impactLocalZ = -1; // default backward stagger
      }
      // Pushed backward (localVelZ <= 0) -> falls onto back (face_up); pushed forward -> falls face_down
      state.orientation = state.impactLocalZ <= 0.15 ? "face_up" : "face_down";
      state.phase = "impact";
      state.phaseTime = 0;
      state.totalDazeTime = 0;
      state.outlierFallback = false;
    } else {
      state.phaseTime += safeDt;
      state.totalDazeTime += safeDt;
      if (state.phase === "impact" && state.phaseTime >= DAZE_TIMING.impactSec) {
        state.phase = "fall";
        state.phaseTime -= DAZE_TIMING.impactSec;
      }
      if (state.phase === "fall" && state.phaseTime >= DAZE_TIMING.fallSec) {
        state.phase = "down";
        state.phaseTime -= DAZE_TIMING.fallSec;
      }
    }
    if (opts?.torsoFrontDotUp !== undefined) {
      state.orientation = opts.torsoFrontDotUp >= 0 ? "face_up" : "face_down";
    }
    // Always stay visibly dazed while server dazed === true
    state.poseBlend = Math.min(1, state.poseBlend + safeDt / 0.12);
  } else {
    if (state.prevDazed || (state.phase !== "none" && state.phase !== "get_up")) {
      state.phase = "get_up";
      state.phaseTime = 0;
      state.outlierFallback = false;
    }
    if (state.phase === "get_up") {
      state.phaseTime += safeDt;
      const p = clamp(state.phaseTime / DAZE_TIMING.getUpSec, 0, 1);
      state.poseBlend = 1 - smoothstep(p);
      if (p >= 1) {
        state.phase = "none";
        state.phaseTime = 0;
        state.poseBlend = 0;
      }
    } else {
      state.phase = "none";
      state.poseBlend = 0;
    }
  }
  state.prevDazed = dazed;

  if (state.phase === "none" || state.poseBlend <= 0.001) {
    return {
      phase: "none",
      blend: 0,
      spinePitch: 0,
      spineRoll: 0,
      rootDropY: 0,
      headPitch: 0,
      headRoll: 0,
      armRPitch: 0,
      armLPitch: 0,
      armOut: 0,
      ragdollDrive: 1,
      orientation: state.orientation,
    };
  }

  const sign = state.orientation === "face_up" ? -1 : 1; // -1 = lean/fall back, +1 = fall forward
  const sideBias = clamp(state.impactLocalX, -1, 1) * 0.35;
  const motionScale = reduceMotion ? 0.45 : 1;
  const t = state.totalDazeTime;

  let spinePitch = 0;
  let spineRoll = 0;
  let rootDropY = 0;
  let headPitch = 0;
  let headRoll = 0;
  let armRPitch = 0;
  let armLPitch = 0;
  let armOut = 0;
  let ragdollDrive = 0.15;

  if (state.phase === "impact") {
    const u = smoothstep(state.phaseTime / DAZE_TIMING.impactSec);
    spinePitch = sign * (0.42 * u) * motionScale;
    spineRoll = sideBias * u * motionScale;
    rootDropY = -0.08 * u * motionScale;
    headPitch = sign * 0.55 * u * motionScale;
    headRoll = sideBias * 0.9 * u * motionScale;
    armRPitch = -0.9 * u;
    armLPitch = -0.75 * u;
    armOut = 0.85 * u;
    ragdollDrive = 0.35;
  } else if (state.phase === "fall") {
    const u = smoothstep(state.phaseTime / DAZE_TIMING.fallSec);
    spinePitch = sign * (0.42 + 0.68 * u) * motionScale;
    spineRoll = (sideBias + Math.sin(u * Math.PI) * 0.18) * motionScale;
    rootDropY = -(0.08 + 0.34 * u) * motionScale;
    headPitch = sign * (0.55 - 0.15 * u) * motionScale;
    headRoll = (sideBias * 0.8 + Math.sin(t * 6.5) * 0.22) * motionScale;
    armRPitch = -0.9 + 0.35 * u;
    armLPitch = -0.75 + 0.25 * u;
    armOut = 0.85 + 0.35 * u;
    ragdollDrive = 0.15;
  } else if (state.phase === "down") {
    // Living dizzy breathing & limb twitch while down — never frozen upright!
    const breath = Math.sin(t * 4.2) * 0.08 * motionScale;
    const dizzy = Math.sin(t * 6.2) * 0.28 * motionScale;
    const twitch = Math.cos(t * 3.7) * 0.18 * motionScale;
    spinePitch = (sign * 1.1 + breath) * motionScale;
    spineRoll = (sideBias * 0.7 + Math.sin(t * 2.8) * 0.14) * motionScale;
    rootDropY = -0.42 * motionScale;
    headPitch = (sign * 0.4 + Math.sin(t * 5.1) * 0.22) * motionScale;
    headRoll = dizzy;
    armRPitch = -0.55 + twitch;
    armLPitch = -0.5 - twitch;
    armOut = 1.15 + Math.sin(t * 3.1) * 0.12;
    ragdollDrive = 0.1;
  } else if (state.phase === "get_up") {
    const u = smoothstep(state.phaseTime / DAZE_TIMING.getUpSec);
    // Face-up rolls forward slightly during push-up; face-down pushes straight up from hands
    const pushArc = Math.sin(u * Math.PI);
    const dirPitch = state.orientation === "face_up"
      ? (-1.1 * (1 - u) + 0.22 * pushArc)
      : (1.1 * (1 - u) + 0.18 * pushArc);
    spinePitch = dirPitch * motionScale;
    spineRoll = sideBias * 0.7 * (1 - u) * motionScale;
    rootDropY = -0.42 * (1 - u) * motionScale;
    headPitch = sign * 0.35 * (1 - u) * motionScale;
    headRoll = Math.sin(u * Math.PI * 2) * 0.15 * (1 - u) * motionScale;
    armRPitch = -0.55 * (1 - u) + 0.45 * pushArc;
    armLPitch = -0.5 * (1 - u) + 0.45 * pushArc;
    armOut = 1.15 * (1 - u);
    ragdollDrive = 0.15 + 0.85 * u;
  }

  return {
    phase: state.phase,
    blend: state.poseBlend,
    spinePitch,
    spineRoll,
    rootDropY,
    headPitch,
    headRoll,
    armRPitch,
    armLPitch,
    armOut,
    ragdollDrive,
    orientation: state.orientation,
  };
}
