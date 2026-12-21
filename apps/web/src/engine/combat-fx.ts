import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// One draw per sweep. A thin ivory crest rolls over a tinted, translucent tail.
export function sweepGeometry(color: string, angle: number, tilt: number) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new THREE.Color(color), white = new THREE.Color("#fffbea");
  const bands = [[0, 0, 0], [0.7, 0.82, 0], [0.92, 1, 0.87], [1, 0, 1]];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, a = (u - 0.5) * angle;
    const width = angle >= Math.PI * 2 ? 0.07 : Math.sin(Math.PI * u) ** 0.7 * 0.22;
    for (const [j, [v, opacity, light]] of bands.entries()) {
      const r = 1 - width * (1 - v);
      positions.push(Math.sin(a) * r, tilt * Math.sin(a) * r + 0.09 * (1 - v), Math.cos(a) * r);
      const c = tint.clone().lerp(white, light);
      colors.push(c.r, c.g, c.b, opacity);
      const k = i * bands.length + j;
      if (i && j) indices.push(k-5, k-4, k, k-5, k, k-1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  return geo;
}

// Scalloped cartoon plume, baked light from the hot center. Smoke rises independently.
export function plumeGeometry(smoke: boolean) {
  const parts = [];
  const hot = new THREE.Color(smoke ? "#ffc074" : "#ffffda");
  const rim = new THREE.Color(smoke ? "#53435c" : "#ff5817");
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, s = i === 0 ? 0.67 : 0.32 + 0.14 * Math.cos(i * 4);
    const r = i === 0 ? 0 : 0.61;
    const part = new THREE.IcosahedronGeometry(s, 1);
    const colors = [];
    const pos = part.getAttribute("position");
    for (let j = 0; j < pos.count; j++) {
      const y = pos.getY(j) / s;
      const c = rim.clone().lerp(hot, smoke ? (1-y)**3 / 10 : (1-y) * 0.47);
      colors.push(c.r, c.g, c.b, 1);
    }
    part.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    part.translate(Math.cos(a)*r, i === 0 ? 0.38 : 0.13 + Math.sin(i*3.7)*0.21, Math.sin(a)*r);
    parts.push(part);
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

// Unequal, pointed impact streaks in a fan facing the blow.
export function sparkGeometry(color: string) {
  const positions = [], colors = [];
  const c = new THREE.Color(color);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, h = 0.12 + (i % 5) * 0.18, r = Math.sqrt(1-h*h);
    const x = Math.cos(a)*r, z = Math.sin(a)*r, len = 0.68 + (i%3)*0.18;
    for (const [t, w] of [[0.24,0], [0.55,-0.035], [len,0], [0.24,0], [len,0], [0.55,0.035]]) {
      positions.push(x*t, h*t + w, z*t);
      if (w) colors.push(1, 1, 0.78, 1);
      else colors.push(c.r, c.g, c.b, t < 0.3 ? 0 : 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors,4));
  return geo;
}
