import * as THREE from 'three';
import { attachFurShellsTSL } from '../r3f/AnimalFurTSL';

let tslFurEnabled = false;
export function setTSLFurEnabled(on: boolean) { tslFurEnabled = on; }
export function isTSLFurEnabled(): boolean { return tslFurEnabled; }

export type FurShellCount = 0 | 3 | 5;
export function furShellCount(quality: string, mobile: boolean): FurShellCount {
  if (mobile || quality === 'low') return 0;
  return quality === 'high' || quality === 'ultra' ? 5 : 3;
}
export interface FurHandle { shells: THREE.Mesh[]; dispose(): void }

const NON_FUR_RE = /eye|pupil|cornea|sclera|iris|lash|brow|nose|snout|beak|mouth|lip|tongue|tooth|teeth|claw|nail|hoof|horn|antler|glass|visor|hat|helm|cap|shoe|boot|belt|buckle|button|metal|ring|collar|scarf|cloth|armor|weapon/i;

function isNonFurMaterial(mat: THREE.MeshToonMaterial, meshName: string): boolean {
  if (NON_FUR_RE.test(meshName) || NON_FUR_RE.test(mat.name)) return true;
  if (!mat.map) {
    const lum = mat.color.r * 0.2126 + mat.color.g * 0.7152 + mat.color.b * 0.0722;
    if (lum < 0.12) return true; // dark eyes / nose / pupils on multi-part beasts
  }
  return false;
}

