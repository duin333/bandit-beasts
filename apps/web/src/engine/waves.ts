/**
 * Shared 8-component Gerstner ocean wave model (CPU/GPU parity, calibrated from Tidewright 10-env.js).
 * High steepness Q (0.68..0.86) + multi-octave wavelengths create genuine rolling, pinched swells ("sóng dập dìu").
 */

export interface WaveComponent {
  readonly dx: number;
  readonly dz: number;
  readonly q: number;     // steepness (0..1)
  readonly l: number;     // wavelength (meters)
  readonly amp: number;   // relative amplitude weight (sum ≈ 1.0)
  readonly phase: number; // initial phase offset
  readonly speed: number; // deep-water dispersion c = sqrt(g * L / 2pi)
}

const TAU = Math.PI * 2;
const PREVAILING = Math.atan2(0.5, 0.866); // Tidewright prevailing wind direction (30 deg)

const makeWave = (l: number, amp: number, q: number, offsetRad: number, idx: number): WaveComponent => {
  const a = PREVAILING + offsetRad;
  return {
    dx: Math.sin(a),
    dz: Math.cos(a),
    q,
    l,
    amp,
    phase: idx * 1.7,
    speed: Math.sqrt((9.81 * l) / TAU),
  };
};

// 8-component Tidewright-scaled spectrum tuned to arena scale (dramatic rolling swells -> lively mid chop -> crisp short chop)
export const GERSTNER_WAVES: readonly WaveComponent[] = [
  makeWave(38.0, 0.32, 0.80,  0.00, 0),
  makeWave(24.0, 0.23, 0.84,  0.38, 1),
  makeWave(16.0, 0.16, 0.86, -0.46, 2),
  makeWave(10.5, 0.11, 0.86,  0.76, 3),
  makeWave( 6.8, 0.075, 0.82, -0.92, 4),
  makeWave( 4.4, 0.048, 0.78,  0.24, 5),
  makeWave( 2.8, 0.032, 0.72,  1.36, 6),
  makeWave( 1.8, 0.025, 0.66, -1.25, 7),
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

/** Per-map sea state multiplier so open bays roll lively while sheltered rivers stay gentler. */
export function mapWaveScale(mapId: string): number {
  if (mapId === "cam_ranh_sub") return 1.15;
  if (mapId === "ha_long_bay" || mapId === "harbor_sunset") return 1.05;
  if (mapId === "cai_rang_market") return 0.52;
  if (mapId === "hoi_an_lantern") return 0.44;
  return 0.95;
}

/** Raw 8-wave Gerstner displacement + analytical normal + Jacobian at rest point (x, z). */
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
