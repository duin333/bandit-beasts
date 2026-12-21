import * as THREE from "three/webgpu";
import {
  Fn,
  abs,
  atan,
  cameraPosition,
  clamp,
  color,
  cos,
  dot,
  float,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  mx_noise_float,
  normalLocal,
  normalWorld,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  reflect,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  vec2,
  vec3,
} from "three/tsl";
import type { SkinDef, SkinPattern, SkinShader } from "@bb/shared";
import type { FurHandle, FurShellCount } from "../engine/fur-shell";

/** Shared animated clock uniform for all TSL skins (synced every frame from scene.ts). */
export const skinTimeTSL = uniform(0);
export function setSkinTimeTSL(t: number) {
  skinTimeTSL.value = t;
}

const NON_FUR_RE =
  /eye|pupil|cornea|sclera|iris|lash|brow|nose|snout|beak|mouth|lip|tongue|tooth|teeth|claw|nail|hoof|horn|antler|glass|visor|hat|helm|cap|shoe|boot|belt|buckle|button|metal|ring|collar|scarf|cloth|armor|weapon/i;

function isNonFurTSL(mat: THREE.Material, meshName: string): boolean {
  if (NON_FUR_RE.test(meshName) || NON_FUR_RE.test(mat.name)) return true;
  if (mat.userData?.bbSkin) return false;
  const std = mat as THREE.MeshStandardMaterial;
  if (std.color && !std.map) {
    const lum = std.color.r * 0.2126 + std.color.g * 0.7152 + std.color.b * 0.0722;
    if (lum < 0.12) return true; // exclude dark eyes, pupils, and noses
  }
  return false;
}

const bbHash = (p: ReturnType<typeof vec2>) =>
  fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123));

const bbNoise = (p: ReturnType<typeof vec2>) => {
  const i = floor(p);
  const f0 = fract(p);
  const f = f0.mul(f0).mul(vec2(3.0).sub(f0.mul(2.0)));
  const a = bbHash(i);
  const b = bbHash(i.add(vec2(1.0, 0.0)));
  const c = bbHash(i.add(vec2(0.0, 1.0)));
  const d = bbHash(i.add(vec2(1.0, 1.0)));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
};

const bbSparkleField = (p: ReturnType<typeof vec3>, t: typeof skinTimeTSL) => {
  const scaled = p.xy.mul(7.5).add(vec2(p.z.mul(3.5), float(0.0)));
  const cell = floor(scaled);
  const lv = fract(scaled).sub(0.5);
  const h = bbHash(cell);
  const tw = pow(sin(t.mul(h.mul(3.0).add(2.6)).add(h.mul(18.0))).mul(0.5).add(0.5), float(6.0));
  const d = length(lv);
  return smoothstep(float(0.24), float(0.02), d).mul(step(float(0.68), h)).mul(tw);
};

/**
 * Compute TSL `bb-skin-v3` color + emissive nodes (all 6 SkinShaders, all 9 SkinPatterns,
 * Fresnel rim, animated light sweeps, and sparkles — masking dark eyes/nose cleanly).
 */
