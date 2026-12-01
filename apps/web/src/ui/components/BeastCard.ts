import { tr } from "../../i18n/i18n";
import { ANIMALS, ANIMAL_PRICES, type AnimalId } from "@bb/shared";
import { animalFrames, animalThumb } from "../../engine/thumbs";
import { isAnimalUnlocked } from "../../state/progression";
import { settings, isMobilePlatform } from "../../state/settings";
import { staticPreview } from '../../engine/preview-manifest';
import { esc } from "../dom";
import { icon } from "../icons";

export const animalCard = (id: AnimalId, selected: boolean) => {
  const a = ANIMALS[id];
  const unlocked = isAnimalUnlocked(id);
  const price = ANIMAL_PRICES[id] ?? 0;
  const statsList = [
    ["Tốc độ", a.speed],
    ["Nhảy", a.jump],
    ["Tóm", a.grip],
    ["Nặng", a.mass],
    ["Bền", a.stamina],
  ] as const;
  return `<button type="button" class="card3d beast-card ${selected ? "sel" : ""} ${unlocked ? "" : "locked-beast"}" data-animal="${id}" data-locked="${unlocked ? "0" : "1"}" aria-pressed="${selected}">
    ${unlocked ? "" : `<span class="beast-lock-pill">${icon("lock", 12)} ${tr(`${price} Xu`)}</span>`}
    <span class="beast-profile"><img class="thumb" src="${animalThumb(id, 0)}" alt="" draggable="false"><b>${esc(a.name)}</b><small>${esc(a.role)}</small></span>
    <span class="beast-stats">${statsList.map(([label, value]) => `<span class="beast-stat"><span>${label}</span><strong>${value}</strong><i style="--value:${value * 10}%"></i></span>`).join("")}</span>
    <span class="beast-power"><strong>${tr("Nội tại")}</strong><span>${esc(a.passive)}</span></span></button>`;
};

export function wireSpin(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(".card3d[data-animal]").forEach((el) => {
    const img = el.querySelector<HTMLImageElement>("img.thumb")!;
    img.onerror = () => { img.onerror = null; img.src = '/icon.svg'; };
    const id = el.dataset.animal as AnimalId;
    let timer: ReturnType<typeof setInterval> | undefined;
    el.addEventListener("mouseenter", () => {
      if (settings.reduceMotion || isMobilePlatform || staticPreview('beast', id)) return;
      const fr = animalFrames(id, 0);
      let i = 0;
      timer = setInterval(() => {
        if (!el.isConnected) { clearInterval(timer); return; }
        i = (i + 1) % fr.length;
        img.src = fr[i];
      }, 90);
    });
    el.addEventListener("mouseleave", () => {
      clearInterval(timer);
      img.src = animalThumb(id, 0);
    });
  });
}
