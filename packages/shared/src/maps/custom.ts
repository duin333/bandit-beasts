// Bản đồ do người chơi tạo (V4 §3.10). Người chơi KHÔNG gửi MapDef thô: chỉ gửi "spec" của 1/4 bản đồ, server/client cùng dựng lại
// bằng sym4 (4 base đối xứng xoay 90° theo cấu trúc) và server kiểm hợp lệ trước khi dùng. Không có model ngoài: chỉ hộp màu.
import { baseSets, defineMap, slab, stand, sym4, type BoxKind, type MapDef, type MapId, type V3 } from "../mapkit";
import type { EventId } from "../events";
import { MAPS, fenced } from "./index";
import { groundY } from "../drops";

const CUSTOM_ALLOWED_EVENTS: EventId[] = ["foam_drop", "fog", "coin_rain", "wind", "quake", "big_head", "low_grav"];

export const CUSTOM_LIMITS = { boxes: 48, half: [30, 80], dim: [0.5, 40], h: [0.2, 12], base: [-1, 12], v: [8, 70] } as const;
export const CUSTOM_KINDS = ["platform", "wall", "block", "crate", "stair"] as const;
export type CustomKind = (typeof CUSTOM_KINDS)[number];
export const CUSTOM_SKIES = ["morning", "day", "night"] as const;
export const CUSTOM_BELOW = ["water", "clouds", "void", "floor"] as const;
export const CUSTOM_FLOORS = ["dock", "island", "floor"] as const;

export interface CustomBox { kind: CustomKind; x: number; z: number; w: number; d: number; h: number; base?: number; c?: string }
export interface CustomMapSpec {
  v: 1; name: string; half: number;
  sky: (typeof CUSTOM_SKIES)[number]; below: (typeof CUSTOM_BELOW)[number]; floor: (typeof CUSTOM_FLOORS)[number];
  /** Vị trí base (cùng bộ điểm chuẩn với map gốc): két (-v,-v), spawn (-s,-s), lane/side = điểm xu giữa cạnh */
  basePts: { v: number; s: number; lane: number; side: number };
  /** Các hộp của 1/4 bản đồ; tự nhân 4 bản sao xoay 90° */
  boxes: CustomBox[];
}

export const customTemplate = (): CustomMapSpec => ({
  v: 1, name: "Bản đồ của tôi", half: 50, sky: "day", below: "clouds", floor: "dock",
  basePts: { v: 36, s: 30, lane: 22, side: 22 },
  boxes: [
    { kind: "platform", x: -12, z: -12, w: 10, d: 10, h: 1.5 },
    { kind: "block", x: -22, z: -6, w: 3, d: 6, h: 2.6 },
    { kind: "crate", x: -8, z: -26, w: 2, d: 2, h: 1.5 },
    { kind: "wall", x: -44, z: -30, w: 1, d: 8, h: 2.2 },
  ],
});

