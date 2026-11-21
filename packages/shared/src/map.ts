// Bản đồ. Mọi map đối xứng xoay 90° quanh tâm → 4 két công bằng tuyệt đối (mục 8).
import type { EventId } from "./events";

export type MapId = "harbor_sunset" | "sky_bank";
type V3 = [number, number, number];

export interface MapDef {
  id: MapId;
  name: string;
  half: number; // nửa cạnh vùng chơi (lốc xoáy, thủy triều)
  boxes: BoxDef[];
  vaults: V3[];
  spawns: V3[];
  coinSpawns: V3[]; // phần tử 4..7 cũng là chỗ rơi Thùng Gỗ
  dropPoints: V3[];
  allowedEvents: EventId[];
  /** Đồ thị đường đi cho bot (map có vực). Không có thì bot đi thẳng. */
  nav?: { nodes: V3[]; edges: [number, number][] };
  theme: { sky: string; fog: string; water: string | null; colors: Partial<Record<BoxDef["kind"], string>> };
}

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

export const HARBOR_MAP: MapDef = {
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
  allowedEvents: ["fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#f6a46b", fog: "#f6a46b", water: "#2f7fb8", colors: { dock: "#a8794f", platform: "#e0b25a", crate: "#c9783a", wall: "#6c8ea8" } },
};

// "Ngân Hàng Trên Mây": 4 đảo két ở góc, 4 đảo phụ ở cạnh, đảo trung tâm có bục ngân hàng.
// Nối bằng cầu hẹp (Cầu Sập M08 sẽ sập các cầu này). Rơi khỏi đảo = ring-out.
const ring = (p: V3) => [0, 1, 2, 3].map((k) => rot90(p, k));
const SKY_NODES: V3[] = [...ring([-22, 0, -22]), ...ring([0, 0, -22]), [0, 0, 0]]; // 0..3 góc, 4..7 cạnh, 8 tâm
export const SKY_MAP: MapDef = {
  id: "sky_bank",
  name: "Ngân Hàng Trên Mây",
  half: 29,
  boxes: [
    ...sym4({ pos: [-22, -0.75, -22], size: [14, 1.5, 14], kind: "island" }),
    ...sym4({ pos: [0, -0.75, -22], size: [10, 1.5, 9], kind: "island" }),
    { pos: [0, -0.75, 0], size: [14, 1.5, 14], kind: "island" },
    { pos: [0, 0.6, 0], size: [6, 1.2, 6], kind: "platform" },
    // cầu chồng mép đảo 0.5m mỗi đầu để không có khe hở
    ...sym4({ pos: [-10, -0.4, -22], size: [11, 0.8, 3], kind: "bridge" }),
    ...sym4({ pos: [10, -0.4, -22], size: [11, 0.8, 3], kind: "bridge" }),
    ...sym4({ pos: [0, -0.4, -12.25], size: [3, 0.8, 11.5], kind: "bridge" }),
    ...sym4({ pos: [-26, 1, -17], size: [4, 2, 1], kind: "wall" }),
    ...sym4({ pos: [-17, 1, -26], size: [1, 2, 4], kind: "wall" }),
    ...sym4({ pos: [3.5, 0.6, -24], size: [1.5, 1.2, 1.5], kind: "crate" }),
  ],
  vaults: ring([-22, 0, -22]),
  spawns: ring([-18, 2, -18]),
  coinSpawns: [...ring([0, 0.6, -22]), ...ring([-10, 0.6, -22]), [0, 2.0, 0]],
  dropPoints: ring([0, 0.6, -12]),
  allowedEvents: ["fog", "coin_rain", "wind", "big_head", "low_grav"],
  nav: {
    nodes: SKY_NODES,
    edges: [
      [0, 4], [4, 1], [1, 5], [5, 2], [2, 6], [6, 3], [3, 7], [7, 0], // vòng góc–cạnh
      [4, 8], [5, 8], [6, 8], [7, 8], // nan hoa vào tâm
    ],
  },
  theme: { sky: "#9fd3ff", fog: "#cfe9ff", water: null, colors: { island: "#7cc36b", bridge: "#b08355", platform: "#ffd23f", wall: "#e8e0d0", crate: "#c9783a" } },
};

export const MAPS: Record<MapId, MapDef> = { harbor_sunset: HARBOR_MAP, sky_bank: SKY_MAP };
