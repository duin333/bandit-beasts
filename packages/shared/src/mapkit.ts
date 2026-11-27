import type { ModeId } from "./constants";
// Bộ khung dựng map: kiểu dữ liệu + hàm tiện ích đối xứng + cơ chế động xác định theo thời gian trận.
// Mọi thứ ở đây thuần dữ liệu/hàm → server (Rapier) và client (dự đoán + hiển thị) dùng chung một nguồn.
import type { EventId } from "./events";

export type V3 = [number, number, number];
export type BoxKind = "dock" | "crate" | "platform" | "wall" | "bridge" | "island" | "floor" | "block" | "stair";

export interface BoxDef {
  pos: V3;
  size: V3; // kích thước đầy đủ; mỗi hộp vừa là hình vẽ vừa là collider
  kind: BoxKind;
  /** Model GLB ("kit/tên") kéo giãn vừa khít hộp thay cho khối màu */
  m?: string;
  /** Xoay model quanh Y (rad, bội của π/2) — chỉ hình ảnh */
  ry?: number;
  /** Màu riêng cho khối (ghi đè màu theo kind) */
  c?: string;
  /** Chỉ collider, KHÔNG vẽ (bù va chạm cho prop trang trí / phần đặc của model) */
  hidden?: boolean;
  /** Chỉ hình, KHÔNG va chạm (model có lối đi thật bên trong; phần đặc đã có collider "hidden" riêng) */
  ghost?: boolean;
}

/** Vật trang trí thuần hình ảnh, KHÔNG va chạm */
export interface PropDef { a: string; p: V3; ry?: number; s?: number; h?: number; fit?: V3 }

/** Vùng cơ chế: push = băng chuyền/dòng sông, pad = bệ nhảy, lift = ống gió */
export interface ZoneDef {
  k: "push" | "pad" | "lift";
  c: [number, number]; // tâm XZ
  size: [number, number]; // rộng × sâu
  y: [number, number]; // dải độ cao chân người chơi để có tác dụng
  v: V3; // push: vận tốc cộng thêm (x,z) · pad: vy phóng · lift: vy mục tiêu
}

/** Vật chạy qua lại theo lịch xác định theo thời gian trận (cẩu, tàu, xe, piston…). Chạm thân = bị đẩy + choáng. */
export interface SweeperDef {
  a: string; // model hiển thị
  size: V3;
  from: [number, number];
  to: [number, number];
  y: number; // độ cao đáy
  period: number; // giây cho 1 vòng đi–về
  phase: number; // 0..1
  ry?: number;
}

export interface MapDef {
  id: MapId;
  name: string;
  tag: string; // một cụm từ mô tả cơ chế riêng (hiện ở card)
  half: number; // nửa cạnh vùng chơi (lốc xoáy, thủy triều)
  boxes: BoxDef[];
  props: PropDef[];
  zones: ZoneDef[];
  sweepers: SweeperDef[];
  /** Sàn di động (hộp đặc chạy theo thời gian, chở người đứng trên) */
  movers: MoverDef[];
  /** Cần gạt: bật/tắt tập hộp chắn (shut = có khi tắt) / cầu (open = có khi bật) */
  levers: LeverDef[];
  vaults: V3[];
  spawns: V3[];
  coinSpawns: V3[]; // phần tử 4..7 cũng là chỗ rơi Thùng Gỗ
  dropPoints: V3[];
  allowedEvents: EventId[];
  /** Khoảng cách tối thiểu từ điểm thả tới mọi base (mặc định 18m) */
  dropMinBase?: number;
  /** Nhân trọng lực của riêng map (Trạm Mặt Trăng) */
  gravityMul?: number;
  /** Skybox: tên file trong /assets/sky */
  sky: "morning" | "day" | "night" | "space" | "alien" | "none";
  /** Hiện đáy mây / nước / hố đen dưới map */
  below: "water" | "clouds" | "void" | "floor";
  theme: { sky: string; fog: string; water: string | null; colors: Partial<Record<BoxKind, string>> };
}

export type MapId =
  | "harbor_sunset" | "sky_bank" | "pirate_isle" | "factory" | "fairy_town" | "suburb"
  | "rail_yard" | "moon_base" | "wild_forest" | "toy_room" | "foam_range";

// ---------- đối xứng xoay 90° quanh tâm ----------
export const rot90 = ([x, y, z]: V3, k: number): V3 => {
  let p: V3 = [x, y, z];
  for (let i = 0; i < k; i++) p = [-p[2], p[1], p[0]];
  return p;
};
const rotSize = ([w, h, d]: V3, k: number): V3 => (k % 2 ? [d, h, w] : [w, h, d]);
const rotXZ = ([x, z]: [number, number], k: number): [number, number] => { const r = rot90([x, 0, z], k); return [r[0], r[2]]; };
const HALF_PI = Math.PI / 2;

