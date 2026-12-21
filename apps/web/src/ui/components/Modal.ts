import { tr } from "../../i18n/i18n";
import { ANIMALS, MAPS, type AnimalId, type C2S, type MapId, type ModeId, type RoomSettings, type Visibility } from "@bb/shared";
import { buyAnimalWithCoins, isAnimalUnlocked } from "../../state/progression";
import { mapThumb } from "../../engine/thumbs";
import { listWallets } from "../../services/wallet";
import { $, cleanName, draft, DURS, esc, saveDraft, uiHost, type Lobby } from "../dom";
import { hydrateIcons, icon } from "../icons";
import { animalCard, wireSpin } from "./BeastCard";
import { stepperHtml, wireStepper } from "./Stepper";

export function modal<T>(html: string, wire: (close: (v: T) => void, root: HTMLElement) => void, boxClass = ""): Promise<T> {
  const m = $("modal");
  return new Promise((resolve) => {
    m.innerHTML = `<div class="modal-box ${boxClass}">${html}</div>`;
    m.classList.remove("hidden");
    const close = (v: T) => { m.classList.add("hidden"); m.innerHTML = ""; resolve(v); };
    m.onpointerdown = (e) => { if (e.target === m) close(null as T); };
    wire(close, m);
    hydrateIcons(m);
  });
}

export const askPassword = (title: string) =>
  modal<string | null>(
    `<h3>${esc(title)}</h3><input id="mPw" type="password" maxlength="20" placeholder="${tr("4–20 ký tự")}" autocomplete="off" /><div class="row modal-foot"><button id="mNo">${tr("Huỷ")}</button><button id="mOk" class="primary">OK</button></div>`,
    (close, r) => {
      const i = r.querySelector<HTMLInputElement>("#mPw")!;
      i.focus();
      const ok = () => close(i.value);
      r.querySelector("#mOk")!.addEventListener("click", ok);
      r.querySelector("#mNo")!.addEventListener("click", () => close(null));
      i.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") ok(); if (e.key === "Escape") close(null); });
    },
  );

export async function ensureName(ctaLabel = "Tiếp tục"): Promise<string | null> {
  const cur = cleanName(draft.name).trim();
  if (cur.length >= 2) return cur;
  const n = await modal<string | null>(
    `<h3>${tr("Đặt tên nhân vật")}</h3><p class="small">${tr("Chọn tên hiển thị trong trận (2–16 ký tự). Bạn có thể đổi lại trong Hồ sơ bất cứ lúc nào.")}</p><input id="mName" maxlength="16" placeholder="${tr("Nhập tên của bạn…")}" autocomplete="off" value="${esc(draft.name)}" /><div class="row modal-foot"><button id="mNo">${tr("Huỷ")}</button><button id="mOk" class="primary">${esc(ctaLabel)}</button></div>`,
    (close, r) => {
      const i = r.querySelector<HTMLInputElement>("#mName")!;
      i.focus();
      const ok = () => {
        const v = cleanName(i.value).trim();
        if (v.length < 2) { uiHost().toast(tr("Tên cần 2–16 ký tự"), "warn"); return; }
        close(v);
      };
      i.addEventListener("input", () => { const c = cleanName(i.value); if (c !== i.value) i.value = c; });
      r.querySelector("#mOk")!.addEventListener("click", ok);
      r.querySelector("#mNo")!.addEventListener("click", () => close(null));
      i.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") ok(); if (e.key === "Escape") close(null); });
    },
  );
  if (!n) return null;
  draft.name = n;
  saveDraft();
  return n;
}

