import type { MapDef, PropDef } from "@bb/shared";
import { createWaveSample, sampleSeaHeight, type WaveSample } from "./waves";
import type { BoatWakeInput } from "./water";

export interface WaterObstacle {
  kind: "box" | "circle";
  x: number;
  z: number;
  hx: number; // half-width X (or radius for circle)
  hz: number; // half-depth Z (or radius for circle)
}

export interface WaterCorridor {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  flybyMinR: number;
  flybyMaxR: number;
}

export interface RoamingBoatState {
  id: number;
  asset: string;
  x: number;
  y: number;
  z: number;
  baseY: number;
  heading: number;     // radians: 0 = +Z, +PI/2 = +X
  modelYawOffset: number;
  speed: number;
  baseSpeed: number;
  length: number;
  halfWidth: number;
  radius: number;
  heave: number;
  heaveVel: number;
  pitch: number;
  pitchVel: number;
  roll: number;
  rollVel: number;
  mode: "roam" | "flyby";
  roamLegsLeft: number;
  goalX: number;
  goalZ: number;
  legTime: number;
  flybyCount: number;
}

const BOAT_SPECS: readonly { match: string; length: number; halfWidth: number; speed: number; yawOffset: number }[] = [
  { match: "ha-long-junk", length: 12.0, halfWidth: 2.4, speed: 3.1, yawOffset: 0 },
  { match: "cai-rang-sampan", length: 11.5, halfWidth: 2.0, speed: 2.6, yawOffset: 0 },
  { match: "caique-fishing-boat", length: 9.5, halfWidth: 2.1, speed: 3.4, yawOffset: 0 },
  { match: "small-fishing-boat", length: 8.6, halfWidth: 1.9, speed: 3.6, yawOffset: 0 },
  { match: "flat-river-boat", length: 8.8, halfWidth: 1.5, speed: 2.5, yawOffset: 0 },
  { match: "wooden-rowboat", length: 4.8, halfWidth: 1.1, speed: 2.1, yawOffset: 0 },
];

export function isRoamingBoatAsset(asset: string): boolean {
  return BOAT_SPECS.some((s) => asset.includes(s.match));
}

function specFor(asset: string, scale: number) {
  const base = BOAT_SPECS.find((s) => asset.includes(s.match)) ?? BOAT_SPECS[BOAT_SPECS.length - 1];
  const s = Math.max(0.6, scale || 1);
  return {
    length: base.length * s,
    halfWidth: base.halfWidth * s,
    speed: base.speed,
    yawOffset: base.yawOffset,
  };
}

function seededRng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapAngle(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export function corridorForMap(map: MapDef): WaterCorridor {
  const id: string = map.id;
  if (id === "cai_rang_market") {
    return { minX: -46, maxX: 46, minZ: -54, maxZ: 44, flybyMinR: 17, flybyMaxR: 28 };
  }
  if (id === "hoi_an_lantern") {
    return { minX: -38, maxX: 38, minZ: 21, maxZ: 42, flybyMinR: 22, flybyMaxR: 32 };
  }
  if (id === "cam_ranh_sub") {
    return { minX: -72, maxX: 72, minZ: -44, maxZ: 58, flybyMinR: 24, flybyMaxR: 38 };
  }
  // ha_long_bay, harbor_sunset & generic water maps (auto-scales to map.half so large harbors never trap flybys!)
  const reach = Math.max(78, map.half + 46);
  const flyMin = Math.max(25, map.half + 5);
  const flyMax = Math.max(40, map.half + 20);
  return { minX: -reach, maxX: reach, minZ: -reach, maxZ: reach, flybyMinR: flyMin, flybyMaxR: flyMax };
}

/** Extract solid arena colliders & large scenic props as water navigation obstacles. */
export function buildWaterObstacles(map: MapDef): WaterObstacle[] {
  const obs: WaterObstacle[] = [];

  for (const b of map.boxes) {
    if (b.ghost) continue;
    obs.push({
      kind: "box",
      x: b.pos[0],
      z: b.pos[2],
      hx: b.size[0] * 0.5 + 1.8,
      hz: b.size[2] * 0.5 + 1.8,
    });
  }

  for (const mv of map.movers) {
    const cx = (mv.from[0] + mv.to[0]) * 0.5;
    const cz = (mv.from[2] + mv.to[2]) * 0.5;
    obs.push({
      kind: "box",
      x: cx,
      z: cz,
      hx: mv.size[0] * 0.5 + 2.5,
      hz: mv.size[2] * 0.5 + 2.5,
    });
  }

  for (const p of map.props) {
    if (isRoamingBoatAsset(p.a)) continue;
    const s = p.s ?? 1;
    let r = 0;
    if (p.a.includes("ha-long-karst")) r = 6.2 * s;
    else if (p.a.includes("cam-ranh-headland")) r = 24.0 * s;
    else if (p.a.includes("mekong-riverbank")) r = 13.0 * s;
    else if (p.a.includes("hoi-an-chua-cau")) r = 8.5 * s;
    else if (p.a.includes("hoi-an-riverbank")) r = 12.0 * s;
    else if (p.a.includes("old-lighthouse") || p.a.includes("dock-cargo-crane")) r = 5.5 * s;
    if (r > 0) {
      obs.push({ kind: "circle", x: p.p[0], z: p.p[2], hx: r, hz: r });
    }
  }

  return obs;
}

export function pointBlocked(x: number, z: number, clearance: number, obstacles: readonly WaterObstacle[]): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.kind === "box") {
      if (Math.abs(x - o.x) < o.hx + clearance && Math.abs(z - o.z) < o.hz + clearance) return true;
    } else {
      const dx = x - o.x;
      const dz = z - o.z;
      const rr = o.hx + clearance;
      if (dx * dx + dz * dz < rr * rr) return true;
    }
  }
  return false;
}

