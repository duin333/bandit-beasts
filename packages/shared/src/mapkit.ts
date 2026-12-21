import type { ModeId } from "./constants";
// Bộ khung dựng map: kiểu dữ liệu + hàm tiện ích đối xứng + cơ chế động xác định theo thời gian trận.
// Mọi thứ ở đây thuần dữ liệu/hàm → server (Rapier) và client (dự đoán + hiển thị) dùng chung một nguồn.
import type { EventId } from "./events";
import type { GameModeId } from "./modes";
import type { ArenaMechanicDef } from "./mechanics";
import type { OsmMapMeta, SceneryLayerDef, SeabedDef } from "./maps/seabed";
import { POLYFORK_BOUNDS } from "./polyfork-bounds";

export type V3 = [number, number, number];
export type BoxKind = "dock" | "crate" | "platform" | "wall" | "bridge" | "island" | "floor" | "block" | "stair";

export interface BoxDef {
  cover?: boolean;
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
  /** Baked walkable terrain collision proxy. */
  terrain?: true;
  glass?: boolean;
  stretchModel?: boolean;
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

/** Vật chạy theo lộ trình xác định theo thời gian trận (cẩu, tàu, xe, piston…). Chạm thân = bị đẩy + choáng. */
export interface SweeperDef {
  /** Map-owned route (e.g. railway service); retained when A* patrols are regenerated. */
  fixed?: boolean;
  a: string; // model hiển thị
  size: V3;
  from: [number, number];
  to: [number, number];
  /** Lộ trình vòng vèo khép kín (ưu tiên thay cho đi thẳng from→to, chạy đều tốc độ quanh map) */
  path?: [number, number][];
  y: number; // độ cao đáy
  period: number; // giây cho 1 vòng
  phase: number; // 0..1
  ry?: number;
}

export interface MapDef {
  modes?: readonly GameModeId[];
  mechanics?: readonly ArenaMechanicDef[];
  survival?: {
    levels: readonly [number, number, number]; // start, final minute, overtime
  } & ({ hazard: 'water' | 'gas' } | { hazard: 'snow'; center: [number, number] });
  targetScore?: number;
  enclosed?: boolean;
  ceilingY?: number;
  indoorBounds?: { min: V3; max: V3 };
  indoorLight?: { ambient: string; key: string; intensity: number; warmPoints?: [number, number, number][] };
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
  /** V2 layered scenery (foreground / midground / background) with explicit collider parity. */
  layers?: readonly SceneryLayerDef[];
  /** V2 underwater seabed elevation & coral/rocks/bèo ecosystem for water maps. */
  seabed?: SeabedDef;
  /** V2 offline OSM geographic anchor & ODbL attribution metadata. */
  osm?: OsmMapMeta;
}

export const LEGACY_MAP_IDS = [
  "harbor_sunset", "sky_bank", "pirate_isle", "factory", "fairy_town", "suburb",
  "rail_yard", "moon_base", "wild_forest", "toy_room", "foam_range",
] as const;
export type LegacyMapId = (typeof LEGACY_MAP_IDS)[number];
export type Wave1MapId = "cam_ranh_sub" | "ha_long_bay" | "golden_bridge" | "fansipan_peak" | "cai_rang_market" | "hoi_an_lantern";
export type Wave2MapId = "my_dinh_arena" | "hanoi_station" | "ben_thanh_hall" | "hue_citadel" | "landmark_81" | "ben_tre_factory";
export type VietnamMapId = Wave1MapId | Wave2MapId;
export type MapId = LegacyMapId | VietnamMapId;

export const isLegacyMapId = (id: unknown): id is LegacyMapId =>
  typeof id === "string" && (LEGACY_MAP_IDS as readonly string[]).includes(id);

/** A5.1 — Deterministic default Vietnam map per mode when migrating retired legacy settings/defaults. */
export const DEFAULT_VIETNAM_MAP_BY_MODE: Readonly<Partial<Record<GameModeId, VietnamMapId>>> = Object.freeze({
  last_stand: "cam_ranh_sub",
  team_score: "my_dinh_arena",
  heist_rush: "ben_thanh_hall",
  chaos_lab: "ha_long_bay",
});

/**
 * A5.1 — Normalize a saved local setting / default / vote map ID against an active official catalog.
 * Preserves `custom_*` IDs; never aliases retired legacy IDs into the Vietnam catalog.
 */
export function migrateMapSetting(
  rawId: unknown,
  catalog: readonly MapId[],
  mode?: GameModeId,
): MapId {
  if (typeof rawId === "string") {
    if (rawId.startsWith("custom_")) return rawId as MapId;
    if ((catalog as readonly string[]).includes(rawId)) return rawId as MapId;
  }
  if (mode) {
    const preferred = DEFAULT_VIETNAM_MAP_BY_MODE[mode];
    if (preferred && catalog.includes(preferred)) return preferred;
  }
  return catalog[0] ?? "cam_ranh_sub";
}

/**
 * A5.1 — Normalize a saved lobby/vote map pool against an active catalog (and optional mode membership lookup).
 * Strips retired legacy IDs & out-of-mode entries; falls back to the full eligible catalog pool if empty.
 */
export function migrateMapPool(
  rawPool: unknown,
  catalog: readonly MapId[],
  mode?: GameModeId,
  modesOf?: (id: MapId) => readonly GameModeId[] | undefined,
): MapId[] {
  const eligible = mode && modesOf
    ? catalog.filter((id) => {
        const m = modesOf(id);
        return m === undefined || m.includes(mode);
      })
    : [...catalog];
  if (!Array.isArray(rawPool)) return eligible;
  const seen = new Set<MapId>();
  const kept: MapId[] = [];
  for (const item of rawPool) {
    if (typeof item !== "string") continue;
    const id = item as MapId;
    if (seen.has(id) || !eligible.includes(id)) continue;
    seen.add(id);
    kept.push(id);
  }
  return kept.length ? kept : eligible;
}

/** Legacy heist arenas sell loot at their team vaults. Tagged arenas have mode objectives. */
export const showsSellVaults = (map: MapDef, gameMode?: GameModeId) =>
  map.modes === undefined && (gameMode === undefined || gameMode === "classic");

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

export interface PfSolidOpts {
  ry?: number;
  s?: number;
  kind?: BoxKind;
  /** Optional total size adjustment [dw, dh, dd] in metres (default [0, 0, 0]) */
  pad?: V3;
}

export interface PfSolidPart {
  box: BoxDef;
  prop: PropDef;
}

/** Đặt model Polyfork có collider 1:1 ẩn theo đúng AABB thực tế trong POLYFORK_BOUNDS (chỉ cho phép ry là bội của π/2) */
export function pfSolid(asset: string, x: number, baseY: number, z: number, opts?: PfSolidOpts): PfSolidPart {
  const bound = POLYFORK_BOUNDS[asset];
  if (!bound) {
    throw new Error(`pfSolid: unknown Polyfork asset "${asset}". Run: node scripts/measure-polyfork.mjs`);
  }
  const ry = opts?.ry ?? 0;
  if (!Number.isFinite(ry)) {
    throw new Error(`pfSolid("${asset}"): ry must be finite`);
  }
  const q = Math.round(ry / HALF_PI);
  if (Math.abs(ry - q * HALF_PI) > 1e-4) {
    throw new Error(`pfSolid("${asset}"): ry=${ry} must be a multiple of π/2`);
  }
  const scale = opts?.s ?? 1;
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new Error(`pfSolid("${asset}"): s=${scale} must be > 0`);
  }