/** 4 bản sao xoay 90° của một hộp (model xoay theo) */
export const sym4 = (b: BoxDef): BoxDef[] => [0, 1, 2, 3].map((k) => ({ ...b, pos: rot90(b.pos, k), size: rotSize(b.size, k), ry: b.m ? (b.ry ?? 0) - k * HALF_PI : undefined }));
export const sym4p = (p: PropDef): PropDef[] => [0, 1, 2, 3].map((k) => ({ ...p, p: rot90(p.p, k), ry: (p.ry ?? 0) - k * HALF_PI }));
export const sym4z = (z: ZoneDef): ZoneDef[] => [0, 1, 2, 3].map((k) => {
  const c = rotXZ(z.c, k), v = rot90(z.v, k);
  return { ...z, c, size: k % 2 ? [z.size[1], z.size[0]] : z.size, v };
});
export const sym4s = (s: SweeperDef): SweeperDef[] => [0, 1, 2, 3].map((k) => ({
  ...s, from: rotXZ(s.from, k), to: rotXZ(s.to, k), size: rotSize(s.size, k), phase: (s.phase + k / 4) % 1, ry: (s.ry ?? 0) - k * HALF_PI,
}));
export const ring = (p: V3): V3[] => [0, 1, 2, 3].map((k) => rot90(p, k));

// ---------- hộp: viết tắt ----------
export const box = (kind: BoxKind, x: number, y: number, z: number, w: number, h: number, d: number, o: Partial<BoxDef> = {}): BoxDef => ({ kind, pos: [x, y, z], size: [w, h, d], ...o });
/** Sàn có mặt trên ở độ cao `top` */
export const slab = (kind: BoxKind, cx: number, cz: number, w: number, d: number, top = 0, thick = 2, o: Partial<BoxDef> = {}): BoxDef => box(kind, cx, top - thick / 2, cz, w, thick, d, o);
/** Khối đứng trên mặt sàn `base`, cao h */
export const stand = (kind: BoxKind, cx: number, cz: number, w: number, d: number, h: number, base = 0, o: Partial<BoxDef> = {}): BoxDef => box(kind, cx, base + h / 2, cz, w, h, d, o);
/** Bậc thang (mỗi bậc cao ≤ 0.45m để đi lên tự nhiên): lên theo +x hoặc +z */
export function stairs(x0: number, z0: number, axis: "x" | "z", dir: 1 | -1, width: number, steps: number, rise = 0.4, run = 1.1, base = 0, kind: BoxKind = "stair", o: Partial<BoxDef> = {}): BoxDef[] {
  const out: BoxDef[] = [];
  for (let i = 0; i < steps; i++) {
    const h = rise * (i + 1), off = (i + 0.5) * run * dir;
    out.push(axis === "x" ? box(kind, x0 + off, base + h / 2, z0, run, h, width, o) : box(kind, x0, base + h / 2, z0 + off, width, h, run, o));
  }
  return out;
}

