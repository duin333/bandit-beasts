import { ANIMALS, FRAMES, FX, type AnimalId } from "@bb/shared";
import { animalThumb } from "../../engine/thumbs";
import { getAccount, loginAccount, logoutAccount, registerAccount } from "../../services/auth";
import { explorerUrl, getActiveWalletName } from "../../services/wallet";
import { loadout, stats } from "../../state/loadout";
import { $, cleanName, draft, esc, saveDraft, uiHost } from "../dom";
import { icon, medal } from "../icons";
import { animalCard, wireSpin } from "../components/BeastCard";
import { modal } from "../components/Modal";
import { refreshHub } from "./HomeHub";

export type ProfileTab = "overview" | "beast" | "account";
let profileTab: ProfileTab = "overview";

export function setProfileTab(t: ProfileTab) { profileTab = t; }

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

  if (profileTab === "overview") {
    const badges: string[] = wState.address ? JSON.parse(localStorage.getItem(`bb.badges.${wState.address}`) ?? "[]") : [];
    const winRate = stats.matches > 0 ? Math.round((stats.wins / stats.matches) * 100) : 0;
    body.innerHTML = `
      <div class="prof-hero">
        <div class="prof-av-wrap">
          <img class="prof-av" src="${animalThumb(draft.animal, 0)}" alt="" draggable="false" />
          <span class="prof-beast-badge">${esc(ANIMALS[draft.animal].name)}</span>
        </div>
        <div class="prof-meta">
          <div class="prof-name-row">
            <input id="profNameInp" maxlength="16" placeholder="Tên hiển thị (2–16 ký tự)" value="${esc(draft.name)}" />
            <button type="button" id="profNameSave" class="primary">${icon("check", 16)}Lưu tên</button>
          </div>
          <div class="prof-badges-row">
            <span class="pill ${acc.mode === "account" ? "ok" : ""}">${icon("user", 14)} ${acc.mode === "account" ? `@${esc(acc.username)}` : "Chế độ Khách"}</span>
            <span class="pill">${icon("trophy", 14)} Tỉ lệ thắng ${winRate}%</span>
            ${wState.address ? `<span class="pill ok">${icon("wallet", 14)} ${wState.address.slice(0, 4)}…${wState.address.slice(-4)}</span>` : ""}
          </div>
          <div class="prof-quick-acts">
            <button type="button" data-ptab-go="beast">${icon("skin", 16)}Đổi Thú</button>
            <button type="button" data-go="shopScr">${icon("shirt", 16)}Cửa hàng</button>
            <button type="button" data-ptab-go="account">${icon("lock", 16)}Tài khoản & Ví</button>
          </div>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-card">${medal(1, 44)}<b>${stats.wins}</b><small>Chiến thắng</small></div>
        <div class="stat-card">${medal(2, 44)}<b>${stats.matches}</b><small>Trận đã chơi</small></div>
        <div class="stat-card">${medal(3, 44)}<b>${stats.sold}</b><small>Kho Báu đã bán</small></div>
        <div class="stat-card">${medal(4, 44)}<b>${stats.challenges}</b><small>Thử thách xong</small></div>
      </div>
      <div class="prof-sec">
        <h4>${icon("trophy", 16)}Huy hiệu vô địch</h4>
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
    body.querySelectorAll<HTMLElement>("[data-ptab-go]").forEach((b) => b.addEventListener("click", () => { profileTab = b.dataset.ptabGo as ProfileTab; renderProfile(); }));
    return;
  }

  if (profileTab === "beast") {
    const curFrame = loadout.frame ? FRAMES[loadout.frame]?.name : "Mặc định";
    const curFx = loadout.fx ? FX[loadout.fx]?.name : "Không";
    body.innerHTML = `
      <div class="locker-bar">
        <span>Đang chọn: <b>${esc(ANIMALS[draft.animal].name)}</b> · Khung: <b>${esc(curFrame)}</b> · Hiệu ứng: <b>${esc(curFx)}</b></span>
        <button type="button" data-go="shopScr">${icon("shirt", 16)}Tuỳ biến thêm</button>
      </div>
      <div class="beast-grid">${(Object.keys(ANIMALS) as AnimalId[]).map((id) => animalCard(id, id === draft.animal)).join("")}</div>`;
    wireSpin(body);
    body.querySelectorAll<HTMLElement>("[data-animal]").forEach((el) =>
      el.addEventListener("click", () => {
        draft.animal = el.dataset.animal as AnimalId;
        saveDraft();
        renderProfile();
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
