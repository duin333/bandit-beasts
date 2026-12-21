import { tr } from "../../i18n/i18n";
import { ANIMALS, ANIMAL_PRICES, MAPS, TITLES, levelUpCoinReward, type AnimalId, type TitleId } from "@bb/shared";
import { animalThumb } from "../../engine/thumbs";
import { getAccount, loginAccount, logoutAccount, registerAccount } from "../../services/auth";
import { explorerUrl, getActiveWalletName } from "../../services/wallet";
import { stats } from "../../state/loadout";
import { buyAnimalWithCoins, compressAvatarFile, currentTitle, getLevelInfo, getUserAvatar, isAnimalUnlocked, isTitleUnlocked, prog, setTitle, setUserAvatar } from "../../state/progression";
import { $, cleanName, draft, esc, saveDraft, uiHost } from "../dom";
import { icon, medal } from "../icons";
import { modal } from "../components/Modal";
import { refreshHub } from "./HomeHub";
import { renderProfileAchievements, stopProfileAchievements } from "./ProfileAchievements";
import "../../styles/profile-presentation.css";

export type ProfileTab = "overview" | "beast" | "account" | "achievements" | "history" | "album";
let profileTab: ProfileTab = "overview";
let lockerFilter: "all" | "owned" | "fav" = "all";

export function setProfileTab(t: ProfileTab) {
  profileTab = t === "album" ? "achievements" : t;
}

const fmtAgo = (ts: number) => {
  const m = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (m < 1) return tr("Vừa xong");
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
};

function rankTier(level: number, wins: number): number {
  const score = level + Math.floor(wins / 3);
  return Math.max(1, Math.min(9, Math.floor(score / 4) + 1));
}

function openRenameModal() {
  const host = uiHost();
  void modal<void>(
    `<div class="modal-head"><h3>${icon("user", 18)} ${tr("Đổi tên hiển thị")}</h3><button type="button" class="sq" id="rnClose">${icon("x", 16)}</button></div>
     <div class="field"><label>${tr("Tên mới (2–16 ký tự)")}</label><input id="rnInp" maxlength="16" value="${esc(draft.name)}" placeholder="${tr("Nhập tên của bạn")}" /></div>
     <div class="row modal-foot"><button type="button" id="rnCancel">${tr("Huỷ")}</button><button type="button" id="rnSave" class="primary">${icon("check", 15)} ${tr("Lưu tên")}</button></div>`,
    (close, r) => {
      const inp = r.querySelector<HTMLInputElement>("#rnInp")!;
      inp.focus();
      inp.select();
      inp.addEventListener("input", () => { const c = cleanName(inp.value); if (c !== inp.value) inp.value = c; });
      const save = () => {
        const v = cleanName(inp.value).trim();
        if (v.length < 2) return host.toast(tr("Tên cần 2–16 ký tự"), "warn");
        draft.name = v;
        saveDraft();
        refreshHub();
        renderProfile();
        host.toast(tr("Đã lưu tên hiển thị"), "good");
        close();
      };
      inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") save(); if (e.key === "Escape") close(); });
      r.querySelector("#rnSave")!.addEventListener("click", save);
      r.querySelector("#rnClose")!.addEventListener("click", () => close());
      r.querySelector("#rnCancel")!.addEventListener("click", () => close());
    },
  );
}

