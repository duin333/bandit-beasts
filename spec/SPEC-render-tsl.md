# Spec: `render-tsl` — V2

> Module id: `render-tsl` (see [capability-map-v2.md](capability-map-v2.md))  
> Depends on: `vietnam-maps-osm` ([SPEC-vietnam-maps-osm.md](SPEC-vietnam-maps-osm.md)) & `mechanics-rules` ([SPEC-mechanics-rules.md](SPEC-mechanics-rules.md))  
> Status: **approved** (2026-12-06)

## Objective

Migrate the 3D client rendering architecture of `@bb/web` to **Option 1B: React + React Three Fiber (R3F) + Three.js (`WebGPURenderer` with automatic WebGL2 Node fallback) + Three.js Shading Language (TSL)**, delivering stylized high-craft visuals across all 12 Vietnam arenas:

1. **Stylized Water Shader (TSL):**
   - Low-poly / stylized surface driven by 8-wave Gerstner displacement (`waves.ts` parity) and analytical normals.
   - **Transparent to seabed** (`SeabedDef` coral, rocks, duckweed/bèo, sandbars) with **gentle refraction** (`viewportSharedTexture` + animated normal UV distortion).
   - **Depth shoreline foam** (`viewportLinearDepth` intersection bands around islands, rocks, piers, and floating boats), **Worley caustics** (`mx_worley_noise_float`), **shallow→deep turquoise color ramp**, **Kelvin V-wakes & ripples** around boats/moving props (`MAX_WAKE_BOATS = 8`), and **soft shadow reception**.
2. **Day / Night Sky, Sun & Moon, Clouds & Weather (TSL):**
   - Continuous Day / Morning / Sunset / Night sky dome gradients with directional **Sun & Moon** discs and shadow light tracking.
   - Multi-layer stylized / ray-marched clouds and reactive weather: wind-slanted rain + wet ground roughness, alpine snow, Golden Bridge directional wind streaks/cloth/leaves, and storm lightning flashes.
   - **Authoritative Water & Hazard Sync:** `WaterTSL` surface elevation reads server `MechanicSnapshot.waterY` (interpolated `≤ 0.05m` delta); `SkyWeatherTSL` syncs Golden Bridge wind particles & foliage flutter directly to `wind_gust` `dir`/`force`, and Fansipan frost roughness to `ice_cycle`.
3. **TSL Post-Processing & Ray-Tracing-Grade Reflections:**
   - `THREE.PostProcessing` pipeline (`pass(scene, camera)` + `bloom` + stylized warm/cool Color Grading + ACES Filmic tone mapping + soft edge vignette + optional painterly pass).
   - **SSR (Screen-Space Reflections) + Planar/Cubemap reflections + Soft PCF/PCSS Shadows**: Because browser WebGPU does not yet expose hardware RT cores (`RayTracingPipeline`), SSR + Planar/Cubemap reflections + soft shadows deliver ray-tracing-grade lighting and reflections within a 60 FPS multiplayer budget.
4. **Animal Fur & Cosmetic Shader Parity in TSL:**
   - Port `fur-shell.ts` (silky plush strands excluding eyes/nose/accessories) and `bb-skin-v3` cosmetic patterns/rims to TSL `NodeMaterial`, eliminating legacy GLSL `onBeforeCompile` incompatibilities under `WebGPURenderer`.

---

## Tech Stack

- **Renderer & Shader Language:** `three@^0.174+` (`three/webgpu`, `three/tsl`, `three/addons/tsl/display/BloomNode.js`, `SSRNode`) — verified in `@bb/web` with `scripts/verify-render-tsl.mts`.
- **Declarative 3D Scene Graph:** `react@^19`, `react-dom@^19`, `@react-three/fiber@^9`, `@react-three/drei@^10` hosting the 3D `<Canvas>` inside `@bb/web` while keeping existing Kenney DOM HUD/menus decoupled through a lightweight reactive bridge.
- **Physics & Audio:** Existing Rapier3D authoritative snapshots + Web Audio procedural soundscape (`soundscape.ts`, `audio.ts`).

---

## Commands

```powershell
# Typecheck server + web + shared
npm run typecheck

# Build web production bundle (WebGPU + TSL + R3F)
npm run build

# Run existing Tidewright wave/water/environment regression tests
cd apps/server; node --import tsx test/tidewright-systems.test.ts

# Run browser visual + WebGPU/WebGL2 fallback audit across water/sky/weather presets
node --import tsx scripts/verify-render-tsl.mts
```

---

## Project Structure

