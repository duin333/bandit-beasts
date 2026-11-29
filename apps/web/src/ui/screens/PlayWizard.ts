import { tr } from "../../i18n/i18n";
import { ANIMALS, type AnimalId, type ModeId } from "@bb/shared";
import { buyAnimalWithCoins, isAnimalUnlocked } from "../../state/progression";
import { $, draft, saveDraft, uiHost } from "../dom";
import { icon } from "../icons";
import { animalCard, wireSpin } from "../components/BeastCard";
import { ensureName } from "../components/Modal";

const PLAY_STEPS = ["Chọn chế độ chơi", "Chọn Thú chiến đấu"];

let playStep = 1;
let playParty = false;

export const getPlayStep = () => playStep;
export function resetPlayStep() { playStep = 1; }
export function prevPlayStep() { if (playStep > 1) { playStep--; renderPlayStep(); return true; } return false; }

export function renderPlayStep() {
  $("stepDots").innerHTML = PLAY_STEPS.map((_, i) => `<i class="${i + 1 === playStep ? "on" : i + 1 < playStep ? "done" : ""}"></i>`).join("");
  $("stepTitle").textContent = tr(`Bước ${playStep}/2 · ${PLAY_STEPS[playStep - 1]}`);
  $("stepNext").innerHTML = playStep === 2 ? `${icon("play", 18)}${tr("Vào phòng chờ")}` : `${tr("Tiếp tục")}${icon("next", 18)}`;
  const body = $("stepBody");
  const hint = $("stepHint");

  if (playStep === 1) {
    const modePick = playParty ? "party" : draft.mode;
    hint.textContent = tr("Bước tiếp theo: chọn loài thú và nội tại riêng.");
    body.innerHTML = `
      <div class="mode-pick-grid">
        <button type="button" class="card3d mode-card ${modePick === "squad" ? "sel" : ""}" data-pmode="squad">
          <span class="mc-ic">${icon("users", 40)}</span>
          <b>${tr("4v4 · 2 Đội")}</b>
          <small>${tr("Hai đội bốn người đối đầu trực diện, phối hợp cướp và bán 3 Kho Báu.")}</small>
        </button>
        <button type="button" class="card3d mode-card ${modePick === "duo" ? "sel" : ""}" data-pmode="duo">
          <span class="mc-ic">${icon("flag", 40)}</span>
          <b>${tr("Duo 4×2 · 4 Đội")}</b>
          <small>${tr("Bốn đội hai người hỗn chiến tranh kho báu từ mọi hướng.")}</small>
        </button>
        <button type="button" class="card3d mode-card ${modePick === "party" ? "sel" : ""}" data-pmode="party">
          <span class="mc-ic">${icon("trophy", 40)}</span>
          <b>${tr("Đại tiệc · 3 Hiệp")}</b>
          <small>${tr("Loại dần đội thấp điểm nhất sau mỗi hiệp. Đội thắng hiệp cuối vô địch!")}</small>
        </button>
      </div>
      <div class="toggle-row step-toggles">
        <label class="chk"><input type="checkbox" id="pBots" ${draft.bots ? "checked" : ""} /> ${tr("Tự điền Bot cho đủ đội")}</label>
        <label class="chk"><input type="checkbox" id="pNight" ${draft.night ? "checked" : ""} /> ${tr("Bản đồ ban đêm")}</label>
      </div>`;
    body.querySelectorAll<HTMLElement>("[data-pmode]").forEach((el) =>
      el.addEventListener("click", () => {
        const m = el.dataset.pmode!;
        if (m === "party") { draft.mode = "duo"; playParty = true; }
        else { draft.mode = m as ModeId; playParty = false; }
        saveDraft();
        renderPlayStep();
      }),
    );
    body.querySelector<HTMLInputElement>("#pBots")!.addEventListener("change", (e) => { draft.bots = (e.target as HTMLInputElement).checked; saveDraft(); });
    body.querySelector<HTMLInputElement>("#pNight")!.addEventListener("change", (e) => { draft.night = (e.target as HTMLInputElement).checked; saveDraft(); });
    return;
  }

  hint.textContent = `Đã chọn: ${ANIMALS[draft.animal].name} · Bản đồ sẽ được cả phòng vote trong 60 giây trước trận.`;
  body.innerHTML = `<div class="beast-grid">${(Object.keys(ANIMALS) as AnimalId[]).map((id) => animalCard(id, id === draft.animal)).join("")}</div>`;
  wireSpin(body);
  body.querySelectorAll<HTMLElement>("[data-animal]").forEach((el) =>
    el.addEventListener("click", () => {
      const id = el.dataset.animal as AnimalId;
      if (!isAnimalUnlocked(id)) {
        const res = buyAnimalWithCoins(id);
        uiHost().toast(res.msg, res.ok ? "good" : "warn");
        if (!res.ok) return;
      }
      draft.animal = id;
      saveDraft();
      renderPlayStep();
    }),
  );
}

export async function nextPlayStep() {
  if (playStep === 1) { playStep = 2; renderPlayStep(); return; }
  const name = await ensureName("Vào phòng chờ");
  if (!name) return;
  const host = uiHost();
  host.setSpectator(false);
  host.send({
    t: "create", name, animal: draft.animal, mode: draft.mode, bots: draft.bots, map: draft.map,
    room: { name: draft.roomName.trim() || undefined, visibility: "public", night: draft.night, durationSec: draft.durationSec },
  });
  if (playParty) setTimeout(() => host.send({ t: "setRoom", patch: { party: true } }), 250);
}

export async function startQuick(kind: "quick" | "practice") {
  const name = await ensureName(kind === "quick" ? "Vào trận" : "Vào tập");
  if (!name) return;
  const host = uiHost();
  host.setSpectator(false);
  host.send({ t: kind, name, animal: draft.animal });
}
