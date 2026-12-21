import * as THREE from "three/webgpu";
import {
  Fn,
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cameraWorldMatrix,
  cos,
  float,
  floor,
  min,
  mix,
  mod,
  positionLocal,
  select,
  sin,
  smoothstep,
  texture,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

/**
 * TSL NodeMaterial port of Vfx billboard/floor cosmetic sprite atlas (4x5 grid, 17 shapes).
 * Compiles cleanly to both WGSL (WebGPU) and GLSL 300 es (WebGL2 Node fallback),
 * replacing the legacy raw-GLSL ShaderMaterial in vfx.ts.
 */
export function createFxSpriteTSLMaterial(atlasTex: THREE.Texture): THREE.MeshBasicNodeMaterial {
  const mat = new THREE.MeshBasicNodeMaterial();
  mat.transparent = true;
  mat.depthWrite = false;
  mat.alphaTest = 0.04;
  mat.side = THREE.DoubleSide;

  const aPos = attribute("aPos", "vec3");
  const aColor = attribute("aColor", "vec3");
  const aMeta = attribute("aMeta", "vec4");

  const spriteUv = Fn(() => {
    const idx = mod(floor(aMeta.w.add(0.5)), 32.0);
    const col = mod(idx, 4.0);
    const row = float(4.0).sub(floor(idx.div(4.0)));
    return uv().add(vec2(col, row)).mul(vec2(0.25, 0.2));
  })();

  const vUv = varying(spriteUv, "vFxUv");
  const vColor = varying(aColor, "vFxColor");
  const vAlpha = varying(aMeta.z, "vFxAlpha");

  mat.vertexNode = Fn(() => {
    const camRight = cameraWorldMatrix.mul(vec4(1.0, 0.0, 0.0, 0.0)).xyz;
    const camUp = cameraWorldMatrix.mul(vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    const c = cos(aMeta.y);
    const s = sin(aMeta.y);
    const rp = vec2(
      positionLocal.x.mul(c).sub(positionLocal.y.mul(s)),
      positionLocal.x.mul(s).add(positionLocal.y.mul(c)),
    ).mul(aMeta.x);

    const floorOffset = vec3(rp.x, float(0.0), rp.y.negate());
    const billOffset = camRight.mul(rp.x).add(camUp.mul(rp.y));
    const offset = select(aMeta.w.greaterThanEqual(32.0), floorOffset, billOffset);
    const wp = aPos.add(offset);
    return cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(wp, 1.0));
  })();

  const sampled = texture(atlasTex, vUv);

  mat.colorNode = Fn(() => {
    const hi = smoothstep(float(0.86), float(1.0), min(sampled.r, min(sampled.g, sampled.b)));
    return mix(sampled.rgb.mul(vColor), vec3(1.0), hi.mul(0.55));
  })();

  mat.opacityNode = sampled.a.mul(vAlpha);

  return mat;
}
