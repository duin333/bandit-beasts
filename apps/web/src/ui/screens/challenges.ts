// Thử thách ngày/tuần + Album thú (có thưởng Xu & EXP + nút Nhận thưởng trực tiếp).
import { ANIMALS, addMatchToProg, challengesFor, chDone, emptyAlbumEntry, emptyProg, rollProg, type Album, type AnimalId, type ChCounters, type PeriodProg } from "@bb/shared";
import { animalThumb } from "../../engine/thumbs";
import {previewManifest, staticPreview} from '../../engine/preview-manifest';
import { addStat } from "../../state/loadout";
import { grantReward } from "../../state/progression";
import { uiHost } from "../dom";
import { icon } from "../icons";
import { tr } from "../../i18n/i18n";
import { refreshHub } from "./HomeHub";

const jr = <T>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* riêng tư */ } };
let prog: PeriodProg = rollProg(jr<PeriodProg>("bb.prog", emptyProg(Date.now())), Date.now());
let album: Album = jr<Album>("bb.album", {});
const claimed = new Set<string>(jr<string[]>("bb.chClaimed", []));
const markClaimed = (k: string) => { claimed.add(k); save("bb.chClaimed", [...claimed].slice(-200)); };

const CH_REWARD = {
  day: { coins: 80, xp: 60 },
  week: { coins: 250, xp: 180 },
} as const;

const ALBUM_MILESTONES = [
  { n: 5, coins: 150, xp: 80 },
  { n: 12, coins: 350, xp: 160 },
  { n: 20, coins: 600, xp: 260 },
  { n: 27, coins: 1200, xp: 500 },
] as const;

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
  const rw = CH_REWARD[scope];
  const rows = challengesFor(scope, key).map((c) => {
    const v = Math.min(cnt[c.stat], c.n), done = chDone(c, cnt);
    const pct = Math.round((v / c.n) * 100);
    const ck = `ch:${scope}:${key}:${c.id}`;
    const got = claimed.has(ck);
    const act = done
      ? (got
          ? `<span class="ch-got">${icon("check", 13)} ${tr("Đã nhận")}</span>`
          : `<button type="button" class="primary ch-claim" data-claim="${ck}" data-coins="${rw.coins}" data-xp="${rw.xp}">${tr("Nhận thưởng")}</button>`)
      : `<span class="ch-prog">${v}/${c.n}</span>`;
    // Keep the beast assigned by the preview manifest, but use its portrait at badge size.
    const preview = staticPreview('achievement', c.id);
    const beast = previewManifest.find(entry => entry.key.kind === 'beast' && entry.src === preview)?.key.id;
    const thumb = beast && beast in ANIMALS ? animalThumb(beast as AnimalId) : preview ?? '/icon.svg';
    return `<div class="chrow ${done ? (got ? "claimed" : "done") : ""}">
      <div class="ch-main bb-achievement-main">
        <img class="bb-achievement-thumb" src="${thumb}" alt="" loading="lazy">
        <div class="bb-achievement-copy">
        <div class="ch-top"><span class="chl" data-tr>${c.label.replace("{n}", String(c.n))}</span><span class="ch-pct">${pct}%</span></div>
        <span class="chbar"><i style="width:${pct}%"></i></span>
        </div>
      </div>
      <div class="ch-rewards">
        <span class="ch-pill coin">${icon("coin", 13)} +${rw.coins}</span>
        <span class="ch-pill xp">${icon("star", 13)} +${rw.xp}</span>
      </div>
      <div class="ch-act">${act}</div>
    </div>`;
  }).join("");
  return `<section class="chblk"><div class="chblk-head"><h3>${icon(scope === "day" ? "star" : "trophy", 16)} ${title}</h3><span class="ch-reset">${icon("clock", 12)} <span data-tr>${tr("Làm mới sau")}</span> ${left}</span></div>${rows}</section>`;
}

export function renderChallenges(el: HTMLElement) {
  const now = Date.now();
  prog = rollProg(prog, now);
  el.innerHTML = chBlock("Thử thách ngày", "day", prog.dayKey, prog.d, resetIn(msToNextDay(now)))
    + chBlock("Thử thách tuần", "week", prog.weekKey, prog.w, resetIn(msToNextWeek(now)))
    + `<p class="small" data-tr>${tr("Hoàn thành thử thách để nhận Xu mua thú, EXP lên cấp và mở khóa khung tên \"Thử Thách\".")}</p>`;
  if (el.hasAttribute("data-ach-list")) {
    const missions = document.createElement("div");
    missions.className = "ch-missions";
    missions.append(...el.querySelectorAll(".chblk"));
    el.prepend(missions);
  }
  el.querySelectorAll<HTMLImageElement>('.bb-achievement-thumb').forEach(image=>image.onerror=()=>{image.onerror=null;image.src='/icon.svg';});
  el.querySelectorAll<HTMLButtonElement>("[data-claim]").forEach((b) =>
    b.addEventListener("click", () => {
      const ck = b.dataset.claim!;
      if (claimed.has(ck)) return;
      const coins = Number(b.dataset.coins) || 0;
      const xp = Number(b.dataset.xp) || 0;
      markClaimed(ck);
      const res = grantReward(coins, xp);
      const keyRarity = ck.startsWith("ch:week:") ? "rare" : "common";
      document.dispatchEvent(new CustomEvent("bb:questKey", { detail: { rarity: keyRarity, questKey: ck } }));
      uiHost().toast(res.levelUps > 0 ? `Nhận +${coins} Xu, +${xp} EXP, +1 Chìa & Lên Cấp ${res.newLevel}!` : `Nhận +${coins} Xu, +${xp} EXP & +1 Chìa khóa!`, "good");
      refreshHub();
      renderChallenges(el);
    }),
  );
}

