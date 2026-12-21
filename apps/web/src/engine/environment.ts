import * as THREE from "three";
import type { MapDef } from "@bb/shared";
import type { Settings } from "../state/settings";

export const usesAtmosphere = (map: MapDef) => map.sky === "day" || map.sky === "morning" || map.sky === "night";

export function environmentTier(s: Pick<Settings, "quality" | "water" | "shadowQ" | "thermal">) {
  if (s.thermal) return 0;
  if (s.quality === "custom") return s.shadowQ === "high" ? 3 : s.water === "high" ? 2 : s.water === "standard" || s.shadowQ !== "off" ? 1 : 0;
  return s.quality === "ultra" ? 3 : s.quality === "high" ? 2 : s.quality === "medium" ? 1 : 0;
}

export function environmentWeather(map: MapDef, flooding: boolean, storm: boolean) {
  const id: string = map.id;
  if (id === "fansipan_peak" || id === "glacier_ridge") return { snow: true, amount: storm ? 0.75 : 0.3 };
  if (storm || (flooding && (id === "cam_ranh_sub" || id === "hoi_an_lantern"))) return { snow: false, amount: storm ? 0.75 : 0.55 };
  return { snow: false, amount: 0 };
}

const SCREEN = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }
`;

const SKY = /* glsl */ `
varying vec2 vUv;
uniform mat4 uProjectionInverse, uCamera;
uniform vec3 uPosition, uSun, uHorizon, uZenith, uLight, uFlashDir;
uniform vec2 uWind;
uniform float uTime, uWeather, uNight, uCloudBelow, uDirect, uFlash, uDawn;
uniform int uTier;

