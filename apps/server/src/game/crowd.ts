// Khán giả tương tác (V4 §2): cổ vũ, Thanh Hype, Điểm Fan, dự đoán kiểu pari-mutuel (chỉ bằng Điểm Fan).
// Server là nguồn sự thật: client chỉ hiển thị. Gắn vào Match (tick, sự kiện rương, vote sự kiện, kết thúc trận).
import {
  CROWD, DONATE, DONATE_EVENTS, EVENTS, EVENT_VOTE_SEC, FREE_CHAOS,
  STREAM_DROP_COOLDOWN_SEC, STREAM_DROP_DEFAULT_SLOTS, STREAM_DROP_DURATION_MS, STREAM_DROP_MAX_PER_MATCH,
  TEAM_NAMES, rollWinCrate,
  sanitizeStreamText, type ChaosAction, type DonatePack, type EventId, type PredictionQ, type S2C, type StreamDropEvent, type TreasureEvent, type StreamTriggerEvent,
} from "@bb/shared";
import { addFan, getFan } from "../storage/fanstore.js";
import { createStreamDrop, getStreamDrop } from "../storage/lootstore.js";
import type { Match } from "./match.js";
import { ChaosDirector } from "../stream/director.js";
import { randomUUID } from "node:crypto";

interface Bet { id: string; key: string; option: number; stake: number }
const SOL_DONATE_ACTION: Record<DonatePack, ChaosAction> = {
  fireworks: "cheer_burst", call: "trigger_event", bounty: "bounty_leader", now: "combo_roulette",
};
interface Q extends PredictionQ { lockAt: number; resolveAt?: number; bets: Bet[]; raided?: boolean; opened: number }
interface Member { key: string; send: (m: S2C) => void; lastAct: number; watchedAt: number; cheers: number; cheerAt: number }

export class Crowd {
  hype = 0;
  cheers = [0, 0, 0, 0];
  events = 0;
  private lastEventAt = -1e9;
  private qs: Q[] = [];
  private qSeq = 0;
  private members = new Map<string, Member>();
  private lastDecay = 0;
  private lastSent = { hype: -1, crowd: "" };
  private nextRaidAt = 0;
  private lastTop = -1e9;
  private donEvents = 0;
  private donEventAt = -1e9;
  private freeEventAt = -1e9;
  private freeCrateAt = -1e9;
  private freeHypeBy = new Map<string, number>();
  private nowBy = new Map<string, number>();
  private winnerOpened = false;
  private lastStreamDropAt = -1e9;
  private streamDropsCount = 0;
  private activeDrop: StreamDropEvent | null = null;
  private customHypeDropQueued = false;
  /** Số giây trễ của snapshot gửi khán giả */
  delaySec = process.env.SPECTATOR_DELAY_SEC !== undefined ? Number(process.env.SPECTATOR_DELAY_SEC) : CROWD.delaySec;
  constructor(private m: Match) {}
  readonly director = new ChaosDirector({
    execute: e => this.applyStreamEvent(e),
    onQueue: q => this.m.broadcast({ t: "chaosQueue", ...q }),
    onError: e => console.warn("[stream] effect failed", e instanceof Error ? e.message : "unknown"),
  });

  tickStream() {
    if (this.m.state === "ended") return; // Safe Mode gifts wait for the next match, or disposal if the room closes.
    const threshold = this.director.policy.dropHypeThreshold;
    if (this.hype < threshold) this.customHypeDropQueued = false;
    else if (this.m.state === "playing" && threshold < CROWD.hypeMax && !this.customHypeDropQueued) {
      this.customHypeDropQueued = this.director.enqueue({ platform: "solana", eventId: `hype:${randomUUID()}`,
        senderName: `Hype ${threshold}%`, action: "stream_drop", valueUsdEst: 0, rawLabel: "Hype" });
    }
    this.director.tick(this.streamContext());
  }

  private streamContext() {
    return { now: Date.now(), playing: this.m.state === "playing",
      remainingSec: this.m.durationSec > 0 ? this.m.durationSec - this.m.time : Infinity,
      activeEvents: [...this.m.activeEvents.keys()] };
  }

