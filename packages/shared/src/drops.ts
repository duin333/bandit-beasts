// Thuật toán chọn vị trí thả Kho Báu cân bằng (kế hoạch v2, mục 6.3). Thuần hàm → test headless được.
import type { BoxDef, MapDef, MapId } from "./mapkit";

type V3 = [number, number, number];
const STEP = 2; // lưới 2m
const FLOOR: BoxDef["kind"][] = ["dock", "island", "bridge", "platform", "floor", "stair"];
const SOLID: BoxDef["kind"][] = ["crate", "wall", "block"];

/** Độ cao mặt sàn tại (x,z): sàn/bục/thùng đều tính (vật thả đứng được trên thùng). null = vực */
export function groundY(map: MapDef, x: number, z: number, maxTop = Infinity): number | null {
  let top: number | null = null;
  for (const b of map.boxes) {
    if (b.kind === "wall" || b.ghost) continue;
    if (Math.abs(x - b.pos[0]) <= b.size[0] / 2 && Math.abs(z - b.pos[2]) <= b.size[2] / 2) {
      const t = b.pos[1] + b.size[1] / 2;
      if (t <= maxTop && (top === null || t > top)) top = t;
    }
  }
  return top;
}

function walkable(map: MapDef, x: number, z: number): number | null {
  let top: number | null = null;
  for (const b of map.boxes) {
    if (b.ghost) continue;
    const inside = Math.abs(x - b.pos[0]) <= b.size[0] / 2 + (SOLID.includes(b.kind) ? 0.5 : 0) && Math.abs(z - b.pos[2]) <= b.size[2] / 2 + (SOLID.includes(b.kind) ? 0.5 : 0);
    if (!inside) continue;
    if (SOLID.includes(b.kind)) return null;
    if (FLOOR.includes(b.kind)) { const t = b.pos[1] + b.size[1] / 2; if (top === null || t > top) top = t; }
  }
  return top;
}

export interface DropGrid {
  id: MapId;
  pts: V3[];
  /** D[t][i]: độ dài đường đi từ base t tới nút i (Infinity nếu không tới được) */
  D: Float64Array[];
  cand: number[]; // chỉ số nút đủ điều kiện thả
  baseNode: number[]; // nút lưới gần mỗi base
  meanD: number[]; // trung bình D[.][i] trên 4 base theo ứng viên (cùng thứ tự cand)
  nodeAt: (x: number, z: number) => number;
}

class Heap {
  private a: [number, number][] = [];
  push(k: number, v: number) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a; const top = a[0]; const last = a.pop()!; if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
  get size() { return this.a.length; }
}

const cache = new Map<string, DropGrid>();