function buildSkinTSL(
  skin: SkinDef,
  sampledCol: ReturnType<typeof vec3>,
  hasMap: boolean,
  lumBounds: [number, number],
) {
  const bbLow = color(skin.ramp[0]);
  const bbMid = color(skin.ramp[1]);
  const bbHi = color(skin.ramp[2]);
  const bbEdge = color(skin.rim);
  const bbAccent = color(skin.accent);
  const bbGlow = skin.glow ? color(skin.glow) : vec3(0.0);
  const pat: SkinPattern = skin.pattern ?? "wave";
  const sh: SkinShader = skin.shader;

  const evalSkin = () => {
    const p = positionLocal;
    const n = normalize(normalWorld);
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const ndotv = clamp(dot(n, viewDir), float(0.0), float(1.0));
    const rim = pow(float(1.0).sub(ndotv), float(1.65));

    const lum = dot(sampledCol, vec3(0.2126, 0.7152, 0.0722));
    const visible = hasMap ? smoothstep(float(0.012), float(0.055), lum) : float(1.0);
    let tint: ReturnType<typeof vec3>;
    if (hasMap) {
      const lo = float(lumBounds[0]);
      const hi = float(lumBounds[1]);
      const edgeTone = clamp(
        pow(max(float(0.0), lum), float(0.4545)).sub(lo).div(max(float(0.05), hi.sub(lo))),
        float(0.0),
        float(1.0),
      );
      tint = mix(
        mix(bbLow, bbMid, min(float(1.0), edgeTone.mul(2.0))),
        bbHi,
        max(float(0.0), edgeTone.mul(2.0).sub(1.0)),
      );
    } else {
      tint = sampledCol;
    }

    let emissive: ReturnType<typeof vec3> = bbGlow.mul(visible);

    // 1) Shader boost
    if (sh === "holo") {
      const hWave = sin(p.y.mul(2.6).sub(skinTimeTSL.mul(1.35)).add(rim.mul(2.8))).mul(0.5).add(0.5);
      tint = mix(tint, mix(bbMid, bbHi, hWave), rim.mul(0.34).add(0.18).mul(visible));
      emissive = emissive.add(mix(bbEdge, bbAccent, hWave).mul(rim.mul(0.36).add(hWave.mul(0.08)).mul(visible)));
    } else if (sh === "magma") {
      const mPulse = sin(skinTimeTSL.mul(2.1).sub(p.y.mul(2.2))).mul(0.5).add(0.5);
      const warmGrad = smoothstep(float(-0.6), float(0.7), p.y);
      tint = mix(bbLow, mix(bbMid, bbHi, warmGrad), float(0.84));
      emissive = emissive.add(
        bbEdge.mul(rim.mul(0.38).add(mPulse.mul(float(1.0).sub(warmGrad)).mul(0.14)).mul(visible)),
      );
    } else if (sh === "frost") {
      const fShimmer = sin(skinTimeTSL.mul(1.9).add(p.y.mul(3.4))).mul(0.5).add(0.5);
      tint = mix(tint, bbHi, rim.mul(0.22).mul(visible));
      emissive = emissive.add(bbEdge.mul(rim.mul(0.34).add(fShimmer.mul(0.10)).mul(visible)));
    } else if (sh === "chrome") {
      const reflection = reflect(viewDir.negate(), n);
      const sheen = smoothstep(float(-0.25), float(0.85), reflection.y);
      const metal = mix(bbLow.mul(0.9), bbHi.mul(1.12), sheen);
      tint = mix(tint, metal, visible.mul(0.46));
      emissive = emissive.add(bbEdge.mul(rim.mul(0.32).mul(visible)));
    } else if (sh === "comic") {
      const softGrad = smoothstep(float(-0.55), float(0.7), p.y);
      tint = mix(tint, mix(bbMid, bbHi, softGrad), visible.mul(0.24));
      emissive = emissive.add(bbEdge.mul(rim.mul(0.28).mul(visible)));
    } else if (sh === "glitch") {
      const breath = sin(skinTimeTSL.mul(2.4).add(p.y.mul(2.0))).mul(0.5).add(0.5);
      const edgeGlow = smoothstep(float(0.18), float(0.92), rim);
      tint = mix(tint, bbMid, visible.mul(0.20));
      emissive = emissive.add(mix(bbHi, bbEdge, breath).mul(edgeGlow.mul(0.44).add(breath.mul(0.08)).mul(visible)));
    }

    // 2) Procedural motif pattern
    if (pat === "blossom") {
      const buv = vec2(p.x.add(p.z.mul(0.55)), p.y.sub(skinTimeTSL.mul(0.14))).mul(3.4);
      const bc = floor(buv);
      const bf = fract(buv).sub(0.5);
      const bh = bbHash(bc);
      const ang = atan(bf.y, bf.x).add(bh.mul(6.2831)).add(skinTimeTSL.mul(0.35));
      const petalR = cos(ang.mul(5.0)).mul(0.07).add(0.20);
      const motif = smoothstep(petalR.add(0.06), petalR.sub(0.04), length(bf)).mul(step(float(0.32), bh));
      tint = mix(tint, bbAccent, motif.mul(0.42).mul(visible));
      emissive = emissive.add(bbAccent.mul(motif.mul(0.24).mul(visible)));
    } else if (pat === "nebula") {
      const nuv = vec2(p.x.mul(2.2).add(p.z.mul(1.4)), p.y.mul(2.2)).add(
        vec2(skinTimeTSL.mul(0.12), skinTimeTSL.mul(-0.08)),
      );
      const n1 = bbNoise(nuv);
      const n2 = bbNoise(nuv.mul(2.1).add(vec2(n1.mul(1.6), n1.mul(-1.2))));
      const cloud = smoothstep(float(0.34), float(0.78), n2);
      tint = mix(tint, mix(bbHi, bbAccent, n1), cloud.mul(0.48).mul(visible));
      emissive = emissive.add(mix(bbEdge, bbAccent, cloud).mul(cloud.mul(0.22).mul(visible)));
    } else if (pat === "veins") {
      const vuv = vec2(p.x.mul(2.6).add(p.z.mul(1.8)), p.y.mul(2.6).sub(skinTimeTSL.mul(0.35)));
      const warp = bbNoise(vuv.mul(1.4)).mul(1.8);
      const ridge = float(1.0).sub(abs(sin(vuv.x.add(vuv.y.mul(0.7)).add(warp).mul(2.4))));
      const vein = pow(clamp(ridge, float(0.0), float(1.0)), float(4.0));
      const pulse = sin(skinTimeTSL.mul(2.6).sub(p.y.mul(3.0))).mul(0.35).add(0.65);
      tint = mix(tint, bbAccent, vein.mul(0.58).mul(visible));
      emissive = emissive.add(mix(bbHi, bbAccent, vein).mul(vein.mul(0.55).mul(pulse).mul(visible)));
    } else if (pat === "crystal") {
      const cuv = vec2(p.x.add(p.z.mul(0.7)), p.y).mul(3.6);
      const f1 = abs(fract(cuv.x.add(cuv.y.mul(0.6))).sub(0.5));
      const f2 = abs(fract(cuv.x.mul(0.6).sub(cuv.y)).sub(0.5));
      const facet = smoothstep(float(0.38), float(0.06), min(f1, f2));
      const glint = pow(max(float(0.0), dot(n, normalize(vec3(0.45, 0.8, 0.45)))), float(8.0));
      tint = mix(tint, bbHi, facet.mul(0.28).add(glint.mul(0.32)).mul(visible));
      emissive = emissive.add(mix(bbEdge, bbAccent, glint).mul(facet.mul(0.20).add(glint.mul(0.28)).mul(visible)));
    } else if (pat === "circuit") {
      const bandA = smoothstep(float(0.76), float(0.96), sin(p.y.mul(9.0).sub(skinTimeTSL.mul(2.6)).add(abs(p.x).mul(4.5))));
      const bandB = smoothstep(float(0.84), float(0.98), sin(p.x.sub(p.z).mul(8.0).add(skinTimeTSL.mul(1.8))));
      const trace = max(bandA.mul(0.85), bandB.mul(0.65));
      tint = mix(tint, bbAccent, trace.mul(0.48).mul(visible));
      emissive = emissive.add(mix(bbEdge, bbAccent, bandA).mul(trace.mul(0.52).mul(visible)));
    } else if (pat === "wave") {
      const w1 = sin(p.y.mul(6.5).sub(skinTimeTSL.mul(1.6)).add(sin(p.x.mul(3.5).add(p.z.mul(2.5))).mul(1.4)));
      const ribbon = smoothstep(float(0.25), float(0.88), w1);
      tint = mix(tint, mix(bbHi, bbAccent, float(0.55)), ribbon.mul(0.36).mul(visible));
      emissive = emissive.add(bbEdge.mul(ribbon.mul(0.20).mul(visible)));
    } else if (pat === "brushed") {
      const refl = reflect(viewDir.negate(), n);
      const sweep = pow(
        sin(p.x.mul(2.4).add(p.y.mul(3.2)).add(refl.y.mul(2.0)).sub(skinTimeTSL.mul(1.8))).mul(0.5).add(0.5),
        float(5.0),
      );
      const grain = sin(p.y.mul(16.0).add(p.x.mul(4.0))).mul(0.5).add(0.5);
      tint = mix(tint, bbHi.mul(1.12), sweep.mul(0.42).add(grain.mul(0.08)).mul(visible));
      emissive = emissive.add(bbAccent.mul(sweep.mul(0.34).mul(visible)));
    } else if (pat === "swirl") {
      const sw = sin(p.x.mul(4.2).add(p.y.mul(4.8)).add(p.z.mul(2.4)).sub(skinTimeTSL.mul(1.4)));
      const stripe = smoothstep(float(0.15), float(0.72), sw);
      tint = mix(tint, bbAccent, stripe.mul(0.34).mul(visible));
      emissive = emissive.add(bbEdge.mul(stripe.mul(0.16).mul(visible)));
    } else if (pat === "aurora") {
      const cur1 = sin(p.x.mul(3.2).add(p.y.mul(2.4)).sub(skinTimeTSL.mul(1.4)).add(sin(p.z.mul(2.8)).mul(1.2))).mul(0.5).add(0.5);
      const cur2 = cos(p.y.mul(3.8).sub(p.z.mul(2.6)).add(skinTimeTSL.mul(1.1))).mul(0.5).add(0.5);
      const aur = mix(bbHi, bbAccent, cur1);
      const glowBand = smoothstep(float(0.35), float(0.92), cur1.mul(cur2).mul(1.45));
      tint = mix(tint, aur, glowBand.mul(0.32).add(0.34).mul(visible));
      emissive = emissive.add(mix(bbEdge, aur, cur2).mul(glowBand.mul(0.28).mul(visible)));
    }

    // 3) Twinkling sparkles
    if (skin.sparkle) {
      const sp = bbSparkleField(p, skinTimeTSL);
      emissive = emissive.add(mix(bbAccent, vec3(1.0), float(0.55)).mul(sp.mul(0.85).mul(visible)));
    }

    const finalColor = mix(vec3(0.012), max(vec3(0.0), tint), visible);
    return { finalColor, emissive };
  };

  return {
    colorNode: Fn(() => evalSkin().finalColor)(),
    emissiveNode: Fn(() => evalSkin().emissive)(),
  };
}

