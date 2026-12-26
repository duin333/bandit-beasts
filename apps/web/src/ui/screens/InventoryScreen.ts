import { tr } from "../../i18n/i18n";
import { wheelRewards } from "./wheel-rewards";
import {
  AUCTION_DURATIONS_SEC,
  CATEGORY_LABEL,
  FX,
  FX_SLOTS,
  CRATE_BY_ID,
  ITEM_BY_ID,
  ITEMS_BY_CRATE,
  LUCKY_WHEEL_SLOTS,
  RARITY_META,
  RARITY_ORDER,
  SOLANA_CRATES,
  SOLANA_ITEMS,
  SOLANA_KEYS,
  formatSol,
  type InvItemView,
  type WheelSlot,
  type LootRarity,
  type SolanaItemDef,
} from "@bb/shared";
import { hydrateLootThumbs } from "../../engine/loot-thumbs";
import { sfx } from "../../engine/audio";
import { $, esc } from "../dom";
import { icon } from "../icons";
import { loadout } from "../../state/loadout";
import { FX_SLOT_INFO } from "../components/FxSlots";
import { stepperHtml, wireStepper } from "../components/Stepper";

export interface InvData {
  crates: Record<string, number>;
  keys: Record<LootRarity, number>;
  spinTickets: number;
  items: InvItemView[];
}

export interface InvActions {
  getWallet: () => string | null;
  getCluster: () => string;
  onRefresh: () => void;
  onBuyKey: (rarity: LootRarity) => void;
  onOpenCrate: (crateId: string) => void;
  onSpinWheel: () => void;
  onEquip: (instanceId: string | null) => void;
  onMint: (instanceId: string) => void;
  onCreateListing: (instanceId: string, kind: "fixed" | "auction", priceLamports: number, durationSec?: number) => void;
  onGoMarket: () => void;
  onGoFx: () => void;
}

let invData: InvData = {
  crates: {},
  keys: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 },
  spinTickets: 0,
  items: [],
};
export type InventoryTab = "crates" | "keys" | "items" | "wheel" | "fx";
let invTab: InventoryTab = "crates";
let itemCrateFilter: string = "all";
let itemView: "owned" | "catalog" = "owned";
let actions: InvActions | null = null;
let wheelSpinning = false;
let wheelDeg = 0;

const itemImgHtml = (def: SolanaItemDef) =>
  def.img
    ? `<img src="${def.img}" alt="${esc(def.name)}" draggable="false" />`
    : `<img data-glb="${def.glb}" alt="${esc(def.name)}" draggable="false" />`;

const padSerial = (n: number) => String(n).padStart(3, "0");
const ORIGIN_LABEL: Record<string, string> = {
  crate: "Mở rương",
  wheel: "Vòng quay",
  stream_drop: "Stream Drop",
  admin: "Admin",
  market: "Chợ P2P",
  auction: "Đấu giá",
};

export function provenanceHtml(p: {
  serialNo?: number | null;
  maxSupply?: number | null;
  seasonId?: string;
  origin?: string;
  streamerTag?: string | null;
}): string {
  const serial = p.serialNo != null
    ? `Serial #${padSerial(p.serialNo)}${p.maxSupply != null ? `/${p.maxSupply}` : ""} · ${esc(p.seasonId ?? "S1")}`
    : "";
  const org = p.origin ? (ORIGIN_LABEL[p.origin] ?? esc(p.origin)) : "";
  const tag = p.streamerTag ? ` · @${esc(p.streamerTag)}` : "";
  if (!serial && !org) return "";
  return `<div class="inv-prov">${serial ? `<span class="inv-serial">${serial}</span>` : ""}${org ? `<small class="inv-origin${p.origin === "stream_drop" ? " stream" : ""}">${org}${tag}</small>` : ""}</div>`;
}

export function initInventory(a: InvActions) {
  actions = a;
}

export function setInventoryData(d: InvData) {
  invData = d;
  document.dispatchEvent(new CustomEvent('bb:inventory'));
  // Không vẽ lại #invBody khi vòng quay đang chạy — tránh phá hủy CSS transition khiến vòng nhảy thẳng tới ô trúng
  if (wheelSpinning && invTab === "wheel") return;
  if (!$("invScr")?.classList.contains("hidden")) renderInventory();
}