  const qMod = ((q % 4) + 4) % 4;
  const cos = [1, 0, -1, 0][qMod];
  const sin = [0, 1, 0, -1][qMod];

  const [minX, minY, minZ] = bound.min;
  const [maxX, maxY, maxZ] = bound.max;
  const x1 = minX * cos + minZ * sin, x2 = maxX * cos + maxZ * sin;
  const z1 = -minX * sin + minZ * cos, z2 = -maxX * sin + maxZ * cos;
  const rMinX = Math.min(x1, x2) * scale, rMaxX = Math.max(x1, x2) * scale;
  const rMinY = minY * scale, rMaxY = maxY * scale;
  const rMinZ = Math.min(z1, z2) * scale, rMaxZ = Math.max(z1, z2) * scale;

  const [px, py, pz] = opts?.pad ?? [0, 0, 0];
  const w = +Math.max(0.05, rMaxX - rMinX + px).toFixed(4);
  const h = +Math.max(0.05, rMaxY - rMinY + py).toFixed(4);
  const d = +Math.max(0.05, rMaxZ - rMinZ + pz).toFixed(4);
  const cx = +(x + (rMinX + rMaxX) / 2).toFixed(4);
  const cy = +(baseY + (rMinY + rMaxY) / 2).toFixed(4);
  const cz = +(z + (rMinZ + rMaxZ) / 2).toFixed(4);

