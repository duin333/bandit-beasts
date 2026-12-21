// Vật liệu mặt đất thủ tục (không cần texture ngoài): nhiễu giá trị theo toạ độ thế giới, mỗi map một kiểu bề mặt.
import * as THREE from "three";
import { groundTSLTime, groundTSLWetness, makeGroundTSL } from "../r3f/GroundTSL";

export type GroundStyle = "grass" | "sand" | "planks" | "plates" | "gravel" | "regolith" | "carpet" | "turf" | "asphalt" | "tiles" | "snow";
const IDS: Record<GroundStyle, number> = { grass: 1, sand: 2, planks: 3, plates: 4, gravel: 5, regolith: 6, carpet: 7, turf: 8, asphalt: 9, tiles: 10, snow: 11 };

const HEAD = /* glsl */ `
varying vec3 vWP;
`;
const FRAG_FN = /* glsl */ `
varying vec3 vWP;
uniform float uTime;
uniform float uWetness;
float h21(vec2 p){ uvec2 q = uvec2(ivec2(floor(p))); uint n = q.x * 1597334673u ^ q.y * 3812015801u; n = (n ^ (n >> 15u)) * 2246822519u; n ^= n >> 13u; n *= 3266489917u; n ^= n >> 16u; return float(n) / 4294967295.0; }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
vec3 groundTint(vec3 base, vec3 wp){
  vec2 p = wp.xz;
  float big = fbm(p * 0.045), mid = vn(p * 0.21);
  float detail = 1.0 - smoothstep(0.05, 0.22, length(fwidth(p)));
  float fine = mix(0.5, h21(floor(p * 7.0)), detail);
  vec3 c = base;
#if GSTYLE == 1 // cỏ: mảng sáng tối lớn + đốm cỏ
  c *= 0.82 + 0.34 * big;
  c = mix(c, c * vec3(1.18, 1.12, 0.78), smoothstep(0.45, 0.8, mid) * 0.55);
  c = mix(c, c * 1.28, step(0.93, fine) * 0.7);
  c = mix(c, c * 0.8, step(fine, 0.05) * 0.6);
  // mảng đất trần + hoa dại + gợn gió thổi qua cỏ
  c = mix(c, vec3(0.55, 0.42, 0.26) * (0.8 + 0.3 * mid), smoothstep(0.66, 0.8, fbm(p * 0.07 + 31.0)) * 0.55);
  float fl = h21(floor(p * 2.5) + 77.0);
  c = mix(c, mix(vec3(1.0, 0.95, 0.5), vec3(1.0, 0.7, 0.8), step(0.5, h21(floor(p * 2.5) + 3.0))), step(0.985, fl) * smoothstep(0.35, 0.8, length(fract(p * 2.5) - 0.5) < 0.2 ? 1.0 : 0.0));
  c *= 1.0 + 0.05 * sin(p.x * 0.35 + p.y * 0.22 + uTime * 1.1 + big * 7.0);
#elif GSTYLE == 2 // cát: gợn sóng + hạt
  float rip = sin(p.x * 0.9 + p.y * 0.35 + big * 9.0) * 0.5 + 0.5;
  c *= 0.9 + 0.1 * rip + 0.12 * (big - 0.5);
  c = mix(c, c * 0.82, step(0.9, fine) * 0.6);
  c = mix(c, c * 1.1, smoothstep(0.55, 0.8, mid) * 0.4);
  c += vec3(0.09) * detail * smoothstep(0.96, 1.0, fine) * (0.5 + 0.5 * sin(uTime + mid * 24.0)); // hạt cát lấp lánh
#elif GSTYLE == 3 // ván gỗ: đường ghép theo z, mỗi ván một sắc, vân dọc
  float row = floor(p.y / 1.1), off = h21(vec2(row, 3.0)) * 3.0;
  float fx = fract((p.x + off) / 4.0), fz = fract(p.y / 1.1);
  float seam = 1.0 - smoothstep(0.0, 0.05, fz) * (1.0 - smoothstep(0.95, 1.0, fz));
  seam = max(seam, 1.0 - smoothstep(0.0, 0.012, fx) * (1.0 - smoothstep(0.988, 1.0, fx)));
  float tone = h21(vec2(row, floor((p.x + off) / 4.0)));
  c *= 0.82 + 0.3 * tone;
  c *= 0.93 + 0.1 * vn(vec2(p.x * 1.6, p.y * 9.0));
  c = mix(c, c * 0.35, clamp(seam, 0.0, 1.0));
#elif GSTYLE == 4 // tấm thép: lưới 4m, đinh tán, vết bẩn
  vec2 g = fract(p / 4.0), e = min(g, 1.0 - g);
  float line = 1.0 - smoothstep(0.0, 0.02, min(e.x, e.y));
  float rivet = 1.0 - smoothstep(0.03, 0.05, length(e - 0.06));
  c *= 0.86 + 0.22 * h21(floor(p / 4.0)) + 0.14 * (big - 0.5);
  c = mix(c, c * 0.5, line);
  c = mix(c, c * 1.35, rivet * 0.8);
  c = mix(c, c * 0.8, smoothstep(0.55, 0.85, mid) * 0.5);
#elif GSTYLE == 5 // sỏi đường ray: hạt nhỏ nhiều tông
  c *= 0.78 + 0.34 * h21(floor(p * 9.0)) + 0.2 * (mid - 0.5);
  c = mix(c, c * 0.7, step(0.9, h21(floor(p * 3.0))) * 0.5);
#elif GSTYLE == 6 // bụi mặt trăng: nhiễu lớn + hố nhỏ
  c *= 0.78 + 0.36 * big;
  vec2 cell = floor(p / 7.0); vec2 ctr = (cell + 0.2 + 0.6 * vec2(h21(cell), h21(cell + 5.0))) * 7.0;
  float d = length(p - ctr), r = 0.8 + 1.6 * h21(cell + 9.0);
  float rim = smoothstep(r - 0.9, r - 0.25, d) * (1.0 - smoothstep(r - 0.25, r, d));
  c = mix(c, c * 1.3, clamp(rim, 0.0, 1.0) * step(0.55, h21(cell + 2.0)) * 0.7);
  c = mix(c, c * 0.8, step(0.92, fine) * 0.5);
  c += vec3(0.5, 0.55, 0.7) * detail * smoothstep(0.98, 1.0, fine) * (0.5 + 0.5 * sin(uTime + mid * 17.0)); // bụi khoáng lấp lánh
#elif GSTYLE == 7 // thảm: ô vuông mềm + sợi
  vec2 g = floor(p / 4.0);
  float chk = mod(g.x + g.y, 2.0);
  c = mix(c, c * vec3(1.08, 0.96, 1.1), chk * 0.45);
  c *= 0.93 + 0.1 * h21(floor(p * 14.0)) + 0.05 * vn(p * 2.0);
#elif GSTYLE == 8 // cỏ cắt sọc
  float band = mod(floor(p.x / 5.0) + floor(p.y / 5.0), 2.0);
  c *= 0.9 + 0.18 * band + 0.14 * (mid - 0.5);
  c = mix(c, c * 1.2, step(0.94, fine) * 0.6);
#elif GSTYLE == 9 // nhựa đường: hạt mịn + vá
  c *= 0.85 + 0.3 * h21(floor(p * 10.0)) + 0.12 * (big - 0.5);
  c = mix(c, c * 1.15, step(0.97, fine));
#elif GSTYLE == 10 // gạch lát
  vec2 tile = p / 1.45;
  vec2 edge = abs(fract(tile) - 0.5) * 2.0;
  c *= (0.9 + 0.2 * h21(floor(tile))) * (1.0 - 0.33 * smoothstep(0.92, 0.995, max(edge.x, edge.y)));
#elif GSTYLE == 11 // tuyết nén
  c *= 0.9 + 0.18 * big + 0.05 * sin(p.x * 1.6 + p.y * 0.8 + big * 6.0) + 0.09 * (fine - 0.5);
#endif
  return mix(base * (0.93 + 0.14 * big), c, 0.45 + 0.55 * detail);
}
`;

