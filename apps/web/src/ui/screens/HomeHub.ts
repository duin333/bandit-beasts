import { ANIMALS, frameCss } from "@bb/shared";
import { animalThumb } from "../../engine/thumbs";
import { getAccount } from "../../services/auth";
import { loadout, stats } from "../../state/loadout";
import { draft } from "../dom";

let onHubRefresh: (() => void) | null = null;
export function setOnHubRefresh(fn: () => void) { onHubRefresh = fn; }

export function refreshHub() {
  const av = document.getElementById("hubAvatar") as HTMLImageElement | null;
  if (av) av.src = animalThumb(draft.animal, 0);
  const nm = document.getElementById("hubName");
  if (nm) {
    nm.textContent = draft.name.trim() || "Người chơi mới";
    nm.setAttribute("style", loadout.frame ? frameCss(loadout.frame) : "");
    nm.classList.toggle("has-frame", !!loadout.frame);
  }
  const acc = getAccount();
  const tag = document.getElementById("hubAccTag");
  if (tag) {
    tag.textContent = acc.mode === "account" && acc.username ? `@${acc.username}` : "Khách";
    tag.classList.toggle("acc-on", acc.mode === "account");
  }
  const wins = document.getElementById("hubWins");
  if (wins) wins.textContent = `${stats.wins} thắng`;
  const bn = document.getElementById("hubBeastName");
  if (bn) bn.textContent = ANIMALS[draft.animal].name;
  onHubRefresh?.();
}

export function setPing(ms: number) {
  const e = document.getElementById("pingLbl");
  if (e) { e.hidden = !ms; e.textContent = ms ? `${Math.round(ms)}ms` : "–"; }
}
