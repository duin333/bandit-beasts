// Input trừu tượng (InputAction) → bàn phím/chuột, cảm ứng. Gamepad thêm sau cùng chỗ này.
import type { InputState } from "@bb/shared";
import type { GameScene } from "./scene";

export class Input {
  keys = new Set<string>();
  mouseL = false;
  mouseR = false;
  touch = { mx: 0, mz: 0, btn: new Set<string>() };
  seq = 0;
  isTouch = matchMedia("(pointer:coarse)").matches;
  enabled = false;
  private lastTouchCam: { id: number; x: number; y: number } | null = null;

  constructor(private canvas: HTMLCanvasElement, private gs: GameScene, private onPointerLockHint: (show: boolean) => void) {
    addEventListener("keydown", (e) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      this.keys.add(e.code);
      if (["Space", "ControlLeft", "Tab"].includes(e.code) && this.enabled) e.preventDefault();
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    addEventListener("blur", () => { this.keys.clear(); this.mouseL = this.mouseR = false; });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("mousedown", (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement !== canvas && !this.isTouch) canvas.requestPointerLock?.();
      if (e.button === 0) this.mouseL = true;
      if (e.button === 2) this.mouseR = true;
    });
    addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouseL = false;
      if (e.button === 2) this.mouseR = false;
    });
    addEventListener("mousemove", (e) => {
      if (document.pointerLockElement !== canvas) return;
      gs.camYaw -= e.movementX * 0.0035;
      gs.camPitch = Math.max(-0.2, Math.min(1.2, gs.camPitch + e.movementY * 0.0035));
    });
    document.addEventListener("pointerlockchange", () => this.onPointerLockHint(this.enabled && !this.isTouch && document.pointerLockElement !== canvas));
    if (this.isTouch) this.setupTouch();
  }

  private setupTouch() {
    const stick = document.getElementById("stick")!;
    const knob = stick.querySelector("i") as HTMLElement;
    let sid: number | null = null;
    const move = (t: Touch) => {
      const r = stick.getBoundingClientRect();
      let dx = (t.clientX - (r.left + r.width / 2)) / (r.width / 2);
      let dy = (t.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      this.touch.mx = dx;
      this.touch.mz = -dy;
      knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
    };
    stick.addEventListener("touchstart", (e) => { sid = e.changedTouches[0].identifier; move(e.changedTouches[0]); e.preventDefault(); });
    stick.addEventListener("touchmove", (e) => { for (const t of e.changedTouches) if (t.identifier === sid) move(t); e.preventDefault(); });
    const endStick = () => { sid = null; this.touch.mx = this.touch.mz = 0; knob.style.transform = ""; };
    stick.addEventListener("touchend", endStick);
    stick.addEventListener("touchcancel", endStick);
    document.querySelectorAll<HTMLButtonElement>(".tb").forEach((b) => {
      const k = b.dataset.k!;
      b.addEventListener("touchstart", (e) => { this.touch.btn.add(k); e.preventDefault(); });
      b.addEventListener("touchend", (e) => { this.touch.btn.delete(k); e.preventDefault(); });
    });
    // Vuốt nửa phải màn hình để xoay camera
    this.canvas.addEventListener("touchstart", (e) => {
      const t = e.changedTouches[0];
      if (t.clientX > innerWidth / 2) this.lastTouchCam = { id: t.identifier, x: t.clientX, y: t.clientY };
    });
    this.canvas.addEventListener("touchmove", (e) => {
      for (const t of e.changedTouches) if (this.lastTouchCam && t.identifier === this.lastTouchCam.id) {
        this.gs.camYaw -= (t.clientX - this.lastTouchCam.x) * 0.008;
        this.gs.camPitch = Math.max(-0.2, Math.min(1.2, this.gs.camPitch + (t.clientY - this.lastTouchCam.y) * 0.006));
        this.lastTouchCam.x = t.clientX;
        this.lastTouchCam.y = t.clientY;
      }
    });
    this.canvas.addEventListener("touchend", () => (this.lastTouchCam = null));
  }

  /** input hiện tại mà không tăng seq (dùng cho dự đoán mỗi frame) */
  peek(): InputState {
    const i = this.read();
    this.seq--;
    i.seq = this.seq;
    return i;
  }

  read(): InputState {
    const k = this.keys, tb = this.touch.btn;
    let f = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) + this.touch.mz;
    let r = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0) + this.touch.mx;
    const l = Math.hypot(f, r);
    if (l > 1) { f /= l; r /= l; }
    const yaw = this.gs.camYaw;
    // tiến = (sin yaw, cos yaw); phải = (-cos yaw, sin yaw)
    const mx = Math.sin(yaw) * f - Math.cos(yaw) * r;
    const mz = Math.cos(yaw) * f + Math.sin(yaw) * r;
    const touchRun = Math.hypot(this.touch.mx, this.touch.mz) > 0.95;
    return {
      seq: ++this.seq, mx, mz, yaw,
      jump: k.has("Space") || tb.has("jump"),
      run: k.has("ShiftLeft") || k.has("ShiftRight") || touchRun,
      punch: this.mouseL || k.has("KeyJ") || tb.has("punch"),
      grab: this.mouseR || k.has("KeyK") || tb.has("grab"),
      dive: k.has("ControlLeft") || k.has("KeyC") || tb.has("dive"),
      interact: k.has("KeyE") || tb.has("interact"),
    };
  }
}