  private applyStreamEvent(e: StreamTriggerEvent) {
    const policy = this.director.policy;
    const pool = DONATE_EVENTS.filter(ev => !policy.disabledEvents.includes(ev) && !this.m.activeEvents.has(ev)
      && !(ev === "wind" && this.m.activeEvents.has("quake")) && !(ev === "quake" && this.m.activeEvents.has("wind")));
    const activate = (ev: EventId) => {
      this.m.activateEvent(ev); this.m.broadcast({ t: "crowdEvent", option: ev, by: "hype" });
    };
    let pack: DonatePack = "fireworks";
    if (e.action === "cheer_burst") {
      if (!e.donatePack) this.addHype(e.hype ?? Math.min(10, e.count ?? 1));
      if (this.m.state === "playing") for (const p of this.m.map.dropPoints.slice(0, 4)) this.m.emit("deposit", [p[0], p[1] + 2, p[2]]);
    } else if (e.action === "spawn_crate") this.m.spawnBonusCrate();
    else if (e.action === "trigger_event") {
      pack = "call";
      const pick = e.preferredEvent && pool.includes(e.preferredEvent) ? e.preferredEvent : pool[0];
      if (pick) activate(pick);
    } else if (e.action === "bounty_leader") {
      pack = "bounty";
      this.m.donateBounty(e.senderName);
      if (e.donatePack) this.maybeSpawnStreamDrop(e.senderName);
    }
    else if (e.action === "combo_roulette") {
      pack = "now";
      // Choose compatible effects without replacing an existing one.
      const picks: EventId[] = [];
      while (pool.length && picks.length < 2) {
        const ev = pool.splice(Math.floor(this.m.rand() * pool.length), 1)[0];
        if ((ev === "wind" && picks.includes("quake")) || (ev === "quake" && picks.includes("wind"))) continue;
        picks.push(ev);
      }
      for (const ev of picks) activate(ev);
      this.maybeSpawnStreamDrop(e.senderName);
    } else if (e.action === "stream_drop") { pack = "now"; this.maybeSpawnStreamDrop(e.senderName); }
    if (!e.donatePack) {
      this.m.broadcast({ t: "streamAlert", event: e });
      this.m.broadcast({ t: "donated", who: `${e.simulated ? "[Thử] " : ""}${e.senderName}`, pack, msg: e.message || undefined, sig: e.eventId });
    }
    this.pushCrowd(true);
  }

  get count() { return this.members.size; }
  private now() { return this.m.time; }

  syncDropUpdate(dropId: string, claimedCount: number, totalSlots: number) {
    if (this.activeDrop && this.activeDrop.dropId === dropId) {
      this.activeDrop.claimedCount = claimedCount;
      this.activeDrop.totalSlots = totalSlots;
    }
  }

  maybeSpawnStreamDrop(triggeredBy: string): StreamDropEvent | null {
    if (this.m.state !== "playing") return null;
    if (this.streamDropsCount >= STREAM_DROP_MAX_PER_MATCH) return null;
    const t = this.now();
    if (t - this.lastStreamDropAt < STREAM_DROP_COOLDOWN_SEC) return null;
    if (this.activeDrop && Date.now() < this.activeDrop.expiresAt) return null;
    const crate = rollWinCrate(this.m.rand);
    const totalSlots = Math.max(STREAM_DROP_DEFAULT_SLOTS, Math.min(25, this.members.size || STREAM_DROP_DEFAULT_SLOTS));
    const drop = createStreamDrop({
      matchId: this.m.id,
      roomCode: this.m.code,
      crateId: crate.id,
      totalSlots,
      triggeredBy,
      streamerTag: this.m.streamerTag(),
      durationMs: STREAM_DROP_DURATION_MS,
    });
    this.lastStreamDropAt = t;
    this.streamDropsCount++;
    this.activeDrop = drop;
    this.m.broadcast({ t: "streamDrop", drop });
    return drop;
  }

