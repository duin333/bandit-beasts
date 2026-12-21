import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three/webgpu";
import {
  Fn,
  color,
  dot,
  float,
  instancedBufferAttribute,
  length,
  max,
  mix,
  mx_noise_float,
  normalize,
  positionLocal,
  positionView,
  pow,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";

export type WeatherKind = "clear" | "mist" | "wind" | "snow" | "rain" | "storm";

export interface MapAtmospherePreset {
  mapId: string;
  label: string;
  sunsetRatio: number;
  nightRatio: number;
  sunDir: [number, number, number];
  moonDir: [number, number, number];
  cloudCover: number;
  weather: WeatherKind;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
}

/**
 * C09 — Complete 12-map Day/Sunset/Night, Clouds, Sun/Moon & Weather schedule from spec/SPEC-render-tsl.md.
 */
export const MAP_ATMOSPHERE_SCHEDULE: Record<string, MapAtmospherePreset> = {
  cam_ranh_sub: {
    mapId: "cam_ranh_sub",
    label: "Late Afternoon Sun",
    sunsetRatio: 0.35,
    nightRatio: 0.0,
    sunDir: [0.68, 0.48, -0.55],
    moonDir: [-0.5, 0.5, 0.7],
    cloudCover: 0.45,
    weather: "clear",
    fogColor: "#b8dce8",
    fogDensity: 0.0024,
    sunColor: "#ffe4b8",
    sunIntensity: 1.85,
    hemiSky: "#a8dcff",
    hemiGround: "#4f6b70",
    hemiIntensity: 1.05,
  },
  ha_long_bay: {
    mapId: "ha_long_bay",
    label: "Morning Golden Sun",
    sunsetRatio: 0.22,
    nightRatio: 0.0,
    sunDir: [0.58, 0.62, -0.52],
    moonDir: [-0.45, 0.55, 0.7],
    cloudCover: 0.52,
    weather: "mist",
    fogColor: "#cbe6e8",
    fogDensity: 0.0026,
    sunColor: "#fff0cf",
    sunIntensity: 1.9,
    hemiSky: "#bfe8f5",
    hemiGround: "#3b5f5c",
    hemiIntensity: 1.1,
  },
  golden_bridge: {
    mapId: "golden_bridge",
    label: "High Altitude Sunbreak",
    sunsetRatio: 0.18,
    nightRatio: 0.0,
    sunDir: [0.45, 0.72, -0.52],
    moonDir: [-0.4, 0.6, 0.65],
    cloudCover: 0.68,
    weather: "wind",
    fogColor: "#d6e4ee",
    fogDensity: 0.0030,
    sunColor: "#fff4d9",
    sunIntensity: 1.8,
    hemiSky: "#cfe2f2",
    hemiGround: "#68786e",
    hemiIntensity: 1.15,
  },
  fansipan_peak: {
    mapId: "fansipan_peak",
    label: "Alpine Twilight",
    sunsetRatio: 0.45,
    nightRatio: 0.30,
    sunDir: [-0.62, 0.28, -0.73],
    moonDir: [0.42, 0.65, -0.62],
    cloudCover: 0.64,
    weather: "snow",
    fogColor: "#a8bfd6",
    fogDensity: 0.0034,
    sunColor: "#ffd8b8",
    sunIntensity: 1.45,
    hemiSky: "#9eb8dc",
    hemiGround: "#526378",
    hemiIntensity: 0.95,
  },
  cai_rang_market: {
    mapId: "cai_rang_market",
    label: "Early Dawn Sunburst",
    sunsetRatio: 0.45,
    nightRatio: 0.0,
    sunDir: [0.74, 0.38, -0.55],
    moonDir: [-0.5, 0.5, 0.7],
    cloudCover: 0.42,
    weather: "mist",
    fogColor: "#ebd7bd",
    fogDensity: 0.0025,
    sunColor: "#ffdca3",
    sunIntensity: 1.85,
    hemiSky: "#ffdcb5",
    hemiGround: "#6e6248",
    hemiIntensity: 1.05,
  },
  hoi_an_lantern: {
    mapId: "hoi_an_lantern",
    label: "Dusk to Night Moon",
    sunsetRatio: 0.20,
    nightRatio: 0.75,
    sunDir: [-0.65, 0.16, -0.74],
    moonDir: [0.42, 0.64, -0.64],
    cloudCover: 0.38,
    weather: "clear",
    fogColor: "#1b2442",
    fogDensity: 0.0032,
    sunColor: "#8eb2e6",
    sunIntensity: 0.72,
    hemiSky: "#3d4d7d",
    hemiGround: "#3b2c26",
    hemiIntensity: 0.68,
  },
  my_dinh_arena: {
    mapId: "my_dinh_arena",
    label: "Night Stadium Moon",
    sunsetRatio: 0.0,
    nightRatio: 0.85,
    sunDir: [-0.35, 0.78, -0.52],
    moonDir: [0.32, 0.78, -0.54],
    cloudCover: 0.44,
    weather: "rain",
    fogColor: "#172038",
    fogDensity: 0.0028,
    sunColor: "#b8d2ff",
    sunIntensity: 0.85,
    hemiSky: "#44588a",
    hemiGround: "#283d30",
    hemiIntensity: 0.75,
  },
  hanoi_station: {
    mapId: "hanoi_station",
    label: "Dusk Rush Hour",
    sunsetRatio: 0.55,
    nightRatio: 0.15,
    sunDir: [0.76, 0.32, -0.56],
    moonDir: [-0.4, 0.6, 0.68],
    cloudCover: 0.50,
    weather: "mist",
    fogColor: "#d9bca4",
    fogDensity: 0.0026,
    sunColor: "#ffc88a",
    sunIntensity: 1.75,
    hemiSky: "#f0c69e",
    hemiGround: "#594c44",
    hemiIntensity: 0.98,
  },
  ben_thanh_hall: {
    mapId: "ben_thanh_hall",
    label: "Bright Noon Tropical Sun",
    sunsetRatio: 0.0,
    nightRatio: 0.0,
    sunDir: [0.28, 0.92, -0.26],
    moonDir: [-0.5, -0.5, 0.7],
    cloudCover: 0.36,
    weather: "clear",
    fogColor: "#cde4f2",
    fogDensity: 0.0022,
    sunColor: "#fff8e8",
    sunIntensity: 2.0,
    hemiSky: "#bde3ff",
    hemiGround: "#7d6f5a",
    hemiIntensity: 1.15,
  },
  hue_citadel: {
    mapId: "hue_citadel",
    label: "Royal Sunset & Crescent Moon",
    sunsetRatio: 0.65,
    nightRatio: 0.10,
    sunDir: [-0.72, 0.30, -0.62],
    moonDir: [0.52, 0.62, -0.58],
    cloudCover: 0.48,
    weather: "mist",
    fogColor: "#e0bfa6",
    fogDensity: 0.0026,
    sunColor: "#ffc485",
    sunIntensity: 1.75,
    hemiSky: "#f2c3a2",
    hemiGround: "#6b5a46",
    hemiIntensity: 1.0,
  },
  landmark_81: {
    mapId: "landmark_81",
    label: "Saigon Night Neon & Full Moon",
    sunsetRatio: 0.0,
    nightRatio: 0.90,
    sunDir: [-0.40, 0.74, -0.54],
    moonDir: [0.46, 0.70, -0.55],
    cloudCover: 0.54,
    weather: "storm",
    fogColor: "#141d36",
    fogDensity: 0.0030,
    sunColor: "#9cc0ff",
    sunIntensity: 0.80,
    hemiSky: "#3b4c7a",
    hemiGround: "#22293d",
    hemiIntensity: 0.72,
  },
  ben_tre_factory: {
    mapId: "ben_tre_factory",
    label: "Sunny Afternoon Tropical Sky",
    sunsetRatio: 0.12,
    nightRatio: 0.0,
    sunDir: [0.55, 0.70, -0.45],
    moonDir: [-0.5, -0.4, 0.7],
    cloudCover: 0.40,
    weather: "clear",
    fogColor: "#c6e3ed",
    fogDensity: 0.0024,
    sunColor: "#fff1d4",
    sunIntensity: 1.95,
    hemiSky: "#b8e4ff",
    hemiGround: "#596e4b",
    hemiIntensity: 1.1,
  },
};

export function getMapAtmosphere(mapId: string): MapAtmospherePreset {
  return MAP_ATMOSPHERE_SCHEDULE[mapId] ?? MAP_ATMOSPHERE_SCHEDULE.ben_thanh_hall;
}

export interface HazardWeatherSync {
  windActive?: boolean;
  windDirX?: number;
  windDirZ?: number;
  iceActive?: boolean;
  rainOverride?: boolean;
  stormOverride?: boolean;
  nightOverride?: boolean;
}

export interface SkyWeatherController {
  group: THREE.Group;
  preset: MapAtmospherePreset;
  setMap: (mapId: string) => MapAtmospherePreset;
  update: (clockSec: number, dt: number, cameraPos: THREE.Vector3, sync?: HazardWeatherSync) => {
    sunsetRatio: number;
    nightRatio: number;
    sunDir: THREE.Vector3;
    lightningFlash: number;
    wetness: number;
  };
  dispose: () => void;
}

const PRECIP_COUNT = 420;

/**
 * C09–C10 — Procedural TSL Sky Dome (Sun/Moon discs, continuous Day/Sunset/Night gradient,
 * multi-layered clouds, stars, lightning) + hazard-synced weather particles (rain, snow, wind streaks).
 */
export function createSkyWeatherTSL(initialMapId = "ben_thanh_hall"): SkyWeatherController {
  const group = new THREE.Group();
  group.name = "bb-sky-weather-tsl";

  const uTime = uniform(0);
  const uSunset = uniform(0);
  const uNight = uniform(0);
  const uCloudCover = uniform(0.45);
  const uLightning = uniform(0);
  const uSunDir = uniform(new THREE.Vector3(0.55, 0.7, -0.45));
  const uMoonDir = uniform(new THREE.Vector3(0.42, 0.64, -0.64));

  const skyGeo = new THREE.SphereGeometry(280, 32, 20);
  const skyMat = new THREE.MeshBasicNodeMaterial();
  skyMat.side = THREE.BackSide;
  skyMat.depthWrite = false;
  skyMat.fog = false;

  const skyColorNode = Fn(() => {
    const dir = normalize(positionLocal);
    const h = max(float(0.0), dir.y);
    const hPow = pow(h, float(0.55));

    // Continuous Day -> Sunset -> Night sky gradient
    const zenDay = color("#2c7be5");
    const horDay = color("#9fdcff");
    const zenSun = color("#3b4482");
    const horSun = color("#ff9b5e");
    const zenNight = color("#0a1228");
    const horNight = color("#1c2b52");

    const zen = mix(mix(zenDay, zenSun, uSunset), zenNight, uNight);
    const hor = mix(mix(horDay, horSun, uSunset), horNight, uNight);
    const baseSky = mix(hor, zen, hPow);

    // Sun disc + warm atmospheric scattering halo
    const sunDot = max(float(0.0), dot(dir, normalize(uSunDir)));
    const sunDisc = smoothstep(0.9982, 0.9994, sunDot);
    const sunHalo = pow(sunDot, float(18.0)).mul(0.42);
    const sunVisible = float(1.0).sub(uNight.mul(0.95));
    const sunCol = mix(color("#fffbe0"), color("#ffb86c"), uSunset);
    const withSun = baseSky.add(sunCol.mul(sunDisc.mul(1.8).add(sunHalo)).mul(sunVisible));

    // Moon disc + cool silver glow at dusk/night
    const moonDot = max(float(0.0), dot(dir, normalize(uMoonDir)));
    const moonDisc = smoothstep(0.9984, 0.9994, moonDot);
    const moonHalo = pow(moonDot, float(32.0)).mul(0.28);
    const moonVis = smoothstep(0.15, 0.65, uNight.add(uSunset.mul(0.35)));
    const withMoon = withSun.add(color("#d8e8ff").mul(moonDisc.mul(1.3).add(moonHalo)).mul(moonVis));

    // Subtle twinkling stars at night
    const starNoise = mx_noise_float(dir.mul(48.0));
    const stars = smoothstep(0.79, 0.88, starNoise).mul(smoothstep(0.12, 0.45, h)).mul(uNight);
    const withStars = withMoon.add(color("#e6f0ff").mul(stars).mul(0.85));

    // Multi-layered drifting procedural TSL clouds
    const cloudPlane = vec2(dir.x, dir.z).div(h.add(0.22));
    const c1 = mx_noise_float(vec3(cloudPlane.mul(0.55).add(vec2(uTime.mul(0.015), uTime.mul(0.008))), float(1.2)));
    const c2 = mx_noise_float(vec3(cloudPlane.mul(1.18).sub(vec2(uTime.mul(0.024), uTime.mul(-0.012))), float(4.7)));
    const cloudDensity = c1.mul(0.62).add(c2.mul(0.38));
    const thresh = float(0.82).sub(uCloudCover.mul(0.52));
    const cloudMask = smoothstep(thresh, thresh.add(0.24), cloudDensity).mul(smoothstep(0.04, 0.25, h));
    const cloudDay = color("#ffffff");
    const cloudSun = color("#ffd1a8");
    const cloudNight = color("#2d3e66");
    const cloudCol = mix(mix(cloudDay, cloudSun, uSunset), cloudNight, uNight);
    const withClouds = mix(withStars, cloudCol, cloudMask.mul(0.75));

    // Storm lightning illumination flash
    return withClouds.add(color("#d4e9ff").mul(uLightning).mul(0.65));
  })();

  skyMat.colorNode = skyColorNode;
  const skyDome = new THREE.Mesh(skyGeo, skyMat as unknown as THREE.Material);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  group.add(skyDome);

  // Feathered weather billboards share a single draw and fade near the camera.
  const pPos = new Float32Array(PRECIP_COUNT * 3);
  for (let i = 0; i < PRECIP_COUNT; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 90;
    pPos[i * 3 + 1] = Math.random() * 32;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const quad = new THREE.PlaneGeometry(1, 1);
  const pGeo = new THREE.InstancedBufferGeometry();
  pGeo.setIndex(quad.index);
  for (const [name, attr] of Object.entries(quad.attributes)) pGeo.setAttribute(name, attr);
  pGeo.instanceCount = PRECIP_COUNT;
  const positions = new THREE.InstancedBufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage);
  const particleSize = uniform(new THREE.Vector2(0.15, 0.15));
  const particleColor = uniform(new THREE.Color("#b5c8d9"));
  const particleOpacity = uniform(0.4);
  const particleAngle = uniform(0);
  const pMat = new THREE.SpriteNodeMaterial({ depthWrite: false, fog: false, alphaTest: 0.015 });
  pMat.positionNode = instancedBufferAttribute(positions);
  pMat.scaleNode = particleSize;
  pMat.rotationNode = particleAngle;
  pMat.colorNode = particleColor;
  const depth = positionView.z.negate();
  const softEdge = smoothstep(0.08, 0.5, length(uv().sub(vec2(0.5)))).oneMinus();
  pMat.opacityNode = softEdge.mul(smoothstep(3, 9, depth), smoothstep(28, 53, depth).oneMinus(), particleOpacity);
  const precip = new THREE.Mesh(pGeo, pMat);
  precip.frustumCulled = false;
  precip.visible = false;
  group.add(precip);

  let preset = getMapAtmosphere(initialMapId);
  const sunVec = new THREE.Vector3(...preset.sunDir).normalize();
  const moonVec = new THREE.Vector3(...preset.moonDir).normalize();
  let lightningTimer = 6.5;
  let lightningFlash = 0;

  const setMap = (mapId: string) => {
    preset = getMapAtmosphere(mapId);
    sunVec.set(...preset.sunDir).normalize();
    moonVec.set(...preset.moonDir).normalize();
    uSunDir.value.copy(sunVec);
    uMoonDir.value.copy(moonVec);
    uSunset.value = preset.sunsetRatio;
    uNight.value = preset.nightRatio;
    uCloudCover.value = preset.cloudCover;
    return preset;
  };
  setMap(initialMapId);

  const update = (clockSec: number, dt: number, cameraPos: THREE.Vector3, sync?: HazardWeatherSync) => {
    uTime.value = clockSec;
    skyDome.position.copy(cameraPos);

    const nightRatio = sync?.nightOverride ? Math.max(preset.nightRatio, 0.85) : preset.nightRatio;
    const sunsetRatio = sync?.nightOverride ? Math.min(preset.sunsetRatio, 0.2) : preset.sunsetRatio;
    uSunset.value = sunsetRatio;
    uNight.value = nightRatio;

    const isSnow = Boolean(sync?.iceActive) || preset.weather === "snow";
    const isStorm = Boolean(sync?.stormOverride) || preset.weather === "storm";
    const isRain = Boolean(sync?.rainOverride) || preset.weather === "rain" || isStorm;
    const isWind = Boolean(sync?.windActive) || preset.weather === "wind";

    if (isStorm) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningFlash = 1.0;
        lightningTimer = 5.5 + (Math.sin(clockSec * 1.7) * 0.5 + 0.5) * 6.0;
      }
      lightningFlash = Math.max(0, lightningFlash - dt * 3.8);
    } else {
      lightningFlash = 0;
    }
    uLightning.value = lightningFlash;

    precip.visible = isSnow || isRain || isWind;
    if (precip.visible) {
      precip.position.set(cameraPos.x, 0, cameraPos.z);
      const arr = pPos;
      const wx = sync?.windDirX ?? (isWind ? 1.0 : 0.35);
      const wz = sync?.windDirZ ?? (isWind ? 0.2 : 0.15);
      const fallSpeed = isSnow ? 3.8 : isRain ? 18.0 : 2.2;
      const driftSpeed = isWind ? 16.0 : isSnow ? 3.2 : 4.5;
      particleColor.value.set(isSnow ? "#b5c8d9" : isRain ? "#829fb8" : "#c4b38a");
      particleSize.value.set(isSnow ? 0.17 : isRain ? 0.07 : 0.48, isSnow ? 0.17 : isRain ? 0.55 : 0.075);
      particleOpacity.value = isSnow ? 0.58 : isRain ? 0.42 : 0.34;
      particleAngle.value = isRain ? -0.17 : 0;
      for (let i = 0; i < PRECIP_COUNT; i++) {
        let x = arr[i * 3] + wx * driftSpeed * dt;
        let y = arr[i * 3 + 1] - fallSpeed * dt;
        let z = arr[i * 3 + 2] + wz * driftSpeed * dt;
        if (y < 0) y += 32;
        if (x > 45) x -= 90;
        if (x < -45) x += 90;
        if (z > 45) z -= 90;
        if (z < -45) z += 90;
        arr[i * 3] = x;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = z;
      }
      positions.needsUpdate = true;
    }

    return {
      sunsetRatio,
      nightRatio,
      sunDir: sunVec,
      lightningFlash,
      wetness: isRain && !isSnow ? 0.85 : 0,
    };
  };

  const dispose = () => {
    skyGeo.dispose();
    skyMat.dispose();
    pGeo.dispose();
    pMat.dispose();
  };

  return {
    group,
    get preset() {
      return preset;
    },
    setMap,
    update,
    dispose,
  };
}

/** Declarative R3F <SkyWeatherTSL /> component. */
export function SkyWeatherTSL({ mapId }: { mapId: string }) {
  const { camera } = useThree();
  const ctrl = useMemo(() => createSkyWeatherTSL(mapId), []);
  useEffect(() => {
    ctrl.setMap(mapId);
  }, [ctrl, mapId]);
  useEffect(() => () => ctrl.dispose(), [ctrl]);
  useFrame((state, dt) => {
    ctrl.update(state.clock.elapsedTime, Math.min(0.05, dt), camera.position);
  });
  return <primitive object={ctrl.group} />;
}