export function openAuthModal(mode: "login" | "register") {
  const isReg = mode === "register";
  void modal<void>(
    `<div class="modal-head"><h3>${isReg ? "Tạo tài khoản ZoozDays" : "Đăng nhập tài khoản"}</h3><button type="button" class="sq" id="aClose">${icon("x", 16)}</button></div>
     <p class="small">${tr("Lưu tiến trình, thử thách, tủ thú và hạng ELO đồng bộ trên mọi thiết bị khi kết nối DB.")}</p>
     <div class="field"><label>${tr("Tên đăng nhập")}</label><input id="aUser" maxlength="20" placeholder="${tr("3–20 ký tự (chữ, số, _)")}" autocomplete="username" /></div>
     <div class="field"><label>${tr("Mật khẩu")}</label><input id="aPass" type="password" maxlength="64" placeholder="${tr("Tối thiểu 6 ký tự")}" autocomplete="${isReg ? "new-password" : "current-password"}" /></div>
     ${isReg ? `<div class="field"><label>${tr("Nhập lại mật khẩu")}</label><input id="aPass2" type="password" maxlength="64" placeholder="${tr("Nhập lại mật khẩu")}" autocomplete="new-password" /></div>` : ""}
     <div id="aMsg" class="auth-msg hidden"></div>
     <div class="row modal-foot"><button type="button" id="aCancel">${tr("Huỷ")}</button><button type="button" id="aSubmit" class="primary">${isReg ? "Đăng ký" : "Đăng nhập"}</button></div>`,
    (close, r) => {
      const u = r.querySelector<HTMLInputElement>("#aUser")!;
      const p = r.querySelector<HTMLInputElement>("#aPass")!;
      const p2 = r.querySelector<HTMLInputElement>("#aPass2");
      const msg = r.querySelector<HTMLElement>("#aMsg")!;
      const sub = r.querySelector<HTMLButtonElement>("#aSubmit")!;
      u.focus();
      const submit = async () => {
        sub.disabled = true;
        msg.classList.add("hidden");
        const res = isReg
          ? await registerAccount(u.value, p.value, p2?.value ?? "", draft.name || u.value)
          : await loginAccount(u.value, p.value);
        sub.disabled = false;
        if (res.ok) {
          uiHost().toast(res.message, "good");
          close();
          refreshHub();
          renderProfile();
        } else {
          msg.textContent = res.message;
          msg.className = `auth-msg ${res.dbUnavailable ? "info" : "err"}`;
        }
      };
      sub.onclick = () => void submit();
      r.querySelector("#aClose")!.addEventListener("click", () => close());
      r.querySelector("#aCancel")!.addEventListener("click", () => close());
      r.querySelectorAll("input").forEach((inp) =>
        inp.addEventListener("keydown", (e) => {
          e.stopPropagation();
          if (e.key === "Enter") void submit();
          if (e.key === "Escape") close();
        }),
      );
    },
  );
}

