import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three/webgpu";
import {
  Fn,
  cameraFar,
  cameraNear,
  cameraPosition,
  color,
  cos,
  dot,
  float,
  length,
  max,
  mix,
  mx_noise_float,
  mx_worley_noise_float,
  normalize,
  positionLocal,
  positionView,
  positionWorld,
  pow,
  screenUV,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
  vec4,
  viewportLinearDepth,
  viewportSharedTexture,
} from "three/tsl";
import { GERSTNER_WAVES } from "../engine/waves";

export const MAX_WAKE_BOATS = 8;

export type RenderQualityTier = "low" | "medium" | "high" | "ultra";

export interface WakeBoatInput {
  x: number;
  z: number;
  vx?: number;
  vz?: number;
  heading?: number;
  speed?: number;
}

export interface WaterTSLProps {
  tier: RenderQualityTier;
  waterY: number;
  waveScale: number;
  foamStrength?: number;
  refractionStrength?: number;
  sunsetRatio?: number;
  nightRatio?: number;
  baseColor?: string;
}

export interface WaterTSLController {
  material: THREE.MeshBasicNodeMaterial;
  uniforms: {
    uTime: ReturnType<typeof uniform<number>>;
    uWaveAmp: ReturnType<typeof uniform<number>>;
    uFoamStrength: ReturnType<typeof uniform<number>>;
    uRefraction: ReturnType<typeof uniform<number>>;
    uSunset: ReturnType<typeof uniform<number>>;
    uNight: ReturnType<typeof uniform<number>>;
    uSunDir: ReturnType<typeof uniform<THREE.Vector3>>;
  };
  setBoats: (boats: readonly WakeBoatInput[]) => void;
  update: (clockSec: number, waveAmp: number, sunsetRatio: number, nightRatio: number, sunDir?: THREE.Vector3) => void;
  dispose: () => void;
}

const TAU = Math.PI * 2;

/**
 * C06–C08 — Tidewright Stylized Water NodeMaterial in TSL:
 * - Exact 8-wave Gerstner displacement & analytical normals (CPU parity with waves.ts)
 * - Real scene depth shoreline foam (viewportLinearDepth), dual-layer Worley caustics, shallow->deep turquoise ramp
 * - Gentle screen-space refraction (viewportSharedTexture) with clean Fresnel fallback when disabled/unavailable
 * - Up to MAX_WAKE_BOATS = 8 moving Kelvin V-wakes & stern ripples (zero wake when stationary/disposed)
 */
