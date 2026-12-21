import { WAVE1_IDS, VIETNAM_WAVE1, boatOffset, groundY, moverPos, TICK_HZ, type BoxDef, type MapDef } from '../packages/shared/src/index.ts';

const step = 0.5;
const surfaceKinds = new Set(['dock', 'island', 'bridge', 'platform', 'floor', 'stair']);

function measure(map: MapDef, withoutPanels: boolean, water?: number) {
  const removed = new Set(withoutPanels ? map.mechanics?.flatMap(m => m.kind === 'break_floor' ? m.boxIndices : []) : []);
  const boxes = map.boxes.filter((b, i) => surfaceKinds.has(b.kind) && !removed.has(i));
  const terrain = { ...map, boxes };
  const size = Math.ceil(map.half * 2 / step);
  const heights = new Float32Array(size * size).fill(-Infinity);
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const px = (x + 0.5) * step - map.half, pz = (z + 0.5) * step - map.half;
    const y = groundY(terrain, px, pz);
    if (y === null || (water !== undefined && y <= water)) continue;
    if (map.boxes.some(b => !b.ghost && !surfaceKinds.has(b.kind) &&
      Math.abs(px - b.pos[0]) < b.size[0] / 2 && Math.abs(pz - b.pos[2]) < b.size[2] / 2 &&
      b.pos[1] - b.size[1] / 2 < y + 1.8 && b.pos[1] + b.size[1] / 2 > y + 0.05)) continue;
    heights[z * size + x] = y;
  }
  let largest = 0;
  const seen = new Uint8Array(heights.length);
  for (let i = 0; i < heights.length; i++) {
    if (!Number.isFinite(heights[i]) || seen[i]) continue;
    const queue = [i];
    seen[i] = 1;
    for (let j = 0; j < queue.length; j++) {
      const at = queue[j], x = at % size;
      for (const next of [at - size, at + size, x > 0 ? at - 1 : -1, x + 1 < size ? at + 1 : -1]) {
        if (next < 0 || next >= heights.length || seen[next] || Math.abs(heights[at] - heights[next]) > 0.42) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    largest = Math.max(largest, queue.length);
  }
  const cell = (x: number, z: number) => Math.floor((z + map.half) / step) * size + Math.floor((x + map.half) / step);
  const center = cell(0, 0);
  const distances = new Float32Array(heights.length).fill(Infinity);
  if (Number.isFinite(heights[center])) {
    const queue = [center];
    distances[center] = 0;
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i], column = at % size;
      for (const next of [at - size, at + size, column > 0 ? at - 1 : -1, column + 1 < size ? at + 1 : -1]) {
        if (next < 0 || next >= heights.length || distances[next] !== Infinity || Math.abs(heights[at] - heights[next]) > 0.42) continue;
        distances[next] = distances[at] + step;
        queue.push(next);
      }
    }
  }
  const spawnPathM = Math.max(...map.spawns.map(([x, , z]) => distances[cell(x, z)]));
  return { area: largest * step ** 2, spawnPathM: Number.isFinite(spawnPathM) ? spawnPathM : null };
}

console.log(JSON.stringify(Object.fromEntries(WAVE1_IDS.map(id => {
  const map = VIETNAM_WAVE1[id];
  const tide = map.mechanics?.find(m => m.kind === 'tide_submerge');
  const boats = map.mechanics?.find(m => m.kind === 'floating_boats');
  const boatPhase = (seconds: number) => {
    const additions: BoxDef[] = boats?.moverIndices.map(index => {
      const mover = map.movers[index];
      return { kind: 'platform', pos: boatOffset(moverPos(mover, seconds), seconds * TICK_HZ, boats.bobAmp, boats.driftOutPerSec), size: mover.size };
    }) ?? [];
    return measure({ ...map, boxes: [...map.boxes, ...additions] }, false).area;
  };
  const breakPanels = map.mechanics?.some(m => m.kind === 'break_floor');
  const dry = measure(map, false);
  return [id, {
    connectedM2: dry.area,
    longestSpawnPathM: dry.spawnPathM,
    ...(tide && { peakDryM2: measure(map, false, tide.peakY).area }),
    ...(breakPanels && { afterBreakM2: measure(map, true).area }),
    ...(boats && { earlyBoatsM2: boatPhase(5.5), lateBoatsM2: boatPhase(89.5) }),
    spawnToCenterM: +Math.max(...map.spawns.map(([x, , z]) => Math.hypot(x, z))).toFixed(1),
  }];
})), null, 2));
