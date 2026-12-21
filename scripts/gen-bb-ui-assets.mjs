// Generates the complete bespoke Bandit Beasts UI asset pack into apps/web/public/assets/bb-ui/
// Single source of truth: 85+ custom rounded duotone SVG icons (game + skills + 20 editor ed-*),
// 9 bespoke Bandit Beasts SVG medals, and manifest.json.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("apps/web/public/assets/bb-ui");
const iconsDir = path.join(root, "icons");
const medalsDir = path.join(root, "medals");
fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(medalsDir, { recursive: true });

const S = `stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"`;
const D = `fill="currentColor" fill-opacity="0.22"`;

/** Complete bespoke icon library (24x24 viewBox, rounded duotone, high contrast on light & dark crystal). */
const ICONS = {
  // ---- Navigation & Core Actions ----
  play: `<path d="M7 5.2c0-1.1 1.2-1.8 2.2-1.2l10 6.8c.8.5.8 1.9 0 2.4l-10 6.8c-1 .6-2.2-.1-2.2-1.2V5.2Z" fill="currentColor"/>`,
  back: `<path d="M15 5l-7 7 7 7" ${S}/>`,
  next: `<path d="M9 5l7 7-7 7" ${S}/>`,
  "arrow-left": `<path d="M19 12H5M11 6l-6 6 6 6" ${S}/>`,
  "arrow-right": `<path d="M5 12h14M13 6l6 6-6 6" ${S}/>`,
  return: `<path d="M9 14l-4-4 4-4" ${S}/><path d="M5 10h10a4 4 0 1 1 0 8h-3" ${S}/>`,
  home: `<path d="M4 11l8-7 8 7v8a2 2 0 0 1-2 2h-4v-6h-4v6H6a2 2 0 0 1-2-2v-8Z" ${D} ${S}/>`,
  exit: `<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 16l5-4-5-4M20 12H9" ${S}/>`,
  x: `<path d="M6 6l12 12M18 6L6 18" ${S}/>`,
  check: `<path d="M4.5 12.5l5 5 10-11" ${S}/>`,
  plus: `<path d="M12 5v14M5 12h14" ${S}/>`,
  search: `<circle cx="11" cy="11" r="6.5" ${D} ${S}/><path d="M16 16l4.5 4.5" ${S}/>`,
  trash: `<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" ${S}/>`,
  share: `<circle cx="18" cy="5.5" r="2.5" ${D} ${S}/><circle cx="6" cy="12" r="2.5" ${D} ${S}/><circle cx="18" cy="18.5" r="2.5" ${D} ${S}/><path d="M8.3 10.8l7.4-4.1M8.3 13.2l7.4 4.1" ${S}/>`,
  link: `<path d="M10 14a4 4 0 0 1 0-5.7l2.5-2.5a4 4 0 0 1 5.7 5.7l-1.5 1.5M14 10a4 4 0 0 1 0 5.7l-2.5 2.5a4 4 0 0 1-5.7-5.7l1.5-1.5" ${S}/>`,
  bars: `<path d="M4 7h16M4 12h16M4 17h16" ${S}/>`,
  list: `<path d="M9 6h11M9 12h11M9 18h11" ${S}/><circle cx="5" cy="6" r="1.2" fill="currentColor"/><circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="5" cy="18" r="1.2" fill="currentColor"/>`,

  // ---- Game Identity, Heist, Economy & Social ----
  coin: `<circle cx="12" cy="12" r="8.5" ${D} ${S}/><circle cx="12" cy="12" r="4.8" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/><path d="M12 8.5v7" ${S}/>`,
  chest: `<rect x="3" y="8" width="18" height="12" rx="3" ${D} ${S}/><path d="M3 12h18" ${S}/><rect x="9.5" y="10" width="5" height="4.5" rx="1.2" fill="currentColor"/>`,
  crown: `<path d="M3.5 18L5.5 8l4.5 4 2-6 2 6 4.5-4 2 10H3.5Z" ${D} ${S}/><path d="M4.5 20.5h15" ${S}/>`,
  trophy: `<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" ${D} ${S}/><path d="M7 6H4.5a2 2 0 0 0 0 4H7M17 6h2.5a2 2 0 0 1 0 4H17M12 14v4M8.5 20h7" ${S}/>`,
  diamond: `<path d="M6.5 4.5h11L21 9.5 12 20 3 9.5l3.5-5Z" ${D} ${S}/><path d="M3.5 9.5h17M12 20L8.5 9.5l3.5-5 3.5 5L12 20Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`,
  star: `<path d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1 6.6 20l1-6.1-4.4-4.3 6.1-.9L12 3.2Z" ${D} ${S}/>`,
  sparkles: `<path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z" ${D} ${S}/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" fill="currentColor"/>`,
  gift: `<rect x="4" y="10" width="16" height="10" rx="2" ${D} ${S}/><path d="M3 7h18v3H3V7ZM12 7v13M12 7c-1.8 0-3.5-1.2-3.5-2.6S9.8 2.5 12 5c2.2-2.5 3.5-2 3.5-.6S13.8 7 12 7Z" ${S}/>`,
  wallet: `<rect x="3" y="6" width="18" height="13" rx="3" ${D} ${S}/><path d="M15.5 11.5h5.5v3h-5.5a1.5 1.5 0 0 1 0-3Z" fill="currentColor"/>`,
  skin: `<path d="M8 4l4 2.5L16 4l4.5 3.5-2 4-2.5-1.2V20H8v-9.7L5.5 11.5l-2-4L8 4Z" ${D} ${S}/>`,
  shirt: `<path d="M8 4l4 2.5L16 4l4.5 3.5-2 4-2.5-1.2V20H8v-9.7L5.5 11.5l-2-4L8 4Z" ${D} ${S}/>`,
  paw: `<circle cx="7.5" cy="8.5" r="2" fill="currentColor"/><circle cx="12" cy="6.5" r="2" fill="currentColor"/><circle cx="16.5" cy="8.5" r="2" fill="currentColor"/><path d="M7.5 15.5c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5c0 2-1.8 3.2-4.5 3.2s-4.5-1.2-4.5-3.2Z" ${D} ${S}/>`,
  heart: `<path d="M12 20s-7.5-4.6-8.5-9.5A4.8 4.8 0 0 1 12 7.2a4.8 4.8 0 0 1 8.5 3.3C19.5 15.4 12 20 12 20Z" ${D} ${S}/>`,

  // ---- Combat, Modes, Arena & Status ----
  fist: `<path d="M7.5 11.5V7.8a1.8 1.8 0 0 1 3.6 0V11m0-3.8a1.8 1.8 0 0 1 3.6 0V11m0-2.8a1.8 1.8 0 0 1 3.6 0v4.8c0 3.6-2.4 6.2-6 6.2h-2c-3 0-5-2.1-5-5.2v-2.2a1.8 1.8 0 0 1 2.2-1.8Z" ${D} ${S}/>`,
  shield: `<path d="M12 3l8 3.5v5.5c0 4.6-3.4 7.7-8 9.2-4.6-1.5-8-4.6-8-9.2V6.5L12 3Z" ${D} ${S}/>`,
  bolt: `<path d="M13 2.5L4.8 13.5h6.7l-1 8 8.7-11h-6.7l.5-8Z" ${D} ${S}/>`,
  target: `<circle cx="12" cy="12" r="8.5" ${D} ${S}/><circle cx="12" cy="12" r="4.5" ${S}/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>`,
  flag: `<path d="M5 21V4M5 4h11l-2.2 4.5L16 13H5" ${D} ${S}/>`,
  map: `<path d="M3.5 6.5L9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20V6.5Z" ${D} ${S}/><path d="M9 4v13.5M15 6.5V20" ${S}/>`,
  dice: `<rect x="4" y="4" width="16" height="16" rx="3.5" ${D} ${S}/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/>`,
  cards: `<rect x="6" y="4" width="12" height="15" rx="2.5" ${D} ${S}/><path d="M4 8.5v9a2.5 2.5 0 0 0 2.5 2.5H14" ${S}/>`,
  vote: `<rect x="4" y="5" width="16" height="14" rx="3" ${D} ${S}/><path d="M8.5 12l2.3 2.3 4.8-4.8" ${S}/>`,
  shuffle: `<path d="M16 4h4v4M4 18l5-5M20 4l-6 6M16 20h4v-4M4 6l16 14" ${S}/>`,
  clock: `<circle cx="12" cy="12" r="8.5" ${D} ${S}/><path d="M12 7.5V12l3.2 2" ${S}/>`,
  hourglass: `<path d="M6.5 3.5h11M6.5 20.5h11M7.5 3.5v3c0 2.5 4.5 3.8 4.5 5.5s-4.5 3-4.5 5.5v3M16.5 3.5v3c0 2.5-4.5 3.8-4.5 5.5s4.5 3 4.5 5.5v3" ${D} ${S}/>`,
  wind: `<path d="M3 9h11.5a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7.5a2 2 0 1 1-2 2" ${S}/>`,
  warn: `<path d="M12 3.5L21 19.5H3L12 3.5Z" ${D} ${S}/><path d="M12 9.5v4.5" ${S}/><circle cx="12" cy="16.8" r="1" fill="currentColor"/>`,
  info: `<circle cx="12" cy="12" r="8.5" ${D} ${S}/><path d="M12 11v5" ${S}/><circle cx="12" cy="8" r="1.1" fill="currentColor"/>`,
  question: `<circle cx="12" cy="12" r="8.5" ${D} ${S}/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.7 2.4c-.8.4-1.2 1-1.2 1.9" ${S}/><circle cx="12" cy="16.8" r="1" fill="currentColor"/>`,
  book: `<path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16H7a2.5 2.5 0 0 0-2.5 2.5v-16Z" ${D} ${S}/><path d="M4.5 18.5A2.5 2.5 0 0 1 7 16h12.5" ${S}/>`,

  // ---- Users, Devices, Audio & Settings ----
  user: `<circle cx="12" cy="8" r="3.8" ${D} ${S}/><path d="M5 20a7 7 0 0 1 14 0" ${S}/>`,
  users: `<circle cx="9.5" cy="8.5" r="3.2" ${D} ${S}/><path d="M3.5 19.5a6 6 0 0 1 12 0M16 6a3 3 0 0 1 0 5.5M20.5 19.5a5 5 0 0 0-3.5-4.7" ${S}/>`,
  bot: `<rect x="4" y="7" width="16" height="12" rx="3.5" ${D} ${S}/><path d="M12 3v4M9 12.5h.01M15 12.5h.01M9.5 16h5" ${S}/>`,
  eye: `<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" ${D} ${S}/><circle cx="12" cy="12" r="3" fill="currentColor"/>`,
  gear: `<circle cx="12" cy="12" r="3.2" ${D} ${S}/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" ${S}/>`,
  sliders: `<path d="M4 7h16M4 12h16M4 17h16" ${S}/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="11" cy="17" r="2" fill="currentColor"/>`,
  wrench: `<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17a2 2 0 1 0 2.8 2.8l4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.6 2.6-2.8-2.8 2.6-2.6Z" ${D} ${S}/>`,
  lock: `<rect x="5" y="10.5" width="14" height="9.5" rx="2.5" ${D} ${S}/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" ${S}/>`,
  unlock: `<rect x="5" y="10.5" width="14" height="9.5" rx="2.5" ${D} ${S}/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.7" ${S}/>`,
  key: `<circle cx="8" cy="12" r="3.8" ${D} ${S}/><path d="M11.8 12H21M18 12v3M15 12v2" ${S}/>`,
  globe: `<circle cx="12" cy="12" r="8.5" ${D} ${S}/><ellipse cx="12" cy="12" rx="3.8" ry="8.5" ${S}/><path d="M3.8 12h16.4" ${S}/>`,
  lang: `<path d="M4 6h9M8.5 4v2M6 6c.5 3.5 2.5 6.5 6 8.5M11 6c-.5 3.5-2.5 6.5-6 8.5M14 19l3-8 3 8M15 16.5h4" ${S}/>`,
  gamepad: `<rect x="3" y="8" width="18" height="10" rx="5" ${D} ${S}/><path d="M7.5 11v4M5.5 13h4" ${S}/><circle cx="15.5" cy="12" r="1" fill="currentColor"/><circle cx="17.8" cy="14" r="1" fill="currentColor"/>`,
  monitor: `<rect x="3" y="4.5" width="18" height="12" rx="2.5" ${D} ${S}/><path d="M8.5 20h7M12 16.5V20" ${S}/>`,
  wifi: `<path d="M4 9.5a11.5 11.5 0 0 1 16 0M7 13a7.2 7.2 0 0 1 10 0M10 16.5a3 3 0 0 1 4 0" ${S}/><circle cx="12" cy="19.5" r="1.2" fill="currentColor"/>`,
  power: `<path d="M12 3.5v8M7.5 6.2a7.5 7.5 0 1 0 9 0" ${S}/>`,
  volume: `<path d="M4.5 9.5v5h3.8l4.7 4V5.5l-4.7 4H4.5Z" ${D} ${S}/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" ${S}/>`,
  mute: `<path d="M4.5 9.5v5h3.8l4.7 4V5.5l-4.7 4H4.5Z" ${D} ${S}/><path d="M16.5 9.5l4.5 5M21 9.5l-4.5 5" ${S}/>`,
  music: `<path d="M9 17.5V6l10-2v11.5" ${S}/><circle cx="6.5" cy="17.5" r="2.5" ${D} ${S}/><circle cx="16.5" cy="15.5" r="2.5" ${D} ${S}/>`,
  mic: `<rect x="9" y="3.5" width="6" height="10" rx="3" ${D} ${S}/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21" ${S}/>`,
  "mic-off": `<rect x="9" y="3.5" width="6" height="10" rx="3" ${D} ${S}/><path d="M6 11.5a6 6 0 0 0 9.6 4.8M12 17.5V21M4 4l16 16" ${S}/>`,

  // ---- 7 Dedicated Beast Skill Icons ----
  "skill-slam": `<path d="M7.5 11V6.5a1.6 1.6 0 0 1 3.2 0V10m0-3.5a1.6 1.6 0 0 1 3.2 0V10m0-2.5a1.6 1.6 0 0 1 3.2 0v4c0 2.5-1.8 4.5-4.5 4.5h-2c-2.2 0-3.6-1.5-3.6-3.8V11Z" ${D} ${S}/><path d="M3.5 19.5c2.5-1.5 14.5-1.5 17 0M6 17l-2.5 2M18 17l2.5 2" ${S}/>`,
  "skill-leap": `<path d="M5 18c2-8 7-12 14-12" ${S}/><path d="M14 3.5l5.5 2.5L17 11.5" ${S}/><circle cx="5.5" cy="18" r="2.2" ${D} ${S}/>`,
  "skill-dash": `<path d="M3 8h8M2 12h11M4 16h7M14 6l7 6-7 6" ${S}/>`,
  "skill-stealth": `<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" ${D} ${S}/><path d="M4 4l16 16" ${S}/>`,
  "skill-shield": `<path d="M12 3l8 3.5v5.5c0 4.6-3.4 7.7-8 9.2-4.6-1.5-8-4.6-8-9.2V6.5L12 3Z" ${D} ${S}/><path d="M12 7v8M8.5 11h7" ${S}/>`,
  "skill-roar": `<path d="M4 10v4h3.5l4.5 4V6L7.5 10H4Z" ${D} ${S}/><path d="M15.5 8.5a4.8 4.8 0 0 1 0 7M18.5 5.5a8.5 8.5 0 0 1 0 13" ${S}/>`,
  "skill-heal": `<rect x="4" y="4" width="16" height="16" rx="4.5" ${D} ${S}/><path d="M12 8v8M8 12h8" ${S}/>`,

  // ---- 20 Dedicated Editor Icons (ed-*) ----
  "ed-check": `<path d="M5 12.5l4.5 4.5 9.5-10" ${S}/>`,
  "ed-copy": `<rect x="8.5" y="8.5" width="11" height="11" rx="2" ${D} ${S}/><path d="M5.5 15.5H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8.5a2 2 0 0 1 2 2v.5" ${S}/>`,
  "ed-cursor": `<path d="M5 4l6.5 16 2.5-6 6-2.5L5 4Z" ${D} ${S}/>`,
  "ed-download": `<path d="M12 4v11M7.5 11.5L12 16l4.5-4.5M4 19.5h16" ${S}/>`,
  "ed-film": `<rect x="3" y="5" width="18" height="14" rx="2.5" ${D} ${S}/><path d="M7 5v14M17 5v14M3 9.5h4M17 9.5h4M3 14.5h4M17 14.5h4" ${S}/>`,
  "ed-flipx": `<path d="M12 4v16M4 16l5-4-5-4v8ZM20 16l-5-4 5-4v8Z" ${D} ${S}/>`,
  "ed-flipy": `<path d="M4 12h16M8 4l4 5 4-5H8ZM8 20l4-5 4 5H8Z" ${D} ${S}/>`,
  "ed-flipz": `<path d="M5 19L19 5M6 7h4v4M18 17h-4v-4" ${S}/>`,
  "ed-grid": `<rect x="4" y="4" width="16" height="16" rx="2" ${D} ${S}/><path d="M4 9.5h16M4 14.5h16M9.5 4v16M14.5 4v16" ${S}/>`,
  "ed-local": `<path d="M12 4v8l7 4M12 12l-7 4" ${S}/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>`,
  "ed-mirror": `<path d="M12 3v18M4 17l5-10v10H4ZM20 17l-5-10v10h5Z" ${D} ${S}/>`,
  "ed-move": `<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" ${S}/>`,
  "ed-redo": `<path d="M15 7l4 4-4 4M19 11H9a4 4 0 1 0 0 8h3" ${S}/>`,
  "ed-save": `<path d="M5 4h11l3 3v13H5V4Z" ${D} ${S}/><path d="M8 4v5h7V4M8 20v-6h8v6" ${S}/>`,
  "ed-scale": `<rect x="4" y="10" width="10" height="10" rx="2" ${D} ${S}/><path d="M14 4h6v6M20 4l-7 7" ${S}/>`,
  "ed-smaller": `<path d="M4 14h6v6M20 10h-6V4M10 14l-6 6M14 10l6-6" ${S}/>`,
  "ed-under": `<path d="M4 8l8-4 8 4-8 4-8-4Z" ${D} ${S}/><path d="M4 13l8 4 8-4M12 17v4" ${S}/>`,
  "ed-undo": `<path d="M9 7L5 11l4 4M5 11h10a4 4 0 1 1 0 8h-3" ${S}/>`,
  "ed-wire": `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z" ${S}/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" ${S}/>`,
  "ed-zoom": `<circle cx="11" cy="11" r="6.5" ${D} ${S}/><path d="M11 8v6M8 11h6M16 16l4.5 4.5" ${S}/>`,
};

