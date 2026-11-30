// node --import tsx scripts/audit-ui-browser.mts <checkout> <web-build> <output> [--creator-only]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { connectCdp, findChrome, launchChrome, removeDirRobust, startStaticServer } from "./render-map-thumbs.mjs";

const [, , checkout, build, output, mode] = process.argv;
if (!checkout || !build || !output) throw new Error("Provide the checkout, web build and report directory");
const { spawnIsolatedServer, WsClient } = await import(pathToFileURL(path.resolve(checkout, "apps/server/test/e2e/harness.ts")).href);
const dest = path.resolve(output);
const hasCreator = fs.existsSync(path.join(build, "ui-audit-creator.html"));
const creatorOnly = mode === "--creator-only";
if (creatorOnly && !hasCreator) throw new Error("CreatorPanel audit fixture must be built first");
fs.mkdirSync(dest, { recursive: true });
const web = await startStaticServer(path.resolve(build));
const server = await spawnIsolatedServer({ NO_START_AUG: "1", SPECTATOR_DELAY_SEC: "0", PUBLIC_URL: `http://127.0.0.1:${web.port}` });
const profiles = [
  { id: "desktop-vi", lang: "vi", width: 1440, height: 900, mobile: false },
  { id: "desktop-en", lang: "en", width: 1440, height: 900, mobile: false },
  { id: "landscape-vi", lang: "vi", width: 844, height: 390, mobile: true },
  { id: "landscape-en", lang: "en", width: 844, height: 390, mobile: true },
];

async function reviewContrast() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const colors = new Map<string, number[]>();
  const rgb = (style: string) => {
    let v = colors.get(style);
    if (!v) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = style;
      ctx.fillRect(0, 0, 1, 1);
      const bytes = ctx.getImageData(0, 0, 1, 1).data;
      v = [bytes[0], bytes[1], bytes[2], bytes[3] / 255];
      colors.set(style, v);
    }
    return v;
  };
  const over = (top: number[], bottom: number[]) => [
    ...[0, 1, 2].map(i => top[i] * top[3] + bottom[i] * (1 - top[3])), 1,
  ];
  const light = (c: number[]) => c.slice(0, 3).map(i => (i /= 255) <= 0.04045 ? i / 12.92 : ((i + 0.055) / 1.055) ** 2.4)
    .reduce((sum, i, n) => sum + i * [0.2126, 0.7152, 0.0722][n], 0);
  const frameColors = new Map<string, number[][] | null>();
  async function kenneyFill(css: CSSStyleDeclaration) {
    const url = css.borderImageSource.match(/^url\("([^"]+\/assets\/ui\/[^"/]+\.png)"\)$/)?.[1];
    const slice = css.borderImageSlice.replace("fill", "").trim().split(/\s+/);
    if (!url || slice.some(s => !/^\d+$/.test(s))) return null;
    const key = url + ":" + slice.join(" ");
    if (frameColors.has(key)) return frameColors.get(key)!;
    const [top, right = top, bottom = top, left = right] = slice.map(Number);
    const img = new Image();
    img.src = url;
    let result: number[][] | null = null;
    try {
      await img.decode();
      const width = img.naturalWidth - left - right, height = img.naturalHeight - top - bottom;
      if (width > 0 && height > 0) {
        const pixelCanvas = document.createElement("canvas");
        pixelCanvas.width = width; pixelCanvas.height = height;
        const pixels = pixelCanvas.getContext("2d")!;
        pixels.drawImage(img, left, top, width, height, 0, 0, width, height);
        const data = pixels.getImageData(0, 0, width, height).data;
        const colors = new Map<number, number[]>();
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] !== 255) break;
          const color = data[i] * 65536 + data[i + 1] * 256 + data[i + 2];
          colors.set(color, [data[i], data[i + 1], data[i + 2], 1]);
          if (i === data.length - 4) result = [...colors.values()];
        }
      }
    } catch { /* Unreadable background stays in the manual-review list. */ }
    frameColors.set(key, result);
    return result;
  }
  const findings: object[] = [];
  const textured: object[] = [];
  const visibleText: string[] = [];
  let measured = 0, frames = 0;
  const modal = document.querySelector("dialog[open]");
  const textNodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const candidates: { element: HTMLElement; label: string; placeholder?: boolean }[] = [];
  while (textNodes.nextNode()) {
    const node = textNodes.currentNode;
    const label = node.textContent?.trim();
    const element = node.parentElement;
    if (element && label) candidates.push({ element, label });
  }
  for (const el of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:placeholder-shown, textarea:placeholder-shown")) {
    if (el.placeholder) candidates.push({ element: el, label: el.placeholder, placeholder: true });
  }
  for (const { element, label, placeholder } of candidates) {
    if (!/[\p{L}\p{N}]/u.test(label) || element.closest("script,style,[aria-hidden=true],svg") ||
        (modal && !modal.contains(element))) continue;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    if (!rect.width || !rect.height || style.visibility !== "visible" || rect.right < 0 || rect.bottom < 0 ||
        rect.top > innerHeight || rect.left > innerWidth || element.closest(":disabled")) continue;
    let opacity = 1;
    let unknownBackground = false;
    const layers: number[][] = [];
    let frame: number[][] | null = null;
    for (let parent: HTMLElement | null = element; parent; parent = parent.parentElement) {
      const css = getComputedStyle(parent);
      opacity *= Number(css.opacity);
      if (css.borderImageSource !== "none" && css.borderImageSlice.includes("fill")) {
        frame = await kenneyFill(css);
        unknownBackground = !frame;
        break;
      }
      if (css.backgroundImage !== "none") {
        unknownBackground = true;
        break;
      }
      const bg = rgb(css.backgroundColor);
      if (bg[3]) layers.push(bg);
      if (bg[3] === 1) break;
    }
    if (opacity === 0) continue;
    visibleText.push(label);
    const elementSelector = element.id ? `#${element.id}` : `${element.localName}${Array.from(element.classList).map(c => "." + c).join("")}`;
    const selector = placeholder ? elementSelector + "::placeholder" : elementSelector;
    if (unknownBackground || (!frame && (!layers.length || layers.at(-1)?.[3] !== 1))) {
      textured.push({ selector, text: label.slice(0, 130) });
      continue;
    }
    const textStyle = placeholder ? getComputedStyle(element, "::placeholder") : style;
    const ink = rgb(textStyle.color).slice();
    ink[3] *= opacity * (placeholder ? Number(textStyle.opacity) : 1);
    const backgrounds = frame ?? [layers.pop()!];
    const foregroundLayers = layers.reverse();
    let ratio = Infinity, background: number[] = [];
    for (const fill of backgrounds) {
      const base = foregroundLayers.reduce((value, layer) => over(layer, value), fill);
      const a = light(over(ink, base)), b = light(base);
      const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (contrast < ratio) { ratio = contrast; background = base; }
    }
    measured++;
    if (frame) frames++;
    const min = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.67 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < min) findings.push({ selector, text: label.slice(0, 130), ratio: Number(ratio.toFixed(3)), minimum: min, color: style.color, background, surface: frame ? "9-slice center" : "solid" });
  }
  return { lang: document.documentElement.lang, width: innerWidth, height: innerHeight, measured, frames, findings, textured, visibleText };
}

