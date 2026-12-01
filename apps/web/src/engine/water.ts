import * as THREE from "three";
import { GERSTNER_WAVES } from "./waves";

export const MAX_WAKE_BOATS = 8;

export interface BoatWakeInput {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  length: number;
  halfWidth: number;
}

// Bake all 8 shared Tidewright-calibrated Gerstner waves into GLSL constants for exact CPU/GPU parity.
const GLSL_WAVES = GERSTNER_WAVES.map(
  (w, i) => `const vec4 W${i}A = vec4(${w.dx.toFixed(5)}, ${w.dz.toFixed(5)}, ${w.q.toFixed(4)}, ${w.l.toFixed(3)});
const vec3 W${i}B = vec3(${w.speed.toFixed(5)}, ${w.amp.toFixed(4)}, ${w.phase.toFixed(4)});`,
).join("\n");

const VERTEX = /* glsl */ `
uniform float uTime, uAmplitude;
uniform int uTier;
varying vec3 worldPosition, viewPosition, vWaveNormal;
varying vec4 clipPosition;
varying float vJacobian, vJacobianLag, vWaveHeight;
#include <fog_pars_vertex>
${GLSL_WAVES}

void evalGerstner(vec2 p, float t, float amp, int count, out vec3 disp, out vec3 norm, out float jac) {
  disp = vec3(0.0);
  vec3 nAcc = vec3(0.0);
  float jxx = 1.0, jzz = 1.0, jxz = 0.0;
  if (amp > 0.0001) {
    vec4 WA[8];
    WA[0] = W0A; WA[1] = W1A; WA[2] = W2A; WA[3] = W3A;
    WA[4] = W4A; WA[5] = W5A; WA[6] = W6A; WA[7] = W7A;
    vec3 WB[8];
    WB[0] = W0B; WB[1] = W1B; WB[2] = W2B; WB[3] = W3B;
    WB[4] = W4B; WB[5] = W5B; WB[6] = W6B; WB[7] = W7B;
    for (int i = 0; i < 8; i++) {
      if (i >= count) break;
      vec2 D = WA[i].xy;
      float Q = WA[i].z, L = WA[i].w;
      float spd = WB[i].x, a = WB[i].y * amp, ph0 = WB[i].z;
      float k = 6.2831853 / L;
      float ph = k * dot(D, p) - spd * k * t + ph0;
      float s = sin(ph), c = cos(ph);
      float qa = Q * a, wa = k * a;
      disp.xz += D * (qa * c);
      disp.y += a * s;
      nAcc.xz -= D * (wa * c);
      nAcc.y -= Q * wa * s;
      float jt = Q * wa * s;
      jxx -= D.x * D.x * jt;
      jzz -= D.y * D.y * jt;
      jxz -= D.x * D.y * jt;
    }
  }
  norm = normalize(vec3(nAcc.x, 1.0 + nAcc.y, nAcc.z));
  jac = jxx * jzz - jxz * jxz;
}

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  int count = uTier >= 2 ? 8 : uTier == 1 ? 6 : 4;
  vec3 disp, wNorm;
  float jac;
  evalGerstner(world.xz, uTime, uAmplitude, count, disp, wNorm, jac);
  // Lagged Jacobian (t - 1.3s, Tidewright 21-ocean.js): whitecap foam lingers as lace on wave backs
  float jacLag = jac;
  if (uTier >= 2 && uAmplitude > 0.05) {
    vec3 dLag, nLag;
    evalGerstner(world.xz, uTime - 1.3, uAmplitude, 4, dLag, nLag, jacLag);
  }
  world.xyz += disp;
  worldPosition = world.xyz;
  vWaveNormal = wNorm;
  vJacobian = jac;
  vJacobianLag = jacLag;
  vWaveHeight = disp.y;
  vec4 mvPosition = viewMatrix * world;
  viewPosition = mvPosition.xyz;
  clipPosition = projectionMatrix * mvPosition;
  gl_Position = clipPosition;
  #include <fog_vertex>
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime, uNight, uRain, uNear, uFar, uSceneReady, uFlash, uAmplitude;
uniform vec3 uBase, uSky, uSun, uSunDir;
uniform int uTier, uBoatCount;
uniform sampler2D uOpaque, uDepth;
uniform mat4 uProjection;
uniform vec4 uBoatPos[${MAX_WAKE_BOATS}]; // x, z, speed, length
uniform vec4 uBoatDir[${MAX_WAKE_BOATS}]; // dirX, dirZ, halfWidth, 0
varying vec3 worldPosition, viewPosition, vWaveNormal;
varying vec4 clipPosition;
varying float vJacobian, vJacobianLag, vWaveHeight;
#include <packing>
#include <fog_pars_fragment>

float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p + 19.19); return fract(p.x * p.y); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
float depthAt(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(uDepth, uv).r, uNear, uFar); }

vec3 reflectionColor(vec3 ray, vec3 base) {
  for (int i = 0; i < 8; i++) {
    vec3 point = viewPosition + ray * (0.7 + 0.85 * float(i));
    if (point.z > -uNear) break;
    vec4 clip = uProjection * vec4(point, 1.0);
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    if (min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)) < 0.01) break;
    float difference = -point.z - depthAt(uv);
    if (difference > 0.0 && difference < 1.05 && -point.z < uFar * 0.98) {
      float edge = smoothstep(0.02, 0.18, min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)));
      return mix(base, texture2D(uOpaque, uv).rgb, edge * 0.72);
    }
  }
  return base;
}

float waterHeight(vec2 p, float t, int octaves) {
  float h = 0.0, amp = 0.52;
  vec2 d1 = vec2(t * 0.34, -t * 0.22);
  vec2 d2 = vec2(-t * 0.25, t * 0.36);
  vec2 q = p * 0.38;
  for (int i = 0; i < 4; i++) {
    if (i >= octaves) break;
    float n = noise2(q + (i == 0 || i == 2 ? d1 : d2) * (1.0 + float(i) * 0.35));
    h += n * amp;
    q = mat2(1.62, 1.18, -1.18, 1.62) * q + vec2(13.7, 7.1);
    amp *= 0.48;
  }
  return h;
}

// Tidewright-inspired long broken glitter column under low sun/moon
float glitterColumn(vec3 R, vec3 L, float azSharp, float elSoft) {
  vec2 rh = normalize(R.xz + vec2(1e-5));
  vec2 lh = normalize(L.xz + vec2(1e-5));
  float az = pow(max(dot(rh, lh), 0.0), azSharp);
  float el = exp(-pow((R.y - L.y) / elSoft, 2.0));
  return az * el;
}

void main() {
  vec2 p = worldPosition.xz;
  float dist = length(viewPosition);
  int oct = uTier >= 3 ? 4 : uTier >= 2 ? 3 : 2;

  // 4-scale scrolling chop ripples blended with analytical 8-wave Gerstner normal
  float eps = mix(0.12, 0.42, smoothstep(10.0, 95.0, dist));
  float h0 = waterHeight(p, uTime, oct);
  float hx = waterHeight(p + vec2(eps, 0.0), uTime, oct);
  float hz = waterHeight(p + vec2(0.0, eps), uTime, oct);
  float rippleStrength = (uTier >= 2 ? 1.05 : 0.72) + uRain * 0.45;
  vec2 slope = vec2(hx - h0, hz - h0) / eps * rippleStrength;
  slope *= 1.0 - smoothstep(55.0, 210.0, dist);
  // Procedural concentric raindrop ripples on ocean surface during rain/storms (Tidewright 21-ocean.js OCEAN_RAIN)
  float rainSplash = 0.0;
  if (uRain > 0.05 && uTier >= 1 && dist < 85.0) {
    vec2 rp = p * 0.75;
    vec2 cell = floor(rp);
    vec2 f = fract(rp) - 0.5;
    float seed = hash(cell);
    float age = fract(uTime * 1.55 + seed * 7.13);
    float rDist = length(f - (vec2(hash(cell + 1.7), hash(cell + 3.1)) - 0.5) * 0.38);
    float ring = sin((rDist - age * 0.45) * 42.0) * exp(-abs(rDist - age * 0.45) * 16.0) * (1.0 - age) * (1.0 - smoothstep(25.0, 85.0, dist));
    slope += normalize(f + vec2(1e-4)) * ring * uRain * 0.78;
    rainSplash = max(0.0, ring) * uRain * 0.35;
  }
  vec3 fbmN = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 N = normalize(vec3(vWaveNormal.x * 1.45 + fbmN.x * 0.85, vWaveNormal.y, vWaveNormal.z * 1.45 + fbmN.z * 0.85));

  vec3 V = normalize(cameraPosition - worldPosition);
  float NdotV = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = 0.045 + 0.955 * pow(1.0 - NdotV, 5.0);

  // Tidewright 21-ocean.js wave height occlusion + deep indigo troughs -> teal crests + Aivazovsky backlit jade translucency
  float normH = clamp(vWaveHeight / max(uAmplitude, 0.12), -1.0, 1.0);
  float heightOcc = mix(0.58, 1.04, smoothstep(-1.0, 0.75, normH));
  vec3 deepCol = uBase * (uNight > 0.5 ? vec3(0.22, 0.34, 0.48) : vec3(0.28, 0.46, 0.62));
  vec3 shallowCol = mix(uBase, vec3(0.22, 0.66, 0.70), 0.45);
  vec3 water = mix(deepCol, shallowCol, clamp(0.22 + normH * 0.26 + h0 * 0.12, 0.0, 0.68)) * heightOcc;
  float steep = smoothstep(0.03, 0.24, 1.0 - vWaveNormal.y);
  float thin = smoothstep(0.18, 0.85, normH + (1.0 - vJacobian) * 0.8) * steep / (1.0 + dist * 0.005);
  float backlit = pow(max(dot(-V, uSunDir), 0.0), 3.0) * (0.35 + 0.65 * (1.0 - NdotV));
  vec3 jadeTint = mix(vec3(0.04, 0.32, 0.28), vec3(0.12, 0.62, 0.48), thin);
  vec3 sss = jadeTint * thin * (0.45 + backlit * 1.35) * (1.0 - uNight * 0.62);
  water += sss;

  // Silky reflected sky gradient + colder steely night tint + warm sun/moon glow + lightning flash reflection
  vec3 R = reflect(-V, N);
  float reflElev = clamp(abs(R.y) + 0.02, 0.0, 1.0);
  vec3 skyZen = uNight > 0.5 ? vec3(0.05, 0.09, 0.20) : vec3(0.22, 0.46, 0.76);
  vec3 reflected = mix(uSky, skyZen, pow(reflElev, 0.62));
  reflected = mix(reflected, vec3(0.84, 0.92, 1.0) * dot(reflected, vec3(0.3, 0.5, 0.2)), 0.48 * uNight);
  float reflSun = max(dot(R, uSunDir), 0.0);
  reflected += uSun * pow(reflSun, 8.0) * (uNight > 0.5 ? 0.12 : 0.30);
  reflected += vec3(0.62, 0.74, 1.0) * uFlash * (0.25 + 0.55 * fresnel);

  // Analytical Gerstner Jacobian whitecap foam (current + 1.3s lagged persistence cut into organic lace)
  float foam = rainSplash;
  float openFoam = 0.0;
  if (uTier >= 1 && uAmplitude > 0.08) {
    float stormBias = uRain * 0.14;
    float pinchNow = smoothstep(0.86 + stormBias, 0.42, vJacobian);
    float pinchLag = smoothstep(0.82 + stormBias, 0.46, vJacobianLag) * 0.68;
    float crestBreak = smoothstep(0.32 - stormBias, 0.82, normH) * smoothstep(0.42, 0.78, h0) * (0.48 + uRain * 0.42);
    float lace = smoothstep(0.30, 0.72, h0);
    openFoam = max(max(pinchNow, pinchLag), crestBreak);
    foam = max(foam, openFoam * lace * 0.88);
  }
  // Aerated turquoise water halo directly underneath open-water breakers (Tidewright 21-ocean.js)
  water += vec3(0.03, 0.16, 0.17) * clamp((openFoam - 0.22) * 1.4, 0.0, 1.0) * (1.0 - foam) * (1.0 - uNight * 0.65);

  // Real-time Kelvin V-shaped boat wake + stern wash + hull contact AO (0 extra draw calls!)
  float hullAO = 1.0;
  if (uTier >= 1 && uBoatCount > 0) {
    for (int i = 0; i < ${MAX_WAKE_BOATS}; i++) {
      if (i >= uBoatCount) break;
      vec4 bp = uBoatPos[i];
      vec4 bd = uBoatDir[i];
      float spd = bp.z;
      float bLen = max(bp.w, 3.0);
      float bHw = max(bd.z, 1.0);
      vec2 rel = p - bp.xy;
      float along = dot(rel, bd.xy);
      float across = abs(rel.x * (-bd.y) + rel.y * bd.x);

      float hullMask = (1.0 - smoothstep(bLen * 0.42, bLen * 0.72, abs(along)))
                     * (1.0 - smoothstep(bHw * 0.65, bHw * 1.45, across));
      hullAO *= 1.0 - hullMask * 0.46;

      float behind = -along - bLen * 0.32;
      float wakeLen = clamp(spd * 5.2, 4.0, 26.0);
      if (behind > -1.0 && behind < wakeLen && spd > 0.25) {
        float fade = smoothstep(-0.6, 1.4, behind) * (1.0 - smoothstep(wakeLen * 0.32, wakeLen, behind));
        float armPos = bHw * 0.72 + max(behind, 0.0) * 0.354;
        float armW = 0.45 + max(behind, 0.0) * 0.11;
        float vArm = exp(-pow((across - armPos) / armW, 2.0));
        float ripples = 0.65 + 0.35 * sin(behind * 2.2 - uTime * 5.5 + across * 1.4);
        float centerWash = exp(-pow(across / (bHw * 0.85 + max(behind, 0.0) * 0.09), 2.0))
                         * (1.0 - smoothstep(0.0, wakeLen * 0.62, behind));
        float spdK = smoothstep(0.25, 2.4, spd);
        float wFoam = (vArm * ripples * 0.78 + centerWash * 0.56) * fade * spdK * (0.52 + 0.48 * h0);
        foam = max(foam, clamp(wFoam, 0.0, 0.82));
      }
    }
  }

  // Depth-based refraction + organic shoreline surf foam
  if (uSceneReady > 0.5) {
    vec2 uv = clipPosition.xy / clipPosition.w * 0.5 + 0.5;
    float atWater = -viewPosition.z;
    float depth = depthAt(uv);
    float thickness = max(0.0, depth - atWater);
    if (depth < uFar * 0.98 && thickness > 0.003) {
      vec2 source = clamp(uv + slope * min(0.022, thickness * 0.009), 0.002, 0.998);
      if (depthAt(source) < atWater + 0.015) source = uv;
      vec3 transmit = exp(-thickness * vec3(0.58, 0.30, 0.22));
      water = mix(water, texture2D(uOpaque, source).rgb, transmit * 0.85);
      float shore = 1.0 - smoothstep(0.04, 0.68, thickness);
      float washBand = pow(0.5 + 0.5 * sin(thickness * 10.5 - uTime * 2.2 + h0 * 3.5), 6.0) * (1.0 - smoothstep(0.15, 1.85, thickness));
      foam = max(foam, max(shore * 0.82, washBand * 0.48) * smoothstep(0.22, 0.70, h0));
    }
    if (uTier == 3) reflected = reflectionColor(mat3(viewMatrix) * R, reflected);
  }

  // Chop-broken moon/sun glitter path + elongated broken reflection column (Tidewright 21-ocean.js gmask)
  vec3 H = normalize(V + uSunDir);
  float NdotH = max(dot(N, H), 0.0);
  float nearChop = smoothstep(0.36, 0.68, h0) * 1.35;
  float farSwell = 0.24 + 0.95 * smoothstep(-0.30, 0.55, normH);
  float gmask = mix(nearChop, farSwell, smoothstep(22.0, 120.0, dist));
  float glitterTight = pow(NdotH, uTier >= 2 ? 320.0 : 120.0) * 1.55 * gmask;
  float glitterBroad = pow(NdotH, 28.0) * 0.16;
  float colLobe = glitterColumn(R, uSunDir, uNight > 0.5 ? 55.0 : 42.0, 0.24) * (uNight > 0.5 ? 0.34 : 0.44) * (0.18 + 0.82 * gmask);
  vec3 sunSpec = uSun * (glitterTight + glitterBroad + colLobe) * (1.0 - uRain * 0.45) * (uNight > 0.5 ? 0.52 : 1.0);
  sunSpec *= (1.0 - foam * 0.82);

  vec3 color = mix(water, reflected, clamp(fresnel * 0.88 + 0.08, 0.0, 0.94)) * hullAO + sunSpec;
  vec3 foamColor = mix(vec3(0.92, 0.96, 0.98), vec3(0.54, 0.62, 0.74), uNight) + vec3(0.35, 0.42, 0.55) * uFlash;
  color = mix(color, foamColor, clamp(foam, 0.0, 0.92));

  // Seamless circular horizon mist & edge feather (keeps waves vivid up close, dissolves ocean rim seamlessly into sky with no square corners!)
  float radial = length(worldPosition.xz);
  float horizonMist = smoothstep(95.0, 235.0, dist);
  float edgeFeather = 1.0 - smoothstep(175.0, 246.0, radial);
  vec3 mistCol = uSky + uSun * pow(max(dot(-V, uSunDir), 0.0), 6.0) * (uNight > 0.5 ? 0.06 : 0.22);
  color = mix(color, mistCol, horizonMist * 0.78);

  gl_FragColor = vec4(color, mix(0.95, 1.0, horizonMist) * edgeFeather);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

/** Non-linear near-dense ocean grid: ~1m vertex spacing near the island/camera, stretching smoothly to 500m horizon in 1 draw call. */
function buildOceanGeometry(segments: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(500, 500, segments, segments);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i) / 250; // -1..1
    const uy = pos.getY(i) / 250; // -1..1
    const r = Math.hypot(ux, uy);
    if (r > 1e-5) {
      const k = Math.min(1, r);
      const scale = 0.28 + 0.72 * k * k;
      pos.setXY(i, ux * scale * 250, uy * scale * 250);
    }
  }
  pos.needsUpdate = true;
  return geo;
}

export class ArenaWater {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private target?: THREE.WebGLRenderTarget;
  private checked = false;
  private available = true;
  private readonly screenSize = new THREE.Vector2();
  private readonly excluded: THREE.Object3D[] = [];
  private readonly boatPos: THREE.Vector4[] = Array.from({ length: MAX_WAKE_BOATS }, () => new THREE.Vector4());
  private readonly boatDir: THREE.Vector4[] = Array.from({ length: MAX_WAKE_BOATS }, () => new THREE.Vector4(0, 1, 1.5, 0));
  private readonly uniforms;

  constructor(color: string, private readonly tier: number) {
    this.uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uAmplitude: { value: 0 }, uTier: { value: tier }, uFlash: { value: 0 },
      uBase: { value: new THREE.Color(color) }, uSky: { value: new THREE.Color() }, uSun: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3() }, uNear: { value: 0.1 }, uFar: { value: 400 }, uNight: { value: 0 }, uRain: { value: 0 },
      uSceneReady: { value: 0 }, uOpaque: { value: null }, uDepth: { value: null }, uProjection: { value: new THREE.Matrix4() },
      uBoatCount: { value: 0 }, uBoatPos: { value: this.boatPos }, uBoatDir: { value: this.boatDir },
    }]);
    const material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, fog: true, transparent: true });
    const segments = tier === 3 ? 136 : tier === 2 ? 112 : tier === 1 ? 84 : 60;
    this.mesh = new THREE.Mesh(buildOceanGeometry(segments), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = -3;
    this.mesh.renderOrder = 1;
    this.mesh.frustumCulled = false;
  }

  get amplitude() {
    return this.uniforms.uAmplitude.value as number;
  }

  setBoats(boats: readonly BoatWakeInput[]) {
    const count = Math.min(boats.length, MAX_WAKE_BOATS);
    this.uniforms.uBoatCount.value = count;
    for (let i = 0; i < count; i++) {
      const b = boats[i];
      this.boatPos[i].set(b.x, b.z, b.speed, b.length);
      this.boatDir[i].set(b.dirX, b.dirZ, b.halfWidth, 0);
    }
  }

  update(
    time: number,
    sky: THREE.Color,
    light: THREE.Color,
    sun: THREE.Vector3,
    night: boolean,
    rain: number,
    authoritative: boolean,
    waveScale = 1,
    lightningFlash = 0,
  ) {
    const u = this.uniforms;
    u.uTime.value = time;
    u.uSky.value.copy(sky);
    u.uSun.value.copy(light);
    u.uSunDir.value.copy(sun).normalize();
    u.uNight.value = Number(night);
    u.uRain.value = rain;
    u.uFlash.value = lightningFlash;
    // Lively rolling Tidewright swells on ALL tiers (gently capped on tidal-authoritative maps so tide height stays accurate).
    const baseAmp = authoritative
      ? (this.tier >= 2 ? 0.24 : 0.16)
      : (this.tier === 3 ? 1.55 : this.tier === 2 ? 1.35 : this.tier === 1 ? 1.05 : 0.75);
    const stormBoost = 1 + rain * 0.55;
    u.uAmplitude.value = baseAmp * waveScale * stormBoost;
  }

  capture(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const u = this.uniforms;
    u.uSceneReady.value = 0;
    if (this.tier < 2 || !this.available || !renderer.capabilities.isWebGL2 || !this.mesh.visible) return;
    renderer.getDrawingBufferSize(this.screenSize);
    const width = Math.max(2, Math.min(this.tier === 3 ? 960 : 640, Math.round(this.screenSize.x * (this.tier === 3 ? 0.66 : 0.5))));
    const height = Math.max(2, Math.round(width * this.screenSize.y / this.screenSize.x));
    this.target ??= new THREE.WebGLRenderTarget(width, height, { depthTexture: new THREE.DepthTexture(width, height, THREE.UnsignedIntType) });
    if (this.target.width !== width || this.target.height !== height) {
      this.target.setSize(width, height);
      this.checked = false;
    }
    const previous = renderer.getRenderTarget();
    const autoShadow = renderer.shadowMap.autoUpdate;
    const updateShadow = renderer.shadowMap.needsUpdate;
    try {
      renderer.setRenderTarget(this.target);
      if (!this.checked) {
        const gl = renderer.getContext();
        this.available = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        this.checked = true;
      }
      if (!this.available) return;
      scene.traverseVisible(object => {
        const mat = (object as THREE.Mesh).material;
        if (mat && (Array.isArray(mat) ? mat.some(m => m.transparent || !m.depthWrite) : mat.transparent || !mat.depthWrite)) {
          this.excluded.push(object);
        }
      });
      for (const object of this.excluded) object.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.render(scene, camera);
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
      u.uProjection.value.copy(camera.projectionMatrix);
      u.uOpaque.value = this.target.texture;
      u.uDepth.value = this.target.depthTexture;
      u.uSceneReady.value = 1;
    } finally {
      for (const object of this.excluded) object.visible = true;
      this.excluded.length = 0;
      renderer.shadowMap.autoUpdate = autoShadow;
      renderer.shadowMap.needsUpdate = updateShadow;
      renderer.setRenderTarget(previous);
    }
  }

  invalidate() { this.checked = false; this.available = true; }
  dispose() { this.target?.dispose(); }
  get bufferBytes() { return this.target && this.available ? this.target.width * this.target.height * 8 : 0; }
}