  join(id: string, key: string, send: (m: S2C) => void) {
    this.members.set(id, { key, send, lastAct: this.now(), watchedAt: this.now(), cheers: 0, cheerAt: -1e9 });
    this.addHype(CROWD.joinHype);
    send({ t: "fan", points: getFan(key) });
    send(this.donateCfg());
    for (const q of this.qs) if (q.state === "open" || q.state === "locked") send({ t: "prediction", q: this.view(q) });
    if (this.activeDrop && this.activeDrop.expiresAt > Date.now()) {
      const fresh = getStreamDrop(this.activeDrop.dropId) ?? this.activeDrop;
      send({ t: "streamDrop", drop: fresh });
    }
    this.pushCrowd(true);
  }
  /** Overlay OBS: nhận trạng thái hiện tại rồi các thay đổi (qua Match.broadcast / pushQ) */
  joinOverlay(send: (m: S2C) => void) {
    send({ t: "chaosQueue", ...this.director.snapshot() });
    send({ t: "streamPolicy", policy: this.director.policy });
    send({ t: "hype", v: Math.round(this.hype), max: CROWD.hypeMax });
    send({ t: "crowd", n: this.members.size, cheers: this.cheers.slice(0, this.m.vaults.length) });
    send(this.donateCfg());
    send(this.topFans());
    for (const q of this.qs) if (q.state === "open" || q.state === "locked") send({ t: "prediction", q: this.view(q) });
    if (this.activeDrop && this.activeDrop.expiresAt > Date.now()) {
      const fresh = getStreamDrop(this.activeDrop.dropId) ?? this.activeDrop;
      send({ t: "streamDrop", drop: fresh });
    }
  }
  topFans(): S2C {
    const list = [...this.members.values()].map((mb) => ({ who: mb.key.startsWith("w:") ? `${mb.key.slice(2, 6)}…${mb.key.slice(-4)}` : "Khán giả", points: getFan(mb.key) })).sort((a, b) => b.points - a.points).slice(0, 5);
    return { t: "topFans", list };
  }
  keyOf(id: string) { return this.members.get(id)?.key; }
  leave(id: string) { this.members.delete(id); this.pushCrowd(true); }
  act(id: string) { const mb = this.members.get(id); if (mb) mb.lastAct = this.now(); }

  private addHype(n: number) { this.hype = Math.min(CROWD.hypeMax, this.hype + n); }

  cheer(id: string, team: number) {
    const mb = this.members.get(id);
    if (!mb || this.m.state !== "playing" || !Number.isInteger(team) || team < 0 || team >= this.m.vaults.length) return;
    if (this.now() - mb.cheerAt < CROWD.cheerCdSec || mb.cheers >= CROWD.cheerMaxPerMatch) return;
    mb.cheerAt = this.now(); mb.cheers++; mb.lastAct = this.now();
    this.cheers[team]++;
    this.addHype(CROWD.cheerHype);
    mb.send({ t: "fan", points: addFan(mb.key, CROWD.cheerFan) });
    this.pushCrowd(true);
  }

  // ---------- Donate (K7) ----------
  donateOpen() { return this.m.donate.on && !this.m.donate.paused && this.m.state === "playing"; }
  /** Người đang chơi (theo kết nối hoặc theo ví) không được donate trong chính trận (chống pay-to-win) */
  isPlayerWallet(wallet: string) { return [...this.m.players.values()].some((p) => !p.bot && p.wallet === wallet); }
  donateCfg(): S2C {
    const hw = this.m.hostWallet();
    return { t: "donateCfg", matchId: this.m.id, open: this.donateOpen(), hostPct: this.m.donate.pct, hasHost: !!hw, host: hw, treasury: process.env.TREASURY_PUBKEY ?? null, program: process.env.BB_VOTE_PROGRAM_ID ?? null, cdLeft: Math.max(0, Math.ceil(this.donEventAt + DONATE.eventCdSec - this.now())) };
  }
  pushDonateCfg() { const c = this.donateCfg(); for (const mb of this.members.values()) mb.send(c); for (const o of this.m.overlays.values()) o(c); }
  /** Kiểm tra trước khi người dùng ký giao dịch để không bao giờ mất tiền khi sự kiện đang hồi chiêu */
  donateCheck(pack: DonatePack, wallet: string): string | null {
    if (!this.donateOpen()) return "Phòng đang không nhận donate";
    if (this.isPlayerWallet(wallet)) return "Ví này đang chơi trong phòng nên không donate được";
    if (this.director.isFull()) return "Hàng đợi hiệu ứng đang đầy";
    const t = this.now();
    if (pack === "call" || pack === "now") {
      const cdLeft = Math.ceil(this.donEventAt + DONATE.eventCdSec - t);
      if (cdLeft > 0) return `Sự kiện Donate đang hồi chiêu (${cdLeft}s nữa)`;
      if (this.donEvents >= DONATE.maxEvents) return "Đã đạt giới hạn sự kiện Donate trong trận này";
      if (this.m.durationSec > 0 && t >= this.m.durationSec - CROWD.endGuardSec) return "Trận sắp kết thúc — không thể gọi thêm sự kiện";
      if (pack === "now" && (this.nowBy.get(wallet) ?? 0) >= DONATE.maxNowPerWallet) return "Bạn đã dùng hết lượt Vòng Quay Combo trong trận này";
    }
    return null;
  }

