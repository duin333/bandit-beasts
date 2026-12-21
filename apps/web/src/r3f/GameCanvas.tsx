import { useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { WebGPURenderer } from "three/webgpu";
import type { GameScene } from "../engine/scene";
import { WorldScene } from "./WorldScene";

export type ActiveRenderBackend = "webgpu" | "webgl2" | "legacy";

export interface RenderBackendInfo {
  backend: ActiveRenderBackend;
  fallbackReason?: string;
  reactRenders: number;
  contextSwitches: number;
  ready: boolean;
}

declare global {
  interface Window {
    __BB_RENDER_INFO?: RenderBackendInfo;
    __BB_TRIGGER_DEVICE_LOSS?: () => void;
  }
}

/** C01 — Rollback escape switch: ?renderer=legacy or VITE_RENDERER_LEGACY=1 boots legacy scene.ts directly. */
export function isLegacyRendererRequested(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("renderer") === "legacy") return true;
  } catch { /* ignore */ }
  return import.meta.env.VITE_RENDERER_LEGACY === "1";
}

function getRequestedMode(): "auto" | "webgl2" | "timeout-test" {
  try {
    const q = new URLSearchParams(window.location.search).get("renderer");
    if (q === "webgl2") return "webgl2";
    if (q === "timeout-test") return "timeout-test";
  } catch { /* ignore */ }
  return "auto";
}

/** C02 — Finite-timeout WebGPU adapter probe preventing indefinite hangs on broken drivers. */
export async function probeWebGpuAdapter(timeoutMs = 1500): Promise<{ ok: boolean; reason?: string }> {
  const mode = getRequestedMode();
  if (mode === "webgl2") return { ok: false, reason: "forced_webgl2" };
  if (mode === "timeout-test") return { ok: false, reason: "adapter_timeout" };
  const nav = navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } };
  if (!nav.gpu || typeof nav.gpu.requestAdapter !== "function") {
    return { ok: false, reason: "no_navigator_gpu" };
  }
  try {
    const adapter = await Promise.race([
      nav.gpu.requestAdapter(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (!adapter) return { ok: false, reason: "adapter_timeout_or_null" };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: `probe_error:${String(err)}` };
  }
}

interface GameCanvasProps {
  gs: GameScene;
}

function GameCanvas({ gs }: GameCanvasProps) {
  const [backendKey, setBackendKey] = useState(0);
  const [forceWebGL, setForceWebGL] = useState(false);
  const [probeDone, setProbeDone] = useState(false);
  const fallbackReasonRef = useRef<string | undefined>(undefined);
  const renderCountRef = useRef(0);
  const switchesRef = useRef(0);

  useEffect(() => {
    let alive = true;
    void probeWebGpuAdapter(1500).then((res) => {
      if (!alive) return;
      if (!res.ok) {
        fallbackReasonRef.current = res.reason;
        setForceWebGL(true);
      }
      setProbeDone(true);
    });
    window.__BB_TRIGGER_DEVICE_LOSS = () => {
      fallbackReasonRef.current = "device_lost";
      switchesRef.current += 1;
      setForceWebGL(true);
      setBackendKey((k) => k + 1);
    };
    return () => {
      alive = false;
      delete window.__BB_TRIGGER_DEVICE_LOSS;
    };
  }, []);

  if (!probeDone) return null;

  return (
    <Canvas
      key={backendKey}
      dpr={[1, 2]}
      shadows
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", display: "block" }}
      gl={async (props) => {
        const canvas = props.canvas as HTMLCanvasElement;
        const useWebGL = forceWebGL;
        try {
          const renderer = new WebGPURenderer({
            canvas,
            antialias: true,
            powerPreference: "high-performance",
            forceWebGL: useWebGL,
          });
          await renderer.init();
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.04;
          const isWebGpuActive = !useWebGL && Boolean((renderer.backend as { isWebGPUBackend?: boolean })?.isWebGPUBackend);
          window.__BB_RENDER_INFO = {
            backend: isWebGpuActive ? "webgpu" : "webgl2",
            fallbackReason: isWebGpuActive ? undefined : (fallbackReasonRef.current ?? "webgl2_node_fallback"),
            reactRenders: renderCountRef.current,
            contextSwitches: switchesRef.current,
            ready: true,
          };
          // Listen for WebGPU device loss and recover cleanly onto WebGL2 Node fallback
          const dev = (renderer.backend as { device?: { lost?: Promise<{ message?: string }> } })?.device;
          if (isWebGpuActive && dev?.lost) {
            void dev.lost.then(() => {
              renderer.dispose();
              fallbackReasonRef.current = "device_lost";
              switchesRef.current += 1;
              setForceWebGL(true);
              setBackendKey((k) => k + 1);
            });
          }
          return renderer as unknown as THREE.WebGLRenderer;
        } catch (err) {
          // Last-resort clean WebGL2 fallback if WebGPURenderer init fails
          fallbackReasonRef.current = `init_error:${String(err)}`;
          const fallback = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
          fallback.toneMapping = THREE.ACESFilmicToneMapping;
          fallback.toneMappingExposure = 1.04;
          window.__BB_RENDER_INFO = {
            backend: "webgl2",
            fallbackReason: fallbackReasonRef.current,
            reactRenders: renderCountRef.current,
            contextSwitches: switchesRef.current,
            ready: true,
          };
          return fallback;
        }
      }}
    >
      <WorldScene
        gs={gs}
        onRenderCount={() => {
          renderCountRef.current += 1;
          if (window.__BB_RENDER_INFO) {
            window.__BB_RENDER_INFO.reactRenders = renderCountRef.current;
          }
        }}
      />
    </Canvas>
  );
}

export interface R3fCanvasHandle {
  dispose: () => void;
}

/** Mounts the primary R3F GameCanvas onto the document, replacing the static #game canvas without creating a 2nd GPU context. */
export function mountR3fGameCanvas(placeholderCanvas: HTMLCanvasElement, gs: GameScene): R3fCanvasHandle {
  const container = document.createElement("div");
  // Preserve #game ID on the persistent stage container so Input listeners attach once and survive WebGPU->WebGL2 recovery!
  container.id = "game";
  container.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:0;";
  placeholderCanvas.replaceWith(container);
  window.__BB_RENDER_INFO = {
    backend: "webgl2",
    reactRenders: 0,
    contextSwitches: 0,
    ready: false,
  };
  const root: Root = createRoot(container);
  root.render(<GameCanvas gs={gs} />);
  return {
    dispose: () => {
      root.unmount();
      gs.dispose();
    },
  };
}
