import { box, ring, slab, type BoxKind, type MapDef, type V3 } from '../mapkit';

export const survival = ['last_stand', 'chaos_lab'] as const;
export function points(x: number, z: number, floor: number, dropPoints: V3[]) {
  const bases: V3[] = [[-x, floor, -z], [x, floor, -z], [x, floor, z], [-x, floor, z]];
  return {
    vaults: bases,
    spawns: bases.map(([a, y, b]): V3 => [a, y + 1.3, b]),
    coinSpawns: dropPoints,
    dropPoints,
    dropMinBase: 5,
  };
}

export function waveArena(def: Omit<MapDef, 'allowedEvents' | 'props' | 'levers' | 'movers' | 'zones' | 'sweepers'> &
  Partial<Pick<MapDef, 'props' | 'levers' | 'movers' | 'zones' | 'sweepers'>>): MapDef {
  return { allowedEvents: [], props: [], levers: [], movers: [], zones: [], sweepers: [], ...def };
}

export function terrainBoxes(terrain: { kind: BoxKind; strips: readonly (readonly [number, number, number, number, number])[] }) {
  return terrain.strips.map(([x, z, width, depth, top]) =>
    slab(terrain.kind, x, z, width + 0.0002, depth + 0.0002, top, 0.6, { hidden: true, terrain: true }));
}

export const waterDrops = (r: number, y = 0.4) => ring([0, y, r]);

export function ascent(x: number, z: number, dir: -1 | 1, steps: number, top: number, width: number, run = 1) {
  return Array.from({ length: steps }, (_, i) => {
    const rise = top * (i + 1) / steps;
    return box('stair', x + dir * (i + 0.5) * run, rise / 2, z, run, rise, width);
  });
}
