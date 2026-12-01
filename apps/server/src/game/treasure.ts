// Kho Báu thả dù (kế hoạch v2, mục 6): máy bay thả → giành → ôm về base → giữ E 10s để bán. Đội đầu tiên bán đủ 5 thắng.
// Mọi trạng thái do server quyết; client chỉ vẽ theo snapshot.
import {
  OBJECTIVE, passive, TEAM_NAMES, buildDropGrid, chooseDrop, moveSpeed,
  type DropCtx, type TreasureEvent, type TreasureKind, type TreasureSnap, type TreasureState,
} from "@bb/shared";
import type { Match, Player } from "./match.js";

export interface Treasure {
  id: number;
  kind: TreasureKind;
  state: TreasureState;
  p: [number, number, number];
  vel: [number, number, number] | null; // đang văng
  carrier: string | null;
  sellProgress: number;
  sellTeam: number; // đội đang sở hữu % đã bán (-1: chưa ai). Giữ nguyên khi rời vòng/bị choáng; đổi chủ khi đội khác nhặt
  stolenFrom: number; // -1: kho thả dù
  landAt: number;
  groundSince: number;
  lockId: string | null;
  lockUntil: number;
  announcedAt: number;
  flight?: { from: [number, number, number]; to: string; t0: number; dur: number };
  firstPickTeam: number;
  dropInfo?: { D: number[]; eta: number[] };
}


export class TreasureSystem {
  list: Treasure[] = [];
  private seq = 1;
  ledger = [0, 0, 0, 0];
  private recent: [number, number][] = [];
  nextDropAt: number = OBJECTIVE.firstDropAt;
  telemetry = { drops: 0, cursed: 0, heavy: 0, sold: [0, 0, 0, 0], stolen: 0, firstPick: [0, 0, 0, 0], log: [] as unknown[] };

  constructor(private m: Match) {}

  resetRound() {
    this.list.length = 0;
    this.recent.length = 0;
    this.nextDropAt = this.m.time + OBJECTIVE.firstDropAt;
    for (const player of this.m.players.values()) player.treasure = null;
  }

  extract(p: Player, gateOpen: boolean): boolean {
    const loot = this.byCarrier(p);
    const round = this.m.roundNumber;
    if (!gateOpen || !loot || loot.carrier !== p.id || this.m.isDead(p) || round === undefined || loot.kind === "cursed") return false;
    const points = loot.kind === "heavy" ? 40 : 10;
    if (!this.m.onObjectiveEvent({ kind: "extract", id: String(loot.id), round, team: p.team, points })) return false;
    this.list = this.list.filter(item => item !== loot);
    p.treasure = null;
    this.telemetry.sold[p.team]++;
    return true;
  }

  get airdrop() { return this.list.find((t) => t.stolenFrom < 0); }
  byCarrier(p: Player) { return p.treasure != null ? this.list.find((t) => t.id === p.treasure) : undefined; }
  private ev(e: TreasureEvent) { this.m.broadcast({ t: "treasureEvent", e }); this.m.crowd.onTreasure(e); }
  private sellSec(p: Player) {
    const base = Math.max(1.5, OBJECTIVE.sellSec - (this.m.mapStats.centralBank ? 1 : 0));
    return base / ((passive(p.animal).sellMul ?? 1) * this.m.teamStats[p.team].sellSpeedMul);
  }

  // ---------- Thả mới ----------
  private ctx(): DropCtx {
    const m = this.m;
    return {
      warnSec: OBJECTIVE.warnSec,
      ledger: this.ledger,
      recent: this.recent,
      players: [...m.players.values()].filter((p) => p.body).map((p) => {
        const t = m.pos(p);
        return { team: p.team, x: t.x, z: t.z, alive: !m.isDead(p), respawnLeft: Math.max(0, p.deadUntil - m.time), speed: moveSpeed(p.animal, m.teamStats[p.team], 0, false) };
      }),
    };
  }