export function cancelWheelSpin() {
  wheelSpinning = false;
  const btn = document.getElementById("btnSpinWheel");
  if (btn && invData.spinTickets > 0) btn.removeAttribute("disabled");
}

export function getInventoryData() {
  return invData;
}

export function setInvTab(t: InventoryTab) {
  invTab = t;
  renderInventory();
}

const SLOT_ICON: Record<string, string> = { coins: "coin", key: "key", crate: "chest", item: "diamond" };

function wheelPrize(s: WheelSlot) {
  if (s.kind === "item") return itemImgHtml(ITEM_BY_ID[s.refId]);
  const glb = s.kind === "crate" ? CRATE_BY_ID[s.refId]?.glb
    : s.kind === "key" ? SOLANA_KEYS[s.refId as LootRarity]?.glb : undefined;
  return glb ? `<img data-glb="${glb}" alt="${esc(tr(s.label))}" draggable="false" />`
    : `<span class="wheel-coin-ic">${icon("coin", 14)}<b>${s.qty}</b></span>`;
}

function wheelLegend() {
  return `<aside class="wheel-legend">
    <header><b>${tr("Phần thưởng nổi bật")}</b><span>${tr("Tỷ lệ gốc")} · ${LUCKY_WHEEL_SLOTS.length} ${tr("ô thưởng")}</span></header>
    <ul>${wheelRewards(LUCKY_WHEEL_SLOTS).map(({ rarity, prizes, percent }) => `
      <li class="rar-${rarity}" style="--rarity:${RARITY_META[rarity].color}">
        <div class="wheel-art" aria-hidden="true">${wheelPrize(prizes[0])}</div>
        <div><b>${prizes.map(s => esc(tr(s.label))).join(" · ")}</b>
          <small class="rar-tag">${tr(RARITY_META[rarity].name)}</small></div>
        <strong>${percent}%</strong>
      </li>`).join("")}</ul>
    <footer>${icon("star", 12)}${tr("Dùng 1 Vé quay / lượt · Nhận Vé khi mở Rương kho báu")}</footer>
  </aside>`;
}

// The inventory sorts owned crates first. Only describe the rows still below the viewport.
function watchCrateRows(host: HTMLElement) {
  const grid = host.querySelector<HTMLElement>(".inv-crates")!;
  const hint = host.querySelector<HTMLElement>(".inv-scroll-hint")!;
  const cards = Array.from(grid.children) as HTMLElement[];
  const update = () => {
    const bottom = grid.getBoundingClientRect().bottom;
    const below = cards.filter(card => card.getBoundingClientRect().bottom > bottom + 1);
    const labels = below.map(card => card.querySelector(below.length <= 2 ? ".inv-name" : ".rar-tag")!.textContent);
    const text = below.length ? `${tr("Cuộn xuống xem thêm")} ${below.length} ${tr("Rương")} (${[...new Set(labels)].join(" · ")})` : tr("Cuộn lên");
    if (hint.textContent !== text) hint.textContent = text;
  };
  const observer = new ResizeObserver(update);
  observer.observe(grid);
  grid.onscroll = update;
  update();
  return () => observer.disconnect();
}

