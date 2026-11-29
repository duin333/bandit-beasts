import type { FunAward } from "@bb/shared";
import { tr } from "../../i18n/i18n";
import { $, esc } from "../dom";
import { icon } from "../icons";

const cards: Record<FunAward["id"], { title: string; iconName: string; detail: string }> = {
  friendlyHits: { title: "Kẻ Hủy Diệt Đồng Đội", iconName: "warn", detail: "Lần trúng đồng đội" },
  ringOuts: { title: "Vua Bay Khỏi Map", iconName: "exit", detail: "Lần rơi khỏi bản đồ" },
  bombsPassed: { title: "Chuyên Gia Chuyền Bom", iconName: "share", detail: "Lần chuyền bom" },
  bowlingHits: { title: "Cú Strike Bowling", iconName: "target", detail: "Đối thủ trúng Bowling" },
  mimicsOpened: { title: "Nạn Nhân Rương Giả", iconName: "chest", detail: "Rương giả đã mở" },
};

export function renderFunAwards(awards: readonly FunAward[] = []) {
  const panel = $("funAwards");
  const rows = awards.flatMap(({ id, playerName, count }) => {
    const card = cards[id];
    if (!Object.hasOwn(cards, id) || !Number.isSafeInteger(count) || count <= 0) return [];
    return [`<li class="fun-award k-panel" data-award="${id}">
      <b>${icon(card.iconName, 18)} ${esc(tr(card.title))}</b>
      <span data-no-i18n>${esc(playerName)}</span>
      <small><span>${esc(tr(card.detail))}</span> · <strong>${count}</strong></small>
    </li>`];
  }).slice(0, 3);
  panel.querySelector("ul")!.innerHTML = rows.join("");
  panel.classList.toggle("hidden", rows.length === 0);
}
