#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const POLYFORK_DIR = path.join(ROOT, "apps", "web", "public", "assets", "polyfork");
const DEFAULT_MAPS_DIR = path.join(ROOT, "packages", "shared", "src", "maps");
const OUT_FILE = path.join(ROOT, "packages", "shared", "src", "polyfork-bounds.ts");

const UNSUPPORTED_EXTENSIONS = new Set([
  "KHR_draco_mesh_compression",
  "EXT_meshopt_compression",
  "KHR_mesh_quantization",
]);

const r4 = (n) => {
  const v = Math.round(n * 10000) / 10000;
  return Object.is(v, -0) ? 0 : v;
};

function parseArgs(argv) {
  let check = false;
  let mapsDir = DEFAULT_MAPS_DIR;
  let polyforkDir = POLYFORK_DIR;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") {
      check = true;
    } else if (a === "--maps-dir") {
      mapsDir = path.resolve(argv[++i] ?? "");
    } else if (a === "--polyfork-dir") {
      polyforkDir = path.resolve(argv[++i] ?? "");
    } else if (a === "--help" || a === "-h") {
      console.log(`Usage: node scripts/measure-polyfork.mjs [--check] [--maps-dir <dir>] [--polyfork-dir <dir>]`);
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return { check, mapsDir, polyforkDir };
}

function collectGlbFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  const walk = (cur) => {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".glb")) {
        out.push(full);
      }
    }
  };
  walk(dir);
  return out;
}

function parseGlb(buf, fileLabel) {
  if (buf.length < 12) {
    throw new Error(`${fileLabel}: GLB file too small (${buf.length} bytes)`);
  }
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) {
    throw new Error(`${fileLabel}: invalid GLB magic 0x${magic.toString(16)} (expected "glTF")`);
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) {
    throw new Error(`${fileLabel}: unsupported GLB version ${version}`);
  }
  const totalLen = buf.readUInt32LE(8);
  if (totalLen > buf.length) {
    throw new Error(`${fileLabel}: truncated GLB (${buf.length} < ${totalLen})`);
  }

  let json = null;
  let bin = Buffer.alloc(0);
  let offset = 12;
  while (offset + 8 <= totalLen) {
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkLen;
    if (dataEnd > totalLen) {
      throw new Error(`${fileLabel}: chunk exceeds GLB length`);
    }
    if (chunkType === 0x4e4f534a && json === null) {
      json = JSON.parse(buf.subarray(dataStart, dataEnd).toString("utf8"));
    } else if (chunkType === 0x004e4942 && bin.length === 0) {
      bin = buf.subarray(dataStart, dataEnd);
    }
    offset = dataEnd;
  }

  if (!json) {
    throw new Error(`${fileLabel}: missing JSON chunk`);
  }
  return { gltf: json, bin };
}

function localMatrix(node) {
  const m = new THREE.Matrix4();
  if (Array.isArray(node.matrix) && node.matrix.length === 16) {
    m.fromArray(node.matrix);
    return m;
  }
  const t = new THREE.Vector3(...(node.translation ?? [0, 0, 0]));
  const r = new THREE.Quaternion(...(node.rotation ?? [0, 0, 0, 1]));
  const s = new THREE.Vector3(...(node.scale ?? [1, 1, 1]));
  m.compose(t, r, s);
  return m;
}