  private choose(): { pos: [number, number, number]; D: number[]; eta: number[] } | null {
    const m = this.m;
    const grid = buildDropGrid(m.map);
    const ctx = this.ctx();
    const c = chooseDrop(grid, ctx, m.rand);
    if (!c) return null;
    for (let t = 0; t < c.adv.length; t++) this.ledger[t] += c.adv[t];
    this.recent.push([c.pos[0], c.pos[2]]);
    if (this.recent.length > 2) this.recent.shift();
    return { pos: c.pos, D: c.D, eta: c.eta };
  }

  private newAirdrop() {
    const m = this.m;
    const c = this.choose();
    const pos = c?.pos ?? [0, 0.6, 0];
    // V4 §3.4: thẻ "Rương Nặng" → mọi kho thả dù đều nặng; không thì từ phút 4 có 10% là rương nguyền (tối đa 1 cái cùng lúc)
    const heavy = m.mapStats.heavy || (m.usesModeRules && m.gameMode === "heist_rush" && m.rand() < 0.25);
    const kind: TreasureKind = heavy ? "heavy"
      : m.time >= OBJECTIVE.cursedFromSec && !this.list.some((x) => x.kind === "cursed") && m.rand() < OBJECTIVE.cursedChance ? "cursed" : "normal";
    const t: Treasure = {
      id: this.seq++, kind, state: "incoming", p: [pos[0], pos[1], pos[2]], vel: null, carrier: null, sellProgress: 0, sellTeam: -1, stolenFrom: -1,
      landAt: m.time + OBJECTIVE.warnSec, groundSince: 0, lockId: null, lockUntil: 0, announcedAt: -99, firstPickTeam: -1, dropInfo: c ? { D: c.D, eta: c.eta } : undefined,
    };
    this.list.push(t);
    this.telemetry.drops++;
    if (kind === "cursed") this.telemetry.cursed++; else if (kind === "heavy") this.telemetry.heavy++;
    this.ev({ k: "incoming", p: t.p });
    m.toastAll("📦 Máy bay đang thả Kho Báu! Chạy tới điểm rơi!", "warn");
  }

  /** Kho rơi xuống vực / nằm đất quá lâu → thả lại ở vị trí mới (kho cướp thì trả về két chủ cũ) */
  private relocate(t: Treasure) {
    const m = this.m;
    if (t.stolenFrom >= 0) {
      m.vaults[t.stolenFrom].bank++;
      this.remove(t);
      m.toastAll(`↩️ Kho báu bị cướp đã trở về két đội ${TEAM_NAMES[t.stolenFrom]}`, "info");
      this.ev({ k: "respawn", team: t.stolenFrom });
      return;
    }
    const c = this.choose();
    if (c) t.p = [c.pos[0], c.pos[1], c.pos[2]];
    t.state = "incoming";
    t.vel = null; t.carrier = null; t.sellProgress = 0; t.sellTeam = -1;
    t.landAt = m.time + OBJECTIVE.warnSec;
    t.dropInfo = c ? { D: c.D, eta: c.eta } : undefined;
    this.ev({ k: "respawn", p: t.p });
    m.toastAll("📦 Kho báu bị lạc! Thả lại ở vị trí mới!", "warn");
  }

  private remove(t: Treasure) {
    this.list = this.list.filter((x) => x !== t);
    for (const p of this.m.players.values()) if (p.treasure === t.id) p.treasure = null;
  }

  // ---------- Sự kiện từ Match ----------
  /** Người ôm bị choáng / bị tóm / rơi biển → kho văng ra */
  drop(p: Player, awayFrom?: { x: number; z: number }) {
    const t = this.byCarrier(p);
    if (!t) return;
    const m = this.m;
    const pos = m.pos(p);
    p.treasure = null;
    t.carrier = null; // giữ sellProgress: người khác cùng đội nhặt lại thì bán tiếp
    if (t.state === "selling") t.state = "ground";
    t.lockId = p.id; t.lockUntil = m.time + OBJECTIVE.dropLockSec;
    t.groundSince = m.time;
    let dx = awayFrom ? pos.x - awayFrom.x : m.rand() - 0.5, dz = awayFrom ? pos.z - awayFrom.z : m.rand() - 0.5;
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    t.p = [pos.x, pos.y + 1.2, pos.z];
    t.vel = [dx * OBJECTIVE.kickH, OBJECTIVE.kickV, dz * OBJECTIVE.kickH];
    t.state = "ground";
    if (m.treasureGround(pos.x, pos.z) === null) { t.sellProgress = 0; t.sellTeam = -1; } // rơi ngoài sàn: không giữ % bán
    this.ev({ k: "dropped", team: p.team, by: p.id, p: t.p });
    if (!p.bot) p.send({ t: "toast", msg: "💥 Bạn làm rơi Kho Báu!", kind: "warn" });
  }

