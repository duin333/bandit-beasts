import { MeshToonNodeMaterial } from "three/webgpu";
import { abs, float, fwidth, length, max, mix, mx_noise_float, normalWorld, positionWorld, sin, smoothstep, uniform, vec2, vec3 } from "three/tsl";
import type { Texture } from "three";
import type { GroundStyle } from "../engine/groundmat";

export const groundTSLTime = uniform(0);
export const groundTSLWetness = uniform(0);

export function makeGroundTSL(color: string | number, style: GroundStyle, gradientMap: Texture) {
  const material = new MeshToonNodeMaterial({ color, gradientMap });
  const p = positionWorld.xz;
  const noise = mx_noise_float(p.mul(0.15));
  const footprint = length(fwidth(p));
  const detail = smoothstep(0.06, 0.36, footprint).oneMinus();
  const grain = mx_noise_float(p.mul(style === "gravel" ? 5 : 11)).mul(detail);
  let shade = float(1).add(noise.mul(0.20), grain.mul(0.24));

  switch (style) {
    case "planks": {
      const row = p.y.div(1.1);
      const plank = vec2(p.x.div(4).add(row.floor().mod(3).mul(0.23)), row);
      const seam = abs(plank.fract().sub(0.5)).mul(2);
      const edge = smoothstep(0.93, 0.995, max(seam.x, seam.y));
      const woodGrain = mx_noise_float(p.mul(vec2(1.1, 8))).mul(detail);
      shade = shade.add(mx_noise_float(plank.floor()).mul(0.26), woodGrain.mul(0.16)).mul(edge.mul(0.38).oneMinus());
      break;
    }
    case "plates":
    case "tiles": {
      const cell = p.div(style === "plates" ? 4 : 1.45);
      const edge = abs(cell.fract().sub(0.5)).mul(2);
      shade = shade.add(mx_noise_float(cell.floor()).mul(0.22)).mul(smoothstep(0.92, 0.995, max(edge.x, edge.y)).mul(0.33).oneMinus());
      if (style === "plates") shade = shade.add(smoothstep(0.045, 0.085, length(edge.sub(0.77))).oneMinus().mul(0.22));
      break;
    }
    case "sand":
    case "snow":
      shade = shade.add(sin(p.x.mul(1.6).add(p.y.mul(0.8), noise.mul(6))).mul(style === "sand" ? 0.09 : 0.04));
      break;
    case "grass":
      shade = shade.add(mx_noise_float(p.mul(0.045)).mul(0.22), sin(p.x.mul(0.35).add(p.y.mul(0.22), groundTSLTime.mul(1.1))).mul(0.035));
      break;
    case "turf":
      shade = shade.add(p.x.div(5).floor().mod(2).mul(0.14).sub(0.07));
      break;
    case "carpet":
      shade = shade.add(p.x.div(4).floor().add(p.y.div(4).floor()).mod(2).mul(0.10).sub(0.05));
      break;
    case "regolith":
      shade = shade.add(smoothstep(0.2, 0.55, length(p.div(7).fract().sub(0.5))).mul(0.18).sub(0.10));
      break;
    case "gravel":
    case "asphalt":
      shade = shade.add(grain.mul(0.18));
      break;
  }

  const base = uniform(material.color);
  const wet = smoothstep(0.06, 0.4, noise).mul(groundTSLWetness);
  const floor = base.mul(shade.mul(wet.mul(0.24).oneMinus())).add(vec3(0.03, 0.05, 0.07).mul(wet));
  material.colorNode = mix(base, floor, smoothstep(0.62, 0.88, abs(normalWorld.y)));
  return material;
}
