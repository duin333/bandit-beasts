import type { SkinDef, SkinPattern, SkinShader } from "@bb/shared";
import * as THREE from "three";

/**
 * Stylized skin shaders with clean, eye-friendly procedural motifs (Fall Guys / Party Animals aesthetic):
 * Distinct low-frequency patterns per theme, vivid Fresnel rim glow, animated light sweeps,
 * and soft twinkling sparkles — while always masking dark eyes/nose (`visible`) so faces stay crisp.
 */
const GLSL_HELPERS = /* glsl */ `
  float bbHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float bbNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = bbHash(i);
    float b = bbHash(i + vec2(1.0, 0.0));
    float c = bbHash(i + vec2(0.0, 1.0));
    float d = bbHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float bbSparkleField(vec3 p, float t) {
    vec2 cell = floor(p.xy * 7.5 + vec2(p.z * 3.5, 0.0));
    vec2 lv = fract(p.xy * 7.5 + vec2(p.z * 3.5, 0.0)) - 0.5;
    float h = bbHash(cell);
    float tw = pow(0.5 + 0.5 * sin(t * (2.6 + h * 3.0) + h * 18.0), 6.0);
    float d = length(lv);
    return smoothstep(0.24, 0.02, d) * step(0.68, h) * tw;
  }
`;