export function renderAlbum(el: HTMLElement) {
  const all = Object.keys(ANIMALS) as AnimalId[];
  const seenCnt = all.filter((id) => (album[id]?.matches ?? 0) > 0).length;
  const msHtml = ALBUM_MILESTONES.map((m) => {
    const ck = `alb:ms:${m.n}`;
    const ok = seenCnt >= m.n, got = claimed.has(ck);
    return `<div class="alb-ms ${ok ? "ok" : ""} ${got ? "got" : ""}">
      <b>${tr(`${m.n} thú`)}</b>
      <small>${tr(`+${m.coins} Xu`)} · +${m.xp} EXP</small>
      ${ok && !got ? `<button type="button" class="primary ch-claim" data-aclaim="${ck}" data-coins="${m.coins}" data-xp="${m.xp}">${tr("Nhận")}</button>` : got ? `<span class="ch-got">${icon("check", 13)} ${tr("Đã nhận")}</span>` : `<span class="alb-p">${seenCnt}/${m.n}</span>`}
    </div>`;
  }).join("");

  el.innerHTML = `<div class="alb-head">
      <div class="alb-sum"><b>${tr(`Bộ sưu tập ra trận: ${seenCnt}/${all.length} thú`)}</b><small>${tr("Thắng trận đầu với mỗi thú nhận thêm +50 Xu & +40 EXP")}</small></div>
      <div class="alb-ms-row">${msHtml}</div>
    </div>
    <div class="album">` + all.map((id) => {
      const e = album[id] ?? emptyAlbumEntry(), seen = e.matches > 0;
      const wr = e.matches ? Math.round((e.wins / e.matches) * 100) : 0;
      const wKey = `alb:win:${id}`;
      const canClaimWin = e.wins >= 1 && !claimed.has(wKey);
      const winGot = claimed.has(wKey);
      return `<div class="acard ${seen ? "" : "locked"}">
        <img src="${animalThumb(id, 0)}" alt="">
        <b>${ANIMALS[id].name}</b>
        ${seen
          ? `<span class="astat">${icon("gamepad", 13)} ${e.matches} · ${icon("trophy", 13)} ${e.wins} (${wr}%)</span>
             <span class="astat">${icon("coin", 13)} ${e.sold} · ${icon("fist", 13)} ${e.dazes}</span>
             ${canClaimWin ? `<button type="button" class="primary ch-claim" data-aclaim="${wKey}" data-coins="50" data-xp="40">${tr("Nhận +50 Xu")}</button>` : winGot ? `<span class="ch-got">${icon("check", 13)} ${tr("Đã nhận thưởng")}</span>` : `<span class="astat">${tr("+50 Xu khi thắng")}</span>`}`
          : `<span class="astat" data-tr>${tr("Chưa chơi · +50 Xu khi thắng")}</span>`}
      </div>`;
    }).join("") + `</div>`;

  el.querySelectorAll<HTMLButtonElement>("[data-aclaim]").forEach((b) =>
    b.addEventListener("click", () => {
      const ck = b.dataset.aclaim!;
      if (claimed.has(ck)) return;
      const coins = Number(b.dataset.coins) || 0;
      const xp = Number(b.dataset.xp) || 0;
      markClaimed(ck);
      const res = grantReward(coins, xp);
      const keyRarity = ck.startsWith("week:") ? "rare" : "common";
      document.dispatchEvent(new CustomEvent("bb:questKey", { detail: { rarity: keyRarity, questKey: ck } }));
      uiHost().toast(res.levelUps > 0 ? `Nhận +${coins} Xu, +${xp} EXP, +1 Chìa & Lên Cấp ${res.newLevel}!` : `Nhận +${coins} Xu, +${xp} EXP & +1 Chìa khóa!`, "good");
      refreshHub();
      renderAlbum(el);
    }),
  );
}
export const chToday = () => ({ prog, now: Date.now() });
