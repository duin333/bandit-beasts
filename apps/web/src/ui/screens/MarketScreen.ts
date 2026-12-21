// Chợ Giao Dịch & Đấu Giá Riêng trên Solana (Reselling Store v2 — 100% Kenney GUI + HUD + Icons).
import {
  ITEM_BY_ID,
  MARKET_FEES,
  RARITY_META,
  RARITY_ORDER,
  formatSol,
  type LootRarity,
  type MarketListingView,
  type MarketOfferView,
  type MarketTradeView,
} from "@bb/shared";
import { hydrateLootThumbs } from "../../engine/loot-thumbs";
import { $, esc } from "../dom";
import { icon } from "../icons";
import { provenanceHtml } from "./InventoryScreen";
import { getLang, tr } from "../../i18n/i18n";

export interface MarketHistoryState {
  itemId: string;
  floorPrice: number | null;
  lastSale: number | null;
  history: MarketTradeView[];
}

export interface MarketActions {
  getWallet: () => string | null;
  onRefresh: () => void;
  onBuyFixed: (listing: MarketListingView) => void;
  onPlaceBid: (listing: MarketListingView, bidLamports: number) => void;
  onCancel: (listingId: string) => void;
  onMakeOffer: (listing: MarketListingView, priceLamports: number) => void;
  onAcceptOffer: (offer: MarketOfferView) => void;
  onCancelOffer: (offer: MarketOfferView) => void;
  onRequestHistory: (itemId: string) => void;
  onGoInv: () => void;
}

let listings: MarketListingView[] = [];
let offers: MarketOfferView[] = [];
let historyState: MarketHistoryState | null = null;
let mTab: "fixed" | "auction" | "offers" | "mine" = "fixed";
let rarFilter: LootRarity | "all" = "all";
let searchQuery = "";
let actions: MarketActions | null = null;
let countdownTimer: number | null = null;
let mountBodyId = "marketBody";
let mountTabsId = "marketTabs";

export function setMarketMount(bodyId = "marketBody", tabsId = "marketTabs") {
  mountBodyId = bodyId;
  mountTabsId = tabsId;
}

function isMarketVisible(): boolean {
  const mScr = document.getElementById("marketScr");
  if (mScr && !mScr.classList.contains("hidden")) return true;
  const sScr = document.getElementById("shopScr");
  const wrap = document.getElementById("shopMarketWrap");
  return !!(sScr && !sScr.classList.contains("hidden") && wrap && !wrap.classList.contains("hidden"));
}

export function initMarket(a: MarketActions) {
  actions = a;
}

export function setMarketListings(list: MarketListingView[]) {
  listings = list;
  if (isMarketVisible()) renderMarket();
}

export function setMarketOffers(list: MarketOfferView[]) {
  offers = list;
  if (isMarketVisible()) renderMarket();
}

export function setMarketHistory(h: MarketHistoryState) {
  historyState = h;
  if (isMarketVisible()) renderMarket();
}

export function setMarketTab(t: "fixed" | "auction" | "offers" | "mine") {
  mTab = t;
  renderMarket();
}

const remFmt = (endsAt: number | null) => {
  if (!endsAt) return "";
  const s = Math.max(0, Math.floor((endsAt - Date.now()) / 1000));
  if (s <= 0) return tr("Đang chốt…");
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const minutes = String(m).padStart(2, "0"), seconds = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
};

function renderSparkline(trades: MarketTradeView[]): string {
  if (trades.length < 2) return `<small class="muted">${tr("Chưa đủ dữ liệu biểu đồ")}</small>`;
  const pts = [...trades].reverse().map((t) => t.priceLamports);
  const min = Math.min(...pts), max = Math.max(...pts);
  const span = max - min || 1;
  const W = 220, H = 48;
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * (W - 8) + 4;
    const y = H - 6 - ((v - min) / span) * (H - 12);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;max-width:100%" role="img" aria-label="${tr("Biểu đồ giá giao dịch")}"><polyline fill="none" stroke="#174d80" stroke-width="2" points="${coords}" /></svg>`;
}

function ensureCountdownTicker() {
  if (countdownTimer !== null) return;
  countdownTimer = window.setInterval(() => {
    if (!isMarketVisible()) {
      if (countdownTimer !== null) { clearInterval(countdownTimer); countdownTimer = null; }
      return;
    }
    const host = document.getElementById(mountBodyId);
    host?.querySelectorAll<HTMLElement>("[data-mends]").forEach((el) => {
      const endsAt = Number(el.dataset.mends);
      if (Number.isFinite(endsAt) && endsAt > 0) el.textContent = remFmt(endsAt);
    });
  }, 1000);
}