const num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const NAME = /^[^<>&"'`\u0000-\u001f]{2,24}$/u;

/** Kiểm cấu trúc + giới hạn + luật chơi. Trả danh sách lỗi (rỗng = hợp lệ) và spec đã làm sạch (chỉ giữ trường biết) */
export function validateCustomSpec(raw: unknown): { ok: true; spec: CustomMapSpec } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || Array.isArray(r)) return { ok: false, errors: ["Dữ liệu không phải đối tượng"] };
  const L = CUSTOM_LIMITS;
  if (r.v !== 1) errors.push("Phiên bản spec phải là 1");
  if (typeof r.name !== "string" || !NAME.test(r.name.trim())) errors.push("Tên 2–24 ký tự, không chứa ký tự đặc biệt");
  if (!num(r.half, L.half[0], L.half[1])) errors.push(`half phải trong ${L.half[0]}–${L.half[1]}`);
  if (!(CUSTOM_SKIES as readonly unknown[]).includes(r.sky)) errors.push("sky không hợp lệ");
  if (!(CUSTOM_BELOW as readonly unknown[]).includes(r.below)) errors.push("below không hợp lệ");
  if (!(CUSTOM_FLOORS as readonly unknown[]).includes(r.floor)) errors.push("floor không hợp lệ");
  const bp = r.basePts as Record<string, unknown> | undefined;
  if (!bp || typeof bp !== "object") errors.push("Thiếu basePts");
  const half = typeof r.half === "number" ? r.half : 50;
  if (bp) {
    if (!num(bp.v, L.v[0], half - 6)) errors.push(`basePts.v phải trong ${L.v[0]}–${Math.round(half - 6)} (két nằm trong sàn)`);
    for (const k of ["s", "lane", "side"] as const) if (!num(bp[k], 4, half - 3)) errors.push(`basePts.${k} phải trong 4–${Math.round(half - 3)}`);
  }
  if (!Array.isArray(r.boxes)) errors.push("boxes phải là mảng");
  else if (r.boxes.length > L.boxes) errors.push(`Tối đa ${L.boxes} hộp (mỗi hộp nhân 4 bản sao)`);
  else r.boxes.forEach((b: unknown, i: number) => {
    const x = b as Record<string, unknown>;
    const at = `boxes[${i}]`;
    if (!x || typeof x !== "object") return errors.push(`${at} không hợp lệ`);
    if (!(CUSTOM_KINDS as readonly unknown[]).includes(x.kind)) errors.push(`${at}.kind chỉ cho phép ${CUSTOM_KINDS.join("/")}`);
    for (const k of ["x", "z"] as const) if (!num(x[k], -half + 1, half - 1)) errors.push(`${at}.${k} nằm ngoài bản đồ`);
    for (const k of ["w", "d"] as const) if (!num(x[k], L.dim[0], L.dim[1])) errors.push(`${at}.${k} phải trong ${L.dim[0]}–${L.dim[1]}`);
    if (!num(x.h, L.h[0], L.h[1])) errors.push(`${at}.h phải trong ${L.h[0]}–${L.h[1]}`);
    if (x.base !== undefined && !num(x.base, L.base[0], L.base[1])) errors.push(`${at}.base phải trong ${L.base[0]}–${L.base[1]}`);
    if (x.c !== undefined && !(typeof x.c === "string" && COLOR.test(x.c))) errors.push(`${at}.c phải là màu #rrggbb`);
  });
  if (errors.length) return { ok: false, errors };
  const spec: CustomMapSpec = {
    v: 1, name: (r.name as string).trim(), half: r.half as number, sky: r.sky as CustomMapSpec["sky"], below: r.below as CustomMapSpec["below"], floor: r.floor as CustomMapSpec["floor"],
    basePts: { v: bp!.v as number, s: bp!.s as number, lane: bp!.lane as number, side: bp!.side as number },
    boxes: (r.boxes as CustomBox[]).map((b) => ({ kind: b.kind, x: b.x, z: b.z, w: b.w, d: b.d, h: b.h, ...(b.base !== undefined ? { base: b.base } : {}), ...(b.c ? { c: b.c } : {}) })),
  };
  // luật chơi: dựng thử rồi kiểm các điểm quan trọng không bị chắn / không đứng trên vực
  const def = buildCustomMap(spec);
  const free = (p: V3, what: string) => {
    if (groundY(def, p[0], p[2]) === null) { errors.push(`${what} đứng trên vực (không có sàn)`); return; }
    for (const b of def.boxes) {
      if (b.kind === "dock" || b.kind === "island" || b.kind === "floor" || b.kind === "bridge") continue;
      const top = b.pos[1] + b.size[1] / 2, bot = b.pos[1] - b.size[1] / 2;
      if (Math.abs(p[0] - b.pos[0]) < b.size[0] / 2 + 1 && Math.abs(p[2] - b.pos[2]) < b.size[2] / 2 + 1 && top > p[1] - 0.6 && bot < p[1] + 1.8 && b.kind !== "stair") { errors.push(`${what} bị hộp chắn`); return; }
    }
  };
  def.vaults.forEach((p, i) => free(p, `Két đội ${i + 1}`));
  def.spawns.forEach((p, i) => free(p, `Điểm hồi sinh ${i + 1}`));
  def.coinSpawns.forEach((p, i) => free(p, `Điểm xu ${i + 1}`));
  if (!errors.length) {
    const un = unreachable(def);
    if (un) errors.push(un);
  }
  return errors.length ? { ok: false, errors: [...new Set(errors)].slice(0, 12) } : { ok: true, spec };
}

