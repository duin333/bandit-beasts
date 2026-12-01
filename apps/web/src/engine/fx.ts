// Shader & hậu kỳ nâng cao: viền sáng toon (rim), nước biển, bloom + chỉnh màu, bụi/đom đóm trong không khí.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

// ---------------------------------------------------------------- rim light
/** 1 = bật viền sáng, 0 = tắt (uniform dùng chung nên đổi không phải biên dịch lại shader) */
export const rimU = { value: 1 };

/** Thêm viền sáng ấm theo góc nhìn (Fresnel) lên vật liệu toon. Dùng cho thú, không dùng cho mặt phẳng lớn. */
export function addRim<T extends THREE.MeshToonMaterial>(mat: T, color = "#ffe9c8", strength = 0.42): T {
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uRim = rimU;
    sh.uniforms.uRimStrength = { value: strength };
    sh.uniforms.uRimColor = { value: new THREE.Color(color) };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uRim; uniform vec3 uRimColor; uniform float uRimStrength;")
      .replace("#include <opaque_fragment>", `{
        float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
        float rimL = smoothstep(0.28, 0.62 + fwidth(rimF), rimF);               // dải viền cứng kiểu toon
        outgoingLight += uRimColor * (rimL * uRimStrength + rimF * 0.12) * uRim;
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey.call(mat) : "") + "|rim";
  return mat;
}

// ---------------------------------------------------------------- nước biển
export type WaterQuality = "simple" | "standard" | "high";

const WATER_VERT = /* glsl */ `
uniform float uTime; uniform float uAmp;
varying vec3 vWorld; varying float vH;
#include <fog_pars_vertex>
float wave(vec2 p, float t) {
  float h = sin(dot(p, vec2(0.071, 0.043)) * 6.2831 + t * 0.9) * 0.50
          + sin(dot(p, vec2(-0.052, 0.091)) * 6.2831 + t * 1.15) * 0.32
          + sin(dot(p, vec2(0.151, 0.117)) * 6.2831 + t * 1.7) * 0.18;
  return h;
}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float h = wave(wp.xz, uTime);
  wp.y += h * uAmp;
  vWorld = wp.xyz; vH = h;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const WATER_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uSun; uniform vec3 uSunDir;
uniform float uNight; uniform float uDetail; uniform float uFoam;
varying vec3 vWorld; varying float vH;
#include <fog_pars_fragment>
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float ripples(vec2 p, float t) {
  return vnoise(p * 0.55 + vec2(t * 0.35, t * 0.22)) * 0.6 + vnoise(p * 1.35 - vec2(t * 0.5, -t * 0.3)) * 0.4;
}
void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  float dist = length(cameraPosition - vWorld);
  // pháp tuyến từ gradient sóng nhỏ (nhiều tần số)
  vec2 q = vWorld.xz; float e = max(0.3, length(fwidth(q)));
  float r0 = ripples(q, uTime), rx = ripples(q + vec2(e, 0.0), uTime), rz = ripples(q + vec2(0.0, e), uTime);
  vec3 N = normalize(vec3((r0 - rx) * uDetail, 1.0, (r0 - rz) * uDetail));
  float facing = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.025 + 0.975 * pow(1.0 - facing, 5.0);
  // màu: sâu → nông theo khoảng cách (xa trông sáng hơn) + dải sóng
  float band = smoothstep(0.18, 0.78, r0 + 0.10 * vH);                     // dải màu kiểu toon
  vec3 col = mix(uDeep, uShallow, 0.08 + band * 0.42 + clamp(dist / 300.0, 0.0, 0.18));
  col = mix(col, uSky, clamp(fres * 0.55, 0.0, 0.38));
  // nắng phản chiếu: vệt sáng cứng
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), 220.0);
  col += uSun * smoothstep(0.35, 0.6, spec) * (0.9 - uNight * 0.5);
  // lấp lánh nhỏ
  float tw = smoothstep(0.88, 0.99, vnoise(q * 2.0 + uTime * 0.28)) * smoothstep(0.5, 0.7, r0) / (1.0 + dist * 0.08);
  col += uSun * tw * 0.35 * (1.0 - uNight * 0.6);
  // bọt trên đỉnh sóng
  float crest = smoothstep(0.66, 0.92, vH * 0.5 + 0.5 + (r0 - 0.5) * 0.4);
  float foam = crest * uFoam * smoothstep(0.4, 0.6, vnoise(q * 1.7 - uTime * 0.25));
  col = mix(col, vec3(0.95, 0.98, 1.0) * (1.0 - uNight * 0.45), foam * 0.8);
  gl_FragColor = vec4(col, 0.93);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export interface WaterHandle { mesh: THREE.Mesh; update(time: number, fog: THREE.Color, night: boolean, sunDir: THREE.Vector3): void }