  const prop: PropDef = { a: asset, p: [x, baseY, z] };
  if (ry !== 0) prop.ry = ry;
  if (scale !== 1) prop.s = scale;

  return {
    box: { kind: opts?.kind ?? "block", pos: [cx, cy, cz], size: [w, h, d], hidden: true },
    prop,
  };
}

/** Đặt model Polyfork thuần trang trí (KHÔNG sinh collider) */
export function pfDecor(asset: string, x: number, y: number, z: number, opts?: { ry?: number; s?: number }): PropDef {
  if (opts?.s !== undefined && (!Number.isFinite(opts.s) || opts.s <= 0)) {
    throw new Error(`pfDecor("${asset}"): s=${opts.s} must be > 0`);
  }
  const prop: PropDef = { a: asset, p: [x, y, z] };
  if (opts?.ry !== undefined && opts.ry !== 0) prop.ry = opts.ry;
  if (opts?.s !== undefined && opts.s !== 1) prop.s = opts.s;
  return prop;
}

/** 4 bản sao xoay 90° quanh tâm của một PfSolidPart */
export const sym4Pf = (part: PfSolidPart): PfSolidPart[] =>
  [0, 1, 2, 3].map((k) => ({
    box: { ...part.box, pos: rot90(part.box.pos, k), size: rotSize(part.box.size, k) },
    prop: { ...part.prop, p: rot90(part.prop.p, k), ry: (part.prop.ry ?? 0) - k * HALF_PI },
  }));

/** Tách danh sách PfSolidPart thành { boxes, props } để rải vào MapDef */
export function splitPf(parts: PfSolidPart[]): { boxes: BoxDef[]; props: PropDef[] } {
  return { boxes: parts.map((p) => p.box), props: parts.map((p) => p.prop) };
}