const STEP_UP = 1.7; // cao tối đa leo/nhảy lên được giữa hai ô kề nhau (nhảy ~2.1m, trừ lề an toàn)
/** Kiểm tra liên thông (lưới 1m, BFS): từ két đội 1 phải đi được tới két các đội còn lại và các điểm xu. Trả thông báo lỗi hoặc null. */
export function unreachable(def: MapDef): string | null {
  const cs = 1, H = def.half;
  const walls = def.boxes.filter((b) => b.kind === "wall" && !b.ghost);
  const hOf = (x: number, z: number): number | null => {
    if (Math.abs(x) > H || Math.abs(z) > H) return null;
    const g = groundY(def, x, z);
    if (g === null) return null;
    for (const w of walls) if (Math.abs(x - w.pos[0]) <= w.size[0] / 2 + 0.3 && Math.abs(z - w.pos[2]) <= w.size[2] / 2 + 0.3 && w.pos[1] + w.size[1] / 2 > g + 1.0) return null;
    return g;
  };
  const key = (ix: number, iz: number) => ix * 4096 + iz + 2048;
  const cell = (v: number) => Math.round(v / cs);
  const start = def.vaults[0]; if (!start) return null;
  const seen = new Map<number, number>();
  const h0 = hOf(start[0], start[2]); if (h0 === null) return null;
  const q: [number, number][] = [[cell(start[0]), cell(start[2])]]; seen.set(key(q[0][0], q[0][1]), h0);
  for (let qi = 0; qi < q.length; qi++) {
    const [ix, iz] = q[qi], h = seen.get(key(ix, iz))!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = ix + dx, nz = iz + dz, k = key(nx, nz);
      if (seen.has(k)) continue;
      const nh = hOf(nx * cs, nz * cs);
      if (nh === null || nh - h > STEP_UP) continue;
      seen.set(k, nh); q.push([nx, nz]);
    }
  }
  const hit = (p: V3) => { const cx = cell(p[0]), cz = cell(p[2]); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (seen.has(key(cx + dx, cz + dz))) return true; return false; };
  for (let i = 1; i < def.vaults.length; i++) if (!hit(def.vaults[i])) return `Két đội ${i + 1} không có đường đi tới từ két đội 1 (bị chắn hoặc bục quá cao)`;
  const lost = def.coinSpawns.filter((p) => !hit(p)).length;
  if (lost > def.coinSpawns.length * 0.25) return `${lost}/${def.coinSpawns.length} điểm xu không đi tới được (bị chắn hoặc bục quá cao)`;
  return null;
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, "0"); };
/** Mã định danh theo nội dung: hai bản spec giống nhau → cùng một id */
export const customMapId = (spec: CustomMapSpec): MapId => `custom_${hash(JSON.stringify(spec))}` as MapId;

const SKY_THEME = {
  morning: { sky: "#9fd0ff", fog: "#d9ecff" }, day: { sky: "#7ec8ff", fog: "#cfe9ff" }, night: { sky: "#1a2145", fog: "#202a55" },
} as const;
/** Dựng MapDef thật từ spec (thuần hàm, server và client cho kết quả giống nhau) */
export function buildCustomMap(spec: CustomMapSpec): MapDef {
  const K: Record<CustomKind, BoxKind> = { platform: "platform", wall: "wall", block: "block", crate: "crate", stair: "stair" };
  const boxes = [
    slab(spec.floor, 0, 0, spec.half * 2, spec.half * 2, 0, 2),
    ...spec.boxes.flatMap((b) => sym4(stand(K[b.kind], b.x, b.z, b.w, b.d, b.h, b.base ?? 0, b.c ? { c: b.c } : {}))),
  ];
  const th = SKY_THEME[spec.sky];
  const def = defineMap({
    id: customMapId(spec), name: spec.name, tag: "Bản đồ cộng đồng", half: spec.half,
    sky: spec.sky === "night" ? "night" : spec.sky === "day" ? "day" : "morning", below: spec.below,
    boxes, ...baseSets(spec.basePts), allowedEvents: CUSTOM_ALLOWED_EVENTS,
    theme: { sky: th.sky, fog: th.fog, water: spec.below === "water" ? "#2a7fbf" : null, colors: {} },
  });
  return fenced(def);
}

const CUSTOM_CAP = 64;
const order: string[] = [];
/** Đăng ký map tuỳ chỉnh vào MAPS ở dạng KHÔNG liệt kê được (Object.keys/values bỏ qua) → các test và vòng lặp "mọi map" không bị lẫn */
export function registerCustomMap(spec: CustomMapSpec): MapDef {
  const id = customMapId(spec);
  const existing = (MAPS as Record<string, MapDef>)[id];
  if (existing) return existing;
  const def = buildCustomMap(spec);
  Object.defineProperty(MAPS, id, { value: def, enumerable: false, configurable: true, writable: false });
  order.push(id);
  while (order.length > CUSTOM_CAP) delete (MAPS as Record<string, MapDef>)[order.shift()!];
  return def;
}
export const isCustomMapId = (id: string) => id.startsWith("custom_");