function renderPassportAndMeta() {
  const host = uiHost();
  const lv = getLevelInfo();
  const curT = currentTitle();
  const wState = host.walletState?.() ?? { address: null, enabled: false, cluster: "devnet" };
  const customAv = getUserAvatar();
  const rawId = wState.address ?? host.myId();
  const edge = rawId.length > 12 ? 4 : 2;
  const maskedId = rawId.length > 4 ? `${rawId.slice(0, edge)}…${rawId.slice(-edge)}` : (rawId || "—");
  const online = host.connected?.() ?? false;
  const tier = rankTier(lv.level, stats.wins);
  const nextLvCoin = levelUpCoinReward(lv.level + 1);
  const beast = ANIMALS[draft.animal];

  const topMeta = document.getElementById("profTopMeta");
  if (topMeta) {
    topMeta.innerHTML = `
      <span class="prof-meta-pill">${icon("coin", 14)} <b>${prog.coins.toLocaleString()}</b></span>
      <span class="prof-meta-pill prof-online-pill" data-online="${online}"><i></i>${tr(online ? "Trực tuyến" : "Ngoại tuyến")}</span>`;
  }

  const pass = document.getElementById("profPassport");
  if (!pass) return;
  pass.innerHTML = `
    <div class="pp-top">
      <div class="pp-av-wrap">
        <img class="pp-av" src="${customAv || animalThumb(draft.animal, 0)}" alt="" draggable="false" />
        <input id="profAvFile" type="file" accept="image/*" hidden />
        <button type="button" id="profAvUp" class="pp-av-btn" title="${tr("Đổi ảnh đại diện")}" aria-label="${tr("Đổi ảnh")}">${icon("plus", 12)}</button>
      </div>
      <div class="pp-id">
        <div class="pp-name-row">
          <b data-no-i18n>${esc(draft.name || tr("Người chơi mới"))}</b>
          <button type="button" id="ppRename" class="pp-edit-btn" title="${tr("Đổi tên")}" aria-label="${tr("Đổi tên")}">${icon("wrench", 13)}</button>
        </div>
        <div class="pp-badges">
          <span class="pp-title-chip" style="--tc:${curT.color}">${icon("star", 11)} ${esc(tr(curT.name))}</span>
          <span class="pp-id-chip">ID ${esc(maskedId)}</span>
        </div>
      </div>
      <div class="pp-medal" title="${tr(`Hạng ${tier}`)}">${medal(tier, 42)}</div>
    </div>
    <div class="pp-xp">
      <div class="pp-xp-head">
        <span><b>Lv.${lv.level}</b> · ${esc(beast.name)} (${esc(beast.role)})</span>
        <small>${lv.xpInLevel}/${lv.xpNeed} XP · +${nextLvCoin} ${tr("Xu")}</small>
      </div>
      <div class="prof-lv-bar"><i style="width:${Math.round(lv.progress * 100)}%"></i></div>
    </div>
    <div class="pp-actions">
      <button type="button" class="${profileTab === "beast" ? "primary" : ""}" data-pp-locker>${icon("paw", 15)} ${tr("Tủ thú")}</button>
      <button type="button" class="gold" data-go="shopScr">${icon("shirt", 15)} ${tr("Đổi Skin")}</button>
    </div>`;

  pass.querySelector("#ppRename")?.addEventListener("click", openRenameModal);
  pass.querySelector("[data-pp-locker]")?.addEventListener("click", () => {
    profileTab = "beast";
    renderProfile();
  });
  pass.querySelector("#profAvUp")?.addEventListener("click", () => pass.querySelector<HTMLInputElement>("#profAvFile")?.click());
  pass.querySelector<HTMLInputElement>("#profAvFile")?.addEventListener("change", async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const dataUrl = await compressAvatarFile(f);
      setUserAvatar(dataUrl);
      refreshHub();
      renderProfile();
      host.toast(tr("Đã cập nhật ảnh đại diện cá nhân!"), "good");
    } catch { host.toast(tr("Không thể đọc file ảnh này"), "warn"); }
  });
}

