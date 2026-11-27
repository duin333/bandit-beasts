// T6: Elo ẩn theo ví (hoặc mã ẩn danh của trình duyệt) để ghép người cùng trình. Không hiện cho người chơi.
import { resolve } from "node:path";
import { ELO, eloDelta } from "@bb/shared";
import { Kv } from "./kvdb.js";

const kv = new Kv<number>("elo", resolve(import.meta.dirname, "../data/elo.json"), process.env.ELOSTORE_FILE);
export const eloKey = (wallet: string | undefined, fid: string | undefined): string | null => (wallet ? `w:${wallet}` : fid && /^[\w-]{8,64}$/.test(fid) ? `f:${fid}` : null);
export const getElo = (key: string | null | undefined) => (key ? kv.data[key] ?? ELO.start : ELO.start);
export const flushElo = () => kv.flush();

export interface EloPlayer { key: string | null; team: number; bot: boolean }
/** Cập nhật Elo sau trận. `order` = danh sách đội từ nhất xuống cuối (đội đồng hạng không hỗ trợ: dùng thứ tự đã sắp). Trả map khoá → Elo mới */
export function applyMatch(players: EloPlayer[], order: number[]): Record<string, number> {
  const ranks: number[] = []; order.forEach((t, i) => (ranks[t] = i));
  const teams = ranks.length;
  const avg: number[] = [], vsBots: boolean[] = [];
  for (let t = 0; t < teams; t++) { const ps = players.filter((p) => p.team === t); if (!ps.length) continue; avg[t] = ps.reduce((s, p) => s + (p.bot ? ELO.start : getElo(p.key)), 0) / ps.length; vsBots[t] = ps.every((p) => p.bot); }
  const out: Record<string, number> = {};
  const deltas = players.filter((p) => !p.bot && p.key).map((p) => [p.key!, eloDelta(getElo(p.key), p.team, ranks, avg, vsBots)] as const);
  for (const [k, d] of deltas) { kv.data[k] = Math.max(100, Math.round(getElo(k) + d)); out[k] = kv.data[k]; kv.touch(k); }
  return out;
}
