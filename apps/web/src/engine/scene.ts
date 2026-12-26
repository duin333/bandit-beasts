import { PRACTICE_MAP } from "@bb/shared";
import { addPracticeRack, loadPracticeRack } from "./practice";
// Render Three.js: map greybox, thú dựng từ khối cơ bản (toon + viền inverted hull), xu, két, nội suy snapshot.
import { plumeGeometry, sparkGeometry, sweepGeometry } from "./combat-fx";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ANIMAL_SKILLS, FRAMES, emoteFrames, type EquippedLootVisual, type FrameId, type FxSlots, ANIMALS, MAPS, isVietnamMap, showsSellVaults, type GameModeId, moverPos, sweeperPos, sweeperDir, type BoxDef, type MoverDef, type PropDef, type SweeperDef, type EmoteId, OBJECTIVE, SKINS, groundY, type MapDef, type TreasureEvent, type TreasureSnap, type SkinId, TEAM_COLORS, type AnimalId, type Fx, type Hazard, type MechanicSnapshot, type PlayerSnap, type Snapshot, type EventId, type WeaponKind } from "@bb/shared";
import { Vfx } from "./vfx";
import { eliminationCameraTarget } from "./elimination-camera";
import { AmbientLifeSystem } from "./ambient-life";
import {batchMovingActors} from './moving-batch';
import { buildSceneryAndSeabed, SEABED_EXTRA_ASSETS } from "./scenery-layers";
import { drawCosmeticFx } from "./cosmetic-vfx";
import { sfx, updateSoundscape, stopSoundscape, triggerMechanicAudio, triggerThunderAudio } from "./audio";
import { MechanicCueTracker } from './mechanic-cues';
import {BoatAudioTracker} from './boat-audio';
import { makeFrost } from './survival-fx';
import {MechanicsVisuals} from './mechanics-visuals';
import {ObjectiveCueTracker} from './objective-cues';
import {constrainIndoorCamera,indoorRayLimit} from './indoor-camera';
import {addIndoorFixtures} from './indoor-lighting';
import {LineupStage} from './lineup-stage';
import type { VaultStage } from './vault-stage';
import type {LobbyPlayer} from '@bb/shared';
import { groundMaterial, groundTime, groundWetness, type GroundStyle } from "./groundmat";
import { clipsReady, sampleClip, blendPose, newPose, clipDuration, type ClipName, type ClipPose } from "./clips";
import { Ragdoll, initRagdoll, ragdollReady, ragdollSlotsFree, stepRagdolls } from "./ragdoll";
import { DEFAULT_MENU, PART_KEYS, partPivot, type MenuData, type MenuItem, type PartKey } from "../editors/menudata";
import { animalParts, heads, props, loadSky, mapModels, loadMapModels, loadChaosModel } from "./assets";
import { isMobilePlatform, onSettings, settings, SHADOW_SIZE, TEAM_SYMBOLS } from "../state/settings";
import { haptic } from "../services/mobile";
import { tr } from "../i18n/i18n";
import { addRim, Ambient, PostFx, rimU } from "./fx";
import { ArenaEnvironment, environmentTier, environmentWeather, usesAtmosphere } from "./environment";
import { ArenaWater } from "./water";
import { createWaterTSLMaterial, type RenderQualityTier, type WakeBoatInput, type WaterTSLController } from "../r3f/WaterTSL";
import { createSkyWeatherTSL, MAP_ATMOSPHERE_SCHEDULE, type SkyWeatherController } from "../r3f/SkyWeatherTSL";
import { installAtmosphericFog } from "../r3f/AtmosphericFog";
import { createPostFxTSL, type PostFxTSLController } from "../r3f/PostFxTSL";
import { setTSLFurEnabled } from "./fur-shell";
import { setSkinTimeTSL } from "../r3f/AnimalFurTSL";
import { isRoamingBoatAsset, RoamingBoatSim } from "./boats";
import { mapWaveScale } from "./waves";
import { applyDazeRigPose, finishRigPose, hasModel, instantiate, playAnim, playClip, playSpeciesAttack, type ModelInstance } from "./models";
import { createDazeAnimState, stepDazeAnim } from "./daze-anim";
import { ANIMAL_ATTACK } from "@bb/shared";
import { ARM, HEAD_Y } from "./rigconst";
import { HIT_STOP_MS, SlowMotionClock, smoothDamp, type DampedValue } from "./game-feel";
import { ChaosVisuals, chaosPlaceholder } from "./chaos-visuals";
import { makeChaosVisual } from "./scene-kit";
import { disposeAnimalView } from './scene-kit';

import { AnimalView, BUB_W, COIN_GEO, COIN_MAT, GOLD, GRAD, GRAD_SOFT, GROUND, INTERP_DELAY, OUTLINE, Spring, TreasureView, WOOD, _UP, _eh, _ep, _moonDir, _qa, _qb, _qi, _qj, _qk, _qp, _stageBg, _v1, _v2, _v3, _v4, _v5, _v6, _v7, _v8, _vPv, animateEquippedLoot, applyMenuXf, disposeTree, headMaterial, lum, makeAnimal, makeLabel, makeMenuObject, makePlane, makeTreasure, matSig, mergeStatic, partMaterial, showMatchWeapon, skinTimeU, stepSpring, syncEquippedLoot, toon, toonGradient, withOutline, BUB_H } from "./scene-kit";
export { applyMenuXf, makeMenuObject, makeAnimal, mergeStatic, toon } from "./scene-kit";
const COINS_PER_BATCH = 700;

export class GameScene {
  podium: import("./podium-stage").PodiumStage | null = null;
  private lobbyStage:LineupStage|null=null;
  loadingStage: VaultStage | null = null;
  setLobbyPlayers(players:readonly LobbyPlayer[]|null,myId='',bots=false){
    if(!players){this.lobbyStage?.dispose();this.lobbyStage=null;return;}
    this.lobbyStage??=new LineupStage();void this.lobbyStage.sync(players,myId,bots);
  }
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(65, 1, 0.1, 400);
  camYaw = 0;
  camPitch = 0.35;
  private camYawCur = 0;
  private camPitchCur = 0.35;
  private camZoomCur = 1;
  private animals = new Map<string, AnimalView>();
  /** Keep each instance matrix buffer below the 64 KiB WebGPU uniform binding limit. */
  private coinInst = (() => {
    const make = (material: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(COIN_GEO, material, COINS_PER_BATCH);
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      return mesh;
    };
    return Array.from({ length: 2 }, () => ({ body: make(COIN_MAT), hull: make(OUTLINE) }));
  })();
  private coinDummy = new THREE.Object3D();
  private vaults: THREE.Mesh[] = [];
  private hazards = new Map<number, THREE.Object3D>();
  private collapsible: THREE.Mesh[] = [];
  private zoneLine: THREE.LineLoop;
  myTeam = 0;
  spectateIdx = 0;
  xray = false; // S07 Giác Quan Thú
  private snaps: { at: number; s: Snapshot }[] = [];
  private water: THREE.Mesh | null = null;
  private waterH: ArenaWater | null = null;
  private waterTSL: WaterTSLController | null = null;
  private skyTSL: SkyWeatherController | null = null;
  private atmosphereFog?: ReturnType<typeof installAtmosphericFog>;
  private readonly fogTint = new THREE.Color();
  private readonly fogPalette = new THREE.Color();
  private postTSL: PostFxTSLController | null = null;
  private waterRefractionActive = false;
  private prevBoatWakePos = new Map<number, [number, number]>();
  private boatSim: RoamingBoatSim | null = null;
  private boatNodes: THREE.Object3D[] = [];
  private lastFrameTime = 0;
  private readonly environment: ArenaEnvironment;
  private environmentTime = 0;
  reviewClock?: number;
  private waterColor = "#3a8fd0";
  /** Dựng/đổi mặt biển theo chất lượng nước trong Cài đặt */
  private get mapNight() { return this.night || this.mapDef.sky === "night"; }
  private get waterTier() {
    return settings.thermal || settings.water === "simple" ? 0
      : settings.water === "standard" ? 1 : Math.max(2, environmentTier(settings));
  }

  private get qualityTierName(): RenderQualityTier {
    if (settings.thermal || settings.quality === "low") return "low";
    if (settings.quality === "high") return "high";
    if (settings.quality === "ultra") return "ultra";
    return "medium";
  }

  private get isWebGPUBackend(): boolean {
    return Boolean((this.renderer as unknown as { backend?: { isWebGPUBackend?: boolean } } | null)?.backend?.isWebGPUBackend);
  }