// ---------- cơ chế động ----------
/** Nội suy Catmull-Rom khép kín theo quãng đường đều trên path[] */
function sampleClosedPath(pts: [number, number][], u: number): [number, number] {
  const n = pts.length;
  const f = (((u % 1) + 1) % 1) * n;
  const i = Math.floor(f) % n;
  const t = f - Math.floor(f);
  const p0 = pts[(i - 1 + n) % n];
  const p1 = pts[i];
  const p2 = pts[(i + 1) % n];
  const p3 = pts[(i + 2) % n];
  const t2 = t * t, t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, z];
}
function closedPathLength(pts: [number, number][]): number {
  let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return Math.max(1, len);
}
/** Vị trí vật chạy theo thời gian trận t (giây): đi vòng vèo mượt hoặc đi–về, deterministic */
export function sweeperPos(s: SweeperDef, t: number): [number, number] {
  const u = ((t / s.period + s.phase) % 1 + 1) % 1;
  if (s.path && s.path.length >= 3) return sampleClosedPath(s.path, u);
  const k = 0.5 - 0.5 * Math.cos(u * Math.PI * 2); // 0→1→0
  return [s.from[0] + (s.to[0] - s.from[0]) * k, s.from[1] + (s.to[1] - s.from[1]) * k];
}
/** Hướng chuyển động đơn vị tại thời điểm t (dùng để đẩy người trúng & xoay đầu xe theo cua) */
export function sweeperDir(s: SweeperDef, t: number): [number, number] {
  if (s.path && s.path.length >= 3) {
    const [x0, z0] = sweeperPos(s, t - 0.06);
    const [x1, z1] = sweeperPos(s, t + 0.06);
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }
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

const SWEEPER_FALLBACK: Record<LegacyMapId, { a: string; size: V3; ry?: number }> = {
  harbor_sunset:  { a: "pf/chrome-arcology-transit-kit-87a0e1/boxy-delivery-van-a3ceae", size: [2.04, 2.9, 6.0] },
  factory:        { a: "pf/construction-site-9e40b0/skid-steer-loader-268f4d", size: POLYFORK_BOUNDS["pf/construction-site-9e40b0/skid-steer-loader-268f4d"].size },
  fairy_town:     { a: "pf/medieval-village-kit-ca0b43/wooden-cart-bf83d8", size: POLYFORK_BOUNDS["pf/medieval-village-kit-ca0b43/wooden-cart-bf83d8"].size },
  foam_range:     { a: "pf/stadium-5db167/team-minibus-f14295", size: POLYFORK_BOUNDS["pf/stadium-5db167/team-minibus-f14295"].size },
  wild_forest:    { a: "pf/nature-forest-kit-f29d6a/wooden-hand-cart-3ae5b5", size: POLYFORK_BOUNDS["pf/nature-forest-kit-f29d6a/wooden-hand-cart-3ae5b5"].size },
  moon_base:      { a: "pf/space-base-kit-cf65de/exploration-rover-7afd91", size: [2.66, 2.91, 4.55] },
  pirate_isle:    { a: "pf/pirate-cove-2ebea4/rowboat-c42d85", size: [1.34, 0.72, 3.0] },
  rail_yard:      { a: "pf/countryside-railway-9b4c57/track-maintenance-trolley-50cb76", size: POLYFORK_BOUNDS["pf/countryside-railway-9b4c57/track-maintenance-trolley-50cb76"].size },
  sky_bank:       { a: "pf/chrome-arcology-transit-kit-87a0e1/commuter-hover-pod-5b6307", size: [2.0, 2.12, 4.52] },
  suburb:         { a: "pf/japanese-suburban-city-street-baa482/kei-van-211ed5", size: POLYFORK_BOUNDS["pf/japanese-suburban-city-street-baa482/kei-van-211ed5"].size },
  toy_room:       { a: "pf/this-is-a-whimsical-dd1bde/bumper-car-eda915", size: POLYFORK_BOUNDS["pf/this-is-a-whimsical-dd1bde/bumper-car-eda915"].size },
};

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

/** Kiểm tra điểm (x,z) có mặt sàn đi được ở cao độ ~0 và không va chạm bất kỳ khối vật cản tĩnh nào */
function buildFreeGrid(half: number, boxes: BoxDef[], vaults: V3[], pad: number) {
  const STEP = 2;
  const minC = -half + 5, maxC = half - 5;
  const cols = Math.floor((maxC - minC) / STEP) + 1;
  const floors = boxes.filter((b) => {
    const top = b.pos[1] + b.size[1] / 2;
    return top >= -0.4 && top <= 0.45 && b.size[0] >= 3 && b.size[2] >= 3;
  });
  const obs = boxes.filter((b) => {
    if (b.ghost) return false;
    const base = b.pos[1] - b.size[1] / 2, top = b.pos[1] + b.size[1] / 2;
    return top > 0.35 && base < 2.4;
  });
  const grid = new Uint8Array(cols * cols); // 1 = đi được, 0 = bị chắn/hố
  const gx = (ix: number) => minC + ix * STEP;
  const gz = (iz: number) => minC + iz * STEP;
  const isFreePt = (x: number, z: number): boolean => {
    let onFloor = false;
    for (const f of floors) {
      if (Math.abs(x - f.pos[0]) <= f.size[0] / 2 - 0.8 && Math.abs(z - f.pos[2]) <= f.size[2] / 2 - 0.8) { onFloor = true; break; }
    }
    if (!onFloor) return false;
    for (const v of vaults) if (Math.hypot(x - v[0], z - v[2]) < 6.8) return false;
    for (const o of obs) {
      if (Math.abs(x - o.pos[0]) < o.size[0] / 2 + pad && Math.abs(z - o.pos[2]) < o.size[2] / 2 + pad) return false;
    }
    return true;
  };
  for (let iz = 0; iz < cols; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      grid[iz * cols + ix] = isFreePt(gx(ix), gz(iz)) ? 1 : 0;
    }
  }
  const snap = (x: number, z: number): [number, number] | null => {
    const cx = Math.max(0, Math.min(cols - 1, Math.round((x - minC) / STEP)));
    const cz = Math.max(0, Math.min(cols - 1, Math.round((z - minC) / STEP)));
    if (grid[cz * cols + cx]) return [cx, cz];
    for (let r = 1; r <= 12; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = cx + dx, nz = cz + dz;
          if (nx >= 0 && nx < cols && nz >= 0 && nz < cols && grid[nz * cols + nx]) return [nx, nz];
        }
      }
    }
    return null;
  };
  const segClear = (ax: number, az: number, bx: number, bz: number): boolean => {
    const d = Math.hypot(bx - ax, bz - az);
    const n = Math.max(2, Math.ceil(d / 1.0));
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (!isFreePt(ax + (bx - ax) * k, az + (bz - az) * k)) return false;
    }
    return true;
  };
  const astar = (s: [number, number], g: [number, number]): [number, number][] | null => {
    const N = cols * cols;
    const gScore = new Float32Array(N).fill(1e9);
    const prev = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const sIdx = s[1] * cols + s[0], gIdx = g[1] * cols + g[0];
    gScore[sIdx] = 0;
    const open: [number, number][] = [[sIdx, Math.hypot(g[0] - s[0], g[1] - s[1])]];
    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
    let steps = 0;
    while (open.length && steps++ < 4000) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i][1] < open[bi][1]) bi = i;
      const cur = open[bi][0];
      open[bi] = open[open.length - 1]; open.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === gIdx) {
        const path: [number, number][] = [];
        let k = cur;
        while (k !== -1) { path.push([gx(k % cols), gz(Math.floor(k / cols))]); k = prev[k]; }
        path.reverse();
        return path;
      }
      const cx = cur % cols, cz = Math.floor(cur / cols);
      for (const [dx, dz, cost] of DIRS) {
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nx >= cols || nz < 0 || nz >= cols) continue;
        const ni = nz * cols + nx;
        if (!grid[ni] || closed[ni]) continue;
        // Không cắt góc chéo xuyên qua ô bị chặn
        if (dx !== 0 && dz !== 0 && (!grid[cz * cols + nx] || !grid[nz * cols + cx])) continue;
        const ng = gScore[cur] + cost;
        if (ng < gScore[ni]) {
          gScore[ni] = ng; prev[ni] = cur;
          open.push([ni, ng + Math.hypot(g[0] - nx, g[1] - nz)]);
        }
      }
    }
    return null;
  };
  return { snap, astar, segClear, isFreePt };
}

