import * as THREE from 'three';

function makeWoodFloorTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  const tones = ['#cfa97e', '#c69d70', '#d5b288', '#c09668', '#cca579', '#d7b68e', '#c49b6d', '#cfa87c'];
  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    ctx.fillStyle = tones[row % tones.length];
    ctx.fillRect(0, y, 512, plankH);
    // Subtle wood grain streaks
    ctx.fillStyle = 'rgba(138, 98, 56, 0.08)';
    for (let g = 0; g < 6; g++) {
      ctx.fillRect(0, y + 6 + g * 10, 512, 2);
    }
    // Plank seams
    ctx.fillStyle = 'rgba(120, 88, 58, 0.28)';
    ctx.fillRect(0, y, 512, 2);
    const jointX = ((row * 173 + 90) % 420) + 40;
    ctx.fillRect(jointX, y, 2, plankH);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  ry = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildLockerUnit(
  bodyMat: THREE.Material,
  trimMat: THREE.Material,
  darkMat: THREE.Material,
  chromeMat: THREE.Material,
  openDoor: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const w = 1.24;
  const h = 3.05;
  const d = 0.86;
  const footH = 0.16;

  // 4 short legs
  for (const fx of [-w * 0.4, w * 0.4]) {
    for (const fz of [-d * 0.36, d * 0.36]) {
      addBox(g, 0.14, footH, 0.14, trimMat, fx, footH * 0.5, fz);
    }
  }

  const baseY = footH;
  if (!openDoor) {
    // Closed locker carcass
    addBox(g, w, h, d, bodyMat, 0, baseY + h * 0.5, 0);
    // Front door panel inset
    addBox(g, w - 0.14, h - 0.16, 0.06, trimMat, 0, baseY + h * 0.5, d * 0.5 + 0.01);
    // Top & bottom vent louvers
    for (let i = 0; i < 3; i++) {
      addBox(g, 0.52, 0.055, 0.04, darkMat, 0, baseY + h - 0.42 - i * 0.11, d * 0.5 + 0.04);
      addBox(g, 0.52, 0.055, 0.04, darkMat, 0, baseY + 0.38 + i * 0.11, d * 0.5 + 0.04);
    }
    // Silver handle
    addBox(g, 0.08, 0.28, 0.08, chromeMat, -w * 0.33, baseY + h * 0.48, d * 0.5 + 0.06);
  } else {
    // Open locker: hollow interior box (back, top, bottom, left, right)
    const wall = 0.08;
    addBox(g, w, h, wall, darkMat, 0, baseY + h * 0.5, -d * 0.5 + wall * 0.5); // back
    addBox(g, w, wall, d, bodyMat, 0, baseY + h - wall * 0.5, 0); // top
    addBox(g, w, wall, d, bodyMat, 0, baseY + wall * 0.5, 0); // bottom
    addBox(g, wall, h, d, bodyMat, -w * 0.5 + wall * 0.5, baseY + h * 0.5, 0); // left
    addBox(g, wall, h, d, bodyMat, w * 0.5 - wall * 0.5, baseY + h * 0.5, 0); // right
    // Interior shelf + coat rod
    addBox(g, w - wall * 2, 0.07, d - 0.14, trimMat, 0, baseY + h - 0.65, -0.02);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, w - wall * 2, 10), chromeMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, baseY + h - 0.86, 0.05);
    g.add(rod);

    // Swung-open door hinged on right edge (~55 deg open)
    const hinge = new THREE.Group();
    hinge.position.set(w * 0.5 - 0.05, baseY + h * 0.5, d * 0.5);
    hinge.rotation.y = 0.96;
    const doorW = w - 0.12;
    addBox(hinge, doorW, h - 0.14, 0.06, trimMat, -doorW * 0.5, 0, 0);
    for (let i = 0; i < 3; i++) {
      addBox(hinge, 0.48, 0.055, 0.03, darkMat, -doorW * 0.5, h * 0.5 - 0.42 - i * 0.11, 0.035);
      addBox(hinge, 0.48, 0.055, 0.03, darkMat, -doorW * 0.5, -h * 0.5 + 0.38 + i * 0.11, 0.035);
    }
    addBox(hinge, 0.07, 0.26, 0.08, chromeMat, -doorW + 0.16, -0.04, 0.05);
    g.add(hinge);
  }
  return g;
}

