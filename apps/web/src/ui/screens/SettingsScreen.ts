import { getLang, LANGS, setLang, tr, type Lang } from "../../i18n/i18n";
import { setVolumes } from "../../engine/audio";
import { KEYBIND_LIST, keyLabel, keybinds, mouseCode, renderKeycap, resetKeybinds, setCapturingKey, setKeybind, type KeyAction } from "../../state/keybinds";
import { applyPreset, saveGfx, saveSettings, setThermal, settings, type Quality } from "../../state/settings";
import { $, esc, uiHost } from "../dom";
import { icon, key } from "../icons";
import { openLayoutEditor } from "../hud/layout";
import { stepperHtml, wireStepper } from "../components/Stepper";
import { getLobby } from "./LobbyScreen";
import { go } from "../ui";

const kc = (t: string) => `<kbd class="kc"><b>${t}</b></kbd>`;

let setTab = "audio";
let setIds = { tabs: "setTabs", body: "setBody" };

const QUAL_OPTS: [string, string][] = [["low", "Thấp"], ["medium", "Vừa"], ["high", "Cao"], ["ultra", "Cực cao"]];
const FPS_OPTS: [number, string][] = [[0, "Không giới hạn"], [30, "30 FPS"], [60, "60 FPS"], [120, "120 FPS"]];
const SHAD_OPTS: [string, string][] = [["off", "Tắt"], ["low", "Thấp"], ["medium", "Vừa"], ["high", "Cao"]];
const WATER_OPTS: [string, string][] = [["simple", "Đơn giản"], ["standard", "Tiêu chuẩn"], ["high", "Cao"]];

export function setSettingsTab(t: string) { setTab = t; }
export function setSettingsTarget(tabs: string, body: string) { setIds = { tabs, body }; }