  /** A verified receipt is published immediately; the Director schedules the effect. */
  applyDonation(id: string, wallet: string, pack: DonatePack, rawMsg: string | undefined, event: EventId | undefined, sig: string, nonce?: string) {
    const mb = this.members.get(id), def = DONATE.packs[pack], t = this.now();
    const who = this.m.donate.showName ? `${wallet.slice(0, 4)}…${wallet.slice(-4)}` : "Ẩn danh";
    this.addHype(def.hype);
    const text = this.m.donate.showMsg && rawMsg ? sanitizeStreamText(rawMsg, DONATE.msgMax) : "";
    const usdPerSol = Number(process.env.STREAM_SOL_USD_ESTIMATE);
    const valueUsdEst = Number.isFinite(usdPerSol) && usdPerSol > 0 ? Math.min(100_000, def.lamports / 1e9 * usdPerSol) : 0;
    const alert: StreamTriggerEvent = {
      platform: "solana", eventId: sig, senderName: who, action: SOL_DONATE_ACTION[pack],
      valueUsdEst, rawLabel: `SOL · ${def.name}`, message: text || undefined, donatePack: pack,
    };
    if (pack === "call" && event && DONATE_EVENTS.includes(event) && !this.director.policy.disabledEvents.includes(event)) alert.preferredEvent = event;
    if (this.director.enqueue(alert, Date.now(), nonce)) {
      if (pack === "call" || pack === "now") { this.donEvents++; this.donEventAt = t; }
      if (pack === "now") this.nowBy.set(wallet, (this.nowBy.get(wallet) ?? 0) + 1);
    } else if (pack !== "fireworks") console.warn(`[stream] verified SOL effect could not be queued: ${sig}`);
    this.m.broadcast({ t: "streamAlert", event: alert });
    this.m.broadcast({ t: "donated", who, pack, msg: text || undefined, sig });
    if (mb) mb.lastAct = t;
    this.pushCrowd(true); this.pushDonateCfg();
  }

