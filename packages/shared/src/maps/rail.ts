// 7 · Ga Tàu Hàng — bãi container và 4 đường ray hình dấu #. Cơ chế: tàu hàng chạy cắt ngang các đường ray (lệch pha nhau).
import { stairs, baseSets, box, defineMap, slab, stand, sym4, sym4p, sym4s, HALF_PI_ as HP, type SweeperDef } from "../mapkit";

// một đoàn tàu: đầu máy + 3 toa, mỗi toa dài ~6.2m nối đuôi theo trục chạy (cùng pha nên giữ nguyên khoảng cách)
const consist = (models: string[]): SweeperDef[] => models.map((a, i) => ({
  a, size: [6.2, 3.6, 2.8], from: [-46 - 6.6 * i, -14], to: [46 - 6.6 * i, -14], y: 0, period: 16, phase: 0, ry: HP,
}));
export const RAIL = defineMap({
  id: "rail_yard",
  name: "Ga Tàu Hàng",
  tag: "Tàu chạy cắt ngang đường ray",
  half: 60,
  sky: "day",
  below: "floor",
  boxes: [
    slab("floor", 0, 0, 116, 116, 0, 2, { c: "#9a9283" }),
    // sân ga giữa (cao 1.2) + nhà ga
    stand("platform", 0, 0, 16, 16, 1.2, 0, { c: "#c9c2b0" }),
    stand("block", 0, 0, 6, 6, 4.5, 1.2, { m: "fantasy/wall-block", c: "#b04a3a" }),
    // bãi container: xếp từng cụm làm tường
    ...sym4(stand("block", -26, -26, 3.3, 6.6, 2.6, 0, { m: "water/cargo-container-a" })),
    ...sym4(stand("block", -23, -26, 3.3, 6.6, 2.6, 0, { m: "water/cargo-container-b" })),
    ...sym4(stand("block", -26, -33, 6.6, 3.3, 2.6, 0, { m: "water/cargo-container-c", ry: HP })),
    ...sym4(stand("block", -40, -6, 6.6, 3.3, 2.6, 0, { m: "water/cargo-container-a", ry: HP })),
    ...sym4(stand("block", -6, -40, 3.3, 6.6, 2.6, 0, { m: "water/cargo-container-b" })),
    // thùng & pallet thấp để nhảy qua
    ...sym4(stand("crate", -30, -10, 2, 2, 1.5)),
    ...sym4(stand("crate", -10, -30, 2, 2, 1.5)),
    ...sym4(stand("block", -36, -22, 3.3, 3, 1.65, 0, { m: "factory/box-large" })),
    // tường nhà kho trước base
    ...sym4(stand("wall", -52, -38, 1, 9, 3, 0, { c: "#6e665a" })),
    ...stairs(0, -11, "z", 1, 4, 4, 0.3, 0.75, 0, "stair", { c: "#b7a48b" }).flatMap(sym4),
  ],
  props: [
    // đường ray dài (mỗi đoạn 12m) dọc 4 trục #
    ...[-48, -36, -24, -12, 0, 12, 24, 36].flatMap((x) => sym4p({ a: "train/railroad-straight", p: [x, 0.02, -14], s: 3, ry: HP })),
    ...sym4p({ a: "factory/crane", p: [-18, 0, -52], h: 12, ry: 0.4 }),
    ...sym4p({ a: "factory/catwalk-straight", p: [-44, 0, -24], h: 0.6 }),
    ...sym4p({ a: "water/cargo-pile-a", p: [-48, 0, -10], h: 2.4, ry: HP }),
    ...sym4p({ a: "factory/warning-orange", p: [-20, 0, -16.5], h: 1.8 }),
    ...sym4p({ a: "factory/warning-orange", p: [-16.5, 0, -20], h: 1.8 }),
    ...sym4p({ a: "fantasy/lantern", p: [-6, 1.2, -6], h: 3.4 }),
    ...sym4p({ a: "survival/signpost", p: [-12, 0, -17.5], h: 3 }),
    ...sym4p({ a: "car/truck", p: [-48, 0, -47], h: 2.4, ry: 0.8 }),
    ...sym4p({ a: "survival/rock-flat", p: [-54, 0, -54], h: 1.4 }),
  ],
  // 4 đoàn tàu, mỗi đoàn chạy 1 đường ray, lệch pha 1/4 chu kỳ để không cùng lúc qua giao lộ
  sweepers: [
    ...consist(["train/train-locomotive-a", "train/train-carriage-box", "train/train-carriage-container-red", "train/train-carriage-flatbed"]).flatMap((s) => sym4s(s)),
  ],
  ...baseSets({ v: 48, s: 43, lane: 28, side: 30 }),
  allowedEvents: ["foam_drop", "fog", "coin_rain", "wind", "big_head", "low_grav"],
  theme: { sky: "#9fd3ff", fog: "#cfe9ff", water: "#6e665a", colors: { floor: "#9a9283", platform: "#c9c2b0", wall: "#6e665a", crate: "#c9783a", block: "#8e98a6" } },
});