  /** Rơi biển: kho rơi xuống vực → thả lại */
  lost(p: Player) {
    const t = this.byCarrier(p);
    if (!t) return;
    p.treasure = null;
    this.m.toastAll(`💦 ${p.name} làm rơi Kho Báu xuống biển!`, "warn");
    this.relocate(t);
  }

  /** Cướp 1 kho báu từ két đội victim */
  stealFrom(p: Player, victim: number) {
    const m = this.m;
    const v = m.vaults[victim];
    if (v.bank < 1 || p.treasure != null) return false;
    v.bank -= 1;
    const pos = m.pos(p);
    const t: Treasure = {
      id: this.seq++, kind: "normal", state: "carried", p: [pos.x, pos.y + 1.7, pos.z], vel: null, carrier: p.id, sellProgress: 0, sellTeam: -1, stolenFrom: victim,
      landAt: 0, groundSince: 0, lockId: null, lockUntil: 0, announcedAt: -99, firstPickTeam: p.team,
    };
    this.list.push(t);
    p.treasure = t.id;
    p.weaponHits = 0;
    m.chaos.disarm(p);
    this.telemetry.stolen++;
    v.crackedUntil = m.time + OBJECTIVE.vaultImmuneSec;
    this.ev({ k: "stolen", team: p.team, from: victim, by: p.id, p: t.p });
    m.toastAll(`💸 Đội ${TEAM_NAMES[p.team]} cướp Kho Báu của đội ${TEAM_NAMES[victim]}! Đuổi theo!`, "warn");
    return true;
  }