  /** Tương tác Phá Sân MIỄN PHÍ / bằng Điểm Fan cho mọi khán giả xem stream (công bằng, đối xứng mọi đội) */
  triggerFreeChaos(id: string, kind: "hype" | "crate" | "event" | "roulette", event?: EventId): string | null {
    const mb = this.members.get(id);
    if (!mb || this.m.state !== "playing") return "Trận đấu chưa diễn ra";
    const t = this.now();
    mb.lastAct = t;

    if (kind === "hype") {
      const last = this.freeHypeBy.get(id) ?? -1e9;
      const cd = Math.ceil(last + FREE_CHAOS.hypeCdSec - t);
      if (cd > 0) return `Bơm Hype đang hồi (${cd}s nữa)`;
      this.freeHypeBy.set(id, t);
      this.addHype(FREE_CHAOS.hypeBoost);
      this.m.toastAll(`🔥 Khán giả bơm +${FREE_CHAOS.hypeBoost} Hype! (${Math.round(this.hype)}/${CROWD.hypeMax})`, "good");
      this.pushCrowd(true);
      return null;
    }

    if (kind === "crate") {
      const cd = Math.ceil(this.freeCrateAt + FREE_CHAOS.crateCdSec - t);
      if (cd > 0) return `Thả thùng vũ khí đang hồi (${cd}s nữa)`;
      if (getFan(mb.key) < FREE_CHAOS.crateFan) return `Cần ${FREE_CHAOS.crateFan} Điểm Fan (hiện có ${getFan(mb.key)})`;
      mb.send({ t: "fan", points: addFan(mb.key, -FREE_CHAOS.crateFan) });
      this.freeCrateAt = t;
      this.m.spawnBonusCrate();
      this.addHype(8);
      this.m.toastAll("📦 Khán giả thả Thùng Vũ Khí xuống giữa đấu trường!", "warn");
      this.pushCrowd(true);
      return null;
    }

    const cost = kind === "roulette" ? FREE_CHAOS.rouletteFan : FREE_CHAOS.eventFan;
    const cd = Math.ceil(this.freeEventAt + FREE_CHAOS.eventCdSec - t);
    if (cd > 0) return `Sự kiện khán giả đang hồi (${cd}s nữa)`;
    if (this.m.durationSec > 0 && t >= this.m.durationSec - CROWD.endGuardSec) return "Trận sắp kết thúc";
    if (getFan(mb.key) < cost) return `Cần ${cost} Điểm Fan (hiện có ${getFan(mb.key)})`;

    mb.send({ t: "fan", points: addFan(mb.key, -cost) });
    this.freeEventAt = t;
    const pool = DONATE_EVENTS.filter((e) => !this.m.activeEvents.has(e));
    const firedList: EventId[] = [];
    const fireOne = (evId: EventId) => {
      firedList.push(evId);
      this.m.activateEvent(evId);
      this.m.broadcast({ t: "crowdEvent", option: evId, by: "hype" });
    };

    if (kind === "event") {
      const pick = event && DONATE_EVENTS.includes(event) && !this.m.activeEvents.has(event)
        ? event
        : pool[Math.floor(this.m.rand() * pool.length)] ?? DONATE_EVENTS[0];
      if (pick) fireOne(pick);
    } else {
      const shuf = [...(pool.length >= 2 ? pool : DONATE_EVENTS)];
      for (let i = shuf.length - 1; i > 0; i--) {
        const j = Math.floor(this.m.rand() * (i + 1));
        [shuf[i], shuf[j]] = [shuf[j], shuf[i]];
      }
      for (const pk of shuf.slice(0, 2)) fireOne(pk);
    }
    this.m.broadcast({
      t: "donated",
      who: "Khán giả",
      pack: kind === "roulette" ? "now" : "call",
      sig: `fan-${Date.now()}`,
      ev: firedList[0],
      evs: firedList,
    });
    this.pushCrowd(true);
    return null;
  }

  // ---------- Dự đoán ----------
  private view(q: Q): PredictionQ {
    return { id: q.id, kind: q.kind, title: q.title, options: q.options, state: q.state, lockIn: Math.max(0, +(q.lockAt - this.now()).toFixed(1)), pool: q.pool, result: q.result, team: q.team };
  }
  private open(kind: PredictionQ["kind"], title: string, options: string[], lockAt: number, extra: Partial<Q> = {}): Q {
    const q: Q = { id: `q${++this.qSeq}`, kind, title, options, state: "open", lockIn: 0, pool: options.map(() => 0), lockAt, bets: [], opened: this.now(), ...extra };
    this.qs.push(q);
    this.pushQ(q);
    return q;
  }
  private pushQ(q: Q) { const m = { t: "prediction", q: this.view(q) } as const; for (const mb of this.members.values()) mb.send(m); for (const o of this.m.overlays.values()) o(m); }