```text
apps/web/src/r3f/
  GameCanvas.tsx         # <Canvas gl={WebGPURenderer}> boot, WebGL2 fallback, DPR & quality tier bridge
  WorldScene.tsx         # Scene orchestrator reading match/lobby snapshots (no per-frame React re-renders)
  WaterTSL.tsx           # TSL Stylized Water NodeMaterial (depth foam, Worley caustics, refraction, wakes)
  SeabedScene.tsx        # Renders SeabedDef underwater terrain & coral/rocks/bèo props
  SkyWeatherTSL.tsx      # Day/Night sky dome, Sun & Moon, stylized clouds, rain/snow/wind streaks
  PostFxTSL.tsx          # THREE.PostProcessing graph (Bloom, Color Grading, SSR/Planar reflection)
  AnimalFurTSL.ts        # TSL NodeMaterial port of silky plush fur (eyes/nose excluded) & bb-skin-v3 patterns
apps/web/src/engine/
  waves.ts               # Shared 8-wave Gerstner parameters (preserved for CPU boat parity)
```

---

## Code Style & Interface Contract

Keep R3F declarative for scene structure while updating high-frequency animation uniforms via `useFrame` refs (zero React re-renders at 60 Hz):

```tsx
export type RenderQualityTier = "low" | "medium" | "high" | "ultra";

export interface PostFxTSLProps {
  tier: RenderQualityTier;
  bloomStrength: number;
  sunsetRatio: number;     // 0 = day, 1 = sunset
  nightRatio: number;      // 0 = day, 1 = night
  enableSSR: boolean;      // Active on high/ultra
}

export interface WaterTSLProps {
  tier: RenderQualityTier;
  waterY: number;
  waveScale: number;
  foamStrength: number;
  refractionStrength: number;
  sunsetRatio: number;
  nightRatio: number;
}
```

- **Preset Scaling Matrix:**
  - `low`: WebGPU/WebGL2 Node, 0 fur shells (base plush TSL material keeps eye/nose exclusion), simple depth tint + shore foam, bloom off, SSR off.
  - `medium`: 3 fur shells, depth foam + Worley caustics + gentle refraction + soft shadows + subtle bloom, SSR off (**60 FPS at 1080p target, `≤ 45` map draw calls, `≤ 120k` static triangles**).
  - `high`: 5 fur shells, full refraction + caustics + foam + boat wakes + bloom + color grading + SSR.
  - `ultra`: 5 fur shells + high-res SSR + full ray-marched/layered clouds + enhanced caustics/sparkle.

### Per-Map Day/Night, Weather, Clouds & Sun/Moon Schedule (Items 7–8)

| # | Map ID | Default Time & Sun/Moon | Clouds | Weather & Mechanic Visual Link |
|---|---|---|---|---|
| 1 | `cam_ranh_sub` | Late Afternoon Sun (`sunsetRatio 0.35`) | Layered coastal cumulus | Sea breeze spray + `tide_submerge` rising `waterY` + wet hull roughness |
| 2 | `ha_long_bay` | Morning Golden Sun | Mist banks & high cirrus | Light bay haze + shoreline mist + `break_floor` dust/splashes |
| 3 | `golden_bridge` | High Altitude Overcast / Sunbreak | Cloud sea below walkway + drifting banks | `wind_gust` directional wind streaks, fluttering banners & flying leaves (calm pockets behind cover pillars) |
| 4 | `fansipan_peak` | Alpine Twilight (Sun low / Moon rise) | Summit cloud sea + fast wisps | `ice_cycle` alpine snow squall + frost surface roughness sheen |
| 5 | `cai_rang_market` | Early Dawn Sunburst (`sunsetRatio 0.45`) | Warm Mekong morning haze | Humid river shimmer + boat Kelvin wakes & lantern glow |
| 6 | `hoi_an_lantern` | Dusk → Night Moon + Lantern Glow (`nightRatio 0.75`) | Soft indigo twilight clouds | Lantern water reflections + `tide_submerge` rising river surface |
| 7 | `my_dinh_arena` | Night Stadium Moon + Floodlights (`nightRatio 0.85`) | High night cloud deck | Crisp night air + optional rain drizzle option on wet pitch |
| 8 | `hanoi_station` | Dusk Rush Hour (`sunsetRatio 0.55`) | Warm amber street clouds | Station lamp haze + steam wisps near coal freight cars |
| 9 | `ben_thanh_hall` | Bright Noon Tropical Sun | Crisp white tropical cumulus | Warm sunlit dust motes + shaded market canopy contrast |
| 10 | `hue_citadel` | Royal Sunset (`sunsetRatio 0.65`) + Crescent Moon | Painted violet-gold clouds | Gentle twilight mist drifting over lotus moat |
| 11 | `landmark_81` | Saigon Night Neon + Full Moon (`nightRatio 0.90`) | High-altitude night cloud layer | Gusty rooftop wind sparks + storm lightning variant |
| 12 | `ben_tre_factory` | Sunny Afternoon Tropical Sky | Soft river delta cumulus | Humid delta sparkle + conveyor steam puffs |

