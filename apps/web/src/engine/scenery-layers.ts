import * as THREE from "three";
import { bridgeHeight, POLYFORK_BOUNDS, type MapDef, type PropDef, type SceneryLayerDef, type SeabedDef } from "@bb/shared";
import { mergeStatic, toon } from "./scene-kit";

const PF_SEAGRASS = "pf/vietnam-maps/shared/seagrass-tuft-862cc5";
const PF_SEAWEED = "pf/vietnam-maps/shared/seaweed-drift-line-6566c3";
const PF_PILLAR_CORAL = "pf/vietnam-maps/shared/pillar-coral-b6deba";
const PF_STAGHORN_CORAL = "pf/vietnam-maps/shared/staghorn-coral-422d23";
const PF_CORAL_BOMMIE = "pf/vietnam-maps/shared/coral-bommie-772b22";
const PF_STARFISH = "pf/vietnam-maps/shared/blue-linckia-starfish-e07dd3";
const PF_MOSS_BOULDER = "pf/vietnam-maps/shared/fern-covered-boulder-2e0375";
const PF_LILY_PADS = "pf/vietnam-maps/shared/lily-pad-cluster-457382";

export const SEABED_EXTRA_ASSETS: readonly string[] = [
  PF_SEAGRASS,
  PF_SEAWEED,
  PF_PILLAR_CORAL,
  PF_STAGHORN_CORAL,
  PF_CORAL_BOMMIE,
  PF_STARFISH,
  PF_MOSS_BOULDER,
  PF_LILY_PADS,
];

