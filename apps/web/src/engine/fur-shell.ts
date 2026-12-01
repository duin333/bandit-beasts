import * as THREE from 'three';

export type FurShellCount = 0 | 3 | 5;
export function furShellCount(quality: string, mobile: boolean): FurShellCount {
  if (mobile || quality === 'low') return 0;
  return quality === 'high' || quality === 'ultra' ? 5 : 3;
}
export interface FurHandle { shells: THREE.Mesh[]; dispose(): void }

/** Clone materials, preserving the existing skin/rim hooks (Material.clone does not copy hooks). */
function furMaterial(source: THREE.MeshToonMaterial, layer: number, count: FurShellCount) {
  const mat = source.clone(), before = source.onBeforeCompile;
  const baseKey = source.customProgramCacheKey();
  const fraction = count ? layer / count : 0;
  mat.onBeforeCompile = (shader, renderer) => {
    before.call(source, shader, renderer);
    shader.uniforms.bbFurLength = { value: 0.028 * fraction };
    shader.uniforms.bbFurLayer = { value: fraction };
    shader.uniforms.bbFurBaseLum = { value: source.color.r * 0.2126 + source.color.g * 0.7152 + source.color.b * 0.0722 };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      uniform float bbFurLength, bbFurBaseLum;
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
        transformed += normalize(normal) * bbFurLength * step(0.055, furLum);
        vBbFurPosition = position;
        #include <skinning_vertex>`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform float bbFurLayer;
      varying vec3 vBbFurPosition;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float furVisible = step(0.055, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
        ${layer ? `
        float furNoise = fract(sin(dot(floor(vBbFurPosition * 210.0), vec3(127.1, 311.7, 74.7))) * 43758.5453);
        if (furVisible < 0.5 || furNoise < 0.25 + bbFurLayer * 0.55) discard;` : ''}`)
      .replace('#include <opaque_fragment>', `
        float furRim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight += vec3(0.08) * furRim * furVisible;
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `${baseKey}|bb-fur-v1:${layer ? 'shell' : 'velvet'}`;
  return mat;
}

/** Spike only: call on a newly instantiated beast, before mounting any cosmetic accessories. */
export function attachFurShells(root: THREE.Object3D, count: FurShellCount, eligible: (mesh: THREE.Mesh) => boolean = () => true): FurHandle {
  if (![0, 3, 5].includes(count)) throw new Error('Expected 0, 3 or 5 fur shells');
  const shells: THREE.Mesh[] = [], owned: THREE.Material[] = [];
  const restore: Array<() => void> = [];
  const meshes: THREE.Mesh[] = [];
  root.traverse(o => { if ((o as THREE.Mesh).isMesh && eligible(o as THREE.Mesh)) meshes.push(o as THREE.Mesh); });
  for (const mesh of meshes) {
    const original = mesh.material;
    const materials = Array.isArray(original) ? original : [original];
    if (!materials.every(m => m instanceof THREE.MeshToonMaterial)) continue;
    const makeMaterials = (layer: number) => materials.map(source => {
      const mat = furMaterial(source as THREE.MeshToonMaterial, layer, count); owned.push(mat); return mat;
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