export function makeWater(baseColor: string, q: WaterQuality): WaterHandle {
  const deep = new THREE.Color(baseColor).multiplyScalar(0.8);
  const shallow = new THREE.Color(baseColor).lerp(new THREE.Color("#7fe0ff"), 0.3);
  const white = new THREE.Color("#ffffff");
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uAmp: { value: q === "high" ? 0.4 : 0 }, uDeep: { value: deep }, uShallow: { value: shallow },
    uSky: { value: new THREE.Color("#ffd9b0") }, uSun: { value: new THREE.Color("#fff3d2") }, uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() },
    uNight: { value: 0 }, uDetail: { value: q === "high" ? 3.0 : 2.2 }, uFoam: { value: q === "high" ? 1 : 0.7 },
  }]);
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, fog: true, transparent: true });
  const seg = q === "high" ? 200 : 2;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(500, 500, seg, seg), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -3;
  mesh.frustumCulled = false;
  return {
    mesh,
    update(time, fog, night, sunDir) {
      u.uTime.value = time;
      u.uSky.value.copy(fog).lerp(white, 0.15);
      u.uNight.value = night ? 1 : 0;
      u.uSunDir.value.copy(sunDir).normalize();
      u.uSun.value.set(night ? "#bcd0ff" : "#fff3d2");
    },
  };
}