  predict(id: string, qid: string, option: number, points: number) {
    const mb = this.members.get(id);
    const q = this.qs.find((x) => x.id === qid);
    if (!mb || !q || q.state !== "open" || this.now() >= q.lockAt || !Number.isInteger(option) || option < 0 || option >= q.options.length) return;
    let pts = Math.floor(points);
    if (!(pts >= 1)) return;
    const mine = q.bets.filter((b) => b.id === id);
    if (mine.length && mine[0].option !== option) return; // một câu chỉ đặt một lựa chọn
    pts = Math.min(pts, CROWD.maxStake - mine.reduce((s, b) => s + b.stake, 0), getFan(mb.key));
    if (pts < 1) return;
    mb.send({ t: "fan", points: addFan(mb.key, -pts) });
    const ex = mine[0];
    if (ex) ex.stake += pts; else q.bets.push({ id, key: mb.key, option, stake: pts });
    q.pool[option] += pts;
    mb.lastAct = this.now();
    this.addHype(CROWD.predictHype);
    this.pushQ(q);
  }

  /** Host huỷ mọi dự đoán đang mở/khoá: hoàn điểm */
  cancelAll() { for (const q of this.qs) if (q.state === "open" || q.state === "locked") this.resolve(q, null); }
  private resolve(q: Q, result: number | null) {
    if (q.state === "resolved" || q.state === "void") return;
    const total = q.pool.reduce((a, b) => a + b, 0);
    const winTotal = result === null ? 0 : q.pool[result] ?? 0;
    const sides = q.pool.filter((p) => p > 0).length;
    if (result === null || winTotal === 0 || sides < 2) { // không ai đúng hoặc chỉ một phía đặt: hoàn điểm
      q.state = "void";
      for (const b of q.bets) { const mb = this.members.get(b.id); const pts = addFan(b.key, b.stake); mb?.send({ t: "fan", points: pts }); mb?.send({ t: "predResult", qid: q.id, correct: result ?? -1, stake: b.stake, payout: b.stake }); }
    } else {
      q.state = "resolved"; q.result = result;
      for (const b of q.bets) {
        const mb = this.members.get(b.id);
        const payout = b.option === result ? Math.floor((b.stake * total) / winTotal) : 0;
        if (payout) { const pts = addFan(b.key, payout); mb?.send({ t: "fan", points: pts }); }
        mb?.send({ t: "predResult", qid: q.id, correct: result, stake: b.stake, payout });
      }
    }
    this.pushQ(q);
    // dọn câu cũ
    setTimeout(() => { this.qs = this.qs.filter((x) => x !== q); }, 15000).unref?.();
  }

  /** Câu hỏi theo trạng thái trận */
  private updateQuestions() {
    const t = this.now();
    if (!this.winnerOpened) {
      this.winnerOpened = true;
      this.open("winner", "Đội nào thắng trận?", TEAM_NAMES.slice(0, this.m.vaults.length), CROWD.winnerLockSec);
    }
    for (const q of this.qs) {
      if (q.state === "open" && t >= q.lockAt) { q.state = "locked"; this.pushQ(q); }
      if (q.kind === "vaultRaid" && q.resolveAt && t >= q.resolveAt && (q.state === "locked" || q.state === "open")) this.resolve(q, q.raided ? 0 : 1);
    }
    // Két đội dẫn bị cướp trong 60s tới?
    if (t >= this.nextRaidAt && !this.qs.some((q) => q.kind === "vaultRaid" && (q.state === "open" || q.state === "locked"))) {
      const banks = this.m.vaults.map((v) => Math.floor(v.bank));
      const top = Math.max(...banks), second = [...banks].sort((a, b) => b - a)[1];
      if (top >= 2 && top - second >= 2 && banks.filter((b) => b === top).length === 1) {
        const team = banks.indexOf(top);
        this.open("vaultRaid", `Két đội ${TEAM_NAMES[team]} có bị cướp trong ${CROWD.raidWindowSec} giây tới?`, ["Có", "Không"], t + CROWD.raidLockSec, { team, resolveAt: t + CROWD.raidWindowSec });
        this.nextRaidAt = t + CROWD.raidWindowSec + 30;
      }
    }
  }