/**
 * Deterministic autonomous boat fleet:
 * - Computed random waypoints inside safe water corridor
 * - Periodic forced island flybys so boats regularly glide past the playable arena
 * - 3-whisker obstacle avoidance + boat-to-boat separation
 * - Sailing-physics wind speed curve (slower upwind, fastest broad reach)
 * - Spring-damper heave/pitch/roll synced with shared 4-wave Gerstner model
 */
export class RoamingBoatSim {
  readonly boats: RoamingBoatState[] = [];
  readonly obstacles: WaterObstacle[];
  readonly corridor: WaterCorridor;
  private readonly rng: () => number;
  private readonly waveTmp: WaveSample = createWaveSample();
  private readonly wakeBuffer: BoatWakeInput[] = [];
  private windAngle = 0.55;

  constructor(map: MapDef, boatProps: readonly PropDef[], seed = 1337) {
    this.obstacles = buildWaterObstacles(map);
    this.corridor = corridorForMap(map);
    let h = seed;
    for (let i = 0; i < map.id.length; i++) h = Math.imul(h ^ map.id.charCodeAt(i), 16777619);
    this.rng = seededRng(h);

    boatProps.forEach((pd, i) => {
      const sp = specFor(pd.a, pd.s ?? 1);
      const radius = Math.max(sp.halfWidth * 1.15, 2.2);
      // Ensure spawn itself is nudged clear of obstacles if a static placement sat right against a dock
      let sx = pd.p[0];
      let sz = pd.p[2];
      if (pointBlocked(sx, sz, radius, this.obstacles)) {
        const safe = this.findSafePoint(sx, sz, radius);
        sx = safe.x;
        sz = safe.z;
      }
      const boat: RoamingBoatState = {
        id: i,
        asset: pd.a,
        x: sx,
        y: pd.p[1],
        z: sz,
        baseY: pd.p[1],
        heading: pd.ry ?? 0,
        modelYawOffset: sp.yawOffset,
        speed: sp.speed * 0.7,
        baseSpeed: sp.speed,
        length: sp.length,
        halfWidth: sp.halfWidth,
        radius,
        heave: 0,
        heaveVel: 0,
        pitch: 0,
        pitchVel: 0,
        roll: 0,
        rollVel: 0,
        mode: i % 2 === 0 ? "flyby" : "roam",
        roamLegsLeft: i % 2 === 0 ? 0 : 1,
        goalX: sx,
        goalZ: sz,
        legTime: 0,
        flybyCount: 0,
      };
      this.pickNextGoal(boat);
      this.boats.push(boat);
    });
  }