export function renderMarket() {
  const host = document.getElementById(mountBodyId);
  if (!host) return;
  ensureCountdownTicker();

  const tabsEl = document.getElementById(mountTabsId);
  if (tabsEl && !tabsEl.querySelector('[data-mtab="offers"]')) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.mtab = "offers";
    btn.textContent = tr("Đề nghị");
    btn.onclick = () => setMarketTab("offers");
    tabsEl.appendChild(btn);
  }
  tabsEl?.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.classList.toggle("on", b.dataset.mtab === mTab));

  const myWallet = actions?.getWallet() ?? null;
  const q = searchQuery.trim().toLowerCase();

  const feeTip = `${tr("Phí sàn")} ${MARKET_FEES.totalFeeBps / 100}%`;
  const filtersHtml = `
    <div class="mkt-bar">
      <div class="mkt-rars">
        <button type="button" class="${rarFilter === "all" ? "on" : ""}" data-mrar="all">${tr("Tất cả")}</button>
        ${RARITY_ORDER.map((r) => `<button type="button" class="${rarFilter === r ? "on" : ""}" data-mrar="${r}">${tr(RARITY_META[r].name)}</button>`).join("")}
      </div>
      <div class="mkt-tools">
        <input type="text" id="mktSearch" class="mkt-search" placeholder="${esc(tr("Tìm vật phẩm…"))}" value="${esc(searchQuery)}" />
        <button type="button" data-mgo-inv>${icon("chest", 14)} ${tr("Đăng bán")}</button>
        <button type="button" data-mref aria-label="${tr("Làm mới")}">${icon("return", 14)}</button>
        <span class="bb-tip" tabindex="0" data-tip="${esc(feeTip)}" aria-label="${esc(feeTip)}">${icon("info", 15)}</span>
      </div>
    </div>`;

  const historyDrawerHtml = historyState
    ? (() => {
        const def = ITEM_BY_ID[historyState.itemId];
        const rows = historyState.history.slice(0, 12).map((t) => {
          const dt = new Date(t.settledAt).toLocaleString(getLang(), { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
          const txLink = t.txSig
            ? `<a href="https://explorer.solana.com/tx/${esc(t.txSig)}?cluster=devnet" target="_blank" rel="noopener" aria-label="${tr("Mở giao dịch trên Solana Explorer")}">${icon("share", 14)} ${tr("Tx")}</a>`
            : "—";
          return `<tr><td>${dt}</td><td>${tr(t.kind === "auction" ? "Đấu giá" : "Mua ngay")}</td><td><b>${formatSol(t.priceLamports)}</b></td><td>${t.serialNo ? `#${t.serialNo}` : "—"}</td><td>${txLink}</td></tr>`;
        }).join("");
        return `<dialog id="mktHistDlg" class="mkt-hist-dlg" aria-label="${tr("Lịch sử giá")}"><section class="mkt-hist">
          <div class="mkt-hist-head">
            <b>${esc(def ? tr(def.name) : historyState.itemId)} · ${tr("Giá sàn")}: ${historyState.floorPrice ? formatSol(historyState.floorPrice) : "—"} · ${tr("Gần nhất")}: ${historyState.lastSale ? formatSol(historyState.lastSale) : "—"}</b>
            <button type="button" data-mhist-close>${icon("x", 16)} ${tr("Đóng")}</button>
          </div>
          ${renderSparkline(historyState.history)}
          ${rows ? `<table><thead><tr><th scope="col">${tr("Giờ")}</th><th scope="col">${tr("Loại")}</th><th scope="col">${tr("Giá")}</th><th scope="col">${tr("Serial")}</th><th scope="col">${tr("Devnet")}</th></tr></thead><tbody>${rows}</tbody></table>` : `<small>${tr("Chưa có giao dịch")}</small>`}
        </section></dialog>`;
      })()
    : "";

  let contentHtml = "";
  if (mTab === "offers") {
    const activeOffers = offers.filter((o) => o.status === "active");
    contentHtml = activeOffers.length
      ? `<div class="inv-grid">${activeOffers.map((o) => {
          const def = ITEM_BY_ID[o.itemId];
          const isBuyer = !!myWallet && o.buyerWallet === myWallet;
          const isSeller = !!myWallet && o.sellerWallet === myWallet;
          const price = o.priceLamports || o.amountLamports || 0;
          return `<div class="inv-card has">
            <div class="inv-card-top">
              <span class="pill">${tr("Đề nghị")}</span>
              <span class="pill" data-mends="${o.expiresAt}">${remFmt(o.expiresAt)}</span>
            </div>
            <b class="inv-name">${esc(def?.name ?? o.itemId)}</b>
            <small class="inv-desc">${tr("Người mua:")} ${esc(o.buyerName ?? o.buyerWallet.slice(0, 6))}…</small>
            <div class="mkt-price"><span>${tr("Đề nghị")}</span><b>${formatSol(price)}</b></div>
            <div class="inv-act">
              ${isSeller ? `<button type="button" class="ok" data-maccept-offer="${o.offerId}">${icon("wallet", 14)} ${tr("Chấp nhận")}</button>` : ""}
              ${isBuyer ? `<button type="button" class="danger" data-mcancel-offer="${o.offerId}">${tr("Hủy Offer")}</button>` : ""}
            </div>
          </div>`;
        }).join("")}</div>`
      : `<div class="inv-empty">${icon("coin", 24)}<span>${tr("Chưa có đề nghị")}</span></div>`;
  } else {
    const filtered = listings.filter((l) => {
      if (rarFilter !== "all" && l.rarity !== rarFilter) return false;
      if (q) {
        const def = ITEM_BY_ID[l.itemId];
        const serialStr = l.serialNo ? `#${l.serialNo}` : "";
        const hay = `${def?.name ?? l.itemId} ${l.sellerName} ${serialStr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (mTab === "mine") return !!myWallet && l.sellerWallet === myWallet;
      return l.kind === mTab;
    });

    contentHtml = filtered.length
      ? `<div class="inv-grid">${filtered.map((l) => {
          const def = ITEM_BY_ID[l.itemId];
          if (!def) return "";
          const rm = RARITY_META[l.rarity];
          const isMine = !!myWallet && l.sellerWallet === myWallet;
          const curPrice = l.kind === "auction" && l.highestBidLamports > 0 ? l.highestBidLamports : l.priceLamports;
          const nextMinBid = l.kind === "auction" && l.highestBidLamports > 0 ? Math.ceil(l.highestBidLamports * 1.05) : l.priceLamports;
          const antiSnipe = l.kind === "auction" && l.endsAt && ((l.originalEndsAt && l.endsAt > l.originalEndsAt) || l.endsAt - Date.now() < 60_000);
          const floorText = formatSol(l.floorPrice ?? l.minFloorLamports);
          const lastText = l.lastSale ? ` · <span>${tr("Gần nhất")}</span> ${formatSol(l.lastSale)}` : "";
          return `<div class="inv-card rar-${l.rarity} has">
            <div class="inv-card-top">
              <span class="rar-tag" style="--rarity:${rm.color}">${rm.name}</span>
              ${l.kind === "auction"
                ? `<span class="pill ${antiSnipe ? "warn" : ""}">${icon("info", 11)} <span data-mends="${l.endsAt ?? 0}">${remFmt(l.endsAt)}</span>${antiSnipe ? " · +60s" : ""}</span>`
                : `<span class="pill ok">${tr("Mua ngay")}</span>`}
            </div>
            <div class="inv-thumb">${def.img ? `<img src="${def.img}" alt="${esc(def.name)}" draggable="false" />` : `<img data-glb="${def.glb}" alt="${esc(def.name)}" draggable="false" />`}</div>
            <b class="inv-name">${esc(def.name)}</b>
            ${provenanceHtml(l)}
            <small class="inv-desc">${esc(l.sellerName)} · ${tr("Sàn")} ${floorText}${lastText}</small>
            <div class="mkt-price">
              <span>${tr(l.kind === "auction" ? (l.bidCount > 0 ? `${l.bidCount} lượt` : "Khởi điểm") : "Giá")}</span>
              <b>${formatSol(curPrice)}</b>
            </div>
            <div class="inv-act">
              ${isMine
                ? `<button type="button" class="danger" data-mcancel="${l.listingId}" ${l.bidCount > 0 ? "disabled" : ""}>${tr(l.bidCount > 0 ? "Đang đấu giá" : "Hủy")}</button>`
                : l.kind === "fixed"
                  ? `<button type="button" class="ok" data-mbuy="${l.listingId}">${icon("wallet", 14)} ${tr("Mua")}</button><button type="button" data-moffer="${l.listingId}">${tr("Đề nghị")}</button>`
                  : `<button type="button" class="primary" data-mbid="${l.listingId}" data-mmin="${nextMinBid}">${icon("star", 14)} ≥ ${formatSol(nextMinBid)}</button>`}
              <button type="button" data-mhist="${l.itemId}" title="${tr("Lịch sử giá")}">${icon("info", 13)}</button>
            </div>
          </div>`;
        }).join("")}</div>`
      : `<div class="inv-empty">${icon("coin", 24)}<span>${tr("Chưa có vật phẩm đang rao")}</span></div>`;
  }

  host.innerHTML = filtersHtml + historyDrawerHtml + contentHtml;

  const searchInput = host.querySelector<HTMLInputElement>("#mktSearch");
  if (searchInput) {
    searchInput.oninput = () => {
      searchQuery = searchInput.value;
      renderMarket();
      const el = $("mktSearch") as HTMLInputElement | null;
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    };
  }
  host.querySelectorAll<HTMLButtonElement>("[data-mrar]").forEach((b) => (b.onclick = () => { rarFilter = b.dataset.mrar as LootRarity | "all"; renderMarket(); }));
  host.querySelector<HTMLButtonElement>("[data-mgo-inv]")!.onclick = () => actions?.onGoInv();
  host.querySelector<HTMLButtonElement>("[data-mref]")!.onclick = () => actions?.onRefresh();
  const histDlg = host.querySelector<HTMLDialogElement>("#mktHistDlg");
  if (histDlg && !histDlg.open) histDlg.showModal();
  const closeHist = host.querySelector<HTMLButtonElement>("[data-mhist-close]");
  if (closeHist) closeHist.onclick = () => { histDlg?.close(); historyState = null; renderMarket(); };
  histDlg?.addEventListener("cancel", (e) => { e.preventDefault(); histDlg.close(); historyState = null; renderMarket(); });
  host.querySelectorAll<HTMLButtonElement>("[data-mhist]").forEach((b) => (b.onclick = () => actions?.onRequestHistory(b.dataset.mhist!)));
  host.querySelectorAll<HTMLButtonElement>("[data-mcancel]").forEach((b) => (b.onclick = () => actions?.onCancel(b.dataset.mcancel!)));
  host.querySelectorAll<HTMLButtonElement>("[data-mbuy]").forEach((b) => {
    const l = listings.find((x) => x.listingId === b.dataset.mbuy);
    if (l) b.onclick = () => actions?.onBuyFixed(l);
  });
  host.querySelectorAll<HTMLButtonElement>("[data-moffer]").forEach((b) => {
    const l = listings.find((x) => x.listingId === b.dataset.moffer);
    if (l) b.onclick = () => {
      const defSol = +(l.priceLamports * 0.85 / 1e9).toFixed(4);
      const raw = prompt(`${tr("Nhập giá đề nghị (SOL)")} · ${tr(ITEM_BY_ID[l.itemId]?.name ?? l.itemId)}`, String(defSol));
      if (!raw) return;
      const lamports = Math.round(Number(raw) * 1e9);
      if (!Number.isFinite(lamports) || lamports <= 0) { alert(tr("Giá Offer không hợp lệ")); return; }
      actions?.onMakeOffer(l, lamports);
    };
  });
  host.querySelectorAll<HTMLButtonElement>("[data-maccept-offer]").forEach((b) => {
    const o = offers.find((x) => x.offerId === b.dataset.macceptOffer);
    if (o) b.onclick = () => actions?.onAcceptOffer(o);
  });
  host.querySelectorAll<HTMLButtonElement>("[data-mcancel-offer]").forEach((b) => {
    const o = offers.find((x) => x.offerId === b.dataset.mcancelOffer);
    if (o) b.onclick = () => actions?.onCancelOffer(o);
  });
  host.querySelectorAll<HTMLButtonElement>("[data-mbid]").forEach((b) => {
    const l = listings.find((x) => x.listingId === b.dataset.mbid);
    if (l) b.onclick = () => {
      const minSol = +(Number(b.dataset.mmin) / 1e9).toFixed(4);
      const raw = prompt(`${tr("Nhập giá đấu giá (SOL)")} · ${tr("Sàn tối thiểu:")} ${minSol} SOL`, String(minSol));
      if (!raw) return;
      const lamports = Math.round(Number(raw) * 1e9);
      if (!Number.isFinite(lamports) || lamports < Number(b.dataset.mmin)) {
        alert(`${tr("Sàn tối thiểu:")} ${minSol} SOL`);
        return;
      }
      actions?.onPlaceBid(l, lamports);
    };
  });
  hydrateLootThumbs(host);
}