export function createWaterTSLMaterial(opts?: {
  baseColor?: string;
  enableRefraction?: boolean;
  foamStrength?: number;
  refractionStrength?: number;
  tier?: number;
}): WaterTSLController {
  const isHigh = (opts?.tier ?? 2) >= 2;
  const uTime = uniform(0);
  const uWaveAmp = uniform(0.18);
  const uFoamStrength = uniform(opts?.foamStrength ?? 1.0);
  const uRefraction = uniform(opts?.enableRefraction ? (opts?.refractionStrength ?? 0.022) : 0.0);
  const uSunset = uniform(0.0);
  const uNight = uniform(0.0);
  const uSunDir = uniform(new THREE.Vector3(0.55, 0.68, 0.48));

  // 8 wake slots: vec4(x, z, speed, headingRad)
  const wakeUniforms = Array.from({ length: MAX_WAKE_BOATS }, () => uniform(new THREE.Vector4(0, 0, 0, 0)));

  const material = new THREE.MeshBasicNodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.side = THREE.DoubleSide;

  // 8-wave Gerstner displacement matching GERSTNER_WAVES in apps/web/src/engine/waves.ts
  const displacedPos = Fn(() => {
    const p = positionLocal.toVar();
    const x = p.x;
    const z = p.z;
    const dxAcc = float(0).toVar();
    const dyAcc = float(0).toVar();
    const dzAcc = float(0).toVar();

    for (let i = 0; i < GERSTNER_WAVES.length; i++) {
      const w = GERSTNER_WAVES[i];
      const k = TAU / w.l;
      const ampNode = uWaveAmp.mul(w.amp);
      const ph = x.mul(w.dx * k).add(z.mul(w.dz * k)).sub(uTime.mul(w.speed * k)).add(w.phase);
      const s = sin(ph);
      const c = cos(ph);
      const qa = ampNode.mul(w.q);
      dxAcc.addAssign(c.mul(qa).mul(w.dx));
      dzAcc.addAssign(c.mul(qa).mul(w.dz));
      dyAcc.addAssign(s.mul(ampNode));
    }

    p.x.addAssign(dxAcc);
    p.y.addAssign(dyAcc);
    p.z.addAssign(dzAcc);
    return p;
  })();

  material.positionNode = displacedPos;

  // Fragment stylized water shading in TSL
  const waterColor = Fn(() => {
    const wp = positionWorld;
    const xz = vec2(wp.x, wp.z);
    const t = uTime;

    // Analytical 8-wave Gerstner normal + wave height
    const nxAcc = float(0).toVar();
    const nyAcc = float(0).toVar();
    const nzAcc = float(0).toVar();
    const hAcc = float(0).toVar();
    for (let i = 0; i < GERSTNER_WAVES.length; i++) {
      const w = GERSTNER_WAVES[i];
      const k = TAU / w.l;
      const ampNode = uWaveAmp.mul(w.amp);
      const wa = ampNode.mul(k);
      const ph = wp.x.mul(w.dx * k).add(wp.z.mul(w.dz * k)).sub(t.mul(w.speed * k)).add(w.phase);
      const s = sin(ph);
      const c = cos(ph);
      hAcc.addAssign(s.mul(ampNode));
      nxAcc.subAssign(c.mul(wa).mul(w.dx));
      nzAcc.subAssign(c.mul(wa).mul(w.dz));
      nyAcc.subAssign(s.mul(wa).mul(w.q));
    }
    const nBase = normalize(vec3(nxAcc, float(1.0).add(nyAcc), nzAcc));

    // Natural painterly dual-scrolling micro-ripples (organic medium scale, no noisy pixel carpet)
    const rScale = isHigh ? 0.55 : 0.42;
    const rip1 = mx_noise_float(vec3(xz.mul(rScale).add(vec2(t.mul(0.32), t.mul(0.22))), t.mul(0.34)));
    const rip2 = mx_noise_float(vec3(xz.mul(rScale * 1.95).sub(vec2(t.mul(0.28), t.mul(-0.38))), t.mul(0.42).add(4.1)));
    const rip3 = mx_noise_float(vec3(xz.mul(rScale * 2.85).add(vec2(t.mul(-0.18), t.mul(0.45))), t.mul(0.56).add(9.3)));
    const nPerturb = vec3(
      rip1.sub(0.5).mul(0.22).add(rip2.sub(0.5).mul(0.14)),
      float(0.0),
      rip2.sub(0.5).mul(0.22).add(rip3.sub(0.5).mul(0.12)),
    );
    const nWave = normalize(nBase.add(nPerturb));

    // Real scene depth thickness (viewportLinearDepth vs water surface view depth)
    const sceneDepth = viewportLinearDepth.mul(cameraFar.sub(cameraNear)).add(cameraNear);
    const surfaceDepth = positionView.z.negate();
    const rawDepth = max(float(0.0), sceneDepth.sub(surfaceDepth));

    // Beer-Lambert stylized depth absorption: crystal-clear jade shallows -> deep natural sea-green teal
    const shallowFactor = smoothstep(0.0, 3.6, rawDepth);
    const deepFactor = smoothstep(1.4, 10.5, rawDepth);

    // Natural jade / emerald-teal water palette matching hand-painted reference (zero greyish cast)
    const mapTint = color(opts?.baseColor ?? "#0d6b73");
    const cShallowDay = mix(color("#1d9182"), mapTint, float(0.14));
    const cMidDay = mix(color("#0b5e68"), mapTint, float(0.20));
    const cDeepDay = color("#053340");

    const cShallowSun = color("#24857a");
    const cMidSun = color("#0f5663");
    const cDeepSun = color("#072a3b");

    const cShallowNight = color("#104452");
    const cMidNight = color("#08283b");
    const cDeepNight = color("#041322");

    const cShallow = mix(mix(cShallowDay, cShallowSun, uSunset), cShallowNight, uNight);
    const cMid = mix(mix(cMidDay, cMidSun, uSunset), cMidNight, uNight);
    const cDeep = mix(mix(cDeepDay, cDeepSun, uSunset), cDeepNight, uNight);

    const colWaterRamp = mix(mix(cShallow, cMid, shallowFactor), cDeep, deepFactor);

    // Organic underwater sea-green current mottling (painterly variation across the seabed)
    const underMottle = mx_noise_float(vec3(xz.mul(0.22).add(vec2(t.mul(0.07), t.mul(-0.05))), t.mul(0.08)));
    const colTinted = colWaterRamp.mul(mix(float(0.86), float(1.14), underMottle));

    // Gentle screen-space seabed refraction when enabled (clean Fresnel transparency fallback when disabled)
    const colBase = opts?.enableRefraction
      ? (() => {
          const refrUv = screenUV.add(vec2(nWave.x, nWave.z).mul(uRefraction));
          const refrSample = viewportSharedTexture(refrUv).rgb;
          const refrWeight = float(1.0).sub(smoothstep(0.2, 5.5, rawDepth)).mul(0.70);
          return mix(colTinted, mix(refrSample, colTinted, float(0.30)), refrWeight);
        })()
      : colTinted;

    // Dual-layer Worley underwater caustics dancing over shallow/mid rocks & seagrass
    const cUv1 = vec3(xz.mul(0.42).add(vec2(t.mul(0.16), t.mul(0.11))), t.mul(0.14));
    const cUv2 = vec3(xz.mul(0.35).sub(vec2(t.mul(0.14), t.mul(-0.17))), t.mul(0.12).add(2.9));
    const causticRaw = mx_worley_noise_float(cUv1).add(mx_worley_noise_float(cUv2)).mul(0.55);
    const causticWeb = smoothstep(0.60, 0.90, causticRaw);
    const causticMask = float(1.0).sub(smoothstep(0.25, 7.5, rawDepth)).mul(float(1.0).sub(uNight.mul(0.5))).mul(0.58);
    const causticTint = mix(mix(color("#7df5dc"), color("#ffd9a0"), uSunset), color("#54b2de"), uNight);
    const colCaustic = colBase.add(causticTint.mul(causticWeb).mul(causticMask));

    // Subtle rich sea-teal Fresnel reflection (keeps far water lush emerald-teal, never grey)
    const viewDir = normalize(cameraPosition.sub(wp));
    const ndotv = max(float(0.0), dot(nWave, viewDir));
    const fresnel = pow(float(1.0).sub(ndotv), float(4.2));
    const skyReflect = mix(mix(color("#2d8d9e"), color("#c98a5b"), uSunset), color("#16324d"), uNight);
    const colReflect = mix(colCaustic, skyReflect, fresnel.mul(0.22));

    // Organic painterly wave-broken white highlights + sparse crisp star sparkles
    const sunDir = normalize(uSunDir);
    const halfVec = normalize(sunDir.add(viewDir));
    const specDot = max(float(0.0), dot(nWave, halfVec));
    const glintPatch = smoothstep(0.89, 0.95, specDot.add(rip1.sub(0.5).mul(0.14)));
    const crispGlint = smoothstep(0.48, 0.68, glintPatch.mul(rip2.add(0.28)));
    const starSparkle = smoothstep(0.82, 0.90, rip3).mul(smoothstep(0.76, 0.92, specDot));
    const specCombined = crispGlint.mul(0.78).add(starSparkle.mul(1.05));
    const sunCol = mix(mix(color("#ffffff"), color("#ffe2b0"), uSunset), color("#b2d8ff"), uNight);
    const colLit = colReflect.add(sunCol.mul(specCombined).mul(mix(float(0.92), float(0.52), uNight)));

    // Crisp thin shoreline foam hugging rocks/islands + soft animated shore ripple ring
    const foamNoise = mx_noise_float(vec3(xz.mul(0.95).add(vec2(t.mul(0.20), t.mul(-0.14))), t.mul(0.28)));
    const shoreEdge = float(1.0).sub(smoothstep(0.0, 0.30, rawDepth.add(foamNoise.sub(0.5).mul(0.10))));
    const shoreRing = sin(rawDepth.mul(8.8).sub(t.mul(2.5)).add(foamNoise.mul(2.2)));
    const shoreRipple = smoothstep(0.80, 0.94, shoreRing).mul(float(1.0).sub(smoothstep(0.15, 1.4, rawDepth))).mul(0.48);
    const crestFoam = smoothstep(0.21, 0.32, hAcc.add(foamNoise.mul(0.05))).mul(0.22);

    // C08 — Curved concentric ripple wakes trailing gracefully behind moving boats (MAX_WAKE_BOATS = 8)
    const wakeFoam = float(0.0).toVar();
    for (let i = 0; i < MAX_WAKE_BOATS; i++) {
      const b = wakeUniforms[i];
      const bSpeed = b.z;
      const heading = b.w;
      const fwd = vec2(sin(heading), cos(heading));
      const right = vec2(cos(heading), sin(heading).negate());
      const rel = xz.sub(vec2(b.x, b.z));
      const behind = dot(rel, fwd).negate(); // positive behind stern
      const side = dot(rel, right).abs();
      const activeBoat = smoothstep(0.15, 0.65, bSpeed);
      // Smooth curved arc profile (sqrt curve instead of rigid straight V-sticks)
      const curveOffset = max(float(0.0), behind.add(0.6)).pow(0.68).mul(0.82);
      const innerArc = side.sub(curveOffset.add(0.35)).abs();
      const outerArc = side.sub(curveOffset.mul(1.38).add(0.75)).abs();
      const arc1 = float(1.0).sub(smoothstep(0.05, 0.19, innerArc));
      const arc2 = float(1.0).sub(smoothstep(0.04, 0.16, outerArc)).mul(0.52);
      const lengthFade = smoothstep(-0.5, 0.7, behind).mul(float(1.0).sub(smoothstep(3.2, 9.5, behind)));
      const sternWave = sin(behind.mul(3.4).sub(t.mul(4.5))).mul(0.22).add(0.78);
      wakeFoam.addAssign(arc1.add(arc2).mul(lengthFade).mul(sternWave).mul(activeBoat).mul(0.68));
    }

    const totalFoam = smoothstep(0.30, 0.62, shoreEdge.add(shoreRipple).add(crestFoam).add(wakeFoam)).mul(uFoamStrength);
    const foamColor = mix(mix(color("#e6fcf9"), color("#ffefd6"), uSunset), color("#82b2d4"), uNight);
    const finalRgb = mix(colLit, foamColor, totalFoam.clamp(0.0, 1.0));

    // Match original shader fog distance horizon blend
    const dist = length(wp.sub(cameraPosition));
    const fogAmt = smoothstep(55.0, 175.0, dist);
    const horizonCol = mix(mix(color("#bfe8ff"), color("#ffbe88"), uSunset), color("#1a2b47"), uNight);
    const rgb = mix(finalRgb, horizonCol, fogAmt);

    // Crystal-clear transparency in shallows (0.24) -> rich deep sea-teal (0.88) so seagrass, coral & fish pop vividly
    const alpha = mix(float(0.24), float(0.88), smoothstep(0.0, 4.4, rawDepth)).max(totalFoam).max(specCombined.mul(0.72));
    return vec4(rgb, alpha.clamp(0.0, 1.0));
  })();

  material.colorNode = waterColor;

  const setBoats = (boats: readonly WakeBoatInput[]) => {
    for (let i = 0; i < MAX_WAKE_BOATS; i++) {
      const b = boats[i];
      if (!b) {
        wakeUniforms[i].value.set(0, 0, 0, 0);
        continue;
      }
      const speed = b.speed ?? Math.hypot(b.vx ?? 0, b.vz ?? 0);
      const heading = b.heading ?? (speed > 0.05 ? Math.atan2(b.vx ?? 0, b.vz ?? 0) : 0);
      wakeUniforms[i].value.set(b.x, b.z, speed > 0.1 ? speed : 0, heading);
    }
  };

  const update = (clockSec: number, waveAmp: number, sunsetRatio: number, nightRatio: number, sunDir?: THREE.Vector3) => {
    uTime.value = clockSec;
    uWaveAmp.value = waveAmp;
    uSunset.value = Math.max(0, Math.min(1, sunsetRatio));
    uNight.value = Math.max(0, Math.min(1, nightRatio));
    if (sunDir) uSunDir.value.copy(sunDir);
  };

  return {
    material,
    uniforms: { uTime, uWaveAmp, uFoamStrength, uRefraction, uSunset, uNight, uSunDir },
    setBoats,
    update,
    dispose: () => material.dispose(),
  };
}