function measureGlb(filePath, key) {
  const buf = fs.readFileSync(filePath);
  const { gltf, bin } = parseGlb(buf, key);

  const reqExts = Array.isArray(gltf.extensionsRequired) ? gltf.extensionsRequired : [];
  for (const ext of reqExts) {
    if (UNSUPPORTED_EXTENSIONS.has(ext)) {
      throw new Error(`${key}: unsupported required glTF extension "${ext}"`);
    }
  }

  const nodes = Array.isArray(gltf.nodes) ? gltf.nodes : [];
  const meshes = Array.isArray(gltf.meshes) ? gltf.meshes : [];
  const accessors = Array.isArray(gltf.accessors) ? gltf.accessors : [];
  const bufferViews = Array.isArray(gltf.bufferViews) ? gltf.bufferViews : [];

  const box = new THREE.Box3();
  const vec = new THREE.Vector3();

  function processPrimitive(prim, worldMatrix) {
    if (prim.attributes?.POSITION === undefined) return;
    const posAcc = accessors[prim.attributes.POSITION];
    if (!posAcc) throw new Error(`${key}: missing POSITION accessor`);
    if (posAcc.componentType !== 5126 || posAcc.type !== "VEC3") {
      throw new Error(`${key}: unsupported POSITION format (${posAcc.componentType}/${posAcc.type}); expected FLOAT/VEC3`);
    }
    if (posAcc.bufferView === undefined) {
      throw new Error(`${key}: POSITION accessor missing bufferView`);
    }
    const bv = bufferViews[posAcc.bufferView];
    if (!bv || (bv.buffer !== undefined && bv.buffer !== 0)) {
      throw new Error(`${key}: unsupported POSITION bufferView`);
    }
    const base = (bv.byteOffset ?? 0) + (posAcc.byteOffset ?? 0);
    const stride = bv.byteStride || 12;

    const addVertex = (vi) => {
      const off = base + vi * stride;
      if (off + 12 > bin.length) {
        throw new Error(`${key}: POSITION read out of bounds at vertex ${vi}`);
      }
      vec.set(bin.readFloatLE(off), bin.readFloatLE(off + 4), bin.readFloatLE(off + 8));
      vec.applyMatrix4(worldMatrix);
      box.expandByPoint(vec);
    };

    if (prim.indices !== undefined) {
      const idxAcc = accessors[prim.indices];
      if (!idxAcc || idxAcc.bufferView === undefined) {
        throw new Error(`${key}: invalid index accessor`);
      }
      const idxBv = bufferViews[idxAcc.bufferView];
      if (!idxBv || (idxBv.buffer !== undefined && idxBv.buffer !== 0)) {
        throw new Error(`${key}: unsupported index bufferView`);
      }
      const compSize = idxAcc.componentType === 5121 ? 1 : idxAcc.componentType === 5123 ? 2 : idxAcc.componentType === 5125 ? 4 : 0;
      if (!compSize) {
        throw new Error(`${key}: unsupported index componentType ${idxAcc.componentType}`);
      }
      const idxBase = (idxBv.byteOffset ?? 0) + (idxAcc.byteOffset ?? 0);
      const idxStride = idxBv.byteStride || compSize;
      for (let i = 0; i < idxAcc.count; i++) {
        const ioff = idxBase + i * idxStride;
        const vi =
          compSize === 1
            ? bin.readUInt8(ioff)
            : compSize === 2
              ? bin.readUInt16LE(ioff)
              : bin.readUInt32LE(ioff);
        addVertex(vi);
      }
    } else {
      for (let vi = 0; vi < posAcc.count; vi++) {
        addVertex(vi);
      }
    }
  }

  function walkNode(nodeIdx, parentWorld) {
    const node = nodes[nodeIdx];
    if (!node) return;
    const world = parentWorld.clone().multiply(localMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = meshes[node.mesh];
      if (mesh && Array.isArray(mesh.primitives)) {
        for (const prim of mesh.primitives) {
          processPrimitive(prim, world);
        }
      }
    }
    if (Array.isArray(node.children)) {
      for (const childIdx of node.children) {
        walkNode(childIdx, world);
      }
    }
  }

  const identity = new THREE.Matrix4();
  const scenes = Array.isArray(gltf.scenes) ? gltf.scenes : [];
  if (scenes.length > 0) {
    const activeScenes =
      typeof gltf.scene === "number" && scenes[gltf.scene] ? [scenes[gltf.scene]] : scenes;
    for (const sc of activeScenes) {
      for (const rootIdx of sc.nodes ?? []) {
        walkNode(rootIdx, identity);
      }
    }
  } else if (nodes.length > 0) {
    const childSet = new Set();
    for (const n of nodes) {
      for (const c of n.children ?? []) childSet.add(c);
    }
    for (let i = 0; i < nodes.length; i++) {
      if (!childSet.has(i)) walkNode(i, identity);
    }
  }

  if (box.isEmpty()) {
    throw new Error(`${key}: measured bounding box is empty`);
  }

  const min = [r4(box.min.x), r4(box.min.y), r4(box.min.z)];
  const max = [r4(box.max.x), r4(box.max.y), r4(box.max.z)];
  const size = [r4(box.max.x - box.min.x), r4(box.max.y - box.min.y), r4(box.max.z - box.min.z)];

  const nightPath = filePath.replace(/\.glb$/i, ".night.json");
  let night;
  if (fs.existsSync(nightPath)) {
    const rawNight = JSON.parse(fs.readFileSync(nightPath, "utf8"));
    if (rawNight && typeof rawNight === "object" && !Array.isArray(rawNight)) {
      const entries = Object.entries(rawNight)
        .filter(([, z]) => z && typeof z === "object" && z.color && z.albedo)
        .sort(([a], [b]) => a.localeCompare(b));
      if (entries.length > 0) {
        night = {};
        for (const [zoneName, z] of entries) {
          night[zoneName] = {
            color: String(z.color),
            intensity: Number(z.intensity ?? 1),
            albedo: String(z.albedo),
          };
        }
      }
    }
  }

  return night ? { size, min, max, night } : { size, min, max };
}