### Incremental Renderer Migration & Secondary 3D Views (Item 4)

- **Adapter Strategy (No Big-Bang Rewrite):** `WorldScene.tsx` implements the existing `GameScene` public surface (`setRoom`, `applyMap`, `renderFrame`, `dispose`) behind a feature/adapter bridge so `apps/web/src/net/`, `predict.ts`, audio, and Kenney DOM menus/HUD keep running unchanged.
- **Secondary 3D Views & Thumbnails:**
  - **Lobby & Lineup (`lineup-stage.ts`, `lineup-decor.ts`):** Share the primary R3F `GameCanvas` stage mode (never creating competing WebGPU contexts).
  - **Shop / Inventory / Locker / Catalog / Mode Previews (`catalog-preview.ts`, `mode-preview.ts`, `loot-thumbs.ts`, `thumbs.ts`, `preview-harness.ts`, `preview-queue.ts`):** Routed through a single sequential offscreen preview queue adapter so thumbnail renders reuse one lightweight target cleanly without GPU context leaks.
- **WebGL2 Node Fallback Behavior:**
  - `AnimalFurTSL`: Compiles to GLSL 300 es via Three NodeMaterial (`low`/mobile drops fur shells to `0` while keeping base plush pattern & eye/nose exclusion).
  - `WaterTSL`: Retains depth foam, Worley caustics, shallow→deep color ramp, wakes, and soft shadows; falls back cleanly to normal-perturbed Fresnel if screen-space refraction target allocation fails on constrained WebGL2 drivers.
  - `PostFxTSL`: Retains Bloom, Color Grading, and ACES Filmic; `SSR` auto-disables on WebGL2 fallback and substitutes planar/env-map reflection.

### WebGPU Risk & Rollback Strategy (Item 14)

- **Automatic Runtime Fallback:** `GameCanvas.tsx` probes `navigator.gpu` + adapter readiness with a short timeout and falls back cleanly to `WebGPURenderer({ forceWebGL: true })` (WebGL2 Node backend) if WebGPU is unsupported or device-lost.
- **Rollback Escape Hatch:** Before merging Phase C changes, tag a clean pre-TSL baseline (`bb/ver-2-pre-tsl`) and keep a `?renderer=legacy` / `VITE_RENDERER_LEGACY=1` escape switch routing back to legacy `scene.ts` until `verify-render-tsl.mts` passes across both WebGPU and WebGL2 on all 12 maps.

---

## Testing Strategy

1. **Dual-Backend Boot Verification (`verify-render-tsl.mts`):**
   - Boot `@bb/web` under both **WebGPU active** and **forced WebGL2 fallback**; assert `0` shader compilation errors and `0` console/page errors.
2. **Visual Quality & Map Audit:**
   - Capture screenshots across all **6 water maps** (`cam_ranh_sub`, `ha_long_bay`, `cai_rang_market`, `hoi_an_lantern`, `hue_citadel`, `ben_tre_factory`) confirming transparent seabed visibility (coral/rocks/bèo), gentle refraction, shoreline/boat foam, Worley caustics, and soft shadows.
   - Capture Day, Sunset, Night (Sun/Moon), Rain/Storm, and Golden Bridge Wind weather transitions.
3. **Performance, Draw-Call & Disposal Verification:**
   - Assert static map draw calls `≤ 45` (`background ≤ 12`, `seabed ≤ 8`), static triangles `≤ 120k`, `Medium` 1080p `60 FPS` target, zero leaked geometries/render targets on map switches, and passing `tidewright-systems.test.ts` + `npm run typecheck` + `npm run build` (`exit 0`).

---

## Boundaries

- **Always:**
  - Use TSL (`three/tsl`) nodes instead of raw GLSL `onBeforeCompile` string patches so materials compile identically on WebGPU (WGSL) and WebGL2.
  - Dispose geometries, materials, render targets, and `PostProcessing` nodes cleanly on unmount or map change.
  - Preserve existing non-3D Kenney DOM UI, networking, input, and Rapier3D physics behavior.
- **Ask first:**
  - Dropping support for WebGL2 fallback browsers or changing minimum quality preset specs.
  - Rewriting Kenney DOM menus/HUD into React (out of scope for V2).
