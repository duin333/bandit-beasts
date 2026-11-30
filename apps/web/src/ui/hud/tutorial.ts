import { tr } from "../../i18n/i18n";
// T1: hướng dẫn chơi lần đầu — trận tập với bot, từng bước tự nhận biết bằng đầu vào và snapshot.
import type { S2C } from "@bb/shared";
import { icon, key } from "../icons";

type Snap = Extract<S2C, { t: "snap" }>;
interface Step { id: string; title: string; keys: string; touch: string; done: () => boolean }
export const TUTORIAL_KEY = "bb.tutorialDone";
export const tutorialDone = () => { try { return localStorage.getItem(TUTORIAL_KEY) === "1"; } catch { return false; } };

export class Tutorial {
  armed = false;           // đã bấm "Luyện tập": trận kế tiếp là trận tập
  active = false;
  private i = 0;
  private cnt = { punch: 0 };
  private flags = { jump: false, grab: false };
  private origin: [number, number, number] | null = null;
  private moved = 0;
  private carrying = false; private selling = false; private bankUp = false; private bank0 = -1;
  private steps: Step[];
  constructor(private el: HTMLElement, private touch: () => boolean, private onFinish: () => void) {
    this.steps = [
      { id: "move", title: "Di chuyển", keys: `${key("keyboard_w", 26)}${key("keyboard_a", 26)}${key("keyboard_s", 26)}${key("keyboard_d", 26)} + ${key("mouse_move", 26)}`, touch: "Kéo cần bên trái để chạy", done: () => this.moved > 5 },
      { id: "jump", title: "Nhảy lên thùng hoặc bục", keys: key("keyboard_space", 26), touch: "Bấm nút Nhảy", done: () => this.flags.jump },
      { id: "chest", title: "Đi tới rương để nhặt", keys: icon("chest", 22), touch: "Kéo cần di chuyển lại gần rương", done: () => this.carrying },
      { id: "sell", title: "Mang rương vào vòng bán ở két đội mình", keys: icon("coin", 22), touch: "Chạy vào vòng bán màu đội", done: () => this.selling || this.bankUp },
      { id: "punch", title: "Đấm bot 3 lần (kẻ bị đấm sẽ choáng)", keys: `${key("mouse_left", 26)} ${key("keyboard_j", 26)}`, touch: "Bấm nút Đấm", done: () => this.cnt.punch >= 3 },
      { id: "grab", title: "Tóm một bot hoặc bám mép thùng", keys: `${key("mouse_right", 26)} ${key("keyboard_k", 26)}`, touch: "Giữ nút Tóm", done: () => this.flags.grab },
    ];
  }
  start() {
    this.active = true; this.i = 0; this.cnt.punch = 0; this.flags = { jump: false, grab: false };
    this.origin = null; this.moved = 0; this.carrying = this.selling = this.bankUp = false; this.bank0 = -1;
    this.render();
  }
  stop() { this.active = false; this.armed = false; this.el.classList.add("hidden"); this.el.innerHTML = ""; }
  /** Gọi mỗi lần lấy mẫu đầu vào (đã chuẩn hoá) */
  onInput(i: { jp?: boolean; pp?: boolean; gp?: boolean; grab?: boolean }) {
    if (!this.active) return;
    if (i.jp) this.flags.jump = true;
    if (i.pp) this.cnt.punch++;
    if (i.gp || i.grab) this.flags.grab = true;
  }
  onSnapshot(m: Snap, myId: string, myTeam: number) {
    if (!this.active) return;
    const me = m.players.find((p) => p.id === myId); if (!me) return;
    if (!this.origin) this.origin = [me.p[0], me.p[1], me.p[2]];
    this.moved = Math.max(this.moved, Math.hypot(me.p[0] - this.origin[0], me.p[2] - this.origin[2]));
    if (m.treasures.some((t) => t.carrier === myId)) this.carrying = true;
    if (m.treasures.some((t) => t.carrier === myId && t.sellTeam === myTeam && t.sellProgress > 0.05)) this.selling = true;
    const bank = m.vaults.find((v) => v.team === myTeam)?.bank ?? 0;
    if (this.bank0 < 0) this.bank0 = bank; else if (bank > this.bank0) this.bankUp = true;
    this.advance();
  }
  private advance() {
    let moved = false;
    while (this.i < this.steps.length && this.steps[this.i].done()) { this.i++; moved = true; }
    if (moved || !this.el.innerHTML) this.render();
    if (this.i >= this.steps.length && this.active) { try { localStorage.setItem(TUTORIAL_KEY, "1"); } catch { /* riêng tư */ } this.onFinish(); }
  }
  private render() {
    const el = this.el; el.classList.remove("hidden");
    if (this.i >= this.steps.length) {
      el.innerHTML = `<div class="tut-done">${icon("check", 22)}<b>${tr("Xong rồi! Bạn đã biết cách chơi.")}</b><small>${tr("Ra menu để vào trận thật, hoặc cứ chơi tiếp cho quen tay.")}</small><button data-tut-exit class="primary">${tr("Ra menu")}</button></div>`;
      return;
    }
    const s = this.steps[this.i];
    el.innerHTML = `<div class="tut-dots">${this.steps.map((_, k) => `<i class="${k < this.i ? "done" : k === this.i ? "on" : ""}"></i>`).join("")}</div>
      <div class="tut-now"><span class="tut-k">${this.touch() ? icon("fist", 22) : s.keys}</span><b>${s.title}</b></div>
      <div class="tut-actions">${this.touch() ? `<small>${tr(s.touch)}</small>` : ""}<button data-tut-exit class="tut-skip">${tr("Bỏ qua")}</button></div>`;
  }
}