// ---------------------------------------------------------------- hậu kỳ
const GRADE = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVig: { value: 0.32 }, uSat: { value: 1.1 }, uCon: { value: 1.05 }, uOn: { value: 1 },
    uSunScreen: { value: new THREE.Vector2(0.8, 0.85) },
    uGodRay: { value: 0 },
    uRayColor: { value: new THREE.Color("#fff0cf") },
    uAtmosTint: { value: new THREE.Color("#d8e6f2") },
    uAtmosAmt: { value: 0 },
    uPainterly: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uVig; uniform float uSat; uniform float uCon; uniform float uOn;
    uniform vec2 uSunScreen; uniform float uGodRay; uniform vec3 uRayColor; uniform vec3 uAtmosTint; uniform float uAtmosAmt;
    uniform float uPainterly; uniform vec2 uTexel;
    varying vec2 vUv;
    // Tidewright 50-post.js 8-sector generalized Kuwahara filter (relative-variance weighted oil brushwork, no boxy quadrants)
    vec3 kuwahara8(vec2 uv, vec2 texel) {
      vec3 c0 = texture2D(tDiffuse, uv).rgb;
      vec3 c0s = c0 * c0;
      vec3 mk[8];
      float vk[8];
      float vmin = 1e9;
      vec2 ax = vec2(1.0, 0.0), ay = vec2(0.0, 1.0);
      for (int k = 0; k < 8; k++) {
        vec3 m = c0 * 0.55;
        vec3 s = c0s * 0.55;
        float w = 0.55;
        // 3 radial taps per 45-degree sector (same disc geometry as Tidewright 50-post.js level 0)
        vec2 p0 = (ax * 0.42) * texel * 3.0;
        vec2 p1 = (ax * 0.835 - ay * 0.204) * texel * 3.0;
        vec2 p2 = (ax * 0.835 + ay * 0.204) * texel * 3.0;
        vec3 s0 = texture2D(tDiffuse, uv + p0).rgb;
        vec3 s1 = texture2D(tDiffuse, uv + p1).rgb;
        vec3 s2 = texture2D(tDiffuse, uv + p2).rgb;
        m += s0 * 0.795 + (s1 + s2) * 0.382;
        s += s0 * s0 * 0.795 + (s1 * s1 + s2 * s2) * 0.382;
        w += 0.795 + 0.764;
        m /= w;
        s = abs(s / w - m * m);
        float v = s.r + s.g + s.b;
        mk[k] = m;
        vk[k] = v;
        vmin = min(vmin, v);
        ax = vec2(ax.x - ax.y, ax.x + ax.y) * 0.70710678;
        ay = vec2(-ax.y, ax.x);
      }
      vec3 acc = vec3(0.0);
      float wsum = 0.0;
      float vref = 1.0 / (vmin * 2.2 + 0.0025);
      for (int k = 0; k < 8; k++) {
        float x = vk[k] * vref;
        float wk = 1.0 / (1.0 + x * x);
        acc += mk[k] * wk;
        wsum += wk;
      }
      return acc / max(wsum, 1e-4);
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (uPainterly > 0.01) {
        // Tidewright-inspired 8-sector oil-painting Kuwahara pass + subtle linen canvas weave (opt-in)
        vec3 paint = kuwahara8(vUv, uTexel * 1.15);
        float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        // Preserve bright emissive highlights (lanterns, lightning, sun) untouched
        float keep = smoothstep(0.88, 1.30, lum);
        c.rgb = mix(c.rgb, mix(paint, c.rgb, keep), uPainterly * 0.85);
        vec2 px = vUv / max(uTexel, vec2(1e-5));
        float weave = (sin(px.x * 1.55) * 0.5 + sin(px.y * 1.55) * 0.5) * 0.016;
        c.rgb += weave * uPainterly;
      }
      if (uGodRay > 0.005) {
        // Screen-space crepuscular volumetric sun shafts toward projected sun
        vec2 delta = (vUv - uSunScreen) * 0.068;
        vec2 suv = vUv;
        float decay = 1.0;
        float rays = 0.0;
        for (int i = 0; i < 10; i++) {
          suv -= delta;
          vec3 s = texture2D(tDiffuse, clamp(suv, 0.002, 0.998)).rgb;
          float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
          rays += smoothstep(0.62, 1.05, lum) * decay;
          decay *= 0.88;
        }
        c.rgb += uRayColor * (rays * 0.095) * uGodRay;
      }
      if (uAtmosAmt > 0.005) {
        // Soft atmospheric weather haze veil (stronger toward horizon/upper frame)
        float hazeGrad = smoothstep(0.05, 0.85, vUv.y);
        c.rgb = mix(c.rgb, uAtmosTint, uAtmosAmt * (0.45 + 0.55 * hazeGrad));
      }
      if (uOn > 0.5) {
        float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        c.rgb = mix(vec3(l), c.rgb, uSat);
        c.rgb = max(vec3(0.0), (c.rgb - 0.18) * uCon + 0.18);
        vec2 d = vUv - 0.5; float v = 1.0 - smoothstep(0.25, 0.80, length(d * vec2(1.0, 0.9)));
        c.rgb *= mix(1.0 - uVig, 1.0, v);
      }
      gl_FragColor = c;
    }`,
};

const MOTION = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, uDir: { value: new THREE.Vector2() }, uZoom: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uDir; uniform float uZoom; varying vec2 vUv;
    void main() {
      vec4 acc = vec4(0.0);
      float total = 0.0;
      for (int i = 0; i < 7; i++) {
        float t = float(i) / 6.0 - 0.5;
        vec2 uv = vUv + uDir * t + (vUv - 0.5) * uZoom * t;
        float weight = 1.0 - abs(t);
        acc += weight * texture2D(tDiffuse, clamp(uv, 0.001, 0.999));
        total += weight;
      }
      gl_FragColor = acc / total;
    }`,
};

export class PostFx {
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;
  private motion: ShaderPass;
  bloomOn = false; gradeOn = false; motionOn = false;

