// Map MVP: "Cảng Cá Hoàng Hôn" bản greybox. Đối xứng xoay 90° quanh tâm → 4 két công bằng.
import type { EventId } from "./events";

export interface BoxDef {
  pos: [number, number, number];
  size: [number, number, number]; // full extents
  kind: "dock" | "crate" | "platform" | "wall" | "bridge" | "island";
}

const rot90 = ([x, y, z]: [number, number, number], k: number): [number, number, number] => {
  let p: [number, number, number] = [x, y, z];
  for (let i = 0; i < k; i++) p = [-p[2], p[1], p[0]];
  return p;
};
const rotSize = ([w, h, d]: [number, number, number], k: number): [number, number, number] =>
  k % 2 ? [d, h, w] : [w, h, d];

/** Tạo 4 bản sao xoay 90° của một khối */
const sym4 = (b: BoxDef): BoxDef[] => [0, 1, 2, 3].map((k) => ({ ...b, pos: rot90(b.pos, k), size: rotSize(b.size, k) }));

const vault0: [number, number, number] = [-22, 0, -22];

export const HARBOR_MAP = {
  id: "harbor_sunset",
  name: "Cảng Cá Hoàng Hôn",
  half: 30, // sàn chính 60×60m, ngoài là biển (ring-out)
  boxes: [
    { pos: [0, -1, 0], size: [60, 2, 60], kind: "dock" },
    { pos: [0, 0.75, 0], size: [10, 1.5, 10], kind: "platform" },
    ...sym4({ pos: [-8, 0.75, -14], size: [2, 1.5, 2], kind: "crate" }),
    ...sym4({ pos: [14, 0.75, -8], size: [2, 1.5, 2], kind: "crate" }),
    ...sym4({ pos: [-10, 1.5, 4], size: [1.2, 3, 8], kind: "wall" }),
    ...sym4({ pos: [-26, 1, -10], size: [4, 2, 1], kind: "wall" }),
    ...sym4({ pos: [-10, 1, -26], size: [1, 2, 4], kind: "wall" }),
  ] as BoxDef[],
  vaults: [0, 1, 2, 3].map((k) => rot90(vault0, k)),
  spawns: [0, 1, 2, 3].map((k) => rot90([-15, 2, -15], k)),
  coinSpawns: [
    ...[0, 1, 2, 3].map((k) => rot90([0, 0.6, -9], k)),
    ...[0, 1, 2, 3].map((k) => rot90([-14, 0.6, 0], k)),
    [0, 2.0, 0] as [number, number, number],
  ],
  // 4 điểm cách đều 4 két (dùng cho airdrop / mưa xu)
  dropPoints: [0, 1, 2, 3].map((k) => rot90([0, 0.6, -20], k)),
  allowedEvents: ["fog", "coin_rain", "wind", "quake", "big_head", "low_grav"] as EventId[],
};