export function openWalletPicker(): Promise<string | null> {
  const wallets = listWallets();
  return modal<string | null>(
    `<div class="modal-head"><h3>${icon("wallet", 18)}${tr("Chọn ví Solana (Devnet)")}</h3><button type="button" class="sq" id="wpClose">${icon("x", 16)}</button></div>
     <p class="small">${tr("Chọn ví đã cài trên trình duyệt của bạn. Nhớ chuyển mạng ví sang")} <b>${tr("Devnet")}</b>.</p>
     <div class="wallet-list">${wallets.map((wl) => `
       <button type="button" class="wallet-opt ${wl.installed ? "inst" : ""}" data-wid="${wl.id}" data-wurl="${wl.url}" data-winst="${wl.installed ? 1 : 0}">
         <span class="wdot" style="background:${wl.color}"></span>
         <b>${esc(wl.name)}</b>
         <span class="wbadge ${wl.installed ? "ok" : ""}">${wl.installed ? "Đã cài" : "Chưa cài"}</span>
       </button>`).join("")}</div>`,
    (close, r) => {
      r.querySelector("#wpClose")!.addEventListener("click", () => close(null));
      r.querySelectorAll<HTMLButtonElement>("[data-wid]").forEach((b) =>
        b.addEventListener("click", () => {
          if (b.dataset.winst === "1") close(b.dataset.wid!);
          else { window.open(b.dataset.wurl!, "_blank"); close(null); }
        }),
      );
    },
    "med-modal",
  );
}

export function openMapPicker(cur: MapId, mode: ModeId, maps: MapId[], onPick: (id: MapId) => void) {
  void modal<void>(
    `<div class="modal-head"><h3>${icon("map", 18)}${tr("Chọn bản đồ")}</h3><button type="button" class="sq" id="mpClose">${icon("x", 16)}</button></div>
     <div class="map-pick-grid">${maps.map((id) => `<button type="button" class="card3d map-card ${id === cur ? "sel" : ""}" data-mp="${id}"><img class="thumb" src="${mapThumb(id, mode)}" alt="" draggable="false" /><b>${esc(MAPS[id].name)}</b><small>${esc(MAPS[id].tag)}</small></button>`).join("")}</div>`,
    (close, r) => {
      r.querySelector("#mpClose")!.addEventListener("click", () => close());
      r.querySelectorAll<HTMLElement>("[data-mp]").forEach((b) => b.addEventListener("click", () => { onPick(b.dataset.mp as MapId); close(); }));
    },
    "wide-modal",
  );
}

export function openBeastPicker(cur: AnimalId, onPick: (id: AnimalId) => void) {
  void modal<void>(
    `<div class="modal-head"><h3>${icon("skin", 18)}${tr("Chọn Thú")}</h3><button type="button" class="sq" id="bpClose">${icon("x", 16)}</button></div>
     <div class="beast-grid">${(Object.keys(ANIMALS) as AnimalId[]).map((id) => animalCard(id, id === cur)).join("")}</div>`,
    (close, r) => {
      r.querySelector("#bpClose")!.addEventListener("click", () => close());
      wireSpin(r);
      r.querySelectorAll<HTMLElement>("[data-animal]").forEach((b) =>
        b.addEventListener("click", () => {
          const id = b.dataset.animal as AnimalId;
          if (!isAnimalUnlocked(id)) {
            const res = buyAnimalWithCoins(id);
            uiHost().toast(res.msg, res.ok ? "good" : "warn");
            if (!res.ok) return;
          }
          onPick(id);
          close();
        }),
      );
    },
    "wide-modal",
  );
}

