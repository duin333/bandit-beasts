// Icon = ảnh trắng của Kenney Game Icons, tô màu bằng CSS mask (màu theo chữ). Phím = Kenney Input Prompts.
const ALIAS: Record<string, string> = {
  sliders: "gear", crown: "star", chest: "coin", dice: "question", shirt: "skin", arrow: "next", clock: "info", shuffle: "return", vote: "list",
  link: "share", shield: "lock", bolt: "warn", cards: "list", hourglass: "info", wind: "warn",
};

export function icon(name: string, size = 20): string {
  return `<i class="ic" style="--i:url(/assets/icons/${ALIAS[name] ?? name}.png${name.startsWith("ed-") ? "?v=17" : ""});width:${size}px;height:${size}px"></i>`;
}

/** Biểu tượng kỹ năng thú vẽ riêng cho nút kỹ năng tròn & mô tả chiêu */
const SKILL_SVG: Record<string, string> = {
  slam:    `<path d="M12 3v9m0 0-3.5-3.5M12 12l3.5-3.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 17c2.2-1.8 5-2.5 8-2.5s5.8.7 8 2.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M2.5 20.5c2.8-1.4 6-2 9.5-2s6.7.6 9.5 2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`,
  leap:    `<path d="M4 18c2-7.5 7.5-11 15-11" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M14.5 4.5 19.5 7l-2.5 5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 11.5l3 2.5m2-6 2.5 2.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".8"/>`,
  dash:    `<path d="M3 8h9m-6 4h11m-9 4h8" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M15 6l6 6-6 6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  stealth: `<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M4 20 20 4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  shield:  `<path d="M12 3 5 6v5.5c0 4.6 3 8.1 7 9.5 4-1.4 7-4.9 7-9.5V6l-7-3Z" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" fill="currentColor" fill-opacity=".22"/><path d="M12 7.5v8M8.5 11.5h7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  roar:    `<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7m2.8-9.5a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  heal:    `<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2.5" opacity=".8"/><path d="M12 7v10M7 12h10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`,
};
export function skillIcon(kind: string, size = 32): string {
  return `<svg class="sk-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${SKILL_SVG[kind] ?? SKILL_SVG.leap}</svg>`;
}

/** Hình phím/chuột (key("keyboard_e") → ảnh phím E) */
export const key = (name: string, h = 26) => `<img class="key" src="/assets/keycaps/${name}.png" height="${h}" style="height:${h}px;width:auto" alt="" draggable="false" />`;
export const medal = (n: number, h = 72) => `<img class="medal" src="/assets/medals/medal${n}.png" height="${h}" style="height:${h}px;width:auto" alt="" draggable="false" />`;

/** Gắn icon cho mọi phần tử có data-icon (và data-icon-size). Gọi lại an toàn. */
export function hydrateIcons(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>("[data-icon]").forEach((el) => {
    if (el.querySelector(":scope > i.ic")) return;
    el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon!, Number(el.dataset.iconSize) || 20));
  });
}
