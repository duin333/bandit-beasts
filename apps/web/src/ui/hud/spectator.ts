import { tr } from "../../i18n/i18n";
// Chế độ khán giả (V4 §2): cổ vũ, Thanh Hype, Điểm Fan, bảng dự đoán, camera tự do / đạo diễn, thanh thông tin.
// Server là nguồn sự thật (apps/server/src/crowd.ts); file này chỉ hiển thị và gửi lệnh.
import { activeEscapeGate, CRATE_BY_ID, CROWD, DONATE, DONATE_EVENTS, EVENTS, FREE_CHAOS, type DonatePack, type EventId, EVENT_TIMES_SEC, TEAM_COLORS, TEAM_NAMES, type C2S, type PredictionQ, type S2C, type Snapshot, type StreamDropEvent, type V3 } from "@bb/shared";
import * as THREE from "three";
import type { GameScene } from "../../engine/scene";
import { hydrateLootThumbs } from "../../engine/loot-thumbs";
import "../../styles/spectator.css";
import { esc } from "../dom";
import { icon } from "../icons";

const PACK_ICON: Record<DonatePack, string> = { fireworks: "star", call: "bolt", now: "trophy", bounty: "coin" };
type Mode = "follow" | "free" | "director";

/** Điểm "hấp dẫn" của một người chơi cho camera đạo diễn: ôm rương, đang bán/cướp, gần két địch, đông người xung quanh */
export function interestScore(s: Snapshot, id: string, vaults: V3[], gate?: V3): number {
  const me = s.players.find((p) => p.id === id);
  if (!me || me.dead) return -1;
  let sc = 0;
  if (me.treasure) sc += 6;
  if (me.treasure && gate) sc += Math.max(0, 12 - Math.hypot(me.p[0] - gate[0], me.p[2] - gate[2])) / 2;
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
  private onKey = (e: KeyboardEvent) => {
    this.held.add(e.code);
    this.act();
    if (this.active && this.mode === "follow") {
      if (e.code === "ArrowRight") { e.preventDefault(); this.next(); }
      else if (e.code === "ArrowLeft") { e.preventDefault(); this.prev(); }
    }
  };
  private onKeyUp = (e: KeyboardEvent) => this.held.delete(e.code);
  private onCanvasClick = () => {
    if (!this.active || this.mode !== "free") return;
    this.lockFreeCam();
  };
  private onPtrLock = () => { this.updateFreeHint(); };
  private chip: HTMLElement;
  private canvas: HTMLCanvasElement | null = null;
  /** Cấu hình donate do server gửi + lựa chọn sự kiện hiện có (main.ts cập nhật) */
  private dcfg: Extract<S2C, { t: "donateCfg" }> | null = null;
  private dpack: DonatePack = "fireworks";
  private dev: EventId | undefined;
  private freeEv: EventId = "big_head";
  private dBusy = false;
  private cooldownUntil = 0;
  private activeDrop: { ev: StreamDropEvent; status: "open" | "claiming" | "claimed" | "exhausted" | "expired"; hideAt?: number } | null = null;
  voteOptions: EventId[] = [];
  walletOk = () => false;
  getFid = () => "";
  setDonateBusy(on: boolean) { this.dBusy = on; this.renderDonate(); }
  constructor(private gs: GameScene, private send: (m: C2S) => void, private vaults: () => [number, number, number][]) {
    this.canvas = document.getElementById("game") as HTMLCanvasElement | null;
    this.root = document.createElement("div");
    this.root.id = "specHud"; this.root.className = "hidden";
    this.root.innerHTML = `
      <div class="sp-top">
        <div class="sp-fan" title="${tr("Điểm Fan dùng để Phá Sân miễn phí hoặc đặt Dự đoán (+12/phút xem · +3 mỗi lần Cổ vũ)")}">${icon("star", 15)}<span>${tr("Điểm Fan")}</span> <b data-fan>0</b></div>
        <div class="sp-hype" data-hypewrap title="${tr("Thanh Hype đạt 100% sẽ tự kích hoạt 1 Sự kiện Hỗn loạn trên sân! Bấm Cổ vũ hoặc Bơm Hype để tăng nhanh")}"><span>${tr("Hype")}</span><i><u data-hype></u></i><b data-hpct>0%</b><small class="sp-hype-hint">${tr("100% → Sự kiện")}</small></div>
        <div class="sp-info" data-info></div>
      </div>
      <div class="sp-side hidden">
        <div class="sp-side-head"><h4>${icon("star", 15)}${tr("Dự đoán")}</h4><small data-lock></small><div class="sp-stake"><button data-st="10">10</button><button data-st="50" class="on">50</button><button data-st="100">100</button><button data-st="500">500</button></div></div>
        <div class="sp-qlist" data-qs></div>
      </div>
      <div class="sp-bottom">
        <div class="sp-cam-hint hidden" data-freehint>${tr("Bấm vào sân để ẩn chuột & xoay camera · WASD / Q / E · ESC hiện chuột")}</div>
        <div class="sp-drop hidden" data-drop></div>
        <div class="sp-don hidden" data-chaos></div>
        <div class="sp-don hidden" data-don></div>
        <div class="sp-dock">
          <div class="sp-cam">
            <button data-cam="follow" class="on" title="${tr("Bám theo từng người chơi (dùng phím mũi tên hoặc Tab để đổi)")}">${tr("Theo dõi")}</button>
            <button data-cam="free" title="${tr("Bay tự do bằng WASD/Q/E, ẩn chuột để xoay góc nhìn")}">${tr("Tự do")}</button>
            <button data-cam="director" title="${tr("Camera tự động quay theo pha gay cấn nhất (ôm rương, cướp két, giao tranh)")}">${tr("Đạo diễn")}</button>
          </div>
          <div class="sp-follow" data-follow>
            <button type="button" data-fprev title="${tr("Người chơi trước")}">${icon("back", 16)}</button>
            <span class="sp-fname" data-fname>—</span>
            <button type="button" data-fnext title="${tr("Người chơi kế tiếp")}">${icon("next", 16)}</button>
          </div>
          <div class="sp-cheer">${TEAM_NAMES.map((n, i) => `<button data-cheer="${i}" style="--c:${TEAM_COLORS[i]}" title="${esc(tr(`Cổ vũ đội ${n} (+2 Hype, +3 Điểm Fan)`))}">${icon("flag", 14)}<span>${tr(n)}</span><em data-cc="${i}">0</em></button>`).join("")}</div>
          <button data-chaostoggle class="chaos" title="${tr("Tác động vui nhộn miễn phí / bằng Điểm Fan")}">${icon("bolt", 15)}<span>${tr("Phá Sân")}</span></button>
          <button data-dontoggle class="don" title="${tr("Gửi Donate ủng hộ chủ phòng")}">${icon("coin", 15)}<span>${tr("Donate")}</span></button>
        </div>
      </div>`;
    document.body.appendChild(this.root);
    this.chip = document.createElement("div"); this.chip.id = "crowdChip"; this.chip.className = "hidden";
    this.chip.innerHTML = `<strong>● LIVE</strong>${icon("eye", 16)}<b data-n>0</b><span>${tr("khán giả")}</span>`;
    document.body.appendChild(this.chip);
    const q = <T extends Element>(s: string) => this.root.querySelector<T>(s)!;
    this.root.querySelectorAll<HTMLButtonElement>("[data-cheer]").forEach((b) => (b.onclick = () => this.cheer(Number(b.dataset.cheer), b)));
    this.root.querySelectorAll<HTMLButtonElement>("[data-cam]").forEach((b) => (b.onclick = () => this.setMode(b.dataset.cam as Mode)));
    q<HTMLButtonElement>("[data-fprev]").onclick = () => this.prev();
    q<HTMLButtonElement>("[data-fnext]").onclick = () => this.next();
    this.root.querySelectorAll<HTMLButtonElement>("[data-st]").forEach((b) => (b.onclick = () => { this.stake = Number(b.dataset.st); this.root.querySelectorAll("[data-st]").forEach((x) => x.classList.toggle("on", x === b)); }));
    q<HTMLElement>("[data-qs]").addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-opt]");
      if (b) this.predict(b.dataset.q!, Number(b.dataset.opt));
    });
    q<HTMLElement>("[data-chaostoggle]").onclick = () => {
      q<HTMLElement>("[data-don]").classList.add("hidden");
      q<HTMLElement>("[data-chaos]").classList.toggle("hidden");
      this.renderFreeChaos();
    };
    q<HTMLElement>("[data-dontoggle]").onclick = () => {
      q<HTMLElement>("[data-chaos]").classList.add("hidden");
      q<HTMLElement>("[data-don]").classList.toggle("hidden");
      this.renderDonate();
    };
    q<HTMLElement>("[data-drop]").addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-drop-claim]");
      if (!btn || !this.activeDrop || this.activeDrop.status !== "open") return;
      this.activeDrop.status = "claiming";
      this.renderDrop();
      const f = this.getFid();
      this.send({ t: "claimStreamDrop", dropId: this.activeDrop.ev.dropId, ...(f ? { fid: f } : {}) });
    });
    q<HTMLElement>("[data-don]").addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      const pk = t.closest<HTMLElement>("[data-dpack]"); if (pk) { this.dpack = pk.dataset.dpack as DonatePack; this.renderDonate(); return; }
      if (t.closest("[data-dsend]")) {
        const box = q<HTMLElement>("[data-don]");
        const msg = box.querySelector<HTMLInputElement>("[data-dmsg]")?.value ?? "", ev = this.dev;
        document.dispatchEvent(new CustomEvent("bb:donate", { detail: { pack: this.dpack, msg, event: ev || undefined, cfg: this.dcfg } }));
      }
    });
    addEventListener("pointerdown", () => this.act());
    addEventListener("keydown", this.onKey);
    addEventListener("keyup", this.onKeyUp);
    this.canvas?.addEventListener("mousedown", this.onCanvasClick);
    document.addEventListener("pointerlockchange", this.onPtrLock);
  }

  private lockFreeCam() {
    const cv = this.canvas;
    if (!cv || document.pointerLockElement === cv) return;
    try {
      const pr = (cv.requestPointerLock as unknown as (o?: { unadjustedMovement?: boolean }) => Promise<void> | void)?.({ unadjustedMovement: true });
      if (pr && typeof (pr as Promise<void>).catch === "function") (pr as Promise<void>).catch(() => cv.requestPointerLock?.());
    } catch { cv.requestPointerLock?.(); }
  }
  private updateFreeHint() {
    const h = this.root.querySelector<HTMLElement>("[data-freehint]");
    if (!h) return;
    const locked = !!this.canvas && document.pointerLockElement === this.canvas;
    h.classList.toggle("hidden", !this.active || this.mode !== "free" || locked);
  }

  /** Bật khi vào xem trận; tắt khi hết trận hoặc rời */
  setActive(on: boolean) {
    this.active = on;
    document.getElementById("hud")?.classList.toggle("spectator-hud", on);
    this.root.classList.toggle("hidden", !on);
    if (!on) {
      this.root.querySelectorAll("[data-chaos],[data-don]").forEach(panel => panel.classList.add("hidden"));
      this.root.querySelector("[data-don]")!.replaceChildren();
      this.chip.classList.add("hidden");
      this.dcfg = null;
      this.setMode("follow");
      this.qs.clear(); this.bets.clear(); this.results.clear();
      this.activeDrop = null;
      this.renderDrop(); this.render();
      cancelAnimationFrame(this.raf);
      return;
    }
    this.setTeams(this.vaults().length);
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
  private cheer(team: number, btn?: HTMLButtonElement) {
    if (this.cheerCd > 0) return;
    this.cheerCd = CROWD.cheerCdSec;
    this.send({ t: "cheer", team });
    if (btn) {
      const pop = document.createElement("span");
      pop.className = "sp-cheer-pop";
      pop.style.setProperty("--c", TEAM_COLORS[team] ?? "#ffd23f");
      pop.textContent = `+${CROWD.cheerFan} Fan · +${CROWD.cheerHype} Hype`;
      btn.appendChild(pop);
      setTimeout(() => pop.remove(), 950);
    }
  }
  private predict(qid: string, option: number) {
    const q = this.qs.get(qid);
    const b = this.bets.get(qid);
    if (!q || q.state !== "open" || !this.fan || (b && b.option !== option)) return;
    this.send({ t: "predict", qid, option, points: this.stake });
    this.bets.set(qid, { option, stake: Math.min(CROWD.maxStake, (b?.stake ?? 0) + Math.min(this.stake, this.fan)) });
    this.render();
  }

  setMode(m: Mode) {
    this.mode = m;
    this.root.querySelectorAll<HTMLElement>("[data-cam]").forEach((b) => b.classList.toggle("on", b.dataset.cam === m));
    const fol = this.root.querySelector<HTMLElement>("[data-follow]");
    if (fol) {
      fol.classList.toggle("hidden", m === "free");
      fol.classList.toggle("dir", m === "director");
    }
    if (m === "free") {
      const f = this.gs.followOverride ? this.gs.animalPos(this.gs.followOverride) : null;
      this.gs.freeCam = new THREE.Vector3(f?.[0] ?? 0, (f?.[1] ?? 0) + 4, f?.[2] ?? 0);
      this.lockFreeCam();
    } else {
      this.gs.freeCam = null;
      if (document.pointerLockElement) try { document.exitPointerLock(); } catch { /* bỏ qua */ }
    }
    if (m !== "director") { if (m === "follow") this.gs.followOverride = null; } else this.dirTimer = 0;
    this.updateFreeHint();
    this.renderFollowName();
  }
  /** Đổi người theo dõi trước / sau (chế độ Theo dõi) */
  prev() { if (this.mode === "follow") { this.gs.spectateIdx--; this.renderFollowName(); } }
  next() { if (this.mode === "follow") { this.gs.spectateIdx++; this.renderFollowName(); } }

  private renderFollowName() {
    const el = this.root.querySelector<HTMLElement>("[data-fname]");
    if (!el || !this.last) return;
    const list = this.last.players.filter((p) => !p.id.startsWith("decoy"));
    if (!list.length) { el.textContent = "—"; return; }
    const cur = this.mode === "director" && this.gs.followOverride
      ? list.find((p) => p.id === this.gs.followOverride) ?? list[0]
      : list[((this.gs.spectateIdx % list.length) + list.length) % list.length];
    const idx = list.indexOf(cur) + 1;
    const label = (this.mode === "director" ? "Auto: " : `${idx}/${list.length} · `) + cur.name;
    if (el.title !== label || !el.firstElementChild) {
      el.title = label;
      el.innerHTML = `<i style="background:${TEAM_COLORS[cur.team]}"></i>${esc(label)}`;
    }
  }

  private directorPick() {
    const s = this.last!, v = this.gs.showSellVaults ? this.vaults() : [];
    const gate = activeEscapeGate(this.gs.mapDef, s.mechanics ?? [])?.pos;
    let best = "", bs = -1e9;
    for (const p of s.players) { if (p.id.startsWith("decoy")) continue; const sc = interestScore(s, p.id, v, gate) + (p.id === this.gs.followOverride ? 1.5 : 0); if (sc > bs) { bs = sc; best = p.id; } }
    if (best) { this.gs.followOverride = best; this.renderFollowName(); }
  }

  private setTeams(count: number) {
    this.root.classList.toggle("four", count === 4);
    this.chip.classList.toggle("live-four", count === 4);
    this.root.querySelectorAll<HTMLElement>("[data-cheer]").forEach(b =>
      b.classList.toggle("hidden", Number(b.dataset.cheer) >= count));
  }

  onSnapshot(s: Snapshot) {
    if (this.active && this.last?.vaults.length !== s.vaults.length) this.setTeams(s.vaults.length);
    this.last = s;
    if (this.active) { this.renderInfo(s); this.renderFollowName(); }
  }

  onMessage(m: S2C) {
    if (m.t === "crowd") {
      this.chip.classList.toggle("hidden", m.n <= 0);
      this.chip.querySelector("[data-n]")!.textContent = String(m.n);
      m.cheers.forEach((cnt, i) => {
        const cc = this.root.querySelector<HTMLElement>(`[data-cc="${i}"]`);
        if (cc) cc.textContent = String(cnt);
      });
      this.gs.setCrowd(m.n, m.cheers);
      return;
    }
    if (m.t === "hype") {
      this.hype = m.v;
      const pct = Math.max(0, Math.min(100, Math.round((m.v / m.max) * 100)));
      this.root.querySelector<HTMLElement>("[data-hype]")!.style.width = `${pct}%`;
      const pctEl = this.root.querySelector<HTMLElement>("[data-hpct]");
      if (pctEl) pctEl.textContent = `${pct}%`;
      this.root.querySelector<HTMLElement>("[data-hypewrap]")?.classList.toggle("hot", pct >= 75);
      return;
    }
    if (m.t === "fan") { this.fan = m.points; this.root.querySelector("[data-fan]")!.textContent = String(m.points); this.renderFreeChaos(); return; }
    if (m.t === "donateCfg") {
      this.dcfg = { ...m };
      this.cooldownUntil = performance.now() + m.cdLeft * 1000;
      this.renderDonate();
      return;
    }
    if (m.t === "prediction") { this.qs.set(m.q.id, m.q); this.render(); return; }
    if (m.t === "predResult") { this.results.set(m.qid, { payout: m.payout, stake: m.stake }); this.render(); return; }
    if (m.t === "streamDrop") {
      this.activeDrop = { ev: m.drop, status: m.drop.claimedCount >= m.drop.totalSlots ? "exhausted" : "open" };
      this.renderDrop();
      return;
    }
    if (m.t === "streamDropUpdate" && this.activeDrop?.ev.dropId === m.dropId) {
      this.activeDrop.ev.claimedCount = m.claimedCount;
      this.activeDrop.ev.totalSlots = m.totalSlots;
      if (this.activeDrop.status === "open" && m.claimedCount >= m.totalSlots) {
        this.activeDrop.status = "exhausted";
        this.activeDrop.hideAt = Date.now() + 3000;
      }
      this.renderDrop();
      return;
    }
    if (m.t === "streamDropClaimed" && this.activeDrop?.ev.dropId === m.dropId) {
      this.activeDrop.ev.claimedCount = m.claimedCount;
      this.activeDrop.ev.totalSlots = m.totalSlots;
      this.activeDrop.status = "claimed";
      this.activeDrop.hideAt = Date.now() + 3000;
      this.renderDrop();
      return;
    }
  }

  onDropError(code: string) {
    if (!this.activeDrop) return;
    if (code === "DROP_EXHAUSTED") this.activeDrop.status = "exhausted";
    else if (code === "ALREADY_CLAIMED") this.activeDrop.status = "claimed";
    else if (code === "DROP_EXPIRED" || code === "DROP_NOT_FOUND") this.activeDrop.status = "expired";
    else {
      if (this.activeDrop.status === "claiming") {
        this.activeDrop.status = "open";
        this.renderDrop();
      }
      return;
    }
    this.activeDrop.hideAt = Date.now() + 3000;
    this.renderDrop();
  }

  private renderDrop() {
    const box = this.root.querySelector<HTMLElement>("[data-drop]");
    if (!box) return;
    if (!this.activeDrop) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    const { ev, status } = this.activeDrop;
    const crate = CRATE_BY_ID[ev.crateId];
    const leftSec = Math.max(0, Math.ceil((ev.expiresAt - Date.now()) / 1000));
    const slotsLeft = Math.max(0, ev.totalSlots - ev.claimedCount);
    const btnText = status === "claiming"
      ? "Đang nhận…"
      : status === "claimed"
        ? "Đã nhận!"
        : status === "exhausted"
          ? "Hết lượt"
          : status === "expired"
            ? "Hết giờ"
            : `Nhận ngay (${slotsLeft})`;
    const disabled = status !== "open" || leftSec <= 0 || slotsLeft <= 0;
    box.classList.remove("hidden");
    box.innerHTML = `
      ${crate ? `<img data-glb="${crate.glb}" alt="">` : icon("chest", 24)}
      <div class="sp-drop-info">
        <div class="sp-drop-title"><b>${tr("Stream Drop")}: ${esc(crate?.name ?? ev.crateId)}</b></div>
        <div class="sp-drop-meta">${tr("Bởi")} <b>${esc(ev.triggeredBy)}</b> · @${esc(ev.streamerTag)} · ${ev.claimedCount}/${ev.totalSlots} ${tr("đã nhận")}</div>
      </div>
      <div class="sp-drop-act">
        <span class="sp-drop-cd">${leftSec}s</span>
        <button type="button" class="ok" data-drop-claim ${disabled ? "disabled" : ""}>${tr(btnText)}</button>
      </div>`;
    hydrateLootThumbs(box);
  }

  /** Bảng Phá Sân MIỄN PHÍ / Điểm Fan — bất kỳ khán giả nào cũng tác động làm trận đấu điên hơn */
  renderFreeChaos() {
    const box = this.root.querySelector<HTMLElement>("[data-chaos]");
    if (!box || box.classList.contains("hidden")) return;
    box.innerHTML = `
      <div class="sp-packs">
        <button type="button" data-fchaos="hype" title="${tr(`Miễn phí! Bơm +${FREE_CHAOS.hypeBoost} Hype (đầy 100% tự nổ sự kiện)`)}"><b>${icon("star", 14)}${tr("Bơm Hype")}</b><i class="p">${tr("Miễn phí")}</i></button>
        <button type="button" data-fchaos="crate" ${this.fan < FREE_CHAOS.crateFan ? "disabled" : ""} title="${tr("Thả ngay 1 thùng vũ khí xuống giữa sân")}"><b>${icon("chest", 14)}${tr("Thả Vũ Khí")}</b><i class="p">${FREE_CHAOS.crateFan} <span>${tr("Fan")}</span></i></button>
        <button type="button" data-fchaos="event" ${this.fan < FREE_CHAOS.eventFan ? "disabled" : ""} title="${tr("Kích hoạt ngay sự kiện bạn chọn bên dưới")}"><b>${icon("bolt", 14)}${tr("Gọi Sự Kiện")}</b><i class="p">${FREE_CHAOS.eventFan} <span>${tr("Fan")}</span></i></button>
        <button type="button" data-fchaos="roulette" ${this.fan < FREE_CHAOS.rouletteFan ? "disabled" : ""} title="${tr("Quay ngẫu nhiên 2 sự kiện chồng nhau cùng lúc!")}"><b>${icon("trophy", 14)}${tr("Combo x2")}</b><i class="p">${FREE_CHAOS.rouletteFan} <span>${tr("Fan")}</span></i></button>
      </div>
      <div class="m">${tr("Điểm Fan:")} <b>${this.fan}</b> ${tr("· Chọn sự kiện rồi bấm")} <b>${tr("Gọi Sự Kiện")}</b> ${tr("hoặc thử vận may")} <b>${tr("Combo x2")}</b>!</div>
      <div class="sp-evs">${DONATE_EVENTS.map((e) => `<button type="button" data-fev="${e}" class="${e === this.freeEv ? "on" : ""}" title="${esc(tr(EVENTS[e].desc))}">${esc(tr(EVENTS[e].name))}</button>`).join("")}</div>`;
    box.querySelectorAll<HTMLButtonElement>("[data-fev]").forEach((b) => (b.onclick = () => {
      this.freeEv = b.dataset.fev as EventId;
      box.querySelectorAll("[data-fev]").forEach((x) => x.classList.toggle("on", x === b));
    }));
    box.querySelectorAll<HTMLButtonElement>("[data-fchaos]").forEach((b) => (b.onclick = () => {
      const kind = b.dataset.fchaos as "hype" | "crate" | "event" | "roulette";
      this.send({ t: "specChaos", kind, event: kind === "event" ? this.freeEv : undefined });
    }));
  }

  /** Bảng gói donate: 4 tầng gói vui nhộn (Pháo Hoa, Gọi Hỗn Loạn 10 sự kiện, Treo Thưởng, Vòng Quay Combo 2 sự kiện) */
  renderDonate() {
    const box = this.root.querySelector<HTMLElement>("[data-don]")!; if (box.classList.contains("hidden")) return;
    const draft = box.querySelector<HTMLInputElement>("[data-dmsg]");
    const c = this.dcfg;
    if (!c || !c.open) { box.innerHTML = `<div class="m">${tr(c ? "Phòng đang không nhận donate" : "Đang tải…")}</div>`; return; }
    const need: readonly EventId[] = this.dpack === "call" ? DONATE_EVENTS : [];
    const curEv = need.includes(this.dev as EventId) ? this.dev : need[0];
    if (curEv) this.dev = curEv;
    const evSel = need.length
      ? `<div class="sp-evs">${need.map((e) => `<button type="button" data-dev-btn="${e}" class="${e === curEv ? "on" : ""}" title="${esc(tr(EVENTS[e].desc))}">${esc(tr(EVENTS[e].name))}</button>`).join("")}</div>`
      : "";
    const split = c.hasHost ? `${c.hostPct}% cho chủ phòng · ${100 - c.hostPct}% dự án` : "100% cho dự án";
    const packDesc = DONATE.packs[this.dpack].desc;
    box.innerHTML = `<div class="sp-packs">${(Object.keys(DONATE.packs) as DonatePack[]).map((k) => `<button data-dpack="${k}" class="${k === this.dpack ? "on" : ""}" title="${DONATE.packs[k].desc}"><b>${icon(PACK_ICON[k], 14)}${esc(tr(DONATE.packs[k].name))}</b><i class="p">${DONATE.packs[k].lamports / 1e9} SOL</i></button>`).join("")}</div>`
      + `<div class="m"><b>${esc(tr(packDesc))}</b> · ${split}${this.dpack === "now" || this.dpack === "call" ? ` · ${tr("Hồi")} <b data-cooldown>${c.cdLeft}</b>s` : ""}</div>`
      + `<div class="sp-donform">${evSel}<input data-dmsg maxlength="${DONATE.msgMax}" placeholder="${tr("Tin nhắn nổi bật trên stream (tuỳ chọn)")}" /><button data-dsend class="primary" data-x></button></div>`;
    this.updateSendButton();
    if (draft) box.querySelector<HTMLInputElement>("[data-dmsg]")!.value = draft.value;
    box.querySelectorAll<HTMLButtonElement>("[data-dev-btn]").forEach((b) => b.onclick = () => {
      this.dev = b.dataset.devBtn as EventId;
      box.querySelectorAll("[data-dev-btn]").forEach((x) => x.classList.toggle("on", x === b));
    });
    box.querySelectorAll("input").forEach((i) => i.addEventListener("keydown", (e) => e.stopPropagation()));
  }

  private updateSendButton() {
    const button = this.root.querySelector<HTMLButtonElement>("[data-dsend]");
    if (!button || !this.dcfg) return;
    const remaining = this.dcfg.cdLeft;
    const cooldown = this.root.querySelector("[data-cooldown]");
    if (cooldown) cooldown.textContent = String(remaining);
    const needsWait = !!cooldown && remaining > 0;
    button.disabled = this.dBusy || (this.walletOk() && needsWait);
    button.textContent = !this.walletOk() ? tr("Kết nối ví") : this.dBusy ? tr("Đang gửi…")
      : needsWait ? tr("Hồi") + " " + remaining + "s" : tr("Gửi");
  }

  private render() {
    const box = this.root.querySelector<HTMLElement>("[data-qs]")!;
    box.innerHTML = "";
    const recent = [...this.qs.values()].slice(-2).reverse();
    this.root.querySelector(".sp-side")!.classList.toggle("hidden", !recent.length);
    this.root.querySelector("[data-lock]")!.textContent = "";
    for (const q of recent) {
      const el = document.createElement("div"); el.className = `sp-q ${q.state}`;
      const total = q.pool.reduce((a, b) => a + b, 0) || 1;
      const bet = this.bets.get(q.id), res = this.results.get(q.id);
      const status = q.state === "open" ? `${tr("Khoá sau")} ${Math.ceil(q.lockIn)}s`
        : q.state === "locked" ? tr("Đã khoá") : q.state === "void" ? tr("Hoàn điểm") : "";
      if (q === recent[0]) this.root.querySelector("[data-lock]")!.textContent = status;
      el.innerHTML = `<div class="t">${esc(tr(q.title))}</div><div class="sp-options ${q.options.length === 4 ? "quad" : ""}">` + q.options.map((o, i) => `<button data-q="${esc(q.id)}" data-opt="${i}" ${q.state !== "open" ? "disabled" : ""} class="${bet?.option === i ? "mine" : ""} ${q.state === "resolved" && q.result === i ? "win" : ""}"><span>${esc(tr(o))}</span><i style="width:${Math.round((q.pool[i] / total) * 100)}%"></i><b>${q.pool[i]}</b></button>`).join("")
        + `</div><div class="m">${q !== recent[0] ? `<span data-lock>${status}</span>` : ""}${bet ? ` · <span>${tr("Đã đặt")}</span> <b>${bet.stake}</b>` : ""}${res ? ` · ${res.payout > 0 ? `<span>${tr("Bạn đúng!")}</span> +` + res.payout : `<span>${tr("Chưa đúng")}</span>`}` : ""}</div>`;
      box.appendChild(el);
    }
  }
  /** Cập nhật đếm ngược khoá mỗi giây */
  tickSecond() {
    if (!this.active) return;
    for (const q of this.qs.values()) if (q.state === "open") q.lockIn = Math.max(0, q.lockIn - 1);
    if (this.dcfg && this.dcfg.cdLeft > 0) {
      // The server sends a fresh duration when a donation changes the cooldown.
      this.dcfg.cdLeft = Math.max(0, Math.ceil((this.cooldownUntil - performance.now()) / 1000));
      this.updateSendButton();
    }
    // Keep buttons mounted while the pointer is down, even on a slow frame.
    const recent = [...this.qs.values()].slice(-2).reverse();
    this.root.querySelectorAll<HTMLElement>("[data-lock]").forEach((label, i) => {
      const q = recent[i];
      if (q?.state === "open") label.textContent = tr("Khoá sau") + " " + Math.ceil(q.lockIn) + "s";
    });
    if (this.activeDrop) {
      const now = Date.now();
      if (this.activeDrop.status === "open" && now >= this.activeDrop.ev.expiresAt) {
        this.activeDrop.status = "expired";
        this.activeDrop.hideAt = now + 3000;
      }
      if (this.activeDrop.hideAt && now >= this.activeDrop.hideAt) {
        this.activeDrop = null;
      }
      const countdown = this.root.querySelector(".sp-drop-cd");
      if (this.activeDrop && now < this.activeDrop.ev.expiresAt && countdown) {
        countdown.textContent = Math.max(0, Math.ceil((this.activeDrop.ev.expiresAt - now) / 1000)) + "s";
      } else this.renderDrop();
    }
  }

  private renderInfo(s: Snapshot) {
    const info = this.root.querySelector<HTMLElement>("[data-info]")!;
    const mode = s.modeState?.mode;
    if (mode === "last_stand" || mode === "chaos_lab" || mode === "team_score") {
      info.textContent = tr(mode === "team_score" ? "Đưa vật ghi điểm vào mục tiêu" : "Sống sót để thắng vòng");
      return;
    }
    const carriers = s.players.filter((p) => p.treasure).map((p) => `<span style="color:${TEAM_COLORS[p.team]}">${esc(p.name)}</span>`).join(", ");
    if (mode === "heist_rush") {
      const gate = activeEscapeGate(this.gs.mapDef, s.mechanics ?? []);
      const objective = gate ? tr("Mang rương tới bến đang mở") + " · " + tr(gate.label) : tr("Chờ bến thoát mở");
      info.innerHTML = `${esc(objective)} · ${carriers || "—"}`;
      return;
    }
    const sell = s.treasures.find((t) => t.state === "selling");
    info.innerHTML =
      `<span>${tr("Đang ôm rương")}</span>: ${carriers || "—"}${sell ? ` · <span>${tr("Đang bán")}</span> ${Math.round(sell.sellProgress * 100)}%` : ""}`;
  }
}
void EVENTS;
void EVENT_TIMES_SEC;
