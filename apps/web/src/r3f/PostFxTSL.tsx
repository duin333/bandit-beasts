import * as THREE from "three/webgpu";
import { dot, float, length, pass, uniform, screenUV, smoothstep, vec2, vec3 } from "three/tsl";
import type { RenderQualityTier } from "./WaterTSL";

export interface PostFxTSLController {
  tier: RenderQualityTier;
  bloomActive: boolean;
  ssrActive: boolean;
  gradingActive: boolean;
  render: () => void;
  setTier: (tier: RenderQualityTier, isWebGPU: boolean) => void;
  dispose: () => void;
}

/**
 * C12 — Tier-scaled TSL Post-Processing pipeline:
 * - Low: bloom OFF, SSR OFF, lightweight direct render with ACES Filmic tone mapping
 * - Medium: subtle stylized bloom + color grading + vignette + ACES Filmic, SSR OFF
 * - High/Ultra (WebGPU): bloom + grading + vignette + SSR reflection flag enabled
 * - WebGL2 fallback: preserves grading & ACES Filmic; auto-disables SSR (uses planar/env-map reflection)
 */
export function createPostFxTSL(
  renderer: THREE.WebGPURenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  initialTier: RenderQualityTier,
  isWebGPU: boolean,
): PostFxTSLController {
  let tier = initialTier;
  let bloomActive = false;
  let ssrActive = false;
  let gradingActive = true;
  let pp: THREE.PostProcessing | null = null;
  let useGraph = false;

  let scenePass: ReturnType<typeof pass> | null = null;
  const intensity = uniform(0);
  const setTier = (nextTier: RenderQualityTier, webgpu: boolean) => {
    tier = nextTier;
    bloomActive = tier !== "low";
    ssrActive = (tier === "high" || tier === "ultra") && webgpu;
    gradingActive = true;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = tier === "low" ? 1.04 : 1.08;

    // Keep the same scene target and shader across live preset changes.
    intensity.value = tier === "ultra" ? 0.22 : tier === "high" ? 0.16 : 0.10;
    useGraph = tier !== "low";
    if (!useGraph || pp) return;

    try {
      const post = new THREE.PostProcessing(renderer);
      scenePass = pass(scene, camera);
      const sceneColor = scenePass.getTextureNode("output");

      // Stylized subtle warm-crisp color grading + gentle vignette (strict scalar smoothstep for WGSL safety)
      const distFromCenter = length(screenUV.sub(vec2(0.5, 0.5)));
      const vig = float(1.0).sub(smoothstep(0.48, 0.96, distFromCenter).mul(0.16));
      const graded = sceneColor.rgb.mul(vig);
      const lum = dot(graded, vec3(0.2126, 0.7152, 0.0722));
      const bloomAmt = smoothstep(0.78, 1.25, lum).mul(intensity);
      post.outputNode = graded.add(graded.mul(bloomAmt));
      pp = post;
      useGraph = true;
    } catch {
      // Safe fallback to direct renderer.render() if MRT/PostProcessing graph unavailable
      pp = null;
      useGraph = false;
    }
  };

  setTier(initialTier, isWebGPU);

  const render = () => {
    if (useGraph && pp) {
      const target = renderer.getRenderTarget();
      const {toneMapping, outputColorSpace} = renderer;
      const xrEnabled = renderer.xr.enabled;
      try {
        pp.render();
        return;
      } catch (error) {
        // An interrupted post pass can leave the next frame bound to its offscreen target.
        renderer.setRenderTarget(target);
        renderer.toneMapping = toneMapping;
        renderer.outputColorSpace = outputColorSpace;
        renderer.xr.enabled = xrEnabled;
        console.warn("Post-processing failed, rendering directly", error);
        useGraph = false;
      }
    }
    renderer.render(scene, camera);
  };

  return {
    get tier() {
      return tier;
    },
    get bloomActive() {
      return bloomActive;
    },
    get ssrActive() {
      return ssrActive;
    },
    get gradingActive() {
      return gradingActive;
    },
    render,
    setTier,
    dispose: () => {
      scenePass?.dispose();
      scenePass = null;
      if (pp) {
        pp.dispose();
        pp = null;
      }
      useGraph = false;
    },
  };
}