export function openRoomSettingsModal(m: Lobby) {
  const s = (t: C2S) => uiHost().send(t);
  const setR = (patch: Partial<RoomSettings> & { password?: string | null }) => s({ t: "setRoom", patch });
  const durCur = m.room.durationSec ?? 600;
  const durLbl = DURS.find(([v]) => v === durCur)?.[1] ?? "10 phút";
  void modal<void>(
    `<div class="modal-head"><h3>${icon("gear", 18)}${tr("Cài đặt phòng")}</h3><button type="button" class="sq" id="rsClose">${icon("x", 16)}</button></div>
     <div class="rs-body">
       <div class="seg wide2">
         <button type="button" data-vis="public" class="${m.room.visibility === "public" ? "on" : ""}">${icon("globe", 16)}${tr("Công khai")}</button>
         <button type="button" data-vis="private" class="${m.room.visibility === "private" ? "on" : ""}">${icon("lock", 16)}${tr("Riêng tư")}</button>
       </div>
       ${m.room.visibility === "private" ? `<button type="button" id="rsPw">${icon("key", 16)}${tr("Đổi mật khẩu phòng")}</button>` : ""}
       ${(!m.room.gameMode || m.room.gameMode === "classic") ? stepperHtml("rsDur", tr("Thời gian trận"), tr(durLbl)) : ""}
       <div class="toggle-row">
         <label class="chk"><input type="checkbox" id="rsBots" ${m.room.bots ? "checked" : ""} /> ${tr("Tự điền Bot")}</label>
         <label class="chk"><input type="checkbox" id="rsNight" ${m.room.night ? "checked" : ""} /> ${tr("Ban đêm")}</label>
       </div>
       <h4 class="gh">${tr("Donate & Streamer")}</h4>
       <div class="toggle-row">
         <label class="chk"><input type="checkbox" id="rsDon" ${m.room.donate !== false ? "checked" : ""} /> ${tr("Nhận donate")}</label>
         <label class="chk"><input type="checkbox" id="rsDonName" ${m.room.donateName !== false ? "checked" : ""} /> ${tr("Hiện tên")}</label>
         <label class="chk"><input type="checkbox" id="rsDonMsg" ${m.room.donateMsg !== false ? "checked" : ""} /> ${tr("Hiện tin nhắn")}</label>
       </div>
       <label class="row2">${tr("Chủ phòng nhận")}<input type="range" id="rsPct" min="0" max="100" step="5" value="${m.room.donatePct ?? 70}" style="--p:${m.room.donatePct ?? 70}%" /><span>${m.room.donatePct ?? 70}%</span></label>
       <button type="button" id="rsOvl">${icon("share", 16)}${tr("Lấy link overlay OBS")}</button>
     </div>`,
    (close, r) => {
      r.querySelector("#rsClose")!.addEventListener("click", () => close());
      r.querySelectorAll<HTMLElement>("[data-vis]").forEach((b) =>
        b.addEventListener("click", async () => {
          const v = b.dataset.vis as Visibility;
          if (v === "private") { close(); const pw = await askPassword("Đặt mật khẩu (4–20 ký tự)"); if (pw) setR({ visibility: "private", password: pw }); }
          else { setR({ visibility: "public", password: null }); close(); }
        }),
      );
      r.querySelector("#rsPw")?.addEventListener("click", async () => { close(); const pw = await askPassword("Mật khẩu mới"); if (pw) setR({ password: pw }); });
      wireStepper(r, "rsDur", DURS, durCur, (v) => { setR({ durationSec: v }); const val = r.querySelector("[data-stepper=rsDur] .gstep-val"); if (val) val.textContent = DURS.find(([x]) => x === v)?.[1] ?? ""; });
      r.querySelector<HTMLInputElement>("#rsBots")!.addEventListener("change", (e) => setR({ bots: (e.target as HTMLInputElement).checked }));
      r.querySelector<HTMLInputElement>("#rsNight")!.addEventListener("change", (e) => setR({ night: (e.target as HTMLInputElement).checked }));
      r.querySelector<HTMLInputElement>("#rsDon")!.addEventListener("change", (e) => setR({ donate: (e.target as HTMLInputElement).checked }));
      r.querySelector<HTMLInputElement>("#rsDonName")!.addEventListener("change", (e) => setR({ donateName: (e.target as HTMLInputElement).checked }));
      r.querySelector<HTMLInputElement>("#rsDonMsg")!.addEventListener("change", (e) => setR({ donateMsg: (e.target as HTMLInputElement).checked }));
      const pct = r.querySelector<HTMLInputElement>("#rsPct")!;
      pct.addEventListener("input", () => { pct.style.setProperty("--p", `${pct.value}%`); pct.parentElement!.querySelector("span")!.textContent = `${pct.value}%`; });
      pct.addEventListener("change", () => setR({ donatePct: Number(pct.value) }));
      r.querySelector("#rsOvl")!.addEventListener("click", () => s({ t: "hostCmd", cmd: "overlayLink" }));
    },
    "med-modal",
  );
}