export function renderSettings() {
  const host = uiHost();
  $(setIds.tabs).querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.tab === setTab));
  const b = $(setIds.body);
  const tip = (t?: string) => (t ? `<span class="set-tip" tabindex="0" aria-label="${tr("Thông tin")}">${icon("info", 16)}<em>${t}</em></span>` : "");
  const slider = (k: "master" | "music" | "sfx", label: string) => `<label class="row2">${label}<input type="range" min="0" max="1" step="0.05" data-k="${k}" value="${settings[k]}" style="--p:${settings[k] * 100}%" /><span>${Math.round(settings[k] * 100)}%</span></label>`;
  const chk = (k: "showMinimap" | "oneHand" | "dynamicRes" | "invertY" | "showFps" | "bloom" | "grading" | "painterly" | "rim" | "outline" | "ambient" | "motionBlur" | "thermal" | "grabToggle" | "killcam" | "showPings" | "showBounty" | "touchSocial" | "reduceMotion" | "teamSymbols" | "telemetry", label: string, desc?: string) => `<label class="chk"><input type="checkbox" data-k="${k}" ${settings[k] ? "checked" : ""} /><span>${label}</span>${tip(desc)}</label>`;
  const FMT: Record<string, (v: number) => string> = { pct: (v) => `${Math.round(v * 100)}%`, x: (v) => `${v.toFixed(2)}×`, deg: (v) => `${Math.round(v)}°`, raw: (v) => String(v) };
  const rng = (k: "touchSensitivity" | "padDeadzone" | "renderScale" | "particles" | "fov" | "viewDist" | "motionBlurAmt" | "uiScale" | "touchScale", label: string, min: number, max: number, step: number, fmt: string, desc?: string) => `<label class="row2"><span class="row2-lbl">${label}${tip(desc)}</span><input type="range" min="${min}" max="${max}" step="${step}" data-k="${k}" data-fmt="${fmt}" value="${settings[k]}" style="--p:${((settings[k] - min) / (max - min)) * 100}%" /><span>${FMT[fmt](settings[k])}</span></label>`;

  if (setTab === "audio") b.innerHTML = slider("master", "Tổng") + slider("music", "Nhạc") + slider("sfx", "Âm hiệu");
  else if (setTab === "gfx") {
    const qLbl = settings.quality === "custom" ? "Tùy chỉnh" : (QUAL_OPTS.find(([v]) => v === settings.quality)?.[1] ?? "Cao");
    const fpsLbl = FPS_OPTS.find(([v]) => v === settings.fpsCap)?.[1] ?? "Không giới hạn";
    const shLbl = SHAD_OPTS.find(([v]) => v === settings.shadowQ)?.[1] ?? "Vừa";
    const wLbl = WATER_OPTS.find(([v]) => v === settings.water)?.[1] ?? "Tiêu chuẩn";
    b.innerHTML = `
      ${stepperHtml("quality", "Chất lượng", qLbl)}
      <h4 class="gh">${tr("Hình ảnh")}</h4>
      ${rng("renderScale", "Độ phân giải", 0.5, 1.5, 0.05, "x", "Tỉ lệ nét khung hình 3D; giảm xuống để tăng FPS")}
      <div class="row-chk">${chk("dynamicRes", "Tự chỉnh phân giải", "Tự động hạ độ phân giải khi FPS tụt để giữ mượt")}</div>
      ${rng("fov", "Góc nhìn", 60, 100, 1, "deg", "Độ rộng góc camera; cao hơn thấy rộng xung quanh hơn")}
      ${rng("viewDist", "Tầm nhìn", 0.4, 1.6, 0.05, "x", "Khoảng cách hiển thị vật thể xa trên bản đồ")}
      ${stepperHtml("fpsCap", "Giới hạn FPS", fpsLbl)}
      <h4 class="gh">${tr("Ánh sáng & bóng")}</h4>
      ${stepperHtml("shadowQ", "Bóng đổ", shLbl)}
      <div class="row-chk">${chk("rim", "Viền sáng", "Ánh sáng viền nổi bật nhân vật trong cảnh")}${chk("outline", "Viền đen", "Nét viền hoạt hình quanh thú và vật thể")}</div>
      <h4 class="gh">${tr("Hiệu ứng")}</h4>
      ${stepperHtml("water", "Nước biển", wLbl)}
      <div class="row-chk">${chk("motionBlur", "Mờ chuyển động", "Hiệu ứng mờ nhẹ khi xoay camera nhanh")}${chk("bloom", "Phát sáng", "Quầng sáng rực rỡ ở đèn, kỹ năng và kho báu")}${chk("grading", "Hiệu ứng màu", "Tăng tương phản màu sắc và làm tối nhẹ góc màn hình")}${chk("painterly", "Tranh sơn dầu", "Hậu kỳ Kuwahara + vân vải canvas kiểu tranh vẽ (tắt mặc định để tối đa FPS)")}${chk("ambient", "Hạt môi trường", "Bụi bay, đom đóm và hạt không khí theo chủ đề map")}</div>
      ${settings.motionBlur ? rng("motionBlurAmt", "Độ mờ", 0.05, 1, 0.05, "pct") : ""}
      ${rng("particles", "Hạt", 0.25, 2, 0.05, "x", "Mật độ hiệu ứng va chạm, vệt chân và vụ nổ")}
      <div class="row-chk">${chk("thermal", "Chống nóng (30 FPS)", "Giảm đồ họa và khóa 30 FPS giúp máy mát, tiết kiệm pin")}</div>`;
    wireStepper(b, "quality", QUAL_OPTS, settings.quality === "custom" ? "high" : settings.quality, (v) => { applyPreset(v as Exclude<Quality, "custom">); renderSettings(); });
    wireStepper(b, "fpsCap", FPS_OPTS, settings.fpsCap, (v) => { saveSettings({ fpsCap: v }); renderSettings(); });
    wireStepper(b, "shadowQ", SHAD_OPTS, settings.shadowQ, (v) => { saveGfx({ shadowQ: v as typeof settings.shadowQ }); renderSettings(); });
    wireStepper(b, "water", WATER_OPTS, settings.water, (v) => { saveGfx({ water: v as typeof settings.water }); renderSettings(); });
  } else if (setTab === "ctrl") {
    b.innerHTML = `<label class="row2"><span class="row2-lbl">${tr("Độ nhạy chuột")}${tip("Tốc độ xoay camera khi di chuyển chuột")}</span><input type="range" min="0.3" max="2.5" step="0.1" data-k="sensitivity" value="${settings.sensitivity}" style="--p:${((settings.sensitivity - 0.3) / 2.2) * 100}%" /><span>${settings.sensitivity.toFixed(1)}×</span></label>${matchMedia("(pointer:coarse)").matches ? rng("touchSensitivity", "Độ nhạy vuốt", 0.3, 2.5, 0.1, "x", "Tốc độ xoay camera khi vuốt màn hình") : ""}${rng("padDeadzone", "Vùng chết cần", 0.05, 0.4, 0.01, "pct", "Bỏ qua độ lệch nhỏ của cần analog tay cầm")}<div class="row-chk">${chk("invertY", "Đảo trục dọc", "Đẩy chuột lên để nhìn xuống và ngược lại")}${matchMedia("(pointer:coarse)").matches ? chk("grabToggle", "Chạm để giữ Chộp", "Chạm 1 lần để giữ tóm, chạm lại để thả") : ""}</div>
    ${matchMedia("(pointer:coarse)").matches ? `<table class="keys">${([
      [icon("gamepad", 30), "Di chuyển: cần trái"],
      [icon("eye", 30), "Xoay camera: vuốt nửa phải"],
      [icon("fist", 30), "Đấm"],
      [icon("ed-move", 30), "Tóm / chuyền rương"],
      [`<span style="display:inline-block;transform:rotate(180deg)">${icon("ed-under", 30)}</span>`, "Nhảy"],
      [icon("ed-under", 30), "Nhào lộn"],
      [icon("coin", 30), "Bán / cướp Kho Báu"],
      [icon("star", 30), "Emote"],
      [icon("list", 30), "Chat"],
      [icon("flag", 30), "Ping đồng đội"],
      [icon("question", 30), "Chat nhanh"],
    ] as const).map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join("")}</table>` : `
    <div class="kb-head">
      <h4 class="gh">${tr("Phím tắt (bấm để đổi)")}</h4>
      <button type="button" id="kbReset">${icon("return", 14)}${tr("Đặt lại")}</button>
    </div>
    <div class="kb-grid">${KEYBIND_LIST.map(({ action, label }) => `
      <div class="kb-row">
        <span class="kb-lbl">${esc(label)}</span>
        <button type="button" class="kb-btn" data-rebind="${action}" title="${tr("Bấm để đổi phím")}">${renderKeycap(keybinds[action], 26)}</button>
      </div>`).join("")}
      <div class="kb-row kb-fixed"><span class="kb-lbl">${tr("Xoay camera")}</span><span class="kb-val">${key("mouse_move", 26)}</span></div>
      <div class="kb-row kb-fixed"><span class="kb-lbl">${tr("Chat / Cài đặt trong trận")}</span><span class="kb-val">${kc("Enter")} ${kc("O")}</span></div>
    </div>
    <h4 class="gh">${tr(navigator.getGamepads?.().some(g => g) ? "Tay cầm (đang kết nối)" : "Tay cầm (chưa phát hiện)")}</h4>
    <table class="keys">${([
      [kc("Cần trái"), "Di chuyển"], [kc("Cần phải"), "Xoay camera"], [kc("A / ✕"), "Nhảy"], [kc("X / □"), "Đấm"], [kc("Y / △"), "Tóm"], [kc("B / ○"), "Nhào lộn"], [kc("RB / R1"), "Chạy"], [kc("Start"), "Cài đặt trong trận"],
    ] as const).map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join("")}</table>`}`;

    b.querySelector("#kbReset")?.addEventListener("click", () => {
      resetKeybinds();
      host.toast(tr("Đã khôi phục phím mặc định"), "good");
      renderSettings();
    });
    b.querySelectorAll<HTMLButtonElement>("[data-rebind]").forEach((btn) =>
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const action = btn.dataset.rebind as KeyAction;
        b.querySelectorAll<HTMLButtonElement>("[data-rebind]").forEach((x) => {
          x.classList.remove("wait");
          x.innerHTML = renderKeycap(keybinds[x.dataset.rebind as KeyAction], 26);
        });
        btn.classList.add("wait");
        btn.textContent = tr("Nhấn phím… (ESC huỷ)");
        setCapturingKey(true);
        const finish = (code: string | null) => {
          setCapturingKey(false);
          removeEventListener("keydown", onKey, true);
          removeEventListener("mousedown", onMouse, true);
          if (code) {
            const swapped = setKeybind(action, code);
            const actLbl = KEYBIND_LIST.find((x) => x.action === action)?.label ?? action;
            const swLbl = swapped ? KEYBIND_LIST.find((x) => x.action === swapped)?.label : null;
            host.toast(swLbl ? `Đã đổi "${actLbl}" → ${keyLabel(code)} (hoán đổi với "${swLbl}")` : `Đã đổi "${actLbl}" → ${keyLabel(code)}`, "good");
          }
          renderSettings();
        };
        const onKey = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); if (e.code === "Escape") return finish(null); finish(e.code); };
        const onMouse = (e: MouseEvent) => { e.preventDefault(); e.stopImmediatePropagation(); finish(mouseCode(e.button)); };
        setTimeout(() => { addEventListener("keydown", onKey, true); addEventListener("mousedown", onMouse, true); }, 0);
      }),
    );
  } else {
    const lobby = getLobby();
    const curLang = getLang();
    const langOpts: [Lang, string][] = LANGS.map((l) => [l.id, l.name]);
    const langLbl = LANGS.find((l) => l.id === curLang)?.name ?? "Tiếng Việt";
    b.innerHTML = `${stepperHtml("setLang", tr("Ngôn ngữ"), langLbl)}
    ${setIds.body !== "mBody" ? `<h4 class="gh">${tr("Hướng dẫn")}</h4><div class="row-chk"><button type="button" id="openGuide">${icon("book", 16)} ${tr("Hướng dẫn")}</button></div>` : ""}
    <h4 class="gh">${tr("Thông tin")}</h4><div class="row-chk">${chk("showMinimap", "Bản đồ nhỏ", "Hiển thị bản đồ thu nhỏ ở góc dưới phải")}${chk("showFps", "FPS & Ping", "Hiện tốc độ khung hình và độ trễ mạng")}${chk("telemetry", "Gửi dữ liệu hiệu năng", "Gửi số liệu FPS ẩn danh sau trận giúp tối ưu game")}</div>
    <h4 class="gh">${tr("Trong trận")}</h4><div class="row-chk">${chk("showPings", "Ping đồng đội", "Hiện điểm đánh dấu chiến thuật của đồng đội")}${chk("showBounty", "Vương miện thưởng", "Hiện vương miện trên đầu người bị treo thưởng")}${chk("killcam", "Killcam khi rơi", "Phát lại vài giây cuối khi bạn rơi khỏi bản đồ")}${matchMedia("(pointer:coarse)").matches ? chk("touchSocial", "Nút Ping & Chat nhanh", "Hiện nút Ping và Chat nhanh trên màn hình cảm ứng") : ""}</div>
    <h4 class="gh">${tr("Bố cục")}</h4><button id="openLayout">${icon("wrench", 16)}${tr("Tuỳ chỉnh bố cục nút")}</button>${setIds.body === "mBody" && lobby?.host === host.myId() ? `<h4 class="gh">${tr("Chủ phòng")}</h4><div class="row-chk"><button id="hPause">${tr("Tạm dừng donate")}</button><button id="hResume">${tr("Mở lại donate")}</button><button id="hCancel">${tr("Huỷ dự đoán")}</button><button id="hOverlay">${tr("Link OBS")}</button></div>` : ""}
    <h4 class="gh">${tr("Trợ năng")}</h4><div class="row-chk">${chk("reduceMotion", "Giảm rung & nháy", "Tắt rung camera và hiệu ứng dừng khung hình khi va chạm")}${chk("teamSymbols", "Ký hiệu đội (mù màu)", "Thêm biểu tượng hình học riêng cho từng màu đội")}${matchMedia("(pointer:coarse)").matches ? chk("oneHand", "Chế độ một tay", "Gom cần gạt và các nút hành động về phía ngón cái phải") : ""}</div>${rng("uiScale", "Cỡ giao diện", 0.85, 1.4, 0.05, "x", "Phóng to hoặc thu nhỏ toàn bộ HUD trong trận")}${matchMedia("(pointer:coarse)").matches ? rng("touchScale", "Cỡ nút cảm ứng", 0.8, 1.5, 0.05, "x", "Điều chỉnh kích thước các nút bấm cảm ứng") : ""}
    <h4 class="gh">${tr("Nguồn dữ liệu & Ghi công")}</h4><p class="small">${tr("Dữ liệu bản đồ địa lý:")} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors (ODbL 1.0)</a></p>
    <p class="small">${tr("Replay ở màn kết thúc · Camera tự do: WASD, Q/E, Shift.")}</p>`;
    wireStepper(b, "setLang", langOpts, curLang, (v) => { setLang(v); renderSettings(); });
  }

  b.querySelector("#openGuide")?.addEventListener("click", () => go("guide"));
  b.querySelector("#openLayout")?.addEventListener("click", () => openLayoutEditor());
  for (const [id, cmd] of [["hPause", "pauseDonate"], ["hResume", "resumeDonate"], ["hCancel", "cancelPredict"], ["hOverlay", "overlayLink"]] as const) {
    b.querySelector(`#${id}`)?.addEventListener("click", () => host.send({ t: "hostCmd", cmd }));
  }
  const GFX = new Set(["renderScale", "shadowQ", "water", "bloom", "grading", "painterly", "rim", "outline", "particles", "ambient", "viewDist"]);
  b.querySelectorAll<HTMLInputElement>("[data-k]").forEach((el) => {
    el.addEventListener("input", () => {
      const k = el.dataset.k as string;
      const v: number | boolean = el.type === "checkbox" ? el.checked : Number(el.value);
      if (k === "thermal") { setThermal(v as boolean); renderSettings(); }
      else if (GFX.has(k)) saveGfx({ [k]: v } as never);
      else saveSettings({ [k]: v } as never);
      if (el.type === "range") el.style.setProperty("--p", `${((Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100}%`);
      setVolumes(settings.master, settings.sfx, settings.music);
      const out = el.parentElement?.querySelector("span");
      if (out && typeof v === "number") out.textContent = k === "sensitivity" ? `${v.toFixed(1)}×` : FMT[el.dataset.fmt ?? "pct"](v);
    });
  });
}