// ---------- cơ chế động ----------
/** Vị trí vật chạy theo thời gian trận t (giây): đi–về mượt, deterministic */
export function sweeperPos(s: SweeperDef, t: number): [number, number] {
  const u = ((t / s.period + s.phase) % 1 + 1) % 1;
  const k = 0.5 - 0.5 * Math.cos(u * Math.PI * 2); // 0→1→0
  return [s.from[0] + (s.to[0] - s.from[0]) * k, s.from[1] + (s.to[1] - s.from[1]) * k];
}
/** Hướng chuyển động đơn vị tại thời điểm t (dùng để đẩy người trúng) */
export function sweeperDir(s: SweeperDef, t: number): [number, number] {
  const u = ((t / s.period + s.phase) % 1 + 1) % 1;
  const sgn = u < 0.5 ? 1 : -1;
  const dx = s.to[0] - s.from[0], dz = s.to[1] - s.from[1], l = Math.hypot(dx, dz) || 1;
  return [(dx / l) * sgn, (dz / l) * sgn];
}
export interface MoverDef { size: V3; from: V3; to: V3; period: number; phase: number; c?: string; m?: string }
/** link: cần phụ dùng chung trạng thái với cần gốc (chỉ số) — để đặt nhiều cần đối xứng cho các đội */
export interface LeverDef { pos: V3; shut: BoxDef[]; open: BoxDef[]; link?: number }
/** Tâm sàn di động tại thời điểm t (cùng đường cong với sweeper) */
export function moverPos(s: MoverDef, t: number): V3 {
  const u = ((t / s.period + s.phase) % 1 + 1) % 1;
  const k = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
  return [s.from[0] + (s.to[0] - s.from[0]) * k, s.from[1] + (s.to[1] - s.from[1]) * k, s.from[2] + (s.to[2] - s.from[2]) * k];
}
/** Hộp va chạm của mọi sàn di động + hộp cần gạt đang bật tại thời điểm t, theo mặt nạ cần gạt */
export function dynamicBoxes(map: MapDef, t: number, leverMask: number): BoxDef[] {
  const out: BoxDef[] = map.movers.map((m) => ({ kind: "platform", pos: moverPos(m, t), size: m.size } as BoxDef));
  map.levers.forEach((lv, i) => { if (lv.link !== undefined) return; for (const b of (leverMask >> i) & 1 ? lv.open : lv.shut) out.push(b); });
  return out;
}
export const LEVER_RANGE = 2.6;
export interface ZoneEffect { px: number; pz: number; pad: number; lift: number | null }
const NONE: ZoneEffect = { px: 0, pz: 0, pad: 0, lift: null };
/** Tổng tác dụng của các vùng lên người chơi ở (x, feetY, z). Trả hằng số NONE nếu không có để khỏi cấp phát. */
export function zoneEffect(zones: ZoneDef[], x: number, feetY: number, z: number): ZoneEffect {
  let e: ZoneEffect | null = null;
  for (const zn of zones) {
    if (Math.abs(x - zn.c[0]) > zn.size[0] / 2 || Math.abs(z - zn.c[1]) > zn.size[1] / 2 || feetY < zn.y[0] || feetY > zn.y[1]) continue;
    e ??= { px: 0, pz: 0, pad: 0, lift: null };
    if (zn.k === "push") { e.px += zn.v[0]; e.pz += zn.v[2]; }
    else if (zn.k === "pad") e.pad = Math.max(e.pad, zn.v[1]);
    else e.lift = Math.max(e.lift ?? 0, zn.v[1]);
  }
  return e ?? NONE;
}

/** Điền mặc định cho map: các mảng tuỳ chọn → rỗng */
export function defineMap(m: Omit<MapDef, "props" | "zones" | "sweepers" | "movers" | "levers"> & Partial<Pick<MapDef, "props" | "zones" | "sweepers" | "movers" | "levers">>): MapDef {
  return { props: [], zones: [], sweepers: [], movers: [], levers: [], ...m };
}

/** Bộ điểm chuẩn 4 phía: két ở (-v,-v), spawn ở (-s,-s), 4 điểm giữa cạnh (lane), 4 điểm thả Thùng Gỗ (side) + tâm */
export function baseSets(o: { v: number; s: number; lane: number; side: number; top?: number }) {
  const t = o.top ?? 0;
  return {
    vaults: ring([-o.v, t, -o.v]),
    spawns: ring([-o.s, t + 2, -o.s]),
    coinSpawns: [...ring([0, t + 0.6, -o.lane]), ...ring([-o.side, t + 0.6, 0]), [0, t + 2, 0] as V3],
    dropPoints: ring([0, t + 0.6, -o.lane]),
  };
}
const PI = Math.PI, H = Math.PI / 2;
export { PI as PI_, H as HALF_PI_ };

/** Sàn hình chữ nhật có lỗ (hố/vực): trả về các hộp rời nhau phủ phần còn lại. holes: [cx, cz, w, d] */
export function floorWithHoles(kind: BoxKind, cx: number, cz: number, w: number, d: number, holes: [number, number, number, number][], top = 0, thick = 2, o: Partial<BoxDef> = {}): BoxDef[] {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const hs = holes.map(([hx, hz, hw, hd]) => [Math.max(x0, hx - hw / 2), Math.min(x1, hx + hw / 2), Math.max(z0, hz - hd / 2), Math.min(z1, hz + hd / 2)] as const);
  const xs = [...new Set([x0, x1, ...hs.flatMap((h) => [h[0], h[1]])])].sort((a, b) => a - b);
  const out: BoxDef[] = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1], mx = (a + b) / 2;
    const cut = hs.filter((h) => h[0] < mx && mx < h[1]).sort((p, q) => p[2] - q[2]);
    let z = z0;
    for (const h of [...cut, [0, 0, z1, z1] as const]) {
      if (h[2] > z + 1e-6) out.push(slab(kind, mx, (z + h[2]) / 2, b - a, h[2] - z, top, thick, o));
      z = Math.max(z, h[3]);
    }
  }
  return out;
}

/** 4v4 uses opposite bases from the four-base arena. */
export function mapForMode(map: MapDef, mode: ModeId): MapDef {
  if (mode !== "squad" || map.vaults.length === 2) return map;
  return { ...map, vaults: [map.vaults[0], map.vaults[2]], spawns: [map.spawns[0], map.spawns[2]] };
}
