import { ANIMALS, type AnimalId } from "@bb/shared";
import { animalFrames, animalThumb } from "../../engine/thumbs";
import { settings } from "../../state/settings";
import { esc } from "../dom";

export const animalCard = (id: AnimalId, selected: boolean) => {
  const a = ANIMALS[id];
  const statsList = [
    ["Tốc độ", a.speed],
    ["Nhảy", a.jump],
    ["Tóm", a.grip],
    ["Nặng", a.mass],
    ["Bền", a.stamina],
  ] as const;
  return `<button type="button" class="card3d beast-card ${selected ? "sel" : ""}" data-animal="${id}" aria-pressed="${selected}">
    <span class="beast-profile"><img class="thumb" src="${animalThumb(id, 0)}" alt="" draggable="false"><b>${esc(a.name)}</b><small>${esc(a.role)}</small></span>
    <span class="beast-stats">${statsList.map(([label, value]) => `<span class="beast-stat"><span>${label}</span><strong>${value}</strong><i style="--value:${value * 10}%"></i></span>`).join("")}</span>
    <span class="beast-power"><strong>Nội tại</strong><span>${esc(a.passive)}</span></span></button>`;
};

export function wireSpin(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(".card3d[data-animal]").forEach((el) => {
    const img = el.querySelector<HTMLImageElement>("img.thumb")!;
    const id = el.dataset.animal as AnimalId;
    let timer: ReturnType<typeof setInterval> | undefined;
    el.addEventListener("mouseenter", () => {
      if (settings.reduceMotion) return;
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