function buildPunchingBag(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.45, metalness: 0.55 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd14338, roughness: 0.42, metalness: 0.06 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x333842, roughness: 0.8 });

  // Ceiling mount + rod
  addBox(g, 0.55, 0.12, 0.55, metalMat, 0, 5.2, 0);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.45, 12), metalMat);
  rod.position.set(0, 4.45, 0);
  g.add(rod);

  // V-straps
  for (const sx of [-0.22, 0.22]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.65, 0.05), strapMat);
    strap.position.set(sx * 0.6, 3.55, 0);
    strap.rotation.z = sx > 0 ? 0.36 : -0.36;
    g.add(strap);
  }

  // Plump punching bag capsule (hangs cleanly at y = 1.4..3.3, well clear of benches)
  const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.15, 10, 20), redMat);
  bag.position.set(0, 2.35, 0);
  bag.castShadow = true;
  bag.receiveShadow = true;
  g.add(bag);
  return g;
}

function buildMiniFridge(): THREE.Group {
  const g = new THREE.Group();
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xe8dac2, roughness: 0.42, metalness: 0.04 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.72 });
  const noteMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.75 });
  const footMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.7 });

  // Rounded-looking body (main box + side bevel cylinders)
  const w = 1.55;
  const h = 2.05;
  const d = 1.1;
  addBox(g, w, h, d, creamMat, 0, 0.08 + h * 0.5, 0);
  addBox(g, w - 0.1, h - 0.1, 0.08, creamMat, 0, 0.08 + h * 0.5, d * 0.5 + 0.03);
  // Short dark feet
  for (const fx of [-0.6, 0.6]) {
    for (const fz of [-0.38, 0.38]) {
      addBox(g, 0.14, 0.08, 0.14, footMat, fx, 0.04, fz);
    }
  }
  // Chrome horizontal handle
  addBox(g, 0.38, 0.08, 0.12, chromeMat, -0.36, 1.18, d * 0.5 + 0.11);
  // Yellow sticky note
  const note = addBox(g, 0.28, 0.28, 0.02, noteMat, 0.42, 1.58, d * 0.5 + 0.08);
  note.rotation.z = -0.1;
  return g;
}

function buildFireExtinguisher(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.15 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.4 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });

  const cyl = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.62, 8, 16), redMat);
  cyl.castShadow = true;
  g.add(cyl);
  // White instruction label
  const lbl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.04), labelMat);
  lbl.position.set(0, 0.02, 0.19);
  g.add(lbl);
  // Bracket + nozzle top
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.03, 8, 18), darkMat);
  strap.rotation.x = Math.PI / 2;
  strap.position.set(0, -0.14, 0);
  g.add(strap);
  addBox(g, 0.1, 0.18, 0.1, darkMat, 0, 0.52, 0);
  addBox(g, 0.26, 0.06, 0.06, darkMat, 0.1, 0.58, 0);
  return g;
}

function buildWoodenBench(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc68548, roughness: 0.68 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3f4652, roughness: 0.5, metalness: 0.45 });

  // 3 oak planks on top
  for (const sz of [-0.26, 0, 0.26]) {
    addBox(g, 2.3, 0.12, 0.23, woodMat, 0, 0.62, sz);
  }
  // Sturdy metal legs + crossbars firmly planted on y = 0
  for (const lx of [-0.88, 0.88]) {
    for (const lz of [-0.3, 0.3]) {
      addBox(g, 0.1, 0.56, 0.1, metalMat, lx, 0.28, lz);
    }
    addBox(g, 0.1, 0.08, 0.68, metalMat, lx, 0.22, 0);
  }
  addBox(g, 1.76, 0.07, 0.08, metalMat, 0, 0.22, 0);
  return g;
}

