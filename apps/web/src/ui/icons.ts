// Icon = ảnh trắng của Kenney Game Icons, tô màu bằng CSS mask (màu theo chữ). Phím = Kenney Input Prompts.
const ALIAS: Record<string, string> = {
  sliders: "gear", crown: "star", chest: "coin", dice: "question", shirt: "skin", arrow: "next", clock: "info", shuffle: "return", vote: "list",
  link: "share", shield: "lock", bolt: "warn", cards: "list", hourglass: "info", wind: "warn",
};

export function icon(name: string, size = 20): string {
  return `<i class="ic" aria-hidden="true" style="--i:url(/assets/icons/${ALIAS[name] ?? name}.png${name.startsWith("ed-") ? "?v=17" : ""});width:${size}px;height:${size}px"></i>`;
}

const SKILL_ICONS: Record<string, string> = {
  slam: "fist", leap: "next", dash: "play", stealth: "eye", shield: "lock", roar: "volume", heal: "plus",
};
export function skillIcon(kind: string, size = 32): string {
  return icon(SKILL_ICONS[kind] ?? "power", size);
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
