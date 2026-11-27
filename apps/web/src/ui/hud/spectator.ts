// Chế độ khán giả (V4 §2): cổ vũ, Thanh Hype, Điểm Fan, bảng dự đoán, camera tự do / đạo diễn, thanh thông tin.
// Server là nguồn sự thật (apps/server/src/crowd.ts); file này chỉ hiển thị và gửi lệnh.
import { CROWD, DONATE, EVENTS, type DonatePack, type EventId, EVENT_TIMES_SEC, TEAM_COLORS, TEAM_NAMES, type C2S, type PredictionQ, type S2C, type Snapshot } from "@bb/shared";
import * as THREE from "three";
import type { GameScene } from "../../engine/scene";
import { icon } from "../icons";

const PACK_ICON: Record<DonatePack, string> = { fireworks: "star", call: "vote", now: "bolt", bounty: "coin" };
type Mode = "follow" | "free" | "director";

/** Điểm "hấp dẫn" của một người chơi cho camera đạo diễn: ôm rương, đang bán/cướp, gần két địch, đông người xung quanh */
export function interestScore(s: Snapshot, id: string, vaults: [number, number, number][]): number {
  const me = s.players.find((p) => p.id === id);
  if (!me || me.dead) return -1;
  let sc = 0;
  if (me.treasure) sc += 6;
  if (me.stealing > 0) sc += 5 + me.stealing * 3;
  const t = s.treasures.find((x) => x.carrier === id);
  if (t && t.state === "selling") sc += 8 + t.sellProgress * 4;
  for (let i = 0; i < vaults.length; i++) {
    if (i === me.team) continue;
    const d = Math.hypot(me.p[0] - vaults[i][0], me.p[2] - vaults[i][2]);
    if (d < 12) sc += (12 - d) / 4 * (me.treasure ? 2 : 1);
  }
  for (const o of s.players) if (o.id !== id && !o.dead && Math.hypot(o.p[0] - me.p[0], o.p[2] - me.p[2]) < 8) sc += 0.8;
  if (me.dazed) sc -= 1;
  return sc;
}

