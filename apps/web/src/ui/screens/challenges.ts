// Thử thách ngày/tuần + Album thú (V4 §3.8, §3.12): tiến trình lưu cục bộ, hợp nhất (max) với bản server khi đã liên kết ví.
import { ANIMALS, addMatchToProg, challengesFor, chDone, emptyAlbumEntry, emptyProg, rollProg, type Album, type AnimalId, type ChCounters, type PeriodProg } from "@bb/shared";
import { animalThumb } from "../../engine/thumbs";
import { addStat } from "../../state/loadout";
import { icon } from "../icons";

const jr = <T>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* riêng tư */ } };
let prog: PeriodProg = rollProg(jr<PeriodProg>("bb.prog", emptyProg(Date.now())), Date.now());
let album: Album = jr<Album>("bb.album", {});

/** Số liệu trận vừa xong (server gửi cho mọi người chơi thật); trả về số thử thách vừa hoàn thành */
export function applyMatchStats(animal: AnimalId, s: Partial<ChCounters>): number {
  const r = addMatchToProg(prog, s, Date.now());
  prog = r.prog;
  const a = (album[animal] ??= emptyAlbumEntry());
  a.matches += s.matches ?? 0; a.wins += s.wins ?? 0; a.sold += s.sold ?? 0; a.dazes += s.dazes ?? 0;
  save("bb.prog", prog); save("bb.album", album);
  if (r.completed) addStat("challenges", r.completed);
  return r.completed;
}
/** Bản lưu theo ví từ server: lấy giá trị lớn hơn từng ô (đổi máy vẫn giữ tiến trình) */
export function mergeServerProg(p: PeriodProg, a: Album) {
  const now = Date.now(), sp = rollProg(p, now);
  prog = rollProg(prog, now);
  if (sp.dayKey === prog.dayKey) for (const k of Object.keys(prog.d) as (keyof ChCounters)[]) prog.d[k] = Math.max(prog.d[k], sp.d[k]);
  if (sp.weekKey === prog.weekKey) for (const k of Object.keys(prog.w) as (keyof ChCounters)[]) prog.w[k] = Math.max(prog.w[k], sp.w[k]);
  for (const [id, e] of Object.entries(a) as [AnimalId, NonNullable<Album[AnimalId]>][]) {
    const l = (album[id] ??= emptyAlbumEntry());
    l.matches = Math.max(l.matches, e.matches); l.wins = Math.max(l.wins, e.wins); l.sold = Math.max(l.sold, e.sold); l.dazes = Math.max(l.dazes, e.dazes);
  }
  save("bb.prog", prog); save("bb.album", album);
}

const resetIn = (ms: number) => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 1440 ? `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h` : `${Math.floor(m / 60)}h ${m % 60}m`; };
const msToNextDay = (now: number) => 86400000 - ((now + 7 * 3600000) % 86400000);
const msToNextWeek = (now: number) => { const d = new Date(now + 7 * 3600000); const back = (d.getUTCDay() + 6) % 7; return 7 * 86400000 - (back * 86400000 + ((now + 7 * 3600000) % 86400000)); };

function chBlock(title: string, scope: "day" | "week", key: string, cnt: ChCounters, left: string): string {
  const rows = challengesFor(scope, key).map((c) => {
    const v = Math.min(cnt[c.stat], c.n), done = chDone(c, cnt);
    return `<div class="chrow ${done ? "done" : ""}"><span class="chl" data-tr>${c.label.replace("{n}", String(c.n))}</span><span class="chbar"><i style="width:${Math.round((v / c.n) * 100)}%"></i></span><span class="chn">${done ? "✔" : `${v}/${c.n}`}</span></div>`;
  }).join("");
  return `<section class="chblk"><h3>${title} <small>· <span data-tr>Làm mới sau</span> ${left}</small></h3>${rows}</section>`;
}
export function renderChallenges(el: HTMLElement) {
  const now = Date.now();
  prog = rollProg(prog, now);
  el.innerHTML = chBlock("Thử thách ngày", "day", prog.dayKey, prog.d, resetIn(msToNextDay(now))) + chBlock("Thử thách tuần", "week", prog.weekKey, prog.w, resetIn(msToNextWeek(now)))
    + `<p class="small" data-tr>Hoàn thành thử thách để mở khung tên "Thử Thách" (5 thử thách). Tiến trình lưu theo ví nếu đã kết nối.</p>`;
}
export function renderAlbum(el: HTMLElement) {
  el.innerHTML = `<div class="album">` + (Object.keys(ANIMALS) as AnimalId[]).map((id) => {
    const e = album[id] ?? emptyAlbumEntry(), seen = e.matches > 0;
    const wr = e.matches ? Math.round((e.wins / e.matches) * 100) : 0;
    return `<div class="acard ${seen ? "" : "locked"}"><img src="${animalThumb(id, 0)}" alt=""><b>${ANIMALS[id].name}</b>` +
      (seen ? `<span class="astat">${icon("gamepad", 13)} ${e.matches} · ${icon("trophy", 13)} ${e.wins} (${wr}%)</span><span class="astat">${icon("coin", 13)} ${e.sold} · ${icon("fist", 13)} ${e.dazes}</span>` : `<span class="astat" data-tr>Chưa chơi</span>`) + `</div>`;
  }).join("") + `</div>`;
}
export const chToday = () => ({ prog, now: Date.now() });