const symbols = Object.entries(ICONS)
  .map(([id, body]) => `  <symbol id="bb-ic-${id}" viewBox="0 0 24 24" fill="none">${body}</symbol>`)
  .join("\n");

const spriteSvg = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols}\n</svg>\n`;
fs.writeFileSync(path.join(iconsDir, "bb-icons.svg"), spriteSvg, "utf8");

// ---- 9 Bespoke Bandit Beasts Medals (Frosted Crystal + Metallic Sheen) ----
const MEDALS = [
  { n: 1, name: "Bronze Paw", c1: "#FDBA74", c2: "#B45309", rib: "#EA580C", glyph: "paw" },
  { n: 2, name: "Silver Paw", c1: "#F1F5F9", c2: "#64748B", rib: "#0284C7", glyph: "paw" },
  { n: 3, name: "Gold Paw", c1: "#FEF08A", c2: "#D97706", rib: "#E11D48", glyph: "paw" },
  { n: 4, name: "Emerald Vault", c1: "#6EE7B7", c2: "#047857", rib: "#059669", glyph: "chest" },
  { n: 5, name: "Sapphire Crown", c1: "#7DD3FC", c2: "#0369A1", rib: "#2563EB", glyph: "crown" },
  { n: 6, name: "Ruby Brawler", c1: "#FDA4AF", c2: "#BE123C", rib: "#E11D48", glyph: "fist" },
  { n: 7, name: "Amethyst Star", c1: "#D8B4FE", c2: "#7E22CE", rib: "#9333EA", glyph: "star" },
  { n: 8, name: "Diamond Heist", c1: "#A5F3FC", c2: "#0891B2", rib: "#6366F1", glyph: "diamond" },
  { n: 9, name: "Grand Champion", c1: "#FEF08A", c2: "#B45309", rib: "#7C3AED", glyph: "trophy" },
];

for (const m of MEDALS) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none">
  <defs>
    <linearGradient id="g${m.n}" x1="16" y1="16" x2="80" y2="80" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${m.c1}"/>
      <stop offset="100%" stop-color="${m.c2}"/>
    </linearGradient>
    <linearGradient id="shine${m.n}" x1="20" y1="18" x2="72" y2="70" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
      <stop offset="48%" stop-color="#ffffff" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path d="M30 56L20 88l14-7 8 9 6-30Z" fill="${m.rib}" opacity="0.9"/>
  <path d="M66 56l10 32-14-7-8 9-6-30Z" fill="${m.rib}"/>
  <circle cx="48" cy="44" r="30" fill="url(#g${m.n})" stroke="#ffffff" stroke-width="3.5"/>
  <circle cx="48" cy="44" r="23" fill="rgba(15,23,42,0.16)" stroke="rgba(255,255,255,0.55)" stroke-width="1.5"/>
  <circle cx="48" cy="44" r="28" fill="url(#shine${m.n})"/>
  <g transform="translate(32 28) scale(1.333)" color="#ffffff">${ICONS[m.glyph]}</g>
</svg>\n`;
  fs.writeFileSync(path.join(medalsDir, `medal${m.n}.svg`), svg, "utf8");
}

const manifest = {
  version: 1,
  theme: "frosted-crystal-glass",
  sprite: "/assets/bb-ui/icons/bb-icons.svg",
  icons: Object.keys(ICONS).sort(),
  medals: MEDALS.map((m) => ({ id: `medal${m.n}`, name: m.name, src: `/assets/bb-ui/medals/medal${m.n}.svg` })),
};
fs.writeFileSync(path.join(root, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`Generated ${Object.keys(ICONS).length} icons, ${MEDALS.length} medals, and manifest.json in ${root}`);