/** Rút gọn đường A* (chỉ nối thẳng khi đoạn thẳng hoàn toàn sạch vật cản) + chèn điểm trung gian để Catmull-Rom không bo lấn vào tường */
function simplifyClosed(pts: [number, number][], segClear: (ax: number, az: number, bx: number, bz: number) => boolean): [number, number][] {
  if (pts.length <= 4) return pts;
  const out: [number, number][] = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let far = i + 1;
    for (let j = Math.min(pts.length - 1, i + 12); j > i + 1; j--) {
      if (segClear(pts[i][0], pts[i][1], pts[j][0], pts[j][1])) { far = j; break; }
    }
    out.push(pts[far]);
    i = far;
  }
  if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1.5) out.pop();
  // Chia đều mỗi cạnh dài thành các đoạn ≤ 6m để đường cong Catmull-Rom bám sát hành lang trống
  const dense: [number, number][] = [];
  for (let k = 0; k < out.length; k++) {
    const a = out[k], b = out[(k + 1) % out.length];
    const segs = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
    for (let s = 0; s < segs; s++) {
      dense.push([+(a[0] + ((b[0] - a[0]) * s) / segs).toFixed(2), +(a[1] + ((b[1] - a[1]) * s) / segs).toFixed(2)]);
    }
  }
  return dense;
}