let stopWatchingRows: (() => void) | undefined;
export function renderInventory() {
  const host = $("invBody");
  if (!host) return;
  stopWatchingRows?.();
  stopWatchingRows = undefined;
  host.dataset.tab = invTab;
  $("invTabs")?.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.classList.toggle("on", b.dataset.itab === invTab));
  const totalCrates = Object.values(invData.crates).reduce((s, n) => s + n, 0);
  const totalKeys = Object.values(invData.keys).reduce((s, n) => s + n, 0);
  const summary = $("invSummary");
  if (summary) {
    summary.innerHTML = `<span class="pill">${icon("chest", 14)} <b>${totalCrates}</b> <span>${tr("Rương")}</span></span>
      <span class="pill">${icon("key", 14)} <b>${totalKeys}</b> <span>${tr("Chìa")}</span></span>
      <span class="pill">${icon("diamond", 14)} <b>${invData.items.length}</b> <span>${tr("Vật phẩm")}</span></span>
      <span class="pill ok">${icon("star", 14)} <b>${invData.spinTickets}</b> <span>${tr("Vé quay")}</span></span>`;
  }

  if (invTab === "fx") {
    host.innerHTML = `<div class="inv-grid">${FX_SLOTS.map(slot => {
      const meta = FX_SLOT_INFO[slot], id = loadout.fxSlots[slot];
      return `<div class="inv-card">${icon(meta.icon, 22)} <b>${tr(meta.label)}</b>
        <span class="small">${id ? tr(FX[id].name) : tr("Không hiệu ứng")}</span>
      </div>`;
    }).join("")}</div><button type="button" data-fx-shop>${icon("shirt", 16)} ${tr("Đổi hiệu ứng")}</button>`;
    host.querySelector<HTMLButtonElement>("[data-fx-shop]")!.onclick = () => actions?.onGoFx();
    return;
  }
  if (invTab === "crates") {
    const ownedIds = SOLANA_CRATES.filter((c) => (invData.crates[c.id] ?? 0) > 0);
    const allList = ownedIds.length ? [...ownedIds, ...SOLANA_CRATES.filter((c) => !(invData.crates[c.id] ?? 0))] : [...SOLANA_CRATES];
    host.innerHTML = `
      <div class="inv-grid inv-crates">${allList.map((c) => {
        const qty = invData.crates[c.id] ?? 0;
        const kqty = invData.keys[c.rarity] ?? 0;
        const rm = RARITY_META[c.rarity];
        return `<div class="inv-card rar-${c.rarity} ${qty > 0 ? "has" : "empty"}">
          <div class="inv-card-top"><span class="rar-tag" style="--rarity:${rm.color}">${tr(rm.name)}</span><b class="inv-qty">×${qty}</b></div>
          <div class="inv-thumb"><img data-glb="${c.glb}" alt="${esc(c.name)}" draggable="false" /></div>
          <b class="inv-name">${esc(tr(c.name))}</b>
          <div class="inv-meta">${tr(rm.name)}: ${kqty} · ${Math.round(c.spinChance * 100)}%</div>
          <div class="inv-act-row">
            <button type="button" data-inspect-crate="${c.id}">${icon("eye", 13)} ${tr("15 món")}</button>
            ${qty > 0 && kqty > 0
              ? `<button type="button" class="ok" data-open-crate="${c.id}">${icon("unlock", 14)} ${tr("Mở")}</button>`
              : qty > 0
                ? `<button type="button" class="primary" data-buy-key="${c.rarity}">${icon("key", 14)} ${formatSol(SOLANA_KEYS[c.rarity].lamports)}</button>`
                : `<button type="button" disabled>×0</button>`}
          </div>
        </div>`;
      }).join("")}</div><div class="inv-scroll-hint"></div>`;
    stopWatchingRows = watchCrateRows(host);
    host.querySelectorAll<HTMLButtonElement>("[data-inspect-crate]").forEach((b) => (b.onclick = () => openCrateInspect(b.dataset.inspectCrate!)));
    host.querySelectorAll<HTMLButtonElement>("[data-open-crate]").forEach((b) => (b.onclick = () => actions?.onOpenCrate(b.dataset.openCrate!)));
    host.querySelectorAll<HTMLButtonElement>("[data-buy-key]").forEach((b) => (b.onclick = () => actions?.onBuyKey(b.dataset.buyKey as LootRarity)));
  } else if (invTab === "keys") {
    host.innerHTML = `
      <div class="inv-grid keys-5">${RARITY_ORDER.map((r) => {
        const k = SOLANA_KEYS[r];
        const rm = RARITY_META[r];
        const qty = invData.keys[r] ?? 0;
        return `<div class="inv-card rar-${r} ${qty > 0 ? "has" : ""}">
          <div class="inv-card-top"><span class="rar-tag" style="--rarity:${rm.color}">${tr(rm.name)}</span><b class="inv-qty">×${qty}</b></div>
          <div class="inv-thumb"><img data-glb="${k.glb}" alt="${esc(k.name)}" draggable="false" /></div>
          <div class="key-copy"><b class="inv-name">${esc(tr(k.name))}</b>
            <small class="inv-desc">${esc(tr(k.questHint))}</small></div>
          <div class="inv-act">
            <button type="button" class="primary" data-buy-key="${r}">${icon("wallet", 14)} ${formatSol(k.lamports)}</button>
          </div>
        </div>`;
      }).join("")}</div>
      <div class="inv-tip"><span>${tr("Mẹo: Hoàn thành Thử thách Ngày & Tuần để nhận Chìa khóa miễn phí, hoặc mua nhanh bằng SOL.")}</span>
        <b>${RARITY_ORDER.length} ${tr("bậc độ hiếm")}</b></div>`;
    host.querySelectorAll<HTMLButtonElement>("[data-buy-key]").forEach((b) => (b.onclick = () => actions?.onBuyKey(b.dataset.buyKey as LootRarity)));
  } else if (invTab === "items") {
    const crateOpts: [string, string][] = [["all", tr("Tất cả rương")], ...SOLANA_CRATES.map((c): [string, string] => [c.id, tr(c.name)])];
    const crateLabel = crateOpts.find(([id]) => id === itemCrateFilter)?.[1] ?? tr("Tất cả rương");

    const topBarHtml = `
      <div class="inv-items-bar">
        <div class="inv-seg" role="group" aria-label="${tr("Vật phẩm")}">
          <button type="button" data-iview="owned" aria-pressed="${itemView === "owned"}">${icon("chest", 14)} ${tr("Đồ của tôi")} (${invData.items.length})</button>
          <button type="button" data-iview="catalog" aria-pressed="${itemView === "catalog"}">${icon("book", 14)} ${tr("Danh mục")} (${SOLANA_ITEMS.length})</button>
        </div>
        ${itemView === "catalog" ? `<div class="inv-crate-step">${stepperHtml("invCrate", "", crateLabel)}</div>` : ""}
      </div>`;

    let contentHtml = "";
    if (itemView === "owned") {
      contentHtml = invData.items.length
        ? `<div class="inv-grid">${invData.items.map((it) => {
            const def = ITEM_BY_ID[it.itemId];
            if (!def) return "";
            const rm = RARITY_META[def.rarity];
            return `<div class="inv-card rar-${def.rarity} has ${it.equipped ? "eq" : ""}">
              <div class="inv-card-top">
                <span class="rar-tag" style="--rarity:${rm.color}">${rm.name}</span>
                ${it.mintAddress ? `<span class="pill ok">${icon("check", 11)} NFT</span>` : ""}
              </div>
              <div class="inv-thumb">${itemImgHtml(def)}</div>
              <b class="inv-name">${esc(def.name)}</b>
              ${provenanceHtml(it)}
              <small class="inv-desc"><span>${tr("Sàn")}</span> ${formatSol(def.floorLamports)}</small>
              <div class="inv-act-row">
                ${it.listedId
                  ? `<button type="button" data-go-mkt>${icon("coin", 13)} <span>${tr("Trên Chợ")}</span></button>`
                  : `<button type="button" class="${it.equipped ? "ok" : ""}" data-eq="${it.instanceId}">${tr(it.equipped ? "Đang đeo" : "Đeo")}</button>
                     ${!it.mintAddress ? `<button type="button" class="primary" data-mint="${it.instanceId}">${icon("diamond", 13)} ${tr("Mint")}</button>` : ""}
                     <button type="button" data-sell="${it.instanceId}">${icon("coin", 13)} <span>${tr("Bán")}</span></button>`}
              </div>
            </div>`;
          }).join("")}</div>`
        : `<div class="inv-empty-owned">
            <div class="inv-showcase" aria-hidden="true">${["classic", "crystal", "magic"].map(id =>
              `<img data-glb="${CRATE_BY_ID[id].glb}" alt="" draggable="false" />`).join("")}</div>
            <div><b>${tr("Bạn chưa sở hữu vật phẩm nào.")}</b>
              <p>${tr("Mở Rương kho báu hoặc quay Vòng quay may mắn để sưu tầm {count} vật phẩm độc quyền.").replace("{count}", String(SOLANA_ITEMS.length))}</p></div>
            <button type="button" class="primary" data-go-crates>${icon("chest", 15)} ${tr("Mở rương ngay")}</button></div>`;
    } else {
      const pool = itemCrateFilter === "all" ? [...SOLANA_ITEMS] : (ITEMS_BY_CRATE[itemCrateFilter] ?? []);
      contentHtml = `<div class="inv-grid compact">${pool.map((def) => {
        const rm = RARITY_META[def.rarity];
        const count = invData.items.filter((x) => x.itemId === def.id).length;
        return `<div class="inv-card rar-${def.rarity} ${count > 0 ? "has" : "empty is-unowned"}">
          <div class="inv-card-top"><span class="rar-tag" style="--rarity:${rm.color}">${rm.name}</span><b class="inv-qty ${count > 0 ? "owned-badge" : ""}">${count > 0 ? `×${count}` : tr("Chưa có")}</b></div>
          <div class="inv-thumb sm">${itemImgHtml(def)}</div>
          <b class="inv-name">${esc(def.name)}</b>
          <small class="inv-desc">${formatSol(def.floorLamports)}</small>
        </div>`;
      }).join("")}</div>`;
    }

    host.innerHTML = topBarHtml + contentHtml;
    host.querySelectorAll<HTMLButtonElement>("[data-iview]").forEach((b) => {
      b.onclick = () => { itemView = b.dataset.iview as "owned" | "catalog"; renderInventory(); };
    });
    host.querySelector<HTMLButtonElement>("[data-go-crates]")?.addEventListener("click", () => setInvTab("crates"));
    if (itemView === "catalog") {
      wireStepper(host, "invCrate", crateOpts, itemCrateFilter, (v) => { itemCrateFilter = v; renderInventory(); });
    }
    host.querySelectorAll<HTMLButtonElement>("[data-eq]").forEach((b) => {
      b.onclick = () => {
        const cur = invData.items.find((x) => x.instanceId === b.dataset.eq);
        actions?.onEquip(cur?.equipped ? null : b.dataset.eq!);
      };
    });
    host.querySelectorAll<HTMLButtonElement>("[data-mint]").forEach((b) => (b.onclick = () => actions?.onMint(b.dataset.mint!)));
    host.querySelectorAll<HTMLButtonElement>("[data-sell]").forEach((b) => (b.onclick = () => openSellModal(b.dataset.sell!)));
    host.querySelectorAll<HTMLButtonElement>("[data-go-mkt]").forEach((b) => (b.onclick = () => actions?.onGoMarket()));
  } else {
    const segDeg = 360 / LUCKY_WHEEL_SLOTS.length;
    const grad = LUCKY_WHEEL_SLOTS.map((s, i) => `${RARITY_META[s.rarity].color} ${i * segDeg}deg ${(i + 1) * segDeg}deg`).join(", ");
    const spokes = LUCKY_WHEEL_SLOTS.map((_, i) => `<i class="wheel-spoke" style="transform:rotate(${i * segDeg}deg)"></i>`).join("");
    host.innerHTML = `
      <div class="wheel-wrap">
        <div class="wheel-left">
          <div class="wheel-stage">
            <div class="wheel-ptr" aria-hidden="true"></div>
            <div class="wheel-lights" aria-hidden="true">${Array.from({length: 20}, (_, i) => `<i style="transform: rotate(${18*i}deg)"></i>`).join("")}</div>
            <div id="luckyWheel" class="wheel-disc" style="background:conic-gradient(${grad});transform:rotate(${wheelDeg}deg)">
              ${spokes}
              ${LUCKY_WHEEL_SLOTS.map((s, i) => {
                const ang = i * segDeg + segDeg / 2;
                return `<div class="wheel-item" title="${esc(tr(s.label))}" style="transform:rotate(${ang}deg) translateY(-270%) rotate(${-ang}deg)">${wheelPrize(s)}</div>`;
              }).join("")}
              <div class="wheel-hub">${icon("star", 32)}</div>
            </div>
          </div>
          <div class="wheel-side">
            <button id="btnSpinWheel" type="button" class="ok" ${invData.spinTickets < 1 || wheelSpinning ? "disabled" : ""}>${icon("play", 18)} <span>${tr("Quay ngay")}</span> (1)</button>
          </div>
        </div>
        ${wheelLegend()}
        <div id="wheelRes" class="wheel-res" role="status"></div>
      </div>`;
    const btn = document.getElementById("btnSpinWheel");
    if (btn) btn.onclick = () => {
      if (wheelSpinning || invData.spinTickets < 1) return;
      wheelSpinning = true;
      btn.setAttribute("disabled", "true");
      actions?.onSpinWheel();
    };
  }
  hydrateLootThumbs(host);
}