const patternCode: Record<SkinPattern, string> = {
  blossom: `
    vec2 buv = vec2(p.x + p.z * 0.55, p.y - bbTime * 0.14) * 3.4;
    vec2 bc = floor(buv);
    vec2 bf = fract(buv) - 0.5;
    float bh = bbHash(bc);
    float ang = atan(bf.y, bf.x) + bh * 6.2831 + bbTime * 0.35;
    float petalR = 0.20 + 0.07 * cos(ang * 5.0);
    float motif = smoothstep(petalR + 0.06, petalR - 0.04, length(bf)) * step(0.32, bh);
    tint = mix(tint, bbAccent, motif * 0.42 * visible);
    totalEmissiveRadiance += bbAccent * (motif * 0.24 * visible);
  `,
  nebula: `
    vec2 nuv = vec2(p.x * 2.2 + p.z * 1.4, p.y * 2.2) + vec2(bbTime * 0.12, -bbTime * 0.08);
    float n1 = bbNoise(nuv);
    float n2 = bbNoise(nuv * 2.1 + vec2(n1 * 1.6, -n1 * 1.2));
    float cloud = smoothstep(0.34, 0.78, n2);
    tint = mix(tint, mix(bbHi, bbAccent, n1), cloud * 0.48 * visible);
    totalEmissiveRadiance += mix(bbEdge, bbAccent, cloud) * ((0.22 * cloud) * visible);
  `,
  veins: `
    vec2 vuv = vec2(p.x * 2.6 + p.z * 1.8, p.y * 2.6 - bbTime * 0.35);
    float warp = bbNoise(vuv * 1.4) * 1.8;
    float ridge = 1.0 - abs(sin((vuv.x + vuv.y * 0.7 + warp) * 2.4));
    float vein = pow(clamp(ridge, 0.0, 1.0), 4.0);
    float pulse = 0.65 + 0.35 * sin(bbTime * 2.6 - p.y * 3.0);
    tint = mix(tint, bbAccent, vein * 0.58 * visible);
    totalEmissiveRadiance += mix(bbHi, bbAccent, vein) * (vein * 0.55 * pulse * visible);
  `,
  crystal: `
    vec2 cuv = vec2(p.x + p.z * 0.7, p.y) * 3.6;
    float f1 = abs(fract(cuv.x + cuv.y * 0.6) - 0.5);
    float f2 = abs(fract(cuv.x * 0.6 - cuv.y) - 0.5);
    float facet = smoothstep(0.38, 0.06, min(f1, f2));
    float glint = pow(max(0.0, dot(n, normalize(vec3(0.45, 0.8, 0.45)))), 8.0);
    tint = mix(tint, bbHi, (facet * 0.28 + glint * 0.32) * visible);
    totalEmissiveRadiance += mix(bbEdge, bbAccent, glint) * ((facet * 0.20 + glint * 0.28) * visible);
  `,
  circuit: `
    float bandA = smoothstep(0.76, 0.96, sin(p.y * 9.0 - bbTime * 2.6 + abs(p.x) * 4.5));
    float bandB = smoothstep(0.84, 0.98, sin((p.x - p.z) * 8.0 + bbTime * 1.8));
    float trace = max(bandA * 0.85, bandB * 0.65);
    tint = mix(tint, bbAccent, trace * 0.48 * visible);
    totalEmissiveRadiance += mix(bbEdge, bbAccent, bandA) * (trace * 0.52 * visible);
  `,
  wave: `
    float w1 = sin(p.y * 6.5 - bbTime * 1.6 + sin(p.x * 3.5 + p.z * 2.5) * 1.4);
    float ribbon = smoothstep(0.25, 0.88, w1);
    tint = mix(tint, mix(bbHi, bbAccent, 0.55), ribbon * 0.36 * visible);
    totalEmissiveRadiance += bbEdge * (ribbon * 0.20 * visible);
  `,
  brushed: `
    vec3 refl = reflect(-viewDir, n);
    float sweep = pow(0.5 + 0.5 * sin((p.x * 2.4 + p.y * 3.2 + refl.y * 2.0) - bbTime * 1.8), 5.0);
    float grain = 0.5 + 0.5 * sin((p.y * 16.0 + p.x * 4.0));
    tint = mix(tint, bbHi * 1.12, (sweep * 0.42 + grain * 0.08) * visible);
    totalEmissiveRadiance += bbAccent * (sweep * 0.34 * visible);
  `,
  swirl: `
    float sw = sin((p.x * 4.2 + p.y * 4.8 + p.z * 2.4) - bbTime * 1.4);
    float stripe = smoothstep(0.15, 0.72, sw);
    tint = mix(tint, bbAccent, stripe * 0.34 * visible);
    totalEmissiveRadiance += bbEdge * (stripe * 0.16 * visible);
  `,
  aurora: `
    float cur1 = 0.5 + 0.5 * sin(p.x * 3.2 + p.y * 2.4 - bbTime * 1.4 + sin(p.z * 2.8) * 1.2);
    float cur2 = 0.5 + 0.5 * cos(p.y * 3.8 - p.z * 2.6 + bbTime * 1.1);
    vec3 aur = mix(bbHi, bbAccent, cur1);
    float glowBand = smoothstep(0.35, 0.92, cur1 * cur2 * 1.45);
    tint = mix(tint, aur, (0.34 + 0.32 * glowBand) * visible);
    totalEmissiveRadiance += mix(bbEdge, aur, cur2) * ((0.28 * glowBand) * visible);
  `,
};

