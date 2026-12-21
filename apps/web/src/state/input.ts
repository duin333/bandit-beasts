// Input trừu tượng (InputAction) → bàn phím/chuột, cảm ứng. Gamepad thêm sau cùng chỗ này.
import type { InputState } from "@bb/shared";
import type { GameScene } from "../engine/scene";
import { settings } from "./settings";
import { capturingKey, keybinds, mouseCode } from "./keybinds";

export class Input {
  keys = new Set<string>();
  mouseL = false;
  mouseR = false;
  touch = { mx: 0, mz: 0, btn: new Set<string>() };
  seq = 0;
  /** nhấn-từ-lần-gửi-trước (latch) cho nhảy/đấm/tóm/lặn/kỹ năng: không mất cú bấm ngắn hơn chu kỳ gửi */
  private latch = { jump: false, punch: false, grab: false, dive: false, skill: false };
  triggerSkill() { if (this.enabled) this.latch.skill = true; }
  get isTouch() { return matchMedia("(pointer: coarse)").matches || document.body.classList.contains("ui-mobile"); }
  private active = false;
  private resetTouchControls = () => {};
  get enabled() { return this.active; }
  set enabled(on: boolean) {
    if (this.active === on) return;
    this.clearTouch();
    this.active = on;
    if (on && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    this.syncPointerLockHint();
  }
  clearTouch() {
    this.keys.clear();
    this.mouseL = this.mouseR = false;
    this.resetTouchControls();
    this.clearLocks();
    this.latch.jump = this.latch.punch = this.latch.grab = this.latch.dive = this.latch.skill = false;
  }
  /** Mốc thời điểm vừa khóa chuột — bỏ qua vài chục ms đầu để tránh nhảy góc camera */
  private lockAt = 0;

  private get renderCanvas() {
    return this.surface instanceof HTMLCanvasElement ? this.surface : this.surface.querySelector("canvas");
  }

  private get lookLocked() {
    return document.pointerLockElement !== null && document.pointerLockElement === this.renderCanvas;
  }

  syncPointerLockHint() {
    this.onPointerLockHint(this.enabled && !this.isTouch && !this.lookLocked);
  }

  async requestLook() {
    const canvas = this.renderCanvas;
    if (!this.enabled || this.isTouch || !canvas?.requestPointerLock || this.lookLocked) return;
    try {
      const req = canvas.requestPointerLock as unknown as (opts?: { unadjustedMovement?: boolean }) => Promise<void> | void;
      const p = req.call(canvas, { unadjustedMovement: true });
      if (p && typeof (p as Promise<void>).catch === "function") {
        await (p as Promise<void>).catch(() => Promise.resolve(canvas.requestPointerLock?.()).catch(() => this.syncPointerLockHint()));
      }
    } catch {
      try { canvas.requestPointerLock?.(); } catch { this.syncPointerLockHint(); }
    }
  }

  constructor(private surface: HTMLElement, private gs: GameScene, private onPointerLockHint: (show: boolean) => void) {
    addEventListener("keydown", (e) => {
      const editEl = e.target instanceof Element ? e.target.closest("input,textarea,select,[contenteditable]:not([contenteditable='false'])") : null;
      const editing = Boolean(editEl && editEl.getClientRects().length > 0);
      if (!this.enabled || capturingKey || editing) return;
      if (!e.repeat) {
        if (e.code === keybinds.jump) this.latch.jump = true;
        if (e.code === keybinds.punch || e.code === "KeyJ") this.latch.punch = true;
        if (e.code === keybinds.grab || e.code === "KeyK") this.latch.grab = true;
        if (e.code === keybinds.dive || e.code === "KeyC") this.latch.dive = true;
        if (e.code === keybinds.skill) this.latch.skill = true;
      }
      this.keys.add(e.code);
      if (["Space", "ControlLeft", "Tab", keybinds.jump, keybinds.dive].includes(e.code) && this.enabled) e.preventDefault();
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => this.clearTouch());
    surface.addEventListener("contextmenu", (e) => e.preventDefault());
    addEventListener("mousedown", (e) => {
      if (capturingKey || !this.enabled) return;
      const target = e.target as HTMLElement | null;
      if (this.isTouch && target?.closest?.("#touch")) return;
      if (!this.lookLocked && (!target || !surface.contains(target))) return;
      if (!this.isTouch) void this.requestLook();
      const mc = mouseCode(e.button);
      this.keys.add(mc);
      if (e.button === 0) this.mouseL = true;
      if (e.button === 2) this.mouseR = true;
      if (mc === keybinds.punch) this.latch.punch = true;
      if (mc === keybinds.grab) this.latch.grab = true;
      if (mc === keybinds.jump) this.latch.jump = true;
      if (mc === keybinds.dive) this.latch.dive = true;
      if (mc === keybinds.skill) this.latch.skill = true;
    });
    addEventListener("mouseup", (e) => {
      this.keys.delete(mouseCode(e.button));
      if (e.button === 0) this.mouseL = false;
      if (e.button === 2) this.mouseR = false;
    });
    addEventListener("mousemove", (e) => {
      if (!this.enabled || !this.lookLocked) return;
      if (performance.now() - this.lockAt < 100) return;
      // Lọc lỗi spike movementX/Y bất thường của Chromium Pointer Lock (>220px trong 1 sự kiện) và kẹp biên ±80px
      const rx = e.movementX, ry = e.movementY;
      if (Math.abs(rx) > 220 || Math.abs(ry) > 220) return;
      const dx = Math.max(-80, Math.min(80, rx));
      const dy = Math.max(-80, Math.min(80, ry));
      const sens = 0.0022 * settings.sensitivity;
      gs.camYaw -= dx * sens;
      gs.camPitch = Math.max(-0.2, Math.min(1.15, gs.camPitch + dy * sens * (settings.invertY ? -1 : 1)));
    });
    surface.addEventListener("wheel", (e) => { e.preventDefault(); gs.camZoom = Math.max(0.55, Math.min(1.45, gs.camZoom * (1 + Math.sign(e.deltaY) * 0.07))); }, { passive: false });
    document.addEventListener("pointerlockchange", () => {
      if (this.lookLocked) this.lockAt = performance.now();
      this.syncPointerLockHint();
    });
    document.addEventListener("pointerlockerror", () => this.syncPointerLockHint());
    this.setupTouch();
  }

  private touchSprint = false;
  private setupTouch() {
    const stick = document.getElementById("stick")!;
    const knob = stick.querySelector("i") as HTMLElement;
    let sid: number | null = null;
    const movePt = (cx: number, cy: number) => {
      const r = stick.getBoundingClientRect();
      let dx = (cx - (r.left + r.width / 2)) / (r.width / 2);
      let dy = (cy - (r.top + r.height / 2)) / (r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      this.touch.mx = dx;
      this.touch.mz = -dy;
      this.touchSprint = l >= 0.84;
      stick.classList.toggle("sprint", this.touchSprint);
      const travel = r.width * 0.34;
      knob.style.transform = `translate(${dx * travel}px, ${dy * travel}px)`;
    };
    const endStick = () => { sid = null; this.touch.mx = this.touch.mz = 0; this.touchSprint = false; stick.classList.remove("sprint"); knob.style.transform = ""; };
    stick.addEventListener("touchstart", (e) => {
      if (!this.enabled) return;
      if (sid === null) {
        const t = e.changedTouches[0];
        sid = t.identifier;
        movePt(t.clientX, t.clientY);
      }
      e.preventDefault();
    }, { passive: false });
    stick.addEventListener("touchmove", (e) => {
      for (const t of e.changedTouches) if (t.identifier === sid) movePt(t.clientX, t.clientY);
    });
    const releaseStick = (e: TouchEvent) => {
      if (Array.from(e.changedTouches).some(t => t.identifier === sid)) endStick();
    };
    stick.addEventListener("touchend", releaseStick);
    stick.addEventListener("touchcancel", releaseStick);
    // Hỗ trợ kéo chuột lên joystick khi giả lập mobile trên Chrome DevTools
    let mouseStick = false;
    stick.addEventListener("mousedown", (e) => { if (!this.enabled || !this.isTouch) return; mouseStick = true; movePt(e.clientX, e.clientY); e.preventDefault(); });
    addEventListener("mousemove", (e) => { if (mouseStick) movePt(e.clientX, e.clientY); });
    addEventListener("mouseup", () => { if (mouseStick) { mouseStick = false; endStick(); } });

    const releaseButtons: (() => void)[] = [];
    document.querySelectorAll<HTMLButtonElement>(".tb:not(.sm)").forEach((b) => {
      const k = b.dataset.k!;
      let owner: number | null = null;
      const press = () => {
        b.classList.add("pressed");
        try { navigator.vibrate?.(12); } catch { /* iOS không hỗ trợ vibrate */ }
        if (k === "grab" && settings.grabToggle) { this.grabLock = !this.grabLock; b.classList.toggle("on", this.grabLock); if (this.grabLock) this.latch.grab = true; return; }
        this.touch.btn.add(k);
        if (k === "jump") this.latch.jump = true; else if (k === "punch") this.latch.punch = true; else if (k === "grab") this.latch.grab = true; else if (k === "dive") this.latch.dive = true;
      };
      const release = () => { owner = null; b.classList.remove("pressed"); this.touch.btn.delete(k); };
      releaseButtons.push(release);
      b.addEventListener("touchstart", (e) => {
        if (!this.enabled) return;
        if (owner === null) { owner = e.changedTouches[0].identifier; press(); }
        e.preventDefault();
      }, { passive: false });
      const releaseTouch = (e: TouchEvent) => {
        if (Array.from(e.changedTouches).some(t => t.identifier === owner)) release();
      };
      b.addEventListener("touchend", releaseTouch);
      b.addEventListener("touchcancel", releaseTouch);
      let mouseHeld = false;
      b.addEventListener("mousedown", (e) => {
        if (!this.enabled || !this.isTouch || owner !== null) return;
        mouseHeld = true;
        press();
        e.preventDefault();
      });
      const releaseMouse = () => { if (mouseHeld) { mouseHeld = false; release(); } };
      addEventListener("mouseup", releaseMouse);
      b.addEventListener("mouseleave", releaseMouse);
      releaseButtons.push(() => { mouseHeld = false; });
    });
    // Only fingers that started on the camera surface participate in its gestures.
    const camera = new Map<number, { x: number; y: number }>();
    let pinchDistance = 0;
    const distance = () => {
      const [a, b] = camera.values();
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    this.surface.addEventListener("touchstart", (e) => {
      if (!this.enabled) return;
      const rect = this.surface.getBoundingClientRect();
      for (const t of e.changedTouches) {
        if (camera.size >= 2) break;
        if (t.clientX > rect.left + rect.width / 2) camera.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
      pinchDistance = distance();
      e.preventDefault();
    }, { passive: false });
    this.surface.addEventListener("touchmove", (e) => {
      for (const t of e.changedTouches) {
        const point = camera.get(t.identifier);
        if (!point) continue;
        if (camera.size === 1) {
          const dx = Math.max(-100, Math.min(100, t.clientX - point.x));
          const dy = Math.max(-100, Math.min(100, t.clientY - point.y));
          this.gs.camYaw -= dx * 0.0055 * settings.touchSensitivity;
          this.gs.camPitch = Math.max(-0.2, Math.min(1.15, this.gs.camPitch + dy * 0.0045 * settings.touchSensitivity * (settings.invertY ? -1 : 1)));
        }
        point.x = t.clientX;
        point.y = t.clientY;
      }
      const nextDistance = distance();
      if (pinchDistance > 0 && nextDistance > 0) {
        this.gs.camZoom = Math.max(0.45, Math.min(1.5, this.gs.camZoom * pinchDistance / nextDistance));
      }
      pinchDistance = nextDistance;
    });
    const releaseCamera = (e: TouchEvent) => {
      for (const t of e.changedTouches) camera.delete(t.identifier);
      pinchDistance = distance();
    };
    this.surface.addEventListener("touchend", releaseCamera);
    this.surface.addEventListener("touchcancel", releaseCamera);
    this.resetTouchControls = () => {
      mouseStick = false;
      endStick();
      releaseButtons.forEach(release => release());
      camera.clear();
      pinchDistance = 0;
    };
  }

  /** input hiện tại mà không tăng seq (dùng cho dự đoán mỗi frame) */
  private bodyYaw = 0; private bodyInit = false;
  /** hướng thân thú hiện tại (cho hiển thị dự đoán) */
  bodyYawNow() { return this.bodyInit ? this.bodyYaw : this.gs.camYaw; }
  peek(): InputState {
    const i = this.read(false);
    this.seq--;
    i.seq = this.seq;
    return i;
  }

  /** cảm ứng: Chộp đang được "khoá giữ" (chạm một lần để giữ, chạm lại để thả) */
  private grabLock = false;
  clearLocks() { this.grabLock = false; document.querySelectorAll(".tb.on").forEach((b) => b.classList.remove("on")); }
  private padPrev: boolean[] = [];
  /**
   * Tay cầm (Standard Gamepad): cần trái = di chuyển, cần phải = xoay camera,
   * A = nhảy · X = đấm · Y = chộp · B = lao · LB = tương tác (E) · RB/L3/RT = chạy.
   */
  private pad(consume: boolean) {
    let g: Gamepad | undefined | null;
    try {
      g = Array.from(navigator.getGamepads?.() ?? []).find((pad) => pad?.connected && pad.mapping === "standard");
    } catch (error) {
      // Embedded webviews can deny the Gamepad API while keyboard and touch remain available.
      if (!(error instanceof DOMException && error.name === "SecurityError")) throw error;
    }
    if (!g) { this.padPrev = []; return { f: 0, r: 0, run: false, jump: false, punch: false, grab: false, dive: false, interact: false }; }
    const deadzone = settings.padDeadzone;
    const dz = (v: number) => Math.abs(v) <= deadzone ? 0 : (v - Math.sign(v) * deadzone) / (1 - deadzone);
    const down = g.buttons.map((b) => b.pressed || b.value > 0.5);
    if (consume) {
      const rx = dz(g.axes[2] ?? 0), ry = dz(g.axes[3] ?? 0), sens = settings.sensitivity;
      this.gs.camYaw -= rx * 2.6 * sens / 60;
      this.gs.camPitch = Math.max(-0.2, Math.min(1.2, this.gs.camPitch + ry * 1.8 * sens / 60 * (settings.invertY ? -1 : 1)));
      const edge = (i: number) => down[i] && !this.padPrev[i];
      if (edge(0)) this.latch.jump = true; if (edge(2)) this.latch.punch = true; if (edge(3)) this.latch.grab = true; if (edge(1)) this.latch.dive = true;
      this.padPrev = down;
    }
    return { f: -dz(g.axes[1] ?? 0), r: dz(g.axes[0] ?? 0), run: !!(down[5] || down[10] || down[7]), jump: !!down[0], punch: !!down[2], grab: !!down[3], dive: !!down[1], interact: !!down[4] };
  }

  read(consume = true): InputState {
    const k = this.keys, tb = this.touch.btn;
    const pd = this.pad(consume);
    let f = (k.has(keybinds.up) || k.has("ArrowUp") ? 1 : 0) - (k.has(keybinds.down) || k.has("ArrowDown") ? 1 : 0) + this.touch.mz + pd.f;
    let r = (k.has(keybinds.right) || k.has("ArrowRight") ? 1 : 0) - (k.has(keybinds.left) || k.has("ArrowLeft") ? 1 : 0) + this.touch.mx + pd.r;
    const l = Math.hypot(f, r);
    if (l > 1) { f /= l; r /= l; }
    const yaw = this.gs.camYaw;
    // tiến = (sin yaw, cos yaw); phải = (-cos yaw, sin yaw)
    const mx = Math.sin(yaw) * f - Math.cos(yaw) * r;
    const mz = Math.cos(yaw) * f + Math.sin(yaw) * r;
    const isPunch = k.has(keybinds.punch) || k.has("KeyJ");
    const isGrab = k.has(keybinds.grab) || k.has("KeyK");
    const isDive = k.has(keybinds.dive) || k.has("KeyC");
    // M4: thân thú quay dần về hướng chạy (14 rad/s); đang đấm/chộp/lao thì quay về hướng ngắm
    if (consume) {
      const aiming = isPunch || isGrab || isDive || this.latch.punch || this.latch.grab || this.latch.dive || tb.has("punch") || tb.has("grab") || tb.has("dive") || pd.punch || pd.grab || pd.dive || this.grabLock;
      const want = aiming ? yaw : Math.hypot(mx, mz) > 0.1 ? Math.atan2(mx, mz) : this.bodyYaw;
      let d = want - this.bodyYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.bodyYaw += d * (1 - Math.exp(-16 / 60));
      if (!this.bodyInit) { this.bodyYaw = yaw; this.bodyInit = true; }
    }
    const touchRun = this.touchSprint;
    const L = this.latch, jp = L.jump, pp = L.punch, gp = L.grab, dp = L.dive, sp = L.skill;
    if (consume) L.jump = L.punch = L.grab = L.dive = L.skill = false;
    return {
      seq: ++this.seq, mx, mz, yaw, pitch: this.gs.camPitch, by: this.bodyYaw, jp, pp, gp, dp, sp,
      jump: k.has(keybinds.jump) || tb.has("jump") || pd.jump,
      run: k.has(keybinds.run) || (keybinds.run === "ShiftLeft" && k.has("ShiftRight")) || touchRun || pd.run,
      punch: isPunch || tb.has("punch") || pd.punch,
      grab: isGrab || tb.has("grab") || pd.grab || this.grabLock,
      dive: isDive || tb.has("dive") || pd.dive,
      interact: k.has(keybinds.interact) || tb.has("interact") || pd.interact,
      skill: k.has(keybinds.skill) || sp,
    };
  }
}