/** Hoạt ảnh mở rương kiểu CS:GO */
export function playCsgoUnbox(crateId: string, instance: InvItemView, bonusSpins: number) {
  const crate = CRATE_BY_ID[crateId];
  const wonDef = ITEM_BY_ID[instance.itemId];
  if (!wonDef) return;
  const ov = $("unboxOverlay");
  if (!ov) return;
  const TOTAL = 36;
  const WIN_IDX = 29;
  const cratePool = ITEMS_BY_CRATE[crateId] ?? [...SOLANA_ITEMS.slice(0, 15)];
  const strip: SolanaItemDef[] = [];
  for (let i = 0; i < TOTAL; i++) {
    strip.push(i === WIN_IDX ? wonDef : cratePool[Math.floor(Math.random() * cratePool.length)]);
  }
  const rm = RARITY_META[wonDef.rarity];
  ov.classList.remove("hidden");
  ov.innerHTML = `
    <div class="modal-box unbox-box">
      <h3>${icon("chest", 18)} ${esc(tr(crate?.name ?? "Mở rương"))}</h3>
      <div class="csgo-viewport">
        <div class="csgo-pin" aria-hidden="true"></div>
        <div id="csgoTrack" class="csgo-track">
          ${strip.map((it) => `
            <div class="csgo-slot rar-${it.rarity}">
              ${itemImgHtml(it)}
              <b>${esc(it.name)}</b>
              <small style="color:${RARITY_META[it.rarity].color}">${RARITY_META[it.rarity].name}</small>
            </div>`).join("")}
        </div>
      </div>
      <div id="unboxResult" class="unbox-res hidden">
        <span class="rar-tag big" style="--rarity:${rm.color}">${rm.name}</span>
        <h4>${esc(wonDef.name)}</h4>
        ${provenanceHtml(instance)}
        <div class="small">${tr("Sàn")} ${formatSol(wonDef.floorLamports)}</div>
        ${bonusSpins > 0 ? `<div class="pill ok">${icon("star", 14)} ${tr(`+${bonusSpins} Vé quay`)}</div>` : ""}
        <div class="row" style="justify-content:center;margin-top:8px">
          <button type="button" class="primary" id="ubMint">${icon("diamond", 14)} ${tr("Mint NFT")}</button>
          <button type="button" class="ok" id="ubClose">${tr("Nhận")}</button>
        </div>
      </div>
    </div>`;
  hydrateLootThumbs(ov);

  const track = document.getElementById("csgoTrack")!;
  const slotW = 148;
  const jitter = (Math.random() - 0.5) * 60;
  const targetX = WIN_IDX * slotW + slotW / 2 - 330 + jitter;
  requestAnimationFrame(() => {
    track.style.transition = "transform 4.4s cubic-bezier(0.1, 0.85, 0.16, 1)";
    track.style.transform = `translate3d(-${targetX}px, 0, 0)`;
  });
  let tickT = 0;
  for (let i = 0; i < 24; i++) {
    tickT += 75 + i * i * 0.55;
    setTimeout(() => { if (!ov.classList.contains("hidden")) sfx.ui.hover(); }, tickT);
  }
  setTimeout(() => {
    sfx.win();
    document.getElementById("unboxResult")?.classList.remove("hidden");
    const cBtn = document.getElementById("ubClose");
    if (cBtn) cBtn.onclick = () => { ov.classList.add("hidden"); renderInventory(); };
    const mBtn = document.getElementById("ubMint");
    if (mBtn) mBtn.onclick = () => { ov.classList.add("hidden"); actions?.onMint(instance.instanceId); };
  }, 4550);
}