/** Clone materials, preserving the existing skin/rim hooks (Material.clone does not copy hooks). */
function furMaterial(source: THREE.MeshToonMaterial, layer: number, count: FurShellCount) {
  const mat = source.clone(), before = source.onBeforeCompile;
  const baseKey = source.customProgramCacheKey();
  const fraction = count ? layer / count : 0;
  if (layer > 0) {
    mat.transparent = true;
    mat.depthWrite = false;
  }
  mat.onBeforeCompile = (shader, renderer) => {
    before.call(source, shader, renderer);
    shader.uniforms.bbFurLength = { value: 0.022 * fraction };
    shader.uniforms.bbFurLayer = { value: fraction };
    shader.uniforms.bbFurBaseLum = { value: source.color.r * 0.2126 + source.color.g * 0.7152 + source.color.b * 0.0722 };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      uniform float bbFurLength, bbFurLayer, bbFurBaseLum;
      varying vec3 vBbFurPosition;
      #ifdef USE_MAP
        uniform sampler2D map;
      #endif`)
      // Extrude before skinning: the same bone transform drives both the body and shells.
      .replace('#include <skinning_vertex>', `
        float furLum = bbFurBaseLum;
        #ifdef USE_MAP
          furLum *= dot(texture2D(map, vMapUv).rgb, vec3(0.2126, 0.7152, 0.0722));
        #endif
        float furMaskV = smoothstep(0.09, 0.20, furLum);
        vec3 furDir = normalize(normal) + vec3(0.0, -0.24 * bbFurLayer, 0.0);
        transformed += normalize(furDir) * bbFurLength * furMaskV;
        vBbFurPosition = position;
        #include <skinning_vertex>`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform float bbFurLayer;
      varying vec3 vBbFurPosition;
      float bbFurHash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float bbFurNoise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(bbFurHash(i + vec3(0,0,0)), bbFurHash(i + vec3(1,0,0)), f.x),
              mix(bbFurHash(i + vec3(0,1,0)), bbFurHash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(bbFurHash(i + vec3(0,0,1)), bbFurHash(i + vec3(1,0,1)), f.x),
              mix(bbFurHash(i + vec3(0,1,1)), bbFurHash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float furLumF = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float furMask = smoothstep(0.09, 0.20, furLumF);
        ${layer ? `
        vec3 strandPos = vec3(vBbFurPosition.x * 92.0, vBbFurPosition.y * 46.0, vBbFurPosition.z * 92.0);
        float s1 = bbFurNoise(strandPos);
        float s2 = bbFurNoise(strandPos * 1.9 + vec3(7.3, 2.1, 4.7));
        float strand = s1 * 0.65 + s2 * 0.35;
        float tipAlpha = smoothstep(0.18 + bbFurLayer * 0.36, 0.72 + bbFurLayer * 0.20, strand) * (1.0 - bbFurLayer * 0.42) * furMask;
        if (tipAlpha < 0.03) discard;
        diffuseColor.rgb *= mix(0.88, 1.07, bbFurLayer);
        diffuseColor.a *= tipAlpha;` : `
        diffuseColor.rgb *= mix(1.0, 0.96, furMask);`}`)
      .replace('#include <opaque_fragment>', `
        float furRim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.35);
        vec3 velvetTint = mix(diffuseColor.rgb, vec3(1.0, 0.96, 0.90), 0.45);
        outgoingLight += velvetTint * furRim * (0.20 + bbFurLayer * 0.14) * furMask;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `${baseKey}|bb-fur-v2:${layer ? 'shell' : 'velvet'}`;
  return mat;
}

/** Spike only: call on a newly instantiated beast, before mounting any cosmetic accessories. */
export function attachFurShells(root: THREE.Object3D, count: FurShellCount, eligible: (mesh: THREE.Mesh) => boolean = () => true): FurHandle {
  if (![0, 3, 5].includes(count)) throw new Error('Expected 0, 3 or 5 fur shells');
  if (tslFurEnabled) return attachFurShellsTSL(root, count, eligible);
  const shells: THREE.Mesh[] = [], owned: THREE.Material[] = [];
  const restore: Array<() => void> = [];
  const meshes: THREE.Mesh[] = [];
  root.traverse(o => { if ((o as THREE.Mesh).isMesh && eligible(o as THREE.Mesh)) meshes.push(o as THREE.Mesh); });
  for (const mesh of meshes) {
    if (NON_FUR_RE.test(mesh.name)) continue;
    const original = mesh.material;
    const materials = Array.isArray(original) ? original : [original];
    if (!materials.every(m => m instanceof THREE.MeshToonMaterial)) continue;
    if (materials.every(m => isNonFurMaterial(m as THREE.MeshToonMaterial, mesh.name))) continue;
    const makeMaterials = (layer: number) => materials.map(source => {
      const toon = source as THREE.MeshToonMaterial;
      if (isNonFurMaterial(toon, mesh.name)) return toon;
      const mat = furMaterial(toon, layer, count); owned.push(mat); return mat;
    });
    const base = makeMaterials(0);
    mesh.material = Array.isArray(original) ? base : base[0];
    restore.push(() => { mesh.material = original; });
    for (let layer = 1; layer <= count; layer++) {
      const mats = makeMaterials(layer), material = Array.isArray(original) ? mats : mats[0];
      const shell = (mesh as THREE.SkinnedMesh).isSkinnedMesh
        ? new THREE.SkinnedMesh(mesh.geometry, material) : new THREE.Mesh(mesh.geometry, material);
      if (shell instanceof THREE.SkinnedMesh) {
        const source = mesh as THREE.SkinnedMesh;
        shell.bindMode = source.bindMode;
        shell.skeleton = source.skeleton;
        shell.bindMatrix.copy(source.bindMatrix); shell.bindMatrixInverse.copy(source.bindMatrixInverse);
      }
      shell.morphTargetInfluences = mesh.morphTargetInfluences;
      shell.morphTargetDictionary = mesh.morphTargetDictionary;
      shell.name = `fur-shell-${layer}`; shell.frustumCulled = mesh.frustumCulled;
      shell.renderOrder = layer;
      mesh.add(shell); shells.push(shell);
    }
  }
  let disposed = false;
  return { shells, dispose() {
    if (disposed) return; disposed = true;
    for (const shell of shells) shell.removeFromParent();
    for (const reset of restore) reset();
    for (const mat of owned) mat.dispose();
  } };
}
