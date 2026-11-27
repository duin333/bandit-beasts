// 2 · Ngân Hàng Trên Mây — 4 đảo két ở góc, 4 đảo cạnh, đảo giữa có toà ngân hàng. Cơ chế: vực, cầu sập, ống gió lên bục cao.
import { baseSets, box, defineMap, ring, rot90, slab, stand, stairs, sym4, sym4p, sym4z, HALF_PI_ as HP, type MoverDef } from "../mapkit";

// 4 sàn di động chạy chéo từ đảo két góc vào đảo giữa (đường tắt nhưng phải canh nhịp, rớt là ring-out)
const shuttle = (k: number): MoverDef => ({ size: [6, 0.8, 6], from: rot90([-26, -0.4, -26], k), to: rot90([-14, -0.4, -14], k), period: 9, phase: 0, c: "#ffd23f" });

export const SKY = defineMap({
  id: "sky_bank",
  name: "Ngân Hàng Trên Mây",
  tag: "Ống gió lên bục cao",
  half: 56,
  sky: "day",
  below: "clouds",
  movers: [0, 1, 2, 3].map(shuttle),
  boxes: [
    ...sym4(slab("island", -38, -38, 20, 20, 0, 2)), // đảo két (góc)
    ...sym4(slab("island", 0, -38, 16, 14, 0, 2)), // đảo cạnh
    slab("island", 0, 0, 24, 24, 0, 2), // đảo giữa
    // cầu (chồng mép 0.25m hai đầu)
    ...sym4(box("bridge", -18, -0.4, -38, 20.5, 0.8, 9.5)),
    ...sym4(box("bridge", 18, -0.4, -38, 20.5, 0.8, 9.5)),
    ...sym4(box("bridge", 0, -0.4, -21.5, 10, 0.8, 19.5)),
    // toà ngân hàng: bục cao 3.6 có cầu thang bốn phía + hàng cột
    stand("platform", 0, 0, 10, 10, 3.6, 0, { c: "#ffd23f" }),
        // chướng ngại trên các đảo
    ...sym4(stand("wall", -44, -29, 4, 1, 2, 0, { m: "fantasy/wall-block", c: "#e8e0d0" })),
    ...sym4(stand("wall", -29, -44, 1, 4, 2, 0, { m: "fantasy/wall-block", c: "#e8e0d0" })),
    ...sym4(stand("crate", -34, -34, 2, 2, 1.5)),
    ...sym4(stand("crate", 4, -41, 2, 2, 1.5)),
    // chỗ nấp giữa cầu: cầu rộng 8m, giao tranh dàn ra thay vì dồn vào 1 đường hẹp
    ...sym4(stand("crate", -18, -35, 2, 2, 1.5)),
    ...sym4(stand("crate", -18, -41.2, 2, 2, 1.5)),
    ...sym4(stand("crate", 2.6, -22, 2, 2, 1.5)),
    ...stairs(0, -11.3, "z", 1, 6, 9, 0.4, 0.7).flatMap((b) => sym4(b)),
    ...sym4(stand("block", -12, -24, 3, 3, 1.4, 0, { m: "fantasy/wall-block", c: "#d9d2c0" })),
  ],
  props: [
    // vách đá lơ lửng dưới các đảo
    ...sym4p({ a: "nature/cliff_block_rock", p: [-38, -9.5, -38], h: 9 }),
    ...sym4p({ a: "nature/cliff_block_rock", p: [-43, -7, -33], h: 6 }),
    ...sym4p({ a: "nature/cliff_block_rock", p: [-33, -7, -43], h: 6 }),
    ...sym4p({ a: "nature/cliff_block_rock", p: [0, -8, -38], h: 7 }),
    { a: "nature/cliff_block_rock", p: [0, -10, 0], h: 10 },
    { a: "nature/cliff_block_rock", p: [-6, -7, 6], h: 6 }, { a: "nature/cliff_block_rock", p: [6, -7, -6], h: 6 },
    // cây, bụi, hoa
    ...sym4p({ a: "nature/tree_oak", p: [-47, 0, -47], h: 5 }),
    ...sym4p({ a: "nature/tree_fat", p: [-30, 0, -47], h: 5 }),
    ...sym4p({ a: "nature/tree_default", p: [-47, 0, -30], h: 5 }),
    ...sym4p({ a: "nature/plant_bushLarge", p: [-40, 0, -46], h: 1.2 }),
    ...sym4p({ a: "nature/flower_redA", p: [-36, 0, -40], h: 0.7 }),
    ...sym4p({ a: "nature/flower_yellowB", p: [-41, 0, -36], h: 0.7 }),
    ...sym4p({ a: "nature/tree_small", p: [4, 0, -43], h: 3.5 }),
    ...sym4p({ a: "nature/statue_column", p: [-10, 0, -10], h: 4 }),
    // toà ngân hàng
    ...sym4p({ a: "fantasy/pillar-stone", p: [-4.2, 3.6, -4.2], h: 5 }),
    { a: "fantasy/roof-high", p: [0, 8.6, 0], s: 11 },
    { a: "fantasy/fountain-round", p: [0, 3.6, 0], s: 2.2 },
    ...sym4p({ a: "fantasy/banner-red", p: [-4.5, 5, 0], h: 3 }),
    ...sym4p({ a: "fantasy/lantern", p: [-10, 0, -3], h: 3 }),
    ...sym4p({ a: "fantasy/hedge-large", p: [-10, 0, 7], h: 1.2, ry: HP }),
      ],
  zones: [
    // ống gió ở 4 phía của bục: đứng vào là bay lên bục cao
    ...sym4z({ k: "lift", c: [-8.5, -8.5], size: [3, 3], y: [-0.5, 4.4], v: [0, 9.5, 0] }),
  ],
  ...baseSets({ v: 40, s: 36, lane: 38, side: 38 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "big_head", "low_grav"],
  theme: { sky: "#9fd3ff", fog: "#cfe9ff", water: null, colors: { island: "#7cc36b", bridge: "#b08355", platform: "#ffd23f", wall: "#e8e0d0", crate: "#c9783a", block: "#d9d2c0" } },
});
