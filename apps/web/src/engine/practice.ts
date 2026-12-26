import * as THREE from "three";
import { PRACTICE_MAP, PRACTICE_RACK, type PracticeWeapon } from "@bb/shared";
import { makeLabel } from "./scene-kit";
import { chaosModels, loadChaosModel, mapModels } from "./assets";


const names: Record<PracticeWeapon, string> = {
  fish: "Cá khô", bat: "Gậy", pan: "Chảo", balloon: "Bóng nước", shovel: "Xẻng",
  hammer: "Búa", lollipop: "Kẹo", plunger: "Giác hút", foam: "Súng xốp",
  rocket: "Tên lửa", blower: "Máy thổi", hot_potato: "Bom",
};

export function loadPracticeRack() {
  return Promise.all([loadChaosModel("power-pad"), ...PRACTICE_RACK.map(({weapon}) =>
    weapon === "foam" ? null : loadChaosModel(weapon))]);
}

export function addPracticeRack(group: THREE.Group) {
  const side = PRACTICE_MAP.half * 2;
  const grid = new THREE.GridHelper(side, side, 0xffffff, 0xffffff);
  grid.position.y = .012;
  grid.material.transparent = true;
  grid.material.opacity = .12;
  grid.material.depthWrite = false;
  group.add(grid);
  const displays: THREE.Group[] = [];
  for (const {weapon,x,z} of PRACTICE_RACK) {
    const station = new THREE.Group();
    station.position.set(x,0,z);
    station.name = "practice-" + weapon;
    const pad = chaosModels.get("power-pad")?.clone(true);
    const item = (weapon === "foam" ? mapModels.get("blaster/blaster-a") : chaosModels.get(weapon))?.clone(true);
    if (pad) {
      pad.position.y += .055;
      station.add(pad);
    }
    group.add(station);
    if (!item) continue;
    const size = new THREE.Box3().setFromObject(item).getSize(new THREE.Vector3());
    item.scale.multiplyScalar(1.05 / Math.max(size.x,size.y,size.z,0.1));
    item.rotation.y += 0.85;
    item.position.sub(new THREE.Box3().setFromObject(item).getCenter(new THREE.Vector3()));
    item.position.y += 0.78;
    const label = makeLabel(names[weapon], "#ffffff", undefined, undefined, true);
    label.scale.multiplyScalar(1.2);
    label.position.y = 1.62;
    const display = new THREE.Group();
    display.add(item,label);
    displays.push(display);
    station.add(display);
  }
  return (pos: THREE.Vector3) => {
    for (const display of displays) {
      const {x,z} = display.parent!.position;
      display.visible = (pos.x-x)**2 + (pos.z-z)**2 > 1.05**2;
    }
  };
}