export async function createLineupDecor() {
  const group = new THREE.Group();
  group.name = 'ZoozDays 3D locker room';

  // Warm light-oak plank floor
  const floorTex = makeWoodFloorTexture();
  group.userData.floorTexture = floorTex;
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(24, 0.3, 14), floorMat);
  floor.position.set(0, -0.15, 0.8);
  floor.receiveShadow = true;
  group.add(floor);

  // Cozy warm-beige walls + dark slate chair-rail trim & baseboard
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb5, roughness: 0.94 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x525866, roughness: 0.6 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x3b404c, roughness: 0.65 });

  addBox(group, 24, 8.5, 0.4, wallMat, 0, 4.1, -3.35);
  addBox(group, 24, 0.22, 0.46, railMat, 0, 1.68, -3.3);
  addBox(group, 24, 0.28, 0.46, baseMat, 0, 0.14, -3.3);

  addBox(group, 0.4, 8.5, 14, wallMat, -9.8, 4.1, 1.8);
  addBox(group, 0.46, 0.22, 14, railMat, -9.76, 1.68, 1.8);
  addBox(group, 0.46, 0.28, 14, baseMat, -9.76, 0.14, 1.8);

  addBox(group, 0.4, 8.5, 14, wallMat, 9.8, 4.1, 1.8);
  addBox(group, 0.46, 0.22, 14, railMat, 9.76, 1.68, 1.8);
  addBox(group, 0.46, 0.28, 14, baseMat, 9.76, 0.14, 1.8);

  // 6 pastel slate-blue lockers in center-back (locker #4 has swung-open door)
  const lockerBodyMat = new THREE.MeshStandardMaterial({ color: 0x7b9cb0, roughness: 0.55, metalness: 0.12 });
  const lockerTrimMat = new THREE.MeshStandardMaterial({ color: 0x6c8ca0, roughness: 0.52, metalness: 0.15 });
  const lockerDarkMat = new THREE.MeshStandardMaterial({ color: 0x2c3c49, roughness: 0.85 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.72 });

  const lockerCount = 6;
  const lockerStep = 1.28;
  for (let i = 0; i < lockerCount; i++) {
    const unit = buildLockerUnit(lockerBodyMat, lockerTrimMat, lockerDarkMat, chromeMat, i === 3);
    unit.position.set((i - (lockerCount - 1) / 2) * lockerStep, 0, -2.55);
    group.add(unit);
  }

  // Left: Red hanging punching bag
  const bag = buildPunchingBag();
  bag.position.set(-5.6, 0, -1.75);
  group.add(bag);

  // Right: Cream mini-fridge + red fire extinguisher
  const fridge = buildMiniFridge();
  fridge.position.set(5.35, 0, -2.35);
  group.add(fridge);

  const ext = buildFireExtinguisher();
  ext.position.set(6.95, 1.55, -2.92);
  group.add(ext);

  // Foreground sides: Two wooden benches with sturdy legs (leaving center open for 1-8 beasts)
  const leftBench = buildWoodenBench();
  leftBench.position.set(-6.7, 0, 1.0);
  leftBench.rotation.y = 0.26;
  group.add(leftBench);

  const rightBench = buildWoodenBench();
  rightBench.position.set(6.7, 0, 1.0);
  rightBench.rotation.y = -0.26;
  group.add(rightBench);

  return group;
}

export function disposeLineupDecor(group: THREE.Object3D) {
  (group.userData.floorTexture as THREE.Texture | undefined)?.dispose();
  group.traverse(object => {
    if (object instanceof THREE.InstancedMesh) {
      object.dispose();
    } else if (object instanceof THREE.Mesh) {
      if (!object.geometry.userData.shared) object.geometry.dispose();
      const mats = Array.isArray(object.material) ? object.material : [object.material];
      for (const m of mats) if (!m.userData.shared) m.dispose();
    }
  });
  group.removeFromParent();
}