  onTreasure(e: TreasureEvent) {
    const t = this.now();
    if (e.k === "incoming" && !this.qs.some((q) => q.kind === "nextSold" && (q.state === "open" || q.state === "locked"))) {
      this.open("nextSold", "Đội nào bán Kho Báu kế tiếp?", TEAM_NAMES.slice(0, this.m.vaults.length), t + 8 + CROWD.soldLockAfterLandSec);
    } else if (e.k === "sold" && e.team !== undefined) {
      for (const q of this.qs) if (q.kind === "nextSold" && (q.state === "open" || q.state === "locked")) this.resolve(q, e.team);
    } else if (e.k === "stolen" && e.from !== undefined) {
      for (const q of this.qs) if (q.kind === "vaultRaid" && q.team === e.from && t >= q.opened) q.raided = true;
    }
  }
  onEventVote(options: EventId[]) {
    this.open("event", "Sự kiện nào sẽ được chọn?", options.map((o) => EVENTS[o].name), this.now() + EVENT_VOTE_SEC - CROWD.eventLockBeforeEndSec, { opts: options } as Partial<Q>);
    (this.qs[this.qs.length - 1] as Q & { opts?: EventId[] }).opts = options;
  }
  onEventResult(option: EventId) {
    for (const q of this.qs as (Q & { opts?: EventId[] })[]) if (q.kind === "event" && q.opts && (q.state === "open" || q.state === "locked")) this.resolve(q, q.opts.indexOf(option));
  }
  onEnd(winner: number) {
    for (const q of this.qs) {
      if (q.kind === "winner") {
        this.resolve(q, winner);
        for (const b of q.bets) if (b.option === winner) { const mb = this.members.get(b.id); const pts = addFan(b.key, CROWD.winnerBonusFan); mb?.send({ t: "fan", points: pts }); }
      } else this.resolve(q, null);
    }
  }

  // ---------- Tick ----------
  tick() {
    const t = this.now();
    if (t - this.lastDecay >= CROWD.hypeDecayEverySec) {
      this.lastDecay = t;
      if (this.hype < CROWD.hypeMax) this.hype = Math.max(0, this.hype - 1);
    }
    this.updateQuestions();
    // Điểm Fan theo phút xem (chỉ khi còn tương tác trong 5 phút gần nhất)
    for (const mb of this.members.values()) {
      if (t - mb.watchedAt >= CROWD.watchEverySec) {
        mb.watchedAt = t;
        if (t - mb.lastAct <= CROWD.activeWindowSec) mb.send({ t: "fan", points: addFan(mb.key, CROWD.watchFan) });
      }
    }
    // Thanh Hype đầy → Sự kiện Khán giả (đối xứng, tối đa 2 lần/trận, cách ≥ 90s, không trong 60s cuối)
    const policy = this.director.policy;
    if (!policy.paused && this.hype >= CROWD.hypeMax && this.events < CROWD.maxCrowdEvents && t - this.lastEventAt >= CROWD.crowdEventGapSec && (this.m.durationSec <= 0 || t < this.m.durationSec - CROWD.endGuardSec)) {
      const pool = this.m.map.allowedEvents.filter((e) => !policy.disabledEvents.includes(e) && !this.m.activeEvents.has(e)
        && !(e === "wind" && this.m.activeEvents.has("quake")) && !(e === "quake" && this.m.activeEvents.has("wind")));
      if (pool.length) this.director.runFullHype(this.streamContext(), () => {
        const option = pool[Math.floor(this.m.rand() * pool.length)];
        this.events++; this.lastEventAt = t; this.hype = 0;
        this.m.activateEvent(option);
        this.m.broadcast({ t: "crowdEvent", option, by: "hype" });
        this.m.toastAll(`Khán giả gọi "${EVENTS[option].name}"!`, "warn");
        this.maybeSpawnStreamDrop("Hype 100%");
      });
    }
    if (this.m.overlays.size && t - this.lastTop >= 10) { this.lastTop = t; const f = this.topFans(); for (const o of this.m.overlays.values()) o(f); }
    this.pushCrowd(false);
  }

  private pushCrowd(force: boolean) {
    const h = Math.round(this.hype);
    if (force || h !== this.lastSent.hype) { this.lastSent.hype = h; this.m.broadcast({ t: "hype", v: h, max: CROWD.hypeMax }); }
    const c = `${this.members.size}:${this.cheers.join(",")}`;
    if (force || c !== this.lastSent.crowd) { this.lastSent.crowd = c; this.m.broadcast({ t: "crowd", n: this.members.size, cheers: this.cheers.slice(0, this.m.vaults.length) }); }
  }
}