function seabedHeightAt(seabed: SeabedDef, x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const t = Math.min(1, Math.max(0, (dist - seabed.shallowRadius * 0.45) / (seabed.shallowRadius * 1.15)));
  const smooth = t * t * (3 - 2 * t);
  const ripple = Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.22;
  const shelfY = Math.min(-3.45, Math.max(seabed.floorY + 1.5, -3.65));
  return shelfY * (1 - smooth) + seabed.floorY * smooth + ripple;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function makeProceduralNode(entry: SceneryLayerDef, matCache: Map<string, THREE.Material>): THREE.Object3D {
  const getMat = (color: string, flat = true) => {
    const key = `${color}|${flat ? 1 : 0}`;
    let m = matCache.get(key);
    if (!m) {
      m = flat ? new THREE.MeshLambertMaterial({ color, flatShading: true }) : toon(color);
      matCache.set(key, m);
    }
    return m;
  };

  const [sx, sy, sz] = entry.size;
  const baseColor = entry.color ?? "#7a8c99";
  const accentColor = entry.accent ?? "#3b7a4a";
  const group = new THREE.Group();
  group.position.set(entry.pos[0], entry.pos[1], entry.pos[2]);
  if (entry.ry) group.rotation.y = entry.ry;

  const prim = entry.primitive ?? "box";
  const shadows = entry.layer === "foreground" || entry.layer === "midground";

  const addMesh = (geo: THREE.BufferGeometry, color: string, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, flat = true) => {
    const mesh = new THREE.Mesh(geo, getMat(color, flat));
    mesh.position.set(px, py, pz);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  switch (prim) {
    case "karst": {
      // Rugged Vịnh Hạ Long striated dark-limestone mountain mass heavily draped in lush tropical green foliage
      // Uses only baseColor + accentColor so mergeStatic batches all karsts into 2 draw calls (<= 45 budget).
      const rBot = Math.max(sx, sz) * 0.5;
      const mainCliff = addMesh(new THREE.DodecahedronGeometry(0.5, 1), baseColor, 0, -sy * 0.08, 0);
      mainCliff.scale.set(sx * 0.95, sy * 0.92, sz * 0.88);
      const sideCrag = addMesh(new THREE.DodecahedronGeometry(0.5, 1), baseColor, sx * 0.32, -sy * 0.22, sz * 0.14);
      sideCrag.scale.set(sx * 0.65, sy * 0.66, sz * 0.62);
      const shoulder = addMesh(new THREE.DodecahedronGeometry(0.5, 1), baseColor, -sx * 0.34, -sy * 0.28, -sz * 0.1);
      shoulder.scale.set(sx * 0.58, sy * 0.55, sz * 0.58);
      const c1 = addMesh(new THREE.DodecahedronGeometry(rBot * 0.86, 1), accentColor, 0, sy * 0.28, 0);
      c1.scale.set(1.15, 0.58, 1.05);
      const c2 = addMesh(new THREE.DodecahedronGeometry(rBot * 0.68, 1), accentColor, sx * 0.3, sy * 0.04, sz * 0.16);
      c2.scale.set(1.1, 0.52, 1.0);
      const c3 = addMesh(new THREE.DodecahedronGeometry(rBot * 0.6, 1), accentColor, -sx * 0.32, -sy * 0.02, -sz * 0.08);
      c3.scale.set(1.05, 0.5, 0.98);
      break;
    }
    case "mountain": {
      // Natural multi-peaked rounded Vietnamese mountain ridge massif (avoids sharp Egyptian pyramids)
      const main = addMesh(new THREE.IcosahedronGeometry(0.5, 1), baseColor, 0, -sy * 0.12, 0);
      main.scale.set(sx * 1.05, sy * 0.82, sz * 0.92);
      const shoulder1 = addMesh(new THREE.IcosahedronGeometry(0.5, 1), accentColor, sx * 0.34, -sy * 0.22, sz * 0.08);
      shoulder1.scale.set(sx * 0.74, sy * 0.62, sz * 0.72);
      const shoulder2 = addMesh(new THREE.IcosahedronGeometry(0.5, 1), accentColor, -sx * 0.36, -sy * 0.25, -sz * 0.06);
      shoulder2.scale.set(sx * 0.68, sy * 0.56, sz * 0.68);
      break;
    }
    case "hull": {
      // Flattened Kilo-class submarine outer hull sitting cleanly flush beneath the playable deck
      const bodyLen = sx * 0.72;
      const body = addMesh(new THREE.CylinderGeometry(0.5, 0.52, bodyLen, 12), baseColor, 0, 0, 0, 0, 0, Math.PI / 2);
      body.scale.set(sy, 1, sz);
      const bow = addMesh(new THREE.SphereGeometry(0.5, 10, 8), accentColor, bodyLen * 0.5, 0, 0);
      bow.scale.set(sx * 0.24, sy * 0.96, sz * 0.96);
      const stern = addMesh(new THREE.ConeGeometry(0.5, sx * 0.24, 10), accentColor, -(bodyLen * 0.5 + sx * 0.11), 0, 0, 0, 0, Math.PI / 2);
      stern.scale.set(sy * 0.94, 1, sz * 0.94);
      break;
    }
    case "arch": {
      // Curved bridge support arch & angled steel V-brace
      addMesh(new THREE.CylinderGeometry(sx * 0.12, sx * 0.15, sy, 8), baseColor, -sx * 0.22, 0, 0, 0, 0, 0.18);
      addMesh(new THREE.CylinderGeometry(sx * 0.12, sx * 0.15, sy, 8), baseColor, sx * 0.22, 0, 0, 0, 0, -0.18);
      addMesh(new THREE.BoxGeometry(sx * 0.72, sy * 0.1, sz * 0.6), accentColor, 0, sy * 0.45, 0);
      break;
    }
    case "pyramid": {
      // Fansipan 3,143m stainless-steel pyramid landmark on stepped granite pedestal
      addMesh(new THREE.BoxGeometry(sx, sy * 0.24, sz), accentColor, 0, -sy * 0.38, 0);
      addMesh(new THREE.ConeGeometry(Math.max(sx, sz) * 0.52, sy * 0.76, 4), baseColor, 0, sy * 0.12, 0, 0, Math.PI / 4);
      break;
    }
    case "golden_ribbon": {
      // Continuous sweeping curved Golden Bridge ribbon (z = 5.2 - x^2 / 105) extending into hillsides on both ends
      for (let x = -Math.floor(sx/2); x <= sx/2; x++) {
        const height = bridgeHeight(x);
        const part = (width:number, h:number, d:number, color:string, y:number, z:number) => {
          const geo = new THREE.BoxGeometry(width,h,d);
          const pos = geo.attributes.position;
          for (let i=0; i<pos.count; i++) {
            const u = x + pos.getX(i);
            pos.setY(i, pos.getY(i) + bridgeHeight(u) - height);
            pos.setZ(i, pos.getZ(i) + 5.2 - u*u/105);
          }
          geo.computeVertexNormals();
          addMesh(geo, color, x, y + height, z);
        };
        part(1,.72,sz,"#7d5b3a",-.36,0);
        for (const side of [-1,1]) {
          part(1,1.05,.55,baseColor,-.42,side*7.12);
          part(1,.14,.18,"#e6c365",1.02,side*6.95);
          part(1,.08,.1,"#e6c365",.56,side*6.95);
          part(.12,1.04,.14,"#e6c365",.52,side*6.95);
        }
        part(1,.36,.62,accentColor,.18,6.48);
      }
      break;
    }
    case "golden_hand": {
      // Natural weathered mossy stone hand hugging the curved Golden Bridge tightly (blunt rounded fingertips, zero gap, zero deck clipping).
      // Local frame: +Z = outer railing (+7.0m), -Z = inner railing (-7.0m), Y=0 = bridge deck top.
      const stone = baseColor;
      const moss = accentColor;
      const lichen = "#7c7352";
      const mirror = sx < 0 ? -1 : 1;
      const s = Math.abs(sx) / 14;
      const railHalf = 7.0;

      // 1. Continuous sculpted cupped palm pressing flush under the golden girder (-7.5m..+7.5m)
      const palm = addMesh(new THREE.IcosahedronGeometry(0.5, 2), stone, 0, -2.5 * s, 0);
      palm.scale.set(10.8 * s, 4.2 * s, (railHalf * 2 + 1.6) * s);
      // Smooth cupped wrist tapering cleanly down into the mountainside cliff
      addMesh(new THREE.CylinderGeometry(4.2 * s, 5.4 * s, 11.0 * s, 12), stone, mirror * 0.4 * s, -8.8 * s, -1.2 * s, 0.22, 0, mirror * -0.1);
      const cliff1 = addMesh(new THREE.DodecahedronGeometry(6.8 * s, 1), moss, mirror * 0.8 * s, -14.2 * s, -2.6 * s);
      cliff1.scale.set(1.38, 0.88, 1.25);
      const cliff2 = addMesh(new THREE.DodecahedronGeometry(5.2 * s, 1), stone, -mirror * 2.2 * s, -12.8 * s, -1.6 * s);
      cliff2.scale.set(1.22, 0.85, 1.15);

      // 2. 4 natural weathered stone fingers hugging TIGHTLY against the outer golden railing (+7.0m)
      const fingerSpecs = [
        { ox: -3.4, len: 8.4, rad: 1.26, tiltX: -0.1, tiltZ: 0.06 }, // Index
        { ox: -1.1, len: 10.0, rad: 1.36, tiltX: -0.09, tiltZ: 0.02 }, // Middle
        { ox: 1.3, len: 9.0, rad: 1.3, tiltX: -0.1, tiltZ: -0.03 }, // Ring
        { ox: 3.4, len: 7.4, rad: 1.12, tiltX: -0.12, tiltZ: -0.08 }, // Pinky
      ];
      for (const f of fingerSpecs) {
        const fx = mirror * f.ox * s;
        const baseZ = (railHalf + f.rad * 0.82) * s;
        addMesh(new THREE.IcosahedronGeometry(f.rad * 1.16 * s, 1), stone, fx, -2.0 * s, baseZ - 0.35 * s);
        addMesh(
          new THREE.CylinderGeometry(f.rad * 0.96 * s, f.rad * 1.14 * s, f.len * 0.56 * s, 12),
          stone,
          fx,
          (f.len * 0.22 - 1.6) * s,
          baseZ,
          f.tiltX,
          0,
          mirror * f.tiltZ,
        );
        const midY = (f.len * 0.48 - 1.45) * s;
        const midZ = baseZ - f.len * 0.05 * s;
        addMesh(new THREE.IcosahedronGeometry(f.rad * 0.96 * s, 1), stone, fx, midY, midZ);
        const topY = midY + f.len * 0.22 * s;
        const topZ = midZ - f.len * 0.08 * s;
        addMesh(
          new THREE.CylinderGeometry(f.rad * 0.78 * s, f.rad * 0.95 * s, f.len * 0.44 * s, 12),
          stone,
          fx,
          topY,
          topZ,
          f.tiltX - 0.14,
          0,
          mirror * f.tiltZ,
        );
        addMesh(new THREE.IcosahedronGeometry(f.rad * 0.78 * s, 1), stone, fx, topY + f.len * 0.22 * s, topZ - 0.26 * s);
        const m1 = addMesh(new THREE.DodecahedronGeometry(f.rad * 0.5 * s, 0), moss, fx + 0.25 * s, midY, baseZ + f.rad * 0.72 * s);
        m1.scale.set(1.0, 1.35, 0.38);
        const m2 = addMesh(new THREE.DodecahedronGeometry(f.rad * 0.42 * s, 0), lichen, fx - 0.28 * s, midY - 1.8 * s, baseZ + f.rad * 0.7 * s);
        m2.scale.set(1.05, 1.15, 0.38);
      }

      // 3. Natural opposable thumb hugging TIGHTLY against the inner golden railing (-7.0m), seamlessly merged from palm
      const thumbRad = 1.42;
      const tx = -mirror * 2.4 * s;
      const thumbZ = -(railHalf + thumbRad * 0.8) * s;
      const thenar = addMesh(new THREE.IcosahedronGeometry(0.5, 2), stone, -mirror * 1.9 * s, -2.7 * s, -(railHalf - 1.1) * s);
      thenar.scale.set(5.6 * s, 4.6 * s, 6.2 * s);
      addMesh(new THREE.IcosahedronGeometry(thumbRad * 1.18 * s, 1), stone, tx, -1.8 * s, thumbZ + 0.35 * s);
      addMesh(new THREE.CylinderGeometry(thumbRad * 0.94 * s, thumbRad * 1.14 * s, 5.2 * s, 12), stone, tx, 0.5 * s, thumbZ, 0.14, 0, mirror * 0.08);
      addMesh(new THREE.IcosahedronGeometry(thumbRad * 0.94 * s, 1), stone, tx - mirror * 0.15 * s, 3.0 * s, thumbZ + 0.35 * s);
      addMesh(new THREE.CylinderGeometry(thumbRad * 0.76 * s, thumbRad * 0.92 * s, 3.6 * s, 12), stone, tx - mirror * 0.35 * s, 4.6 * s, thumbZ + 0.82 * s, 0.26, 0, mirror * 0.12);
      addMesh(new THREE.IcosahedronGeometry(thumbRad * 0.76 * s, 1), stone, tx - mirror * 0.55 * s, 6.2 * s, thumbZ + 1.25 * s);
      const tm = addMesh(new THREE.DodecahedronGeometry(0.72 * s, 0), moss, tx - mirror * 0.15 * s, 2.2 * s, thumbZ - thumbRad * 0.65 * s);
      tm.scale.set(1.05, 1.35, 0.42);
      break;
    }
    case "forest_slope": {
      // Lush emerald rainforest mountainside & terraced stone garden framing Bà Nà valley
      const base = addMesh(new THREE.IcosahedronGeometry(0.5, 2), baseColor, 0, -sy * 0.22, 0);
      base.scale.set(sx, sy * 0.72, sz);
      // Multi-tone tropical rainforest canopy clusters carpeting the slope
      const offsets: [number, number, number, number, string][] = [
        [-0.32, 0.12, -0.18, 0.28, accentColor],
        [0.0, 0.18, -0.22, 0.32, "#35693f"],
        [0.32, 0.14, -0.14, 0.29, accentColor],
        [-0.24, 0.08, 0.22, 0.26, "#4d7c46"],
        [0.22, 0.1, 0.2, 0.27, "#5e8546"],
        [-0.42, 0.02, 0.05, 0.22, "#2f5d38"],
        [0.44, 0.04, 0.02, 0.23, "#3b6e42"],
      ];
      for (const [ox, oy, oz, rad, col] of offsets) {
        const puff = addMesh(new THREE.DodecahedronGeometry(rad, 1), col, ox * sx, oy * sy, oz * sz);
        puff.scale.set(sx * 0.72, sy * 0.42, sz * 0.72);
      }
      break;
    }
    case "lobster_raft": {
      // Iconic Cam Ranh / Bình Ba floating lobster-farm raft (wooden walkway grid + colorful tin-roofed shack)
      const frame = "#8c6d4a";
      const beam = 0.28;
      // Outer wooden frame + cross walkways creating 2x2 aquaculture net pens
      addMesh(new THREE.BoxGeometry(sx, 0.24, beam), frame, 0, 0, sz * 0.5);
      addMesh(new THREE.BoxGeometry(sx, 0.24, beam), frame, 0, 0, -sz * 0.5);
      addMesh(new THREE.BoxGeometry(sx, 0.24, beam), frame, 0, 0, 0);
      addMesh(new THREE.BoxGeometry(beam, 0.24, sz), frame, sx * 0.5, 0, 0);
      addMesh(new THREE.BoxGeometry(beam, 0.24, sz), frame, -sx * 0.5, 0, 0);
      addMesh(new THREE.BoxGeometry(beam, 0.24, sz), frame, 0, 0, 0);
      // Small floating fisherman shack with colored roof on one corner
      addMesh(new THREE.BoxGeometry(sx * 0.34, sy * 0.75, sz * 0.34), baseColor, -sx * 0.26, sy * 0.42, -sz * 0.24);
      addMesh(new THREE.BoxGeometry(sx * 0.4, 0.22, sz * 0.4), accentColor, -sx * 0.26, sy * 0.86, -sz * 0.24);
      break;
    }
    case "river_terrain": {
      // Smooth continuous multi-octave undulating riverbank & rolling hills terrain (no flat slabs or floating pancakes!)
      const segX = 24;
      const segZ = 24;
      const geo = new THREE.PlaneGeometry(sx, sz, segX, segZ);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const colors = new Float32Array(pos.count * 3);
      const lowCol = new THREE.Color("#b39b6e"); // warm river shoreline earth/sand
      const midCol = new THREE.Color(baseColor);
      const highCol = new THREE.Color(accentColor);
      const tmp = new THREE.Color();

      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const lz = pos.getZ(i);
        // Edge falloff so outer edges taper smoothly down into water/horizon with zero hard box seams
        const nx = lx / (sx * 0.5);
        const nz = lz / (sz * 0.5);
        const edge = Math.max(0, 1 - Math.pow(Math.max(Math.abs(nx), Math.abs(nz)), 3.2));
        const hills =
          (Math.sin(lx * 0.055 + 0.7) * Math.cos(lz * 0.048) * 0.5 + 0.5) * 0.55 +
          (Math.sin(lx * 0.12 - lz * 0.09) * 0.5 + 0.5) * 0.28 +
          (Math.cos(lx * 0.03 + lz * 0.035) * 0.5 + 0.5) * 0.17;
        const h = (hills * sy - sy * 0.28) * edge - (1 - edge) * 3.2;
        pos.setY(i, h);

        const ht = Math.max(0, Math.min(1, (h + 1.5) / Math.max(1, sy * 0.85)));
        if (ht < 0.25) tmp.copy(lowCol).lerp(midCol, ht / 0.25);
        else tmp.copy(midCol).lerp(highCol, (ht - 0.25) / 0.75);
        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;
      }
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      let mat = matCache.get("__river_terrain_vc");
      if (!mat) {
        mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
        matCache.set("__river_terrain_vc", mat);
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
      break;
    }
    case "lantern_glow": {
      // Self-illuminated Hội An silk lantern or floating hoa đăng glowing brightly at night
      const glowKey = `glow|${baseColor}`;
      let glowMat = matCache.get(glowKey);
      if (!glowMat) {
        glowMat = new THREE.MeshBasicMaterial({ color: baseColor });
        matCache.set(glowKey, glowMat);
      }
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 1), glowMat);
      body.scale.set(sx, sy, sz);
      group.add(body);
      // Soft warm outer halo for crisp lantern radiance
      const haloKey = `halo|${baseColor}`;
      let haloMat = matCache.get(haloKey);
      if (!haloMat) {
        haloMat = new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.16, depthWrite: false });
        matCache.set(haloKey, haloMat);
      }
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), haloMat);
      halo.scale.set(sx * 1.35, sy * 1.25, sz * 1.35);
      group.add(halo);
      // Dark wood caps on top & bottom for hanging lanterns (sy > 0.45)
      if (sy > 0.45) {
        addMesh(new THREE.CylinderGeometry(sx * 0.24, sx * 0.24, sy * 0.14, 6), accentColor, 0, sy * 0.5, 0);
        addMesh(new THREE.CylinderGeometry(sx * 0.2, sx * 0.2, sy * 0.14, 6), accentColor, 0, -sy * 0.5, 0);
      }
      break;
    }
    case "window_glow": {
      // Warm self-illuminated shophouse window/doorway glow panel for night maps (e.g. Phố Cổ Hội An)
      const glowKey = `glow|${baseColor}`;
      let glowMat = matCache.get(glowKey);
      if (!glowMat) {
        glowMat = new THREE.MeshBasicMaterial({ color: baseColor });
        matCache.set(glowKey, glowMat);
      }
      group.add(new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), glowMat));
      break;
    }
    case "coral": {
      const r = Math.max(sx, sz) * 0.28;
      addMesh(new THREE.ConeGeometry(r, sy, 5), baseColor, 0, 0, 0, 0.18, 0, -0.15);
      addMesh(new THREE.ConeGeometry(r * 0.8, sy * 0.82, 5), accentColor, r * 0.9, -sy * 0.08, r * 0.5, -0.2, 0.5, 0.26);
      addMesh(new THREE.ConeGeometry(r * 0.72, sy * 0.74, 5), baseColor, -r * 0.85, -sy * 0.12, -r * 0.4, 0.25, -0.4, -0.22);
      break;
    }
    case "rock": {
      const m = addMesh(new THREE.DodecahedronGeometry(0.5, 0), baseColor);
      m.scale.set(sx, sy, sz);
      break;
    }
    case "lilypad": {
      addMesh(new THREE.CylinderGeometry(sx * 0.5, sx * 0.48, Math.max(0.06, sy), 9), baseColor);
      break;
    }
    case "cloud": {
      const m1 = addMesh(new THREE.IcosahedronGeometry(0.5, 0), baseColor, 0, 0, 0, 0, 0, 0, false);
      m1.scale.set(sx, sy, sz);
      const m2 = addMesh(new THREE.IcosahedronGeometry(0.5, 0), baseColor, sx * 0.34, -sy * 0.12, sz * 0.14, 0, 0, 0, false);
      m2.scale.set(sx * 0.68, sy * 0.75, sz * 0.72);
      const m3 = addMesh(new THREE.IcosahedronGeometry(0.5, 0), baseColor, -sx * 0.32, -sy * 0.1, -sz * 0.12, 0, 0, 0, false);
      m3.scale.set(sx * 0.64, sy * 0.72, sz * 0.68);
      break;
    }
    case "cylinder":
      addMesh(new THREE.CylinderGeometry(sx * 0.5, sx * 0.5, sy, 10), baseColor);
      break;
    case "cone":
      addMesh(new THREE.ConeGeometry(Math.max(sx, sz) * 0.5, sy, 8), baseColor);
      break;
    case "dome":
      addMesh(new THREE.SphereGeometry(0.5, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), baseColor).scale.set(sx, sy, sz);
      break;
    default:
      addMesh(new THREE.BoxGeometry(sx, sy, sz), baseColor);
      break;
  }
  return group;
}