export function buildDropGrid(map: MapDef, opts: { minBase?: number; edge?: number } = {}): DropGrid {
  const key = `${map.id}:${map.vaults.length}:${opts.minBase ?? ""}:${opts.edge ?? ""}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const minBase = opts.minBase ?? map.dropMinBase ?? 18;
  const edge = opts.edge ?? 4;
  const n = Math.floor(map.half / STEP) * 2 + 1;
  const ox = -Math.floor(map.half / STEP) * STEP;
  const cell = new Int32Array(n * n).fill(-1);
  const pts: V3[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ox + i * STEP, z = ox + j * STEP;
    const y = walkable(map, x, z);
    if (y !== null) { cell[j * n + i] = pts.length; pts.push([x, y, z]); }
  }
  const nodeAt = (x: number, z: number) => {
    const i = Math.max(0, Math.min(n - 1, Math.round((x - ox) / STEP))), j = Math.max(0, Math.min(n - 1, Math.round((z - ox) / STEP)));
    const c = cell[j * n + i];
    if (c >= 0) return c;
    let best = -1, bd = Infinity;
    pts.forEach((p, k) => { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (d < bd) { bd = d; best = k; } });
    return best;
  };
  const D: Float64Array[] = [];
  for (let t = 0; t < map.vaults.length; t++) {
    const dist = new Float64Array(pts.length).fill(Infinity);
    const src = nodeAt(map.vaults[t][0], map.vaults[t][2]);
    dist[src] = 0;
    const h = new Heap();
    h.push(0, src);
    while (h.size) {
      const [d, u] = h.pop();
      if (d > dist[u]) continue;
      const ui = Math.round((pts[u][0] - ox) / STEP), uj = Math.round((pts[u][2] - ox) / STEP);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const vi = ui + di, vj = uj + dj;
        if (vi < 0 || vj < 0 || vi >= n || vj >= n) continue;
        const v = cell[vj * n + vi];
        if (v < 0) continue;
        // đi chéo qua góc bị chặn: bỏ
        if (di && dj && (cell[uj * n + vi] < 0 || cell[vj * n + ui] < 0)) continue;
        const nd = d + STEP * (di && dj ? Math.SQRT2 : 1);
        if (nd < dist[v]) { dist[v] = nd; h.push(nd, v); }
      }
    }
    D.push(dist);
  }
  const cand: number[] = [];
  const meanD: number[] = [];
  pts.forEach((p, k) => {
    if (!([[edge, 0], [-edge, 0], [0, edge], [0, -edge]] as const).every(([dx, dz]) => groundY(map, p[0] + dx, p[2] + dz) !== null)) return;
    if (map.vaults.some((v) => Math.hypot(v[0] - p[0], v[2] - p[2]) < minBase)) return;
    const ds = D.map((d) => d[k]);
    if (ds.some((d) => !Number.isFinite(d))) return;
    cand.push(k);
    meanD.push(ds.reduce((a, b) => a + b, 0) / ds.length);
  });
  const baseNode = map.vaults.map((v) => nodeAt(v[0], v[2]));
  const g: DropGrid = { id: map.id, pts, D, cand, baseNode, meanD, nodeAt };
  cache.set(key, g);
  return g;
}

export interface DropPlayer { team: number; x: number; z: number; alive: boolean; speed: number; respawnLeft: number }
export interface DropCtx { players: DropPlayer[]; ledger: number[]; recent: [number, number][]; warnSec: number }
export interface DropChoice { node: number; pos: V3; D: number[]; eta: number[]; adv: number[]; score: number }

export const DROP_W = { spreadS: 1.5, spreadD: 1.5, imbal: 4.0, recent: 1.0 };

/** Chấm điểm 1 ứng viên (điểm càng thấp càng cân bằng) */
export function scoreCandidate(grid: DropGrid, ci: number, ctx: DropCtx): DropChoice {
  const node = grid.cand[ci];
  const p = grid.pts[node];
  const D = grid.D.map((d) => d[node]);
  const meanD = grid.meanD[ci];
  const spreadS = (Math.max(...D) - Math.min(...D)) / meanD;
  const eta: number[] = [];
  for (let t = 0; t < D.length; t++) {
    const bp = grid.pts[grid.baseNode[t]];
    // hệ số đường vòng của base t tới điểm này (đường đi / đường chim bay); áp cho người của đội t
    const detour = Math.max(1, D[t] / Math.max(1, Math.hypot(p[0] - bp[0], p[2] - bp[2])));
    let best = Infinity;
    for (const pl of ctx.players) {
      if (pl.team !== t) continue;
      const e = (Math.hypot(pl.x - p[0], pl.z - p[2]) * detour) / Math.max(0.5, pl.speed) + (pl.alive ? 0 : pl.respawnLeft);
      if (e < best) best = e;
    }
    eta.push(best);
  }
  const finite = eta.filter(Number.isFinite);
  const fill = finite.length ? finite.reduce((a, b) => a + b, 0) / finite.length : ctx.warnSec;
  const eta2 = eta.map((e) => Math.max(Number.isFinite(e) ? e : fill, ctx.warnSec));
  const meanE = eta2.reduce((a, b) => a + b, 0) / eta2.length;
  const spreadD = (Math.max(...eta2) - Math.min(...eta2)) / meanE;
  const adv = D.map((d) => (meanD - d) / meanD);
  const imbal = Math.max(...adv.map((a, t) => Math.abs(ctx.ledger[t] + a)));
  let recent = 0;
  for (const r of ctx.recent) { const d = Math.hypot(r[0] - p[0], r[1] - p[2]); if (d < 25) recent = Math.max(recent, (25 - d) / 25); }
  const score = DROP_W.spreadS * spreadS + DROP_W.spreadD * spreadD + DROP_W.imbal * imbal + DROP_W.recent * recent;
  return { node, pos: [p[0], p[1], p[2]], D, eta: eta2, adv, score };
}

/** Lấy K ứng viên điểm thấp nhất rồi bốc ngẫu nhiên theo softmax (rand = RNG có seed commit–reveal) */
export function chooseDrop(grid: DropGrid, ctx: DropCtx, rand: () => number, K = 16, tau = 0.4): DropChoice | null {
  if (!grid.cand.length) return null;
  const scored = grid.cand.map((_, ci) => scoreCandidate(grid, ci, ctx)).sort((a, b) => a.score - b.score).slice(0, K);
  const w = scored.map((c) => Math.exp(-(c.score - scored[0].score) / tau));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < scored.length; i++) { if ((r -= w[i]) <= 0) return scored[i]; }
  return scored[0];
}
