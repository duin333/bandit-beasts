import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type * as THREE from "three";
import type { GameScene } from "../engine/scene";

export interface WorldSceneProps {
  gs: GameScene;
  onRenderCount?: () => void;
}

/**
 * C03 — Declarative R3F WorldScene adapter bridging GameScene (gameplay, lobby, lineup, replay)
 * onto the shared WebGPURenderer / WebGL2 Node canvas with ZERO per-frame React re-renders.
 */
export function WorldScene({ gs, onRenderCount }: WorldSceneProps) {
  const gsRef = useRef<GameScene>(gs);
  gsRef.current = gs;
  const { gl, scene: r3fScene, size } = useThree();

  // Track React commit count to verify zero per-tick React re-renders (C03 Profiler invariant)
  onRenderCount?.();

  useEffect(() => {
    const cur = gsRef.current;
    // Attach R3F-managed WebGPURenderer / WebGL2 Node renderer to GameScene without creating a 2nd GPU context
    cur.attachExternalRenderer(gl as unknown as THREE.WebGLRenderer);
    return () => {
      // Keep scene intact on backend recovery; full teardown happens on GameScene.dispose()
    };
  }, [gl]);

  useEffect(() => {
    gsRef.current.resize();
  }, [size.width, size.height]);

  // Mount GameScene's authoritative scene graph inside R3F root so future TSL nodes (WaterTSL, SkyWeatherTSL, PostFxTSL) share it
  useEffect(() => {
    const cur = gsRef.current;
    r3fScene.userData.bbGameScene = cur;
    return () => {
      delete r3fScene.userData.bbGameScene;
    };
  }, [r3fScene]);

  // Priority 1 takes ownership of rendering each frame inside R3F's RAF loop (zero React setState!)
  useFrame((_, delta) => {
    const dt = Math.min(0.1, Math.max(0.001, delta));
    gsRef.current.render(dt);
  }, 1);

  return null;
}
