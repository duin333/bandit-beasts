// Build the single-draw match props from the free Polyfork GLBs.
// Usage: node scripts/build-chaos-models.mjs <directory of original Polyfork GLBs>
import fs from "node:fs/promises";
import path from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const sourceDir = process.argv[2];
if (!sourceDir) throw new Error("Provide a directory of original Polyfork GLBs");
const targetDir = "apps/web/public/assets/polyfork/chaos-gameplay";
await fs.mkdir(targetDir, { recursive: true });

// GLTFExporter uses FileReader for the final in-memory binary container.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

const loader = new GLTFLoader();
const sources = new Map();
const srgb = hex => new THREE.Color(hex);
const up = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 });

/** Bake the current node pose and its vertex colours into one static triangle stream. */
async function part(id, { name = /./, keep = () => true, recolor = c => c } = {}) {
  if (!sources.has(id)) {
    const bytes = await fs.readFile(path.join(sourceDir, `${id}.glb`));
    const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
    scene.updateMatrixWorld(true);
    sources.set(id, scene);
  }
  const positions = [], colors = [];
  sources.get(id).traverse(mesh => {
    if (!mesh.isMesh || !name.test(mesh.name)) return;
    const geo = mesh.geometry;
    const color = geo.getAttribute("color");
    const vertices = geo.getAttribute("position");
    const base = mesh.material.color ?? new THREE.Color(0xffffff);
    const count = geo.index?.count ?? vertices.count;
    for (let i = 0; i < count; i += 3) {
      const face = [i, i + 1, i + 2].map(j => {
        const index = geo.index ? geo.index.getX(j) : j;
        const point = mesh.getVertexPosition(index, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
        const rgb = color ? new THREE.Color(color.getX(index), color.getY(index), color.getZ(index)).multiply(base) : base.clone();
        return { point, rgb };
      });
      if (!keep(face, mesh)) continue;
      const [a, b, c] = face.map(vertex => vertex.point);
      if (b.clone().sub(a).cross(c.clone().sub(a)).lengthSq() < 1e-14) continue;
      for (const { point, rgb } of face) {
        positions.push(point.x, point.y, point.z);
        const c = recolor(rgb, point, mesh);
        colors.push(c.r, c.g, c.b);
      }
    }
  });
  if (!positions.length) throw new Error(`No mesh faces selected for ${id}`);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function place(geo, { span, axis = "y", floor = 0, y = 0, center = false } = {}) {
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const midpoint = geo.boundingBox.getCenter(new THREE.Vector3());
  geo.translate(-midpoint.x, -(center ? midpoint.y : geo.boundingBox.min.y), -midpoint.z);
  if (span) geo.scale(span / size[axis], span / size[axis], span / size[axis]);
  geo.translate(0, center ? y : floor, 0);
  return geo;
}

function colorGeo(geometry, color) {
  const geo = geometry.index ? geometry.toNonIndexed() : geometry;
  const rgb = new Float32Array(geo.getAttribute("position").count * 3);
  for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
  geo.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  return geo;
}

async function save(key, ...parts) {
  const geo = mergeGeometries(parts);
  if (!geo) throw new Error(`Could not merge ${key}`);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = key;
  const bytes = await new GLTFExporter().parseAsync(mesh, { binary: true, onlyVisible: true });
  await fs.writeFile(path.join(targetDir, `${key}.glb`), Buffer.from(bytes));
  console.log(`${key}: ${geo.getAttribute("position").count / 3} triangles, ${bytes.byteLength} bytes`);
}

const plane = await part("cargo-freighter-b4377e", { name: /^(?!gear-(?:nose|main|brace)-).*$/ });
await save("plane", place(plane.rotateY(Math.PI / 2), { span: 22, axis: "z", center: true }));

const canopy = await part("beach-parasol-fd4530", {
  name: /^parasol-body$/,
  keep: face => face.every(({ point, rgb }) => point.y > 1.45 && Math.max(rgb.g, rgb.b) > 0.26),
  recolor: color => color.r > color.b ? srgb(0xff555f) : srgb(0xffefde),
});
place(canopy, { span: 3.6, axis: "x", floor: 3.15 });
canopy.translate(0, -3.15, 0).scale(1, 1.55, 1).translate(0, 3.15, 0);
const lines = [];
for (let i = 0; i < 4; i++) {
  const angle = Math.PI * (i / 2 + 0.25);
  const bottom = new THREE.Vector3(Math.cos(angle) * 0.36, 0.35, Math.sin(angle) * 0.36);
  const top = new THREE.Vector3(Math.cos(angle) * 1.65, 3.29, Math.sin(angle) * 1.65);
  const direction = top.clone().sub(bottom);
  const rope = new THREE.CylinderGeometry(0.016, 0.021, direction.length(), 4, 1, true);
  rope.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()));
  rope.translate(...bottom.lerp(top, 0.5).toArray());
  lines.push(colorGeo(rope, srgb(0xffedd4)));
}
await save("parachute", canopy, ...lines);
await save("chest", place(await part("legendary-chest-4abed4", { name: /^(?:body|lid)-/ }), { span: 1.2, axis: "x", center: true }));
await save("mimic", place(await part("mimic-chest-57e440"), { span: 1.2, axis: "x", center: true }));