const shaderBoost: Record<SkinShader, string> = {
  holo: `
    float hWave = 0.5 + 0.5 * sin(p.y * 2.6 - bbTime * 1.35 + rim * 2.8);
    tint = mix(tint, mix(bbMid, bbHi, hWave), (0.18 + 0.34 * rim) * visible);
    totalEmissiveRadiance += mix(bbEdge, bbAccent, hWave) * ((0.36 * rim + 0.08 * hWave) * visible);
  `,
  magma: `
    float mPulse = 0.5 + 0.5 * sin(bbTime * 2.1 - p.y * 2.2);
    float warmGrad = smoothstep(-0.6, 0.7, p.y);
    tint = mix(bbLow, mix(bbMid, bbHi, warmGrad), 0.84);
    totalEmissiveRadiance += bbEdge * ((0.38 * rim + 0.14 * mPulse * (1.0 - warmGrad)) * visible);
  `,
  frost: `
    float fShimmer = 0.5 + 0.5 * sin(bbTime * 1.9 + p.y * 3.4);
    tint = mix(tint, bbHi, (0.22 * rim) * visible);
    totalEmissiveRadiance += bbEdge * ((0.34 * rim + 0.10 * fShimmer) * visible);
  `,
  chrome: `
    vec3 reflection = reflect(-viewDir, n);
    float sheen = smoothstep(-0.25, 0.85, reflection.y);
    vec3 metal = mix(bbLow * 0.90, bbHi * 1.12, sheen);
    tint = mix(tint, metal, 0.46 * visible);
    totalEmissiveRadiance += bbEdge * ((0.32 * rim) * visible);
  `,
  comic: `
    float softGrad = smoothstep(-0.55, 0.7, p.y);
    tint = mix(tint, mix(bbMid, bbHi, softGrad), 0.24 * visible);
    totalEmissiveRadiance += bbEdge * ((0.28 * rim) * visible);
  `,
  glitch: `
    float breath = 0.5 + 0.5 * sin(bbTime * 2.4 + p.y * 2.0);
    float edgeGlow = smoothstep(0.18, 0.92, rim);
    tint = mix(tint, bbMid, 0.20 * visible);
    totalEmissiveRadiance += mix(bbHi, bbEdge, breath) * ((0.44 * edgeGlow + 0.08 * breath) * visible);
  `,
};

export function applySkinShader(mat: THREE.MeshToonMaterial, skin: SkinDef, time: { value: number }) {
  const [lo, hi] = (mat.map?.userData.lum as [number, number] | undefined) ?? [0.1, 0.9];
  mat.userData.bbSkin = skin;
  mat.userData.bbLum = [lo, hi];
  const pat: SkinPattern = skin.pattern ?? "wave";
  const uniforms = {
    bbLow: { value: new THREE.Color(skin.ramp[0]) },
    bbMid: { value: new THREE.Color(skin.ramp[1]) },
    bbHi: { value: new THREE.Color(skin.ramp[2]) },
    bbEdge: { value: new THREE.Color(skin.rim) },
    bbAccent: { value: new THREE.Color(skin.accent) },
    bbSparkle: { value: skin.sparkle ? 1.0 : 0.0 },
    bbLo: { value: lo },
    bbHiLum: { value: hi },
    bbTime: time,
  };
  if (skin.glow) mat.emissive.set(skin.glow);
  const before = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey;
  const baseKey = key.call(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    before.call(mat, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBbPosition;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBbPosition = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vBbPosition;
        uniform vec3 bbLow, bbMid, bbHi, bbEdge, bbAccent;
        uniform float bbSparkle, bbLo, bbHiLum, bbTime;
        ${GLSL_HELPERS}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec3 p = vBbPosition;
          vec3 n = normalize(normal);
          vec3 viewDir = normalize(vViewPosition);
          float rim = 1.0 - clamp(dot(n, viewDir), 0.0, 1.0);
          rim = pow(rim, 1.65);
          float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          #ifdef USE_MAP
            float edgeTone = clamp((pow(max(0.0, lum), 0.4545) - bbLo) / max(0.05, bbHiLum - bbLo), 0.0, 1.0);
            float visible = smoothstep(0.012, 0.055, lum);
            vec3 tint = mix(mix(bbLow, bbMid, min(1.0, edgeTone * 2.0)), bbHi, max(0.0, edgeTone * 2.0 - 1.0));
          #else
            const float edgeTone = 0.65;
            const float visible = 1.0;
            vec3 tint = diffuseColor.rgb;
          #endif
          ${shaderBoost[skin.shader]}
          ${patternCode[pat]}
          if (bbSparkle > 0.5) {
            float sp = bbSparkleField(p, bbTime);
            totalEmissiveRadiance += mix(bbAccent, vec3(1.0), 0.55) * (sp * 0.85 * visible);
          }
          diffuseColor.rgb = mix(vec3(0.012), max(vec3(0.0), tint), visible);
        }`);
  };
  mat.customProgramCacheKey = () => "bb-skin-v3:" + skin.shader + ":" + pat + ":" + baseKey;
  return mat;
}