export function renderProfile() {
  stopProfileAchievements();
  document.getElementById("profileScr")?.classList.remove("bb-locker-active");
  document.dispatchEvent(new CustomEvent("bb:profile-tab", { detail: profileTab }));
  $("profileTabs").querySelectorAll<HTMLElement>("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === profileTab));
  renderPassportAndMeta();

  const body = $("profileBody");
  if (profileTab === "achievements") {
    renderProfileAchievements(body);
    return;
  }

  const acc = getAccount();
  const host = uiHost();
  const wState = host.walletState?.() ?? { address: null, enabled: false, cluster: "devnet" };
  const totalAnimals = Object.keys(ANIMALS).length;

  if (profileTab === "history") {
    const badges: string[] = wState.address ? JSON.parse(localStorage.getItem(`bb.badges.${wState.address}`) ?? "[]") : [];
    const winRate = stats.matches > 0 ? Math.round((stats.wins / stats.matches) * 100) : 0;
    const recent10 = prog.history.slice(0, 10).reverse();
    const maxXp = Math.max(100, ...recent10.map((h) => h.xp));
    body.innerHTML = `
      <div class="prof-panel-stack">
        <div class="prof-chart-card">
          <h3>${icon("bars", 15)} ${tr("Biểu đồ phong độ")}</h3>
          <div class="prof-chart-row">
            <div class="win-donut" style="--wr:${winRate * 3.6}deg">
              <div><b>${winRate}%</b><small>${tr("Tỉ lệ thắng")}</small></div>
            </div>
            <div class="hist-bars-wrap">
              <div class="small">${tr("EXP 10 trận gần nhất (Xanh = Thắng · Đỏ = Thua)")}</div>
              <div class="hist-bars">
                ${recent10.length
                  ? recent10.map((h) => `<div class="hbar ${h.win ? "w" : "l"}" style="--h:${Math.max(14, Math.round((h.xp / maxXp) * 100))}%" title="${MAPS[h.map]?.name ?? h.map} · ${h.win ? "Thắng" : "Thua"} · +${h.xp} EXP · ${tr(`+${h.coins} Xu`)}"><i></i><span>${h.win ? "W" : "L"}</span></div>`).join("")
                  : `<span class="small">${tr("Chơi trận đầu tiên để ghi biểu đồ phong độ")}</span>`}
              </div>
            </div>
          </div>
        </div>
        <div class="prof-sec">
          <h3>${icon("list", 15)} ${tr("Lịch sử đấu gần đây")}</h3>
          ${prog.history.length
            ? `<div class="hist-cards">${prog.history.slice(0, 12).map((h) => `
                <article class="hist-card ${h.win ? "is-win" : "is-lose"}">
                  <span class="hc-badge">${tr(h.win ? "THẮNG" : "THUA")}</span>
                  <img class="hc-av" src="${animalThumb(h.animal, 0)}" alt="" draggable="false" />
                  <div class="hc-info">
                    <b>${esc(tr(MAPS[h.map]?.name ?? h.map))}</b>
                    <div class="hc-sub">
                      <span>${esc(tr(ANIMALS[h.animal]?.name ?? h.animal))}</span>
                      <span>${icon("chest", 11)} ${h.sold}</span>
                      <span>${icon("fist", 11)} ${h.dazes}</span>
                    </div>
                  </div>
                  <div class="hc-rewards">
                    <span class="hc-pill xp">+${h.xp} XP</span>
                    <span class="hc-pill coin">${icon("coin", 11)} +${h.coins}</span>
                  </div>
                  <span class="hc-time">${fmtAgo(h.at)}</span>
                </article>`).join("")}</div>`
            : `<p class="small">${tr("Chưa có lịch sử đấu. Hãy vào trận để nhận EXP, Xu và mở khóa thú mới!")}</p>`}
        </div>
        <div class="prof-sec">
          <h3>${icon("trophy", 15)} ${tr("Huy hiệu vô địch (NFT)")}</h3>
          ${badges.length
            ? `<div class="badge-list">${badges.map((a, i) => `<a class="badge-chip" href="${explorerUrl("address", a, wState.cluster)}" target="_blank">${medal(1, 24)}${tr(`Huy hiệu #${i + 1}`)}</a>`).join("")}</div>`
            : `<p class="small">${tr("Thắng một trận khi đã liên kết ví để nhận Huy hiệu Vô địch soulbound.")}</p>`}
        </div>
      </div>`;
    return;
  }

  if (profileTab === "overview") {
    const winRate = stats.matches > 0 ? Math.round((stats.wins / stats.matches) * 100) : 0;
    const recent5 = prog.history.slice(0, 5);
    const unlockedTitles = TITLES.filter((t) => isTitleUnlocked(t.id)).length;

    let storedFav: unknown;
    try { storedFav = JSON.parse(localStorage.getItem("bb.favoriteAnimals") ?? "[]"); } catch { storedFav = []; }
    const favIds = Array.isArray(storedFav) ? storedFav.filter((id): id is AnimalId => typeof id === "string" && Object.hasOwn(ANIMALS, id) && isAnimalUnlocked(id as AnimalId)) : [];
    const showcaseIds: AnimalId[] = [draft.animal, ...favIds, ...prog.unlockedAnimals]
      .filter((id, i, arr): id is AnimalId => Object.hasOwn(ANIMALS, id) && arr.indexOf(id) === i)
      .slice(0, 3);

    body.innerHTML = `
      <div class="prof-panel-stack">
        <div class="prof-kpi-grid">
          <div class="prof-kpi kpi-mint">
            <span class="kpi-ic">${icon("trophy", 18)}</span>
            <div><b>${stats.wins}</b><small>${tr("Chiến thắng")}</small></div>
          </div>
          <div class="prof-kpi kpi-sky">
            <span class="kpi-ring" style="--wr:${winRate * 3.6}deg"><i>${winRate}%</i></span>
            <div><b>${winRate}%</b><small>${tr("Tỉ lệ thắng")}</small></div>
          </div>
          <div class="prof-kpi kpi-gold">
            <span class="kpi-ic">${icon("chest", 18)}</span>
            <div><b>${stats.sold}</b><small>${tr("Kho Báu")}</small></div>
          </div>
          <div class="prof-kpi kpi-berry">
            <span class="kpi-ic">${icon("gamepad", 18)}</span>
            <div><b>${stats.matches}</b><small>${tr("Trận đấu")}</small></div>
          </div>
        </div>

        <section class="prof-card-box">
          <div class="prof-sec-head">
            <h3>${icon("paw", 15)} ${tr("Thú nổi bật")} <small>${prog.unlockedAnimals.length}/${totalAnimals}</small></h3>
            <button type="button" class="prof-link-btn" data-ptab-go="beast">${tr("Mở tủ thú")} ${icon("next", 13)}</button>
          </div>
          <div class="prof-fav-showcase">
            ${showcaseIds.map((id) => {
              const a = ANIMALS[id];
              const on = draft.animal === id;
              return `<button type="button" class="prof-fav-card ${on ? "is-on" : ""}" data-quick-beast="${id}">
                <img src="${animalThumb(id, 0)}" alt="${esc(a.name)}" draggable="false" />
                <div>
                  <b>${esc(a.name)}</b>
                  <small>${on ? tr("Đang dùng") : esc(a.role)}</small>
                </div>
              </button>`;
            }).join("")}
          </div>
        </section>

        <section class="prof-card-box">
          <div class="prof-sec-head">
            <h3>${icon("star", 15)} ${tr("Danh hiệu trang bị")} <small>${unlockedTitles}/${TITLES.length}</small></h3>
            <span class="small">${tr("Bấm để đeo cạnh tên")}</span>
          </div>
          <div class="prof-title-grid">
            ${TITLES.map((t) => {
              const un = isTitleUnlocked(t.id);
              const eq = prog.title === t.id;
              return `<button type="button" class="title-chip ${eq ? "on" : ""} ${un ? "" : "lk"}" data-title="${t.id}" style="--tc:${t.color}" title="${esc(tr(t.cond))}">
                <b>${un ? icon(eq ? "check" : "star", 12) : icon("lock", 12)} ${esc(tr(t.name))}</b>
                <small>${un ? (eq ? tr("Đang đeo") : tr("Bấm để đeo")) : esc(tr(t.cond))}</small>
              </button>`;
            }).join("")}
          </div>
        </section>

        <section class="prof-card-box prof-recent-box">
          <div class="prof-sec-head">
            <h3>${icon("bars", 15)} ${tr("Phong độ 5 trận gần nhất")}</h3>
            <button type="button" class="prof-link-btn" data-ptab-go="history">${tr("Xem tất cả")} ${icon("next", 13)}</button>
          </div>
          <div class="prof-form-strip">
            ${recent5.length
              ? recent5.map((h) => `<span class="prof-form-pill ${h.win ? "is-w" : "is-l"}" title="${esc(tr(MAPS[h.map]?.name ?? h.map))}"><img src="${animalThumb(h.animal, 0)}" alt="" /><b>${h.win ? "W" : "L"}</b></span>`).join("")
              : `<span class="small">${tr("Chưa có trận đấu gần đây — vào trận để ghi nhận phong độ!")}</span>`}
          </div>
        </section>
      </div>`;

    body.querySelectorAll<HTMLElement>("[data-quick-beast]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.quickBeast as AnimalId;
      if (!isAnimalUnlocked(id)) return;
      draft.animal = id;
      saveDraft();
      renderProfile();
      refreshHub();
      host.toast(`Đã chọn ${ANIMALS[id].name}`, "good");
    }));
    body.querySelectorAll<HTMLElement>("[data-ptab-go]").forEach((b) => b.addEventListener("click", () => {
      profileTab = b.dataset.ptabGo as ProfileTab;
      renderProfile();
    }));
    body.querySelectorAll<HTMLElement>("[data-title]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.title as TitleId;
        if (setTitle(id)) { host.toast(tr("Đã trang bị danh hiệu!"), "good"); renderProfile(); }
        else host.toast(tr("Chưa đủ điều kiện mở khóa danh hiệu này"), "warn");
      }),
    );
    return;
  }

  if (profileTab === "beast") {
    let stored: unknown;
    try { stored = JSON.parse(localStorage.getItem("bb.favoriteAnimals") ?? "[]"); } catch { stored = []; }
    const favorites = new Set(Array.isArray(stored) ? stored.filter((id): id is AnimalId => typeof id === "string" && Object.hasOwn(ANIMALS, id)) : []);
    const allIds = Object.keys(ANIMALS) as AnimalId[];
    const filtered = allIds
      .filter((id) => lockerFilter === "all" || (lockerFilter === "owned" ? isAnimalUnlocked(id) : favorites.has(id)))
      .sort((a, b) => Number(b === draft.animal) - Number(a === draft.animal) || Number(favorites.has(b)) - Number(favorites.has(a)));

    body.innerHTML = `
      <div class="prof-panel-stack">
        <div class="prof-locker-head">
          <div class="prof-filter-seg" role="group">
            <button type="button" data-lf="all" aria-pressed="${lockerFilter === "all"}">${tr("Tất cả")} (${totalAnimals})</button>
            <button type="button" data-lf="owned" aria-pressed="${lockerFilter === "owned"}">${tr("Đã mở")} (${prog.unlockedAnimals.length})</button>
            <button type="button" data-lf="fav" aria-pressed="${lockerFilter === "fav"}">${tr("Yêu thích")} (${favorites.size})</button>
          </div>
          <button type="button" class="gold" data-go="shopScr">${icon("shirt", 15)} ${tr("Cửa hàng")}</button>
        </div>
        <div class="prof-beast-grid">
          ${filtered.length ? filtered.map((id) => {
            const a = ANIMALS[id];
            const un = isAnimalUnlocked(id);
            const on = draft.animal === id;
            const fav = favorites.has(id);
            const price = ANIMAL_PRICES[id] ?? 0;
            return `<div class="prof-beast-card ${on ? "is-on" : ""} ${un ? "" : "is-locked"}" data-pick-animal="${id}">
              <button type="button" class="prof-fav-btn ${fav ? "on" : ""}" data-fav="${id}" aria-label="${tr("Yêu thích")}">${fav ? "★" : "☆"}</button>
              <div class="prof-beast-thumb"><img src="${animalThumb(id, 0, !un)}" alt="${esc(a.name)}" draggable="false" /></div>
              <b>${esc(a.name)}</b>
              <small>${un ? (on ? tr("Đang dùng") : esc(a.role)) : `${icon("coin", 11)} ${price}`}</small>
            </div>`;
          }).join("") : `<p class="small">${tr("Chưa có thú nào trong bộ lọc này.")}</p>`}
        </div>
      </div>`;

    body.querySelectorAll<HTMLButtonElement>("[data-lf]").forEach((b) => b.addEventListener("click", () => {
      lockerFilter = b.dataset.lf as "all" | "owned" | "fav";
      renderProfile();
    }));
    body.querySelectorAll<HTMLButtonElement>("[data-fav]").forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = b.dataset.fav as AnimalId;
      if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
      try { localStorage.setItem("bb.favoriteAnimals", JSON.stringify([...favorites])); } catch {}
      renderProfile();
    }));
    body.querySelectorAll<HTMLElement>("[data-pick-animal]").forEach((el) => el.addEventListener("click", () => {
      const id = el.dataset.pickAnimal as AnimalId;
      if (!isAnimalUnlocked(id)) {
        const res = buyAnimalWithCoins(id);
        host.toast(res.msg, res.ok ? "good" : "warn");
        if (!res.ok) return;
      }
      draft.animal = id;
      saveDraft();
      renderProfile();
      refreshHub();
      host.toast(`Đã chọn ${ANIMALS[draft.animal].name}`, "good");
    }));
    return;
  }

  body.innerHTML = `
    <div class="acc-grid">
      <div class="acc-card">
        <h3>${icon("user", 18)}${tr("Tài khoản ZoozDays")}</h3>
        ${acc.mode === "account"
          ? `<p class="acc-status ok">${tr("Đang đăng nhập với")} <b>@${esc(acc.username)}</b></p>
             <p class="small">${tr("Tiến trình, tủ thú và thành tích được gắn với tài khoản này.")}</p>
             <div class="row"><button type="button" id="accLogout" class="danger">${icon("exit", 16)}${tr("Đăng xuất")}</button></div>`
          : `<p class="acc-status">${tr("Đang chơi ở chế độ")} <b>${tr("Khách (lưu cục bộ trên máy)")}</b></p>
             <p class="small">${tr("Đăng nhập hoặc tạo tài khoản để đồng bộ tên, tiến trình và bảng xếp hạng khi bật cơ sở dữ liệu.")}</p>
             <div class="row"><button type="button" id="accLogin" class="primary">${icon("key", 16)}${tr("Đăng nhập")}</button><button type="button" id="accReg" class="ok">${icon("plus", 16)}${tr("Tạo tài khoản")}</button></div>`}
      </div>
      <div class="acc-card">
        <h3>${icon("wallet", 18)}${tr("Ví Solana (Devnet)")}</h3>
        ${wState.address
          ? `<p class="acc-status ok">${esc(tr(`Đã kết nối ${getActiveWalletName() ?? "Ví Solana"}:`))} <b>${wState.address.slice(0, 6)}…${wState.address.slice(-6)}</b></p>
             <p class="small">${tr("Tự động đồng bộ tiến trình thử thách, skin NFT và nhận Huy hiệu Vô địch.")}</p>
             <div class="row"><button type="button" id="accSol" class="primary">${icon("coin", 16)}${tr("Nhận 1 SOL devnet")}</button><button type="button" id="accWDis" class="danger">${icon("exit", 16)}${tr("Đổi ví")}</button></div>`
          : `<p class="acc-status">${tr("Chưa liên kết ví Web3")}</p>
             <p class="small">${tr("Hỗ trợ Phantom, Solflare, Backpack, OKX… Kết nối ví (Devnet) để sở hữu skin NFT & nhận huy hiệu vô địch.")}</p>
             <div class="row"><button type="button" id="accSol" class="primary" ${wState.enabled ? "" : "disabled"}>${icon("wallet", 16)}${wState.enabled ? "Chọn ví Solana" : "Không khả dụng ở chế độ này"}</button></div>`}
      </div>
    </div>`;
  body.querySelector("#accLogin")?.addEventListener("click", () => openAuthModal("login"));
  body.querySelector("#accReg")?.addEventListener("click", () => openAuthModal("register"));
  body.querySelector("#accLogout")?.addEventListener("click", () => { logoutAccount(); host.toast(tr("Đã đăng xuất về chế độ Khách"), "info"); refreshHub(); renderProfile(); });
  body.querySelector("#accSol")?.addEventListener("click", () => host.walletAction?.());
  body.querySelector("#accWDis")?.addEventListener("click", () => host.walletDisconnect?.());
}
