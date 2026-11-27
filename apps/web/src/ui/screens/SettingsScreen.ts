import { setVolumes } from "../../engine/audio";
import { KEYBIND_LIST, keyLabel, keybinds, mouseCode, renderKeycap, resetKeybinds, setCapturingKey, setKeybind, type KeyAction } from "../../state/keybinds";
import { applyPreset, saveGfx, saveSettings, setThermal, settings, type Quality } from "../../state/settings";
import { $, esc, uiHost } from "../dom";
import { icon, key } from "../icons";
import { openLayoutEditor } from "../hud/layout";
import { stepperHtml, wireStepper } from "../components/Stepper";
import { getLobby } from "./LobbyScreen";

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
  const slider = (k: "master" | "music" | "sfx", label: string) => `<label class="row2">${label}<input type="range" min="0" max="1" step="0.05" data-k="${k}" value="${settings[k]}" style="--p:${settings[k] * 100}%" /><span>${Math.round(settings[k] * 100)}%</span></label>`;
  const chk = (k: "showMinimap" | "oneHand" | "dynamicRes" | "invertY" | "showFps" | "bloom" | "grading" | "rim" | "outline" | "ambient" | "motionBlur" | "thermal" | "grabToggle" | "killcam" | "showPings" | "showBounty" | "touchSocial" | "reduceMotion" | "teamSymbols" | "telemetry", label: string) => `<label class="chk"><input type="checkbox" data-k="${k}" ${settings[k] ? "checked" : ""} /> ${label}</label>`;
  const FMT: Record<string, (v: number) => string> = { pct: (v) => `${Math.round(v * 100)}%`, x: (v) => `${v.toFixed(2)}×`, deg: (v) => `${Math.round(v)}°`, raw: (v) => String(v) };
  const rng = (k: "touchSensitivity" | "padDeadzone" | "renderScale" | "particles" | "fov" | "viewDist" | "motionBlurAmt" | "uiScale" | "touchScale", label: string, min: number, max: number, step: number, fmt: string) => `<label class="row2">${label}<input type="range" min="${min}" max="${max}" step="${step}" data-k="${k}" data-fmt="${fmt}" value="${settings[k]}" style="--p:${((settings[k] - min) / (max - min)) * 100}%" /><span>${FMT[fmt](settings[k])}</span></label>`;

  if (setTab === "audio") b.innerHTML = slider("master", "Tổng") + slider("music", "Nhạc") + slider("sfx", "Âm hiệu");
  else if (setTab === "gfx") {
    const qLbl = settings.quality === "custom" ? "Tùy chỉnh" : (QUAL_OPTS.find(([v]) => v === settings.quality)?.[1] ?? "Cao");
    const fpsLbl = FPS_OPTS.find(([v]) => v === settings.fpsCap)?.[1] ?? "Không giới hạn";
    const shLbl = SHAD_OPTS.find(([v]) => v === settings.shadowQ)?.[1] ?? "Vừa";
    const wLbl = WATER_OPTS.find(([v]) => v === settings.water)?.[1] ?? "Tiêu chuẩn";
    b.innerHTML = `
      ${stepperHtml("quality", "Chất lượng", qLbl)}
      <h4 class="gh">Hình ảnh</h4>
      ${rng("renderScale", "Độ phân giải", 0.5, 1.5, 0.05, "x")}
      ${chk("dynamicRes", "Tự giảm độ phân giải")}
      ${rng("fov", "Góc nhìn", 60, 100, 1, "deg")}
      ${rng("viewDist", "Tầm nhìn", 0.4, 1.6, 0.05, "x")}
      ${stepperHtml("fpsCap", "Giới hạn FPS", fpsLbl)}
      <h4 class="gh">Ánh sáng & bóng</h4>
      ${stepperHtml("shadowQ", "Bóng đổ", shLbl)}
      ${chk("rim", "Viền sáng")}${chk("outline", "Viền đen")}
      <h4 class="gh">Hiệu ứng</h4>
      ${stepperHtml("water", "Nước biển", wLbl)}
      ${chk("motionBlur", "Mờ chuyển động")}${settings.motionBlur ? rng("motionBlurAmt", "Độ mờ", 0.05, 1, 0.05, "pct") : ""}${chk("bloom", "Phát sáng")}${chk("grading", "Chỉnh màu & vignette")}${chk("ambient", "Bụi / đom đóm trong không khí")}
      ${rng("particles", "Hạt", 0.25, 2, 0.05, "x")}
      ${chk("thermal", "Chế độ chống nóng máy (nhẹ + 30 FPS)")}`;
    wireStepper(b, "quality", QUAL_OPTS, settings.quality === "custom" ? "high" : settings.quality, (v) => { applyPreset(v as Exclude<Quality, "custom">); renderSettings(); });
    wireStepper(b, "fpsCap", FPS_OPTS, settings.fpsCap, (v) => { saveSettings({ fpsCap: v }); renderSettings(); });
    wireStepper(b, "shadowQ", SHAD_OPTS, settings.shadowQ, (v) => { saveGfx({ shadowQ: v as typeof settings.shadowQ }); renderSettings(); });
    wireStepper(b, "water", WATER_OPTS, settings.water, (v) => { saveGfx({ water: v as typeof settings.water }); renderSettings(); });
  } else if (setTab === "ctrl") {
    b.innerHTML = `<label class="row2">Độ nhạy chuột<input type="range" min="0.3" max="2.5" step="0.1" data-k="sensitivity" value="${settings.sensitivity}" style="--p:${((settings.sensitivity - 0.3) / 2.2) * 100}%" /><span>${settings.sensitivity.toFixed(1)}×</span></label>${matchMedia("(pointer:coarse)").matches ? rng("touchSensitivity", "Độ nhạy vuốt", 0.3, 2.5, 0.1, "x") : ""}${rng("padDeadzone", "Vùng chết cần analog", 0.05, 0.4, 0.01, "pct")}${chk("invertY", "Đảo trục dọc")}${matchMedia("(pointer:coarse)").matches ? chk("grabToggle", "Nút Chộp: chạm để giữ / chạm lại để thả") : ""}
    ${matchMedia("(pointer:coarse)").matches ? `<table class="keys">${([
      [icon("gamepad", 30), "Di chuyển: cần trái"],
      [icon("eye", 30), "Xoay camera: vuốt nửa phải màn hình"],
      [icon("fist", 30), "Đấm"],
      [icon("ed-move", 30), "Tóm / chuyền rương"],
      [`<span style="display:inline-block;transform:rotate(180deg)">${icon("ed-under", 30)}</span>`, "Nhảy"],
      [icon("ed-under", 30), "Nhào lộn"],
      [icon("coin", 30), "Bán / cướp Kho Báu"],
      [icon("star", 30), "Emote"],
      [icon("list", 30), "Chat"],
      [icon("flag", 30), "Ping cho đồng đội"],
      [icon("question", 30), "Chat nhanh"],
    ] as const).map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join("")}</table>` : `
    <div class="kb-head">
      <h4 class="gh">Tuỳ chỉnh phím (bấm vào phím để đổi)</h4>
      <button type="button" id="kbReset">${icon("return", 14)}Đặt lại mặc định</button>
    </div>
    <div class="kb-grid">${KEYBIND_LIST.map(({ action, label }) => `
      <div class="kb-row">
        <span class="kb-lbl">${esc(label)}</span>
        <button type="button" class="kb-btn" data-rebind="${action}" title="Bấm để đổi phím">${renderKeycap(keybinds[action], 26)}</button>
      </div>`).join("")}
      <div class="kb-row kb-fixed"><span class="kb-lbl">Xoay camera</span><span class="kb-val">${key("mouse_move", 26)}</span></div>
      <div class="kb-row kb-fixed"><span class="kb-lbl">Chat / Cài đặt trong trận</span><span class="kb-val">${kc("Enter")} ${kc("O")}</span></div>
    </div>
    <h4 class="gh">Tay cầm ${navigator.getGamepads?.().some((g) => g) ? "(đang kết nối)" : "(chưa phát hiện)"}</h4>
    <table class="keys">${([
      [kc("Cần trái"), "Di chuyển"], [kc("Cần phải"), "Xoay camera"], [kc("A / ✕"), "Nhảy"], [kc("X / □"), "Đấm"], [kc("Y / △"), "Tóm"], [kc("B / ○"), "Nhào lộn"], [kc("RB / R1"), "Chạy"], [kc("Start"), "Cài đặt trong trận"],
    ] as const).map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join("")}</table>`}`;

    b.querySelector("#kbReset")?.addEventListener("click", () => {
      resetKeybinds();
      host.toast("Đã khôi phục phím mặc định", "good");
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
        btn.textContent = "Nhấn phím… (ESC huỷ)";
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
    b.innerHTML = `<h4 class="gh">Thông tin</h4>${chk("showMinimap", "Hiện bản đồ nhỏ")}${chk("showFps", "Hiện FPS và ping mạng")}${chk("telemetry", "Gửi số liệu hiệu năng ẩn danh khi hết trận (giúp tối ưu game)")}
    <h4 class="gh">Phối hợp đội</h4>${chk("showPings", "Hiện ping của đồng đội")}${matchMedia("(pointer:coarse)").matches ? chk("touchSocial", "Hiện nút Ping và Chat nhanh") : ""}
    <h4 class="gh">Trong trận</h4>${chk("showBounty", "Hiện vương miện treo thưởng")}${chk("killcam", "Killcam sau khi rơi khỏi bản đồ")}
    <h4 class="gh">Bố cục</h4><button id="openLayout">${icon("wrench", 16)}Chỉnh vị trí và cỡ từng nút (máy tính và điện thoại)</button>${setIds.body === "mBody" && lobby?.host === host.myId() ? `<h4 class="gh">Công cụ chủ phòng</h4><div class="row-chk"><button id="hPause">Tạm dừng donate</button><button id="hResume">Mở lại donate</button><button id="hCancel">Huỷ dự đoán (hoàn điểm)</button><button id="hOverlay">Lấy link overlay OBS</button></div>` : ""}
    <h4 class="gh">Trợ năng</h4>${chk("reduceMotion", "Giảm rung và nháy (tắt rung camera, dừng khung hình)")}${chk("teamSymbols", "Ký hiệu hình cho từng đội (người mù màu)")}${rng("uiScale", "Cỡ giao diện", 0.85, 1.4, 0.05, "x")}${matchMedia("(pointer:coarse)").matches ? rng("touchScale", "Cỡ nút cảm ứng", 0.8, 1.5, 0.05, "x") + chk("oneHand", "Chế độ một tay (cần gạt và nút gom về phía ngón cái phải)") : ""}
    <p class="small">Replay trận đấu mở từ màn hình kết thúc. Camera tự do dùng WASD, Q và E, giữ Shift để di chuyển nhanh.</p>`;
  }

  b.querySelector("#openLayout")?.addEventListener("click", () => openLayoutEditor());
  for (const [id, cmd] of [["hPause", "pauseDonate"], ["hResume", "resumeDonate"], ["hCancel", "cancelPredict"], ["hOverlay", "overlayLink"]] as const) {
    b.querySelector(`#${id}`)?.addEventListener("click", () => host.send({ t: "hostCmd", cmd }));
  }
  const GFX = new Set(["renderScale", "shadowQ", "water", "bloom", "grading", "rim", "outline", "particles", "ambient", "viewDist"]);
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
