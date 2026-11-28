// Chợ Giao Dịch & Đấu Giá Riêng trên Solana (Reselling Store — 100% Kenney GUI + HUD + Icons).
import { ITEM_BY_ID, MARKET_FEE_PCT, RARITY_META, RARITY_ORDER, formatSol, type LootRarity, type MarketListingView } from "@bb/shared";
import { hydrateLootThumbs } from "../../engine/loot-thumbs";
import { $, esc } from "../dom";
import { icon } from "../icons";
import { provenanceHtml } from "./InventoryScreen";

export interface MarketActions {
  getWallet: () => string | null;
  onRefresh: () => void;
  onBuyFixed: (listing: MarketListingView) => void;
  onPlaceBid: (listing: MarketListingView, bidLamports: number) => void;
  onCancel: (listingId: string) => void;
  onGoInv: () => void;
}

let listings: MarketListingView[] = [];
let mTab: "fixed" | "auction" | "mine" = "fixed";
let rarFilter: LootRarity | "all" = "all";
let actions: MarketActions | null = null;

export function initMarket(a: MarketActions) {
  actions = a;
}

export function setMarketListings(list: MarketListingView[]) {
  listings = list;
  if (!$("marketScr")?.classList.contains("hidden")) renderMarket();
}

export function setMarketTab(t: "fixed" | "auction" | "mine") {
  mTab = t;
  renderMarket();
}

const remFmt = (endsAt: number | null) => {
  if (!endsAt) return "";
  const s = Math.max(0, Math.floor((endsAt - Date.now()) / 1000));
  if (s <= 0) return "Đang chốt…";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${h}g ${m}p` : `${m}p ${sec}s`;
};

export function renderMarket() {
  const host = $("marketBody");
  if (!host) return;
  $("marketTabs")?.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.classList.toggle("on", b.dataset.mtab === mTab));
  const myWallet = actions?.getWallet() ?? null;
  const filtered = listings.filter((l) => {
    if (rarFilter !== "all" && l.rarity !== rarFilter) return false;
    if (mTab === "mine") return !!myWallet && l.sellerWallet === myWallet;
    return l.kind === mTab;
  });

  const filtersHtml = `
    <div class="mkt-bar">
      <div class="mkt-rars">
        <button type="button" class="${rarFilter === "all" ? "on" : ""}" data-mrar="all">Tất cả</button>
        ${RARITY_ORDER.map((r) => `<button type="button" class="${rarFilter === r ? "on" : ""}" data-mrar="${r}">${RARITY_META[r].name}</button>`).join("")}
      </div>
      <div class="mkt-tools">
        <span class="pill">Phí ${MARKET_FEE_PCT}%</span>
        <button type="button" data-mgo-inv>${icon("chest", 14)} Đăng bán</button>
        <button type="button" data-mref>${icon("return", 14)}</button>
      </div>
    </div>`;

  const cardsHtml = filtered.length
    ? `<div class="inv-grid">${filtered.map((l) => {
        const def = ITEM_BY_ID[l.itemId];
        if (!def) return "";
        const rm = RARITY_META[l.rarity];
        const isMine = !!myWallet && l.sellerWallet === myWallet;
        const curPrice = l.kind === "auction" && l.highestBidLamports > 0 ? l.highestBidLamports : l.priceLamports;
        const nextMinBid = l.kind === "auction" && l.highestBidLamports > 0 ? Math.ceil(l.highestBidLamports * 1.05) : l.priceLamports;
        return `<div class="inv-card rar-${l.rarity} has">
          <div class="inv-card-top">
            <span class="rar-tag" style="color:${rm.color}">${rm.name}</span>
            ${l.kind === "auction" ? `<span class="pill">${icon("info", 11)} ${remFmt(l.endsAt)}</span>` : `<span class="pill ok">Mua ngay</span>`}
          </div>
          <div class="inv-thumb">${def.img ? `<img src="${def.img}" alt="${esc(def.name)}" draggable="false" />` : `<img data-glb="${def.glb}" alt="${esc(def.name)}" draggable="false" />`}</div>
          <b class="inv-name">${esc(def.name)}</b>
          ${provenanceHtml(l)}
          <small class="inv-desc">${esc(l.sellerName)} · Sàn ${formatSol(l.minFloorLamports)}</small>
          <div class="mkt-price">
            <span>${l.kind === "auction" ? (l.bidCount > 0 ? `${l.bidCount} lượt` : "Khởi điểm") : "Giá"}</span>
            <b>${formatSol(curPrice)}</b>
          </div>
          <div class="inv-act">
            ${isMine
              ? `<button type="button" class="danger" data-mcancel="${l.listingId}" ${l.bidCount > 0 ? "disabled" : ""}>${l.bidCount > 0 ? "Đang đấu giá" : "Hủy"}</button>`
              : l.kind === "fixed"
                ? `<button type="button" class="ok" data-mbuy="${l.listingId}">${icon("wallet", 14)} Mua</button>`
                : `<button type="button" class="primary" data-mbid="${l.listingId}" data-mmin="${nextMinBid}">${icon("star", 14)} ≥ ${formatSol(nextMinBid)}</button>`}
          </div>
        </div>`;
      }).join("")}</div>`
    : `<div class="inv-empty">${icon("coin", 24)}<span>Chưa có vật phẩm đang rao</span></div>`;

  host.innerHTML = filtersHtml + cardsHtml;
  host.querySelectorAll<HTMLButtonElement>("[data-mrar]").forEach((b) => (b.onclick = () => { rarFilter = b.dataset.mrar as LootRarity | "all"; renderMarket(); }));
  host.querySelector<HTMLButtonElement>("[data-mgo-inv]")!.onclick = () => actions?.onGoInv();
  host.querySelector<HTMLButtonElement>("[data-mref]")!.onclick = () => actions?.onRefresh();
  host.querySelectorAll<HTMLButtonElement>("[data-mcancel]").forEach((b) => (b.onclick = () => actions?.onCancel(b.dataset.mcancel!)));
  host.querySelectorAll<HTMLButtonElement>("[data-mbuy]").forEach((b) => {
    const l = listings.find((x) => x.listingId === b.dataset.mbuy);
    if (l) b.onclick = () => actions?.onBuyFixed(l);
  });
  host.querySelectorAll<HTMLButtonElement>("[data-mbid]").forEach((b) => {
    const l = listings.find((x) => x.listingId === b.dataset.mbid);
    if (l) b.onclick = () => {
      const minSol = +(Number(b.dataset.mmin) / 1e9).toFixed(4);
      const raw = prompt(`Nhập giá đấu giá (SOL) — tối thiểu ${minSol} SOL:`, String(minSol));
      if (!raw) return;
      const lamports = Math.round(Number(raw) * 1e9);
      if (!Number.isFinite(lamports) || lamports < Number(b.dataset.mmin)) {
        alert(`Giá đấu giá phải >= ${minSol} SOL`);
        return;
      }
      actions?.onPlaceBid(l, lamports);
    };
  });
  hydrateLootThumbs(host);
}