  /** Chuyền cho đồng đội gần nhất trong tầm (mọi hướng 360°, ưu tiên nhẹ đồng đội theo hướng nhìn). Trả true nếu đã chuyền. */
  pass(p: Player) {
    const t = this.byCarrier(p);
    const m = this.m;
    if (!t || t.state === "thrown" || t.kind === "heavy" || m.time < p.passCd) return false; // rương nặng không chuyền được
    const me = m.pos(p);
    const fx = Math.sin(p.input.yaw), fz = Math.cos(p.input.yaw);
    const maxR = OBJECTIVE.passRange * (passive(p.animal).passMul ?? 1) * m.teamStats[p.team].throwMul;
    const maxR2 = maxR * maxR;
    let best: Player | null = null, bestScore = Infinity, bestDist = 0;
    for (const o of m.players.values()) {
      if (o === p || o.team !== p.team || !o.body || m.isDead(o) || m.isDazed(o) || o.treasure != null) continue;
      const ot = m.pos(o);
      const dx = ot.x - me.x, dz = ot.z - me.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > maxR2) continue;
      const dist = Math.sqrt(d2);
      const dot = dist > 0.01 ? (dx * fx + dz * fz) / dist : 1; // -1..1
      // Mọi hướng 360° đều chuyền được; nếu có nhiều đồng đội cùng tầm thì ưu tiên nhẹ người gần hướng nhìn
      const score = dist * (1 - 0.18 * dot);
      if (score < bestScore) { best = o; bestScore = score; bestDist = dist; }
    }
    if (!best) return false;
    p.treasure = null;
    p.passCd = m.time + OBJECTIVE.passCooldownSec;
    t.carrier = null; t.state = "thrown";
    t.lockId = p.id; t.lockUntil = m.time + OBJECTIVE.dropLockSec;
    t.flight = { from: [...t.p] as [number, number, number], to: best.id, t0: m.time, dur: Math.max(0.22, bestDist / OBJECTIVE.passSpeed) };
    this.ev({ k: "passed", team: p.team, by: p.id, p: t.p });
    p.mst.passes++;
    return true;
  }

  // ---------- Cập nhật mỗi tick ----------
  update(dt: number) {
    const m = this.m;
    const now = m.time;
    // Quy tắc nghiêm ngặt: tuyệt đối chỉ 1 rương drop (stolenFrom < 0) trên bản đồ tới khi được bán xong.
    // Chỉ khi có đội cướp két (stolenFrom >= 0) mới có thể xuất hiện ≥ 2 rương cùng lúc.
    const hasDropped = this.list.some((x) => x.stolenFrom < 0);
    if (!hasDropped && now >= this.nextDropAt) {
      this.newAirdrop();
      this.nextDropAt = now + OBJECTIVE.dropEverySec;
    }

    for (const t of [...this.list]) {
      if (m.state !== "playing") break;
      if (!this.list.includes(t)) continue;
      switch (t.state) {
        case "incoming":
          if (now >= t.landAt) { t.state = "ground"; t.groundSince = now; t.p[1] = (m.treasureGround(t.p[0], t.p[2]) ?? t.p[1]) + 0.4; }
          break;
        case "thrown": this.updateThrown(t); break;
        case "ground": this.updateGround(t, dt); break;
        case "carried":
        case "selling": this.updateCarried(t, dt); break;
      }
    }
  }

  private updateGround(t: Treasure, dt: number) {
    const m = this.m;
    if (t.vel) {
      t.vel[1] -= 20 * dt;
      t.p[0] += t.vel[0] * dt; t.p[1] += t.vel[1] * dt; t.p[2] += t.vel[2] * dt;
      const g = m.treasureGround(t.p[0], t.p[2], t.p[1] + 0.6);
      if (g !== null && t.p[1] <= g + 0.4 && t.vel[1] <= 0) { t.p[1] = g + 0.4; t.vel = null; t.groundSince = m.time; }
      else if (g === null) { t.vel[0] *= 0.99; t.vel[2] *= 0.99; }
      if (t.p[1] < -6) { this.relocate(t); return; }
      return;
    }
    // đứng trên mép → nếu mất sàn thì rơi
    if (m.treasureGround(t.p[0], t.p[2]) === null) { t.vel = [0, 0, 0]; return; }
    if (m.time - t.groundSince > OBJECTIVE.groundTimeoutSec) { this.relocate(t); return; }
    // nhặt: người sống, không choáng, chưa ôm gì, gần nhất thắng
    let best: Player | null = null, bd = Infinity;
    for (const p of m.players.values()) {
      if (!p.body || m.isDead(p) || m.isDazed(p) || p.grabbedBy || p.treasure != null) continue;
      if (t.lockId === p.id && m.time < t.lockUntil) continue;
      const pt = m.pos(p);
      const r = Math.max(OBJECTIVE.pickupRadius, m.teamStats[p.team].magnetRadius) * p.colliderScale * (passive(p.animal).pickupMul ?? 1) * m.teamStats[p.team].pickupMul;
      const d = (pt.x - t.p[0]) ** 2 + (pt.z - t.p[2]) ** 2;
      if (d < r * r && Math.abs(pt.y - t.p[1]) < 2.6 && d < bd) { best = p; bd = d; }
    }
    if (best) {
      t.state = "carried"; t.carrier = best.id; best.treasure = t.id;
      best.weaponHits = 0;
      m.chaos.disarm(best);
      if (t.sellTeam !== best.team) { t.sellProgress = 0; t.sellTeam = -1; } // đội khác nhặt → mất % cũ
      if (t.firstPickTeam < 0) { t.firstPickTeam = best.team; this.telemetry.firstPick[best.team]++; this.telemetry.log.push({ drop: this.telemetry.drops, D: t.dropInfo?.D, eta: t.dropInfo?.eta, pickedBy: best.team }); }
      this.ev({ k: "picked", team: best.team, by: best.id, p: t.p });
      m.emit("pickup", t.p, best.id, 1);
      this.m.toastAll(`🎁 ${best.name} (đội ${TEAM_NAMES[best.team]}) đã ôm Kho Báu!`, "info");
    }
  }

  private updateThrown(t: Treasure) {
    const m = this.m;
    const f = t.flight!;
    const to = m.players.get(f.to);
    const k = Math.min(1, (m.time - f.t0) / f.dur);
    const dest = to?.body ? m.pos(to) : { x: f.from[0], y: f.from[1], z: f.from[2] };
    t.p = [f.from[0] + (dest.x - f.from[0]) * k, f.from[1] + (dest.y + 1.7 - f.from[1]) * k + Math.sin(k * Math.PI) * 1.2, f.from[2] + (dest.z - f.from[2]) * k];
    if (k < 1) return;
    t.flight = undefined;
    const ok = to && !m.isDead(to) && !m.isDazed(to) && to.treasure == null && Math.hypot(dest.x - t.p[0], dest.z - t.p[2]) < 2.5;
    if (ok && to) {
      t.state = "carried"; t.carrier = to.id; to.treasure = t.id;
      to.weaponHits = 0;
      m.chaos.disarm(to);
      if (t.sellTeam !== to.team) { t.sellProgress = 0; t.sellTeam = -1; }
      this.ev({ k: "picked", team: to.team, by: to.id, p: t.p });
    } else {
      t.state = "ground"; t.groundSince = m.time; t.vel = [0, 0, 0];
      t.p[1] = Math.max(t.p[1], (m.treasureGround(t.p[0], t.p[2]) ?? 0) + 0.4);
    }
  }

  private updateCarried(t: Treasure, dt: number) {
    const m = this.m;
    const p = t.carrier ? m.players.get(t.carrier) : undefined;
    if (!p || !p.body || m.isDead(p)) { if (p) p.treasure = null; t.state = "ground"; t.carrier = null; t.groundSince = m.time; t.vel = [0, 0, 0]; return; }
    const pos = m.pos(p);
    t.p = [pos.x, pos.y + 1.7 * p.colliderScale, pos.z];
    const [bx, , bz] = m.map.vaults[p.team];
    // phải đang đứng trên sàn (không bán khi đang rơi/lơ lửng ngoài rìa dù x,z nằm trong vòng bán)
    const floor = m.treasureGround(pos.x, pos.z);
    const onFloor = floor !== null && pos.y - floor < 4 && m.time - p.groundedAt < 0.3; // phải vừa chạm đất (không bán khi đang rơi / bay)
    const inRing = onFloor && (pos.x - bx) ** 2 + (pos.z - bz) ** 2 < (OBJECTIVE.sellRadius * 1) ** 2;
    const holding = !m.isDazed(p) && !p.grabbedBy; // tự bán khi đứng trong vòng base đội mình (không cần giữ E)
    if (m.usesModeRules) return; // The escape gate owns extraction.
    const sec = this.sellSec(p) * (t.kind === "heavy" && !this.helped(p) ? OBJECTIVE.heavySellMul : 1);
    let selling = false;
    if (inRing && holding) {
      let allies = 0;
      for (const o of m.players.values()) {
        if (o === p || o.team !== p.team || !o.body || m.isDead(o) || m.isDazed(o)) continue;
        const ot = m.pos(o);
        if ((ot.x - bx) ** 2 + (ot.z - bz) ** 2 >= OBJECTIVE.sellRadius ** 2) continue;
        allies++;
      }
      t.sellProgress += (dt / sec) * (1 + OBJECTIVE.sellAllyBonus * Math.min(OBJECTIVE.sellAllyMax, allies));
      t.sellTeam = p.team;
      selling = true;
      if (t.sellProgress > 0 && m.time - t.announcedAt > 6) {
        t.announcedAt = m.time;
        this.ev({ k: "selling", team: p.team, by: p.id, p: t.p });
        m.toastAll(`🚨 Đội ${TEAM_NAMES[p.team]} đang bán Kho Báu — ${Math.round(sec)}s! Phá đi!`, "warn");
      }
    } else if (t.sellProgress > 0) {
      t.sellProgress = Math.max(0, t.sellProgress - (dt / sec) * OBJECTIVE.sellDecayMul);
    }
    t.state = selling ? "selling" : "carried";
    if (t.sellProgress >= 1) { if (onFloor && t.sellTeam === p.team) this.sold(t, p); else { t.sellProgress = 0; t.sellTeam = -1; } }
  }

  /** Có đồng đội còn tỉnh đứng trong tầm cùng khiêng rương nặng không? */
  helped(p: Player): boolean {
    const m = this.m, me = m.pos(p);
    for (const o of m.players.values()) {
      if (o === p || o.team !== p.team || !o.body || m.isDead(o) || m.isDazed(o)) continue;
      const ot = m.pos(o);
      if ((ot.x - me.x) ** 2 + (ot.z - me.z) ** 2 < OBJECTIVE.heavyHelpRange ** 2) return true;
    }
    return false;
  }
  /** Trạng thái "gánh nặng" dùng chung với dự đoán client */
  burdenOf(p: Player): boolean | "heavy" {
    const t = this.byCarrier(p);
    if (!t) return false;
    return t.kind === "heavy" && !this.helped(p) ? "heavy" : true;
  }

  private sold(t: Treasure, p: Player) {
    const m = this.m;
    const wasDrop = t.stolenFrom < 0;
    this.remove(t);
    if (wasDrop) this.nextDropAt = m.time + OBJECTIVE.afterSaleDelay;
    if (t.kind === "cursed") { // rương nguyền: không tính điểm, nổ choáng mọi người quanh két
      const [bx, , bz] = m.map.vaults[p.team];
      this.ev({ k: "cursed", team: p.team, by: p.id, p: t.p });
      for (const o of m.players.values()) {
        if (!o.body || m.isDead(o)) continue;
        const ot = m.pos(o);
        if ((ot.x - bx) ** 2 + (ot.z - bz) ** 2 < OBJECTIVE.cursedBlastRadius ** 2) m.daze(o, undefined, OBJECTIVE.cursedStunSec);
      }
      m.toastAll(`☠️ Rương nguyền! Đội ${TEAM_NAMES[p.team]} bán trúng rương nguyền — nổ choáng quanh két, không được điểm!`, "warn");
      return;
    }
    m.vaults[p.team].bank += 1;
    this.telemetry.sold[p.team]++; p.mst.sold++;
    m.stats.deposits++;
    m.emit("deposit", t.p, p.id, 1);
    this.ev({ k: "sold", team: p.team, by: p.id, p: t.p });
    m.mark("sold", p.team, p.name);
    m.toastAll(`💰 Đội ${TEAM_NAMES[p.team]} đã bán Kho Báu! (${this.telemetry.sold[p.team]}/${OBJECTIVE.winCount})`, "good");
    m.checkWin(p.team, t.p);
    if (m.state === "playing") m.onTreasureSold();
  }

  /** Còn kho đang bán dở? (dùng cho overtime) */
  selling() { return this.list.some((t) => t.state === "selling" && t.kind !== "cursed"); } // rương nguyền không cho điểm nên không kéo dài trận

  /** Sự kiện "Máy Bay Đến Sớm" */
  expedite() { this.nextDropAt = Math.min(this.nextDropAt, this.m.time + 1); }

  snapshot(): TreasureSnap[] {
    return this.list.map((t) => {
      const carrier = t.carrier ? this.m.players.get(t.carrier) : undefined;
      return {
        id: t.id, state: t.state, p: [+t.p[0].toFixed(3), +t.p[1].toFixed(3), +t.p[2].toFixed(3)], carrier: t.carrier,
        sellTeam: t.sellProgress > 0 ? t.sellTeam : -1, sellProgress: +t.sellProgress.toFixed(3), value: 1,
        landAt: +t.landAt.toFixed(2), stolenFrom: t.stolenFrom, kind: t.kind,
      };
    });
  }
}