  private findSafePoint(nearX: number, nearZ: number, radius: number): { x: number; z: number } {
    for (let r = 3; r <= 28; r += 3) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const x = Math.max(this.corridor.minX + 3, Math.min(this.corridor.maxX - 3, nearX + Math.cos(a) * r));
        const z = Math.max(this.corridor.minZ + 3, Math.min(this.corridor.maxZ - 3, nearZ + Math.sin(a) * r));
        if (!pointBlocked(x, z, radius + 1.2, this.obstacles)) return { x, z };
      }
    }
    return { x: nearX, z: nearZ };
  }

  private pickNextGoal(boat: RoamingBoatState) {
    const c = this.corridor;
    const isFlyby = boat.mode === "flyby";
    for (let attempt = 0; attempt < 36; attempt++) {
      let gx: number;
      let gz: number;
      if (isFlyby) {
        // Pick a scenic waypoint close to the playable island perimeter so the boat glides right past in view
        const ang = this.rng() * Math.PI * 2;
        const dist = c.flybyMinR + this.rng() * (c.flybyMaxR - c.flybyMinR);
        gx = Math.cos(ang) * dist;
        gz = Math.sin(ang) * dist;
      } else {
        gx = c.minX + 4 + this.rng() * (c.maxX - c.minX - 8);
        gz = c.minZ + 4 + this.rng() * (c.maxZ - c.minZ - 8);
      }
      if (gx < c.minX + 2 || gx > c.maxX - 2 || gz < c.minZ + 2 || gz > c.maxZ - 2) continue;
      const d = Math.hypot(gx - boat.x, gz - boat.z);
      if (d < 12) continue;
      if (!pointBlocked(gx, gz, boat.radius + 2.0, this.obstacles)) {
        boat.goalX = gx;
        boat.goalZ = gz;
        boat.legTime = 0;
        return;
      }
    }
    // Fallback: flip across corridor safely
    const safe = this.findSafePoint(-boat.x * 0.6, -boat.z * 0.6, boat.radius + 1.5);
    boat.goalX = safe.x;
    boat.goalZ = safe.z;
    boat.legTime = 0;
  }

  private feelerClearance(x: number, z: number, angle: number, maxDist: number, radius: number, selfId: number): number {
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    const step = 2.0;
    for (let d = step; d <= maxDist; d += step) {
      const px = x + dx * d;
      const pz = z + dz * d;
      if (px < this.corridor.minX || px > this.corridor.maxX || pz < this.corridor.minZ || pz > this.corridor.maxZ) {
        return d - step;
      }
      if (pointBlocked(px, pz, radius + 0.8, this.obstacles)) {
        return d - step;
      }
      for (let j = 0; j < this.boats.length; j++) {
        if (j === selfId) continue;
        const other = this.boats[j];
        const minSep = radius + other.radius + 2.2;
        if ((px - other.x) ** 2 + (pz - other.z) ** 2 < minSep * minSep) {
          return d - step;
        }
      }
    }
    return maxDist;
  }

  step(dt: number, time: number, waterY: number, waveAmp: number, windX = 0.85, windZ = 0.52) {
    const hdt = Math.min(dt, 0.05);
    if (hdt <= 0) return;
    if (Math.hypot(windX, windZ) > 0.01) {
      this.windAngle = Math.atan2(windX, windZ);
    }

    for (let i = 0; i < this.boats.length; i++) {
      const b = this.boats[i];
      b.legTime += hdt;

      // Waypoint arrival / timeout -> alternate between random roam & periodic island flyby
      const distGoal = Math.hypot(b.goalX - b.x, b.goalZ - b.z);
      if (distGoal < 5.5 || b.legTime > 26) {
        if (b.mode === "flyby") {
          if (distGoal < 8.5) b.flybyCount++;
          b.mode = "roam";
          b.roamLegsLeft = 1 + (this.rng() < 0.45 ? 1 : 0);
        } else {
          b.roamLegsLeft--;
          if (b.roamLegsLeft <= 0) b.mode = "flyby";
        }
        this.pickNextGoal(b);
      }

      // 1) Desired heading toward waypoint
      const desired = Math.atan2(b.goalX - b.x, b.goalZ - b.z);
      let steer = wrapAngle(desired - b.heading);

      // 2) 3-whisker forward obstacle avoidance (center, +28 deg, -28 deg)
      const look = Math.max(10, b.speed * 3.4 + b.radius);
      const cClear = this.feelerClearance(b.x, b.z, b.heading, look, b.radius, b.id);
      const lClear = this.feelerClearance(b.x, b.z, b.heading + 0.52, look, b.radius, b.id);
      const rClear = this.feelerClearance(b.x, b.z, b.heading - 0.52, look, b.radius, b.id);

      if (cClear < look * 0.92 || lClear < look * 0.55 || rClear < look * 0.55) {
        const urgency = 1 - Math.min(cClear, lClear, rClear) / look;
        const turnDir = lClear >= rClear ? 1 : -1;
        steer = steer * (1 - urgency * 0.85) + turnDir * (0.9 + urgency * 1.4);
      }

      const maxTurn = 0.95; // rad/s smooth rudder response
      b.heading = wrapAngle(b.heading + Math.max(-maxTurn, Math.min(maxTurn, steer)) * hdt);

      // 3) Sailing-physics speed curve (Tidewright points-of-sail: slower upwind, fastest broad reach)
      const relWind = Math.abs(wrapAngle(b.heading - this.windAngle));
      // 0 = dead downwind, PI = dead upwind ("in irons")
      const pointOfSail =
        relWind > 2.55 ? 0.52 :             // upwind / tacking
        relWind > 1.35 ? 1.18 :             // beam / broad reach (fastest!)
        0.94;                               // running downwind
      const caution = cClear < look * 0.5 ? 0.45 : 1.0;
      const targetSpeed = b.baseSpeed * pointOfSail * caution;
      b.speed += (targetSpeed - b.speed) * Math.min(1, hdt * 2.2);

      // 4) Advance position with hard safety guard against obstacle penetration
      const fwdX = Math.sin(b.heading);
      const fwdZ = Math.cos(b.heading);
      const nx = b.x + fwdX * b.speed * hdt;
      const nz = b.z + fwdZ * b.speed * hdt;
      if (
        nx >= this.corridor.minX && nx <= this.corridor.maxX &&
        nz >= this.corridor.minZ && nz <= this.corridor.maxZ &&
        !pointBlocked(nx, nz, b.radius * 0.88, this.obstacles)
      ) {
        b.x = nx;
        b.z = nz;
      } else {
        // Hard bounce-turn away from boundary/rock
        b.heading = wrapAngle(b.heading + (lClear >= rClear ? 1.2 : -1.2) * hdt * 2.5);
        b.speed *= 0.4;
      }

      // 5) Gerstner wave buoyancy (spring-damper heave, pitch & roll synced with water.ts!)
      const halfL = b.length * 0.42;
      const halfW = b.halfWidth * 0.85;
      const rightX = fwdZ;
      const rightZ = -fwdX;
      const hC = sampleSeaHeight(b.x, b.z, time, waveAmp, this.waveTmp);
      const hBow = sampleSeaHeight(b.x + fwdX * halfL, b.z + fwdZ * halfL, time, waveAmp, this.waveTmp);
      const hStern = sampleSeaHeight(b.x - fwdX * halfL, b.z - fwdZ * halfL, time, waveAmp, this.waveTmp);
      const hPort = sampleSeaHeight(b.x - rightX * halfW, b.z - rightZ * halfW, time, waveAmp, this.waveTmp);
      const hStbd = sampleSeaHeight(b.x + rightX * halfW, b.z + rightZ * halfW, time, waveAmp, this.waveTmp);

      const targetHeave = hC;
      const targetPitch = Math.atan2(hStern - hBow, halfL * 2) * 0.85;
      const windHeel = Math.sin(wrapAngle(this.windAngle - b.heading)) * 0.055 * (b.speed / Math.max(b.baseSpeed, 1));
      const targetRoll = Math.atan2(hPort - hStbd, halfW * 2) * 0.85 + windHeel;

      // Critically damped spring-damper integration
      b.heaveVel += ((targetHeave - b.heave) * 18 - b.heaveVel * 5.2) * hdt;
      b.heave += b.heaveVel * hdt;
      b.pitchVel += ((targetPitch - b.pitch) * 16 - b.pitchVel * 5.0) * hdt;
      b.pitch += b.pitchVel * hdt;
      b.rollVel += ((targetRoll - b.roll) * 14 - b.rollVel * 4.6) * hdt;
      b.roll += b.rollVel * hdt;

      // Track water level (follows rising tides on Cam Ranh & Hoi An cleanly!)
      b.y = waterY + (b.baseY - (-1.6)) * 0.25 + b.heave;
    }
  }

  getWakeInputs(): readonly BoatWakeInput[] {
    this.wakeBuffer.length = 0;
    for (let i = 0; i < this.boats.length; i++) {
      const b = this.boats[i];
      this.wakeBuffer.push({
        x: b.x,
        z: b.z,
        dirX: Math.sin(b.heading),
        dirZ: Math.cos(b.heading),
        speed: b.speed,
        length: b.length,
        halfWidth: b.halfWidth,
      });
    }
    return this.wakeBuffer;
  }

  nearestBoat(cx: number, cz: number): { dist: number; speed: number } {
    let bestD = Infinity;
    let bestS = 0;
    for (let i = 0; i < this.boats.length; i++) {
      const b = this.boats[i];
      const d = Math.hypot(b.x - cx, b.z - cz);
      if (d < bestD) {
        bestD = d;
        bestS = b.speed;
      }
    }
    return { dist: bestD, speed: bestS };
  }
}