/** Declarative R3F <WaterTSL /> component for R3F scene trees. */
export function WaterTSL({
  tier,
  waterY,
  waveScale,
  foamStrength = 1.0,
  refractionStrength = 0.018,
  sunsetRatio = 0,
  nightRatio = 0,
  baseColor,
}: WaterTSLProps) {
  const enableRefraction = tier !== "low";
  const ctrl = useMemo(
    () => createWaterTSLMaterial({ baseColor, enableRefraction, foamStrength, refractionStrength }),
    [baseColor, enableRefraction, foamStrength, refractionStrength],
  );
  const geometry = useMemo(() => {
    const segs = tier === "low" ? 64 : 128;
    const g = new THREE.PlaneGeometry(360, 360, segs, segs);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [tier]);
  const meshRef = useRef<THREE.Mesh>(null);

  useEffect(() => () => {
    ctrl.dispose();
    geometry.dispose();
  }, [ctrl, geometry]);

  useFrame((state) => {
    ctrl.update(state.clock.elapsedTime, 0.18 * waveScale, sunsetRatio, nightRatio);
    if (meshRef.current) meshRef.current.position.y = waterY;
  });

  return <mesh ref={meshRef} position={[0, waterY, 0]} geometry={geometry} material={ctrl.material} />;
}