/**
 * C11 — TSL NodeMaterial port of fur-shell.ts & bb-skin-v3 plush velvet rim + full skin shaders.
 * Compiles identically to WGSL (WebGPU) and GLSL 300 es (WebGL2 Node fallback),
 * strictly preserving UV diffuse textures, skin patterns/emissive, and eye/nose/accessory exclusion.
 */
export function createFurTSLMaterial(
  sourceColor: THREE.Color,
  layer: number,
  count: FurShellCount,
  sourceMap?: THREE.Texture | null,
  skin?: SkinDef,
  lumBounds?: [number, number],
): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.roughness = skin?.shader === "chrome" ? 0.35 : skin?.shader === "frost" ? 0.48 : 0.86;
  mat.metalness = skin?.shader === "chrome" ? 0.42 : 0.04;
  if (skin) {
    mat.userData.bbSkin = skin;
    mat.userData.bbLum = lumBounds ?? (sourceMap?.userData?.lum as [number, number] | undefined) ?? [0.1, 0.9];
  }
  if (sourceMap) mat.userData.bbMap = sourceMap;

  const fraction = count > 0 ? layer / count : 0;
  const baseHex = `#${sourceColor.getHexString()}`;
  const baseCol = color(baseHex);
  const sampledCol = sourceMap ? texture(sourceMap).rgb.mul(baseCol) : baseCol;
  // Use max RGB channel so rich brown/dark-colored fur (e.g. Bear, Bull) stays 100% plush
  // while black eyes, pupils, and anti-aliased eye borders stay 100% crisp with zero fur extrusion.
  const maxCh = max(sampledCol.r, max(sampledCol.g, sampledCol.b));
  const furMask = smoothstep(0.18, 0.30, maxCh);

  if (layer > 0) {
    mat.transparent = true;
    mat.depthWrite = false;
    const furLen = float(0.032 * fraction).mul(furMask);
    const gravityBias = vec3(0, -0.22 * fraction, 0);
    mat.positionNode = positionLocal.add(normalize(normalLocal.add(gravityBias)).mul(furLen));

    const strandAlpha = Fn(() => {
      const sp = vec3(positionLocal.x.mul(72.0), positionLocal.y.mul(48.0), positionLocal.z.mul(72.0));
      // mx_noise_float returns [-1, 1] — remap to [0, 1] so fur strands are dense and plush
      const s1 = mx_noise_float(sp).mul(0.5).add(0.5);
      const s2 = mx_noise_float(sp.mul(2.1).add(vec3(7.3, 2.1, 4.7))).mul(0.5).add(0.5);
      const strand = s1.mul(0.62).add(s2.mul(0.38));
      const lo = float(0.28 + fraction * 0.32);
      const hi = float(0.68 + fraction * 0.18);
      return smoothstep(lo, hi, strand).mul(float(1.0 - fraction * 0.40)).mul(furMask);
    })();
    mat.opacityNode = strandAlpha;
    mat.alphaTest = 0.04;
  }

  if (skin) {
    const bounds = lumBounds ?? (sourceMap?.userData?.lum as [number, number] | undefined) ?? [0.1, 0.9];
    const skinNodes = buildSkinTSL(skin, sampledCol, Boolean(sourceMap), bounds);
    mat.colorNode = layer > 0 ? skinNodes.colorNode.mul(float(0.88 + fraction * 0.18)) : skinNodes.colorNode;
    mat.emissiveNode = layer > 0 ? skinNodes.emissiveNode.mul(float(0.65)) : skinNodes.emissiveNode;
    return mat;
  }

  // Default (no skin): velvet plush Fresnel rim lighting (preserves UV eyes/nose/inner-ears texture!)
  const plushColor = Fn(() => {
    const viewDir = normalize(cameraPosition.sub(positionWorld));
    const ndotv = max(float(0.0), dot(normalize(normalWorld), viewDir));
    const rim = pow(float(1.0).sub(ndotv), float(2.35));
    const layerTint = sampledCol.mul(float(layer > 0 ? 0.88 + fraction * 0.18 : 1.0));
    const velvet = mix(layerTint, color("#fff5e6"), float(0.45));
    return layerTint.add(velvet.mul(rim).mul(float(0.20 + fraction * 0.14)).mul(furMask));
  })();

  mat.colorNode = plushColor;
  return mat;
}