const reportPath = path.join(dest, "report.json");
const report: Record<string, Record<string, unknown>> = creatorOnly && fs.existsSync(reportPath) ?
  JSON.parse(fs.readFileSync(reportPath, "utf8")) : {};
try {
  for (const profile of profiles) {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), "bb-ui-audit-"));
    let chrome, cdp, companionHost;
    const states: Record<string, unknown> = report[profile.id] ?? {};
    report[profile.id] = states;
    try {
      chrome = await launchChrome(findChrome(), temp, { hardware: true });
      cdp = await connectCdp(chrome.debugPort);
      await cdp.send("Page.enable");
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: profile.width, height: profile.height, deviceScaleFactor: 1, mobile: profile.mobile });
      await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: profile.mobile });
      await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: `
        localStorage.setItem("bb.lang", ${JSON.stringify(profile.lang)});
        window.__auditMessages = [];
        window.WebSocket=class extends WebSocket {
          constructor(){super(${JSON.stringify(server.wsUrl)});window.__auditSocket=this;
            this.addEventListener("message",e=>{if(typeof e.data==="string")window.__auditMessages.push(JSON.parse(e.data));});}
        };
      ` });
      const until = async (condition: string, timeout = 10000) => {
        const end = Date.now() + timeout;
        while (Date.now() < end) {
          if (await cdp!.evalJs(condition).catch(() => false)) return;
          await delay(75);
        }
        throw new Error(`Timed out: ${condition}`);
      };
      const url = (route: string) => `http://127.0.0.1:${web.port}${route}`;
      const nav = async (route: string) => {
        await cdp!.send("Page.navigate", { url: url(route) });
      };
      const click = async (selector: string) => {
        const result = await cdp!.evalJs(`(() => {const e=document.querySelector(${JSON.stringify(selector)});if(!e)return false; e.click();return true;})()`);
        if (!result) throw new Error(`Missing ${selector}`);
      };
      const capture = async (name: string, perform: () => Promise<unknown>) => {
        try {
          await perform();
          await delay(180);
          const results = await cdp!.evalJs(`(() => { const __name = value => value; return (${reviewContrast.toString()})(); })()`);
          const shot = await cdp!.send("Page.captureScreenshot", { format: "jpeg", quality: 72 });
          const screenshot = `${profile.id}-${name}.jpg`;
          fs.writeFileSync(path.join(dest, screenshot), Buffer.from(shot.data, "base64"));
          states[name] = { screenshot, ...results };
        } catch (err) { states[name] = { error: String(err) }; }
      };
      const visit = async (screen: string, selector = `[data-go="${screen}"]`) => {
        await click(selector);
        await until(`!!document.querySelector("#${screen}:not(.hidden)")`);
      };
      const captureCreator = () => capture("creator", async () => {
        await nav("/ui-audit-creator.html");
        await until("!!document.querySelector('#creator-panel[open] [data-creator-dashboard]:not([hidden])')");
      });
      const captureCreatorControls = () => capture("creator-controls", async () => {
        await cdp!.evalJs(`document.querySelector(".cp-policy").scrollIntoView({ block: "start" })`);
      });
      if (creatorOnly) { await captureCreator(); await captureCreatorControls(); continue; }
      await nav("/");
      await capture("home", () => until("document.body.classList.contains('ready') && !!document.querySelector('#title:not(.hidden)') && (document.querySelector('#loadbar')?.classList.contains('done') || !document.querySelector('#loadbar'))", 45000));
      if (hasCreator) {
        await capture("install-banner", async () => {
          await cdp!.evalJs('window.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true }))');
          const expected = profile.lang === "en" ? "Install Bandit Beasts as a full-screen app!" : "Cài Bandit Beasts làm ứng dụng toàn màn hình!";
          await until(`document.querySelector("#pwaBanner:not(.hidden) span")?.textContent === ${JSON.stringify(expected)}`);
        });
        await click("#pwaBanner .pwa-x").catch(() => {});
      }
      await capture("play-wizard", () => visit("play", "#title [data-quick]"));
      await click(".screen:not(.hidden) [data-back]").catch(() => {});
      if (hasCreator) {
        await capture("language-switch", async () => {
          const other = profile.lang === "vi" ? "en" : "vi";
          for (const next of [other, profile.lang]) {
            await click("#langBtn");
            await click(`#langMenu [data-lang="${next}"]`);
            await until(`document.documentElement.lang === ${JSON.stringify(next)}`);
            await visit("play", "#title [data-quick]");
            const expected = next === "en" ? "Step 1/2 · Choose Game Mode" : "Bước 1/2 · Chọn chế độ chơi";
            await until(`document.querySelector("#stepTitle").textContent === ${JSON.stringify(expected)}`);
            await click(".screen:not(.hidden) [data-back]");
          }
        });
      }
      for (const [name, screen] of [["rooms", "find"], ["shop", "shopScr"], ["inventory", "invScr"], ["market", "marketScr"], ["settings", "settings"], ["profile", "profileScr"], ["challenges", "chalScr"]]) {
        await capture(name, () => visit(screen));
        if (name === "market") {
          if (hasCreator) {
            const listings = async () => {
              await cdp!.evalJs(`(() => {
                const now = Date.now();
                const listing = { listingId: "audit-fixed", sellerWallet: "audit-seller", sellerName: "Audit Shop", itemId: "coin",
                  rarity: "common", kind: "fixed", priceLamports: 10000000, minFloorLamports: 5000000, highestBidLamports: 0,
                  bidCount: 0, endsAt: null, serialNo: 3, lastSale: 9000000, createdAt: now };
                const offers = [{ offerId: "audit-offer", itemId: "coin", buyerWallet: "audit-buyer", buyerName: "Audit Buyer",
                  priceLamports: 8000000, expiresAt: now + 3600000, status: "active", createdAt: now }];
                const auction = { ...listing, listingId: "audit-auction", kind: "auction", expiresAt: null,
                  endsAt: now + 3600000, highestBidLamports: 11000000, bidCount: 2 };
                for (const data of [{ t: "marketState", listings: [listing, auction] }, { t: "marketOffers", offers }]) {
                  window.__auditSocket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(data) }));
                }
              })()`);
            };
            await capture("market-listing", async () => { await listings(); await until("!!document.querySelector('[data-mbuy]')"); });
            await capture("market-auction", async () => {
              await click('[data-mtab="auction"]'); await listings();
              await until("!!document.querySelector('[data-mbid]')");
            });
            await click('[data-mtab="fixed"]');
          }
          await capture("market-history", async () => {
            await cdp!.evalJs(`(() => {
              const trade = { priceLamports: 10000000, settledAt: Date.now(), kind: "fixed", serialNo: 3, txSig: "fixture" };
              const payload = { t: "marketHistory", itemId: "audit-fixture", floorPrice: 12000000, lastSale: 10000000, history: [trade, {...trade, priceLamports: 12000000}] };
              window.__auditSocket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(payload) }));
            })()`);
            await until("!!document.querySelector('.mkt-hist tbody tr')");
          });
          await click("[data-mhist-close]").catch(() => {});
          await capture("market-offers", () => click('[data-mtab="offers"]'));
        }
        await click(".screen:not(.hidden) [data-back]").catch(() => {});
      }
      await capture("lobby", async () => {
        await cdp!.evalJs(`window.__auditSocket.send(JSON.stringify({t:"create",name:"UI audit",animal:"bear",mode:"duo",bots:true,map:"foam_range"}))`);
        await until("!!document.querySelector('#lobby:not(.hidden)')");
      });
      await capture("stream", async () => { await click("#creator-open"); await until("!!document.querySelector('dialog[open]')"); });
      await cdp!.evalJs("document.querySelector('dialog[open]')?.close()");
      await capture("hud", async () => {
        await cdp!.evalJs(`window.__auditSocket.send(JSON.stringify({t:"start"}))`);
        await until("window.__gs?.latest?.players?.length > 0 && !!document.querySelector('#hud:not(.hidden)')");
      });
      await capture("remote", async () => { await nav("/remote.html"); await until("!!document.querySelector('#remote-root')"); });
      await capture("overlay", async () => { await nav("/overlay.html"); await until("!!document.querySelector('#ov')"); });
      if (hasCreator) {
        let roomCode: string | null = null, overlayKey: string | null = null;
        await capture("remote-match", async () => {
          companionHost = await WsClient.connect(server.wsUrl);
          await companionHost.waitForMsg("welcome");
          companionHost.sendRaw({ t: "create", name: "Audit Host", animal: "bear", bots: true });
          roomCode = String((await companionHost.waitForMsg("lobby")).code);
          companionHost.sendRaw({ t: "hostCmd", cmd: "overlayLink" });
          overlayKey = String((await companionHost.waitForMsg("overlayKey")).key);
          companionHost.sendRaw({ t: "start" });
          await companionHost.waitForMsg("start");
          await nav(`/remote.html?code=${encodeURIComponent(roomCode)}`);
          await until(`window.__auditMessages.some(m => m.t === "start") && !document.querySelector("#remote-boost").disabled`);
          await click('[data-cheer="0"]');
          await until(`Number(document.querySelector("#remote-fan").textContent) > 120`);
          const expected = profile.lang === "en" ? "Joined room" : "Đã vào phòng";
          await until(`document.querySelector("#remote-state").textContent.startsWith(${JSON.stringify(expected)})`);
        });
        await capture("remote-controls", async () => {
          await cdp!.evalJs(`document.querySelector("#remote-teams").scrollIntoView({ block: "center" })`);
          await until(`document.querySelector("#remote-teams").getBoundingClientRect().top < innerHeight`);
        });
        await capture("overlay-match", async () => {
          if (!roomCode || !overlayKey) throw new Error("The local companion room was not created");
          await nav(`/overlay.html?code=${encodeURIComponent(roomCode)}&key=${encodeURIComponent(overlayKey)}`);
          await until(`window.__auditMessages.some(m => m.t === "hype") && document.querySelector("#remote-qr")?.complete`);
        });
        await captureCreator();
        await captureCreatorControls();
      }
      console.log(profile.id, Object.keys(states).length, "screens");
    } finally {
      cdp?.ws.close();
      chrome?.proc.kill();
      await companionHost?.close();
      if (path.dirname(path.resolve(temp)) === path.resolve(os.tmpdir())) await removeDirRobust(temp);
      fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    }
  }
} finally {
  await server.close();
  await new Promise<void>(resolve => web.server.close(() => resolve()));
}
