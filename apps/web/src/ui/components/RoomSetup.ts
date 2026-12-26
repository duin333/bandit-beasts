import { GAME_MODES, type GameModeId, type TeamFormat, type Visibility } from "@bb/shared";
import { tr } from "../../i18n/i18n";
import { draft, DURS, esc, saveDraft } from "../dom";
import { icon } from "../icons";
import { modeFormats, teamFormatLabel } from "../mode-options";
import { stepperHtml, wireStepper } from "./Stepper";

export function matchTime(mode: GameModeId, seconds: number) {
  if (mode === "classic") return tr(DURS.find(([v]) => v === seconds)?.[1] ?? "10 phút");
  const sec = GAME_MODES[mode].roundSec;
  return sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : `${sec / 60} ${tr("phút")}`;
}

// The wizard and Rooms hub share layout and settings, but keep their own privacy drafts.
type Privacy = { visibility: Visibility; password: string };
export function renderRoomSetup(body: HTMLElement, summary: HTMLElement, privacy: Privacy, wizard = false) {
  const formats = modeFormats(draft.gameMode);
  if (!formats.includes(draft.teamFormat)) draft.teamFormat = GAME_MODES[draft.gameMode].defaultFormat;
  const nameId = wizard ? "wizRoomName" : "rName";
  const pwId = wizard ? "wizRoomPw" : "rPw";
  const durId = wizard ? "wizDur" : "createDur";
  const access = (v: Visibility) => v === "public" ? tr("Công khai") : tr("Riêng tư");
  const duration = () => matchTime(draft.gameMode, draft.durationSec);
  const toggle = (key: "bots" | "night", label: string, help: string) => `
    <label class="room-switch"><span><b>${label}</b><small>${help}</small></span>
      <input type="checkbox" role="switch" data-opt="${key}" ${wizard ? "" : `id="${key === "bots" ? "rBots" : "rNight"}"`} ${draft[key] ? "checked" : ""}>
    </label>`;
  body.innerHTML = `
    <div class="room-settings">
      <section class="setup-card">
        <h4>${icon("home", 16)}${tr("Thông tin phòng")}</h4>
        <div class="setup-field"><label for="${nameId}">${tr("Tên phòng")}</label>
          <input id="${nameId}" type="text" maxlength="${wizard ? 28 : 24}" placeholder="${esc(tr("Phòng của") + " " + (draft.name || tr("bạn")))}" value="${esc(draft.roomName)}">
        </div>
        <div class="setup-field"><span>${tr("Đội hình")}</span>
          <div class="setup-options" data-seg="format">${formats.map(f => `<button type="button" data-fmt="${f}" ${wizard ? `data-format="${f}"` : ""}>${icon("users", 14)}${esc(tr(teamFormatLabel(f)))}</button>`).join("")}</div>
        </div>
        <div class="setup-field"><span>${tr("Quyền riêng tư")}</span>
          <div class="setup-options">${(["public", "private"] as const).map(v => `<button type="button" data-vis="${v}">${icon(v === "public" ? "globe" : "lock", 14)}${access(v)}</button>`).join("")}</div>
        </div>
        <input type="password" id="${pwId}" maxlength="20" autocomplete="off" placeholder="${tr("Mật khẩu (4–20 ký tự)")}" aria-label="${tr("Mật khẩu")}" value="${esc(privacy.password)}">
      </section>
      <section class="setup-card">
        <h4>${icon("gear", 16)}${tr("Cài đặt trận đấu")}</h4>
        ${draft.gameMode === "classic" ? stepperHtml(durId, tr("Thời gian trận"), duration()) :
          `<div class="round-time"><span>${tr("Thời gian trận")}</span><b>${icon("clock", 14)}${duration()}</b></div>`}
        ${toggle("bots", tr("Tự động thêm Bot"), tr("Tự lấp các ô trống để bắt đầu ngay"))}
        ${toggle("night", tr("Chế độ Ban đêm"), tr("Đấu trường ban đêm kèm hiệu ứng đèn"))}
      </section>
    </div>`;
  const password = body.querySelector<HTMLInputElement>("#" + pwId)!;
  const update = () => {
    password.hidden = privacy.visibility !== "private";
    body.querySelectorAll<HTMLButtonElement>("[data-vis],[data-fmt]").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.vis === privacy.visibility || b.dataset.fmt === draft.teamFormat)));
    summary.textContent = [tr(teamFormatLabel(draft.teamFormat)), duration(), access(privacy.visibility),
      draft.bots && tr("Có Bot"), draft.night && tr("Đêm")].filter(Boolean).join(" · ");
  };
  update();
  body.querySelector<HTMLInputElement>("#" + nameId)!.oninput = e => { draft.roomName = (e.target as HTMLInputElement).value; saveDraft(); };
  password.oninput = () => { privacy.password = password.value; };
  body.querySelectorAll<HTMLInputElement>("input").forEach(el => el.onkeydown = e => e.stopPropagation());
  body.querySelectorAll<HTMLButtonElement>("[data-vis],[data-fmt]").forEach(b => {
    b.onclick = () => {
      if (b.dataset.vis) privacy.visibility = b.dataset.vis as Visibility;
      if (b.dataset.fmt) draft.teamFormat = b.dataset.fmt as TeamFormat;
      saveDraft();
      update();
    };
  });
  body.querySelectorAll<HTMLInputElement>("[data-opt]").forEach(el => {
    el.onchange = () => { draft[el.dataset.opt as "bots" | "night"] = el.checked; saveDraft(); update(); };
  });
  wireStepper(body, durId, DURS.map(([v, label]) => [v, tr(label)]), draft.durationSec, v => {
    draft.durationSec = v;
    saveDraft();
    update();
  });
}