/**
 * Create a standalone TSL skin material (for meshes without fur shells or on low/mobile quality).
 */
export function createSkinTSLMaterial(
  sourceMap: THREE.Texture | null | undefined,
  tintColor: string,
  skin: SkinDef,
): THREE.MeshStandardNodeMaterial {
  const col = new THREE.Color(sourceMap ? "#ffffff" : tintColor);
  const lumBounds = (sourceMap?.userData?.lum as [number, number] | undefined) ?? [0.1, 0.9];
  return createFurTSLMaterial(col, 0, 0, sourceMap ?? null, skin, lumBounds);
}

/**
 * C11 — Attach 0 / 3 / 5 TSL fur shells to a beast rig (excluding eyes, nose, and accessories),
 * preserving any equipped SkinDef (`bbSkin`) on base mesh + fur shells.
 */
export function attachFurShellsTSL(
  root: THREE.Object3D,
  count: FurShellCount,
  eligible: (mesh: THREE.Mesh) => boolean = () => true,
): FurHandle {
  if (![0, 3, 5].includes(count)) throw new Error("Expected 0, 3 or 5 fur shells");
  const shells: THREE.Mesh[] = [];
  const owned: THREE.Material[] = [];
  const restore: Array<() => void> = [];
  const meshes: THREE.Mesh[] = [];

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && eligible(o as THREE.Mesh)) meshes.push(o as THREE.Mesh);
  });

  for (const mesh of meshes) {
    if (NON_FUR_RE.test(mesh.name)) continue;
    const original = mesh.material;
    const materials = Array.isArray(original) ? original : [original];
    if (materials.every((m) => isNonFurTSL(m, mesh.name))) continue;

    const makeMats = (layer: number) =>
      materials.map((src) => {
        if (isNonFurTSL(src, mesh.name)) return src;
        const std = src as THREE.MeshStandardMaterial;
        const skin = src.userData?.bbSkin as SkinDef | undefined;
        const lumBounds = src.userData?.bbLum as [number, number] | undefined;
        const srcMap = (src.userData?.bbMap as THREE.Texture | undefined) ?? std.map ?? null;
        const col = std.color ? std.color.clone() : new THREE.Color("#c89b72");
        const m = createFurTSLMaterial(col, layer, count, srcMap, skin, lumBounds);
        owned.push(m as unknown as THREE.Material);
        return m as unknown as THREE.Material;
      });

    const base = makeMats(0);
    mesh.material = Array.isArray(original) ? base : base[0];
    restore.push(() => {
      mesh.material = original;
    });

    for (let layer = 1; layer <= count; layer++) {
      const mats = makeMats(layer);
      const material = Array.isArray(original) ? mats : mats[0];
      const shell = (mesh as THREE.SkinnedMesh).isSkinnedMesh
        ? new THREE.SkinnedMesh(mesh.geometry, material)
        : new THREE.Mesh(mesh.geometry, material);
      if (shell instanceof THREE.SkinnedMesh) {
        const source = mesh as THREE.SkinnedMesh;
        shell.bindMode = source.bindMode;
        shell.bind(source.skeleton, source.bindMatrix);
      }
      shell.name = `${mesh.name}_furTSL_${layer}`;
      shell.castShadow = false;
      shell.receiveShadow = false;
      shell.raycast = () => {};
      mesh.parent?.add(shell);
      shell.position.copy(mesh.position);
      shell.quaternion.copy(mesh.quaternion);
      shell.scale.copy(mesh.scale);
      shells.push(shell);
    }
  }

  return {
    shells,
    dispose() {
      for (const s of shells) s.removeFromParent();
      for (const fn of restore) fn();
      for (const m of owned) m.dispose();
    },
  };
}
