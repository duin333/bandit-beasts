// Dữ liệu nền menu (cảnh sân đền): mặc định nằm ở đây, bản chỉnh tay đọc từ /assets/menu.json (do trang chỉnh nền ?menuedit ghi ra).
export type V3 = [number, number, number];
/** Một vật trang trí: k = đường dẫn model dưới assets/props (không có .glb); r = xoay (radian XYZ); s = scale XYZ; flip = lật gương theo từng trục */
export interface MenuItem { k: string; p: V3; r: V3; s: V3; flip?: [boolean, boolean, boolean] }
/** anim = tên clip animation (rỗng = tư thế đứng mặc định của menu); speed = tốc độ phát */
export type PartKey = "head" | "body" | "armR" | "armL" | "footR" | "footL" | "tail";
export const PART_KEYS: PartKey[] = ["head", "body", "armR", "armL", "footR", "footL", "tail"];
export const PART_NAME: Record<PartKey, string> = { head: "Đầu", body: "Thân", armR: "Tay phải", armL: "Tay trái", footR: "Chân phải", footL: "Chân trái", tail: "Đuôi" };
/** Điểm khớp (toạ độ cha) mà bộ phận xoay quanh: vai cho tay, hông cho chân, gốc đuôi; đầu/thân xoay quanh nút của chính nó (base) */
export function partPivot(k: PartKey, base: V3): V3 {
  switch (k) {
    case "armR": return [-0.284, -0.17, 0.05]; case "armL": return [0.284, -0.17, 0.05];
    case "footR": return [-0.24, -0.55, 0.05]; case "footL": return [0.24, -0.55, 0.05];
    case "tail": return [0, -0.45, -0.45];
    default: return base;
  }
}
/** Lệch của một bộ phận so với tư thế/animation đang chạy: p = dời (toạ độ cha), r = xoay (radian XYZ) */
export interface PartXf { p: V3; r: V3 }
/** Vật cầm trên tay/đầu thú (model GLB gắn vào thân thú): toạ độ cục bộ của thú */
export interface HeldDef { k: string; p: V3; r: V3; s: V3 }
export interface MenuActor { a: string; p: V3; ry: number; anim?: string; speed?: number; parts?: Partial<Record<PartKey, PartXf>>; held?: HeldDef | null }
export interface MenuData {
  items: MenuItem[];
  actors: Record<"thief" | "chaser" | "dazed" | "raider", MenuActor>;
  cam: { pos: V3; target: V3; sway: number };
  env: { fog: string; fogD: number; light: number };
}
interface StageItem { p: [number, number, number]; ry?: number; s?: number; sx?: number; sy?: number; sz?: number }
const STAGE_MODELS: { k: string; at: StageItem[] }[] = [
  { k: "pirate/castle-wall", at: [-1.2, 2.0, 5.2, 8.4, 11.2].map((x) => ({ p: [x, 0, -9] as [number, number, number], s: 1.65 })) },
  { k: "pirate/tower-base", at: [{ p: [-2.8, 0, -8.2], s: 1.5 }, { p: [14.8, 0, -8.2], s: 1.5 }] },
  { k: "nature/statue_column", at: [{ p: [0.4, 0, -4.8], s: 9 }, { p: [11.6, 0, -4.8], s: 9 }] },
  { k: "vault", at: [{ p: [6, 0, -5.2], s: 2.0 }] },
  { k: "chest", at: [{ p: [2.6, 0, -3.4], ry: 0.35, s: 1.3 }, { p: [3.1, 0, -2.4], ry: -0.2, s: 1.1 }, { p: [2.7, 1.25, -3.3], ry: 0.1, s: 0.9 }, { p: [9.6, 0, -3.4], ry: -0.4, s: 1.2 }] },
  { k: "barrel", at: [{ p: [0.4, 0, -1.6], s: 1.1 }, { p: [12.6, 0, -2.0], s: 1.0 }] },
  { k: "crate", at: [{ p: [11.4, 0, -3.0], ry: 0.3, s: 1.2 }, { p: [1.4, 0, -2.6], ry: -0.3, s: 1.1 }] },
  // cảnh vật hai bên và phía sau: rừng nhiều lớp, bụi cây, đá, hoa
  { k: "nature/tree_fat", at: [{ p: [-8, 0, -10], s: 11 }, { p: [21, 0, -11], s: 12 }, { p: [-14, 0, -4], s: 9 }, { p: [-22, 0, -14], s: 12 }, { p: [30, 0, -14], s: 11 }, { p: [6, 0, -30], s: 16 }] },
  { k: "nature/tree_oak", at: [{ p: [18, 0, -5], s: 10 }, { p: [25, 0, -2], s: 8 }, { p: [-17, 0, -9], s: 10 }, { p: [-4, 0, -22], s: 12 }, { p: [16, 0, -24], s: 12 }, { p: [-28, 0, -6], s: 9 }] },
  { k: "nature/tree_pineTallA", at: [{ p: [-12, 0, -18], s: 13 }, { p: [3, 0, -26], s: 15 }, { p: [11, 0, -20], s: 14 }, { p: [24, 0, -20], s: 13 }, { p: [-24, 0, -22], s: 15 }, { p: [34, 0, -22], s: 14 }] },
  { k: "nature/tree_pineTallB", at: [{ p: [-8, 0, -28], s: 16 }, { p: [20, 0, -30], s: 16 }, { p: [-18, 0, -30], s: 14 }, { p: [28, 0, -6], s: 12 }] },
  { k: "nature/tree_small", at: [{ p: [-6.5, 0, 0.5], s: 8 }, { p: [19.5, 0, 1.5], s: 8 }, { p: [-11, 0, 2], s: 7 }] },
  { k: "nature/plant_bushLargeTriangle", at: [{ p: [-5.5, 0, -4], s: 9, ry: 0.6 }, { p: [16, 0, -3], s: 8, ry: 2.4 }, { p: [-9, 0, -1], s: 7, ry: 1.2 }, { p: [20, 0, 0], s: 8, ry: 3.6 }, { p: [-3, 0, -12], s: 10, ry: 2 }, { p: [15, 0, -12], s: 10, ry: 4 }] },
  { k: "nature/rock_largeC", at: [{ p: [-3.5, 0, -2], s: 4 }, { p: [15, 0, -1], s: 3.5, ry: 1 }, { p: [-16, 0, -2], s: 6 }, { p: [27, 0, 3], s: 6, ry: 2 }] },
  { k: "nature/stone_tallB", at: [{ p: [-10, 0, -6], s: 7 }, { p: [22, 0, -7], s: 8, ry: 1 }] },
  { k: "nature/flower_redA", at: [{ p: [1.8, 0, 0.8], s: 3 }, { p: [10.8, 0, 0.5], s: 3 }, { p: [4.5, 0, -1.2], s: 3 }, { p: [-2.5, 0, 3], s: 3 }, { p: [14.5, 0, 3.5], s: 3 }] },
  { k: "nature/flower_yellowA", at: [{ p: [2.4, 0, 1.4], s: 3 }, { p: [9.8, 0, 1.2], s: 3 }, { p: [7.8, 0, -1.4], s: 3 }, { p: [-3.5, 0, 1.5], s: 3 }, { p: [13.5, 0, 2], s: 3 }] },
  { k: "nature/mushroom_redGroup", at: [{ p: [0.8, 0, 0.2], s: 3 }, { p: [12.2, 0, 0.2], s: 3 }, { p: [-6, 0, 4], s: 3 }] },
];

export const DEFAULT_MENU = (): MenuData => ({
  items: STAGE_MODELS.flatMap((m) => m.at.map((it): MenuItem => { const s = it.s ?? 1; return { k: m.k, p: [...it.p] as V3, r: [0, it.ry ?? 0, 0], s: [s * (it.sx ?? 1), s * (it.sy ?? 1), s * (it.sz ?? 1)] }; })),
  actors: { thief: { a: "rabbit", p: [8.0, 0.95, 1.6], ry: -0.3, held: { k: "chest", p: [0, 0.95, 0], r: [0, 0, 0], s: [0.55, 0.55, 0.55] } }, chaser: { a: "bear", p: [9.9, 0.95, 3.2], ry: -0.5, held: { k: "vault", p: [0, -0.95, 0.62], r: [0, 0, 0], s: [0.3, 0.3, 0.3] } }, dazed: { a: "cat", p: [3.4, 0.95, 3.0], ry: 0.45 }, raider: { a: "fox", p: [5.9, 0.95, 3.0], ry: 0.05 } },
  cam: { pos: [4.6, 1.7, 11.2], target: [4.6, 3.9, -6], sway: 1 },
  env: { fog: "#bfe3ff", fogD: 0.004, light: 1.1 },
});