/** Sinh 3–4 vật di chuyển với 3–4 LỘ TRÌNH KHÁC NHAU hoàn toàn, tự tìm đường né toàn bộ vật cản tĩnh & hố; truyền `seed` để random mỗi trận */
export function buildWindingSweepers(id: string, half: number, boxes: BoxDef[], vaults: V3[], existing: SweeperDef[], seed?: number): SweeperDef[] {
  const fixed = existing.filter(s => s.fixed);
  const patrol = existing.find(s => !s.fixed);
  const h = (hashStr(id) ^ ((seed ?? 0) * 2654435761)) >>> 0;
  let st = (h || 1) >>> 0;
  const rnd = () => { st = (Math.imul(st, 1664525) + 1013904223) >>> 0; return st / 4294967296; };
  const count = (h % 2 === 0 ? 4 : 3); // cố định 3–4 vật thể di chuyển mỗi map
  const rawTpl = patrol
    ? { a: patrol.a, size: patrol.size, y: patrol.y, ry: 0 }
    : { ...(SWEEPER_FALLBACK[id as LegacyMapId] ?? { a: "car/truck", size: [2.2, 1.8, 4.2] as V3 }), y: 0, ry: 0 };
  // Chuẩn hóa kích thước theo trục +Z (chiều ngang X hẹp, chiều dài Z dài) để khớp hướng lái Math.atan2(dx, dz) không bị dẹt xe
  const tpl = { ...rawTpl, size: [Math.min(rawTpl.size[0], rawTpl.size[2]), rawTpl.size[1], Math.max(rawTpl.size[0], rawTpl.size[2])] as V3 };
  const pad = Math.min(2.4, Math.max(tpl.size[0], tpl.size[2]) * 0.42 + 0.45);
  const nav = buildFreeGrid(half, boxes, vaults, pad);
  const R1 = Math.min(half - 14, Math.max(14, half * 0.56));
  const R2 = Math.min(half - 20, Math.max(9, half * 0.34));
  const rotOff = rnd() * Math.PI * 2;
  const rot = (x: number, z: number, ang: number): [number, number] => [x * Math.cos(ang) - z * Math.sin(ang), x * Math.sin(ang) + z * Math.cos(ang)];

  // 4 kiểu lộ trình vòng vèo riêng biệt + xáo trộn thứ tự, góc xoay, độ lệch & chiều chạy theo seed mỗi trận
  const rawRoutes: [number, number][][] = [
    [[0, -R1], [R2, -R2], [-R2, 0], [R2, R2], [0, R1], [-R1 * 0.85, R2 * 0.7], [-R1 * 0.85, -R2 * 0.7]],
    [[R1, 0], [R2, R2], [0, -R2], [-R2, R2], [-R1, 0], [-R2 * 0.7, -R1 * 0.85], [R2 * 0.7, -R1 * 0.85]],
    [[-R2, -R2], [0, -R2 * 1.15], [R2, -R2], [R2 * 1.15, 0], [R2, R2], [0, R2 * 1.15], [-R2, R2], [-R2 * 1.15, 0]],
    [[-R1 * 0.8, -R2], [-R2, -R1 * 0.8], [R1 * 0.8, -R2 * 0.6], [R1 * 0.85, R2], [R2, R1 * 0.8], [-R1 * 0.8, R2 * 0.6]],
  ];

  const out: SweeperDef[] = [];
  for (let i = 0; i < count; i++) {
    const ang = rotOff + i * 0.85 + (rnd() - 0.5) * 0.6;
    const basePts = rawRoutes[i].map(([x, z]) => {
      const [rx, rz] = rot(x + (rnd() - 0.5) * 5, z + (rnd() - 0.5) * 5, ang);
      return [rx, rz] as [number, number];
    });
    if (rnd() < 0.5) basePts.reverse();
    const snapped = basePts.map(([x, z]) => nav.snap(x, z)).filter((p): p is [number, number] => !!p);
    if (snapped.length < 3) continue;
    const full: [number, number][] = [];
    let ok = true;
    for (let k = 0; k < snapped.length; k++) {
      const seg = nav.astar(snapped[k], snapped[(k + 1) % snapped.length]);
      if (!seg || seg.length < 2) { ok = false; break; }
      for (let j = 0; j < seg.length - 1; j++) full.push(seg[j]);
    }
    if (!ok || full.length < 6) continue;
    const pts = simplifyClosed(full, nav.segClear);
    const len = closedPathLength(pts);
    if (len < 16) continue;
    const speed = 9.5 + rnd() * 1.8; // đồng đều ~9.5–11.3 m/s
    out.push({
      a: tpl.a,
      size: tpl.size,
      from: pts[0],
      to: pts[Math.floor(pts.length / 2)],
      path: pts,
      y: tpl.y,
      period: +(len / speed).toFixed(2),
      phase: +rnd().toFixed(3),
      ry: tpl.ry,
    });
  }
  return [...fixed, ...out];
}