- **Never:**
  - Trigger React `setState` inside `useFrame` at 60 Hz.
  - Claim hardware Ray Tracing (`RT cores`) support in browsers; use SSR + Planar/Cubemap reflections + Soft Shadows transparently.
  - Break `fur-shell` exclusion of beast eyes, noses, and cosmetic accessories.

---

## Success Criteria

1. `@bb/web` renders all 12 rebuilt OSM Vietnam maps via **React + R3F + `WebGPURenderer` + TSL** (with automatic WebGL2 fallback) and 0 shader/console errors.
2. All 6 water maps render stylized transparent water revealing `SeabedDef` coral/rocks/bèo, with gentle refraction, depth shoreline foam, Worley caustics, shallow→deep color ramps, boat wakes, and soft shadows.
3. Day/Night sky, Sun & Moon, layered clouds, weather (rain/snow/Golden Bridge wind streaks/cloth/leaves/lightning), and TSL Post-processing (Bloom, Color Grading, SSR on High/Ultra) follow the 12-map atmosphere schedule across verified screenshots.
4. Animal fur (`fur-shell` excluding eyes/nose) and `bb-skin-v3` skins plus secondary views (Lobby/Lineup, Shop/Locker/Catalog previews) render cleanly under `NodeMaterial` on both WebGPU and WebGL2 fallback with zero visual regression and a clean `?renderer=legacy` rollback path until final verification.
5. `npm run typecheck`, `npm run build`, `tidewright-systems.test.ts`, and `verify-render-tsl.mts` pass with exit code `0` (`60 FPS` Medium target, `≤ 45` draw calls, `≤ 120k` triangles).

---

## Out of Scope (Deferred)

- **Hardware Ray Tracing (`VK_KHR_ray_tracing` / WebGPU Ray Tracing):** Deferred until browser WebGPU specifications standardize RT pipelines.
- **Migrating Kenney DOM menus & HUD into React components:** Deferred to V3 (V2 mounts R3F strictly for the 3D `#game` canvas to minimize UI regression risk).

---

## Resolved Decisions

1. **Quality Preset Defaults (SSR & Refraction):** Approved as specified — **`Medium`** runs depth shoreline foam + Worley caustics + gentle refraction + subtle bloom + soft shadows (60 FPS target), while **`High / Ultra`** additionally enable **SSR reflections** and rich layered clouds.
2. **Sandbox Cleanup:** The standalone water demo was removed after approval. Renderer verification runs against the production build of `@bb/web`.

## G02 — Sương theo khoảng cách, độ cao và thời tiết

- Mật độ nền theo preset của map. Trên renderer Node, giữ khoảng nhìn rõ gần camera, giảm sương theo độ cao và thêm sắc ấm nhẹ khi nhìn gần hướng mặt trời. Sương nền trong nhà bằng 0.
- Sương do gameplay có mật độ và thời gian chuyển riêng. Sương dày khi hiệu ứng bật và trở về mật độ nền khi hiệu ứng kết thúc.
- Hạt thời tiết dùng billboard có alpha mềm, mảnh hơn cho mưa và gió, giảm alpha khi quá gần hoặc quá xa camera. Các hạt giữ kiểm tra chiều sâu của cảnh.
- Xác minh cùng góc nhìn trước và sau ở map nước, map tuyết, trời đêm, trong nhà và pha bật/tắt sương gameplay. Ghi draw calls, số tam giác và lỗi shader.

## G03 — Điều khiển và vật liệu sàn

- Desktop nhận phím di chuyển và nhảy, nút camera yêu cầu pointer lock khi người chơi bấm. Cảm ứng nhận joystick và nút hành động, xóa trạng thái giữ khi người chơi nhả hoặc chuyển màn.
- Cài đặt, cửa sổ Creator và màn chọn Lõi tạm dừng nhận lệnh điều khiển. Chỉ bật lại khi màn cản đã đóng và người chơi còn trong trận. Đường Back trong ứng dụng dùng cùng thao tác đóng cài đặt. Bàn phím và cảm ứng tiếp tục khi Gamepad API bị WebView từ chối.
- Sàn dùng vật liệu Node với hoa văn theo tọa độ thế giới và theo loại bề mặt. Vật liệu nhận ánh sáng, sương và độ ẩm. Renderer Legacy giữ đường GLSL riêng. Dữ liệu collider và địa hình tiếp tục dùng chung với server.
- Kiểm tra bằng các thao tác nhập liệu thật trên trình duyệt với server cục bộ. Lưu ảnh và mẫu draw calls, tam giác cùng lỗi runtime/shader cho các cảnh đối chứng.