/** Đồng hồ & độ ẩm dùng chung cho mọi mặt đất (scene cập nhật mỗi khung) */
export const groundTime = groundTSLTime;
export const groundWetness = groundTSLWetness;
export function groundMaterial(color: string | number, style: GroundStyle, gradientMap: THREE.Texture, useTSL: boolean) {
  if (useTSL) return makeGroundTSL(color, style, gradientMap);
  const m = new THREE.MeshToonMaterial({ color, gradientMap });
  m.customProgramCacheKey = () => `ground${IDS[style]}`; // cùng kiểu → dùng chung 1 shader program
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = groundTime;
    sh.uniforms.uWetness = groundWetness;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${HEAD}`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n#define GSTYLE ${IDS[style]}\n${FRAG_FN}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n{ vec3 nw = normalize(cross(dFdx(vWP), dFdy(vWP))); float top = step(0.85, abs(nw.y)); vec3 gt = groundTint(diffuseColor.rgb, vWP); if (uWetness > 0.01) { float puddle = smoothstep(0.42, 0.72, fbm(vWP.xz * 0.14)) * uWetness; gt *= mix(1.0, 0.68, puddle * 0.85); gt += vec3(0.05, 0.08, 0.11) * puddle * (0.6 + 0.4 * sin(uTime * 1.4 + vWP.x * 0.6)); } diffuseColor.rgb = mix(diffuseColor.rgb, gt, top); }`);
  };
  return m;
}