/** Sinh lại lộ trình vật di chuyển ngẫu nhiên theo seed của từng trận (đồng bộ tuyệt đối giữa server & client) */
export function withMatchSweepers(map: MapDef, seed: number): MapDef {
  if (map.mechanics?.length || String(map.id).startsWith("custom")) return map;
  return { ...map, sweepers: buildWindingSweepers(map.id, map.half, map.boxes, map.vaults, map.sweepers, seed) };
}

const DECOR_SKIP = /(flower|grass|mushroom|pebble|lily|starfish|shell|coin|banana|cone|sign|flag|banner|fish|bottle|lantern|lamp|light|post|pole|cloud|buoy|ship|boat|canoe|crater|path|rug|carpet|mat|shadow|decal)/i;
const NARROW_PROP = /(tree|pine|palm|barrel|pillar|tower|column|chimney|pipe|rocket|windmill|cactus|statue|hydrant|mailbox)/i;
const WIDE_PROP = /(gear|cog|rock|crystal|tent|satellite|dish|cargo|cart|machine|generator|hangar|hedge|bush|bench|table|stall|fountain|campfire|house|building|crate|box|tank|truck|car|train|wagon|chest|sofa|bed|desk)/i;

/** Tự động sinh collider ẩn (hidden: true) cho toàn bộ prop 3D cỡ lớn trên mặt sân để người chơi & vật di chuyển không đi xuyên qua model */
function buildPropColliders(half: number, props: PropDef[], boxes: BoxDef[], vaults: V3[], spawns: V3[]): BoxDef[] {
  const out: BoxDef[] = [];
  const lim = half - 2;
  for (const p of props) {
    if (p.a.startsWith("pf/")) continue;
    const [x, y, z] = p.p;
    if (Math.abs(x) > lim || Math.abs(z) > lim) continue; // đạo cụ ngoài biển/ngoài mép map
    if (y < -0.4 || y > 2.8) continue; // đạo cụ dưới nước hoặc treo cao trên đầu
    if (DECOR_SKIP.test(p.a)) continue;
    const hRaw = p.fit ? p.fit[1] : (p.h ?? (p.s ? p.s * 0.9 : 1.6));
    if (hRaw < 0.85 && !p.fit) continue; // vật trang trí quá nhỏ sát mặt đất
    if (vaults.some((v) => Math.hypot(v[0] - x, v[2] - z) < 4.5)) continue;
    if (spawns.some((s) => Math.hypot(s[0] - x, s[2] - z) < 3.4)) continue;
    // Bỏ qua nếu vị trí này đã có sẵn một khối collider tĩnh đứng trên mặt đất
    const alreadyCovered = boxes.some((b) => {
      if (b.ghost) return false;
      const top = b.pos[1] + b.size[1] / 2, base = b.pos[1] - b.size[1] / 2;
      return top > 0.45 && base < 2.2 && Math.abs(b.pos[0] - x) < b.size[0] / 2 + 0.4 && Math.abs(b.pos[2] - z) < b.size[2] / 2 + 0.4;
    });
    if (alreadyCovered) continue;

    let cw: number, ch: number, cd: number;
    if (p.fit) {
      cw = Math.max(1.0, p.fit[0] * 0.86);
      ch = Math.max(0.9, p.fit[1]);
      cd = Math.max(1.0, p.fit[2] * 0.86);
    } else if (NARROW_PROP.test(p.a)) {
      const r = Math.max(1.05, Math.min(2.6, hRaw * 0.34));
      cw = r; cd = r; ch = Math.max(1.2, Math.min(4.5, hRaw));
    } else if (WIDE_PROP.test(p.a)) {
      const r = Math.max(1.5, Math.min(5.2, hRaw * 0.98));
      cw = r; cd = r; ch = Math.max(1.0, Math.min(4.0, hRaw));
    } else {
      const r = Math.max(1.2, Math.min(3.4, hRaw * 0.65));
      cw = r; cd = r; ch = Math.max(1.0, Math.min(3.6, hRaw));
    }
    out.push({
      kind: "block",
      pos: [+x.toFixed(2), +(y + ch / 2).toFixed(2), +z.toFixed(2)],
      size: [+cw.toFixed(2), +ch.toFixed(2), +cd.toFixed(2)],
      hidden: true,
    });
  }
  return out;
}

