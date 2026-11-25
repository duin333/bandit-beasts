// T6: vùng ghép trận theo múi giờ trình duyệt (không cần định vị) và Elo ẩn cho ghép trận.
export type Region = "asia" | "eu" | "am" | "oc" | "other";
/** IANA time zone → vùng. Ví dụ "Asia/Ho_Chi_Minh" → "asia" */
export function regionOfTz(tz: string | undefined | null): Region {
  const t = String(tz ?? "");
  if (/^(Asia|Indian)\//.test(t)) return "asia";
  if (/^(Europe|Africa|Atlantic)\//.test(t)) return "eu";
  if (/^America\//.test(t)) return "am";
  if (/^(Australia|Pacific)\//.test(t)) return "oc";
  return "other";
}
export const isRegion = (x: unknown): x is Region => x === "asia" || x === "eu" || x === "am" || x === "oc" || x === "other";

export const ELO = { start: 1000, k: 32, botK: 0.5, closeBand: 200 } as const;
/** Elo nhiều đội: mỗi người so với từng đội còn lại (điểm 1/0,5/0 theo thứ hạng); K chia đều cho số đối thủ.
 *  `ranks[team]` = hạng (0 là nhất, bằng nhau là hoà); `teamAvg[team]` = Elo trung bình đội; `vsBots[team]` = đội đó toàn bot (đánh bot ít điểm hơn). */
export function eloDelta(myRating: number, myTeam: number, ranks: number[], teamAvg: number[], vsBots: boolean[]): number {
  let d = 0, n = 0;
  for (let t = 0; t < ranks.length; t++) {
    if (t === myTeam || teamAvg[t] === undefined) continue;
    n++;
    const S = ranks[myTeam] < ranks[t] ? 1 : ranks[myTeam] > ranks[t] ? 0 : 0.5;
    const E = 1 / (1 + 10 ** ((teamAvg[t] - myRating) / 400));
    d += (ELO.k * (S - E)) * (vsBots[t] ? ELO.botK : 1);
  }
  return n ? d / n : 0;
}