/** Xoay vòng tròn đến đúng ô server roll (quay 9 vòng trong 7.2s kèm tiếng tíc chậm dần & bảng thông báo nhận thưởng) */
export function playWheelSpin(slotIndex: number, rewardLabel: string, rarity: LootRarity, instance?: InvItemView) {
  invTab = "wheel";
  const disc = document.getElementById("luckyWheel");
  const resEl = document.getElementById("wheelRes");
  if (resEl) resEl.innerHTML = "";
  const segDeg = 360 / LUCKY_WHEEL_SLOTS.length;
  const targetMod = (360 - (slotIndex * segDeg + segDeg / 2)) % 360;
  const baseTurns = Math.ceil(wheelDeg / 360) * 360 + 360 * 9;
  wheelDeg = baseTurns + targetMod;
  if (disc) {
    void disc.offsetWidth;
    disc.style.transition = "transform 7.2s cubic-bezier(0.08, 0.88, 0.14, 1)";
    disc.style.transform = `rotate(${wheelDeg}deg)`;
  }
  let tickT = 0;
  for (let i = 0; i < 34; i++) {
    tickT += 55 + i * i * 0.45;
    if (tickT < 7000) setTimeout(() => { if (wheelSpinning) sfx.ui.hover(); }, tickT);
  }
  setTimeout(() => {
    wheelSpinning = false;
    sfx.win();
    // Cập nhật thanh tổng kết Kho đồ sau khi quay xong
    const totalCrates = Object.values(invData.crates).reduce((s, n) => s + n, 0);
    const totalKeys = Object.values(invData.keys).reduce((s, n) => s + n, 0);
    const summary = $("invSummary");
    if (summary) {
      summary.innerHTML = `<span class="pill">${icon("chest", 14)} <b>${totalCrates}</b> <span>${tr("Rương")}</span></span>
        <span class="pill">${icon("key", 14)} <b>${totalKeys}</b> <span>${tr("Chìa")}</span></span>
        <span class="pill">${icon("diamond", 14)} <b>${invData.items.length}</b> <span>${tr("Vật phẩm")}</span></span>
        <span class="pill ok">${icon("star", 14)} <b>${invData.spinTickets}</b> <span>${tr("Vé quay")}</span></span>`;
    }
    const rm = RARITY_META[rarity];
    const res = document.getElementById("wheelRes");
    if (res) res.innerHTML = `<span class="pill ok">${icon("trophy", 14)} <span>${tr("Trúng")}</span>: <b>${esc(rewardLabel)}</b> (${rm.name})</span>`;
    const btn = document.getElementById("btnSpinWheel");
    if (btn && invData.spinTickets > 0) btn.removeAttribute("disabled");

    // Hiện bảng thông báo nhận thưởng rõ ràng giữa màn hình
    const slot = LUCKY_WHEEL_SLOTS[slotIndex];
    const ov = $("unboxOverlay");
    if (ov && slot) {
      const itemDef = slot.kind === "item" ? ITEM_BY_ID[slot.refId] : undefined;
      const glb = itemDef?.glb
        ?? (slot.kind === "crate" ? CRATE_BY_ID[slot.refId]?.glb
        : slot.kind === "key" ? SOLANA_KEYS[slot.refId as LootRarity]?.glb
        : undefined);
      const vis = itemDef?.img
        ? `<img src="${itemDef.img}" alt="${esc(rewardLabel)}" style="width:96px;height:96px;object-fit:contain" />`
        : glb
          ? `<img data-glb="${glb}" alt="${esc(rewardLabel)}" style="width:96px;height:96px;object-fit:contain" />`
          : `<span class="wheel-coin-ic" style="transform:scale(1.4)">${icon(SLOT_ICON[slot.kind] ?? "coin", 36)}<b>${slot.qty}</b></span>`;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="modal-box unbox-box" style="max-width:380px">
          <h3>${icon("trophy", 18)} ${tr("Chúc mừng trúng thưởng!")}</h3>
          <div class="unbox-res" style="margin-top:8px">
            <div style="display:grid;place-items:center;margin:8px 0">${vis}</div>
            <span class="rar-tag big" style="--rarity:${rm.color}">${rm.name}</span>
            <h4>${esc(rewardLabel)}</h4>
            ${instance ? provenanceHtml(instance) : ""}
            <div class="row" style="justify-content:center;margin-top:12px">
              <button type="button" class="ok" id="whClose">${tr("Nhận")}</button>
            </div>
          </div>
        </div>`;
      hydrateLootThumbs(ov);
      const cl = document.getElementById("whClose");
      if (cl) cl.onclick = () => ov.classList.add("hidden");
    }
  }, 7350);
}

/** Xem chi tiết 15 vật phẩm bên trong 1 rương kiểu CS:GO */
function openCrateInspect(crateId: string) {
  const crate = CRATE_BY_ID[crateId];
  const pool = ITEMS_BY_CRATE[crateId];
  const ov = $("unboxOverlay");
  if (!crate || !pool || !ov) return;
  ov.classList.remove("hidden");
  ov.innerHTML = `
    <div class="modal-box inspect-box">
      <div class="row" style="justify-content:space-between;width:100%;margin:0">
        <h3>${icon("chest", 18)} ${esc(crate.name)} · ${tr("15 Vật phẩm")}</h3>
        <button type="button" id="inspClose">${icon("x", 14)}</button>
      </div>
      <div class="inv-grid compact" style="width:100%">
        ${pool.map((def) => {
          const rm = RARITY_META[def.rarity];
          return `<div class="inv-card rar-${def.rarity} has">
            <div class="inv-card-top"><span class="rar-tag" style="--rarity:${rm.color}">${rm.name}</span><span class="inv-qty">${CATEGORY_LABEL[def.category]}</span></div>
            <div class="inv-thumb sm">${itemImgHtml(def)}</div>
            <b class="inv-name">${esc(def.name)}</b>
            <small class="inv-desc">${tr("Sàn")} ${formatSol(def.floorLamports)}</small>
          </div>`;
        }).join("")}
      </div>
    </div>`;
  document.getElementById("inspClose")!.onclick = () => ov.classList.add("hidden");
  hydrateLootThumbs(ov);
}

/** Hộp thoại đăng bán cố định / đấu giá P2P có giá sàn */
function openSellModal(instanceId: string) {
  const it = invData.items.find((x) => x.instanceId === instanceId);
  const def = it ? ITEM_BY_ID[it.itemId] : undefined;
  if (!it || !def) return;
  const ov = $("unboxOverlay");
  if (!ov) return;
  const minSol = +(def.floorLamports / 1e9).toFixed(4);
  let kind: "fixed" | "auction" = "fixed";
  let durSec: number = AUCTION_DURATIONS_SEC[1];
  const durLabels: Record<number, string> = { 300: "5 phút", 1800: "30 phút", 7200: "2 giờ", 86400: "24 giờ" };
  const draw = () => {
    ov.classList.remove("hidden");
    ov.innerHTML = `
      <div class="modal-box sell-modal">
        <h3>${icon("coin", 18)} ${esc(def.name)}</h3>
        <div class="small">${RARITY_META[def.rarity].name} · ${tr("Sàn tối thiểu:")} <b>${minSol} SOL</b></div>
        <div class="seg wide2">
          <button type="button" class="${kind === "fixed" ? "on" : ""}" data-sk="fixed">${tr("Bán ngay")}</button>
          <button type="button" class="${kind === "auction" ? "on" : ""}" data-sk="auction">${tr("Đấu giá")}</button>
        </div>
        <label class="sell-fld"><span>${tr(kind === "fixed" ? "Giá bán (SOL)" : "Giá khởi điểm (SOL)")}</span>
          <input id="sellSol" type="number" step="0.001" min="${minSol}" value="${minSol}" />
        </label>
        ${kind === "auction" ? `<div class="seg">${AUCTION_DURATIONS_SEC.map((d) => `<button type="button" class="${durSec === d ? "on" : ""}" data-sd="${d}">${tr(durLabels[d])}</button>`).join("")}</div>` : ""}
        <div class="row" style="justify-content:flex-end;margin-top:10px">
          <button type="button" id="sellCancel">${tr("Hủy")}</button>
          <button type="button" class="ok" id="sellOk">${icon("check", 14)} ${tr(kind === "fixed" ? "Đăng bán" : "Mở đấu giá")}</button>
        </div>
      </div>`;
    ov.querySelectorAll<HTMLButtonElement>("[data-sk]").forEach((b) => (b.onclick = () => { kind = b.dataset.sk as "fixed" | "auction"; draw(); }));
    ov.querySelectorAll<HTMLButtonElement>("[data-sd]").forEach((b) => (b.onclick = () => { durSec = Number(b.dataset.sd); draw(); }));
    document.getElementById("sellCancel")!.onclick = () => ov.classList.add("hidden");
    document.getElementById("sellOk")!.onclick = () => {
      const val = Number((document.getElementById("sellSol") as HTMLInputElement).value);
      const lamports = Math.round(val * 1e9);
      if (!Number.isFinite(lamports) || lamports < def.floorLamports) {
        alert(`${tr("Sàn tối thiểu:")} ${minSol} SOL`);
        return;
      }
      ov.classList.add("hidden");
      actions?.onCreateListing(instanceId, kind, lamports, kind === "auction" ? durSec : undefined);
    };
  };
  draw();
}