function buildSeabedMesh(seabed: SeabedDef): THREE.Mesh {
  const radius = Math.max(115, seabed.shallowRadius * 3.8);
  const segs = 28;
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const shallowCol = new THREE.Color(seabed.shelfColor ?? "#9e9d74");
  const deepCol = new THREE.Color(seabed.deepColor ?? "#133f45");
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    const t = Math.min(1, Math.max(0, (dist - seabed.shallowRadius * 0.45) / (seabed.shallowRadius * 1.15)));
    const smooth = t * t * (3 - 2 * t);
    const y = seabedHeightAt(seabed, x, z);
    pos.setY(i, y);

    tmp.copy(shallowCol).lerp(deepCol, smooth);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * Renders V2 `map.layers` (foreground / midground / background) and `map.seabed` (sloped underwater terrain
 * + coral/rocks/bèo ecosystem) into a single batched group keeping map draw calls well under 45.
 */
export function buildSceneryAndSeabed(
  def: MapDef,
  placeProp: (pd: PropDef) => THREE.Object3D | null,
): THREE.Group | null {
  if (!def.layers?.length && !def.seabed) return null;
  const root = new THREE.Group();
  const batchGroup = new THREE.Group();
  const matCache = new Map<string, THREE.Material>();

  const addLayerEntry = (entry: SceneryLayerDef) => {
    // Solid Polyfork layers are already rendered via `def.boxes` (m: entry.asset) to avoid duplicates.
    if (entry.solid && entry.asset.startsWith("pf/")) return;
    if (entry.asset.startsWith("pf/")) {
      const bound = POLYFORK_BOUNDS[entry.asset];
      const s = bound && bound.size[1] > 0.01 ? entry.size[1] / bound.size[1] : 1;
      const o = placeProp({
        a: entry.asset,
        p: [entry.pos[0], entry.pos[1] - entry.size[1] / 2, entry.pos[2]],
        ry: entry.ry,
        s,
      });
      if (o) batchGroup.add(o);
    } else {
      batchGroup.add(makeProceduralNode(entry, matCache));
    }
  };

  if (def.layers) {
    for (const entry of def.layers) addLayerEntry(entry);
  }
  if (def.seabed) {
    root.add(buildSeabedMesh(def.seabed));
    for (const sp of def.seabed.props) addLayerEntry(sp);

    // Lush, dense Polyfork seabed meadow (clustered seagrass, seaweed carpets, mossy boulders, corals, starfish, lily pads)
    // All merged via mergeStatic(batchGroup) into shared vertex-color batches (zero extra draw calls).
    let hash = 2166136261;
    for (let i = 0; i < def.id.length; i++) hash = Math.imul(hash ^ def.id.charCodeAt(i), 16777619);
    const rand = seededRand(hash);
    const isOcean = def.id === "cam_ranh_sub" || def.id === "ha_long_bay";
    const waterBaseY = def.mechanics?.find((m) => m.kind === "tide_submerge")?.baseY ?? (isOcean ? -2.2 : -1.2);
    const minR = isOcean ? 5.5 : 8.5;
    const maxR = Math.max(30, def.seabed.shallowRadius * 1.45);

    const placeSeabed = (asset: string, px: number, pz: number, targetH: number, yOffset = 0, surface = false) => {
      const floorY = seabedHeightAt(def.seabed!, px, pz);
      const py = surface ? waterBaseY - 0.05 : floorY + yOffset;
      let h = targetH;
      if (!surface && py + h > waterBaseY - 0.16) {
        h = Math.max(0.32, waterBaseY - 0.16 - py);
      }
      const bound = POLYFORK_BOUNDS[asset];
      const s = bound && bound.size[1] > 0.01 ? h / bound.size[1] : 1;
      const o = placeProp({ a: asset, p: [px, py, pz], ry: rand() * Math.PI * 2, s });
      if (o) batchGroup.add(o);
    };

    // 1. Dense clustered seagrass & seaweed meadows (45-60 lush garden patches × 4-6 plants each = ~250-320 plants!)
    const clusterCount = isOcean ? 58 : 44;
    for (let c = 0; c < clusterCount; c++) {
      const ang = (c / clusterCount) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      // Bias 65% of clusters into the clear visible shallow-mid ring around the arena
      const radialT = rand() < 0.65 ? Math.pow(rand(), 1.35) * 0.62 : 0.55 + rand() * 0.45;
      const r = minR + radialT * (maxR - minR);
      const cx = Math.cos(ang) * r;
      const cz = Math.sin(ang) * r;

      // Anchor each patch with a mossy boulder, coral bommie, or coral colony
      const anchorRoll = rand();
      if (anchorRoll < 0.42) {
        placeSeabed(PF_MOSS_BOULDER, cx, cz, 1.05 + rand() * 1.15, -0.22);
      } else if (isOcean && anchorRoll < 0.64) {
        placeSeabed(PF_PILLAR_CORAL, cx, cz, 1.35 + rand() * 0.95, -0.05);
      } else if (isOcean && anchorRoll < 0.82) {
        placeSeabed(PF_STAGHORN_CORAL, cx, cz, 1.15 + rand() * 0.85, -0.05);
      } else if (isOcean && anchorRoll < 0.94) {
        placeSeabed(PF_CORAL_BOMMIE, cx, cz, 1.55 + rand() * 0.95, -0.28);
      } else if (!isOcean) {
        placeSeabed(PF_LILY_PADS, cx, cz, 0.52 + rand() * 0.35, 0, true);
      }

      // Surround every patch with 4-6 lush seagrass tufts & seaweed mats
      const floraInPatch = 4 + Math.floor(rand() * 3);
      for (let k = 0; k < floraInPatch; k++) {
        const a2 = rand() * Math.PI * 2;
        const d2 = 0.8 + rand() * 3.4;
        const fx = cx + Math.cos(a2) * d2;
        const fz = cz + Math.sin(a2) * d2;
        const fRoll = rand();
        if (fRoll < 0.62) {
          placeSeabed(PF_SEAGRASS, fx, fz, 1.25 + rand() * 1.05, -0.06);
        } else if (fRoll < 0.90) {
          placeSeabed(PF_SEAWEED, fx, fz, 0.36 + rand() * 0.36, -0.02);
        } else {
          placeSeabed(PF_STARFISH, fx, fz, 0.22 + rand() * 0.16, 0.04);
        }
      }
    }

    // 2. Extra foreground seagrass & seaweed carpet right in the shallow visible band around the arena
    const carpetCount = isOcean ? 70 : 52;
    for (let i = 0; i < carpetCount; i++) {
      const ang = (i / carpetCount) * Math.PI * 2 + (rand() - 0.5) * 0.2;
      const r = minR + rand() * Math.min(18, (maxR - minR) * 0.65);
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;
      if (rand() < 0.68) {
        placeSeabed(PF_SEAGRASS, px, pz, 1.15 + rand() * 0.95, -0.05);
      } else {
        placeSeabed(PF_SEAWEED, px, pz, 0.34 + rand() * 0.34, -0.02);
      }
    }
  }
  if (batchGroup.children.length) {
    root.add(mergeStatic(batchGroup, true));
  }
  // Subtle wide warm ambient-bounce lantern lights (no harsh blotchy hotspots on walls)
  if (def.layers?.some((l) => l.primitive === "lantern_glow")) {
    const lights: [number, number, number, number, number][] = [
      [0, 11.5, -2, 0xffb35c, 1.45],
      [-20, 9.5, 16, 0xffa048, 1.15],
    ];
    for (const [lx, ly, lz, hex, intensity] of lights) {
      const pl = new THREE.PointLight(hex, intensity, 68, 1.6);
      pl.position.set(lx, ly, lz);
      root.add(pl);
    }
  }
  return root;
}