/** Điền mặc định cho map: bỏ sàn nâng giữa map (hạ sạch box/prop/zone nằm trên đó để không lơ lửng, trừ khi keepCenter=true) + tự gắn collider cho prop 3D + sinh 3–4 vật chạy vòng vèo né vật cản */
export function defineMap(
  m: Omit<MapDef, "props" | "zones" | "sweepers" | "movers" | "levers"> &
    Partial<Pick<MapDef, "props" | "zones" | "sweepers" | "movers" | "levers">> & { keepCenter?: boolean },
): MapDef {
  const { keepCenter, ...rest } = m;
  let boxes = rest.boxes;
  let props = rest.props ?? [];
  let zones = rest.zones ?? [];
  let sweepers = rest.sweepers ?? [];
  if (!String(rest.id).startsWith("custom")) {
    if (!keepCenter) {
      // 1. Bỏ sàn nâng ở giữa map + cầu thang bám quanh sàn giữa, đồng thời hạ TẤT CẢ box/prop/zone nằm trên phạm vi sàn đó xuống mặt đất
      const removed: { hx: number; hz: number; top: number }[] = [];
      const filtered: BoxDef[] = [];
      for (const b of boxes) {
        const top = b.pos[1] + b.size[1] / 2;
        const atCenter = Math.abs(b.pos[0]) < 0.6 && Math.abs(b.pos[2]) < 0.6;
        const isCenterRaisedFloor = atCenter && top > 0.25 && (b.kind === "platform" || (b.kind === "bridge" && b.size[0] <= 20 && b.size[2] <= 20));
        if (isCenterRaisedFloor) {
          removed.push({ hx: b.size[0] / 2 + 1.8, hz: b.size[2] / 2 + 1.8, top });
          continue;
        }
        filtered.push(b);
      }
      if (removed.length > 0) {
        const dropAt = (x: number, z: number): number => {
          let best = 0;
          for (const r of removed) if (Math.abs(x) <= r.hx && Math.abs(z) <= r.hz && r.top > best) best = r.top;
          return best;
        };
        boxes = filtered
          .filter((b) => !(b.kind === "stair" && Math.hypot(b.pos[0], b.pos[2]) < 16))
          .map((b) => {
            const drop = dropAt(b.pos[0], b.pos[2]);
            const base = b.pos[1] - b.size[1] / 2;
            if (drop > 0 && base >= 0.15) {
              const newBase = Math.max(0, base - drop);
              return { ...b, pos: [b.pos[0], +(newBase + b.size[1] / 2).toFixed(3), b.pos[2]] as V3 };
            }
            return b;
          });
        props = props.map((p) => {
          const drop = dropAt(p.p[0], p.p[2]);
          if (drop > 0 && p.p[1] > 0.1) {
            return { ...p, p: [p.p[0], +Math.max(0, p.p[1] - drop).toFixed(3), p.p[2]] as V3 };
          }
          return p;
        });
        zones = zones.map((z) => {
          const drop = dropAt(z.c[0], z.c[1]);
          if (drop > 0 && z.y[0] > 0.1) {
            return { ...z, y: [+(z.y[0] - drop).toFixed(3), +(z.y[1] - drop).toFixed(3)] as [number, number] };
          }
          return z;
        });
      }
    }

    // 2. Gắn collider ẩn cho toàn bộ prop 3D cỡ lớn trên mặt sân (bánh răng, đá tinh thể, bụi cây, lều, xe đẩy, chảo vệ tinh…) để không đi xuyên qua
    const propCols = buildPropColliders(rest.half, props, boxes, rest.vaults, rest.spawns);
    if (propCols.length) boxes = [...boxes, ...propCols];

    // 3. Sinh 3–4 vật di chuyển với lộ trình riêng biệt né toàn bộ vật cản tĩnh (gồm cả prop vừa gắn collider) & hố
    sweepers = buildWindingSweepers(rest.id, rest.half, boxes, rest.vaults, sweepers);
  }
  return { movers: [], levers: [], ...rest, boxes, props, zones, sweepers };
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
