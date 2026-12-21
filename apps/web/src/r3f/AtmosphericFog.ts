import { Color, Vector3, type Scene } from "three";
import {
  cameraPosition, color, densityFogFactor, dot, fog, max, mix, normalize,
  positionWorld, pow, rangeFogFactor, smoothstep, uniform,
} from "three/tsl";

export function installAtmosphericFog(scene: Scene) {
  const ambientDensity = uniform(0);
  const eventDensity = uniform(0);
  const tint = uniform(new Color());
  const sunDirection = uniform(new Vector3(0, 1, 0));
  const sunScattering = uniform(0);

  // Approximate the height along the view ray. Allow some haze above the ground layer.
  const altitude = mix(cameraPosition.y, positionWorld.y, 0.65);
  const heightWeight = mix(1, 0.62, smoothstep(1, 24, altitude));
  const ambient = densityFogFactor(ambientDensity.mul(heightWeight)).mul(rangeFogFactor(8, 32));
  const local = densityFogFactor(eventDensity).mul(rangeFogFactor(3, 12));
  const opacity = ambient.oneMinus().mul(local.oneMinus()).oneMinus();
  const ray = normalize(positionWorld.sub(cameraPosition));
  const sunlight = pow(max(dot(ray, sunDirection), 0), 8).mul(sunScattering);
  scene.fogNode = fog(mix(tint, color("#dca77c"), sunlight), opacity);

  return {
    update(ambient: number, event: number, fogColor: Color, sun: Vector3, scatter: number) {
      ambientDensity.value = ambient;
      eventDensity.value = event;
      tint.value.copy(fogColor);
      sunDirection.value.copy(sun);
      sunScattering.value = scatter;
    },
  };
}
