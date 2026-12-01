import { tr } from "../../i18n/i18n";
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
import {renderAlbum} from './challenges';
import {renderProfileAchievements,stopProfileAchievements} from './ProfileAchievements';
import {renderProfilePins} from '../components/ProfilePins';
import {renderProfileIdentity} from '../components/ProfileIdentity';
import '../../styles/profile-presentation.css';

export type ProfileTab = "overview" | "beast" | "account" | 'achievements' | 'album';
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
  stopProfileAchievements();
  document.getElementById('profileScr')?.classList.toggle('bb-locker-active',profileTab==='beast');
  document.dispatchEvent(new CustomEvent('bb:profile-tab',{detail:profileTab}));
  $("profileTabs").querySelectorAll<HTMLElement>("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === profileTab));
  const body = $("profileBody");
  if(profileTab==='achievements'){renderProfileAchievements(body);return;}
  if(profileTab==='album'){
    body.innerHTML=`<section><h3>${tr('Khoảnh khắc')}</h3><p>${tr('Chưa có ảnh trong album.')}</p></section><section data-beast-album></section>`;
    renderAlbum(body.querySelector<HTMLElement>('[data-beast-album]')!);return;
  }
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
            <button type="button" id="profAvUp" title="${tr("Tải ảnh đại diện cá nhân")}">${icon("plus", 12)}${tr("Đổi ảnh")}</button>
            ${customAv ? `<button type="button" id="profAvClr" title="${tr("Dùng lại ảnh thú mặc định")}">${icon("x", 12)}</button>` : ""}
          </div>
        </div>
        <div class="prof-meta">
          <div class="prof-name-row">
            <input id="profNameInp" maxlength="16" placeholder="${tr("Tên hiển thị (2–16 ký tự)")}" value="${esc(draft.name)}" />
            <button type="button" id="profNameSave" class="primary">${icon("check", 16)}${tr("Lưu tên")}</button>
          </div>
          <div class="prof-badges-row">
            <span class="prof-title-badge" style="--tc:${curT.color}">${icon("star", 13)} ${esc(curT.name)}</span>
            <span class="pill ok">${icon("coin", 14)} <b>${prog.coins}</b> ${tr("Xu")}</span>
            <span class="pill ${acc.mode === "account" ? "ok" : ""}">${icon("user", 14)} ${acc.mode === "account" ? `@${esc(acc.username)}` : "Khách"}</span>
            ${wState.address ? `<span class="pill ok">${icon("wallet", 14)} ${wState.address.slice(0, 4)}…${wState.address.slice(-4)}</span>` : ""}
          </div>
          <div class="prof-lv-wrap">
            <div class="prof-lv-head"><span><b>${tr(`Cấp ${lv.level}`)}</b> · ${lv.xpInLevel} / ${lv.xpNeed} EXP</span><small>${tr(`Lên cấp ${lv.level + 1}: thưởng +${nextLvCoin} Xu`)}</small><button type="button" data-ptab-go="achievements">${tr('Phần thưởng')}</button></div>
            <div class="prof-lv-bar"><i style="width:${Math.round(lv.progress * 100)}%"></i></div>
          </div>
          <div class="prof-quick-acts">
            <button type="button" data-ptab-go="beast">${icon("skin", 16)}${tr(`Tủ Thú (${prog.unlockedAnimals.length}/${totalAnimals})`)}</button>
            <button type="button" data-go="shopScr">${icon("shirt", 16)}${tr("Cửa hàng")}</button>
            <button type="button" data-ptab-go="account">${icon("lock", 16)}${tr("Tài khoản & Ví")}</button>
          </div>
        </div>
      </div>

      <div class="stat-grid">
        <div class="stat-card">${medal(1, 40)}<b>${stats.wins}</b><small>${tr("Chiến thắng")}</small></div>
        <div class="stat-card">${medal(2, 40)}<b>${stats.matches}</b><small>${tr("Trận đã chơi")}</small></div>
        <div class="stat-card">${medal(3, 40)}<b>${stats.sold}</b><small>${tr("Kho Báu đã bán")}</small></div>
        <div class="stat-card">${medal(4, 40)}<b>${prog.unlockedAnimals.length}/${totalAnimals}</b><small>${tr("Thú đã mở")}</small></div>
      </div>

      <div class="prof-pro-grid">
        <div class="prof-chart-card">
          <h4>${icon("bars", 15)}${tr("Biểu đồ phong độ")}</h4>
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

        <div class="prof-chart-card">
          <h4>${icon("star", 15)}${tr(`Danh hiệu (${TITLES.filter((t) => isTitleUnlocked(t.id)).length}/${TITLES.length})`)}</h4>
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
        <h4>${icon("list", 15)}${tr("Lịch sử đấu gần đây")}</h4>
        ${prog.history.length
          ? `<div class="hist-list">${prog.history.slice(0, 12).map((h) => `
              <div class="hist-row ${h.win ? "win" : "lose"}">
                <span class="hr-res">${h.win ? "THẮNG" : "THUA"}</span>
                <img src="${animalThumb(h.animal, 0)}" alt="" draggable="false" />
                <div class="hr-main"><b>${esc(MAPS[h.map]?.name ?? h.map)}</b><small>${esc(tr(`${ANIMALS[h.animal]?.name ?? h.animal} · ${h.sold} Kho Báu · ${h.steals} cướp · ${h.dazes} hạ gục`))}</small></div>
                <div class="hr-rw"><span class="rw-mini xp">+${h.xp} EXP</span><span class="rw-mini coin">${tr(`+${h.coins} Xu`)}</span>${h.levelUps ? `<span class="rw-mini lvup">${tr("Lên cấp!")}</span>` : ""}</div>
                <span class="hr-time">${fmtAgo(h.at)}</span>
              </div>`).join("")}</div>`
          : `<p class="small">${tr("Chưa có lịch sử đấu. Hãy vào trận để nhận EXP, Xu và mở khóa thú mới!")}</p>`}
      </div>

      <div class="prof-sec">
        <h4>${icon("trophy", 15)}${tr("Huy hiệu vô địch (NFT)")}</h4>
        ${badges.length
          ? `<div class="badge-list">${badges.map((a, i) => `<a class="badge-chip" href="${explorerUrl("address", a, wState.cluster)}" target="_blank">${medal(1, 24)}${tr(`Huy hiệu #${i + 1}`)}</a>`).join("")}</div>`
          : `<p class="small">${tr("Thắng một trận khi đã liên kết ví để nhận Huy hiệu Vô địch soulbound.")}</p>`}
      </div>`;

    const identity=document.createElement('section');body.prepend(identity);renderProfileIdentity(identity);
    const pins=document.createElement('section');pins.setAttribute('data-profile-pins','');
    body.querySelector('.prof-hero')?.after(pins);renderProfilePins(pins);
    const inp = body.querySelector<HTMLInputElement>("#profNameInp")!;
    inp.addEventListener("input", () => { const c = cleanName(inp.value); if (c !== inp.value) inp.value = c; });
    inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") body.querySelector<HTMLButtonElement>("#profNameSave")?.click(); });
    body.querySelector("#profNameSave")!.addEventListener("click", () => {
      const v = cleanName(inp.value).trim();
      if (v.length < 2) return host.toast(tr("Tên cần 2–16 ký tự"), "warn");
      draft.name = v; saveDraft(); host.toast(tr("Đã lưu tên hiển thị"), "good");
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
        host.toast(tr("Đã cập nhật ảnh đại diện cá nhân!"), "good");
      } catch { host.toast(tr("Không thể đọc file ảnh này"), "warn"); }
    });
    body.querySelector("#profAvClr")?.addEventListener("click", () => {
      setUserAvatar(null);
      refreshHub();
      renderProfile();
      host.toast(tr("Đã khôi phục ảnh thú mặc định"), "info");
    });
    body.querySelectorAll<HTMLElement>("[data-ptab-go]").forEach((b) => b.addEventListener("click", () => { profileTab = b.dataset.ptabGo as ProfileTab; renderProfile(); }));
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
    let stored:unknown;try{stored=JSON.parse(localStorage.getItem('bb.favoriteAnimals')??'[]');}catch{stored=[];}
    const favorites=new Set(Array.isArray(stored)?stored.filter((id):id is AnimalId=>typeof id==='string'&&Object.hasOwn(ANIMALS,id)):[]);
    let pinned:AnimalId|undefined;
    try{const value=localStorage.getItem('bb.pinnedAnimal');if(value&&Object.hasOwn(ANIMALS,value)&&isAnimalUnlocked(value as AnimalId))pinned=value as AnimalId;}catch{}
    const animals=(Object.keys(ANIMALS) as AnimalId[]).sort((a,b)=>Number(b===pinned)-Number(a===pinned));
    const curFrame = loadout.frame ? FRAMES[loadout.frame]?.name : "Mặc định";
    const curFx = Object.values(loadout.fxSlots).map(id => tr(FX[id].name)).join(" · ") || tr("Không");
    body.innerHTML = `
      <div class="locker-bar">
        <span>${tr("Đang chọn:")} <b>${esc(ANIMALS[draft.animal].name)}</b> ${tr("· Đã mở:")} <b>${prog.unlockedAnimals.length}/${totalAnimals}</b> ${tr("· Ví:")} <b>${tr(`${prog.coins} Xu`)}</b> ${tr("· Khung:")} <b>${esc(curFrame)}</b> ${tr("· Hiệu ứng:")} <b>${esc(curFx)}</b></span>
        <button type="button" data-go="shopScr">${icon("shirt", 16)}${tr("Cửa hàng")}</button>
      </div>
      <div class="beast-grid">${animals.map((id) => animalCard(id, id === draft.animal)).join("")}</div>`;
    wireSpin(body);
    const info=document.createElement('aside');info.className='bb-locker-details';
    info.innerHTML=`<h2>${esc(ANIMALS[draft.animal].name)}</h2><b>${esc(ANIMALS[draft.animal].role)}</b><div class="bb-locker-passive bb-tip" tabindex="0" data-tip="${esc(tr(ANIMALS[draft.animal].passive))}"><p>${esc(tr(ANIMALS[draft.animal].passive))}</p></div><div class="bb-locker-actions"><button type="button" data-go="shopScr">${tr('Đổi skin')}</button><button type="button" data-favorite aria-pressed="${favorites.has(draft.animal)}">${favorites.has(draft.animal)?'★':'☆'} ${tr('Yêu thích')}</button><button type="button" data-pin-animal class="bb-tip" data-tip="${tr('Ghim')}" aria-label="${tr('Ghim')}" aria-pressed="${pinned===draft.animal}">📌</button></div>`;
    body.prepend(info);
    body.querySelectorAll<HTMLElement>('[data-animal]').forEach(card=>card.classList.toggle('bb-favorite',favorites.has(card.dataset.animal as AnimalId)));
    body.querySelectorAll<HTMLElement>('[data-animal]').forEach(card=>card.classList.toggle('bb-pinned',card.dataset.animal===pinned));
    info.querySelector<HTMLButtonElement>('[data-pin-animal]')!.onclick=()=>{
      try{if(pinned===draft.animal)localStorage.removeItem('bb.pinnedAnimal');else localStorage.setItem('bb.pinnedAnimal',draft.animal);}catch{}
      renderProfile();
    };
    info.querySelector<HTMLButtonElement>('[data-favorite]')!.onclick=()=>{
      if(favorites.has(draft.animal))favorites.delete(draft.animal);else favorites.add(draft.animal);
      try{localStorage.setItem('bb.favoriteAnimals',JSON.stringify([...favorites]));}catch{}
      renderProfile();
    };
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
        <h3>${icon("user", 18)}${tr("Tài khoản Bandit Beasts")}</h3>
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
  body.querySelector("#accLogout")?.addEventListener("click", () => { logoutAccount(); host.toast(tr("Đã đăng xuất về chế độ Khách"), "info"); refreshHub(); });
  body.querySelector("#accSol")?.addEventListener("click", () => host.walletAction?.());
  body.querySelector("#accWDis")?.addEventListener("click", () => host.walletDisconnect?.());
}