  private buildWater() {
    this.waterH?.dispose();
    this.waterTSL?.dispose();
    this.waterTSL = null;
    this.waterRefractionActive = false;
    if (this.water) { this.mapGroup.remove(this.water); this.water.geometry.dispose(); (this.water.material as THREE.Material).dispose(); this.water = null; this.waterH = null; }
    if (this.mapDef.below !== "water" || !this.waterColor) return;
    if (this.externalRenderer) {
      const segs = this.waterTier === 0 ? 64 : 128;
      const geo = new THREE.PlaneGeometry(360, 360, segs, segs);
      geo.rotateX(-Math.PI / 2);
      const qs = typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
      const forceNoRefraction = qs?.get("refraction") === "off";
      const isWebGPU = Boolean((this.renderer as unknown as { backend?: { isWebGPUBackend?: boolean } } | null)?.backend?.isWebGPUBackend);
      const enableRefraction = !forceNoRefraction && this.waterTier >= 1 && isWebGPU;
      this.waterTSL = createWaterTSLMaterial({ baseColor: this.waterColor, enableRefraction, tier: this.waterTier });
      this.waterRefractionActive = enableRefraction;
      this.water = new THREE.Mesh(geo, this.waterTSL.material as unknown as THREE.Material);
      const authoredTide = this.mapDef.mechanics?.find((m) => m.kind === "tide_submerge");
      this.water.position.y = this.tideWaterY ?? (authoredTide ? authoredTide.baseY : -3);
      this.water.renderOrder = 2;
      this.mapGroup.add(this.water);
      (window as unknown as Record<string, unknown>).__BB_WATER_INFO__ = {
        mode: "tsl",
        mapId: this.mapDef.id,
        enableRefraction,
        isWebGPU,
        waterY: this.water.position.y,
        wakeCap: 8,
      };
      return;
    }
    this.waterH = new ArenaWater(this.waterColor, this.waterTier);
    this.water = this.waterH.mesh;
    this.water.position.y = -3;
    this.mapGroup.add(this.water);
  }
  private post: PostFx | null = null;
  private ambient: Ambient | null = null;
  private ambientLife = new AmbientLifeSystem();
  private dynamicMapBatches: THREE.SkinnedMesh[] = [];
  private groundMaterials = new Map<string, THREE.Material>();
  private lastWaterQ = -1;
  /** Render 1 khung: qua hậu kỳ (bloom/chỉnh màu) nếu bật, ngược lại vẽ thẳng. Cập nhật bụi/nước. */
  private renderFrame(time = performance.now() / 1000) {
    skinTimeU.value = time;
    setSkinTimeTSL(time);
    this.ambientLife.update(time, (this.tideWaterY ?? this.initialWaterY) - this.initialWaterY);
    for (const batch of this.dynamicMapBatches) batch.userData.updateMovingBatch();
    const dt = Math.min(0.05, Math.max(0.001, this.lastFrameTime ? time - this.lastFrameTime : 0.016));
    this.lastFrameTime = time;
    const outdoor = this.mapGroup.visible;
    const sky = outdoor && usesAtmosphere(this.mapDef);
    const tier = environmentTier(settings);
    const skyTier = settings.dynamicRes && this.curPR + 0.01 < this.basePR * 0.78 ? Math.min(tier, 1) : tier;
    const weather = environmentWeather(this.mapDef, false, this.activeEvents.has("ice_floor"));
    const clock = this.reviewClock ?? this.environmentTime;
    const windMul = weather.snow ? 0.72 : 0.35 + weather.amount * 0.65;
    const windX = 0.85 * windMul;
    const windZ = 0.35 * windMul;
    const dawn = this.mapDef.sky === "morning" ? 0.25 + 0.25 * Math.sin(clock * 0.04) : 0;
    const stormFx = this.environment.stepWeather(dt, weather.amount, weather.snow, settings.reduceMotion, Math.max(0, dawn), windX, windZ);
    if (outdoor && stormFx.justFlashed) triggerThunderAudio(stormFx.thunderDelay, Math.min(1, stormFx.flash));
    groundWetness.value = outdoor && !weather.snow && tier > 0 ? weather.amount : 0;
    if (sky) this.sun.position.copy(this.sun.target.position).addScaledVector(this.environment.direction, 64);
    this.updateAtmosphericFog(outdoor, weather.amount);
    if (!this.externalRenderer) {
      this.environment.draw(this.renderer, this.camera, skyTier, clock, sky, weather, settings.reduceMotion, windX, windZ);
    }
    if (this.post) {
      if (sky && tier >= 2 && !settings.reduceMotion) {
        _v1.copy(this.camera.position).addScaledVector(this.environment.direction, 120).project(this.camera);
        const inFront = _v1.z < 1;
        const sx = _v1.x * 0.5 + 0.5, sy = _v1.y * 0.5 + 0.5;
        const sunFacing = inFront ? Math.max(0, 1 - Math.hypot(sx - 0.5, sy - 0.5) * 0.7) : 0;
        const godRay = this.mapNight ? 0 : (tier === 3 ? 0.65 : 0.42) * sunFacing * (0.6 + weather.amount * 0.6);
        const atmosAmt = weather.amount > 0 ? (weather.snow ? 0.18 : 0.14) * weather.amount : 0.03;
        this.post.setAtmos(sx, sy, godRay, this.environment.light, this.environment.horizon, atmosAmt);
      } else {
        this.post.setAtmos(0.5, 0.85, 0, this.environment.light, this.environment.horizon, 0);
      }
    }
    if (this.boatSim && outdoor) {
      const wY = this.water?.position.y ?? -1.6;
      const wAmp = this.waterH?.amplitude ?? (0.18 * mapWaveScale(this.mapDef.id));
      this.boatSim.step(dt, clock, wY, wAmp, windX, windZ);
      for (let i = 0; i < this.boatSim.boats.length; i++) {
        const b = this.boatSim.boats[i];
        const node = this.boatNodes[i];
        if (!node) continue;
        node.position.set(b.x, b.y, b.z);
        node.rotation.order = "YXZ";
        node.rotation.set(b.pitch, b.heading + b.modelYawOffset, b.roll);
      }
    }
    let tslSkyOut: { sunsetRatio: number; nightRatio: number; sunDir: THREE.Vector3; lightningFlash: number; wetness: number } | null = null;
    if (this.externalRenderer && this.skyTSL) {
      this.skyTSL.group.visible = outdoor;
      if (outdoor) {
        const windState = this.arenaStates.find((s) => s.kind === "wind_gust" && (s.phase === "warning" || s.phase === "active"));
        const iceState = this.arenaStates.find((s) => s.kind === "ice_cycle" && (s.phase === "warning" || s.phase === "active"));
        const windDef = this.mapDef.mechanics?.find((m) => m.kind === "wind_gust");
        tslSkyOut = this.skyTSL.update(clock, dt, this.camera.position, {
          windActive: Boolean(windState),
          windDirX: windDef?.kind === "wind_gust" ? windDef.dir[0] : undefined,
          windDirZ: windDef?.kind === "wind_gust" ? windDef.dir[1] : undefined,
          iceActive: Boolean(iceState),
          nightOverride: this.night,
        });
        this.sun.position.copy(this.sun.target.position).addScaledVector(tslSkyOut.sunDir, 64);
        if (tslSkyOut.wetness > 0) groundWetness.value = Math.max(groundWetness.value, tslSkyOut.wetness);
      }
    }
    if (this.waterTSL && outdoor && this.externalRenderer) {
      const wakeBoats: WakeBoatInput[] = [];
      if (this.boatSim) {
        for (const b of this.boatSim.boats) {
          wakeBoats.push({ x: b.x, z: b.z, heading: b.heading, speed: b.speed });
        }
      }
      for (const b of this.ambientLife.getBoatWakes()) {
        wakeBoats.push(b);
      }
      for (const [mi, pos] of this.boatPosByMover) {
        const prev = this.prevBoatWakePos.get(mi);
        const vx = prev ? (pos[0] - prev[0]) / dt : 0;
        const vz = prev ? (pos[2] - prev[1]) / dt : 0;
        this.prevBoatWakePos.set(mi, [pos[0], pos[2]]);
        wakeBoats.push({ x: pos[0], z: pos[2], vx, vz });
      }
      this.waterTSL.setBoats(wakeBoats);
      const sunsetRatio = tslSkyOut ? tslSkyOut.sunsetRatio : (this.mapDef.sky === "morning" ? 0.65 : 0);
      const nightRatio = tslSkyOut ? tslSkyOut.nightRatio : (this.mapNight ? 1.0 : 0);
      const sunDir = tslSkyOut ? tslSkyOut.sunDir : this.environment.direction;
      this.waterTSL.update(clock, 0.18 * mapWaveScale(this.mapDef.id), sunsetRatio, nightRatio, sunDir);
      const wi = (window as unknown as Record<string, Record<string, unknown>>).__BB_WATER_INFO__;
      if (wi && this.water) {
        wi.waterY = this.water.position.y;
        wi.wakeCount = Math.min(8, wakeBoats.length);
      }
    }
    if (this.waterH && outdoor && !this.externalRenderer) {
      this.waterH.setBoats(this.boatSim ? this.boatSim.getWakeInputs() : []);
      this.waterH.update(clock, (this.scene.fog as THREE.FogExp2).color, this.sun.color, this.environment.direction, this.mapNight,
        weather.snow ? 0 : weather.amount, false,
        mapWaveScale(this.mapDef.id), stormFx.flash);
      this.waterH.capture(this.renderer, this.scene, this.camera);
    }
    const nearBoat = this.boatSim ? this.boatSim.nearestBoat(this.camera.position.x, this.camera.position.z) : { dist: Infinity, speed: 0 };
    updateSoundscape({
      mapId: this.mapDef.id,
      hasWater: this.mapDef.below === "water",
      night: this.mapNight,
      rain: weather.amount,
      snow: weather.snow,
      windStrength: Math.hypot(windX, windZ),
      storm: weather.snow ? 0.25 : weather.amount,
      dawn: Math.max(0, dawn),
      boatDist: nearBoat.dist,
      boatSpeed: nearBoat.speed,
      inMatch: outdoor && this.reviewClock === undefined,
    });
    if (this.ambient) {
      this.ambient.visible = settings.ambient && !settings.reduceMotion && !(outdoor && weather.amount > 0);
      if (this.ambient.visible) this.ambient.update(time, this.camera.position, this.mapNight);
    }
    if (!this.renderer) return;
    if (this.externalRenderer) {
      // C03 bridge: replace any legacy raw-GLSL ShaderMaterial (before C06-C11 TSL ports) with WebGPURenderer-compatible materials
      this.scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.material) return;
        const swap = (mat: THREE.Material): THREE.Material => {
          if ((mat as THREE.ShaderMaterial).isShaderMaterial && !(mat as { isNodeMaterial?: boolean }).isNodeMaterial) {
            const u = (mat as THREE.ShaderMaterial).uniforms ?? {};
            const col = (u.uColor?.value ?? u.color?.value ?? u.uShallow?.value ?? "#4a90b8") as THREE.ColorRepresentation;
            if ((obj as THREE.Points).isPoints) {
              return new THREE.PointsMaterial({ color: col, size: 0.25, transparent: true, opacity: 0.65, depthWrite: false });
            }
            if (mat.colorWrite === false) {
              return new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: mat.side });
            }
            return new THREE.MeshBasicMaterial({ color: col, transparent: mat.transparent, opacity: mat.transparent ? 0.72 : 1, side: mat.side, depthWrite: mat.depthWrite, colorWrite: mat.colorWrite });
          }
          return mat;
        };
        m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material);
      });
      if (this.postTSL) {
        this.postTSL.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      (window as unknown as Record<string, unknown>).__BB_TSL_STATE__ = {
        mapId: this.mapDef?.id,
        skyPreset: this.skyTSL?.preset.label ?? null,
        sunsetRatio: tslSkyOut?.sunsetRatio ?? this.skyTSL?.preset.sunsetRatio ?? 0,
        nightRatio: tslSkyOut?.nightRatio ?? this.skyTSL?.preset.nightRatio ?? 0,
        sunDir: tslSkyOut ? [tslSkyOut.sunDir.x, tslSkyOut.sunDir.y, tslSkyOut.sunDir.z] : null,
        postFx: this.postTSL
          ? { tier: this.postTSL.tier, bloom: this.postTSL.bloomActive, ssr: this.postTSL.ssrActive, grading: this.postTSL.gradingActive }
          : null,
      };
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext, tm = this.timer;
    // đo GPU bằng EXT_disjoint_timer_query khi trình duyệt cho phép; kết quả của khung trước đọc ở khung sau (không chặn)
    if (tm && this.gpuQ) { if (gl.getQueryParameter(this.gpuQ, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(tm.GPU_DISJOINT_EXT)) { this.gpuMs += ((gl.getQueryParameter(this.gpuQ, gl.QUERY_RESULT) as number) / 1e6 - this.gpuMs) * 0.1; gl.deleteQuery(this.gpuQ); this.gpuQ = null; } }
    const startQ = tm && !this.gpuQ ? gl.createQuery() : null;
    if (startQ) gl.beginQuery(tm!.TIME_ELAPSED_EXT, startQ);
    const p0 = performance.now();
    if (this.post && this.post.active) this.post.render(); else this.renderer.render(this.scene, this.camera);
    this.postMs += (performance.now() - p0 - this.postMs) * 0.1;
    if (startQ) { gl.endQuery(tm!.TIME_ELAPSED_EXT); this.gpuQ = startQ; }
  }
  private mapGroup = new THREE.Group();
  // R9: tái dùng cấu trúc tạm mỗi frame (tránh rác GC)
  private _seenN = new Set<number>(); private _seenS = new Set<string>(); private _prevMap = new Map<string, PlayerSnap>();
  private camFocus = new THREE.Vector3(); private camInit = false;
  private camSpring: [DampedValue, DampedValue, DampedValue] = [{ x: 0, v: 0 }, { x: 0, v: 0 }, { x: 0, v: 0 }];
  /** hệ số zoom camera (cuộn chuột / chụm 2 ngón), 0.45..1.5 */
  camZoom = 1;
  private camLen = 7.5; // khoảng cách camera hiện tại (đã tính vật chắn, kéo vào nhanh – nới ra chậm)
  private camBoxes: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }[] = [];
  private _mbTmp = new THREE.Vector3();
  private mbYaw = 0; private mbPitch = 0; private mbPos = new THREE.Vector3(); private mbInit = false; private mbDir = new THREE.Vector2(); private mbZoom = 0;
  /** Motion blur nhẹ: mờ theo hướng xoay camera + mờ tia khi chạy tới; làm mượt để không nhấp nháy. Tắt trong Cài đặt. */
  private updateMotionBlur(dt: number) {
    const on = settings.motionBlur && !settings.reduceMotion && dt > 0;
    if (!on) { this.mbInit = false; this.mbDir.set(0, 0); this.mbZoom = 0; this.post?.setMotion(false, 0, 0, 0); return; }
    const fwd = _v4.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    if (!this.mbInit) { this.mbInit = true; this.mbYaw = this.camYaw; this.mbPitch = this.camPitch; this.mbPos.copy(this.camera.position); }
    let dy = this.camYaw - this.mbYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const dp = this.camPitch - this.mbPitch;
    const vf = (this._mbTmp.copy(this.camera.position).sub(this.mbPos).dot(fwd)) / dt;
    this.mbYaw = this.camYaw; this.mbPitch = this.camPitch; this.mbPos.copy(this.camera.position);
    const fovV = THREE.MathUtils.degToRad(this.camera.fov), asp = this.camera.aspect || 1.6, shutter = 1 / 70;
    const amt = THREE.MathUtils.clamp(settings.motionBlurAmt ?? 0.35, 0.05, 1), cap = 0.02 * amt;
    const tx = THREE.MathUtils.clamp((dy / dt) * shutter / (fovV * asp) * amt, -cap, cap);
    const ty = THREE.MathUtils.clamp((dp / dt) * shutter / fovV * amt, -cap, cap);
    const tz = THREE.MathUtils.clamp(vf * 0.001 * amt, -cap, cap);
    const k = 1 - Math.exp(-dt * 18);
    this.mbDir.x += (tx - this.mbDir.x) * k; this.mbDir.y += (ty - this.mbDir.y) * k; this.mbZoom += (tz - this.mbZoom) * k;
    this.post?.setMotion(true, this.mbDir.x, this.mbDir.y, this.mbZoom);
  }
  mapDef: MapDef = MAPS.harbor_sunset;
  private fogEvent = false;
  private fogEventDensity = 0;
  private fogUpdatedAt = 0;
  private activeEvents = new Set<EventId>();
  private evFxT = 0;
  private camFovAdd = 0;
  bigHead = false;
  vfx: Vfx;
  private chaosVisuals: ChaosVisuals;
  myId = "";
  /** vị trí dự đoán của mình (client prediction), null = dùng nội suy server */
  override: (() => { pos: [number, number, number]; yaw: number } | null) | null = null;
  latest: Snapshot | null = null;

  externalRenderer = false;
  private resizeHandler = () => this.resize();

  constructor(canvas: HTMLCanvasElement, managedByR3f = false) {
    this.externalRenderer = managedByR3f;
    if (!managedByR3f) {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 1.5, powerPreference: "high-performance" });
      this.renderer.toneMapping = THREE.NoToneMapping;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, isMobilePlatform ? 1.25 : 2));
      this.renderer.info.autoReset = false;
      // Mất ngữ cảnh WebGL (đổi app trên điện thoại, GPU reset): dừng vẽ rồi tự hồi phục khi trình duyệt trả lại
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.ctxLost = true; document.dispatchEvent(new CustomEvent("bb:ctx", { detail: "lost" })); });
      canvas.addEventListener("webglcontextrestored", () => {
        this.ctxLost = false;
        this.renderer.shadowMap.needsUpdate = true; this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
        this.waterH?.invalidate(); this.resize(); this.mbInit = false; this.camInit = false;
        document.dispatchEvent(new CustomEvent("bb:ctx", { detail: "restored" }));
      });
      this.timer = this.renderer.getContext().getExtension("EXT_disjoint_timer_query_webgl2") as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = settings.shadowQ === "low" || isMobilePlatform ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    } else {
      this.renderer = null as unknown as THREE.WebGLRenderer;
      this.timer = null;
    }
    this.scene.background = new THREE.Color("#f6a46b");
    this.scene.fog = new THREE.FogExp2("#f6a46b", 0.0038);

    this.hemi = new THREE.HemisphereLight("#fff4e6", "#a69e94", 1.15);
    this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight("#fff2de", 2.3);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    const coarse = isMobilePlatform;
    const shadowRes = coarse ? 512 : 2048;
    sun.shadow.mapSize.set(shadowRes, shadowRes);
    sun.shadow.bias = 0;
    sun.shadow.normalBias = Math.min(0.08, (56 / shadowRes) * 2);
    // P2: khung bóng nhỏ đi theo nhân vật (độ phân giải trên mỗi mét cao gấp ~2 lần so với phủ cả map)
    Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 120 });
    sun.target.position.set(0, 0, 0);
    this.scene.add(sun, sun.target);
    this.sun = sun;
    const rim = new THREE.DirectionalLight("#dbe8ff", 0.7);
    rim.position.set(-25, 22, -30);
    rim.castShadow = false;
    this.scene.add(rim);
    this.rim = rim;
    this.basePR = Math.min(devicePixelRatio, coarse ? 1.25 : 2);
    this.curPR = this.basePR;

    this.environment = new ArenaEnvironment(this.scene);
    this.post = managedByR3f ? null : new PostFx(this.renderer, this.scene, this.camera);
    this.ambient = new Ambient(this.scene);
    this.applyQuality();
    onSettings(() => this.applyQuality());
    this.buildMap(MAPS.harbor_sunset);
    this.zoneLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector3(x, 0.06, z))), new THREE.LineBasicMaterial({ color: 0x33ccff }));
    this.zoneLine.visible = false;
    this.scene.add(this.zoneLine);
    this.vfx = new Vfx(this.scene, isMobilePlatform);
    this.chaosVisuals = new ChaosVisuals(this.scene, this.vfx);
    this.resize();
    addEventListener("resize", this.resizeHandler);
  }

  /** C03 — Attach R3F-managed WebGPURenderer / WebGL2 Node renderer to this GameScene (single GPU context). */
  attachExternalRenderer(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    if (!this.blastMeshes.size) this.prepareBlast();
    this.externalRenderer = true;
    this.atmosphereFog ??= installAtmosphericFog(this.scene);
    setTSLFurEnabled(true);
    this.vfx.enableTSL();
    this.renderer.shadowMap.enabled = true;
    this.skyTSL?.group.removeFromParent();
    this.skyTSL?.dispose();
    this.skyTSL = createSkyWeatherTSL(this.mapDef?.id ?? "ben_thanh_hall");
    this.scene.add(this.skyTSL.group);
    this.postTSL?.dispose();
    this.postTSL = createPostFxTSL(
      renderer as unknown as import("three/webgpu").WebGPURenderer,
      this.scene,
      this.camera,
      this.qualityTierName,
      this.isWebGPUBackend,
    );
    this.applyQuality();
    this.resize();
    if (this.mapDef?.below === "water" && this.waterColor) this.buildWater();
  }

  /** C03 — Adapter entry points preserved for R3F WorldScene. */
  applyMap(def: MapDef, mode?: GameModeId) { this.buildMap(def, mode); }
  dispose() {
    removeEventListener("resize", this.resizeHandler);
    this.updateSkillWaves(Infinity);
    for (const mesh of this.blastMeshes.values()) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.blastMeshes.clear();
    this.waterTSL?.dispose();
    this.waterTSL = null;
    this.skyTSL?.group.removeFromParent();
    this.skyTSL?.dispose();
    this.skyTSL = null;
    this.postTSL?.dispose();
    this.postTSL = null;
    if (!this.externalRenderer) this.renderer?.dispose?.();
  }

  /** Trang trí ngoài sàn (chỉ hình ảnh, không va chạm): tàu thuyền, phao, đá ngoài biển — Kenney Watercraft/Nature */
  /** Chuẩn bị 1 model: bóng đổ + đánh dấu vật liệu dùng chung (không dispose khi đổi map) */
  private prep(o: THREE.Object3D, shadow: boolean) {
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) {
        const isNightTrim = !Array.isArray(m.material) && m.material?.name?.startsWith("pf-night-");
        m.castShadow = shadow && !isNightTrim;
        m.receiveShadow = true;
        for (const x of Array.isArray(m.material) ? m.material : [m.material]) x.userData.shared = true;
      }
    });
    return o;
  }

  /** Model kéo giãn khít hộp (xoay quanh Y theo b.ry); với Polyfork `pf/` luôn giữ tỉ lệ đều không méo */
  private fitModel(key: string, size: [number, number, number], pos: [number, number, number], ry = 0, stretch = false): THREE.Object3D | null {
    const src = mapModels.get(key);
    if (!src) return null;
    const o = src.clone(true);
    const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const odd = Math.abs(Math.round(ry / (Math.PI / 2))) % 2 === 1;
    const tw = odd ? size[2] : size[0], td = odd ? size[0] : size[2];
    const inner = new THREE.Group();
    if (key.startsWith("pf/") && !stretch) {
      const k = Math.min(tw / (sz.x || 1), size[1] / (sz.y || 1), td / (sz.z || 1));
      o.scale.setScalar(k);
      o.position.set(-c.x * k, -bb.min.y * k - size[1] / 2, -c.z * k);
    } else {
      const sx = tw / (sz.x || 1), sy = size[1] / (sz.y || 1), sc = td / (sz.z || 1);
      o.scale.set(sx, sy, sc);
      o.position.set(-c.x * sx, -bb.min.y * sy - size[1] / 2, -c.z * sc);
    }
    inner.add(o);
    this.prep(inner, size[0] * size[2] > 4);
    const out = key.startsWith("pf/") ? mergeStatic(inner) : inner;
    out.position.set(pos[0], pos[1], pos[2]);
    out.rotation.y = ry;
    return out;
  }

  /** Model trang trí tự do: với `pf/` giữ nguyên origin_y và scale đều `s`; Kenney đặt đáy tại p[1] */
  private placeProp(pd: PropDef): THREE.Object3D | null {
    const src = mapModels.get(pd.a);
    if (!src) return null;
    const o = src.clone(true);
    // Static map props with rigged children (e.g. match-goal net SkinnedMesh) cannot be cloned with plain
    // Object3D.clone without snapping to world origin (0,0,0) in mergeStatic; bake them to static Meshes.
    const skinned: THREE.SkinnedMesh[] = [];
    o.traverse((c) => { if ((c as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(c as THREE.SkinnedMesh); });
    for (const sm of skinned) {
      const m = new THREE.Mesh(sm.geometry, sm.material);
      m.name = sm.name;
      m.position.copy(sm.position);
      m.quaternion.copy(sm.quaternion);
      m.scale.copy(sm.scale);
      m.castShadow = sm.castShadow;
      m.receiveShadow = sm.receiveShadow;
      sm.parent?.add(m);
      sm.parent?.remove(sm);
    }
    const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
    const isPf = pd.a.startsWith("pf/");
    const k = isPf ? (pd.s ?? 1) : (pd.h ? pd.h / (sz.y || 1) : (pd.s ?? 1));
    const g = new THREE.Group();
    o.scale.setScalar(k);
    o.position.set(0, isPf ? 0 : -bb.min.y * k, 0);
    g.add(o);
    g.position.set(...pd.p);
    g.rotation.y = pd.ry ?? 0;
    const shadow = isPf ? (k * sz.y > 0.7 && k * Math.max(sz.x, sz.z) > 0.5) : (k * Math.max(sz.x, sz.z) > 3);
    return this.prep(g, shadow);
  }

  private scrollers: { tex: THREE.Texture; dx: number; dz: number }[] = [];
  private pulsers: THREE.Mesh[] = [];
  private sweepViews: { def: SweeperDef; obj: THREE.Object3D }[] = [];
  private moverViews: { def: MoverDef; obj: THREE.Group }[] = [];
  private arenaBoxes = new Map<number, THREE.Object3D>();
  private arenaMarkers = new Map<string, THREE.Object3D[]>();
  private arenaStates: readonly MechanicSnapshot[] = [];
  private tideWaterY: number | null = null;
  private initialWaterY = -3;
  private boatPosByMover = new Map<number, [number, number, number]>();
  private mechanicCues = new MechanicCueTracker();
  private boatAudio=new BoatAudioTracker();
  private mechanicsVisuals:MechanicsVisuals|undefined;
  private objectiveCues=new ObjectiveCueTracker();
  private suppressNextCue = false;
  private leverViews: { stick: THREE.Object3D; shut: THREE.Object3D[]; open: THREE.Object3D[] }[] = [];
  private leverMaskV = 0;
  private foamHolders = new Set<string>();
  private gunMeshes: THREE.Object3D[] = [];
  private bulletMeshes: THREE.Mesh[] = [];
  private foamGeo = new THREE.SphereGeometry(0.16, 8, 6);
  private foamMat = new THREE.MeshBasicMaterial({ color: 0xfff6c2 });
  private arrowTex?: THREE.CanvasTexture;
  private arrows() {
    if (this.arrowTex) return this.arrowTex;
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "rgba(255,255,255,0.0)"; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = 14; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(30, 96); g.lineTo(64, 40); g.lineTo(98, 96); g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return (this.arrowTex = t);
  }
  private windRibbonTex?: THREE.CanvasTexture;
  /** Texture dải gió xoáy bay lên cho ống gió (lift zone) — có vệt khí xoáy trắng-xanh & mũi tên hướng lên */
  private windTex() {
    if (this.windRibbonTex) return this.windRibbonTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 256;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, 128, 256);
    // Dải luồng gió xoáy mềm mại kéo dài từ dưới lên trên
    const streaks = [
      [18, 240, 34, 40, 8, 0.72],
      [56, 250, 74, 24, 11, 0.85],
      [96, 220, 112, 60, 7, 0.65],
      [38, 175, 50, 95, 5, 0.55],
      [82, 160, 94, 70, 6, 0.55],
    ] as const;
    for (const [x0, y0, x1, y1, w, al] of streaks) {
      const grad = g.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, "rgba(186,230,253,0)");
      grad.addColorStop(0.35, `rgba(224,242,254,${al})`);
      grad.addColorStop(0.75, `rgba(255,255,255,${al})`);
      grad.addColorStop(1, "rgba(186,230,253,0)");
      g.strokeStyle = grad;
      g.lineWidth = w;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x0, y0);
      g.bezierCurveTo(x0 + 18, (y0 + y1) * 0.65, x1 - 16, (y0 + y1) * 0.35, x1, y1);
      g.stroke();
    }
    // Mũi tên gió mảnh chỉ hướng đẩy lên
    g.strokeStyle = "rgba(255,255,255,0.6)";
    g.lineWidth = 4;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const [cx, cy] of [[64, 150], [28, 70], [100, 195]]) {
      g.beginPath(); g.moveTo(cx - 10, cy + 8); g.lineTo(cx, cy - 6); g.lineTo(cx + 10, cy + 8); g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return (this.windRibbonTex = t);
  }

  /** Dựng (lại) bản đồ theo MapDef: dùng chung data với server */
  gameMode?: GameModeId;
  get ambientAssetsReady() { return this.ambientLife.ready; }
  private staticMapAssetsReady: Promise<void> = Promise.resolve();
  get mapAssetsReady() { return Promise.all([this.staticMapAssetsReady, this.ambientLife.ready]); }
  get missingAmbientAssets() { return this.ambientLife.missingAssets; }
  get showSellVaults() { return this.mapDef.id !== PRACTICE_MAP.id && showsSellVaults(this.mapDef, this.gameMode); }

  private updatePracticeRack?: ReturnType<typeof addPracticeRack>;

  buildMap(def: MapDef, gameMode?: GameModeId) {
    this.updatePracticeRack = undefined;
    this.objectiveCues.reset();
    this.mechanicCues.reset(); this.suppressNextCue = false; stopSoundscape();
    this.mapDef = def;
    this.gameMode = gameMode;
    if (this.renderer && !this.blastMeshes.size) this.prepareBlast();
    // vật chắn tĩnh cho camera (bỏ ghost / hộp thấp dưới 0.6m không đáng kể)
    this.camBoxes = def.boxes.filter((b) => !b.ghost && (b.size[1] > 0.6 || b.terrain)).map((b) => ({
      x0: b.pos[0] - b.size[0] / 2, x1: b.pos[0] + b.size[0] / 2, y0: b.pos[1] - b.size[1] / 2, y1: b.pos[1] + b.size[1] / 2, z0: b.pos[2] - b.size[2] / 2, z1: b.pos[2] + b.size[2] / 2,
    }));
    this.waterH?.dispose();
    this.waterTSL?.dispose();
    this.waterTSL = null;
    this.prevBoatWakePos.clear();
    this.scene.remove(this.mapGroup);
    this.ambientLife.group.removeFromParent(); // Ambient owner releases its per-map batches once.
    disposeTree(this.mapGroup);
    for (const material of this.groundMaterials.values()) material.dispose();
    this.groundMaterials.clear();
    this.dynamicMapBatches=[];
    this.mapGroup = new THREE.Group();
    this.scene.add(this.mapGroup);
    this.vaults = [];
    this.collapsible = [];
    this.scrollers = [];
    this.pulsers = [];
    this.sweepViews = [];
    this.moverViews = [];
    this.arenaStates = [];this.boatAudio.reset();
    this.arenaBoxes.clear();
    this.arenaMarkers.clear();
    this.boatSim = null;
    this.tideWaterY = null;
    this.initialWaterY = def.survival?.hazard === 'water'
      ? def.survival.levels[0]
      : def.mechanics?.find(m => m.kind === 'tide_submerge')?.baseY ?? -3;
    this.boatNodes = [];
    this.leverViews = [];
    this.leverMaskV = 0;
    this.water = null; this.waterH = null;
    const g = this.mapGroup;
    this.ambientLife.loadForMap(def.id);
    g.add(this.ambientLife.group);
    this.scene.background = new THREE.Color(def.theme.sky);
    (this.scene.fog as THREE.FogExp2).color.set(def.theme.fog);
    if (this.externalRenderer && this.skyTSL) {
      const atm = this.skyTSL.setMap(def.id);
      this.sun.color.set(atm.sunColor);
      this.sun.intensity = atm.sunIntensity;
      this.hemi.color.set(atm.hemiSky);
      this.hemi.groundColor.set(atm.hemiGround);
      this.hemi.intensity = atm.hemiIntensity;
    }
    if (!usesAtmosphere(def) && def.sky !== "none") void loadSky(def.sky).then((t) => { if (t && this.mapDef === def && !this.night && this.mapGroup.visible) this.scene.background = t; });
    if (def.below === "water" && def.theme.water) {
      this.waterColor = def.theme.water; this.lastWaterQ = this.waterTier; this.buildWater();
    } else if (def.below === "clouds" && !usesAtmosphere(def)) {
      const cloudM = toon("#ffffff");
      const geos: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 90; i++) {
        const cg = new THREE.SphereGeometry(3 + Math.random() * 5, 10, 8);
        const a = Math.random() * Math.PI * 2, r = 10 + Math.random() * 110;
        cg.scale(1, 0.5, 1);
        cg.translate(Math.cos(a) * r, -14 - Math.random() * 6, Math.sin(a) * r);
        geos.push(cg);
      }
      const merged = mergeGeometries(geos, false);
      geos.forEach((cg) => cg.dispose());
      if (merged) g.add(new THREE.Mesh(merged, cloudM));
    } else if (def.below !== "clouds") {
      // "void" / "floor": mặt phẳng tối rất xa bên dưới để không thấy hố đen vô tận
      const f = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: def.theme.water ?? def.theme.fog }));
      f.rotation.x = -Math.PI / 2; f.position.y = def.below === "floor" ? -6.5 : -30;
      g.add(f);
    }
    const crateGlb = props.get("crate");
    const plain: THREE.Mesh[] = [];
    const outlineGeos: THREE.BufferGeometry[] = [];
    const stairGroup = new THREE.Group();
    const structureMaterials = new Map<string, THREE.Material>();
    const vietnam = isVietnamMap(def.id);
    const breakIndices = new Set(def.mechanics?.flatMap(m => m.kind === "break_floor" ? m.boxIndices : []));
    def.boxes.forEach((b, i) => {
      if (b.hidden) return;
      if (b.kind === "crate" && crateGlb && !b.m) {
        const c = crateGlb.clone(true);
        const bb = new THREE.Box3().setFromObject(c), sz = bb.getSize(new THREE.Vector3());
        c.scale.set(b.size[0] / sz.x, b.size[1] / sz.y, b.size[2] / sz.z);
        c.position.set(b.pos[0], b.pos[1] - b.size[1] / 2 - (bb.min.y * b.size[1]) / sz.y, b.pos[2]);
        this.prep(c, true);
        g.add(c);
        return;
      }
      if (b.glass) {
        const glass = new THREE.Mesh(new THREE.BoxGeometry(...b.size),
          new THREE.MeshStandardMaterial({ color: "#8dd5ed", transparent: true, opacity: 0.22, depthWrite: false }));
        glass.position.set(...b.pos);
        if(breakIndices.has(i))this.arenaBoxes.set(i,glass);
        g.add(glass);
        return;
      }
      const col = b.c ?? def.theme.colors[b.kind] ?? "#999999";
      const mapGround = GROUND[def.id];
      let gs: GroundStyle | undefined;
      if (b.kind === "bridge") gs = def.id === "golden_bridge" ? mapGround : "planks";
      if (b.kind === "dock") gs = def.id === "cam_ranh_sub" ? mapGround : lum(col) < 0.12 ? "asphalt" : "planks";
      if (b.kind === "floor" || b.kind === "island") gs = vietnam ? mapGround : lum(col) < 0.12 ? "asphalt" : mapGround;
      let mat: THREE.Material;
      if (gs) {
        const gKey = `${gs}|${col}`;
        let cached = this.groundMaterials.get(gKey);
        if (!cached) {
          cached = groundMaterial(col, gs, GRAD, this.externalRenderer);
          cached.name = `bb-g-${gKey}`;
          this.groundMaterials.set(gKey, cached);
        }
        mat = cached;
      } else {
        mat = structureMaterials.get(col) ?? toon(col);
        if (vietnam && !b.m && !breakIndices.has(i)) structureMaterials.set(col, mat);
      }
      mat.userData.shared = !!gs || b.kind === "stair" || (!b.m && (b.kind === "dock" || b.kind === "floor" || b.kind === "island"));
      const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), mat);
      m.position.set(...b.pos);
      m.castShadow = b.kind !== "dock" && b.kind !== "floor" && b.kind !== "island";
      m.receiveShadow = true;
      m.userData.box = i;
      if (!b.m && !breakIndices.has(i) && (b.kind === "stair" || b.kind === "dock" || b.kind === "floor" || b.kind === "island")) {
        stairGroup.add(m);
        return;
      }
      if (vietnam && !b.m && !breakIndices.has(i)) {
        stairGroup.add(m);
        return;
      }
      if (b.kind !== "dock" && b.kind !== "floor" && b.kind !== "island" && b.kind !== "stair") {
        // B2: khối tĩnh gộp chung 1 lưới viền (1 draw call thay cho hàng chục); khối sập/di chuyển giữ viền riêng
        if (b.kind === "platform" || b.kind === "bridge" || b.m) withOutline(m, 1.02);
        else outlineGeos.push(new THREE.BoxGeometry(b.size[0] * 1.02, b.size[1] * 1.02, b.size[2] * 1.02).translate(b.pos[0], b.pos[1], b.pos[2]));
      }
      if (b.kind === "platform" || b.kind === "bridge") this.collapsible.push(m);
      if (breakIndices.has(i)) this.arenaBoxes.set(i, m);
      if (b.m) plain.push(m);
      g.add(m);
    });
    if (stairGroup.children.length) g.add(mergeStatic(stairGroup, true));
    if (outlineGeos.length) { const og = mergeGeometries(outlineGeos, false); outlineGeos.forEach((x) => x.dispose()); if (og) g.add(new THREE.Mesh(og, OUTLINE)); }
    if (this.showSellVaults) def.vaults.forEach(([x, y, z], team) => {
      const v = withOutline(new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), toon(TEAM_COLORS[team])), 1.04);
      v.position.set(x, y + 1.2, z);
      v.castShadow = true;
      // Ổ khóa két quay về phía tâm map
      const door = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 10), toon("#dddddd"));
      door.scale.set(1, 1, 0.3);
      door.position.copy(new THREE.Vector3(-x, 0, -z).normalize().multiplyScalar(1.2));
      door.lookAt(0, door.position.y, 0);
      v.add(door);
      const pad = new THREE.Mesh(new THREE.RingGeometry(OBJECTIVE.sellRadius - 0.24, OBJECTIVE.sellRadius, 64), new THREE.MeshBasicMaterial({ color: TEAM_COLORS[team], transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, y + 0.03, z);
      g.add(v, pad);
      this.vaults.push(v);
    });
    // vùng cơ chế: băng chuyền/sông (mũi tên chạy), bệ nhảy (bệ lò xo vàng nổi trên mặt sàn), ống gió (trụ gió xoáy)
    const padStatic = new THREE.Group();
    const padRimMat = toon("#334155");
    const padTopMat = new THREE.MeshBasicMaterial({ color: "#ffe14a" });
    const padGlowMat = new THREE.MeshBasicMaterial({ color: "#fbbf24", transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const liftMats = new Map<string, { wt1: THREE.CanvasTexture; m1: THREE.MeshBasicMaterial; wt2: THREE.CanvasTexture; m2: THREE.MeshBasicMaterial }>();
    for (const z of def.zones) {
      const sy = groundY(def, z.c[0], z.c[1]) ?? Math.max(0, z.y[0]);
      if (z.k === "push") {
        // Plane trong không gian cục bộ: trục dài dọc theo hướng đẩy (local +Y → world -Z sau khi xoay X=-π/2), rồi xoay quanh trục Y khớp chính xác vector vận tốc (vx, vz)
        const alongX = Math.abs(z.v[0]) > Math.abs(z.v[2]);
        const perpW = alongX ? z.size[1] : z.size[0];
        const dirLen = alongX ? z.size[0] : z.size[1];
        const t = this.arrows().clone(); t.needsUpdate = true;
        t.repeat.set(Math.max(1, Math.round(perpW / 2.2)), Math.max(1, Math.round(dirLen / 2.2)));
        const m = new THREE.Mesh(new THREE.PlaneGeometry(perpW, dirLen), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.65, depthWrite: false }));
        m.rotation.order = "YXZ";
        m.rotation.x = -Math.PI / 2;
        m.rotation.y = Math.atan2(-z.v[0], -z.v[2]);
        m.position.set(z.c[0], sy + 0.05, z.c[1]);
        g.add(m);
        this.scrollers.push({ tex: t, dx: 0, dz: 0.9 });
      } else if (z.k === "pad") {
        const rad = Math.min(z.size[0], z.size[1]) / 2;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.08, 0.14, 24), padRimMat);
        rim.position.set(z.c[0], sy + 0.07, z.c[1]);
        const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.84, rad * 0.84, 0.12, 24), padTopMat);
        topDisc.position.set(z.c[0], sy + 0.14, z.c[1]);
        const glowRing = new THREE.Mesh(new THREE.RingGeometry(rad * 0.9, rad * 1.18, 24), padGlowMat);
        glowRing.rotation.x = -Math.PI / 2;
        glowRing.position.set(z.c[0], sy + 0.04, z.c[1]);
        padStatic.add(rim, glowRing);
        g.add(topDisc);
        this.pulsers.push(topDisc);
      } else {
        // Ống gió đẩy lên: 2 lớp trụ xoáy có texture dải gió mờ bay ngược lên + vòng quạt sáng dưới đáy
        const h = Math.max(4, z.y[1] - sy);
        const rad = Math.min(z.size[0], z.size[1]) / 2;
        const lKey = h.toFixed(2);
        let lm = liftMats.get(lKey);
        if (!lm) {
          const wt1 = this.windTex().clone(); wt1.needsUpdate = true;
          wt1.repeat.set(3, Math.max(1.5, h / 3.2));
          const m1 = new THREE.MeshBasicMaterial({ map: wt1, color: "#e0f7ff", transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
          m1.name = `bb-lift-o-${lKey}`;
          const wt2 = this.windTex().clone(); wt2.needsUpdate = true;
          wt2.repeat.set(2, Math.max(1.2, h / 2.6));
          const m2 = new THREE.MeshBasicMaterial({ map: wt2, color: "#7dd3fc", transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
          m2.name = `bb-lift-i-${lKey}`;
          lm = { wt1, m1, wt2, m2 };
          liftMats.set(lKey, lm);
          this.scrollers.push({ tex: wt1, dx: 0.25, dz: 1.55 });
          this.scrollers.push({ tex: wt2, dx: -0.35, dz: 2.15 });
        }
        const outer = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.05, rad * 0.88, h, 24, 1, true), lm.m1);
        outer.position.set(z.c[0], sy + h / 2, z.c[1]);
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.62, rad * 0.48, h * 0.92, 18, 1, true), lm.m2);
        inner.position.set(z.c[0], sy + h * 0.48, z.c[1]);
        const baseRing = new THREE.Mesh(
          new THREE.RingGeometry(rad * 0.55, rad * 0.98, 24),
          new THREE.MeshBasicMaterial({ color: "#7dd3fc", transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
        );
        baseRing.rotation.x = -Math.PI / 2;
        baseRing.position.set(z.c[0], sy + 0.06, z.c[1]);
        padStatic.add(outer, inner);
        g.add(baseRing);
        this.pulsers.push(baseRing);
      }
    }
    if (padStatic.children.length) g.add(mergeStatic(padStatic));
    // model: nạp xong mới thay khối màu bằng model + dựng props & vật chạy
    const layerKeys = [
      ...(def.layers?.filter((l) => l.asset.startsWith("pf/")).map((l) => l.asset) ?? []),
      ...(def.seabed?.props.filter((l) => l.asset.startsWith("pf/")).map((l) => l.asset) ?? []),
      ...(def.seabed ? SEABED_EXTRA_ASSETS : []),
    ];
    const keys = [...def.boxes.filter((b) => b.m).map((b) => b.m!), ...def.props.map((p) => p.a), ...layerKeys, ...def.sweepers.map((s) => s.a), ...def.movers.flatMap((m) => m.m ? [m.m] : [])];
    if (!this.show) {
      void loadChaosModel("plane");
      void loadChaosModel("parachute");
      void loadChaosModel("chest");
      void loadChaosModel("mimic");
    }
    this.staticMapAssetsReady = Promise.all([
      loadMapModels([...keys, ...(this.showSellVaults ? ["vault"] : []), "blaster/blaster-a"]),
      def.id === PRACTICE_MAP.id ? loadPracticeRack() : undefined,
    ]).then(() => {
      if (this.mapDef !== def) return;
      // két Blender thay khối màu: vật liệu "team" nhuộm theo đội
      const vg = mapModels.get("vault");
      if (vg) this.vaults.forEach((v, t) => {
        const m = vg.clone(true);
        v.userData.teamMats = [] as THREE.MeshStandardMaterial[];
        m.traverse((c) => { const me = c as THREE.Mesh; if (!me.isMesh) return; me.castShadow = true; const mm = (me.material as THREE.MeshStandardMaterial).clone(); me.material = mm; if (mm.name === "team") { mm.color.set(TEAM_COLORS[t]); v.userData.teamMats.push(mm); } });
        m.position.y = -1.2;
        m.rotation.y = Math.atan2(-v.position.x, -v.position.z); // cửa hướng về tâm map
        v.children.forEach((c) => { c.visible = false; });
        (v.material as THREE.Material).visible = false;
        v.add(m);
      });
      const statics = new THREE.Group(); // thùng tĩnh (không sập, không di chuyển) → gộp lưới (B5)
      for (const m of plain) {
        const b = def.boxes[m.userData.box as number];
        const o = this.fitModel(b.m!, b.size, b.pos, b.ry ?? 0, b.stretchModel);
        if (!o) continue;
        m.visible = false;
        const boxIndex=m.userData.box as number;
        if(breakIndices.has(boxIndex)){this.arenaBoxes.set(boxIndex,o);o.userData.box=boxIndex;o.userData.model=b.m;}
        const i = this.collapsible.indexOf(m);
        if (i >= 0||breakIndices.has(boxIndex)) { g.add(o); if(i>=0)this.collapsible[i] = o as unknown as THREE.Mesh; } else statics.add(o);
      }
      g.add(mergeStatic(statics, true));
      for (const { def: mv, obj } of this.moverViews) {
        const asset = mv.m && this.fitModel(mv.m, [mv.size[0] * 1.04, mv.size[1] * 1.6, mv.size[2]], [0, 0, 0], 0, true);
        if (!asset) continue;
        obj.add(asset);
      }
      { // B5: gộp đạo cụ tĩnh cùng vật liệu thành ít lưới; riêng thuyền bối cảnh trên map nước chạy tự hành né vật cản!
        const pg = new THREE.Group();
        const boatProps: PropDef[] = [];
        const boatNodes: THREE.Object3D[] = [];
        for (const pd of def.props) {
          if (def.below === "water" && isRoamingBoatAsset(pd.a)) {
            const localBoat = this.placeProp({ ...pd, p: [0, 0, 0], ry: 0 });
            if (localBoat) {
              const pivot = new THREE.Group();
              pivot.position.set(pd.p[0], pd.p[1], pd.p[2]);
              pivot.rotation.y = pd.ry ?? 0;
              const boatWrap = new THREE.Group();
              boatWrap.add(localBoat);
              pivot.add(mergeStatic(boatWrap));
              g.add(pivot);
              boatProps.push(pd);
              boatNodes.push(pivot);
            }
          } else {
            const o = this.placeProp(pd);
            if (o) pg.add(o);
          }
        }
        g.add(mergeStatic(pg, true));
        const scenery = buildSceneryAndSeabed(def, (pd) => this.placeProp(pd));
        if (scenery) g.add(scenery);
        this.boatSim = boatProps.length ? new RoamingBoatSim(def, boatProps) : null;
        this.boatNodes = boatNodes;
      }
      for (const sw of def.sweepers) {
        const o = this.fitModel(sw.a, sw.size, [0, sw.y + sw.size[1] / 2, 0], sw.ry ?? 0) ?? new THREE.Mesh(new THREE.BoxGeometry(...sw.size), toon("#d84a3a"));
        g.add(o); this.sweepViews.push({ def: sw, obj: o });
      }
      if (def.id === PRACTICE_MAP.id) this.updatePracticeRack = addPracticeRack(g);
      if(isVietnamMap(def.id))this.dynamicMapBatches=batchMovingActors(g,[...this.moverViews.map(view=>view.obj),...this.sweepViews.map(view=>view.obj),...this.arenaBoxes.values(),...this.leverViews.flatMap(view=>[view.stick,...view.shut,...view.open])]);
      this.applyNightEmissives();
    });
    // sàn di động: thân sàn + viền vàng; vị trí cập nhật mỗi khung theo giờ trận
    for (const mv of def.movers) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(...mv.size), toon(mv.c ?? "#ffd23f"));
      o.castShadow = o.receiveShadow = true;
      withOutline(o, 1.02);
      const view = new THREE.Group();
      view.add(o);
      if (mv.m) {
        o.scale.set(0.96, 0.12, 0.96);
        o.position.y = mv.size[1] * 0.44;
      }
      g.add(view);
      this.moverViews.push({ def: mv, obj: view });
    }
    this.buildArenaMarkers(g, def);
    this.mechanicsVisuals=new MechanicsVisuals(g,def);
    // cần gạt: đế (gộp tĩnh) + cần (xoay khi bật) + các khối chắn/cầu bật tắt
    const leverBases = new THREE.Group();
    const leverBaseMat = toon("#5b5f6b");
    for (const lv of def.levers) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 0.5, 12), leverBaseMat);
      base.position.set(lv.pos[0], lv.pos[1] + 0.25, lv.pos[2]);
      base.castShadow = true;
      leverBases.add(base);
      const anchor = new THREE.Group();
      anchor.position.set(lv.pos[0], lv.pos[1] + 0.25, lv.pos[2]);
      const pivot = new THREE.Group(); pivot.position.set(0, 0.25, 0);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.3, 8), toon("#c8ccd6")); rod.position.y = 0.65;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), toon("#e8453c")); knob.position.y = 1.35;
      pivot.add(rod, knob); anchor.add(pivot);
      // nhãn gợi ý phím
      const cv = document.createElement("canvas"); cv.width = 256; cv.height = 96;
      const cx = cv.getContext("2d")!; cx.fillStyle = "rgba(20,16,32,.85)"; cx.beginPath(); cx.roundRect(8, 8, 240, 80, 24); cx.fill();
      cx.fillStyle = "#ffd23f"; cx.font = "bold 44px system-ui"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("E · Gạt", 128, 50);
      const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true }));
      lab.scale.set(2.4, 0.9, 1); lab.position.set(0, 2.6, 0); anchor.add(lab);
      g.add(anchor);
      const mk = (b: BoxDef) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), toon(b.c ?? def.theme.colors[b.kind] ?? "#8a6040")); m.position.set(...b.pos); m.castShadow = m.receiveShadow = true; withOutline(m, 1.02); g.add(m); return m; };
      this.leverViews.push({ stick: pivot, shut: lv.shut.map(mk), open: lv.open.map(mk) });
    }
    if (leverBases.children.length) g.add(mergeStatic(leverBases));
    this.setLevers(0);
    if (!keys.length) for (const sw of def.sweepers) { const o = new THREE.Mesh(new THREE.BoxGeometry(...sw.size), toon("#d84a3a")); g.add(o); this.sweepViews.push({ def: sw, obj: o }); }
    this.applyNight();
  }

  /** Cập nhật hiệu ứng động của map theo thời gian trận */
  /** Súng xốp: súng rơi trên sân + đạn đang bay (dữ liệu từ server 20Hz) */
  setFoam(guns: [number, number, number][], proj: [number, number, number][], held: {id: string}[]) {
    this.foamHolders.clear();
    for (const h of held) this.foamHolders.add(h.id);
    const time = performance.now() / 1000;
    while (this.gunMeshes.length < guns.length) {
      const src = mapModels.get("blaster/blaster-a");
      const o = src ? src.clone(true) : new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.35, 0.3), toon("#ffd23f"));
      if (src) { const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3()); o.scale.setScalar(1.3 / Math.max(sz.x, sz.z, 0.01)); }
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 24), new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = -0.8;
      const grp = new THREE.Group(); grp.add(o, ring);
      this.scene.add(grp); this.gunMeshes.push(grp);
    }
    this.gunMeshes.forEach((m, i) => { m.visible = i < guns.length; if (i < guns.length) { m.position.set(guns[i][0], guns[i][1] + Math.sin(time * 3 + i) * 0.15, guns[i][2]); m.rotation.y = time * 1.5; } });
    while (this.bulletMeshes.length < proj.length) { const b = new THREE.Mesh(this.foamGeo, this.foamMat); this.scene.add(b); this.bulletMeshes.push(b); }
    this.bulletMeshes.forEach((m, i) => { m.visible = i < proj.length; if (i < proj.length) m.position.set(...proj[i]); });
  }

  /** Cập nhật trạng thái cần gạt (mặt nạ bit) */
  setLevers(mask: number) {
    this.leverMaskV = mask;
    this.leverViews.forEach((v, i) => {
      const on = !!((mask >> (this.mapDef.levers[i].link ?? i)) & 1);
      v.stick.rotation.z = on ? -0.7 : 0.7;
      v.shut.forEach((o) => { o.visible = !on; });
      v.open.forEach((o) => { o.visible = on; });
    });
  }

  private buildArenaMarkers(group: THREE.Group, map: MapDef) {
    addIndoorFixtures(group,map);
    const marker = (geometry: THREE.BufferGeometry, color: string, opacity: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, y, z);
      mesh.visible = false;
      group.add(mesh);
      return mesh;
    };
    for (const def of map.mechanics ?? []) {
      if (def.kind === "break_floor" || def.kind === "ice_cycle") {
        const panels = def.boxIndices ?? [];
        this.arenaMarkers.set(def.id, panels.map(i => {
          const { pos, size } = map.boxes[i];
          const ice = def.kind === "ice_cycle";
          const surface = marker(new THREE.PlaneGeometry(size[0], size[2]), ice ? "#7adaff" : "#ff8722", 0.36,
            pos[0], pos[1] + size[1] / 2 + (ice ? 0.08 : 0.02), pos[2]);
          if (ice) surface.renderOrder = 3;
          return surface;
        }));
      } else if (def.kind === "tide_submerge") {
        const deck = map.boxes.find(b => b.kind === "platform" && b.pos[1] + b.size[1] / 2 >= def.safeY);
        if (deck) {
          const [x, y, z] = deck.pos;
          const [w, h, d] = deck.size;
          this.arenaMarkers.set(def.id, [marker(new THREE.PlaneGeometry(w, d), "#f7ce4c", 0.35, x, y + h / 2 + 0.02, z)]);
        }
      } else if (def.kind === "score_ball" && this.gameMode === "team_score") {
        for (const { pos, size, team } of def.goals) {
          marker(new THREE.PlaneGeometry(size[0], size[2]), TEAM_COLORS[team], 0.65,
            pos[0], pos[1] - size[1] / 2 + 0.03, pos[2]).visible = true;
        }
      } else if (def.kind === "escape_gate") {
        this.arenaMarkers.set(def.id, def.gates.map(({ pos, radius }) =>
          marker(new THREE.RingGeometry(radius - 0.24, radius, 40), "#62f7aa", 0.9, pos[0], pos[1] + 0.04, pos[2])));
      } else if (def.kind === "wind_gust") {
        const shape = new THREE.Shape().moveTo(-0.9, -0.12).lineTo(0.25, -0.12).lineTo(0.25, -0.42)
          .lineTo(0.9, 0).lineTo(0.25, 0.42).lineTo(0.25, 0.12).lineTo(-0.9, 0.12).closePath();
        this.arenaMarkers.set(def.id, [-12, -6, 0, 6, 12].map(x => {
          const arrow = marker(new THREE.ShapeGeometry(shape), "#fff2a7", 0.86, x, 0.04, 2.5);
          arrow.rotation.z = Math.atan2(-def.dir[1], def.dir[0]);
          return arrow;
        }));
      }
    }
  }

  showArenaColliders() {
    const parts = this.mapDef.boxes.filter(b => !b.ghost).map(b => {
      const cuboid = new THREE.BoxGeometry(...b.size);
      const edges = new THREE.EdgesGeometry(cuboid).translate(...b.pos);
      cuboid.dispose();
      return edges;
    });
    const edges = mergeGeometries(parts, false);
    parts.forEach(p => p.dispose());
    if (edges) this.mapGroup.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: "#afeeff", depthTest: false, transparent: true, opacity: 0.72 })));
  }

  setArenaStates(states: readonly MechanicSnapshot[], collapsed = false, previous:readonly MechanicSnapshot[]=states,alpha=1) {
    this.mechanicsVisuals?.sync(previous,states,alpha);
    this.boatAudio.update(states);
    const cues = this.mechanicCues.update(states);
    if (!this.suppressNextCue && !this.orbit && this.latest) cues.forEach(triggerMechanicAudio);
    this.suppressNextCue = false;
    this.arenaStates = states;
    const curTide = states.find((s): s is Extract<MechanicSnapshot, { kind: "tide_submerge" }> => s.kind === "tide_submerge");
    const prevTide = previous.find((s): s is Extract<MechanicSnapshot, { kind: "tide_submerge" }> => s.kind === "tide_submerge");
    const flood = states.find(s => s.kind === 'survival' && s.hazard === 'water');
    if (flood?.kind === 'survival' && flood.hazard === 'water') {
      const prior = previous.find(s => s.id === flood.id && s.round === flood.round && s.tick <= flood.tick);
      const start = prior?.kind === 'survival' && prior.hazard === 'water' ? prior.height : flood.height;
      this.tideWaterY = start + (flood.height - start) * Math.max(0, Math.min(1, alpha));
    } else if (curTide) {
      const k = Math.max(0, Math.min(1, alpha));
      this.tideWaterY = prevTide ? prevTide.waterY + (curTide.waterY - prevTide.waterY) * k : curTide.waterY;
    } else {
      this.tideWaterY = null;
    }
    // Interpolate floating_boats positions at 60 Hz between previous & current snapshots (B09)
    this.boatPosByMover.clear();
    const k = Math.max(0, Math.min(1, alpha));
    for (const def of this.mapDef.mechanics ?? []) {
      if (def.kind !== "floating_boats") continue;
      const cur = states.find((s): s is Extract<MechanicSnapshot, { kind: "floating_boats" }> => s.id === def.id && s.kind === "floating_boats");
      if (!cur) continue;
      const prev = previous.find((s): s is Extract<MechanicSnapshot, { kind: "floating_boats" }> => s.id === def.id && s.kind === "floating_boats");
      def.moverIndices.forEach((mi, slot) => {
        const c = cur.positions[slot];
        if (!c) return;
        const p = prev?.positions[slot];
        this.boatPosByMover.set(mi, p ? [p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k, p[2] + (c[2] - p[2]) * k] : [c[0], c[1], c[2]]);
      });
    }
    for (const def of this.mapDef.mechanics ?? []) {
      const state = states.find(s => s.id === def.id);
      const markers = this.arenaMarkers.get(def.id) ?? [];
      if (def.kind === "break_floor") {
        const floor = state?.kind === "break_floor" ? state : undefined;
        def.boxIndices.forEach((i, slot) => {
          const mesh = this.arenaBoxes.get(i);
          if (mesh && !collapsed) mesh.visible = !(((floor?.brokenMask ?? 0) >>> slot) & 1);
          markers[slot].visible = !!(((floor?.warningMask ?? 0) >>> slot) & 1);
        });
      } else {
        markers.forEach((m, i) => {
          m.visible = state?.kind === "escape_gate" ? state.open && i === state.activeGateIdx :
            def.kind === "tide_submerge" ? state?.phase === "warning" :
            state?.phase === "warning" || state?.phase === "active";
          if (def.kind === "ice_cycle" && m instanceof THREE.Mesh) {
            const material = m.material as THREE.MeshBasicMaterial;
            material.color.set(state?.phase === "warning" ? "#b8eaff" : "#6fcff9");
            material.opacity = state?.phase === "warning" ? 0.27 : 0.7;
          }
        });
      }
    }
  }

  private animateMap(time: number, matchT: number) {
    this.environmentTime = matchT;
    const defs = this.mapDef.mechanics ?? [];
    this.moverViews.forEach(({ def, obj }, i) => {
      const pos = this.boatPosByMover.get(i);
      obj.position.set(...(pos ?? moverPos(def, matchT)));
    });
    if (this.water) {
      const authored = defs.find(m => m.kind === "tide_submerge");
      this.water.position.y = this.tideWaterY ?? (authored ? authored.baseY : -3 + Math.sin(time * 0.8) * 0.15);
    }
    for (const sc of this.scrollers) {
      sc.tex.offset.y = -((time * (sc.dz || 0.9)) % 1);
      if (sc.dx) sc.tex.offset.x = (time * sc.dx) % 1;
    }
    for (const [i, m] of this.pulsers.entries()) { const k = 1 + Math.sin(time * 4 + i) * 0.06; m.scale.set(k, 1, k); }
    for (const sv of this.sweepViews) {
      const [x, z] = sweeperPos(sv.def, matchT);
      sv.obj.position.set(x, sv.def.y + sv.def.size[1] / 2, z);
      const [dx, dz] = sweeperDir(sv.def, matchT);
      if (sv.def.path && sv.def.path.length >= 3) {
        sv.obj.rotation.y = Math.atan2(dx, dz) + (sv.def.ry ?? 0);
      } else if (sv.def.fixed) {
        sv.obj.rotation.y = Math.atan2(-dx, -dz);
      }
    }
  }

  resize() {
    const size = this.renderer?.getSize(new THREE.Vector2());
    if (size && (size.x !== innerWidth || size.y !== innerHeight)) this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.post?.setSize(innerWidth, innerHeight, this.curPR);
  }

  /** Thông báo kho báu từ server: máy bay bay ngang + âm thanh */
  treasureEvent(e: TreasureEvent) {
    if (e.k === "incoming" && e.p) {
      const g = makePlane();
      const ang = (e.p[0] * 7.3 + e.p[2] * 3.1) % (Math.PI * 2);
      const d = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
      const to = new THREE.Vector3(e.p[0], 0, e.p[2]).addScaledVector(d, 70);
      const from = new THREE.Vector3(e.p[0], 0, e.p[2]).addScaledVector(d, -70);
      from.y = to.y = 38;
      g.position.copy(from);
      g.rotation.y = -Math.atan2(d.z, d.x);
      this.scene.add(g);
      this.planes.push({ g, t0: performance.now(), from, to });
      sfx.alarm();
    } else if (e.k === "picked") sfx.pickup(1);
    else if (e.k === "dropped") { sfx.hit(0.8); if (e.p) this.vfx.burst(e.p, "#ffcf3f", 12, 4, { up: 5, life: 0.6 }); }
    else if (e.k === "selling") sfx.alarm();
    else if (e.k === "sold" && e.p) { this.vfx.burst(e.p, "#ffcf3f", 40, 5, { up: 9, life: 1.1 }); sfx.deposit(1); }
    else if (e.k === "cursed" && e.p) { this.vfx.burst(e.p, "#a24bd6", 44, 6, { up: 7, life: 1.2 }); sfx.daze(1); }
    else if (e.k === "stolen") sfx.steal(1);
    else if (e.k === "passed") sfx.throw(0.8);
  }

  private drawTreasures(snap: Snapshot, time: number, dt: number) {
    const st = this.serverTime();
    const seen = this._seenN; seen.clear();
    for (const t of snap.treasures ?? []) {
      seen.add(t.id);
      let v = this.treasures.get(t.id);
      if (!v) { v = makeTreasure(); this.treasures.set(t.id, v); this.scene.add(v.g); }
      const incoming = t.state === "incoming";
      const left = Math.max(0, t.landAt - st);
      const FALL = 5; // 5s cuối là lúc rơi dù (3s đầu máy bay còn đang bay tới)
      const falling = incoming && left <= FALL;
      const carried = t.state === "carried" || t.state === "selling";
      let y = t.p[1];
      if (incoming) y = t.p[1] + (falling ? (left / FALL) * 42 : 0);
      else if (t.state === "ground" && t.mimicState !== "fleeing") y = t.p[1] + 0.35 + Math.sin(time * 2.5 + t.id) * 0.12;
      if (!v.init) { v.pos.set(t.p[0], y, t.p[2]); v.init = true; }
      const k = carried || t.state === "thrown" || t.mimicState === "fleeing" ? Math.min(1, dt * 18) : 1;
      v.pos.x += (t.p[0] - v.pos.x) * k; v.pos.z += (t.p[2] - v.pos.z) * k; v.pos.y += (y - v.pos.y) * k;
      v.chest.visible = !incoming || falling;
      v.chute.visible = incoming && falling;
      v.g.position.copy(v.pos);
      v.chest.rotation.y = carried ? 0 : time * 0.8;
      if (t.isMimic) this.drawMimic(v, t, time);
      // cột sáng + vòng đỏ ở điểm rơi (kẹp theo mặt đất, không đi theo rương đang rơi)
      const onGround = incoming || (t.state === "ground" && (!t.isMimic || t.mimicState === "idle"));
      v.beam.visible = onGround;
      v.ring.visible = onGround;
      if (onGround) {
        const gy = incoming ? t.p[1] : t.p[1] - 0.35;
        v.beam.position.set(t.p[0] - v.pos.x, gy - v.pos.y + 35, t.p[2] - v.pos.z);
        v.ring.position.set(t.p[0] - v.pos.x, gy - v.pos.y + 0.08, t.p[2] - v.pos.z);
        v.ringMat.color.set(incoming ? "#ff3344" : "#ffd23f");
        v.ring.scale.setScalar(1 + 0.12 * Math.sin(time * 6));
      }
      const sell = t.state === "selling";
      // V4 §3.4: rương nặng to hơn + ánh xám; rương nguyền chỉ hé ánh tím khi người chơi lại gần (không lộ từ xa)
      const heavy = t.kind === "heavy";
      let cursedGlow = 0;
      if (t.kind === "cursed") {
        const me = snap.players.find((p) => p.id === this.myId);
        const d = me ? Math.hypot(me.p[0] - t.p[0], me.p[2] - t.p[2]) : 99;
        cursedGlow = d < OBJECTIVE.cursedHintRadius || t.state === "selling" ? 1 : 0;
      }
      if (v.ringMat && onGround && cursedGlow) v.ringMat.color.set("#b05aff");
      v.chest.scale.setScalar((1.25 + (sell ? 0.08 * Math.sin(time * 14) : 0) + (carried ? -0.2 : 0)) * (heavy ? 1.35 : 1) * (1 + cursedGlow * 0.06 * Math.sin(time * 9)));
      v.chest.traverse((o) => {
        const mm = o as THREE.Mesh;
        if (!mm.isMesh) return;
        const mat = mm.material as THREE.MeshToonMaterial & { emissive?: THREE.Color };
        if (mat?.emissive && !mat.userData.shared) mat.emissive.set(cursedGlow ? "#6a1bb0" : heavy ? "#222222" : "#000000");
      });
    }
    for (const [id, v] of this.treasures) if (!seen.has(id)) { this.scene.remove(v.g); disposeTree(v.g); this.treasures.delete(id); }
  }

  private updatePlanes() {
    const now = performance.now();
    this.planes = this.planes.filter((p) => {
      const k = (now - p.t0) / 6000;
      if (k >= 1) { this.scene.remove(p.g); disposeTree(p.g); return false; }
      p.g.position.lerpVectors(p.from, p.to, k);
      return true;
    });
  }

  private drawMimic(view: TreasureView, snapshot: TreasureSnap, time: number) {
    if (!snapshot.mimicState || snapshot.mimicState === "idle") {
      view.chest.rotation.z = !settings.reduceMotion && this.near(snapshot.p, 6) ? Math.sin(time * 23) * 0.075 : 0;
      return;
    }
    view.chest.visible = false;
    if (!view.mimic) {
      view.mimic = makeChaosVisual("mimic", () => chaosPlaceholder("#9c5237", 1.1, 0.7, 0.73), true);
      view.g.add(view.mimic);
    }
    const fleeing = snapshot.mimicState === "fleeing";
    view.mimic.rotation.y = snapshot.mimicYaw ?? 0;
    const pulse = settings.reduceMotion ? 0.5 : 0.65 + Math.sin(time * 28) * 0.35;
    view.mimic.rotation.z = settings.reduceMotion ? 0 : Math.sin(time * (fleeing ? 15 : 31)) * (fleeing ? 0.14 : 0.09);
    if (!fleeing) {
      view.mimic.traverse(child => {
        const material = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (material?.emissive && !material.userData.shared) {
          material.emissive.set("#ff2818"); material.emissiveIntensity = pulse * 1.5;
        }
      });
      return;
    }
    if (!view.mimicLegs) {
      view.mimicLegs = [];
      for (const x of [-0.48, 0.48]) for (const z of [-0.26, 0.27]) {
        const leg = chaosPlaceholder("#67362a", 0.14, 0.39, 0.13);
        leg.position.set(x, -0.49, z);
        view.mimic.add(leg);
        view.mimicLegs.push(leg);
      }
    }
    view.mimicLegs.forEach((leg, i) => { leg.rotation.x = settings.reduceMotion ? 0 : Math.sin(time * 22 + i * Math.PI / 2) * 0.58; });
  }

  /** Vị trí đội (trên màn hình) của kho báu quan trọng nhất để vẽ mũi tên chỉ hướng */
  treasureTargets(): TreasureSnap[] { return this.latest?.treasures.filter(t => !t.isMimic || t.mimicState === "idle") ?? []; }

  /** Giờ server ước lượng (giây) từ đồng hồ đã đồng bộ */
  serverTime() { return this.clockOff === null ? 0 : (performance.now() - this.clockOff) / 1000 - INTERP_DELAY / 1000; }

  /** Ping: bắn tia từ tâm màn hình; trúng rương → "chest", địch → "danger", còn lại → "go" tại điểm chạm map */
  pingAim(myTeam: number): { k: "go" | "danger" | "chest"; p: [number, number, number] } | null {
    const o = this.camera.getWorldPosition(new THREE.Vector3()), d = this.camera.getWorldDirection(new THREE.Vector3());
    const near = (x: number, y: number, z: number, r: number) => { // điểm gần tia hơn r (và phía trước camera)?
      const v = new THREE.Vector3(x - o.x, y - o.y, z - o.z), t = v.dot(d);
      return t > 1 && t < 120 && v.sub(d.clone().multiplyScalar(t)).length() < r ? t : -1;
    };
    let best: { k: "danger" | "chest"; p: [number, number, number]; t: number } | null = null;
    for (const t of this.latest?.treasures ?? []) { const s = near(t.p[0], t.p[1] + 0.5, t.p[2], 2.2); if (s > 0 && (!best || s < best.t)) best = { k: "chest", p: [t.p[0], t.p[1], t.p[2]], t: s }; }
    for (const p of this.latest?.players ?? []) { if (p.team === myTeam || p.dead || p.id === this.myId) continue; const s = near(p.p[0], p.p[1], p.p[2], 1.8); if (s > 0 && (!best || s < best.t)) best = { k: "danger", p: [p.p[0], p.p[1], p.p[2]], t: s }; }
    if (best) return { k: best.k, p: best.p };
    const ray = new THREE.Raycaster(o, d, 0.5, 120);
    const hit = ray.intersectObject(this.mapGroup, true).find((h) => (h.object as THREE.Mesh).isMesh);
    if (hit) return { k: "go", p: [hit.point.x, hit.point.y, hit.point.z] };
    return null;
  }

  /** Chiếu toạ độ thế giới ra màn hình (dùng cho mũi tên chỉ hướng) */
  project(x: number, y: number, z: number) {
    _v4.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    const behind = _v4.z > 0;
    _v4.set(x, y, z).project(this.camera);
    return { x: (_v4.x * 0.5 + 0.5) * innerWidth, y: (-_v4.y * 0.5 + 0.5) * innerHeight, behind };
  }

  private emoteTex = new Map<string, THREE.Texture>();
  /** Bong bóng emote nổi trên đầu thú ~2.6 giây (Kenney Emotes) */
  showEmote(playerId: string, id: EmoteId) { const v = this.animals.get(playerId); if (v) this.emoteOn(v, id); }
  /** Xem thử emote trên thú trong phòng Cửa hàng */
  previewEmote(id: EmoteId) { const v = this.room?.view; if (v) this.emoteOn(v, id, 1.3, 0.8); } // phòng shop: khung nhìn hẹp → bong bóng thấp và nhỏ hơn
  private emoteOn(v: AnimalView, id: EmoteId, y = 2.3, k = 1) { this.bubbleOn(v, { emote: id }, 2.6, y, k); sfx.ui.select(); }
  /** Chat chữ hiện trong bong bóng trên đầu (tối đa 2 dòng) */
  showChat(playerId: string, text: string) { const v = this.animals.get(playerId); if (v) this.bubbleOn(v, { text }, Math.min(6, 2.5 + text.length * 0.06)); }
  private emoteImg = new Map<string, HTMLImageElement>();
  /** Khung chat nhỏ nổi trên đầu thú: chứa chữ hoặc emote */
  private bubbleOn(v: AnimalView, c: { text?: string; emote?: EmoteId }, dur: number, y = 2.3, k = 1) {
    if (v.emote) { v.emote.sp.visible = false; v.emote = undefined; } // dùng lại sprite bên dưới
    if (!v.bub) {
      const cv0 = document.createElement("canvas"); cv0.width = BUB_W; cv0.height = BUB_H;
      const tex0 = new THREE.CanvasTexture(cv0); tex0.colorSpace = THREE.SRGBColorSpace;
      const sp0 = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex0, depthTest: false, transparent: true }));
      sp0.renderOrder = 1000; sp0.center.set(0.5, 0); sp0.visible = false; v.root.add(sp0);
      v.bub = { sp: sp0, cv: cv0, g: cv0.getContext("2d")!, tex: tex0 };
    }
    const { cv, g, tex } = v.bub;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, BUB_W, BUB_H);
    let w = 0, h = 0;
    const frame = (bw: number, bh: number) => { // nền bo góc + đuôi nhọn; vẽ sát đáy-giữa canvas cố định (kích thước texture không đổi)
      const tail = 14; w = bw + 8; h = bh + tail + 8; g.setTransform(1, 0, 0, 1, Math.round((BUB_W - w) / 2), BUB_H - h);
      g.fillStyle = "#fffffff0"; g.strokeStyle = "#2a2d45"; g.lineWidth = 4; g.lineJoin = "round";
      g.beginPath(); g.roundRect(4, 4, bw, bh, 16); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(w / 2 - 10, bh + 3); g.lineTo(w / 2, bh + tail + 4); g.lineTo(w / 2 + 10, bh + 3); g.closePath(); g.fillStyle = "#fffffff0"; g.fill(); g.stroke();
      g.fillRect(w / 2 - 8, bh, 16, 5); // che đường viền ở chân đuôi
      g.fillStyle = "#fffffff0"; g.fillRect(w / 2 - 8, bh + 1, 16, 4);
    };
    let step: ((age: number) => void) | undefined;
    if (c.emote) {
      const fr = emoteFrames(c.emote);
      const getImg = (fid: string) => {
        let im = this.emoteImg.get(fid);
        if (!im) { im = new Image(); im.src = `/assets/emotes/${fid}.png`; this.emoteImg.set(fid, im); }
        return im;
      };
      const drawIdx = (idx: number) => {
        const im = getImg(fr[idx]);
        const paint = () => {
          if (v.bub?.cv !== cv) return;
          g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, BUB_W, BUB_H);
          frame(88, 92);
          const iw = im.naturalWidth || 64, ih = im.naturalHeight || 64;
          const sc = Math.min(72 / iw, 76 / ih);
          const dw = iw * sc, dh = ih * sc;
          g.drawImage(im, 4 + (88 - dw) / 2, 4 + (92 - dh) / 2, dw, dh);
          tex.needsUpdate = true;
        };
        if (im.complete && im.naturalWidth) paint();
        else im.addEventListener("load", paint, { once: true });
      };
      frame(84, 96);
      fr.forEach(getImg);
      drawIdx(0);
      if (fr.length > 1) {
        let cur = 0;
        step = (age: number) => {
          const next = Math.floor(age / 0.36) % fr.length;
          if (next !== cur) { cur = next; drawIdx(cur); }
        };
      }
    } else {
      const text = (c.text ?? "").slice(0, 60); const font = '700 26px "Be Vietnam Pro", system-ui, sans-serif';
      g.font = font; const words = text.split(/\s+/), lines: string[] = [""];
      for (const wd of words) { const cur = lines[lines.length - 1]; if (cur && g.measureText(cur + " " + wd).width > 250 && lines.length < 2) lines.push(wd); else lines[lines.length - 1] = cur ? cur + " " + wd : wd; }
      const tw = Math.min(280, Math.max(...lines.map((l) => g.measureText(l).width)) + 28);
      frame(tw, lines.length * 32 + 20);
      g.font = font; g.fillStyle = "#1b1d33"; g.textAlign = "center"; g.textBaseline = "middle";
      lines.forEach((l, i) => g.fillText(l.length > 40 ? l.slice(0, 40) + "…" : l, w / 2, 4 + 10 + 16 + i * 32, 270));
      tex.needsUpdate = true;
    }
    const sp = v.bub.sp; tex.needsUpdate = true;
    sp.scale.setScalar(0.01); sp.visible = true;
    v.emote = { sp, t0: performance.now(), w: (BUB_W / 150) * k, h: (BUB_H / 150) * k, dur, y, step };
  }
  private tickEmote(v: AnimalView) {
    const e = v.emote; if (!e) return;
    const age = (performance.now() - e.t0) / 1000;
    if (age > e.dur) { e.sp.visible = false; v.emote = undefined; return; }
    e.step?.(age);
    const pop = age < 0.2 ? age / 0.2 : age > e.dur - 0.35 ? Math.max(0, (e.dur - age) / 0.35) : 1;
    const k = (1 + Math.sin(Math.min(1, age / 0.2) * Math.PI) * 0.18) * pop;
    e.sp.scale.set(e.w * k, e.h * k, 1);
    e.sp.position.y = e.y + Math.sin(age * 3) * 0.03;
  }

  setShowcase(on: boolean) {
    if (on && (window as any).__cam) return;
    this.orbit = on;
    if (!on) { this.setStage(false); this.setRoom(false); if (this.show) { this.showViews.forEach(disposeAnimalView); this.scene.remove(this.show); disposeTree(this.show); this.show = null; this.showViews = []; } return; }
    // Title Hub & menu screens now use static 2D Concept #1 artwork; only spin up 3D menu stage for ?menuedit
    if (!location.search.includes("menuedit")) return;
    if (!this.viewerHook && !location.search.includes("viewer=")) this.setStage(true);
    if (this.show) return;
    this.show = new THREE.Group();
    (["bear", "cat", "fox", "rabbit"] as AnimalId[]).forEach((k, i) => {
      const a = makeAnimal(k, i, "");
      a.label.visible = false;
      a.root.userData.animal = k;
      this.showViews.push(a);
      this.show!.add(a.root);
    });
    this.scene.add(this.show);
  }
  private showViews: AnimalView[] = [];
  private showGy = 0;
  private fakeSnap(animal: AnimalId, team: number, extra: Partial<PlayerSnap> = {}): PlayerSnap {
    return { id: "show", name: "", team, animal, p: [0, 0, 0], q: [0, 0, 0, 1], carry: 0, dazed: false, dead: false, grabbing: null, punching: false, stealing: 0, marked: false, scale: 1, bot: false, ...extra } as PlayerSnap;
  }
  /** Menu: 4 thú đứng thật trên mặt đất, luôn nằm ở phía trước-phải camera (menu nằm bên trái). */
  private ray = new THREE.Raycaster(); private lineupTick = 0;
  private updateLineup(time: number, dt: number) {
    if (!this.show || !this.showViews.length) return;
    this.lineupTick++;
    const cam = this.camera.position;
    const fx = -cam.x, fz = -cam.z, fl = Math.hypot(fx, fz) || 1; // camera nhìn về gốc
    const dx = fx / fl, dz = fz / fl, rx = -dz, rz = dx;
    const bx = cam.x + dx * 12 + rx * 4.6, bz = cam.z + dz * 12 + rz * 4.6;
    const gy = groundY(this.mapDef, bx, bz) ?? this.showGy;
    this.showGy += (gy - this.showGy) * Math.min(1, dt * 4);
    this.showViews.forEach((v, i) => {
      const o = (i - 1.5) * 2.0;
      const x = bx + rx * o, z = bz + rz * o;
      // đứng trên bệ/sàn thấp nếu có (vd. bệ vàng giữa map), bỏ qua vật cao như thùng/tháp
      if (this.lineupTick % 8 === 0 || v.root.userData.gy === undefined) {
        this.ray.camera = this.camera;
        this.ray.set(new THREE.Vector3(x, this.showGy + 6, z), new THREE.Vector3(0, -1, 0));
        let top = this.showGy;
        for (const h of this.ray.intersectObject(this.mapGroup, true)) { if (h.point.y <= this.showGy + 1.3) { top = Math.max(top, h.point.y); break; } }
        v.root.userData.gy = top;
      }
      const tgt = v.root.userData.gy as number, cur = v.root.userData.gyc ?? tgt;
      v.root.userData.gyc = cur + (tgt - cur) * Math.min(1, dt * 8);
      v.root.position.set(x, v.root.userData.gyc + 0.95, z);
      v.root.rotation.y = Math.atan2(cam.x - x, cam.z - z);
      v.root.updateMatrixWorld();
      this.animateBody(v, this.fakeSnap(v.root.userData.animal ?? "bear", i), time, dt);
    });
  }


  // ---- Cảnh menu riêng: đêm cảng, két vàng, tên trộm vác rương bị đuổi, kẻ choáng, kẻ đang cướp két ----
  private stage: { g: THREE.Group; thief: AnimalView; chaser: AnimalView; dazed: AnimalView; raider: AnimalView; coins: THREE.Mesh[]; held: Partial<Record<"thief" | "chaser" | "dazed" | "raider", THREE.Object3D>>; saved: { bg: THREE.Color | THREE.Texture | null; fogD: number; fogC: THREE.Color; hemi: number; sun: number } } | null = null;
  /** Dữ liệu nền menu (mặc định + bản chỉnh từ /assets/menu.json) */
  menu: MenuData = DEFAULT_MENU();
  stageEdit = false;
  /** Các bộ phận của một thú trên sân (để chỉnh lệch / gắn gizmo) */
  private partObjs(v: AnimalView): Partial<Record<PartKey, THREE.Object3D>> {
    return { head: v.head, body: v.body, armR: v.armR, armL: v.armL, footR: v.feet[0], footL: v.feet[1], tail: v.tail };
  }
  /** Tư thế gốc (chưa cộng độ lệch) của từng bộ phận, lưu theo thú để khôi phục mỗi khung */
  private partBase = new WeakMap<AnimalView, Partial<Record<PartKey, { p: THREE.Vector3; q: THREE.Quaternion }>>>();
  private restoreParts(v: AnimalView) {
    const pb = this.partBase.get(v); if (!pb) return; const ob = this.partObjs(v);
    for (const k of PART_KEYS) { const b = pb[k], o = ob[k]; if (b && o) { o.position.copy(b.p); o.quaternion.copy(b.q); } }
  }
  /** Cộng độ lệch: xoay quanh điểm khớp (vai/hông/cổ…) rồi dời; lưu tư thế gốc để khung sau khôi phục */
  private applyParts(v: AnimalView, parts: MenuData["actors"]["thief"]["parts"]) {
    const ob = this.partObjs(v); const pb: NonNullable<ReturnType<typeof this.partBase.get>> = {};
    for (const k of PART_KEYS) {
      const o = ob[k], x = parts?.[k]; if (!o || !x) continue;
      pb[k] = { p: o.position.clone(), q: o.quaternion.clone() };
      const q = _qp.setFromEuler(_ep.set(...x.r));
      const P = _vPv.set(...partPivot(k, [o.position.x, o.position.y, o.position.z]));
      o.position.sub(P).applyQuaternion(q).add(P).add(_v6.set(...x.p));
      o.quaternion.premultiply(q);
    }
    this.partBase.set(v, pb);
  }
  /** Tư thế gốc hiện tại của một bộ phận (cho gizmo của editor) */
  partBaseOf(role: keyof MenuData["actors"], k: PartKey) { const st = this.stage; return st ? this.partBase.get(st[role])?.[k] : undefined; }
  /** Gắn (hoặc gắn lại) vật cầm của một thú trên sân theo dữ liệu menu */
  rebuildHeld(role: keyof MenuData["actors"]) {
    const st = this.stage; if (!st) return;
    st.held[role]?.removeFromParent(); delete st.held[role];
    const h = this.menu.actors[role].held; if (!h) return;
    const g = st.g;
    void loadMapModels([h.k]).then(() => {
      if (this.stage?.g !== g || this.menu.actors[role].held !== h) return;
      const o = makeMenuObject({ k: h.k, p: h.p, r: h.r, s: h.s }); if (!o) return;
      st[role].root.add(o); st.held[role] = o; this.onStageItems?.();
    });
  }
  onStageItems?: () => void;
  /** Nạp /assets/menu.json (nếu có) rồi dựng lại cảnh menu */
  loadMenu(): Promise<void> {
    return fetch("/assets/menu.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && Array.isArray(j.items)) { const d = DEFAULT_MENU(); const ac = d.actors as Record<string, unknown>; for (const r of Object.keys(ac)) ac[r] = { ...(ac[r] as object), ...(j.actors?.[r] ?? {}) }; this.applyMenu({ ...d, ...j, actors: d.actors, cam: { ...d.cam, ...(j.cam ?? {}) }, env: { ...d.env, ...(j.env ?? {}) } }); } }).catch(() => {});
  }
  applyMenu(m: MenuData) { this.menu = m; if (this.stage && !(window as any).__cam) { this.setStage(false); this.setStage(true); } }
  /** Cho trang chỉnh nền: cảnh, camera, nhóm vật, danh sách object theo chỉ số item, và các diễn viên */
  stageApi() { const st = this.stage; return { scene: this.scene, camera: this.camera, dom: this.renderer.domElement, group: st?.g, items: (st?.g.userData.items ?? []) as (THREE.Object3D | undefined)[], actors: st ? { thief: st.thief.root, chaser: st.chaser.root, dazed: st.dazed.root, raider: st.raider.root } : null, held: st?.held ?? {}, parts: (role: keyof MenuData["actors"]) => (st ? this.partObjs(st[role]) : {}) }; }
  private buildStage(): THREE.Group {
    const g = new THREE.Group();
    const mat = (c: string) => new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD });
    const glow = (c: string) => new THREE.MeshBasicMaterial({ color: c });
    // sàn đá lát rêu (phong cách đền cổ trong rừng, nắng sáng)
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const c2 = cv.getContext("2d")!;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c2.fillStyle = (i + j) % 2 ? "#c9cfc4" : "#d6dccf"; c2.fillRect(j * 64, i * 64, 64, 64); if ((i * 3 + j * 5) % 4 === 0) { c2.fillStyle = "rgba(120,170,80,0.35)"; c2.fillRect(j * 64 + 4, i * 64 + 4, 22, 10); } c2.fillStyle = "#a7ae9f"; c2.fillRect(j * 64, i * 64, 64, 3); c2.fillRect(j * 64, i * 64, 3, 64); }
    const ft = new THREE.CanvasTexture(cv); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(12, 5); ft.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(60, 0.4, 20), new THREE.MeshToonMaterial({ map: ft, gradientMap: GRAD })); floor.position.set(8, -0.2, 2); floor.receiveShadow = true; g.add(floor);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(300, 200), mat("#6fbf4a")); grass.rotation.x = -Math.PI / 2; grass.position.set(8, -0.45, -40); grass.receiveShadow = true; g.add(grass);
    // mây
    const cloud = (x: number, y: number, z: number, k: number) => { for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(3 * k * (0.7 + (i % 3) * 0.2), 12, 8), glow("#ffffff")); m.position.set(x + (i - 2) * 3.2 * k, y + (i % 2) * 0.8, z); m.scale.y = 0.6; g.add(m); } };
    cloud(-30, 38, -90, 1.2); cloud(40, 44, -100, 1.5); cloud(8, 52, -110, 1);
    // đồi xa
    for (const [x, z, r, c] of [[-30, -70, 30, "#5fae45"], [20, -80, 38, "#4f9e3a"], [60, -65, 26, "#6bbd4f"], [-70, -60, 24, "#58a840"]] as const) { const h = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12), mat(c)); h.position.set(x, -r * 0.55, z); h.scale.y = 0.7; g.add(h); }
    // xu vàng rải trên sàn
    const coins: THREE.Mesh[] = [];
    for (let i = 0; i < 28; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), new THREE.MeshToonMaterial({ color: "#ffd23f", emissive: "#6a4a00", gradientMap: GRAD })); c.position.set(2 + Math.random() * 9, 0.03 + Math.random() * 0.02, -4.2 + Math.random() * 7); c.rotation.x = Math.PI / 2 * (Math.random() < 0.7 ? 0 : 1); g.add(c); coins.push(c); }
    // tiền giấy xanh rơi như confetti
    const bills: THREE.Mesh[] = [];
    for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshBasicMaterial({ color: i % 3 ? "#b6e68a" : "#9fd96f", side: THREE.DoubleSide })); m.position.set(1 + Math.random() * 12, Math.random() * 9, -3 + Math.random() * 8); m.userData.ph = Math.random() * 6.28; g.add(m); bills.push(m); }
    g.userData.bills = bills;
    const vl = new THREE.PointLight("#ffd35a", 10, 9, 1.6); vl.position.set(6, 2.6, -3.6); g.add(vl);
    // đền, cột, cây, rương, két: dùng model GLB (nạp xong mới thêm)
    const objs: (THREE.Object3D | undefined)[] = []; g.userData.items = objs;
    const items = this.menu.items;
    // R8: nạp từng loại model riêng, cái nào xong là hiện ngay (trước đây phải chờ cả bộ xong mới hiện)
    const byKey = new Map<string, number[]>();
    items.forEach((it, i) => { const l = byKey.get(it.k) ?? []; l.push(i); byKey.set(it.k, l); });
    for (const [key, idxs] of byKey) void loadMapModels([key]).then(() => {
      if (!g.parent && !g.userData.keep) return;
      for (const i of idxs) { const o = makeMenuObject(items[i]); if (!o) continue; o.userData.menuIdx = i; objs[i] = o; g.add(o); }
      this.onStageItems?.();
    });
    return g;
  }
  /** Ẩn/hiện cảnh menu (vd. khi vào phòng chọn skin) để hai cảnh không chồng lên nhau */
  private stageVisible(v: boolean) {
    const st = this.stage; if (!st) return;
    st.g.visible = v; for (const a of [st.thief, st.chaser, st.dazed, st.raider]) a.root.visible = v;
  }
  setStage(on: boolean) {
    if (!on) {
      const st = this.stage; if (!st) return;
      this.scene.remove(st.g); disposeTree(st.g);
      for (const v of [st.thief, st.chaser, st.dazed, st.raider]) { disposeAnimalView(v); this.scene.remove(v.root); }
      this.scene.background = st.saved.bg; const f = this.scene.fog as THREE.FogExp2; f.density = st.saved.fogD; f.color.copy(st.saved.fogC);
      this.hemi.intensity = st.saved.hemi; this.sun.intensity = st.saved.sun;
      this.mapGroup.visible = true; if (this.water) this.water.visible = true;
      this.stage = null; return;
    }
    if (this.stage) return;
    const f = this.scene.fog as THREE.FogExp2;
    const saved = { bg: this.scene.background as THREE.Color | THREE.Texture | null, fogD: f.density, fogC: f.color.clone(), hemi: this.hemi.intensity, sun: this.sun.intensity };
    const g = this.buildStage(); this.scene.add(g);
    const mk = (k: AnimalId, team: number) => { const v = makeAnimal(k, team, "", undefined, undefined, undefined, true); v.label.visible = false; this.scene.add(v.root); return v; };
    const A = this.menu.actors; const thief = mk(A.thief.a as AnimalId, 1), chaser = mk(A.chaser.a as AnimalId, 0), dazed = mk(A.dazed.a as AnimalId, 3), raider = mk(A.raider.a as AnimalId, 2);
    this.stage = { g, thief, chaser, dazed, raider, held: {}, coins: g.children.filter((o) => (o as THREE.Mesh).geometry instanceof THREE.CylinderGeometry && (o as THREE.Mesh).position.y < 0.1) as THREE.Mesh[], saved };
    for (const r of ["thief", "chaser", "dazed", "raider"] as const) this.rebuildHeld(r);
    f.color.set("#bfe3ff"); f.density = 0.004; this.hemi.intensity = saved.hemi * 1.1; this.sun.intensity = saved.sun * 1.1;
  }
  private drawStage(time: number, dt: number) {
    const st = this.stage!;
    this.scene.background = _stageBg; (this.scene.fog as THREE.FogExp2).color.set(this.menu.env.fog); (this.scene.fog as THREE.FogExp2).density = this.menu.env.fogD; this.hemi.intensity = st.saved.hemi * this.menu.env.light; this.sun.intensity = st.saved.sun * this.menu.env.light;
    this.mapGroup.visible = false; if (this.water) this.water.visible = false; if (this.show) this.show.visible = false;
    // Thú đứng yên (không chạy/đấm): chỉ mèo vẫy đuôi; thỏ bê rương, gấu ôm két bằng tư thế tay cố định
    const put = (v: AnimalView, x: number, z: number, ry: number, arms: [number, number] | null = null) => {
      v.root.position.set(x, 0.95, z); v.root.rotation.y = ry; v.root.visible = true; v.stars.visible = false;
      v.feet[0].position.set(-0.24, -0.9, 0.05); v.feet[1].position.set(0.24, -0.9, 0.05);
      for (const [arm, sx] of [[v.armR, -1], [v.armL, 1]] as const) {
        if (arms) arm.rotation.set(arms[0], 0, -sx * arms[1]); else arm.rotation.set(0, 0, sx * 0.04);
        arm.position.set(ARM.x * sx, ARM.y, 0.05).add(_v6.set(0, -0.17, 0).applyQuaternion(arm.quaternion));
      }
    };
    const A = this.menu.actors;
    const roles: [keyof MenuData["actors"], AnimalView, number, [number, number] | null][] = [
      ["thief", st.thief, 1, [-2.7, -0.35]], ["chaser", st.chaser, 0, [-1.25, 0.55]], ["dazed", st.dazed, 3, null], ["raider", st.raider, 2, null]];
    for (const [r, v, team, arms] of roles) {
      const d = A[r];
      this.restoreParts(v); // trả các bộ phận về tư thế gốc trước khi pose lại (tránh cộng dồn độ lệch mỗi khung hình)
      if (d.anim) {
        // thú chạy clip animation do người chỉnh chọn (Idle/Walk/Dance/Punch…), tốc độ theo d.speed
        v.root.position.set(d.p[0], d.p[1], d.p[2]); v.root.rotation.y = d.ry; v.root.visible = true; v.stars.visible = false;
        v.clip.force = d.anim as ClipName; const k = d.speed ?? 1;
        this.animateBody(v, this.fakeSnap(d.a as AnimalId, team), time * k, dt * k);
        v.root.position.set(d.p[0], d.p[1], d.p[2]); v.root.rotation.y = d.ry;
      } else { put(v, d.p[0], d.p[2], d.ry, arms); v.root.position.y = d.p[1]; }
      this.applyParts(v, d.parts);
    }
    if (st.dazed.tail) st.dazed.tail.rotation.y = Math.sin(time * 7) * 0.55;
    for (const c of st.coins) c.rotation.z = time * 2 + c.position.x;
    for (const m of (st.g.userData.bills as THREE.Mesh[]) ?? []) { m.position.y -= dt * 1.1; if (m.position.y < 0.1) m.position.y = 9; m.rotation.set(time * 1.5 + m.userData.ph, time + m.userData.ph, 0); m.position.x += Math.sin(time * 1.2 + m.userData.ph) * dt * 0.4; }
    if (!this.stageEdit) {
      const C = this.menu.cam, k = C.sway;
      this.camera.position.set(C.pos[0] + Math.sin(time * 0.35) * 0.3 * k, C.pos[1] + Math.sin(time * 0.5) * 0.05 * k, C.pos[2]);
      this.camera.lookAt(C.target[0] + Math.sin(time * 0.35) * 0.1 * k, C.target[1], C.target[2]);
    }
  }

  // ---- Phòng (cửa hàng skin): nền 2D locker room cho Shop + phòng 3D cho Profile ----
  private shopBgTex: THREE.Texture | null = null;
  private getShopBgTex(): THREE.Texture {
    if (!this.shopBgTex) {
      const tex = new THREE.TextureLoader().load("/assets/ui/shop-locker-bg.jpg");
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      this.shopBgTex = tex;
    }
    return this.shopBgTex;
  }
  private buildShopStage(): THREE.Group {
    const g = new THREE.Group();
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const ctx = cv.getContext("2d")!;
    const gr = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    gr.addColorStop(0, "rgba(38, 24, 12, 0.52)");
    gr.addColorStop(0.5, "rgba(38, 24, 12, 0.24)");
    gr.addColorStop(1, "rgba(38, 24, 12, 0)");
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 128, 128);
    const st = new THREE.CanvasTexture(cv);
    g.userData.shadowTexture = st;
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 1.55),
      new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(0, 0.085, 0.2);
    g.add(disc);
    const key = new THREE.PointLight("#fff5e4", 22, 14, 1.5);
    key.position.set(1.5, 4.4, 3.2);
    g.add(key);
    const fill = new THREE.PointLight("#dbeafe", 10, 12, 1.6);
    fill.position.set(-2.8, 3.0, 2.4);
    g.add(fill);
    return g;
  }
  private room: { g: THREE.Group; shopG: THREE.Group; view: AnimalView | null; animal: AnimalId; skin?: SkinId; bg: THREE.Color | THREE.Texture | null; fogD: number; yaw: number; dragging: boolean; lastX: number; manualUntil: number; cleanup?: () => void } | null = null;
  private buildRoom(): THREE.Group {
    const g = new THREE.Group();
    const mat = (c: string) => new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD });
    const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    // sàn ván gỗ
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const c2 = cv.getContext("2d")!;
    for (let i = 0; i < 8; i++) { c2.fillStyle = i % 2 ? "#b98a58" : "#c79764"; c2.fillRect(0, i * 32, 256, 32); c2.fillStyle = "#8a6238"; c2.fillRect(0, i * 32, 256, 2); c2.fillRect((i * 83) % 256, i * 32, 2, 32); }
    const ft = new THREE.CanvasTexture(cv); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(3, 3); ft.colorSpace = THREE.SRGBColorSpace;
    g.userData.floorTexture=ft;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 12), new THREE.MeshToonMaterial({ map: ft, gradientMap: GRAD })); floor.position.set(0, -0.15, 0); floor.receiveShadow = true; g.add(floor);
    box(16, 6, 0.3, "#8fd0d6", 0, 3, -5.8);              // tường sau
    box(0.3, 6, 12, "#7fbfc6", -7.9, 3, 0);              // tường trái
    box(0.3, 6, 12, "#7fbfc6", 7.9, 3, 0);               // tường phải
    box(16, 0.35, 0.4, "#f4efe4", 0, 0.18, -5.6);        // len chân tường
    box(0.4, 0.35, 12, "#f4efe4", -7.7, 0.18, 0); box(0.4, 0.35, 12, "#f4efe4", 7.7, 0.18, 0);
    // cửa sổ có nắng
    box(3.4, 2.6, 0.2, "#f4efe4", -2.6, 3.2, -5.6);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), new THREE.MeshBasicMaterial({ color: "#bfe8ff" })); win.position.set(-2.6, 3.2, -5.48); g.add(win);
    box(0.12, 2.2, 0.1, "#f4efe4", -2.6, 3.2, -5.45); box(3.0, 0.12, 0.1, "#f4efe4", -2.6, 3.2, -5.45);
    // thảm tròn
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.06, 48), mat("#e9657a")); rug.position.y = 0.03; rug.receiveShadow = true; g.add(rug);
    const rug2 = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.08, 48), mat("#fff1d6")); rug2.position.y = 0.04; g.add(rug2);
    for (const layer of [rug, rug2]) {
      layer.scale.set(.53, 1, .53);
      layer.position.z = .2;
    }
    // kệ sách + sách
    box(3.2, 0.2, 0.9, "#9b6b3c", 3.8, 2.2, -5.2);
    ["#e9657a", "#ffd23f", "#4aa3df", "#5be08a", "#b07cd6", "#ff9a2e"].forEach((c, i) => box(0.28, 0.7 + (i % 3) * 0.12, 0.6, c, 2.5 + i * 0.5, 2.65 + (i % 3) * 0.06, -5.2));
    box(3.2, 0.2, 0.9, "#9b6b3c", 3.8, 3.6, -5.2);
    box(0.6, 0.6, 0.6, "#ffd23f", 4.8, 3.98, -5.2);
    // khung tranh
    box(1.3, 1.0, 0.12, "#f4efe4", 6.2, 3.2, -5.65); box(1.1, 0.8, 0.14, "#ffb36b", 6.2, 3.2, -5.64);
    // hộp đồ chơi + đèn sàn
    box(0.9, 0.7, 0.9, "#4aa3df", -5.6, 0.35, -3.8); box(0.7, 0.5, 0.7, "#ffd23f", -5.5, 0.95, -3.7);
    box(0.12, 2.6, 0.12, "#6b4a2b", 5.8, 1.3, -2.6); const sh = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.6, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#ffe9a8", side: THREE.DoubleSide })); sh.position.set(5.8, 2.8, -2.6); g.add(sh);
    const warm = new THREE.PointLight("#ffd9a0", 18, 14, 1.6); warm.position.set(0, 4.5, 2); g.add(warm);
    const lamp = new THREE.PointLight("#ffe2a8", 8, 7, 1.8); lamp.position.set(5.8, 2.8, -2.4); g.add(lamp);
    return g;
  }
  /** Bật/tắt phòng. Khi bật: ẩn map, nền trong nhà, thú đứng trên thảm xoay nhẹ. */
  setRoom(on: boolean, animal: AnimalId = "bear", skin?: SkinId) {
    if (!on) {
      if (!this.room) return;
      this.room.cleanup?.();
      this.room.g.userData.floorTexture?.dispose();disposeTree(this.room.g);
      this.room.shopG.userData.shadowTexture?.dispose();disposeTree(this.room.shopG);
      if (this.roomOff) { this.camera.clearViewOffset(); this.roomOff = false; } this.scene.remove(this.room.g); this.scene.remove(this.room.shopG); if (this.room.view) { disposeAnimalView(this.room.view); this.scene.remove(this.room.view.root); }
      this.stageVisible(true);
      this.scene.background = this.room.bg as THREE.Color | THREE.Texture | null; (this.scene.fog as THREE.FogExp2).density = this.room.fogD;
      if (!this.stage) { this.mapGroup.visible = true; if (this.water) this.water.visible = true; if (this.show) this.show.visible = true; }
      this.room = null; return;
    }
    if (!this.room) {
      const r: NonNullable<GameScene["room"]> = { g: this.buildRoom(), shopG: this.buildShopStage(), view: null, animal, skin, bg: this.scene.background, fogD: (this.scene.fog as THREE.FogExp2).density, yaw: 0.08, dragging: false, lastX: 0, manualUntil: 0 };
      const onDown = (e: PointerEvent) => {
        if ((e.target as HTMLElement | null)?.closest(".shopflow,.shop-beast-info,.prof-right-panel,.prof-passport,.prof-topbar,button,input,select,a,dialog")) return;
        r.dragging = true; r.lastX = e.clientX; r.manualUntil = performance.now() + 3500;
      };
      const onMove = (e: PointerEvent) => {
        if (!r.dragging) return;
        r.yaw += (e.clientX - r.lastX) * 0.012;
        r.lastX = e.clientX;
        r.manualUntil = performance.now() + 3500;
      };
      const onUp = () => { r.dragging = false; };
      window.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      r.cleanup = () => {
        window.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };
      this.room = r;
      this.scene.add(this.room.g);
      this.scene.add(this.room.shopG);
      this.stageVisible(false);
      (this.scene.fog as THREE.FogExp2).density = 0;
      this.mapGroup.visible = false; if (this.water) this.water.visible = false; if (this.show) this.show.visible = false;
    }
    const r = this.room;
    if (!r.view || r.animal !== animal || r.skin !== skin || (!r.view.model && hasModel(animal))) {
      if (r.view) { disposeAnimalView(r.view); this.scene.remove(r.view.root); }
      r.animal = animal; r.skin = skin;
      r.view = makeAnimal(animal, 0, "", skin); r.view.label.visible = false;
      r.view.root.position.set(0, 0.95, 0.2);
      this.scene.add(r.view.root);
    }
    if (r.view) syncEquippedLoot(r.view, this.roomEquipped);
  }
  /** Hiệu ứng đang xem thử trong phòng Cửa hàng */
  roomFxSlots: FxSlots | undefined;
  /** Vật phẩm 3D đang đeo xem thử trong phòng Cửa hàng */
  roomEquipped: EquippedLootVisual | null = null;
  /** Khung tên xem thử trong phòng Cửa hàng (vẽ lên nhãn thú) */
  setRoomFrame(f?: FrameId) {
    const v=this.room?.view;if(!v)return;v.label.visible=!!f;
    if(!f||v.label.userData.previewFrame===f)return;
    v.label.removeFromParent();v.label.material.map?.dispose();v.label.material.dispose();
    const label=makeLabel('Bandit',TEAM_COLORS[0],f);label.position.y=2.05;label.userData.previewFrame=f;
    v.label=label;v.root.add(label);
  }
  private roomOff = false;
  roomCentered = false;
  roomSide: "right" | "left" = "right";
  private readonly roomAnchor = new THREE.Vector3();
  private drawRoom(time: number, dt: number) {
    const r = this.room!; if (!r.view) return;
    if (!r.view.model && hasModel(r.animal)) {
      const label = r.view.label;
      this.setRoom(true, r.animal, r.skin);
      if (label.visible && r.view) {
        r.view.root.remove(r.view.label);
        r.view.root.add(label);
        r.view.label = label;
      }
    }
    const v = r.view;
    v.root.rotation.y = r.yaw;
    v.root.position.x = 0;
    v.root.position.z = 0.2;
    const punching = !!this.roomFxSlots?.body_hand && time % 2.1 < 0.30;
    v.clip.force = undefined;
    const s = this.fakeSnap(r.animal, 0, { punching });
    this.animateBody(v, s, time, dt);
    v.root.position.y = 0.95;
    v.fxSlots = this.roomFxSlots;
    drawCosmeticFx(this.vfx, v, dt, time, s.punching, () => 0, true);
    syncEquippedLoot(v, this.roomEquipped);
    animateEquippedLoot(v, time);
    if (v.label.visible && v.label.userData.hasFrame) {
      const p = 1 + Math.sin(time * 3.6) * 0.035;
      v.label.scale.set(2.35 * p, 0.5 * p, 1);
      v.label.position.y = 2.05 + Math.sin(time * 2.8) * 0.04;
    }
    this.tickEmote(v);
    const portrait = innerWidth < 600 && innerHeight > innerWidth; // mobile: bảng cửa hàng che nửa dưới → đẩy thú lên và vào giữa
    const isLeft = this.roomSide === "left";
    const useShop2dBg = !isLeft && !this.roomCentered;
    r.g.visible = !useShop2dBg;
    // Keep the contact shadow on the rug, but use the extra lights only in the locker.
    for (const child of r.shopG.children) {
      if (child instanceof THREE.Light) child.visible = useShop2dBg;
    }
    if (useShop2dBg) {
      const bg = this.getShopBgTex();
      const img = bg.image as HTMLImageElement | undefined;
      if (img && img.width > 0 && img.height > 0) {
        const viewAspect = innerWidth / Math.max(1, innerHeight);
        const imgAspect = img.width / img.height;
        if (viewAspect > imgAspect) {
          const sy = imgAspect / viewAspect;
          bg.repeat.set(1, sy);
          bg.offset.set(0, (1 - sy) * 0.5);
        } else {
          const sx = viewAspect / imgAspect;
          bg.repeat.set(sx, 1);
          // Shift slightly right so the lockers & right-side props frame the beast cleanly
          bg.offset.set((1 - sx) * 0.65, 0);
        }
      }
      this.scene.background = bg;
    } else {
      this.scene.background = new THREE.Color("#cfe9ee");
    }
    if (!portrait && !this.roomCentered) {
      // Project the floor contact point into the free space reserved by the panels.
      const w = innerWidth, h = innerHeight;
      const compact = w < 960 || h <= 480;
      const targetX = isLeft ? (compact ? 206/844 : 274/1280) : (compact ? 530/844 : 791/1280);
      const targetY = isLeft ? (compact ? 187/390 : 401/720) : (compact ? 305/390 : 587/720);
      const distance = (isLeft ? 3.68 : compact ? 2.74 : 3.82) * Math.max(1, (compact ? 2.05 : 1.7) / (w / h));
      const angle = isLeft ? .32 : 0;
      this.camera.position.set(distance * Math.sin(angle), isLeft ? 1.95 : 1.65, distance * Math.cos(angle) + .2);
      v.root.rotation.y += angle;
      this.camera.lookAt(0, 1, .2);
      this.camera.updateMatrixWorld();
      this.camera.clearViewOffset();
      const anchor = this.roomAnchor.set(0, isLeft ? .08 : .14, .2).project(this.camera);
      this.camera.setViewOffset(w, h, ((1 + anchor.x) / 2 - targetX) * w, ((1 - anchor.y) / 2 - targetY) * h, w, h);
      this.roomOff = true;
      return;
    }
    const camX = this.roomCentered ? 0 : 1;
    this.camera.position.set(camX, useShop2dBg ? 1.68 : 2.05, portrait ? 10 : 6.2);
    this.camera.lookAt(camX, this.roomCentered ? 1.15 : 1.2, .2);
    if (portrait && !this.roomCentered) { const w = innerWidth, h = innerHeight; this.camera.setViewOffset(w, h, 0, h * 0.2, w, h); this.roomOff = true; }
    else if (this.roomOff) { this.camera.clearViewOffset(); this.roomOff = false; }
  }

  /** Replay/killcam: mỗi snapshot được đóng dấu bằng giờ đẩy vào → nội suy đúng ở mọi tốc độ phát */
  replayPush(s: Snapshot) { this.clockOff = null; this.pushSnapshot(s); }
  /** Thoát replay/killcam: bỏ đệm cũ để snapshot trực tiếp sau đó được đồng bộ lại đồng hồ */
  /** Vị trí hiển thị của một thú (replay/khán giả dùng thay cho truy cập nội bộ) */
  animalPos(id: string): [number, number, number] | null { const a = this.animals.get(id); return a ? [a.root.position.x, a.root.position.y, a.root.position.z] : null; }

  // ---- Khán đài (V4 §2.3A): tối đa 40 hình nhân quanh map, hiện cho cả người chơi lẫn khán giả ----
  private crowdMesh: THREE.InstancedMesh | null = null;
  private crowdDisc: THREE.Mesh | null = null;
  private crowdN = 0; private crowdHalf = 0;
  private crowdTeam: number[] = [];
  private crowdPrev = [0, 0, 0, 0]; private crowdPulse = [0, 0, 0, 0];
  private crowdT = 0;
  /** Pháo hoa từ donate: 10 chùm nổ rực rỡ ngay tầm mắt khắp đấu trường + vòng sáng 3D + mưa hoa giấy + rung nhẹ */
  donateFx() {
    const palette = ["#ffd166", "#ff4d6d", "#38bdf8", "#a855f7", "#34d399", "#fb923c", "#ffffff"];
    const shapes = ["star", "solar", "halo", "crystal"] as const;
    const half = Math.max(8, this.mapDef.half * 0.65);
    const focus = this.myId ? this.animalPos(this.myId) : null;
    for (let i = 0; i < 10; i++) {
      setTimeout(() => {
        const a = (i / 10) * Math.PI * 2 + Math.random() * 0.45;
        const r = i < 3 ? 2.5 + Math.random() * 4.5 : 4 + Math.random() * half;
        const cx = (i < 3 && focus ? focus[0] : 0) + Math.cos(a) * r;
        const cz = (i < 3 && focus ? focus[2] : 0) + Math.sin(a) * r;
        const cy = 4.2 + Math.random() * 5.2;
        const c1 = palette[i % palette.length];
        const c2 = palette[(i + 3) % palette.length];
        this.spawnSkillWave([cx, cy, cz], c1, 0.4, 4.2, 0.65, { tube: 0.14 });
        this.spawnSkillWave([cx, cy, cz], "#ffffff", 0.25, 2.8, 0.48, { tube: 0.08 });
        this.vfx.emitSprite([cx, cy, cz], shapes[i % shapes.length], c1, 32, 9.5, { up: 3.5, grav: 5, life: 1.55, size: 1.85 });
        this.vfx.emitSprite([cx, cy, cz], "star", c2, 24, 7.5, { up: 2, grav: 4, life: 1.35, size: 1.45 });
        // Mưa hoa giấy rơi xuống mặt sân để người chơi thấy rõ dù đang nhìn xuống
        this.vfx.burst([cx, cy + 1.5, cz], c1, 22, 6, { up: 1.5, grav: 2.2, life: 2.1, size: 1.5 });
        if (!settings.reduceMotion && i % 3 === 0) this.vfx.shake = Math.max(this.vfx.shake, 0.28);
        if (i % 2 === 0) sfx.deposit(0.75); else sfx.pop(0.65);
      }, i * 190);
    }
  }
  setCrowd(n: number, cheers: number[]) {
    this.crowdN = Math.min(40, Math.max(0, n));
    const tot = cheers.reduce((a, b) => a + b, 0);
    this.crowdTeam = Array.from({ length: this.crowdN }, (_, i) => { if (!tot) return -1; let acc = 0, x = ((i + 0.5) / Math.max(1, this.crowdN)) * tot; for (let t = 0; t < 4; t++) { acc += cheers[t]; if (x < acc) return t; } return 3; });
    for (let t = 0; t < 4; t++) if ((cheers[t] ?? 0) > this.crowdPrev[t]) {
      this.crowdPulse[t] = 1;
      const a = Math.random() * Math.PI * 2, r = this.mapDef.half + 6;
      this.vfx.burst([Math.cos(a) * r, 3, Math.sin(a) * r], TEAM_COLORS[t], 36, 6, { up: 8, life: 1.2 });
      sfx.deposit(0.5);
    }
    this.crowdPrev = [...cheers];
    this.ensureCrowd();
  }
  private ensureCrowd() {
    const half = this.mapDef.half;
    if (this.crowdMesh && this.crowdHalf !== half) { this.scene.remove(this.crowdMesh); this.crowdMesh.dispose(); this.crowdMesh = null; if (this.crowdDisc) { this.scene.remove(this.crowdDisc); this.crowdDisc = null; } }
    if (!this.crowdMesh && this.crowdN > 0) {
      this.crowdHalf = half;
      const disc = new THREE.Mesh(new THREE.RingGeometry(half + 4.2, half + 7.8, 64), new THREE.MeshLambertMaterial({ color: 0x5b5f77, side: THREE.DoubleSide }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = -1.2; this.scene.add(disc); this.crowdDisc = disc;
      const m = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.35, 0.7, 4, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), 40);
      m.frustumCulled = false; this.scene.add(m); this.crowdMesh = m;
    }
    if (this.crowdMesh) { this.crowdMesh.count = this.crowdN; if (this.crowdDisc) this.crowdDisc.visible = this.crowdN > 0; }
  }
  private _cm = new THREE.Matrix4(); private _cc = new THREE.Color();
  private updateCrowd(dt: number) {
    const m = this.crowdMesh; if (!m || !this.crowdN) return;
    this.crowdT += dt;
    for (let t = 0; t < 4; t++) this.crowdPulse[t] = Math.max(0, this.crowdPulse[t] - dt * 0.6);
    const r = this.crowdHalf + 6;
    for (let i = 0; i < this.crowdN; i++) {
      const a = (i / 40) * Math.PI * 2, team = this.crowdTeam[i] ?? -1;
      const bounce = team >= 0 ? Math.abs(Math.sin(this.crowdT * 7 + i)) * 0.6 * this.crowdPulse[team] : 0;
      this._cm.makeTranslation(Math.cos(a) * r, -0.4 + bounce, Math.sin(a) * r);
      m.setMatrixAt(i, this._cm);
      m.setColorAt(i, this._cc.set(team >= 0 ? TEAM_COLORS[team] : "#c9ccd8"));
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  /** Bỏ bộ đệm nội suy (quay lại từ tab ẩn: tránh nội suy qua khoảng trống dài) */
  flushSnapshots() { this.clockOff = null; this.snaps = []; this.slowMotion.reset(); this.photoFinishUntil = 0; this.suppressNextCue = true; }

  replayEnd() { this.flushSnapshots(); this.followOverride = null; this.freeCam = null; }
  /** Camera bám một người cụ thể (replay/killcam) */
  followOverride: string | null = null;
  private eliminationFollowId: string | null = null;
  get watchedPlayerId() { return this.eliminationFollowId; }
  followName: string | null = null;
  /** Camera tự do khi xem replay: điểm nhìn do người xem điều khiển (null = bám thú) */
  freeCam: THREE.Vector3 | null = null;
  private pendingLocalPunch = false;
  pushSnapshot(s: Snapshot) {
    // Live snapshots never rewind a mode round. replayPush explicitly clears the clock for seeking.
    const previous = this.latest?.modeState, incoming = s.modeState;
    if (this.clockOff !== null && previous && incoming &&
      (incoming.round < previous.round || (incoming.round === previous.round && s.time < this.latest!.time))) return;
    // Keep short server-confirmed strikes across hit-stop and skipped render frames.
    const localPunch = s.players.some(p => p.id === this.myId && p.punching);
    if (s.time < this.lastSnapTime) this.pendingLocalPunch = false;
    if (localPunch && !this.latest?.players.some(p => p.id === this.myId && p.punching)) this.pendingLocalPunch = true;
    this.latest = s;
    if (s.time < this.lastSnapTime) { this.slowMotion.reset(); this.photoFinishUntil = 0; }
    if (!settings.reduceMotion && !this.orbit && s.fx?.some(f => f.slowmo)) {
      const now = performance.now();
      const finish = s.fx.some(f => f.k === "photo_finish" && f.slowmo);
      this.slowMotion.trigger(now, finish);
      if (finish) this.photoFinishUntil = now + this.slowMotion.remaining(now);
    }
    for (const f of s.fx ?? []) this.playFx(f);
    // P9: nội suy theo đồng hồ server (snap.time) + độ lệch đồng hồ làm mượt, không phụ thuộc jitter thời điểm gói tới
    const sample = performance.now() - s.time * 1000;
    if (this.clockOff === null || s.time < this.lastSnapTime) this.clockOff = sample;
    else this.clockOff += (sample < this.clockOff ? 0.5 : 0.02) * (sample - this.clockOff);
    this.lastSnapTime = s.time;
    this.snaps.push({ at: s.time * 1000 + this.clockOff, s });
    if (this.snaps.length > 30) this.snaps.shift();
  }

  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private rim!: THREE.DirectionalLight;
  private night = false;
  private nightLights: THREE.PointLight[] = [];
  private basePR = 1; private curPR = 1; private slow = 0; private fast = 0;
  /** true = màn hình menu: camera quay quanh map + 4 thú trình diễn */
  orbit = false;
  private show: THREE.Group | null = null;
  private treasures = new Map<number, TreasureView>();
  private planes: { g: THREE.Group; t0: number; from: THREE.Vector3; to: THREE.Vector3 }[] = [];
  private clockOff: number | null = null;
  private lastSnapTime = 0;

  reset() {
    this.setFoam([], [], []);
    this.objectiveCues.reset();
    this.boatAudio.reset();
    this.mechanicCues.reset(); this.suppressNextCue = false; stopSoundscape();
    this.clockOff = null;
    this.slowMotion.reset();
    this.photoFinishUntil = 0;
    this.hitStopUntil = 0;
    this.impactTrauma = 0;
    this.camInit = false;
    for (const a of this.animals.values()) { if (a.rag) a.rag.dead = true; this.chaosVisuals.removeActor(a); disposeAnimalView(a); this.scene.remove(a.root); }
    this.chaosVisuals.reset();
    this.stepRag(0);
    for (const { body, hull } of this.coinInst) {
      body.count = hull.count = 0;
      body.visible = hull.visible = false;
    }
    for (const h of this.hazards.values()) this.scene.remove(h);
    this.hazards.clear();
    this.xray = false;
    this.animals.clear();
    for (const v of this.treasures.values()) { this.scene.remove(v.g); disposeTree(v.g); }
    this.treasures.clear();
    for (const pl of this.planes) { this.scene.remove(pl.g); disposeTree(pl.g); }
    this.planes = [];
    this.snaps = [];
    this.pendingLocalPunch = false;
    this.latest = null;
    this.collapsible.forEach(mesh=>{mesh.visible=true;});
    this.setArenaStates([]);this.animateMap(performance.now()/1000,0);
    this.bigHead = false;
    this.activeEvents.clear();
    this.camFovAdd = 0;
    this.setFog(false);
    this.fogEventDensity = 0;
  }

  /** Phát hiệu ứng + âm thanh, âm lượng giảm theo khoảng cách tới camera */
  playFx(f: Fx) {
    const d = this.camera.position.distanceTo(_v1.set(f.p[0], f.p[1], f.p[2]));
    const vol = Math.max(0.1, 1 - d / 40);
    const mine = f.id === this.myId || f.by === this.myId;
    const v = this.vfx;
    const view = f.id ? this.animals.get(f.id) : undefined;
    switch (f.k) {
      case "power_fire":
        v.emitSprite(f.p, f.v ? "flame" : "star", f.v ? "#ffad5b" : "#ff6570", 7, 3.8, { life: 0.25, size: 0.6 });
        sfx.throw(vol);
        if (mine) haptic("medium");
        break;
      case "explosion": {
        const local = this.latest?.players.find(p => p.id === this.myId)?.p ?? this.animalPos(this.myId);
        const radius = f.v ?? 4.5;
        const range = local ? Math.hypot(local[0] - f.p[0], local[1] - f.p[1], local[2] - f.p[2]) : Infinity;
        this.combatMesh(f.p, "ring", radius * 0.48, radius, 0.42);
        this.combatMesh(f.p, "fire", 0.15, radius * 0.43, 0.36, 1.1).renderOrder = 1;
        if (!settings.reduceMotion) {
          this.combatMesh(f.p, "smoke", 0.06, radius * 0.34, 0.76, 2.3, 0.44);
          this.combatMesh(f.p, "rays", 0.4, radius * 0.88, 0.39).renderOrder = 2;
          v.burst(f.p, "#ffbf42", 14, 7, { up: 6, life: 0.55, size: 0.55 });
        }
        if (local && range <= 12) {
          this.impactFeedback(Math.atan2(local[0] - f.p[0], local[2] - f.p[2]), range <= radius ? 0.75 : 0.38, false);
          if (range <= radius) haptic("heavy");
        }
        sfx.blast(vol);
        break;
      }
      case "photo_finish":
        if (!settings.reduceMotion) this.spawnSkillWave(f.p, "#ffd23f", 0.26, 3.2, 0.24);
        break;
      case "blower": {
        const yaw = f.yaw ?? 0, dx = Math.sin(yaw), dz = Math.cos(yaw);
        const start: [number, number, number] = [f.p[0] + dx * 0.6, f.p[1] + 0.15, f.p[2] + dz * 0.6];
        const speed = ((f.v ?? 5) - 0.6) / 0.42;
        v.emitSprite(start, "crescent", "#e8fcff", settings.reduceMotion ? 1 : 3, 1.1, { vx: dx * speed, vz: dz * speed, grav: 0, life: 0.42, size: 0.66 });
        for (const k of settings.reduceMotion ? [1] : [0.6, 1]) {
          this.spawnSkillWave(start, "#b3f4fc", 0.18, k, 0.42, { flat: false, yaw, vx: dx * speed * k, vz: dz * speed * k, tube: 0.038 });
        }
        sfx.jump(vol);
        if (mine) haptic("medium");
        break;
      }
      case "bomb_pass":
        v.emitSprite(f.p, "star", "#fd5266", 8, 3.4, { up: 2.6, life: 0.35 });
        sfx.bombBeep(vol, 0.35);
        if (mine) haptic("medium");
        break;
      case "bowling":
        v.emitSprite(f.p, "star", "#ffe373", 13, 7, { up: 3.2, life: 0.55, size: 0.9 });
        sfx.pop(vol); sfx.hit(vol);
        if (mine) { this.impactFeedback(f.yaw ?? this.camYaw, 0.62, false); haptic("medium"); }
        break;
      case "mimic_pop":
        v.emitSprite(f.p, f.v === 2 ? "smoke" : "star", "#e68872", 8, 3, { up: 1.4, life: 0.52 });
        sfx.pop(vol);
        if (mine) haptic("light");
        break;
      case "swing": {
        const wk = f.wk ?? "fish";
        const yaw = f.yaw ?? (view ? view.root.rotation.y : 0);
        const [color, radius, tilt] = this.weaponStroke(wk);
        this.spawnSlashArc(f.p, yaw, color, radius, Math.PI * (wk === "bat" ? 1.12 : 0.87), 0.29, tilt);
        if (wk === "lollipop" || wk === "plunger") sfx.pop(vol * 0.8);
        else sfx.throw(vol);
        break;
      }
      case "hit": {
        const wk = f.wk;
        if (view) view.flashUntil = performance.now() + (wk ? 170 : 120);
        const heavy = wk === "hammer" || wk === "bat" || (f.v ?? 0) >= 560;
        if (mine || (heavy && this.near(f.p, 9))) {
          this.impactFeedback(f.yaw ?? this.camYaw, mine ? (heavy ? 0.9 : 0.35) : 0.5, heavy);
        }
        if (wk) {
          const [color] = this.weaponStroke(wk);
          this.combatMesh(f.p, sparkGeometry(color), 0.18, heavy ? 2.1 : 1.35, 0.29);
          const sprite = wk === "fish" || wk === "balloon" ? "bubble" : wk === "lollipop" ? "heart"
            : wk === "plunger" ? "halo" : wk === "shovel" ? "crystal" : wk === "hammer" ? "crystal" : "star";
          v.emitSprite(f.p, sprite, color, settings.reduceMotion ? 2 : 5, 4.5, {
            up: wk === "shovel" ? 7 : 3, life: 0.46, size: 0.46,
            vx: Math.sin(f.yaw ?? 0) * 3, vz: Math.cos(f.yaw ?? 0) * 3,
          });
          if (wk === "hammer") sfx.daze(vol);
          if (sprite === "bubble" || sprite === "heart") sfx.pop(vol * 0.65);
        } else {
          v.burst(f.p, "#fff0bd", settings.reduceMotion ? 3 : 7, 4.5, { up: 2, life: 0.26 });
        }
        sfx.hit(vol);
        if (mine) haptic(heavy ? "medium" : "light");
        break;
      }
      case "daze":
        v.burst([f.p[0], f.p[1] + 1, f.p[2]], "#ffee55", 14, 2, { up: 3, grav: -4, life: 0.9 });
        if (mine && !settings.reduceMotion) this.vfx.shake = 0.8;
        sfx.daze(vol);
        break;
      case "pickup":
        v.burst(f.p, "#ffcc33", 6, 1.5, { up: 5, life: 0.4, size: 0.8 });
        if (mine) sfx.pickup(1);
        break;
      case "deposit":
        v.burst([f.p[0], f.p[1] + 1, f.p[2]], "#ffcc33", 30, 4, { up: 7, life: 0.9 });
        sfx.deposit(mine ? 1 : vol * 0.6);
        break;
      case "steal":
        v.burst([f.p[0], f.p[1] + 1, f.p[2]], "#4cd97b", 24, 5, { up: 6, life: 0.8 });
        sfx.steal(vol);
        break;
      case "ringout":
        v.burst([f.p[0], -2.8, f.p[2]], "#bfe6ff", 30, 4, { up: 9, life: 1 });
        sfx.ringout(vol);
        break;
      case "throw":
        v.burst(f.p, "#ffffff", 8, 3, { up: 2, life: 0.4 });
        sfx.throw(vol);
        break;
      case "jump":
        if (mine) sfx.jump(0.6);
        v.burst([f.p[0], f.p[1] - 0.9, f.p[2]], "#d9b38c", 5, 2, { up: 1, life: 0.35, size: 0.8 });
        break;
      case "pop":
        if (f.wk === "balloon") {
          this.combatMesh(f.p, sparkGeometry("#58dbff"), 0.1, 1.8, 0.33);
          v.emitSprite(f.p, "bubble", "#94eaff", settings.reduceMotion ? 5 : 13, 5, { up: 4, grav: 5, life: 0.68, size: 0.95 });
        } else {
          v.burst(f.p, "#ff5a5f", 16, 4, { up: 3, life: 0.5 });
        }
        sfx.pop(vol);
        break;
      case "crate":
        v.burst(f.p, "#a8794f", 18, 4, { up: 5, life: 0.6 });
        sfx.pickup(vol);
        break;
      case "lightning":
        v.burst([f.p[0], f.p[1] + 3, f.p[2]], "#fff7a8", 40, 2, { up: -14, grav: 0, life: 0.3, size: 1.4 });
        sfx.lightning(vol);
        if (mine && !settings.reduceMotion) this.vfx.shake = 1;
        break;
      case "shield":
        if (f.wk === "pan") {
          this.combatMesh(f.p, sparkGeometry("#ffbf39"), 0.2, 2.1, 0.32);
          this.spawnSkillWave(f.p, "#fff3bc", 0.16, 1.3, 0.31, { flat: false, yaw: view?.root.rotation.y ?? 0, tube: 0.045 });
        } else {
          v.burst(f.p, "#7fe7ff", 20, 4, { up: 3, life: 0.6 });
        }
        sfx.shield(vol);
        break;
    }
  }

  private skillWaves: Array<{
    mesh: THREE.Mesh;
    follow?: string;
    mat: THREE.MeshBasicMaterial;
    alpha?: number;
    sharedGeometry?: boolean;
    reusable?: boolean;
    age: number;
    dur: number;
    r0: number;
    r1: number;
    vx: number;
    vy: number;
    vz: number;
  }> = [];

  private weaponStroke(wk: string): [string, number, number] {
    switch (wk) {
      case "hammer": return ["#ff842e", 2.1, -0.63];
      case "bat": return ["#38bdf8", 1.9, 0.08];
      case "fish": return ["#52dfff", 1.6, 0.27];
      case "shovel": return ["#efac39", 1.8, 0.72];
      case "lollipop": return ["#ff5ca8", 1.5, -0.19];
      case "plunger": return ["#c084fc", 1.55, 0.11];
      case "balloon": return ["#70ebea", 1.35, -0.32];
      default: return ["#ffe3a1", 1.4, 0.05];
    }
  }

  private blastMeshes = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>();

  private prepareBlast() {
    this.blastMeshes.set("ring", this.makeStroke(sweepGeometry("#ff972e", 2 * Math.PI, 0)));
    this.blastMeshes.set("fire", this.makeStroke(plumeGeometry(false)));
    this.blastMeshes.set("smoke", this.makeStroke(plumeGeometry(true)));
    this.blastMeshes.set("rays", this.makeStroke(sparkGeometry("#ff9c26")));
    // Warm the real post-processing target once, including its format and sample count.
    for (const mesh of this.blastMeshes.values()) {
      mesh.frustumCulled = false;
      mesh.material.opacity = 0;
      mesh.onAfterRender = () => {
        mesh.onAfterRender = () => {};
        queueMicrotask(() => mesh.removeFromParent());
      };
      this.scene.add(mesh);
    }
  }

  private makeStroke(geo: THREE.BufferGeometry) {
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true,
      side: THREE.DoubleSide, depthWrite: false });
    mat.forceSinglePass = true;
    return new THREE.Mesh(geo, mat);
  }

  private combatMesh(at: [number, number, number], geo: THREE.BufferGeometry | "ring" | "fire" | "smoke" | "rays",
    r0: number, r1: number, dur: number, vy = 0, alpha = 0.98) {
    const base = typeof geo === "string" ? this.blastMeshes.get(geo)! : undefined;
    const mesh = typeof geo !== "string" ? this.makeStroke(geo)
      : base!.parent ? this.makeStroke(base!.geometry) : base!;
    const mat = mesh.material;
    mat.opacity = alpha;
    mesh.frustumCulled = true;
    mesh.position.set(...at);
    mesh.scale.setScalar(r0);
    this.scene.add(mesh);
    this.skillWaves.push({ mesh, mat, age: 0, dur, r0, r1, vx: 0, vy, vz: 0, alpha, sharedGeometry: !!base, reusable: mesh === base });
    return mesh;
  }

  private spawnSlashArc(
    at: [number, number, number],
    yaw: number,
    color: string,
    radius: number,
    arcRad: number,
    dur: number,
    tilt = 0,
  ) {
    const geo = sweepGeometry(color, arcRad, tilt);
    this.combatMesh(at, geo, radius * 0.48, radius, dur).rotation.y = yaw;
  }

  private spawnSkillWave(
    at: [number, number, number],
    color: string,
    r0: number,
    r1: number,
    dur: number,
    opts: { flat?: boolean; yaw?: number; vx?: number; vy?: number; vz?: number; tube?: number } = {},
  ) {
    const geo = new THREE.TorusGeometry(1, opts.tube ?? 0.085, 8, 28);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(at[0], at[1], at[2]);
    if (opts.flat !== false) {
      mesh.rotation.x = Math.PI / 2;
    } else if (opts.yaw !== undefined) {
      mesh.rotation.y = opts.yaw;
    }
    mesh.scale.setScalar(r0);
    this.scene.add(mesh);
    this.skillWaves.push({ mesh, mat, age: 0, dur, r0, r1, vx: opts.vx ?? 0, vy: opts.vy ?? 0, vz: opts.vz ?? 0 });
  }

  private updateSkillWaves(dt: number) {
    for (let i = this.skillWaves.length - 1; i >= 0; i--) {
      const w = this.skillWaves[i];
      w.age += dt;
      if (w.follow) {
        const actor = this.animals.get(w.follow);
        if (!actor?.root.visible || !actor.clip.divePrev && w.age > 0.2) w.age = w.dur;
        else {
          w.mesh.position.copy(actor.root.position);
          w.mesh.position.y -= 0.78;
        }
      }
      if (w.age >= w.dur) {
        this.scene.remove(w.mesh);
        if (!w.sharedGeometry) w.mesh.geometry.dispose();
        if (!w.reusable) w.mat.dispose();
        this.skillWaves.splice(i, 1);
        continue;
      }
      const k = w.age / w.dur;
      const ease = 1 - (1 - k) * (1 - k);
      w.mesh.scale.setScalar(w.r0 + (w.r1 - w.r0) * ease);
      w.mesh.position.x += w.vx * dt;
      w.mesh.position.y += w.vy * dt;
      w.mesh.position.z += w.vz * dt;
      w.mat.opacity = (w.alpha ?? 0.92) * (1 - k * k);
    }
  }

  /** Hiệu ứng 3D rõ rệt cho 27 kỹ năng thú: sóng xung kích, vòng năng lượng, vệt chạy, khiên cầu & tên chiêu nổi */
  playSkillFx(id: string, animal: AnimalId, at: [number, number, number], dir: [number, number]) {
    const sk = ANIMAL_SKILLS[animal];
    if (!sk) return;
    const d = this.camera.position.distanceTo(_v1.set(at[0], at[1], at[2]));
    const vol = Math.max(0.15, 1 - d / 42);
    const mine = id === this.myId;
    const view = this.animals.get(id);
    const now = performance.now();
    const col = sk.color || "#fbbf24";
    const yaw = Math.atan2(dir[0], dir[1]);

    if (view && (mine || sk.kind !== "stealth")) {
      this.bubbleOn(view, { text: `${tr(sk.name)}!` }, 1.45, 2.45, 0.92);
      view.flashUntil = now + 180;
    }

    const foot: [number, number, number] = [at[0], at[1] - 0.63, at[2]];
    if (sk.kind === "slam" || sk.kind === "roar") {
      const radius = sk.radius!;
      const angle = (sk.cone ?? 360) * Math.PI / 180;
      const heading = yaw + (sk.rear ? Math.PI : 0);
      const geo = sweepGeometry(col, angle, 0);
      const pull = animal === "koala";
      // Mark the authoritative outer edge immediately, even on inward pulls.
      this.combatMesh(foot, sweepGeometry(col,angle,0), radius,radius,0.52,0,0.55).rotation.y = heading;
      this.combatMesh(foot, geo, pull ? radius : sk.inner ?? radius * 0.72, pull ? 0.8 : radius, 0.46).rotation.y = heading;
      if (sk.inner) this.combatMesh(foot, sweepGeometry(col, angle, 0), sk.inner, sk.inner, 0.46);
      if (!settings.reduceMotion) {
        for (let i = 0; i < 9; i++) {
          const a = heading + ((i + 0.5) / 9 - 0.5) * angle;
          this.vfx.emitSprite([foot[0]+Math.sin(a)*radius,foot[1],foot[2]+Math.cos(a)*radius],
            animal === "hippo" ? "bubble" : pull ? "leaf" : "smoke", col, 1, 0.6, {
              up: 1.6, life: 0.39, size: 0.48,
              vx: pull ? -Math.sin(a)*7 : 0, vz: pull ? -Math.cos(a)*7 : 0,
            });
        }
      }
      if (sk.kind === "slam") sfx.hit(vol);
      else sfx.pop(vol);
      if (mine) haptic("medium");
    } else if (sk.kind === "leap" || sk.kind === "dash") {
      const sp = sk.dashSpeed ?? 6;
      this.vfx.emitSprite(foot, "smoke", col, settings.reduceMotion ? 2 : 6, 1.8, {
        vx: -dir[0]*sp*0.35, vz: -dir[1]*sp*0.35, up: 2.4, life: 0.36, size: 0.75,
      });
      if (sk.force && sk.radius && view) {
        this.combatMesh(foot, sweepGeometry(col,Math.PI,0), sk.radius,sk.radius,sk.rushSec ?? 0.32).rotation.y = yaw;
        this.skillWaves[this.skillWaves.length-1].follow = id;
      } else if (animal !== "unicorn") {
        this.spawnSlashArc(foot, yaw + (sp < 0 ? Math.PI : 0), col, 1, Math.PI * 0.8, 0.28);
      }
      if (animal === "unicorn") this.spawnSlashArc(foot, 0, col, sk.radius!, 2*Math.PI, 0.5);
      if (view && !settings.reduceMotion) {
        if (animal === "pig") view.rollPendingUntil = now + 600;
        view.skillTrailUntil = now + (sk.rushSec ?? sk.dur ?? 0.45) * 1000;
        view.skillTrailColor = col;
      }
      if (!settings.reduceMotion && mine) this.vfx.shake = Math.max(this.vfx.shake, 0.3);
      sfx.throw(vol);
    } else if (sk.kind === "shield") {
      const durMs = (sk.dur ?? 2.5) * 1000;
      this.spawnSlashArc(foot, 0, col, sk.radius ?? 1.3, 2*Math.PI, 0.43);
      if (view) {
        if (!view.skillShield) {
          const sGeo = new THREE.SphereGeometry(1.18, 18, 14);
          const sMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, depthWrite: false });
          view.skillShield = new THREE.Mesh(sGeo, sMat);
          view.skillShield.position.set(0, 0.05, 0);
          view.root.add(view.skillShield);
        }
        (view.skillShield.material as THREE.MeshBasicMaterial).color.set(col);
        view.skillShield.visible = true;
        view.skillShieldUntil = now + durMs;
        view.skillTrailUntil = now + durMs;
        view.skillTrailColor = col;
      }
      sfx.shield(vol);
    } else if (sk.kind === "heal") {
      const rad = sk.radius!;
      this.combatMesh(foot, sweepGeometry(col,2*Math.PI,0),rad,rad,0.65,0,0.55);
      this.spawnSlashArc(foot, 0, col, rad, 2*Math.PI, 0.62);
      this.vfx.emitSprite(foot, "star", "#70ffbf", settings.reduceMotion ? 4 : 12, 3, { up: 4, life: 0.65, size: 0.72 });
      if (view) { view.skillTrailUntil = now + 1800; view.skillTrailColor = "#34d399"; }
      sfx.deposit(vol * 0.85);
    } else if (sk.kind === "stealth") {
      this.vfx.emitSprite(at, "smoke", col, settings.reduceMotion ? 4 : 10, 2.6, { up: 1.8, life: 0.46, size: 1.1 });
      sfx.pop(vol);
    }
  }

  /** Biến thể đêm: ánh trăng, trời sao, đèn màu quanh két */
  setNight(on: boolean) {
    this.night = on;
    this.applyNight();
    const def = this.mapDef;
    if (!on && !usesAtmosphere(def) && def.sky !== "none") void loadSky(def.sky).then(t => {
      if (t && !this.night && this.mapDef === def && this.mapGroup.visible) this.scene.background = t;
    });
  }
  private applyNightEmissives() {
    const on = this.mapNight;
    this.mapGroup.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        if (x?.name?.startsWith("pf-night-")) {
          (x as THREE.MeshStandardMaterial).emissiveIntensity = on ? ((x.userData.pfNightIntensity as number | undefined) ?? 1) : 0;
        }
      }
    });
  }
  private applyNight() {
    const n = this.mapNight, def = this.mapDef;
    this.environment.configure(def, n);
    const indoor = def.indoorLight;
    this.hemi.intensity = indoor ? indoor.intensity : n ? 0.45 : 1.15;
    this.hemi.color.set(indoor?.ambient ?? (n ? "#8fa4ff" : "#fff4e6"));
    this.hemi.groundColor.set(n ? "#1e2442" : "#a69e94");
    this.sun.intensity = indoor ? indoor.intensity * 0.8 : n ? 0.8 : 2.3;
    if (indoor?.key) this.sun.color.set(indoor.key); else this.sun.color.copy(this.environment.light);
    this.rim.intensity = n ? 0.3 : 0.7;
    this.rim.color.set(n ? "#6880cc" : "#dbe8ff");
    (this.scene.fog as THREE.FogExp2).color.set(n ? "#0a0f2a" : def.theme.fog);
    if (usesAtmosphere(def)) this.scene.background = this.environment.horizon.clone();
    if (def.sky === "none" || (n && (def.sky === "space" || def.sky === "alien"))) {
      this.scene.background = new THREE.Color(n ? "#0a0f2a" : def.theme.sky);
    }
    this.applyNightEmissives();
    for (const l of this.nightLights) { this.scene.remove(l); l.dispose?.(); }
    this.nightLights = [];
    if (!n) return;
    if (this.showSellVaults) def.vaults.forEach(([x, y, z], t) => {
      const l = new THREE.PointLight(TEAM_COLORS[t], 90, 34, 1.6);
      l.position.set(x, y + 4, z);
      this.scene.add(l);
      this.nightLights.push(l);
    });
  }
  setFog(on: boolean) {
    if (this.fogEvent === on) return;
    this.fogEvent = on;
    this.fogUpdatedAt = performance.now();
  }

  private updateAtmosphericFog(arenaVisible: boolean, weatherAmount: number) {
    const worldFog = this.scene.fog as THREE.FogExp2;
    if (!arenaVisible) {
      this.atmosphereFog?.update(0, worldFog.density, worldFog.color, this.environment.direction, 0);
      return;
    }
    const map = this.mapDef;
    const indoor = map.enclosed || map.indoorBounds !== undefined || map.sky === "none";
    const preset = MAP_ATMOSPHERE_SCHEDULE[map.id];
    const night = this.mapNight ? 1 : preset?.nightRatio ?? 0;
    const ambient = (indoor ? 0 : (preset?.fogDensity ?? 0.0038) * 1.3 + weatherAmount * 0.0015) * settings.viewDist;
    const eventTarget = this.fogEvent ? 0.048 * settings.viewDist : 0;
    // Gameplay fog follows elapsed time even when rendering stalls or the visual clock is paused.
    const now = performance.now();
    this.fogEventDensity += (eventTarget - this.fogEventDensity) * (1 - Math.exp(-(now - this.fogUpdatedAt) * 0.004));
    this.fogUpdatedAt = now;
    const tintOverride = this.activeEvents.has("ice_floor") ? "#87aec6"
      : this.activeEvents.has("low_grav") ? "#3b2a66"
      : this.activeEvents.has("mega_knockback") ? "#7c2d12" : null;
    this.fogTint.set(tintOverride ?? map.theme.fog);
    if (!tintOverride && preset) this.fogTint.lerp(this.fogPalette.set(preset.fogColor), 0.32);
    if (!tintOverride && night > 0) this.fogTint.lerp(this.fogPalette.set("#253650"), night);
    worldFog.color.copy(this.fogTint).multiplyScalar(0.68);
    worldFog.density = Math.hypot(ambient, this.fogEventDensity);
    this.atmosphereFog?.update(ambient, this.fogEventDensity, worldFog.color,
      this.environment.direction, indoor || this.fogEvent || tintOverride ? 0 : 0.2 * (1 - night));
  }
  /** Bật/tắt hiệu ứng hình ảnh + camera cho các Sự kiện Hỗn loạn (Động Đất, Gió Lốc, Sàn Băng, Trọng Lực Thấp, Tăng Tốc, Đấm Siêu Văng) */
  setEvent(id: EventId, on: boolean) {
    if (on) this.activeEvents.add(id); else this.activeEvents.delete(id);
    if (id === "fog") this.setFog(on);
    if (id === "big_head") this.bigHead = on;
  }

  /** Nội suy giữa 2 snapshot quanh thời điểm (now - 100ms) */
  private sample(at: number): { a: Snapshot; b: Snapshot; k: number } | null {
    if (!this.snaps.length) return null;
    const t = at - INTERP_DELAY;
    for (let i = this.snaps.length - 1; i > 0; i--) {
      const A = this.snaps[i - 1], B = this.snaps[i];
      if (A.at <= t && t <= B.at) return { a: A.s, b: B.s, k: (t - A.at) / Math.max(1, B.at - A.at) };
    }
    const edge = t < this.snaps[0].at ? this.snaps[0].s : this.snaps[this.snaps.length - 1].s;
    return { a: edge, b: edge, k: 0 };
  }

  ctxLost = false;
  private timer: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null;
  private gpuQ: WebGLQuery | null = null; private gpuMs = 0; private cpuMs = 0; private postMs = 0;
  private frameNo = 0;
  private hitStopUntil = 0;
  private slowMotion = new SlowMotionClock();
  private photoFinishUntil = 0;
  photoFinishRemaining() { return settings.reduceMotion ? 0 : Math.max(0, this.photoFinishUntil - performance.now()); }
  private impactYaw = 0;
  private impactTrauma = 0;
  private impactFeedback(yaw: number, trauma: number, heavy: boolean) {
    if (settings.reduceMotion) return;
    if (heavy) this.hitStopUntil = performance.now() + HIT_STOP_MS;
    if (trauma >= this.impactTrauma) {
      this.impactYaw = yaw;
      this.impactTrauma = trauma;
    }
  }
  /** Điểm `p` cách thú của mình dưới `r` mét? (dùng cho hit-stop đòn gần) */
  near(p: [number, number, number], r: number): boolean { const me = this.animalPos(this.myId); return !!me && Math.hypot(me[0] - p[0], me[2] - p[2]) < r; }
  render(dt: number) {
    updateSoundscape({
      mapId: this.mapDef.id, hasWater: this.mapDef.below === 'water', night: this.night,
      inMatch: !this.orbit && this.latest !== null, rain: 0, snow: false, storm: 0, dawn: 0,
      windStrength: this.arenaStates.some(s => s.kind === 'wind_gust' && s.phase === 'active') ? 1 : 0.15,
      ...this.boatAudio.nearest(this.camFocus),
    });
    if (this.ctxLost || !this.renderer) return;
    if (this.podium) {
      if (this.podium.needsBackdrop) {
        const visible = [...this.animals.values()].filter(v=>v.root.visible);
        visible.forEach(v=>v.root.visible=false);
        try { this.renderFrame(); }
        finally { visible.forEach(v=>v.root.visible=true); }
      }
      this.renderer.info?.reset?.();
      this.podium.render(this.renderer,dt);
      return;
    }
    if (this.loadingStage?.ready) {
      this.renderer.info?.reset?.();
      this.loadingStage.render(this.renderer, dt);
      const bar = document.getElementById('loadbar');
      if (bar && !bar.classList.contains('vault-live')) bar.classList.add('vault-live');
      return;
    }
    // Static menu art covers the canvas. Avoid animating and submitting a hidden arena.
    if (this.orbit && !this.viewerHook && !this.stage && !this.room && document.body.classList.contains("bb-menu-2d-bg")) return;
    if(this.lobbyStage&&this.orbit){this.renderer.info?.reset?.();const t=performance.now()/1000;skinTimeU.value=t;setSkinTimeTSL(t);this.lobbyStage.render(this.renderer,dt);return;}
    if (matchMedia("(pointer:coarse)").matches && this.renderer.shadowMap) { this.renderer.shadowMap.autoUpdate = false; this.renderer.shadowMap.needsUpdate = (this.frameNo++ & 1) === 0; }
    const hitStopped = !settings.reduceMotion && performance.now() < this.hitStopUntil;
    const _rt0 = performance.now();
    this.vfx.beginCosmeticFrame();
    this.renderer.info?.reset?.();
    const now = performance.now();
    const useSlowMotion = !settings.reduceMotion && !this.orbit;
    const visualNow = useSlowMotion ? this.slowMotion.at(now) : now;
    const visualDt = useSlowMotion ? (visualNow - this.slowMotion.at(now - dt * 1000)) / 1000 : dt;
    const time = this.reviewClock ?? visualNow / 1000;
    groundTime.value = time;
    skinTimeU.value = time;
    setSkinTimeTSL(time);
    if (this.orbit && this.room && !this.viewerHook) {
      this.drawRoom(time, dt); this.vfx.update(dt);
      this.sun.target.position.set(0, 0, 0); this.sun.position.set(4, 8, 6);
      this.renderFrame(time);
      return;
    }
    if (this.orbit && this.viewerHook) { // ?viewer=animals: trang xem thú tự điều khiển camera/thú
      this.viewerHook(dt, time);
      this.vfx.update(dt);
    this.updateSkillWaves(dt);
      this.sun.target.position.set(0, 0, 0); this.sun.position.set(30, 50, 20);
      this.renderFrame(time);
      return;
    }
    if (this.viewerHook && this.stage) { this.setStage(false); if (this.show) this.show.visible = true; }
    if (this.orbit && this.stage && !this.viewerHook && !(window as any).__cam) {
      this.drawStage(time, dt); this.vfx.update(dt);
      this.sun.target.position.set(4, 0, 0); this.sun.position.set(-6, 14, 10);
      this.renderFrame(time);
      return;
    }
    if (this.orbit) {
      const a = time * 0.1;
      this.camera.position.set(Math.cos(a) * 26, 8, Math.sin(a) * 26);
      this.camera.lookAt(0, 2.5, 0);
      const dbg = (window as any).__cam;
      if (dbg) { this.camera.position.set(...(dbg.p as [number, number, number])); this.camera.lookAt(...(dbg.l as [number, number, number])); }
      this.updateLineup(time, dt);
      this.vfx.update(dt);
    this.updateSkillWaves(dt);
      this.sun.target.position.set(0, 0, 0); this.sun.position.set(30, 50, 20);
      this.animateMap(time, time);
      this.renderFrame(time);
      return;
    }
    const smp = this.sample(visualNow);
    if (smp) {
      if (!hitStopped) {
        const prev = this._prevMap; prev.clear();
        for (const p of smp.a.players) prev.set(p.id, p);
        const seen = this._seenS; seen.clear();
        for (const pb of smp.b.players) {
          const pa = prev.get(pb.id) ?? pb;
          seen.add(pb.id);
          // Local actions should not wait for the remote interpolation buffer.
          let pose = pb;
          if (pb.id === this.myId && this.latest) {
            const local = this.latest.players.find(p => p.id === pb.id);
            const punching = !!local && !local.dead && !local.dazed && (local.punching || this.pendingLocalPunch);
            if (punching !== pb.punching) pose = { ...pb, punching };
            this.pendingLocalPunch = false;
          }
          this.drawPlayer(pa, pose, smp.k, time, visualDt, smp.b.time);
        }
        for (const [id, v] of this.animals) if (!seen.has(id)) { if (v.rag) { v.rag.dead = true; } this.chaosVisuals.removeActor(v); disposeAnimalView(v); this.scene.remove(v.root); if (v.bub) { v.bub.tex.dispose(); v.bub.sp.material.dispose(); } this.animals.delete(id); }
        this.stepRag(visualDt);
      }
      this.drawCoins(smp.b, time);
      this.drawTreasures(smp.b, time, visualDt);
      this.chaosVisuals.draw(smp.a, smp.b, smp.k, time);
      const myView = this.myId ? this.animals.get(this.myId) : undefined;
      const mySnap = this.myId ? smp.b.players.find((p) => p.id === this.myId) : undefined;
      const pwKind = mySnap?.pw?.kind;
      const hasMelee = !!mySnap?.weapon && !pwKind;
      this.chaosVisuals.drawAimGuide(
        myView && mySnap && !mySnap.dead ? [myView.root.position.x, myView.root.position.y, myView.root.position.z] : null,
        this.camYaw,
        this.camPitch,
        pwKind,
        (x, z) => groundY(this.mapDef, x, z),
        hasMelee,
      );
      const xh = document.getElementById("crosshair");
      if (xh) {
        const showXh = !!(mySnap && !mySnap.dead && (pwKind || hasMelee || this.foamHolders.has(mySnap.id)));
        xh.classList.toggle("hidden", !showXh);
        if (showXh) {
          xh.style.setProperty("--xh", pwKind === "rocket" ? "#ff9550" : pwKind === "hot_potato" ? "#ff4d6d" : pwKind === "blower" ? "#57d9ed" : "#ffd23f");
          xh.classList.toggle("fire", !!mySnap?.punching);
        }
      }
      this.drawHazards(smp.b.hazards ?? [], time);
      const z = smp.b.zone;
      this.zoneLine.visible = z != null;
      if (z != null) this.zoneLine.scale.set(z, 1, z);
      for (const m of this.collapsible) m.visible = !smp.b.collapsed || Math.sin(time * 20) > 0.6;
      const scored=this.objectiveCues.update(smp.b.modeState,smp.b.time);
      if(scored&&!this.suppressNextCue&&!this.orbit)triggerMechanicAudio('objective_score');
      this.setArenaStates(smp.b.mechanics ?? [], smp.b.collapsed,smp.a.mechanics??[],smp.k);
      this.animateMap(time, smp.b.time);
      if(this.showSellVaults)smp.b.vaults.forEach((v, i) => {
        const m = this.vaults[i];
        if(!m)return;
        m.scale.y = 0.9 + Math.min(0.6, v.bank * 0.12);
        const flash = v.cracked && Math.sin(time * 10) > 0 ? "#ff0000" : "#000000";
        (m.material as THREE.MeshToonMaterial).emissive.set(flash);
        for (const tm of (m.userData.teamMats ?? []) as THREE.MeshStandardMaterial[]) tm.emissive.set(flash);
      });
    }
    this.updatePlanes();
    this.updateCrowd(visualDt);
    // Camera bám người chơi
    // Khán giả: camera theo người chơi đang được chọn (Tab để đổi)
    const specIds = this.animals.has(this.myId) ? null : [...this.animals.keys()].filter((id) => !id.startsWith("decoy"));
    const byNameId = this.followName ? [...this.animals.entries()].find(([, av]) => av.labelText === this.followName)?.[0] ?? null : null;
    this.eliminationFollowId = this.latest ? eliminationCameraTarget(this.latest, this.myId, this.eliminationFollowId) : null;
    const followId = this.followOverride && this.animals.has(this.followOverride)
      ? this.followOverride
      : byNameId
        ? byNameId
        : specIds
          ? specIds[((this.spectateIdx % Math.max(1, specIds.length)) + Math.max(1, specIds.length)) % Math.max(1, specIds.length)]
          : this.eliminationFollowId ?? this.myId;
    const me = followId ? this.animals.get(followId) : undefined;
    const target = this.freeCam ? _v1.copy(this.freeCam) : me ? _v1.copy(me.root.position) : _v1.set(0, 0, 0);
    // Làm mượt góc xoay & zoom camera theo exponential damping (không phụ thuộc FPS, hết giật/cứng)
    const [focusX, focusY, focusZ] = this.camSpring;
    if (!this.camInit || this.camFocus.distanceToSquared(target) > 100) {
      this.camFocus.copy(target);
      focusX.x = target.x; focusY.x = target.y; focusZ.x = target.z;
      focusX.v = focusY.v = focusZ.v = 0;
      this.camYawCur = this.camYaw;
      this.camPitchCur = this.camPitch;
      this.camZoomCur = this.camZoom;
      this.camInit = true;
    } else {
      const kAng = 1 - Math.exp(-dt * 24);
      let dYaw = this.camYaw - this.camYawCur;
      dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
      this.camYawCur += dYaw * kAng;
      this.camPitchCur += (this.camPitch - this.camPitchCur) * kAng;
      this.camZoomCur += (this.camZoom - this.camZoomCur) * (1 - Math.exp(-dt * 10));
      smoothDamp(focusX, target.x, 0.12, dt);
      smoothDamp(focusY, target.y, 0.18, dt);
      smoothDamp(focusZ, target.z, 0.12, dt);
      this.camFocus.set(focusX.x, focusY.x, focusZ.x);
    }
    const off = _v2.set(
      -Math.sin(this.camYawCur) * Math.cos(this.camPitchCur),
      Math.sin(this.camPitchCur),
      -Math.cos(this.camYawCur) * Math.cos(this.camPitchCur),
    );
    const fx = this.camFocus;
    // C1: bắn tia từ điểm nhìn ra vị trí camera mong muốn; trúng vật chắn thì kéo camera lại gần mượt mà, nới ra từ từ
    const training = this.mapDef.id === PRACTICE_MAP.id;
    const want = (training ? THREE.MathUtils.clamp(10.55 / this.camera.aspect, 5.15, 7.5) : 7.5) * this.camZoomCur;
    const hitT = this.camRayLimit(fx.x, fx.y + 1.4, fx.z, off.x, off.y, off.z, want + 0.4);
    const goal = Math.max(0.05, Math.min(want, hitT - 0.35));
    // Pull in immediately: damping through an occluder exposes its far side for several frames.
    this.camLen = goal < this.camLen ? goal : this.camLen + (goal - this.camLen) * (1 - Math.exp(-dt * 5));
    this.camera.position.set(fx.x + off.x * this.camLen, fx.y + 1.4 + off.y * this.camLen, fx.z + off.z * this.camLen);
    // Keep the first weapon labels below the training card in short landscape windows.
    const aimHeight = training ? (innerHeight <= 540 ? 1.83 : 1.42) : 1.2;
    this.camera.lookAt(fx.x, fx.y + aimHeight, fx.z);
    this.updateMotionBlur(dt);
    if (this.vfx.shake > 0) {
      // C3: rung mượt theo thời gian (tổng sin lệch pha), biên độ ∝ trauma² → không phụ thuộc FPS
      const k = this.vfx.shake * this.vfx.shake * 0.3;
      this.camera.position.x += (Math.sin(time * 41) + Math.sin(time * 27.3 + 1.7)) * 0.5 * k;
      this.camera.position.y += (Math.sin(time * 37 + 0.6) + Math.sin(time * 23.1 + 3.1)) * 0.5 * k;
    }
    if (settings.reduceMotion) this.impactTrauma = 0;
    if (this.impactTrauma > 0) {
      const shake = this.impactTrauma ** 2 * (0.65 + 0.35 * Math.cos(time * 62)) * 0.32;
      this.camera.position.x += Math.sin(this.impactYaw) * shake;
      this.camera.position.z += Math.cos(this.impactYaw) * shake;
      this.impactTrauma = Math.max(0, this.impactTrauma - 3.8 * dt);
    }
    // Hiệu ứng camera + đấu trường trực quan cho các Sự kiện Hỗn loạn đang hoạt động
    const wantFovAdd = this.activeEvents.has("turbo_rush") ? 7 : 0;
    if (Math.abs(wantFovAdd - this.camFovAdd) > 0.05) {
      this.camFovAdd += (wantFovAdd - this.camFovAdd) * Math.min(1, dt * 6);
      this.camera.fov = settings.fov + this.camFovAdd;
      this.camera.updateProjectionMatrix();
    }
    if (this.activeEvents.size > 0) {
      if (this.activeEvents.has("quake") && !settings.reduceMotion) {
        const pulse = 0.55 + 0.45 * Math.abs(Math.sin(time * 9.5));
        this.camera.position.x += Math.sin(time * 53) * 0.24 * pulse;
        this.camera.position.y += Math.cos(time * 47) * 0.22 * pulse;
      }
      if (this.activeEvents.has("wind") && !settings.reduceMotion) {
        this.camera.rotation.z += Math.sin(time * 4.2) * 0.035;
      }
      this.evFxT += dt;
      if (this.evFxT >= 0.14) {
        this.evFxT = 0;
        const cx = fx.x, cz = fx.z;
        if (this.activeEvents.has("quake")) {
          const rx = cx + (Math.random() - 0.5) * 18, rz = cz + (Math.random() - 0.5) * 18;
          this.vfx.burst([rx, 0.3, rz], "#a88b6c", 8, 5.5, { up: 5.5, grav: 14, life: 0.75, size: 1.1 });
        }
        if (this.activeEvents.has("wind")) {
          const rx = cx + (Math.random() - 0.5) * 20, rz = cz + (Math.random() - 0.5) * 20;
          this.vfx.emitSprite([rx, 1.2 + Math.random() * 3.5, rz], "wisp", "#e0f2fe", 6, 12, { up: 0.6, grav: 0, life: 0.7, size: 1.4 });
        }
        if (this.activeEvents.has("ice_floor")) {
          const rx = cx + (Math.random() - 0.5) * 22, rz = cz + (Math.random() - 0.5) * 22;
          this.vfx.emitSprite([rx, 5 + Math.random() * 3, rz], "snow", "#bae6fd", 5, 1.2, { up: -1.5, grav: 1.4, life: 1.8, size: 1.2 });
        }
        if (this.activeEvents.has("low_grav")) {
          const rx = cx + (Math.random() - 0.5) * 20, rz = cz + (Math.random() - 0.5) * 20;
          this.vfx.emitSprite([rx, 0.4, rz], "halo", "#c084fc", 4, 1.5, { up: 5.5, grav: -1.5, life: 1.4, size: 1.25 });
        }
        if (this.activeEvents.has("turbo_rush")) {
          const rx = cx + (Math.random() - 0.5) * 14, rz = cz + (Math.random() - 0.5) * 14;
          this.vfx.emitSprite([rx, 1.0, rz], "bolt", "#fde047", 4, 8, { up: 1.5, grav: 1, life: 0.5, size: 1.15 });
        }
        if (this.activeEvents.has("mega_knockback")) {
          const rx = cx + (Math.random() - 0.5) * 16, rz = cz + (Math.random() - 0.5) * 16;
          this.vfx.emitSprite([rx, 0.8, rz], "flame", "#fb7185", 5, 3.5, { up: 3.5, grav: 0.5, life: 0.8, size: 1.2 });
        }
      }
    }
    constrainIndoorCamera(this.camera.position,this.mapDef);
    // Shake can move the final ray across a column even when its unshaken ray was clear.
    const finalOffset=_v2.set(this.camera.position.x-fx.x,this.camera.position.y-fx.y-1.4,this.camera.position.z-fx.z);
    const finalDistance=finalOffset.length();
    if(finalDistance>0.001){
      finalOffset.divideScalar(finalDistance);
      const clear=this.camRayLimit(fx.x,fx.y+1.4,fx.z,finalOffset.x,finalOffset.y,finalOffset.z,finalDistance);
      if(clear<finalDistance){
        const safe=Math.max(0,clear-.35);
        this.camera.position.set(fx.x+finalOffset.x*safe,fx.y+1.4+finalOffset.y*safe,fx.z+finalOffset.z*safe);
      }
    }
    this.vfx.update(visualDt);
    this.updateSkillWaves(visualDt);
    // bóng đi theo nhân vật, snap theo texel để không nhấp nháy
    const stp = 56 / this.sun.shadow.mapSize.x;
    const sx = Math.round(target.x / stp) * stp, sz = Math.round(target.z / stp) * stp;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx + 30, 50, sz + 20);
    this.cpuMs += (performance.now() - _rt0 - this.cpuMs) * 0.1;
    this.adaptResolution(dt);
    this.renderFrame(time);
  }

  /** Khoảng cách đến vật chắn tĩnh đầu tiên trên tia (o + t·d), t ∈ [0,max]; không có thì trả max */
  private camRayLimit(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): number {
    let best = indoorRayLimit({x:ox,y:oy,z:oz},{x:dx,y:dy,z:dz},max,this.mapDef);
    for (const b of this.camBoxes) {
      let t0 = 0, t1 = best;
      // slab theo 3 trục
      if (Math.abs(dx) < 1e-6) { if (ox < b.x0 || ox > b.x1) continue; } else { let a = (b.x0 - ox) / dx, c = (b.x1 - ox) / dx; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (Math.abs(dy) < 1e-6) { if (oy < b.y0 || oy > b.y1) continue; } else { let a = (b.y0 - oy) / dy, c = (b.y1 - oy) / dy; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (Math.abs(dz) < 1e-6) { if (oz < b.z0 || oz > b.z1) continue; } else { let a = (b.z0 - oz) / dz, c = (b.z1 - oz) / dz; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (t0 > 0.05 && t0 < best) best = t0; // điểm nhìn nằm trong hộp (t0≈0) thì bỏ qua: đang đứng trên/sát mép
    }
    return best;
  }

  stats() {
    const info = (this.renderer as { info?: { render?: { calls?: number; triangles?: number }; memory?: { geometries?: number; textures?: number } } } | null)?.info;
    const calls = info?.render?.calls ?? 0;
    const tri = info?.render?.triangles ?? 0;
    const geo = info?.memory?.geometries ?? 0;
    const tex = info?.memory?.textures ?? 0;
    return `calls ${calls} · tri ${(tri / 1000).toFixed(0)}k · PR ${this.curPR.toFixed(2)} · CPU ${this.cpuMs.toFixed(1)}ms (vẽ ${this.postMs.toFixed(1)}) · GPU ${this.timer ? this.gpuMs.toFixed(1) + "ms" : "n/a"} · geo ${geo} tex ${tex}`;
  }

  /** Áp preset đồ hoạ + bóng + độ phân giải động từ Cài đặt */
  applyQuality() {
    const updates: Array<() => void> = [];
    this.scene.traverse(o => { if (o.userData.updateAnimalFur) updates.push(o.userData.updateAnimalFur); });
    updates.forEach(update => update());
    const coarse = isMobilePlatform;
    const maxPR = coarse ? 1.5 : 2;
    this.basePR = Math.max(0.5, Math.min(maxPR, Math.min(devicePixelRatio, coarse ? 1.25 : 2) * settings.renderScale));
    this.curPR = Math.min(this.curPR || this.basePR, this.basePR);
    if (!settings.dynamicRes) this.curPR = this.basePR;
    if (this.renderer && this.renderer.getPixelRatio() !== this.curPR) this.renderer.setPixelRatio(this.curPR);
    const size = SHADOW_SIZE[settings.shadowQ];
    // Three caches shadow texture bindings by light ID. Resizing a live node shadow
    // destroys textures still referenced by the old bindings (black WebGPU frames).
    if (this.externalRenderer && (this.sun.castShadow !== (size > 0) || (size > 0 && this.sun.shadow.mapSize.x !== size))) {
      const previous = this.sun;
      this.sun = previous.clone();
      this.sun.target = previous.target;
      this.scene.remove(previous);
      this.scene.add(this.sun);
      previous.dispose();
    }
    this.sun.castShadow = size > 0;
    if (size) {
      this.sun.shadow.bias = 0;
      this.sun.shadow.normalBias = Math.min(0.08, (56 / size) * 2);
    }
    if (size && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      if (!this.externalRenderer) {
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
      }
    }
    OUTLINE.visible = settings.outline;
    this.scene.traverse(object=>{const mesh=object as THREE.Mesh;if(mesh.isMesh)for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])if(material.userData.outline)material.visible=settings.outline;});
    rimU.value = settings.rim ? 1 : 0;
    this.vfx?.setScale(settings.particles);
    this.camera.fov = settings.fov;
    this.post?.set(settings.bloom && !settings.reduceMotion, settings.grading, environmentTier(settings), settings.painterly && !settings.reduceMotion);
    if (this.mapDef && this.lastWaterQ !== this.waterTier) { this.lastWaterQ = this.waterTier; this.buildWater(); }
    if (this.externalRenderer && this.postTSL) {
      this.postTSL.setTier(this.qualityTierName, this.isWebGPUBackend);
    }
    this.resize();
  }

  /** P3 + B8: độ phân giải động theo NGÂN SÁCH thời gian khung (p95 của 90 khung gần nhất, không phải trung bình) — hạ nhanh, nâng chậm.
   *  Nếu đã ở mức thấp nhất mà vẫn vượt ngân sách kéo dài (máy nóng) → gọi onHot một lần (bật chế độ chống nóng). */
  onHot: (() => void) | null = null;
  private ft = new Float32Array(90); private ftN = 0; private ftAt = 0; private hotFor = 0; private hotFired = false;
  private p95() { const n = Math.min(this.ftN, 90); if (n < 30) return 0; const a = Array.from(this.ft.subarray(0, n)).sort((x, y) => x - y); return a[Math.min(n - 1, Math.floor(n * 0.95))]; }
  private adaptResolution(dt: number) {
    this.ft[this.ftN++ % 90] = dt;
    if (!settings.dynamicRes) return;
    const budget = settings.fpsCap > 0 ? 1 / settings.fpsCap : 1 / 60; // ngân sách khung = mục tiêu thật (giới hạn FPS), không phải 60 cố định
    this.ftAt += dt;
    if (this.ftAt < 0.5) return;
    this.ftAt = 0;
    const p = this.p95(); if (!p) return;
    if (p > budget * 1.45) { this.slow += 0.5; this.fast = 0; } else if (p < budget * 1.12) { this.fast += 0.5; this.slow = Math.max(0, this.slow - 0.5); } else this.fast = Math.max(0, this.fast - 0.25);
    let pr = this.curPR;
    if (this.slow >= 1.5) { pr = Math.max(0.7, pr - 0.15); this.slow = 0; }
    else if (this.fast >= 6) { pr = Math.min(this.basePR, pr + 0.1); this.fast = 0; }
    const now = performance.now();
    if (pr !== this.curPR && now - this.prChangedAt > (pr < this.curPR ? 2500 : 10000)) { this.prChangedAt = now; this.curPR = pr; this.renderer.setPixelRatio(pr); this.resize(); } // hysteresis: hạ nhanh, nâng chậm
    // máy nóng: đã ở mức tối thiểu mà p95 vẫn > 1,6 × ngân sách trong 20 giây liên tục
    if (this.curPR <= 0.71 && p > budget * 1.6) this.hotFor += 0.5; else this.hotFor = Math.max(0, this.hotFor - 1);
    if (this.hotFor >= 20 && !this.hotFired) { this.hotFired = true; this.onHot?.(); }
  }
  private prChangedAt = 0;

  private footprintFloor = (x: number, z: number, y: number) => {
    let top: number | null = null;
    for (const b of this.mapDef.boxes) {
      if (b.ghost || b.kind === "wall") continue;
      const t = b.pos[1] + b.size[1] / 2;
      if (Math.abs(t - y) >= 0.32 || (top !== null && t <= top)) continue;
      if (Math.abs(x - b.pos[0]) <= b.size[0] / 2 && Math.abs(z - b.pos[2]) <= b.size[2] / 2) top = t;
    }
    return top;
  };

  private drawPlayer(a: PlayerSnap, b: PlayerSnap, k: number, time: number, dt: number, snapshotTime = 0) {
    let v = this.animals.get(b.id);
    if (!v || v.labelText !== b.name || v.animal !== b.animal || v.skin !== b.skin || v.frame !== b.frame || v.avatar !== b.avatar || (!v.model && hasModel(b.animal))) {
      if (v) { if (v.rag) v.rag.dead = true; this.chaosVisuals.removeActor(v); disposeAnimalView(v); this.scene.remove(v.root); }
      v = makeAnimal(b.animal, b.team, b.name, b.skin, b.frame, b.fx, false, b.avatar);
      if (this.mapDef.id === PRACTICE_MAP.id && b.id === this.myId) {
        v.label.position.y = b.animal === "rabbit" ? 1.62 : 1.26;
        v.label.scale.multiplyScalar(.7);
      }
      this.animals.set(b.id, v);
      this.scene.add(v.root);
    }
    const hidden = b.invis && b.team !== this.myTeam;
    v.root.visible = !b.dead && !hidden;
    const frost = this.arenaStates.some(s => s.kind === 'survival' && s.hazard === 'snow') ? b.exposure ?? 0 : 0;
    let shell = v.root.userData.frost as ReturnType<typeof makeFrost> | undefined;
    if (frost && !shell) {
      shell = makeFrost();
      v.root.userData.frost = shell;
      v.root.add(shell);
    }
    if (shell) {
      shell.visible = frost > 0;
      shell.material.opacity = b.hazardKO ? .52 : .16 + .22 * frost;
      shell.scale.set(.60 + .22*frost, .17 + .95*frost, .60 + .22*frost);
      shell.position.y = shell.scale.y - .97;
    }
    v.fx = b.fx; v.fxSlots = b.fxSlots;
    syncEquippedLoot(v, b.equippedItem);
    const holdingFoam = this.foamHolders.has(b.id) && !b.dead;
    if (holdingFoam && !v.foamGun) {
      const gun = mapModels.get("blaster/blaster-a")?.clone(true);
      if (gun && v.fish.parent) {
        gun.position.copy(v.fish.position);
        gun.position.x -= 0.12;
        gun.position.y += 0.12;
        gun.position.z += 0.18;
        gun.rotation.y = Math.PI;
        gun.scale.setScalar(1.35);
        v.fish.parent.add(gun);
        v.foamGun = gun;
      }
    }
    if (v.foamGun) v.foamGun.visible = holdingFoam;
    v.sockets.hand.visible = !holdingFoam && !b.weapon && !b.pw;
    if (v.root.visible) {
      animateEquippedLoot(v, time);
    }
    const nowMs = performance.now();
    if (!settings.reduceMotion && v.skillTrailUntil && nowMs < v.skillTrailUntil && v.root.visible) {
      const p = v.root.position;
      this.vfx.burst([p.x + (Math.random() - 0.5) * 0.45, p.y - 0.35 + Math.random() * 0.7, p.z + (Math.random() - 0.5) * 0.45], v.skillTrailColor ?? "#fbbf24", 1, 1.8, { up: 1.6, grav: -2, life: 0.38, size: 1.05 });
    }
    if (v.skillShield) {
      const on = !!v.skillShieldUntil && nowMs < v.skillShieldUntil;
      v.skillShield.visible = on;
      if (on) {
        const pulse = 1 + Math.sin(time * 12) * 0.05;
        v.skillShield.scale.setScalar(pulse);
      }
    }
    v.fish.visible = !holdingFoam && !!(b.weapon || b.pw);
    if (b.weapon && !b.pw) {
      const wk = b.wk ?? "fish";
      showMatchWeapon(v, wk);
      if (v.model) {
        // Vung vũ khí rõ nét theo từng loại (búa/xẻng bổ mạnh từ trên xuống, gậy/cá/kẹo quét ngang rộng)
        const sp = Math.min(1, dt * 22);
        const isHeavy = wk === "hammer" || wk === "shovel";
        const isSweep = wk === "bat" || wk === "fish" || wk === "lollipop";
        const tgtX = b.punching ? (isHeavy ? 2.15 : isSweep ? 1.45 : 1.75) : (isHeavy ? 0.32 : 0.55) + Math.sin(time * 6 + v.phase) * 0.08;
        const tgtY = b.punching ? (isSweep ? -1.35 : 0.15) : 0;
        const tgtZ = b.punching ? (isSweep ? -0.95 : -0.35) : -0.22;
        const tgtS = b.punching ? 1.24 : 1.0;
        v.fish.rotation.x += (tgtX - v.fish.rotation.x) * sp;
        v.fish.rotation.y += (tgtY - v.fish.rotation.y) * sp;
        v.fish.rotation.z += (tgtZ - v.fish.rotation.z) * sp;
        v.fish.scale.setScalar(v.fish.scale.x + (tgtS - v.fish.scale.x) * sp);
      }
    }
    if (b.pw) {
      for (const weapon of Object.values(v.weapons)) weapon.visible = false;
      v.fish.rotation.set(v.model ? 0.45 : 1.1, 0, v.model ? -0.22 : 0);
      v.fish.scale.setScalar(1);
    }
    this.chaosVisuals.actor(v, b, snapshotTime, this.serverTime(), b.id === this.myId || this.near(b.p, 9));
    // S07: thấy địch mang tiền xuyên tường trong 15m
    const xr = this.xray && b.team !== this.myTeam && b.treasure && this.latest && (() => {
      const me = this.latest.players.find((x) => x.id === this.myId);
      return me ? Math.hypot(me.p[0] - b.p[0], me.p[2] - b.p[2]) < 15 : false;
    })();
    (v.bag.material as THREE.Material).depthTest = !xr;
    v.bag.renderOrder = xr ? 999 : 0;
    v.root.position.set(a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k);
    const qa = _qa.set(a.q[0], a.q[1], a.q[2], a.q[3]), qb = _qb.set(b.q[0], b.q[1], b.q[2], b.q[3]);
    v.root.quaternion.copy(qa.slerp(qb, k));
    const ov = b.id === this.myId && !b.dazed && !b.hazardKO ? this.override?.() : null;
    if (ov) {
      v.root.position.set(...ov.pos);
      _qa.setFromAxisAngle(_UP, ov.yaw);
      v.root.quaternion.slerp(_qa, 1 - Math.exp(-dt * 18));
    }
    const flashing = performance.now() < v.flashUntil;
    (v.body.material as THREE.MeshToonMaterial).emissive.set(flashing ? "#ffffff" : (b.skin && SKINS[b.skin].glow) || "#000000");
    v.root.scale.set(b.scale * (flashing ? 1.15 : 1), b.scale * (flashing ? 0.85 : 1), b.scale * (flashing ? 1.15 : 1));
    v.head.scale.setScalar(this.bigHead ? 1.8 : 1);
    v.head.position.y = HEAD_Y;
    if (b.id === this.myId) this.updatePracticeRack?.(v.root.position);
    // Wait for interpolated movement before rolling. Rotate only the model so the
    // nameplate, camera and physical body stay upright throughout the skill.
    if (v.rollPendingUntil && nowMs <= v.rollPendingUntil && b.diving && v.model && !settings.reduceMotion) {
      if (!v.rollPivot) {
        v.rollPivot = new THREE.Group();
        v.root.add(v.rollPivot);
        v.rollPivot.add(v.model.root);
      }
      v.rollStarted = time;
      v.rollPendingUntil = undefined;
    }
    if (v.rollPivot && v.rollStarted !== undefined) {
      const phase = Math.min(1, (time - v.rollStarted) / ANIMAL_SKILLS.pig.rushSec!);
      const done = phase >= 1 || b.dazed || b.dead || settings.reduceMotion;
      v.rollPivot.rotation.x = done ? 0 : phase * Math.PI * 2;
      v.rollPivot.position.y = done ? 0 : -0.18 * Math.sin(phase * Math.PI);
      if (done) v.rollStarted = undefined;
    }
    this.animateBody(v, b, time, dt);
    const hazard = this.arenaStates.find(s => s.kind === 'survival');
    if (hazard?.kind === 'survival' && v.root.visible) {
      const pos = v.root.position;
      if (b.hazardKO && hazard.hazard !== 'snow') {
        const start = v.root.userData.koStart ??= time;
        const fall = settings.reduceMotion ? .65 : THREE.MathUtils.clamp((time-start)*2,0,1);
        v.root.rotateZ(fall * 1.35);
        pos.y -= fall * .42;
      } else delete v.root.userData.koStart;
      if (!settings.reduceMotion && time >= (v.root.userData.nextMist ?? 0)) {
        if (frost > 0 && !b.hazardKO) {
          this.vfx.burst([pos.x,pos.y+.55,pos.z+.3], '#dcfaff', 3, .42, {up:.35,grav:0,life:.45,size:.7});
          v.root.userData.nextMist = time + .65;
        } else if (hazard.hazard === 'water' && hazard.height > pos.y-.9*b.scale && hazard.height < pos.y+.65*b.scale &&
                   (b.v ? Math.hypot(b.v[0],b.v[2]) > 1 : Math.hypot(b.p[0]-a.p[0],b.p[2]-a.p[2]) > .05)) {
          this.vfx.burst([pos.x,hazard.height+.06,pos.z], '#c1f6ff', 4, 1.2, {up:1.4,grav:-6,life:.36,size:.65});
          v.root.userData.nextMist = time + .18;
        }
      }
    }
    if (v.root.visible && v.root.position.distanceToSquared(this.camera.position) < 42 ** 2) {
      if (b.punching) v.root.updateMatrixWorld();
      drawCosmeticFx(this.vfx, v, dt, time, b.punching, this.footprintFloor);
    }
    if (!settings.reduceMotion && !b.dead && !b.dazed && v.feel) {
      v.root.quaternion.multiply(_qa.setFromAxisAngle(_v1.set(0, 0, 1), v.feel.lean.x));
      const stretch = v.feel.squash.x;
      v.root.scale.y *= 1 + stretch;
      v.root.scale.x *= 1 / Math.sqrt(1 + stretch);
      v.root.scale.z *= 1 / Math.sqrt(1 + stretch);
    }
    this.ragLife(v, b);
    v.bag.visible = false; // túi xu cũ: thay bằng rương Kho Báu (drawTreasures)
    v.stars.visible = b.dazed;
    v.stars.rotation.z = time * 4;
    v.ring.visible = b.marked;
    v.label.material.depthTest = false;
    { const far = v.root.position.distanceToSquared(this.camera.position) > 55 * 55; if (far !== !!v.labelFar) { v.labelFar = far; v.label.visible = !far; } } // B6: tên ở xa khó đọc → ẩn
    this.tickEmote(v);
  }

  /** Ragdoll Rapier: bật khi choáng (nếu còn chỗ), tắt dần khi hết choáng. Pose được ghi đè sau animateBody trong stepRag(). */
  private ragLife(v: AnimalView, b: PlayerSnap) {
    if (!ragdollReady() || v.model || !this.ragOn || settings.reduceMotion) return;
    if (b.dazed && !v.rag && !v.dazeAnim?.outlierFallback && ragdollSlotsFree() > 0 && v.root.visible) {
      v.rag = new Ragdoll(v.root, { torso: v.torso, head: v.head, armR: v.armR, armL: v.armL, footR: v.feet[0], footL: v.feet[1] }, _v8.copy(v.vel).clampLength(0, 12));
      this.ragList.push(v.rag);
    } else if (!b.dazed && v.rag && !v.rag.ending) {
      v.rag.ending = true;
    }
    if (v.rag && v.dazeAnim) {
      if (v.rag.outlierFallback) v.dazeAnim.outlierFallback = true;
    }
  }
  private stepRag(dt: number) {
    if (!this.ragList.length) return;
    stepRagdolls(dt, this.ragList);
    for (const r of this.ragList) r.apply();
    this.ragList = this.ragList.filter((r) => {
      if (!r.dead) return true;
      r.dispose();
      for (const v of this.animals.values()) if (v.rag === r) v.rag = undefined;
      return false;
    });
  }
  viewerHook?: (dt: number, time: number) => void;
  ragOn = true;
  private ragList: Ragdoll[] = [];

  /**
   * "Ragdoll hình ảnh": tay, đầu, thân là lò xo phản ứng theo gia tốc; khi choáng lò xo mềm hẳn → tay chân rũ, lắc lư.
   * Chỉ để nhìn, không ảnh hưởng gameplay (đúng mục 5.3: phần chi do client tự mô phỏng).
   */
  animateBody(v: AnimalView, b: PlayerSnap, time: number, dt: number) {
    if (dt <= 0) return;
    const pos = v.root.position;
    // dịch chuyển tức thời (hồi sinh / snap snapshot): bỏ qua, không biến thành vận tốc khổng lồ làm tay-đầu-ragdoll văng lên trời
    if (v.prevPos && v.prevPos.distanceToSquared(pos) > 2.5 * 2.5) {
      v.prevPos.copy(pos); v.vel.set(0, 0, 0); v.feel = undefined;
    }
    const newVel = v.prevPos ? _v2.copy(pos).sub(v.prevPos).divideScalar(dt) : _v2.set(0, 0, 0);
    if (newVel.lengthSq() > 40 * 40) newVel.setLength(40);
    const acc = _v3.copy(newVel).sub(v.vel).divideScalar(dt);
    v.vel.lerp(newVel, 1 - Math.exp(-dt * 42));
    if (v.prevPos) v.prevPos.copy(pos); else v.prevPos = pos.clone();
    const fwd = _v4.set(0, 0, 1).applyQuaternion(v.root.quaternion);
    const right = _v5.set(1, 0, 0).applyQuaternion(v.root.quaternion);
    const aF = THREE.MathUtils.clamp(acc.dot(fwd), -60, 60);
    const aR = THREE.MathUtils.clamp(acc.dot(right), -60, 60);
    const speed = Math.hypot(v.vel.x, v.vel.z);
    const grounded = Math.abs(v.vel.y) < 1.5;
    if (settings.reduceMotion || b.dead || b.dazed || b.hang) v.feel = undefined;
    else {
      const vy = b.v?.[1] ?? v.vel.y;
      const feel = (v.feel ??= { lean: { x: 0, v: 0 }, squash: { x: 0, v: 0 }, lastVy: vy });
      smoothDamp(feel.lean, THREE.MathUtils.clamp(-aR * 0.006, -0.22, 0.22), 0.105, dt);
      if (feel.lastVy <= 1.5 && vy > 2.5) feel.squash.v = 5;
      if (feel.lastVy < -2 && Math.abs(vy) < 1.5) feel.squash.v = -Math.min(7, -feel.lastVy * 0.8);
      feel.lastVy = vy;
      smoothDamp(feel.squash, 0, 0.13, dt);
    }
    v.phase += dt * (4 + speed * 2.2) * (speed > 0.5 && grounded ? 1 : 0);
    const swing = Math.sin(v.phase) * Math.min(1, speed / 5);
    const dazed = b.dazed;
    const dazeState = (v.dazeAnim ??= createDazeAnimState());
    const localVelX = v.vel.dot(right);
    const localVelZ = v.vel.dot(fwd);
    const dazePose = stepDazeAnim(dazeState, dazed, dt, localVelX, localVelZ, {
      reduceMotion: settings.reduceMotion,
      ragdollOutlier: !!v.rag?.outlierFallback,
      torsoFrontDotUp: v.rag && !v.rag.dead ? v.rag.torsoFrontDotUp() : undefined,
    });
    if (v.rag) v.rag.driveGain = dazePose.ragdollDrive;
    const dazeVisual = dazePose.blend > 0.001;
    const [kk, cc] = dazed ? [18, 1.8] : [160, 14];
    const sp = v.sp;
    const wob = dazed ? Math.sin(time * 7) * 0.4 : 0;
    stepSpring(sp.armR, dazeVisual ? dazePose.armRPitch : b.hang ? -2.9 : b.grabbing ? -1.4 : b.punching ? -1.55 : swing * 0.9 - aF * 0.012 + wob, kk, cc, dt);
    stepSpring(sp.armL, dazeVisual ? dazePose.armLPitch : b.hang ? -2.9 : b.grabbing ? -1.4 : -swing * 0.9 - aF * 0.012 - wob, kk, cc, dt);
    stepSpring(sp.armOut, dazeVisual ? dazePose.armOut : b.carry > 80 ? 0.3 : 0.05 + Math.abs(aR) * 0.005, kk, cc, dt);
    stepSpring(sp.head, dazeVisual ? dazePose.headPitch : -aF * 0.006, dazed ? 25 : 120, dazed ? 2 : 12, dt);
    stepSpring(sp.headSide, dazeVisual ? dazePose.headRoll : THREE.MathUtils.clamp(aR * 0.006, -0.15, 0.15), dazed ? 25 : 120, dazed ? 2 : 12, dt);
    stepSpring(sp.lean, dazeVisual ? dazePose.spinePitch : THREE.MathUtils.clamp(speed * 0.03 + aF * 0.004, -0.25, 0.3), dazed ? 45 : 90, dazed ? 6 : 12, dt);

    v.armR.rotation.x = sp.armR.x;
    v.armL.rotation.x = sp.armL.x;
    v.armR.rotation.z = -sp.armOut.x;
    v.armL.rotation.z = sp.armOut.x;
    v.armR.position.z = 0.05 + (b.punching ? 0.55 : 0);
    v.head.rotation.x = sp.head.x;
    v.head.rotation.z = sp.headSide.x;
    v.body.rotation.x = sp.lean.x;
    v.body.rotation.z = dazeVisual ? dazePose.spineRoll * dazePose.blend : 0;
    if (v.tail) { // đuôi: vẫy theo nhịp chạy, bị quán tính kéo ngược gia tốc, rũ khi choáng
      v.tail.rotation.y = dazed ? Math.sin(time * 2) * 0.15 : Math.sin(v.phase * 0.5 + time * 2) * (0.12 + Math.min(0.35, speed * 0.05)) + aR * 0.004;
      v.tail.rotation.x = dazed ? 0.35 : THREE.MathUtils.clamp(aF * 0.004, -0.25, 0.25);
    }
    v.feet[0].position.z = 0.05 + swing * 0.3;
    v.feet[1].position.z = 0.05 - swing * 0.3;
    v.feet[0].position.y = -0.9 + Math.max(0, Math.sin(v.phase)) * 0.12 * Math.min(1, speed / 3);
    v.feet[1].position.y = -0.9 + Math.max(0, -Math.sin(v.phase)) * 0.12 * Math.min(1, speed / 3);
    this.applyClip(v, b, speed, grounded, dazed, dt);
    if (dazeVisual) {
      // Procedural daze/get-up slump keeps blocky fallback visibly dazed even without Rapier ragdoll
      v.torso.position.y += dazePose.rootDropY * dazePose.blend;
      v.torso.rotation.x += dazePose.spinePitch * dazePose.blend * 0.55;
      v.torso.rotation.z += dazePose.spineRoll * dazePose.blend * 0.55;
    }
    if (v.model) {
      v.model.mixer?.update(dt);
      if (v.model.byClip && v.model.current) {
        const motion = settings.reduceMotion ? 0 : 1;
        finishRigPose(v.model, sp.lean.x * 0.3 * motion, sp.head.x * 0.22 * motion, sp.headSide.x * 0.28 * motion);
        if (dazeVisual) applyDazeRigPose(v.model, dazePose);
      }
      if (!v.model.byClip) {
        playAnim(v.model, dazed ? "daze" : speed > 1 ? "run" : "idle");
        v.model.root.rotation.x = dazeVisual ? dazePose.spinePitch * dazePose.blend : sp.lean.x;
        v.model.root.rotation.z = dazeVisual ? dazePose.spineRoll * dazePose.blend : 0;
      }
    }
  }

  /** Clip UAL (đã retarget lên 6 bộ phận) pha trộn lên pose lò xo: chọn clip theo trạng thái, cross-fade 0.15s. */
  private applyClip(v: AnimalView, b: PlayerSnap, speed: number, grounded: boolean, dazed: boolean, dt: number) {
    if (!clipsReady() && !v.model?.byClip) return;
    if (v.model && !v.model.byClip) return;
    const c = v.clip;
    // Vertical velocity also falls close to zero at the top of a jump.
    if (c.airT > 0) {
      c.groundT = Math.abs(v.vel.y) < 0.45 ? c.groundT + dt : 0;
      grounded = c.groundT >= 0.075;
    }
    let want: ClipName; let loopRate = 1;
    if (b.punching && !c.punchPrev) c.punchAlt = !c.punchAlt; // cạnh lên của đấm → đổi tay, bắt đầu lại clip
    const punchClip: ClipName = c.punchAlt ? "Punch_Cross" : "Punch_Jab";
    const punchRising = b.punching && !c.punchPrev;
    const speciesAttack = !!v.model?.rig && !b.weapon && !b.pw;
    const diveRising = !!b.diving && !c.divePrev;
    c.punchPrev = b.punching;
    c.divePrev = !!b.diving;
    if (dazed) want = "Hit_Head";
    else if (b.diving) want = v.rollStarted !== undefined ? "Idle_Loop" : "Roll";
    else if (!speciesAttack && (b.punching || (c.name === punchClip && c.t < clipDuration(punchClip) * 0.7))) want = punchClip;
    else if (b.grabbing) want = "Push_Loop";
    else if (!grounded) { c.airT += dt; want = v.vel.y > 1.5 && c.airT < 0.5 ? "Jump_Start" : "Jump_Loop"; }
    else if (speed > 6.5) { want = "Sprint_Loop"; loopRate = Math.min(1.5, speed / 7.5); }
    else if (speed > 3.3) { want = "Jog_Fwd_Loop"; loopRate = speed / 4.5; }
    else if (speed > 0.5) { want = "Walk_Loop"; loopRate = Math.max(0.6, speed / 2); }
    else want = "Idle_Loop";
    if (grounded) {
      if (!dazed && !b.diving && !b.grabbing && (c.airT > 0.12 || (c.name === "Jump_Land" && c.t < 0.18))) want = "Jump_Land";
      c.airT = 0;
      c.groundT = 0;
    }
    if (c.force) { want = c.force; loopRate = 1; }
    const restart = punchRising || diveRising;
    if (v.model?.byClip) {
      if (punchRising && speciesAttack && !dazed && !b.dead && !b.diving && !b.grabbing && !c.force) {
        playSpeciesAttack(v.model, ANIMAL_ATTACK[v.animal], c.punchAlt);
      } else if (v.model.attack && (dazed || b.dead || b.diving || b.grabbing)) {
        v.model.attack.fadeOut(0.06);
        v.model.attack = undefined;
      }
      if (want !== c.name) { c.name = want; c.t = 0; }
      c.t += dt * loopRate;
      playClip(v.model, want, loopRate, (!speciesAttack && punchRising) || diveRising);
      return;
    }
    if (want !== c.name || restart) {
      c.fromPose.torso.copy(v.pose.torso); c.fromPose.head.copy(v.pose.head); c.fromPose.armR.copy(v.pose.armR); c.fromPose.armL.copy(v.pose.armL);
      c.fromPose.footR.copy(v.pose.footR); c.fromPose.footL.copy(v.pose.footL); c.fromPose.rootY = v.pose.rootY; c.fromPose.rootZ = v.pose.rootZ;
      c.name = want; c.t = 0; c.fade = 0;
    }
    c.t += dt * loopRate; c.fade = Math.min(1, c.fade + dt / 0.15);
    if (!sampleClip(c.name, c.t, v.tgt)) return;
    v.pose.torso.copy(v.tgt.torso); v.pose.head.copy(v.tgt.head); v.pose.armR.copy(v.tgt.armR); v.pose.armL.copy(v.tgt.armL);
    v.pose.footR.copy(v.tgt.footR); v.pose.footL.copy(v.tgt.footL); v.pose.rootY = v.tgt.rootY; v.pose.rootZ = v.tgt.rootZ;
    if (c.fade < 1) { blendPose(c.fromPose, v.pose, c.fade); const f = c.fromPose; v.pose.torso.copy(f.torso); v.pose.head.copy(f.head); v.pose.armR.copy(f.armR); v.pose.armL.copy(f.armL); v.pose.footR.copy(f.footR); v.pose.footL.copy(f.footL); v.pose.rootY = f.rootY; v.pose.rootZ = f.rootZ; }
    const w = dazed ? 0.45 : 0.9, p = v.pose;
    _qi.identity();
    // thân: xoay + nhô (clip biên độ người → giảm 0.8)
    v.torso.quaternion.copy(_qi).slerp(p.torso, 0.8);
    v.torso.position.set(0, p.rootY, p.rootZ);
    // đầu theo thân, cộng xoay riêng của clip lên xoay lò xo
    // clip dáng người hay nghiêng/xoay đầu mạnh → chỉ giữ gật đầu nhẹ, bỏ nghiêng sang bên (roll) và giảm xoay ngang
    _eh.setFromQuaternion(p.head, "YXZ"); _eh.set(THREE.MathUtils.clamp(_eh.x * 0.6, -0.35, 0.35), THREE.MathUtils.clamp(_eh.y * 0.3, -0.2, 0.2), 0, "YXZ");
    v.head.quaternion.premultiply(_qj.setFromEuler(_eh).slerp(_qi, 1 - w));
    v.head.position.set(0, HEAD_Y, 0).applyQuaternion(_qk.copy(v.torso.quaternion)).add(_v6.set(0, p.rootY, p.rootZ));
    // tay: quay quanh vai (cao hơn tâm tay 0.17) chứ không quanh tâm
    for (const [arm, qd, sx] of [[v.armR, p.armR, -1], [v.armL, p.armL, 1]] as const) {
      const t = _qj.copy(arm.quaternion).slerp(qd, w);
      arm.quaternion.copy(t);
      arm.position.set(ARM.x * sx, ARM.y, 0.05 + (arm === v.armR && b.punching ? 0.2 : 0)).add(_v6.set(0, -0.17, 0).applyQuaternion(t)).add(_v7.set(0, p.rootY, p.rootZ));
    }
    // chân: vị trí rest + delta mắt cá (khuếch đại nhẹ vì chân thú ngắn)
    const FS = 1.5;
    const fd = (d: THREE.Vector3) => _v7.copy(d).multiplyScalar(FS).set(THREE.MathUtils.clamp(_v7.x, -0.08, 0.08), THREE.MathUtils.clamp(_v7.y, -0.02, 0.16), THREE.MathUtils.clamp(_v7.z, -0.2, 0.2));
    v.feet[0].position.lerp(_v6.set(-0.24, -0.9, 0.05).add(fd(p.footR)), w);
    v.feet[1].position.lerp(_v6.set(0.24, -0.9, 0.05).add(fd(p.footL)), w);
  }

  private drawHazards(list: Hazard[], time: number) {
    const seen = this._seenN; seen.clear();
    for (const h of list) {
      seen.add(h.id);
      let o = this.hazards.get(h.id);
      if (!o) {
        o = new THREE.Group();
        if (h.k === "balloon") {
          const b = withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), toon("#ff5a5f")));
          b.scale.y = 1.2;
          const str = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
          str.position.y = -1;
          o.add(b, str);
        } else if (h.k === "crate") {
          const box = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), toon("#c68642")));
          const band1 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 1.0), toon("#ffd23f"));
          const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 1.0), toon("#ffd23f"));
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.75, 1.05, 24),
            new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = -0.45;
          o.add(box, band1, band2, ring);
        } else {
          for (let i = 0; i < 4; i++) {
            const c = new THREE.Mesh(new THREE.ConeGeometry(1.2 + i * 0.5, 2.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xd8e4ee, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
            c.rotation.x = Math.PI;
            c.position.y = 1 + i * 1.6;
            o.add(c);
          }
        }
        this.hazards.set(h.id, o);
        this.scene.add(o);
      }
      o.position.set(h.p[0], h.p[1] + (h.k === "crate" ? Math.sin(time * 3 + h.id) * 0.14 : 0), h.p[2]);
      o.rotation.y = h.k === "tornado" ? time * 6 : time * 1.4;
    }
    for (const [id, o] of this.hazards) if (!seen.has(id)) { this.scene.remove(o); this.hazards.delete(id); }
  }

  private drawCoins(s: Snapshot, time: number) {
    const d = this.coinDummy;
    const max = this.coinInst.length * COINS_PER_BATCH;
    let n = 0;
    for (const c of s.coins) {
      const k = Math.min(6, Math.ceil(c.v / 10));
      const ry = time * 2, cs = Math.cos(ry), sn = Math.sin(ry), cy = c.p[1] + 0.15 + Math.sin(time * 3 + c.id) * 0.1;
      for (let i = 0; i < k && n < max; i++, n++) {
        const { body, hull } = this.coinInst[Math.floor(n / COINS_PER_BATCH)];
        const index = n % COINS_PER_BATCH;
        const lx = (i % 2) * 0.25 - 0.12, lz = ((i >> 1) % 2) * 0.2 - 0.1;
        d.position.set(c.p[0] + lx * cs + lz * sn, cy + 0.05 + i * 0.12, c.p[2] - lx * sn + lz * cs); // xoay theo Group (quanh Y)
        d.rotation.set(0, ry, 0);
        d.scale.setScalar(1); d.updateMatrix(); body.setMatrixAt(index, d.matrix);
        d.scale.setScalar(1.08); d.updateMatrix(); hull.setMatrixAt(index, d.matrix);
      }
    }
    for (const [i, { body, hull }] of this.coinInst.entries()) {
      const count = Math.max(0, Math.min(COINS_PER_BATCH, n - i * COINS_PER_BATCH));
      body.count = hull.count = count;
      body.visible = count > 0;
      hull.visible = body.visible && OUTLINE.visible;
      if (count > 0) {
        if (!body.parent) this.scene.add(body, hull);
        body.instanceMatrix.needsUpdate = hull.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
