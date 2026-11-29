import { tr } from "../../i18n/i18n";
import { ANIMALS, frameCss } from "@bb/shared";
import { animalThumb } from "../../engine/thumbs";
import { getAccount } from "../../services/auth";
import { loadout, stats } from "../../state/loadout";
import { getLevelInfo, getUserAvatar, prog } from "../../state/progression";
import { draft } from "../dom";
import { icon } from "../icons";

let onHubRefresh: (() => void) | null = null;
export function setOnHubRefresh(fn: () => void) { onHubRefresh = fn; }

export function refreshHub() {
  const av = document.getElementById("hubAvatar") as HTMLImageElement | null;
  if (av) av.src = getUserAvatar() || animalThumb(draft.animal, 0);
  const nm = document.getElementById("hubName");
  if (nm) {
    const nameText = nm.querySelector("span")!;
    const name = draft.name.trim();
    nameText.toggleAttribute("data-no-i18n", Boolean(name));
    nameText.textContent = name || tr("Người chơi mới");
    nm.setAttribute("style", loadout.frame ? frameCss(loadout.frame) : "");
    nm.classList.toggle("has-frame", !!loadout.frame);
  }
  const acc = getAccount();
  const tag = document.getElementById("hubAccTag");
  if (tag) {
    tag.textContent = acc.mode === "account" && acc.username ? `@${acc.username}` : tr("Khách");
    tag.classList.toggle("acc-on", acc.mode === "account");
  }
  const wins = document.getElementById("hubWins");
  if (wins) wins.textContent = `${stats.wins} thắng`;
  const bn = document.getElementById("hubBeastName");
  if (bn) bn.textContent = ANIMALS[draft.animal].name;
  const lv = document.getElementById("hubLv");
  if (lv) lv.textContent = `Lv.${getLevelInfo().level}`;
  const cn = document.getElementById("hubCoins");
  if (cn) cn.innerHTML = `${icon("coin", 12)} ${prog.coins}`;
  onHubRefresh?.();
}

export function setPing(ms: number) {
  const e = document.getElementById("pingLbl");
  if (e) { e.hidden = !ms; e.textContent = ms ? `${Math.round(ms)}ms` : "–"; }
}
