import { ANIMALS, FRAMES, FX, MAPS, TITLES, levelUpCoinReward, type AnimalId, type TitleId } from "@bb/shared";
import { animalThumb } from "../../engine/thumbs";
import { getAccount, loginAccount, logoutAccount, registerAccount } from "../../services/auth";
import { explorerUrl, getActiveWalletName } from "../../services/wallet";
import { loadout, stats } from "../../state/loadout";
import { buyAnimalWithCoins, compressAvatarFile, currentTitle, getLevelInfo, getUserAvatar, isAnimalUnlocked, isTitleUnlocked, prog, setTitle, setUserAvatar } from "../../state/progression";
import { $, cleanName, draft, esc, saveDraft, uiHost } from "../dom";
import { icon, medal } from "../icons";
import { animalCard, wireSpin } from "../components/BeastCard";
import { modal } from "../components/Modal";
import { refreshHub } from "./HomeHub";

export type ProfileTab = "overview" | "beast" | "account";
let profileTab: ProfileTab = "overview";

export function setProfileTab(t: ProfileTab) { profileTab = t; }

const fmtAgo = (ts: number) => {
  const m = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (m < 1) return "Vừa xong";
  if (m < 60) return `${m}p trước`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}g trước` : `${Math.floor(h / 24)}n trước`;
};

export function openAuthModal(mode: "login" | "register") {
  const isReg = mode === "register";
  void modal<void>(
    `<div class="modal-head"><h3>${isReg ? "Tạo tài khoản Bandit Beasts" : "Đăng nhập tài khoản"}</h3><button type="button" class="sq" id="aClose">${icon("x", 16)}</button></div>
     <p class="small">Lưu tiến trình, thử thách, tủ thú và hạng ELO đồng bộ trên mọi thiết bị khi kết nối DB.</p>
     <div class="field"><label>Tên đăng nhập</label><input id="aUser" maxlength="20" placeholder="3–20 ký tự (chữ, số, _)" autocomplete="username" /></div>
     <div class="field"><label>Mật khẩu</label><input id="aPass" type="password" maxlength="64" placeholder="Tối thiểu 6 ký tự" autocomplete="${isReg ? "new-password" : "current-password"}" /></div>
     ${isReg ? `<div class="field"><label>Nhập lại mật khẩu</label><input id="aPass2" type="password" maxlength="64" placeholder="Nhập lại mật khẩu" autocomplete="new-password" /></div>` : ""}
     <div id="aMsg" class="auth-msg hidden"></div>
     <div class="row modal-foot"><button type="button" id="aCancel">Huỷ</button><button type="button" id="aSubmit" class="primary">${isReg ? "Đăng ký" : "Đăng nhập"}</button></div>`,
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

export function renderProfile() {
  $("profileTabs").querySelectorAll<HTMLElement>("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === profileTab));
  const body = $("profileBody");
  const acc = getAccount();
  const host = uiHost();
  const wState = host.walletState?.() ?? { address: null, enabled: false, cluster: "devnet" };
  const totalAnimals = Object.keys(ANIMALS).length;

  if (profileTab === "overview") {
    const badges: string[] = wState.address ? JSON.parse(localStorage.getItem(`bb.badges.${wState.address}`) ?? "[]") : [];
    const winRate = stats.matches > 0 ? Math.round((stats.wins / stats.matches) * 100) : 0;
    const lv = getLevelInfo();
    const curT = currentTitle();
    const nextLvCoin = levelUpCoinReward(lv.level + 1);
    const recent10 = prog.history.slice(0, 10).reverse();
    const maxXp = Math.max(100, ...recent10.map((h) => h.xp));

    const customAv = getUserAvatar();
    body.innerHTML = `
      <div class="prof-hero">
        <div class="prof-av-wrap">
          <img class="prof-av" src="${customAv || animalThumb(draft.animal, 0)}" alt="" draggable="false" />
          <span class="prof-beast-badge">Lv.${lv.level} · ${esc(ANIMALS[draft.animal].name)}</span>
          <div class="prof-av-acts">
            <input id="profAvFile" type="file" accept="image/*" hidden />
            <button type="button" id="profAvUp" title="Tải ảnh đại diện cá nhân">${icon("plus", 12)}Đổi ảnh</button>
            ${customAv ? `<button type="button" id="profAvClr" title="Dùng lại ảnh thú mặc định">${icon("x", 12)}</button>` : ""}
          </div>
        </div>
        <div class="prof-meta">
          <div class="prof-name-row">
            <input id="profNameInp" maxlength="16" placeholder="Tên hiển thị (2–16 ký tự)" value="${esc(draft.name)}" />
            <button type="button" id="profNameSave" class="primary">${icon("check", 16)}Lưu tên</button>
          </div>
          <div class="prof-badges-row">
            <span class="prof-title-badge" style="--tc:${curT.color}">${icon("star", 13)} ${esc(curT.name)}</span>
            <span class="pill ok">${icon("coin", 14)} <b>${prog.coins}</b> Xu</span>
            <span class="pill ${acc.mode === "account" ? "ok" : ""}">${icon("user", 14)} ${acc.mode === "account" ? `@${esc(acc.username)}` : "Khách"}</span>
            ${wState.address ? `<span class="pill ok">${icon("wallet", 14)} ${wState.address.slice(0, 4)}…${wState.address.slice(-4)}</span>` : ""}
          </div>
          <div class="prof-lv-wrap">
            <div class="prof-lv-head"><span><b>Cấp ${lv.level}</b> · ${lv.xpInLevel} / ${lv.xpNeed} EXP</span><small>Lên cấp ${lv.level + 1}: thưởng +${nextLvCoin} Xu</small></div>
            <div class="prof-lv-bar"><i style="width:${Math.round(lv.progress * 100)}%"></i></div>
          </div>
          <div class="prof-quick-acts">
            <button type="button" data-ptab-go="beast">${icon("skin", 16)}Tủ Thú (${prog.unlockedAnimals.length}/${totalAnimals})</button>
            <button type="button" data-go="shopScr">${icon("shirt", 16)}Cửa hàng</button>
            <button type="button" data-ptab-go="account">${icon("lock", 16)}Tài khoản & Ví</button>
          </div>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card">${medal(1, 40)}<b>${stats.wins}</b><small>Chiến thắng</small></div>
        <div class="stat-card">${medal(2, 40)}<b>${stats.matches}</b><small>Trận đã chơi</small></div>
        <div class="stat-card">${medal(3, 40)}<b>${stats.sold}</b><small>Kho Báu đã bán</small></div>
        <div class="stat-card">${medal(4, 40)}<b>${prog.unlockedAnimals.length}/${totalAnimals}</b><small>Thú đã mở</small></div>
      </div>

      <div class="prof-pro-grid">
        <div class="prof-chart-card">
          <h4>${icon("bars", 15)}Biểu đồ phong độ</h4>
          <div class="prof-chart-row">
            <div class="win-donut" style="--wr:${winRate * 3.6}deg">
              <div><b>${winRate}%</b><small>Tỉ lệ thắng</small></div>
            </div>
            <div class="hist-bars-wrap">
              <div class="small">EXP 10 trận gần nhất (Xanh = Thắng · Đỏ = Thua)</div>
              <div class="hist-bars">
                ${recent10.length
                  ? recent10.map((h) => `<div class="hbar ${h.win ? "w" : "l"}" style="--h:${Math.max(14, Math.round((h.xp / maxXp) * 100))}%" title="${MAPS[h.map]?.name ?? h.map} · ${h.win ? "Thắng" : "Thua"} · +${h.xp} EXP · +${h.coins} Xu"><i></i><span>${h.win ? "W" : "L"}</span></div>`).join("")
                  : `<span class="small">Chơi trận đầu tiên để ghi biểu đồ phong độ</span>`}
              </div>
            </div>
          </div>
        </div>

        <div class="prof-chart-card">
          <h4>${icon("star", 15)}Danh hiệu (${TITLES.filter((t) => isTitleUnlocked(t.id)).length}/${TITLES.length})</h4>
          <div class="title-grid">
            ${TITLES.map((t) => {
              const un = isTitleUnlocked(t.id);
              const eq = prog.title === t.id;
              return `<button type="button" class="title-chip ${eq ? "on" : ""} ${un ? "" : "lk"}" data-title="${t.id}" style="--tc:${t.color}" title="${esc(t.cond)}">
                <b>${un ? icon(eq ? "check" : "star", 12) : icon("lock", 12)} ${esc(t.name)}</b>
                <small>${un ? (eq ? "Đang dùng" : "Bấm để gắn") : esc(t.cond)}</small>
              </button>`;
            }).join("")}
          </div>
        </div>
      </div>

      <div class="prof-sec">
        <h4>${icon("list", 15)}Lịch sử đấu gần đây</h4>
        ${prog.history.length
          ? `<div class="hist-list">${prog.history.slice(0, 12).map((h) => `
              <div class="hist-row ${h.win ? "win" : "lose"}">
                <span class="hr-res">${h.win ? "THẮNG" : "THUA"}</span>
                <img src="${animalThumb(h.animal, 0)}" alt="" draggable="false" />
                <div class="hr-main"><b>${esc(MAPS[h.map]?.name ?? h.map)}</b><small>${esc(ANIMALS[h.animal]?.name ?? h.animal)} · ${h.sold} Kho Báu · ${h.steals} cướp · ${h.dazes} hạ gục</small></div>
                <div class="hr-rw"><span class="rw-mini xp">+${h.xp} EXP</span><span class="rw-mini coin">+${h.coins} Xu</span>${h.levelUps ? `<span class="rw-mini lvup">Lên cấp!</span>` : ""}</div>
                <span class="hr-time">${fmtAgo(h.at)}</span>
              </div>`).join("")}</div>`
          : `<p class="small">Chưa có lịch sử đấu. Hãy vào trận để nhận EXP, Xu và mở khóa thú mới!</p>`}
      </div>

      <div class="prof-sec">
        <h4>${icon("trophy", 15)}Huy hiệu vô địch (NFT)</h4>
        ${badges.length
          ? `<div class="badge-list">${badges.map((a, i) => `<a class="badge-chip" href="${explorerUrl("address", a, wState.cluster)}" target="_blank">${medal(1, 24)}Huy hiệu #${i + 1}</a>`).join("")}</div>`
          : `<p class="small">Thắng một trận khi đã liên kết ví để nhận Huy hiệu Vô địch soulbound.</p>`}
      </div>`;

    const inp = body.querySelector<HTMLInputElement>("#profNameInp")!;
    inp.addEventListener("input", () => { const c = cleanName(inp.value); if (c !== inp.value) inp.value = c; });
    inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") body.querySelector<HTMLButtonElement>("#profNameSave")?.click(); });
    body.querySelector("#profNameSave")!.addEventListener("click", () => {
      const v = cleanName(inp.value).trim();
      if (v.length < 2) return host.toast("Tên cần 2–16 ký tự", "warn");
      draft.name = v; saveDraft(); host.toast("Đã lưu tên hiển thị", "good");
    });
    body.querySelector("#profAvUp")?.addEventListener("click", () => body.querySelector<HTMLInputElement>("#profAvFile")?.click());
    body.querySelector<HTMLInputElement>("#profAvFile")?.addEventListener("change", async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      if (!f) return;
      try {
        const dataUrl = await compressAvatarFile(f);
        setUserAvatar(dataUrl);
        refreshHub();
        renderProfile();
        host.toast("Đã cập nhật ảnh đại diện cá nhân!", "good");
      } catch { host.toast("Không thể đọc file ảnh này", "warn"); }
    });
    body.querySelector("#profAvClr")?.addEventListener("click", () => {
      setUserAvatar(null);
      refreshHub();
      renderProfile();
      host.toast("Đã khôi phục ảnh thú mặc định", "info");
    });
    body.querySelectorAll<HTMLElement>("[data-ptab-go]").forEach((b) => b.addEventListener("click", () => { profileTab = b.dataset.ptabGo as ProfileTab; renderProfile(); }));
    body.querySelectorAll<HTMLElement>("[data-title]").forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.title as TitleId;
        if (setTitle(id)) { host.toast("Đã trang bị danh hiệu!", "good"); renderProfile(); }
        else host.toast("Chưa đủ điều kiện mở khóa danh hiệu này", "warn");
      }),
    );
    return;
  }

  if (profileTab === "beast") {
    const curFrame = loadout.frame ? FRAMES[loadout.frame]?.name : "Mặc định";
    const curFx = loadout.fx ? FX[loadout.fx]?.name : "Không";
    body.innerHTML = `
      <div class="locker-bar">
        <span>Đang chọn: <b>${esc(ANIMALS[draft.animal].name)}</b> · Đã mở: <b>${prog.unlockedAnimals.length}/${totalAnimals}</b> · Ví: <b>${prog.coins} Xu</b> · Khung: <b>${esc(curFrame)}</b> · Hiệu ứng: <b>${esc(curFx)}</b></span>
        <button type="button" data-go="shopScr">${icon("shirt", 16)}Cửa hàng</button>
      </div>
      <div class="beast-grid">${(Object.keys(ANIMALS) as AnimalId[]).map((id) => animalCard(id, id === draft.animal)).join("")}</div>`;
    wireSpin(body);
    body.querySelectorAll<HTMLElement>("[data-animal]").forEach((el) =>
      el.addEventListener("click", () => {
        const id = el.dataset.animal as AnimalId;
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
      }),
    );
    return;
  }

  body.innerHTML = `
    <div class="acc-grid">
      <div class="acc-card">
        <h3>${icon("user", 18)}Tài khoản Bandit Beasts</h3>
        ${acc.mode === "account"
          ? `<p class="acc-status ok">Đang đăng nhập với <b>@${esc(acc.username)}</b></p>
             <p class="small">Tiến trình, tủ thú và thành tích được gắn với tài khoản này.</p>
             <div class="row"><button type="button" id="accLogout" class="danger">${icon("exit", 16)}Đăng xuất</button></div>`
          : `<p class="acc-status">Đang chơi ở chế độ <b>Khách (lưu cục bộ trên máy)</b></p>
             <p class="small">Đăng nhập hoặc tạo tài khoản để đồng bộ tên, tiến trình và bảng xếp hạng khi bật cơ sở dữ liệu.</p>
             <div class="row"><button type="button" id="accLogin" class="primary">${icon("key", 16)}Đăng nhập</button><button type="button" id="accReg" class="ok">${icon("plus", 16)}Tạo tài khoản</button></div>`}
      </div>
      <div class="acc-card">
        <h3>${icon("wallet", 18)}Ví Solana (Devnet)</h3>
        ${wState.address
          ? `<p class="acc-status ok">Đã kết nối ${esc(getActiveWalletName() ?? "Ví Solana")}: <b>${wState.address.slice(0, 6)}…${wState.address.slice(-6)}</b></p>
             <p class="small">Tự động đồng bộ tiến trình thử thách, skin NFT và nhận Huy hiệu Vô địch.</p>
             <div class="row"><button type="button" id="accSol" class="primary">${icon("coin", 16)}Nhận 1 SOL devnet</button><button type="button" id="accWDis" class="danger">${icon("exit", 16)}Đổi ví</button></div>`
          : `<p class="acc-status">Chưa liên kết ví Web3</p>
             <p class="small">Hỗ trợ Phantom, Solflare, Backpack, OKX… Kết nối ví (Devnet) để sở hữu skin NFT & nhận huy hiệu vô địch.</p>
             <div class="row"><button type="button" id="accSol" class="primary" ${wState.enabled ? "" : "disabled"}>${icon("wallet", 16)}${wState.enabled ? "Chọn ví Solana" : "Không khả dụng ở chế độ này"}</button></div>`}
      </div>
    </div>`;
  body.querySelector("#accLogin")?.addEventListener("click", () => openAuthModal("login"));
  body.querySelector("#accReg")?.addEventListener("click", () => openAuthModal("register"));
  body.querySelector("#accLogout")?.addEventListener("click", () => { logoutAccount(); host.toast("Đã đăng xuất về chế độ Khách", "info"); refreshHub(); });
  body.querySelector("#accSol")?.addEventListener("click", () => host.walletAction?.());
  body.querySelector("#accWDis")?.addEventListener("click", () => host.walletDisconnect?.());
}