function findMissingMapRefs(mapsDir, availableKeys, polyforkDir) {
  if (!fs.existsSync(mapsDir)) return [];
  const missing = [];
  const files = fs
    .readdirSync(mapsDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".ts"))
    .map((d) => d.name)
    .sort();

  const refRe = /["'`](pf\/[a-z0-9-]+\/[a-z0-9-]+)["'`]/g;
  for (const file of files) {
    const full = path.join(mapsDir, file);
    const content = fs.readFileSync(full, "utf8");
    let m;
    while ((m = refRe.exec(content)) !== null) {
      const key = m[1];
      if (!availableKeys.has(key)) {
        const line = content.slice(0, m.index).split(/\r?\n/).length;
        const expected = path.join(polyforkDir, ...key.slice(3).split("/")) + ".glb";
        missing.push({ file: path.relative(ROOT, full).replace(/\\/g, "/"), line, key, expected });
      }
    }
  }
  return missing;
}

function renderBoundsTs(boundsObj) {
  return `// AUTO-GENERATED by scripts/measure-polyfork.mjs — DO NOT EDIT MANUALLY.
export interface PolyforkNightZone {
  color: string;
  intensity: number;
  albedo: string;
}

export interface PolyforkBound {
  size: [number, number, number]; // exact [w, h, d] in metres
  min: [number, number, number];  // exact [minX, minY, minZ] in local space
  max: [number, number, number];  // exact [maxX, maxY, maxZ] in local space
  night?: Record<string, PolyforkNightZone>;
}

export const POLYFORK_BOUNDS: Record<string, PolyforkBound> = ${JSON.stringify(boundsObj, null, 2)};
`;
}

function main() {
  const { check, mapsDir, polyforkDir } = parseArgs(process.argv.slice(2));
  const glbFiles = collectGlbFiles(polyforkDir);

  const items = glbFiles.map((filePath) => {
    const rel = path.relative(polyforkDir, filePath).replace(/\\/g, "/").replace(/\.glb$/i, "");
    return { key: `pf/${rel}`, filePath };
  });
  items.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  const bounds = {};
  for (const item of items) {
    bounds[item.key] = measureGlb(item.filePath, item.key);
  }

  const availableKeys = new Set(Object.keys(bounds));
  const missing = findMissingMapRefs(mapsDir, availableKeys, polyforkDir);
  if (missing.length > 0) {
    console.error("❌ Missing Polyfork asset(s) referenced in maps:");
    for (const m of missing) {
      console.error(`  ${m.file}:${m.line} -> ${m.key} (expected ${m.expected})`);
    }
    process.exit(1);
  }

  const nextContent = renderBoundsTs(bounds);
  const existingContent = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, "utf8").replace(/\r\n/g, "\n") : "";

  if (check) {
    if (existingContent !== nextContent) {
      console.error(`❌ ${path.relative(ROOT, OUT_FILE)} is stale. Run: node scripts/measure-polyfork.mjs`);
      process.exit(1);
    }
    console.log(`✔ polyfork-bounds.ts is up-to-date (${items.length} assets, 0 missing map refs).`);
    return;
  }

  if (existingContent !== nextContent) {
    fs.writeFileSync(OUT_FILE, nextContent, "utf8");
    console.log(`✔ Wrote ${path.relative(ROOT, OUT_FILE)} (${items.length} assets).`);
  } else {
    console.log(`✔ ${path.relative(ROOT, OUT_FILE)} unchanged (${items.length} assets).`);
  }
}

main();
