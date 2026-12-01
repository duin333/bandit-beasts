/**
 * Shared 4-component Gerstner wave model (CPU/GPU parity, inspired by Tidewright 10-env.js).
 * Both water.ts (GLSL vertex/fragment) and boats.ts (CPU spring-damper buoyancy) evaluate these exact constants.
 */

export interface WaveComponent {
  readonly dx: number;
  readonly dz: number;
  readonly q: number;     // steepness (0..1)
  readonly l: number;     // wavelength (meters)
  readonly amp: number;   // relative amplitude weight
  readonly phase: number; // initial phase offset
  readonly speed: number; // deep-water dispersion c = sqrt(g * L / 2pi)
}

const TAU = Math.PI * 2;
const makeWave = (angleDeg: number, q: number, l: number, amp: number, phase: number): WaveComponent => {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    dx: Math.sin(rad),
    dz: Math.cos(rad),
    q,
    l,
    amp,
    phase,
    speed: Math.sqrt((9.81 * l) / TAU),
  };
};

// 4 well-separated directional components (prevailing swell + cross-swell + mid chop + short chop)
export const GERSTNER_WAVES: readonly WaveComponent[] = [
  makeWave(24, 0.36, 22.0, 0.44, 0.0),
  makeWave(-38, 0.30, 14.5, 0.28, 1.7),
  makeWave(68, 0.24, 8.8, 0.18, 3.4),
  makeWave(-74, 0.20, 5.4, 0.10, 5.1),
];

export interface WaveSample {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  jacobian: number;
}

export function createWaveSample(): WaveSample {
  return { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, jacobian: 1 };
}

/** Per-map sea state multiplier so bays feel livelier than sheltered rivers. */
export function mapWaveScale(mapId: string): number {
  if (mapId === "cam_ranh_sub") return 1.25;
  if (mapId === "ha_long_bay") return 1.0;
  if (mapId === "cai_rang_market") return 0.55;
  if (mapId === "hoi_an_lantern") return 0.45;
  return 0.85;
}

/** Raw Gerstner displacement + analytical normal + Jacobian at rest point (x, z). */
export function sampleWave(x: number, z: number, t: number, amplitude: number, out: WaveSample): WaveSample {
  let dx = 0, dy = 0, dz = 0;
  let nx = 0, ny = 0, nz = 0;
  let jxx = 1, jzz = 1, jxz = 0;

  if (amplitude > 1e-4) {
    for (let i = 0; i < GERSTNER_WAVES.length; i++) {
      const w = GERSTNER_WAVES[i];
      const k = TAU / w.l;
      const a = w.amp * amplitude;
      const ph = k * (w.dx * x + w.dz * z) - w.speed * k * t + w.phase;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      const qa = w.q * a;
      const wa = k * a;

      dx += w.dx * qa * c;
      dz += w.dz * qa * c;
      dy += a * s;

      nx -= w.dx * wa * c;
      nz -= w.dz * wa * c;
      ny -= w.q * wa * s;

      const jTerm = w.q * wa * s;
      jxx -= w.dx * w.dx * jTerm;
      jzz -= w.dz * w.dz * jTerm;
      jxz -= w.dx * w.dz * jTerm;
    }
  }

  out.x = dx;
  out.y = dy;
  out.z = dz;
  const len = Math.hypot(nx, 1 + ny, nz) || 1;
  out.nx = nx / len;
  out.ny = (1 + ny) / len;
  out.nz = nz / len;
  out.jacobian = jxx * jzz - jxz * jxz;
  return out;
}

/**
 * Water surface height & normal AT world position (x, z), inverting the horizontal Gerstner shift
 * in 2 fixed-point iterations (same technique as Tidewright env.seaHeight).
 */
export function sampleSeaHeight(x: number, z: number, t: number, amplitude: number, out: WaveSample): number {
  sampleWave(x, z, t, amplitude, out);
  if (amplitude > 1e-4) {
    sampleWave(x - out.x, z - out.z, t, amplitude, out);
    sampleWave(x - out.x, z - out.z, t, amplitude, out);
  }
  return out.y;
}
