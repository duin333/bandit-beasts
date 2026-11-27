// 3 · Đảo Cướp Biển — đảo cát, 4 tàu cướp biển là base, pháo đài giữa đảo. Cơ chế: thùng rượu lăn qua các lối.
import { stairs, baseSets, box, defineMap, rot90, slab, stand, sym4, sym4p, sym4s, HALF_PI_ as HP, type LeverDef } from "../mapkit";

const WALL = "pirate/castle-wall";
// Cổng pháo đài: 2 cổng luôn mở, 2 cổng đóng. Kéo cần gạt (4 cần quanh pháo đài, dùng chung trạng thái) để đổi cặp cổng mở.
const gateNS = [0, 1].map((k) => stand("wall", 0, k ? 13.4 : -13.4, 6, 4.4, 2.8, 0, { m: WALL }));
const gateEW = [0, 1].map((k) => stand("wall", k ? 13.4 : -13.4, 0, 2.8, 4.4, 6, 0, { m: WALL, ry: HP }));
const LEVER_POS: [number, number, number] = [-19, 0, -19];
const pirateLevers: LeverDef[] = [0, 1, 2, 3].map((k) => (k === 0 ? { pos: LEVER_POS, shut: gateEW, open: gateNS } : { pos: rot90(LEVER_POS, k), shut: [], open: [], link: 0 }));
export const PIRATE = defineMap({
  id: "pirate_isle",
  name: "Đảo Cướp Biển",
  tag: "Thùng rượu lăn khắp lối",
  half: 60,
  sky: "day",
  below: "water",
  levers: pirateLevers,
  boxes: [
    slab("floor", 0, 0, 88, 88, 0, 2, { c: "#e8d29b" }),
    // 4 tàu: boong là sàn đi được, cầu ván nối vào đảo
    ...sym4(slab("dock", -48, -46, 5.8, 16, 0.3, 1, { c: "#8a5a34" })),
    ...sym4(box("bridge", -43.4, 0.1, -46, 4.4, 0.6, 5.6, { c: "#a8794f" })),
    // pháo đài giữa đảo: 4 mặt tường, mỗi mặt có cổng rộng 6m
    ...sym4(stand("wall", -7.5, -13.4, 9, 2.8, 4.4, 0, { m: WALL })),
    ...sym4(stand("wall", 7.5, -13.4, 9, 2.8, 4.4, 0, { m: WALL })),
    ...sym4(stand("block", -13, -13, 3.6, 3.6, 5, 0, { m: "pirate/tower-watch" })),
    // tháp canh + kho báu giữa pháo đài
    stand("platform", 0, 0, 8, 8, 1.2, 0, { c: "#caa86a" }),
    stand("block", 0, 0, 3.2, 3.2, 3.4, 1.2, { m: "pirate/tower-base" }),
    // thùng, rương, đá cản bãi cát
    ...sym4(stand("crate", -29, -14, 2, 2, 1.5)),
    ...sym4(stand("crate", -14, -28, 2, 2, 1.5)),
    ...sym4(stand("crate", -30, -30, 2, 2, 1.5)),
    ...sym4(stand("block", -20, -6, 4.4, 3.6, 2.2, 0, { m: "pirate/rocks-c" })),
    ...sym4(stand("block", -6, -24, 3.6, 4.4, 2.2, 0, { m: "pirate/rocks-b", ry: HP })),
    ...sym4(stand("block", -35, -6, 2.2, 2.2, 1.3, 0, { m: "pirate/barrel" })),
    ...sym4(stand("block", -6, -35, 2.2, 2.2, 1.3, 0, { m: "pirate/barrel" })),
    ...stairs(0, -7, "z", 1, 4, 4, 0.3, 0.75, 0, "stair", { c: "#bc996b" }).flatMap(sym4),
  ],
  props: [
    // tàu cướp biển: boong nằm ngang mặt đảo (đặt thấp 2.85m so với gốc model)
    ...sym4p({ a: "pirate/ship-pirate-large", p: [-48, -2.85, -46], s: 1.5 }),
    ...sym4p({ a: "pirate/flag-pirate-high-pennant", p: [-52, 0.3, -52], h: 5 }),
    ...sym4p({ a: "pirate/cannon", p: [-44, 0.3, -42], h: 1.5, ry: HP }),
    ...sym4p({ a: "pirate/barrel", p: [-50, 0.3, -40], h: 1.3 }),
    // đảo: cọ, đá, cát
    ...sym4p({ a: "pirate/palm-detailed-bend", p: [-34, 0, -40], h: 6 }),
    ...sym4p({ a: "pirate/palm-straight", p: [-40, 0, -28], h: 6, ry: 1 }),
    ...sym4p({ a: "pirate/palm-detailed-straight", p: [-18, 0, -40], h: 6.5 }),
    ...sym4p({ a: "pirate/palm-bend", p: [-41, 0, -12], h: 5.5, ry: 2 }),
    ...sym4p({ a: "pirate/rocks-sand-a", p: [-24, 0, -42], h: 2.4 }),
    ...sym4p({ a: "pirate/rocks-sand-c", p: [-42, 0, -22], h: 2.4 }),
    ...sym4p({ a: "pirate/grass-patch", p: [-30, 0, -20], h: 0.5 }),
    ...sym4p({ a: "pirate/crate-bottles", p: [-30, 0, -24], h: 1 }),
    ...sym4p({ a: "pirate/chest", p: [-38, 0, -8], h: 0.9, ry: 0.5 }),
    ...sym4p({ a: "pirate/cannon", p: [-10, 0, -15.5], h: 1.5 }),
    ...sym4p({ a: "pirate/flag-pennant", p: [-13, 4.6, -13], h: 2.5 }),
    ...sym4p({ a: "pirate/mast", p: [-8, 1.2, -8], h: 7 }),
    // ngoài khơi
    ...sym4p({ a: "pirate/ship-wreck", p: [-66, -3.2, 0], s: 1.3, ry: HP }),
    ...sym4p({ a: "pirate/boat-row-large", p: [-62, -3, -24], h: 1.4, ry: 0.5 }),
    ...sym4p({ a: "pirate/ship-large", p: [-70, -3.4, -46], s: 1.2, ry: 0.2 }),
    ...sym4p({ a: "pirate/rocks-a", p: [-58, -3.4, 20], h: 5 }),
  ],
  // thùng rượu lăn dọc 4 lối quanh pháo đài (cao 1.4m — nhảy qua được)
  sweepers: [
    ...sym4s({ a: "pirate/barrel", size: [1.8, 1.5, 1.8], from: [-24.5, -40], to: [-24.5, 40], y: 0, period: 9, phase: 0 }),
  ],
  ...baseSets({ v: 48, s: 42, lane: 24, side: 30, top: 0.3 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"],
  theme: { sky: "#9fd3ff", fog: "#cfe9ff", water: "#2a86b8", colors: { floor: "#e8d29b", dock: "#8a5a34", bridge: "#a8794f", platform: "#caa86a", wall: "#9aa0a8", crate: "#c9783a", block: "#8a8f98" } },
});