const fish = await part("foxface-rabbitfish-6a7006");
await save("fish", place(fish.rotateX(-Math.PI / 2), { span: 1.05 }));
const pan = await part("camp-kitchen-table-dfa2ab", { name: /^frying-pan-mesh$/ });
await save("pan", place(pan.rotateZ(Math.PI), { span: 1.05 }));
await save("shovel", place((await part("mining-shovel-44b6d0")).rotateX(-Math.PI / 2), { span: 1.3 }));
await save("hammer", place((await part("hammer-fa3e51")).rotateY(Math.PI / 2), { span: 1.12 }));
await save("lollipop", place(await part("lollipop-6b90e0"), { span: 1.16 }));

// Use the Polyfork hammer shaft for the bat and the plunger handle.
const wood = face => face.every(({ rgb }) => rgb.r > rgb.b * 2);
const bat = place(await part("hammer-fa3e51", {
  keep: wood,
  recolor: (_c, p) => (p.y < 0.2 ? srgb(0x5b3341) : srgb(0xcb9055)),
}), { span: 1.18 });
const batPos = bat.getAttribute("position");
bat.computeBoundingBox();
const batWidth = bat.boundingBox.getSize(new THREE.Vector3());
for (let i = 0; i < batPos.count; i++) {
  const height = batPos.getY(i) / 1.18;
  const width = 0.10 + 0.15 * height * height;
  batPos.setXYZ(i, batPos.getX(i) * width / batWidth.x, batPos.getY(i), batPos.getZ(i) * width / batWidth.z);
}
await save("bat", bat);

const plungerShaft = await part("hammer-fa3e51", { keep: wood });
const plungerCup = await part("brass-service-bell-5677fb", { name: /^bell-body$/, recolor: () => srgb(0xd93657) });
await save("plunger", place(plungerShaft, { span: 0.95 }), place(plungerCup.rotateZ(Math.PI).scale(1, 0.56, 1), { span: 0.51, axis: "x", floor: 0.79 }));

const balloon = await part("balloon-seller-base", {
  name: /^attach-righthand-mesh$/,
  keep: face => face.every(({ rgb }) => rgb.b > 0.6 && rgb.r > 0.2 && rgb.r < 0.32 && rgb.g > 0.4),
  recolor: () => srgb(0x3abcf4),
});
await save("balloon", place(balloon.rotateX(Math.PI / 2), { span: 0.66 }));

await save("rocket", place(await part("payload-launcher-6e25e1"), { span: 1.35, axis: "z", center: true }));
await save("rocket-projectile", place(await part("toy-rocket-e51241"), { span: 0.55, center: true }));
await save("hot-potato", place(await part("smoke-bomb-d0322b"), { span: 0.57, center: true }));
const blowerTube = await part("groundskeeper-3e5578", {
  name: /^attach-righthand-mesh$/,
  recolor: color => color.lerp(srgb(0x456277), 0.52),
});
const blowerMotor = await part("groundskeeper-3e5578", {
  name: /^attach-back-mesh$/,
  keep: face => face.every(({ point }) => Math.abs(point.x) < 0.27 && point.y > 0.9),
  recolor: color => color.r > color.g * 1.6 ? srgb(0xff913c) : color,
});
place(blowerMotor, { span: 0.47, center: true, y: 0.06 }).translate(0, 0, -0.34);
await save("blower", blowerMotor, place(blowerTube.rotateY(Math.PI / 3), { span: 1.04, axis: "z", center: true }));
await save("power-pad", place(await part("golden-apple-on-a-4d77f1", {
  name: /^pedestal$/,
  recolor: color => color.r > color.b * 3 ? srgb(0x438ac3) : color,
}), { span: 1.55, axis: "x" }).scale(1, 0.075, 1));