  constructor(private renderer: THREE.WebGLRenderer, scene: THREE.Scene, private camera: THREE.Camera) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 1.0);
    this.composer.addPass(this.bloom);
    this.motion = new ShaderPass(MOTION); this.motion.enabled = false;
    this.composer.addPass(this.motion);
    this.grade = new ShaderPass(GRADE);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }
  get active() { return this.bloomOn || this.gradeOn || this.motionOn; }
  setMotion(on: boolean, dx: number, dy: number, zoom: number) {
    const u = this.motion.uniforms as typeof MOTION.uniforms;
    u.uDir.value.set(dx, dy); u.uZoom.value = zoom;
    this.motionOn = on && (Math.abs(dx) + Math.abs(dy) + Math.abs(zoom) > 0.0008);
    this.motion.enabled = this.motionOn;
  }
  setSize(w: number, h: number, pr: number) {
    this.composer.setPixelRatio(pr); this.composer.setSize(w, h);
    (this.grade.uniforms as typeof GRADE.uniforms).uTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
  }
  set(bloom: boolean, grade: boolean, tier = 1, painterly = false) {
    this.bloomOn = bloom; this.gradeOn = grade || painterly;
    this.bloom.enabled = bloom; this.grade.enabled = grade || painterly;
    this.bloom.strength = tier >= 3 ? 0.48 : tier >= 2 ? 0.38 : 0.28;
    this.bloom.radius = tier >= 3 ? 0.62 : 0.5;
    const gu = this.grade.uniforms as typeof GRADE.uniforms;
    gu.uOn.value = grade ? 1 : 0;
    gu.uPainterly.value = painterly ? 1 : 0;
    gu.uSat.value = tier >= 3 ? 1.14 : tier >= 2 ? 1.1 : 1.05;
    gu.uCon.value = tier >= 3 ? 1.07 : tier >= 2 ? 1.05 : 1.02;
    gu.uVig.value = tier >= 3 ? 0.34 : 0.28;
  }
  setAtmos(sunScreenX: number, sunScreenY: number, godRay: number, rayColor: THREE.Color, atmosTint: THREE.Color, atmosAmt: number) {
    const gu = this.grade.uniforms as typeof GRADE.uniforms;
    gu.uSunScreen.value.set(sunScreenX, sunScreenY);
    gu.uGodRay.value = godRay;
    gu.uRayColor.value.copy(rayColor);
    gu.uAtmosTint.value.copy(atmosTint);
    gu.uAtmosAmt.value = atmosAmt;
  }
  render() { this.composer.render(); }
}

// ---------------------------------------------------------------- bụi / đom đóm
export class Ambient {
  private pts: THREE.Points;
  private pos: Float32Array;
  private seed: Float32Array;
  private mat: THREE.PointsMaterial;
  private readonly N = 140;
  private readonly R = 26;

  constructor(scene: THREE.Scene) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 64;
    const g = cv.getContext("2d")!; const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.35, "rgba(255,255,255,0.55)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(cv);
    this.mat = new THREE.PointsMaterial({ size: 0.22, map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#fff2cf", opacity: 0.55, sizeAttenuation: true, fog: false });
    this.pos = new Float32Array(this.N * 3); this.seed = new Float32Array(this.N * 3);
    for (let i = 0; i < this.N * 3; i++) { this.seed[i] = Math.random(); this.pos[i] = (Math.random() - 0.5) * this.R * 2; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 5;
    scene.add(this.pts);
  }
  set visible(v: boolean) { this.pts.visible = v; }
  update(time: number, cam: THREE.Vector3, night: boolean) {
    const R2 = this.R * 2, a = this.pos;
    for (let i = 0; i < this.N; i++) {
      const s = i * 3;
      const t = time * (0.15 + this.seed[s] * 0.2);
      const wx = cam.x + wrap(this.seed[s] * R2 + Math.sin(t + this.seed[s + 1] * 6) * 1.4 + time * 0.25, R2) - this.R;
      const wy = cam.y - 5 + wrap(this.seed[s + 1] * 11 + time * (night ? 0.12 : 0.08) * (0.4 + this.seed[s + 2]), 11) + Math.sin(t * 1.7 + i) * 0.3;
      const wz = cam.z + wrap(this.seed[s + 2] * R2 + Math.cos(t + this.seed[s] * 6) * 1.4 - time * 0.15, R2) - this.R;
      a[s] = wx; a[s + 1] = wy; a[s + 2] = wz;
    }
    (this.pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.mat.color.set(night ? "#ffe66b" : "#fff2cf");
    this.mat.size = night ? 0.34 : 0.2;
    this.mat.opacity = night ? 0.5 + Math.sin(time * 3) * 0.15 : 0.5;
  }
}
const wrap = (v: number, m: number) => ((v % m) + m) % m;