export class Spectator {
  active = false;
  mode: Mode = "follow";
  private root: HTMLElement;
  private fan = 0;
  private hype = 0;
  private qs = new Map<string, PredictionQ>();
  private bets = new Map<string, { option: number; stake: number }>();
  private results = new Map<string, { payout: number; stake: number }>();
  private last: Snapshot | null = null;
  private cheerCd = 0;
  private dirTimer = 0;
  private held = new Set<string>();
  private raf = 0;
  private lastAct = 0;
  private stake = 50;
  private onKey = (e: KeyboardEvent) => { this.held.add(e.code); this.act(); };
  private onKeyUp = (e: KeyboardEvent) => this.held.delete(e.code);
  private chip: HTMLElement;
  /** Cấu hình donate do server gửi + lựa chọn sự kiện hiện có (main.ts cập nhật) */
  private dcfg: Extract<S2C, { t: "donateCfg" }> | null = null;
  private dpack: DonatePack = "fireworks";
  private dev: EventId | undefined;
  voteOptions: EventId[] = [];
  walletOk = () => false;
  constructor(private gs: GameScene, private send: (m: C2S) => void, private vaults: () => [number, number, number][]) {
    this.root = document.createElement("div");
    this.root.id = "specHud"; this.root.className = "hidden";
    this.root.innerHTML = `
      <div class="sp-top"><div class="sp-fan">${icon("star", 18)}<span>Điểm Fan</span> <b data-fan>0</b></div>
        <div class="sp-hype"><span>Thanh Hype</span><i><u data-hype></u></i></div></div>
      <div class="sp-cam"><button data-cam="follow" class="on">Theo dõi</button><button data-cam="free">Tự do</button><button data-cam="director">Đạo diễn</button></div>
      <div class="sp-side"><h4>${icon("star", 16)}Dự đoán</h4><div class="sp-stake"><button data-st="10">10</button><button data-st="50" class="on">50</button><button data-st="100">100</button><button data-st="500">500</button></div><div data-qs></div></div>
      <div class="sp-bottom"><div class="sp-cheer">${TEAM_NAMES.map((n, i) => `<button data-cheer="${i}" style="--c:${TEAM_COLORS[i]}">${icon("flag", 16)}<span>Cổ vũ</span> ${n}</button>`).join("")}</div><div class="sp-don hidden" data-don></div><div class="sp-donrow"><button data-dontoggle class="don">${icon("coin", 16)}<span>Donate</span></button><div class="sp-info" data-info></div></div></div>`;
    document.body.appendChild(this.root);
    this.chip = document.createElement("div"); this.chip.id = "crowdChip"; this.chip.className = "hidden";
    this.chip.innerHTML = `${icon("eye", 16)}<span>Khán giả</span> <b data-n>0</b>`;
    document.body.appendChild(this.chip);
    const q = <T extends Element>(s: string) => this.root.querySelector<T>(s)!;
    this.root.querySelectorAll<HTMLButtonElement>("[data-cheer]").forEach((b) => (b.onclick = () => this.cheer(Number(b.dataset.cheer))));
    this.root.querySelectorAll<HTMLButtonElement>("[data-cam]").forEach((b) => (b.onclick = () => this.setMode(b.dataset.cam as Mode)));
    this.root.querySelectorAll<HTMLButtonElement>("[data-st]").forEach((b) => (b.onclick = () => { this.stake = Number(b.dataset.st); this.root.querySelectorAll("[data-st]").forEach((x) => x.classList.toggle("on", x === b)); }));
    q<HTMLElement>("[data-qs]").addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-opt]");
      if (b) this.predict(b.dataset.q!, Number(b.dataset.opt));
    });
    q<HTMLElement>("[data-dontoggle]").onclick = () => { q<HTMLElement>("[data-don]").classList.toggle("hidden"); this.renderDonate(); };
    q<HTMLElement>("[data-don]").addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      const pk = t.closest<HTMLElement>("[data-dpack]"); if (pk) { this.dpack = pk.dataset.dpack as DonatePack; this.renderDonate(); return; }
      if (t.closest("[data-dsend]")) {
        const box = q<HTMLElement>("[data-don]");
        const msg = box.querySelector<HTMLInputElement>("[data-dmsg]")?.value ?? "", ev = this.dev;
        document.dispatchEvent(new CustomEvent("bb:donate", { detail: { pack: this.dpack, msg, event: ev || undefined, cfg: this.dcfg } }));
      }
    });
    addEventListener("pointerdown", () => this.act()); addEventListener("keydown", this.onKey); addEventListener("keyup", this.onKeyUp);
  }

  /** Bật khi vào xem trận; tắt khi hết trận hoặc rời */
  setActive(on: boolean) {
    this.active = on;
    this.root.classList.toggle("hidden", !on);
    if (!on) { this.setMode("follow"); this.qs.clear(); this.bets.clear(); this.results.clear(); this.render(); cancelAnimationFrame(this.raf); return; }
    this.root.querySelectorAll<HTMLElement>("[data-cheer]").forEach(b => b.classList.toggle("hidden", Number(b.dataset.cheer) >= this.vaults().length));
    this.last = null; this.lastAct = 0; this.act(true);
    cancelAnimationFrame(this.raf); this.loopT = performance.now(); this.raf = requestAnimationFrame(this.loop);
  }
  private loopT = 0;
  private loop = (now: number) => {
    if (!this.active) return;
    const dt = Math.min(0.1, (now - this.loopT) / 1000); this.loopT = now;
    this.cheerCd = Math.max(0, this.cheerCd - dt);
    this.root.querySelectorAll<HTMLButtonElement>("[data-cheer]").forEach((b) => b.classList.toggle("cd", this.cheerCd > 0));
    if (this.mode === "free" && this.gs.freeCam) {
      const h = this.held, sp = (h.has("ShiftLeft") ? 24 : 10) * dt, fw = (h.has("KeyW") ? 1 : 0) - (h.has("KeyS") ? 1 : 0), st = (h.has("KeyD") ? 1 : 0) - (h.has("KeyA") ? 1 : 0);
      const s = Math.sin(this.gs.camYaw), c = Math.cos(this.gs.camYaw), half = this.gs.mapDef.half + 8;
      const f = this.gs.freeCam;
      f.x = Math.max(-half, Math.min(half, f.x + (s * fw - c * st) * sp)); f.z = Math.max(-half, Math.min(half, f.z + (c * fw + s * st) * sp));
      f.y = Math.max(0.5, Math.min(40, f.y + ((h.has("KeyE") ? 1 : 0) - (h.has("KeyQ") ? 1 : 0)) * sp));
    }
    if (this.mode === "director" && this.last) {
      this.dirTimer -= dt;
      if (this.dirTimer <= 0) { this.dirTimer = 2.5; this.directorPick(); }
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private act(force = false) {
    if (!this.active || document.hidden) return;
    const now = performance.now();
    if (!force && now - this.lastAct < 20000) return;
    this.lastAct = now; this.send({ t: "specAct" });
  }
  private cheer(team: number) {
    if (this.cheerCd > 0) return;
    this.cheerCd = CROWD.cheerCdSec;
    this.send({ t: "cheer", team });
  }
  private predict(qid: string, option: number) {
    const q = this.qs.get(qid);
    if (!q || q.state !== "open") return;
    this.send({ t: "predict", qid, option, points: this.stake });
    const b = this.bets.get(qid);
    this.bets.set(qid, { option, stake: Math.min(CROWD.maxStake, (b?.stake ?? 0) + Math.min(this.stake, this.fan)) });
  }

  setMode(m: Mode) {
    this.mode = m;
    this.root.querySelectorAll<HTMLElement>("[data-cam]").forEach((b) => b.classList.toggle("on", b.dataset.cam === m));
    if (m === "free") {
      const f = this.gs.followOverride ? this.gs.animalPos(this.gs.followOverride) : null;
      this.gs.freeCam = new THREE.Vector3(f?.[0] ?? 0, (f?.[1] ?? 0) + 4, f?.[2] ?? 0);
    } else this.gs.freeCam = null;
    if (m !== "director") { if (m === "follow") this.gs.followOverride = null; } else this.dirTimer = 0;
  }
  /** Tab: đổi người theo dõi (chế độ Theo dõi) */
  next() { if (this.mode === "follow") this.gs.spectateIdx++; }

  private directorPick() {
    const s = this.last!, v = this.vaults();
    let best = "", bs = -1e9;
    for (const p of s.players) { if (p.id.startsWith("decoy")) continue; const sc = interestScore(s, p.id, v) + (p.id === this.gs.followOverride ? 1.5 : 0); if (sc > bs) { bs = sc; best = p.id; } }
    if (best) this.gs.followOverride = best;
  }

  onSnapshot(s: Snapshot) {
    this.last = s;
    if (this.active) this.renderInfo(s);
  }

  onMessage(m: S2C) {
    if (m.t === "crowd") { this.chip.classList.toggle("hidden", m.n <= 0); this.chip.querySelector("[data-n]")!.textContent = String(m.n); this.gs.setCrowd(m.n, m.cheers); return; }
    if (m.t === "hype") { this.hype = m.v; this.root.querySelector<HTMLElement>("[data-hype]")!.style.width = `${(m.v / m.max) * 100}%`; return; }
    if (m.t === "fan") { this.fan = m.points; this.root.querySelector("[data-fan]")!.textContent = String(m.points); return; }
    if (m.t === "donateCfg") { this.dcfg = m; this.renderDonate(); return; }
    if (m.t === "prediction") { this.qs.set(m.q.id, m.q); this.render(); return; }
    if (m.t === "predResult") { this.results.set(m.qid, { payout: m.payout, stake: m.stake }); this.render(); return; }
  }

  /** Bảng gói donate: giá, nơi tiền đi, ô tin nhắn (≤40), chọn sự kiện cho gói "Gọi"/"Ngay" */
  renderDonate() {
    const box = this.root.querySelector<HTMLElement>("[data-don]")!; if (box.classList.contains("hidden")) return;
    const c = this.dcfg;
    if (!c || !c.open) { box.innerHTML = `<div class="m">${c ? "Phòng đang không nhận donate" : "Đang tải…"}</div>`; return; }
    const need = this.dpack === "call" ? this.voteOptions : this.dpack === "now" ? this.gs.mapDef.allowedEvents : [];
    const curEv = need.includes(this.dev as EventId) ? this.dev : need[0];
    if (curEv) this.dev = curEv;
    const evSel = need.length
      ? `<div class="sp-evs">${need.map((e) => `<button type="button" data-dev-btn="${e}" class="${e === curEv ? "on" : ""}">${EVENTS[e].name}</button>`).join("")}</div>`
      : this.dpack === "call" ? `<span class="m">Chưa có vote sự kiện đang mở</span>` : "";
    const split = c.hasHost ? `${c.hostPct}% cho chủ phòng · ${100 - c.hostPct}% dự án` : "100% cho dự án";
    box.innerHTML = `<div class="sp-packs">${(Object.keys(DONATE.packs) as DonatePack[]).map((k) => `<button data-dpack="${k}" class="${k === this.dpack ? "on" : ""}"><b>${icon(PACK_ICON[k], 14)}${DONATE.packs[k].name}</b><i class="p">${DONATE.packs[k].lamports / 1e9} SOL</i></button>`).join("")}</div>`
      + `<div class="m">${split}${this.dpack === "now" || this.dpack === "call" ? ` · Hồi sự kiện <b>${c.cdLeft}</b>s` : ""}</div>`
      + `<div class="sp-donform">${evSel}<input data-dmsg maxlength="${DONATE.msgMax}" placeholder="Tin nhắn (tuỳ chọn)" /><button data-dsend class="primary" data-x ${this.dpack === "call" && !this.voteOptions.length ? "disabled" : ""}>${this.walletOk() ? "Gửi" : "Kết nối ví"}</button></div>`;
    box.querySelectorAll<HTMLButtonElement>("[data-dev-btn]").forEach((b) => b.onclick = () => {
      this.dev = b.dataset.devBtn as EventId;
      box.querySelectorAll("[data-dev-btn]").forEach((x) => x.classList.toggle("on", x === b));
    });
    box.querySelectorAll("input").forEach((i) => i.addEventListener("keydown", (e) => e.stopPropagation()));
  }

  private render() {
    const box = this.root.querySelector<HTMLElement>("[data-qs]")!;
    box.innerHTML = "";
    for (const q of [...this.qs.values()].slice(-3)) {
      const el = document.createElement("div"); el.className = `sp-q ${q.state}`;
      const total = q.pool.reduce((a, b) => a + b, 0) || 1;
      const bet = this.bets.get(q.id), res = this.results.get(q.id);
      el.innerHTML = `<div class="t">${q.title}</div>` + q.options.map((o, i) => `<button data-q="${q.id}" data-opt="${i}" ${q.state !== "open" ? "disabled" : ""} class="${bet?.option === i ? "mine" : ""} ${q.state === "resolved" && q.result === i ? "win" : ""}"><span>${o}</span><i style="width:${Math.round((q.pool[i] / total) * 100)}%"></i><b>${q.pool[i]}</b></button>`).join("")
        + `<div class="m">${q.state === "open" ? `<span>Khoá sau</span> <b>${Math.ceil(q.lockIn)}</b>s` : q.state === "locked" ? "Đã khoá" : q.state === "void" ? "Hoàn điểm" : ""}${bet ? ` · <span>Đã đặt</span> <b>${bet.stake}</b>` : ""}${res ? ` · ${res.payout > 0 ? "<span>Bạn đúng!</span> +" + res.payout : "<span>Chưa đúng</span>"}` : ""}</div>`;
      box.appendChild(el);
    }
  }
  /** Cập nhật đếm ngược khoá mỗi giây */
  tickSecond() { if (this.active) { for (const q of this.qs.values()) if (q.state === "open") q.lockIn = Math.max(0, q.lockIn - 1); this.render(); } }

  private renderInfo(s: Snapshot) {
    const carriers = s.players.filter((p) => p.treasure).map((p) => `<span style="color:${TEAM_COLORS[p.team]}">${p.name}</span>`).join(", ");
    const sell = s.treasures.find((t) => t.state === "selling");
    const nextEv = EVENT_TIMES_SEC.find((t) => t > s.time);
    this.root.querySelector<HTMLElement>("[data-info]")!.innerHTML =
      `<span>Đang ôm rương</span>: ${carriers || "—"}${sell ? ` · <span>Đang bán</span> ${Math.round(sell.sellProgress * 100)}%` : ""}${nextEv !== undefined ? ` · <span>Sự kiện kế tiếp</span> ${Math.max(0, Math.round(nextEv - s.time))}s` : ""}`;
  }
}
void EVENTS;