float hash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 d = vec2(0.0, 1.0);
  return mix(
    mix(mix(hash(i), hash(i + d.yxx), f.x), mix(hash(i + d.xyx), hash(i + d.yyx), f.x), f.y),
    mix(mix(hash(i + d.xxy), hash(i + d.yxy), f.x), mix(hash(i + d.xyy), hash(i + d.yyy), f.x), f.y),
    f.z
  );
}
float fbmCloud(vec3 p, int octaves) {
  float sum = 0.0, amp = 0.52;
  for (int i = 0; i < 4; i++) {
    if (i >= octaves) break;
    sum += amp * noise3(p);
    p = vec3(p.x * 1.92 - p.z * 0.72, p.y * 2.05, p.x * 0.72 + p.z * 1.92) + vec3(7.3, 3.1, 11.9);
    amp *= 0.48;
  }
  return sum;
}
float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * 3.14159 * pow(max(0.001, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}
float cloudDensity(vec3 p, float h, int octaves) {
  // Billowy cumulus vertical profile: flat base, fluffy rounded top
  float baseGrad = smoothstep(0.0, 0.18, h);
  float topGrad = 1.0 - smoothstep(0.55, 1.0, h);
  float profile = baseGrad * topGrad;
  vec3 q = p * vec3(0.022, 0.055, 0.022) + vec3(uTime * 0.014, 0.0, uTime * 0.006);
  float baseShape = fbmCloud(q, octaves);
  float detail = octaves >= 3 ? noise3(q * 3.4 + vec3(uTime * 0.02, 4.0, -uTime * 0.015)) : 0.5;
  float coverage = mix(0.52, 0.37, uWeather);
  float d = smoothstep(coverage, coverage + 0.34, baseShape) - (1.0 - detail) * 0.18 * (1.0 - h * 0.5);
  return max(0.0, d) * profile * 2.6;
}
void main() {
  vec4 ray = uProjectionInverse * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize((uCamera * vec4(ray.xyz, 0.0)).xyz);
  float elevation = max(dir.y, 0.0);
  float alignment = max(dot(dir, uSun), 0.0);

  // Bliss + Tidewright Rayleigh zenith-to-horizon gradient + smooth storm-to-dawn peach/rose horizon shift
  float horizonCurve = pow(1.0 - elevation, 3.2);
  vec3 dawnHorizon = vec3(0.98, 0.64, 0.50);
  vec3 dawnZenith = vec3(0.26, 0.44, 0.72);
  vec3 effHorizon = mix(uHorizon, dawnHorizon, uDawn * 0.72);
  vec3 effZenith = mix(uZenith, dawnZenith, uDawn * 0.65);
  vec3 midSky = mix(effZenith, effHorizon, 0.38);
  vec3 sky = mix(effZenith, midSky, smoothstep(0.0, 0.55, 1.0 - elevation));
  sky = mix(sky, effHorizon, horizonCurve);

  // Warm atmospheric Mie scattering + Tidewright 20-sky.js limb-darkened sun/moon discs with 3-stop exponential corona
  float mieWide = pow(alignment, 5.0) * (0.34 - uWeather * 0.16);
  float mieCore = pow(alignment, 42.0) * (0.55 - uWeather * 0.35);
  vec3 sunTint = mix(uLight, vec3(1.0, 0.96, 0.86), 0.4);
  sky += sunTint * (mieWide * (0.4 + 0.6 * horizonCurve) + mieCore) * (1.0 - uNight * 0.72);
  float discAng = sqrt(max(2.0 * (1.0 - dot(dir, uSun)), 0.0));
  if (uNight > 0.5) {
    // Limb-darkened moon disc with subtle lunar maria + 3-stop silky corona (Tidewright 20-sky.js)
    vec3 mU = normalize(cross(vec3(0.0, 1.0, 0.0), uSun + vec3(1e-4, 0.0, 0.0)));
    vec3 mV = cross(uSun, mU);
    vec2 mp = vec2(dot(dir, mU), dot(dir, mV)) / 0.036;
    float mr = length(mp);
    float mFront = step(0.0, dot(dir, uSun));
    float mDisc = smoothstep(1.0, 0.92, mr) * mFront * (1.0 - uWeather * 0.75);
    float limb = mix(0.72, 1.0, sqrt(max(1.0 - mr * mr, 0.0)));
    float maria = 1.0 - 0.28 * smoothstep(0.36, 0.68, noise3(vec3(mp * 1.8 + 4.3, 1.2)) * 0.62 + noise3(vec3(mp * 3.9 + 9.1, 2.7)) * 0.38);
    float mo = max(mr - 1.0, 0.0);
    sky += vec3(0.92, 0.95, 1.0) * (1.55 * mDisc * limb * maria);
    sky += vec3(0.68, 0.78, 0.96) * ((0.22 * exp(-mo * 3.2) + 0.12 * exp(-mo * 0.85) + 0.055 * exp(-mo * 0.26)) * (1.0 - mDisc) * mFront * (1.0 - uWeather * 0.55));
  } else {
    // Limb-darkened warm sun disc + 3-stop golden corona
    float sr = discAng / 0.024;
    float so = max(sr - 1.0, 0.0);
    float sFront = step(0.0, dot(dir, uSun));
    float sDisc = smoothstep(1.0, 0.88, sr) * sFront * (1.0 - uWeather * 0.88);
    float sLimb = mix(1.4, 3.2, sqrt(max(1.0 - sr * sr, 0.0)));
    sky += vec3(1.0, 0.92, 0.74) * sDisc * sLimb;
    sky += sunTint * ((0.55 * exp(-so * 2.4) + 0.26 * exp(-so * 0.75) + 0.11 * exp(-so * 0.22)) * (1.0 - sDisc) * sFront * (1.0 - uWeather * 0.65));
  }

  if (uNight > 0.5) {
    vec3 starGrid = dir * 360.0;
    float star = step(0.9965, hash(floor(starGrid))) * (1.0 - smoothstep(0.04, 0.24, length(fract(starGrid) - 0.5)));
    sky += vec3(0.85, 0.92, 1.0) * star * smoothstep(0.05, 0.35, elevation) * (1.0 - uWeather) * 0.95;
  }

  bool below = dir.y < -0.025 && uCloudBelow > 0.5;
  float dirFade = smoothstep(0.015, 0.14, abs(dir.y));
  if ((dir.y > 0.015 || below) && dirFade > 0.001) {
    float low = below ? -34.0 : 28.0;
    float high = below ? -12.0 : 52.0;
    float a = (low - uPosition.y) / dir.y;
    float b = (high - uPosition.y) / dir.y;
    float start = max(0.0, min(a, b)), end = min(460.0, max(a, b));
    if (end > start) {
      // Sunlit white-gold top + dramatic storm-slate underside when weather is active
      vec3 brightCloud = mix(vec3(1.0, 0.99, 0.97), uLight * 1.15, 0.45);
      vec3 clearShadow = mix(uZenith * 0.82 + vec3(0.24, 0.28, 0.34), uHorizon * 0.78, 0.45);
      vec3 stormShadow = vec3(0.22, 0.27, 0.34);
      vec3 shadowCloud = mix(clearShadow, stormShadow, clamp(uWeather * 1.15, 0.0, 0.9));
      if (uNight > 0.5) {
        brightCloud = vec3(0.26, 0.35, 0.52);
        shadowCloud = vec3(0.08, 0.12, 0.22);
      }
      brightCloud *= 1.0 - uWeather * 0.14;
      float phase = mix(hgPhase(alignment, 0.68), hgPhase(alignment, -0.25), 0.35);
      float silverLining = clamp(phase * 1.25, 0.0, 1.6) * (1.0 - uNight * 0.7);
      float distFade = exp(-start * 0.0038) * dirFade;

      if (uTier < 2) {
        vec3 p = uPosition + dir * mix(start, end, 0.45);
        float d = cloudDensity(p, 0.45, uTier == 1 ? 3 : 2);
        float cov = clamp(d * 0.85, 0.0, 0.92);
        vec3 cCol = mix(shadowCloud, brightCloud, 0.52 + 0.38 * smoothstep(0.0, 0.6, d)) + brightCloud * silverLining * 0.22;
        sky = mix(sky, mix(uHorizon, cCol, distFade), cov * distFade);
      } else {
        int steps = uTier == 3 ? 16 : 10;
        int oct = uTier == 3 ? 4 : 3;
        float stride = (end - start) / float(steps);
        float transmittance = 1.0;
        vec3 gathered = vec3(0.0);
        for (int i = 0; i < 16; i++) {
          if (i >= steps || transmittance < 0.02) break;
          float tRay = start + (float(i) + 0.5) * stride;
          vec3 p = uPosition + dir * tRay;
          float h = clamp((p.y - low) / (high - low), 0.0, 1.0);
          float density = cloudDensity(p, h, oct);
          if (density > 0.002) {
            float stepOd = density * stride * 0.095;
            float coverage = 1.0 - exp(-stepOd);
            // Directional light march toward sun for crisp cumulus self-shadowing
            float sunSample = cloudDensity(p + uSun * 5.5, clamp(h + 0.16, 0.0, 1.0), 2);
            float directLight = exp(-sunSample * 1.35);
            float powder = 1.0 - exp(-density * 2.2);
            float lit = clamp(directLight * (0.55 + 0.45 * h) + silverLining * directLight * powder * 0.45, 0.0, 1.5);
            vec3 sampleCol = mix(shadowCloud, brightCloud, clamp(lit, 0.0, 1.0)) + brightCloud * max(0.0, lit - 1.0) * 0.65;
            gathered += transmittance * coverage * sampleCol;
            transmittance *= 1.0 - coverage;
          }
        }
        vec3 cloudFinal = sky * transmittance + gathered;
        sky = mix(sky, mix(effHorizon, cloudFinal, 0.35 + 0.65 * distFade), distFade);
      }
      // Low fast-moving wind-driven scud layer with backlit torn rim (Tidewright 20-sky.js)
      if (!below && uWeather > 0.12 && dir.y > 0.03) {
        vec2 scudUv = (uPosition.xz + dir.xz * (18.0 / max(dir.y, 0.06))) * 0.028 + uWind * uTime * 0.042;
        float s0 = noise3(vec3(scudUv, uTime * 0.03));
        float s1 = noise3(vec3(scudUv * 2.8 + vec2(3.7, 1.4), uTime * 0.05));
        float sn = s0 * 0.65 + s1 * 0.35;
        float sthr = 0.62 - uWeather * 0.14;
        float scud = smoothstep(sthr, sthr + 0.16, sn);
        float scudRim = smoothstep(sthr - 0.07, sthr + 0.05, sn) * (1.0 - scud);
        vec3 scudCol = mix(shadowCloud * 0.72, vec3(0.66, 0.76, 0.96), uFlash * 0.55);
        vec3 rimGlow = mix(sunTint, vec3(0.75, 0.86, 1.0), uNight) * (0.10 + 0.65 * pow(alignment, 8.0));
        sky = mix(sky, scudCol, scud * uWeather * 0.52 * dirFade);
        sky += rimGlow * scudRim * uWeather * 0.48 * dirFade;
      }
    }
  }
  // Dawn/morning low gold-edged horizontal cloud bars toward the sun (Tidewright 20-sky.js)
  if ((uDawn > 0.05 || uNight < 0.5) && dir.y > 0.02 && dir.y < 0.36) {
    vec2 az = dir.xz / max(length(dir.xz), 1e-3);
    vec2 sh = normalize(uSun.xz + vec2(1e-4));
    float saz = dot(az, sh);
    float barNoise = noise3(vec3((az.x * sh.y - az.y * sh.x) * 1.4 + uTime * 0.012, dir.y * 14.0, 2.1));
    float bars = smoothstep(0.48, 0.66, barNoise) * smoothstep(0.03, 0.09, dir.y) * smoothstep(0.36, 0.14, dir.y) * smoothstep(-0.1, 0.75, saz);
    float barAmt = (uDawn * 0.65 + (1.0 - uNight) * 0.18) * (1.0 - uWeather * 0.65);
    vec3 barShadow = mix(vec3(0.36, 0.44, 0.62), vec3(0.28, 0.18, 0.32), uDawn);
    sky = mix(sky, barShadow, bars * barAmt * 0.55);
    sky += sunTint * bars * (1.0 - bars) * 4.0 * barAmt * 0.32 * (0.35 + 0.65 * max(saz, 0.0));
  }
  // Distant slanted rain veils hanging from cloud base toward the horizon during rain/storms (Tidewright 20-sky.js)
  if (uWeather > 0.18 && dir.y > 0.0 && dir.y < 0.32) {
    vec2 az = dir.xz / max(length(dir.xz), 1e-3);
    float veilN = noise3(vec3(az * 2.2 + vec2(0.5, 0.866) * (dir.y * mix(1.4, 2.8, uWeather)) + uWind * uTime * 0.06, 4.7));
    float veil = smoothstep(0.44, 0.74, veilN) * smoothstep(0.30, 0.03, dir.y) * uWeather * (1.0 - uDawn * 0.65);
    vec3 veilCol = sky * mix(0.60, 0.82, veilN) + effHorizon * 0.14;
    sky = mix(sky, veilCol, veil * 0.56);
  }
  // Thin sea-level horizon mist band fusing distant ocean seamlessly into sky (Tidewright 20-sky.js)
  float seaSprayHaze = exp(-abs(dir.y) * 28.0) * (0.42 + uWeather * 0.35);
  sky = mix(sky, effHorizon, clamp(seaSprayHaze, 0.0, 0.82));
  // In-cloud sheet lightning glow during storms (synchronized with ocean flash & delayed thunder)
  if (uFlash > 0.005 && dir.y > -0.05) {
    float boltAlign = max(dot(dir, normalize(uFlashDir)), 0.0);
    float sheet = (pow(boltAlign, 6.0) * 0.85 + pow(boltAlign, 28.0) * 1.4) * smoothstep(-0.05, 0.25, dir.y);
    sky += vec3(0.72, 0.82, 1.0) * sheet * uFlash;
  }
  // Volumetric diagonal crepuscular god rays piercing through cloud gaps (High/Ultra)
  if (uTier >= 2 && uNight < 0.5) {
    vec3 sunRight = normalize(cross(vec3(0.0, 1.0, 0.0), uSun));
    vec3 sunUp = cross(uSun, sunRight);
    vec2 sunPlane = vec2(dot(dir, sunRight), dot(dir, sunUp));
    float shaftAngle = atan(sunPlane.y, sunPlane.x);
    float rayMask = noise3(vec3(shaftAngle * 4.5, uTime * 0.06, 2.3)) * 0.65
                  + noise3(vec3(shaftAngle * 11.0 - uTime * 0.04, 1.7, 5.1)) * 0.35;
    float shafts = smoothstep(0.42, 0.82, rayMask) * pow(alignment, 3.2) * smoothstep(-0.15, 0.45, dir.y);
    float shaftPower = (0.18 + uWeather * 0.34) * (uTier == 3 ? 1.25 : 0.85);
    sky += sunTint * shafts * shaftPower;
  }
  gl_FragColor = vec4(max(sky, vec3(0.0)), 1.0);
  if (uDirect > 0.5) {
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
}
`;

export class ArenaEnvironment {
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly skyScene = new THREE.Scene();
  private readonly skyCamera = new THREE.Camera();
  private readonly uniforms = {
    uProjectionInverse: { value: new THREE.Matrix4() }, uCamera: { value: new THREE.Matrix4() },
    uPosition: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() },
    uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uLight: { value: new THREE.Color() },
    uFlashDir: { value: new THREE.Vector3(0.25, 0.42, -0.87).normalize() },
    uWind: { value: new THREE.Vector2(0.85, 0.35) },
    uTime: { value: 0 }, uWeather: { value: 0 }, uNight: { value: 0 }, uCloudBelow: { value: 0 },
    uDirect: { value: 1 }, uTier: { value: 0 }, uFlash: { value: 0 }, uDawn: { value: 0 },
  };
  private flashValue = 0;
  private nextFlashIn = 7.5;
  private flashSeed = 9137;
  private readonly material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: SCREEN, fragmentShader: SKY, depthWrite: false, depthTest: false });
  private readonly screen = new THREE.ShaderMaterial({
    uniforms: { sky: { value: null as THREE.Texture | null } },
    vertexShader: SCREEN, depthTest: false, depthWrite: false,
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D sky;
      void main() {
        gl_FragColor = texture2D(sky, vUv);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  private readonly layer = new THREE.Mesh(this.quad, this.material);
  private readonly target = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  private readonly size = new THREE.Vector2();
  readonly direction = this.uniforms.uSun.value;
  readonly horizon = this.uniforms.uHorizon.value;
  readonly light = this.uniforms.uLight.value;
  private readonly precipitation = new Precipitation();

  constructor(scene: THREE.Scene) {
    const pass = new THREE.Mesh(this.quad, this.material);
    pass.frustumCulled = false;
    this.skyScene.add(pass);
    this.layer.visible = false;
    this.layer.frustumCulled = false;
    this.layer.renderOrder = -10_000;
    this.screen.uniforms.sky.value = this.target.texture;
    scene.add(this.layer, this.precipitation.points);
  }

  configure(map: MapDef, night: boolean) {
    this.direction.set(night ? -0.45 : 0.62, night ? 0.55 : map.sky === "morning" ? 0.32 : 0.52, -0.58).normalize();
    this.horizon.set(night ? "#233658" : "#dce8f2").lerp(new THREE.Color(map.theme.fog), night ? 0.45 : 0.35);
    this.uniforms.uZenith.value.set(night ? "#0c1530" : "#2f6db0");
    this.light.set(night ? "#bfd3fe" : map.sky === "morning" ? "#ffe4b5" : "#fff5e0");
    this.uniforms.uNight.value = Number(night);
    this.uniforms.uCloudBelow.value = Number(map.below === "clouds");
  }

  get lightningFlash() { return this.flashValue; }

  /** Update storm lightning flash decay & trigger periodic double-flicker sheet lightning in storms. */
  stepWeather(dt: number, weatherAmount: number, snow: boolean, reduced: boolean, dawn = 0, windX = 0.85, windZ = 0.35): { flash: number; justFlashed: boolean; thunderDelay: number } {
    this.uniforms.uDawn.value = dawn;
    this.uniforms.uWind.value.set(windX, windZ);
    this.flashValue = Math.max(0, this.flashValue * Math.exp(-dt * 7.5));
    let justFlashed = false;
    let thunderDelay = 0.8;
    if (!snow && !reduced && weatherAmount >= 0.48) {
      this.nextFlashIn -= dt * (0.7 + weatherAmount * 0.8);
      if (this.nextFlashIn <= 0) {
        this.flashSeed = (Math.imul(this.flashSeed, 1664525) + 1013904223) >>> 0;
        const r1 = (this.flashSeed & 0xffff) / 65536;
        const r2 = ((this.flashSeed >>> 16) & 0xffff) / 65536;
        this.flashValue = 0.85 + r1 * 0.55;
        this.uniforms.uFlashDir.value.set((r1 - 0.5) * 1.4, 0.25 + r2 * 0.35, -0.85).normalize();
        this.nextFlashIn = 6.5 + r2 * 11.5;
        justFlashed = true;
        thunderDelay = 0.45 + r1 * 1.1;
      }
    } else {
      this.nextFlashIn = Math.min(this.nextFlashIn, 5.5);
    }
    this.uniforms.uFlash.value = this.flashValue;
    return { flash: this.flashValue, justFlashed, thunderDelay };
  }

  draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, tier: number, time: number, enabled: boolean, weather: { amount: number; snow: boolean }, reduced: boolean, windX = 0.85, windZ = 0.35) {
    this.layer.visible = enabled;
    this.precipitation.update(camera, tier, time, enabled && !reduced ? weather.amount : 0, weather.snow, windX, windZ);
    if (!enabled) return;
    camera.updateMatrixWorld();
    this.uniforms.uProjectionInverse.value.copy(camera.projectionMatrixInverse);
    this.uniforms.uCamera.value.copy(camera.matrixWorld);
    this.uniforms.uPosition.value.copy(camera.position);
    this.uniforms.uTime.value = time;
    this.uniforms.uWeather.value = weather.amount;
    this.uniforms.uTier.value = tier;
    this.uniforms.uDirect.value = tier < 2 ? 1 : 0;
    this.layer.material = tier < 2 ? this.material : this.screen;
    if (tier < 2) return;
    const ratio = tier === 3 ? 0.65 : 0.48;
    renderer.getDrawingBufferSize(this.size);
    const width = Math.max(2, Math.min(tier === 3 ? 1024 : 768, Math.round(this.size.x * ratio)));
    const height = Math.max(2, Math.round(width * this.size.y / this.size.x));
    this.target.setSize(width, height);
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.target);
      renderer.render(this.skyScene, this.skyCamera);
    } finally { renderer.setRenderTarget(previous); }
  }

  get bufferBytes() { return this.layer.visible && this.layer.material === this.screen ? this.target.width * this.target.height * 4 : 0; }
}

class Precipitation {
  readonly points: THREE.Points;
  private readonly uniforms = {
    uTime: { value: 0 }, uSnow: { value: 0 }, uAlpha: { value: 0 }, uOrigin: { value: new THREE.Vector3() },
    uWind: { value: new THREE.Vector2(0.85, 0.35) },
  };
  constructor() {
    const count = 1500;
    const seeded = new Float32Array(count * 3);
    let seed = 43781;
    for (let i = 0; i < seeded.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      seeded[i] = seed / 4294967296;
    }
    const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(seeded, 3));
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: `
        uniform float uTime, uSnow; uniform vec3 uOrigin; uniform vec2 uWind;
        varying float alpha;
        void main() {
          float speed = mix(17.0, 2.6, uSnow) * (0.72 + position.z * 0.55);
          float windX = mix(-0.18 * uWind.x, 0.06, uSnow) * uTime + sin(position.z * 21.0 + uTime * 1.4) * uSnow * 0.06;
          float windZ = mix(-0.12 * uWind.y, 0.02, uSnow) * uTime;
          vec3 p = uOrigin + vec3(
            (fract(position.x + windX) - 0.5) * 28.0,
            fract(position.y - uTime * speed / 18.0) * 18.0 - 7.0,
            (fract(position.z + windZ) - 0.5) * 28.0
          );
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(mix(115.0, 88.0, uSnow) / max(1.0, -mv.z), mix(6.0, 3.5, uSnow), mix(24.0, 14.0, uSnow));
          alpha = smoothstep(0.8, 4.0, -mv.z) * (1.0 - smoothstep(14.0, 27.0, -mv.z));
        }`,
      fragmentShader: `
        uniform float uSnow, uAlpha; uniform vec2 uWind; varying float alpha;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          p.x -= p.y * clamp(uWind.x * 0.36, -0.45, 0.45) * (1.0 - uSnow);
          float d = length(p * vec2(mix(5.2, 1.0, uSnow), 1.0));
          float shape = 1.0 - smoothstep(mix(0.08, 0.12, uSnow), 0.5, d);
          vec3 col = mix(vec3(0.76, 0.86, 0.96), vec3(0.97, 0.99, 1.0), uSnow);
          gl_FragColor = vec4(col, shape * alpha * uAlpha);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.points.visible = false;
  }

  update(camera: THREE.Camera, tier: number, time: number, strength: number, snow: boolean, windX = 0.85, windZ = 0.35) {
    this.points.visible = strength > 0;
    if (!this.points.visible) return;
    this.uniforms.uTime.value = time;
    this.uniforms.uSnow.value = Number(snow);
    this.uniforms.uOrigin.value.copy(camera.position);
    this.uniforms.uWind.value.set(windX, windZ);
    this.uniforms.uAlpha.value = Math.min(1, strength * (snow ? 1.15 : 0.78));
    this.points.geometry.setDrawRange(0, [200, 520, 980, 1500][tier]);
  }
}
