// Một trận đấu: physics Rapier 60Hz + luật cướp két + lõi + sự kiện. Server là nguồn sự thật duy nhất.
import RAPIER from "@dimforge/rapier3d-compat";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  ANIMALS, AUGMENTS, AUGMENT_VOTE_SEC, ECON, EVENTS, EVENT_TIMES_SEC, EVENT_VOTE_SEC, MAPS, MODES,
  PHASE_TIER_ODDS, PHASE_TIMES_SEC, PHYS, STAMINA, TEAM_COUNT, TEAM_NAMES, TICK_HZ, SNAPSHOT_HZ,
  derive, encodeSnapshot, jumpVelocity, moveSpeed, resolveStats, rng, steerK, withAck,
  type AnimalId, type AugmentDef, type CardView, type EventId, type FeatureProfile, type InputState,
  type Fx, type Hazard, type MapDef, type MapId, type ModeId, type Modifier, type RosterEntry, type S2C, type Snapshot, type StatKey, type Tier,
} from "@bb/shared";
import { botThink } from "./bots.js";
import { verifyPaidVote } from "./solana.js";
import { chain } from "./chain.js";
import { mintBadge, nftEnabled } from "./nft.js";

type Vec3 = { x: number; y: number; z: number };
type Stats = Record<StatKey, number>;

export const EMPTY_INPUT: InputState = { seq: 0, mx: 0, mz: 0, yaw: 0, jump: false, run: false, punch: false, grab: false, dive: false, interact: false };

export interface Player {
  id: string;
  name: string;
  team: number;
  animal: AnimalId;
  bot: boolean;
  send: (m: S2C) => void;
  sendBin?: (b: Uint8Array) => void;
  input: InputState;
  prev: InputState;
  body?: RAPIER.RigidBody;
  collider?: RAPIER.Collider;
  colliderScale: number;
  carry: number;
  stamina: number;
  dazedUntil: number;
  dmgLog: { t: number; f: number }[];
  deadUntil: number;
  punchCd: number;
  punchAnimUntil: number;
  diveCd: number;
  diveUntil: number;
  diveHit: Set<string>;
  jumpsUsed: number;
  grabTarget: string | null;
  grabbedBy: string | null;
  grabStart: number;
  stealProgress: number;
  stealVault: number;
  stealWarned: boolean;
  markedUntil: number;
  shieldUsed: boolean;
  botMem: Record<string, unknown>;
  lastInputAt: number;
  invisUntil: number;
  weaponHits: number;
  floatUntil: number;
  cloneCd: number;
  wallet?: string; // pubkey đã xác thực SIWS
  skin?: import("@bb/shared").SkinId; // skin NFT đã kiểm tra sở hữu on-chain
}

interface Decoy { id: string; src: Player; x: number; y: number; z: number; until: number }
interface HazardState extends Hazard { heading?: number; born: number }

interface Coin { id: number; p: [number, number, number]; v: number }

const HH = 0.5; // nửa chiều cao phần trụ capsule
const R = 0.45;
const dist2 = (a: Vec3, b: { x: number; z: number }) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

export class Match {
  readonly id = randomUUID();
  state: "lobby" | "playing" | "ended" = "lobby";
  players = new Map<string, Player>();
  spectators = new Map<string, (m: S2C) => void>(); // khán giả: xem + vote trả phí
  spectatorBin = new Map<string, (b: Uint8Array) => void>();
  private rosterSent = new Map<string, string>();
  netBytes = { bin: 0, json: 0 };
  world!: RAPIER.World;
  time = 0;
  coins: Coin[] = [];
  private coinSeq = 1;
  vaults = [0, 1, 2, 3].map((team) => ({ team, bank: 0, crackedUntil: 0 }));
  teamMods: Modifier[][] = [[], [], [], []];
  mapMods: Modifier[] = [];
  teamStats: Stats[] = [0, 1, 2, 3].map(() => resolveStats([]));
  mapStats: Stats = resolveStats([]);
  private seed = randomBytes(4).readUInt32LE();
  private salt = randomBytes(16).toString("hex");
  readonly seedCommit: string;
  private rand: () => number;
  private usedAug = new Set<string>();
  private aug: null | { phase: 1 | 2 | 3; cards: AugmentDef[]; endsAt: number; votes: Map<string, { s?: string; m?: string }> } = null;
  private phaseIdx = 0;
  private ev: null | { window: number; options: EventId[]; endsAt: number; free: Map<string, EventId>; paid: Map<EventId, number>; closing?: boolean } = null;
  private evIdx = 0;
  private usedSigs = new Set<string>();
  activeEvents = new Map<EventId, number>(); // id → hết hạn
  private fx: Fx[] = [];
  private emit(k: Fx["k"], at: { x: number; y: number; z: number } | [number, number, number], id?: string, v?: number) {
    const p: [number, number, number] = Array.isArray(at) ? at : [+at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2)];
    if (this.fx.length < 64) this.fx.push({ k, p, id, v });
  }
  stats = { steals: 0, dazes: 0, deposits: 0, ringOuts: 0, punches: 0, grabs: 0, throws: 0 }; // telemetry
  private nextCoinWave = 0;
  private nextWind = 0;
  private windDir = { x: 0, z: 0 };
  private windUntil = 0;
  private nextLightning = 0;
  private lightningAt = 0;
  private suddenDeath = false;
  private decoys: Decoy[] = [];
  private hazards: HazardState[] = [];
  private hazardSeq = 1;
  private nextBalloon = 0;
  private nextCrate = 0;
  private collapsibles: RAPIER.Collider[] = [];
  private nextCollapse = 0;
  private collapseUntil = 0;
  private collapseWarned = false;
  private nextFlip = 0;
  private flipUntil = 0;
  private flipWarned = false;
  private tideStart = 0;
  zone: number | null = null;
  map: MapDef;
  private loop?: NodeJS.Timeout;
  private snapAcc = 0;
  private durationSec: number;
  private target: number;

  constructor(
    public readonly code: string,
    public readonly mode: ModeId,
    public hostId: string,
    public readonly fillBots: boolean,
    public readonly profile: FeatureProfile,
    private onEmpty: () => void,
    mapId: MapId = "harbor_sunset",
  ) {
    this.map = MAPS[mapId] ?? MAPS.harbor_sunset;
    this.durationSec = Number(process.env.MATCH_SECONDS) || MODES[mode].durationSec;
    this.target = MODES[mode].target;
    this.seedCommit = createHash("sha256").update(`${this.salt}:${this.seed}`).digest("hex");
    this.rand = rng(this.seed);
  }

  get teamSize() { return MODES[this.mode].teamSize; }
  humans() { return [...this.players.values()].filter((p) => !p.bot); }

  // ---------- Lobby ----------
  addPlayer(id: string, name: string, animal: AnimalId, bot: boolean, send: (m: S2C) => void): Player | string {
    if (this.state !== "lobby") return "Trận đã bắt đầu";
    const counts = [0, 0, 0, 0];
    for (const p of this.players.values()) counts[p.team]++;
    const team = counts.indexOf(Math.min(...counts));
    if (counts[team] >= this.teamSize) return "Phòng đã đầy";
    const p: Player = {
      id, name: name.slice(0, 16) || "Thú", team, animal: ANIMALS[animal] ? animal : "bear", bot, send,
      input: { ...EMPTY_INPUT }, prev: { ...EMPTY_INPUT }, colliderScale: 1, carry: 0, stamina: 100, dazedUntil: 0,
      dmgLog: [], deadUntil: 0, punchCd: 0, punchAnimUntil: 0, diveCd: 0, diveUntil: 0, diveHit: new Set(), jumpsUsed: 0,
      grabTarget: null, grabbedBy: null, grabStart: 0, stealProgress: 0, stealVault: -1, stealWarned: false, markedUntil: 0,
      shieldUsed: false, botMem: {}, lastInputAt: 0, invisUntil: 0, weaponHits: 0, floatUntil: 0, cloneCd: 0,
    };
    this.players.set(id, p);
    this.broadcastLobby();
    return p;
  }

  removePlayer(id: string) {
    const p = this.players.get(id);
    if (!p) return;
    if (this.state === "playing") {
      // Backfill: bot thay người thoát (mục 6.2)
      p.bot = true;
      p.name = `${p.name} (bot)`;
      p.send = () => {};
      p.sendBin = undefined;
    } else {
      this.players.delete(id);
    }
    if (this.hostId === id) this.hostId = this.humans()[0]?.id ?? "";
    if (this.humans().length === 0 && this.spectators.size === 0) return this.destroy();
    this.broadcastLobby();
  }

  broadcastLobby() {
    if (this.state !== "lobby") return;
    this.broadcast({
      t: "lobby", code: this.code, mode: this.mode, map: this.map.id, host: this.hostId,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, animal: p.animal, bot: p.bot, skin: p.skin })),
    });
  }

  broadcast(m: S2C) {
    for (const p of this.players.values()) if (!p.bot) p.send(m);
    for (const send of this.spectators.values()) send(m);
  }
  toastTeam(team: number, msg: string, kind: "info" | "warn" | "good" = "info") {
    for (const p of this.players.values()) if (!p.bot && p.team === team) p.send({ t: "toast", msg, kind });
  }

  // ---------- Bắt đầu trận ----------
  async start(by: string) {
    if (this.state !== "lobby" || by !== this.hostId) return;
    if (this.fillBots) {
      const animals = Object.keys(ANIMALS) as AnimalId[];
      let n = 1;
      for (let team = 0; team < TEAM_COUNT; team++) {
        while ([...this.players.values()].filter((p) => p.team === team).length < this.teamSize) {
          const p = this.addPlayer(`bot-${n}`, `Bot ${n}`, animals[(n * 3 + team) % animals.length], true, () => {}) as Player;
          p.team = team;
          n++;
        }
      }
    }
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: PHYS.gravity, z: 0 });
    this.world.timestep = 1 / TICK_HZ;
    for (const b of this.map.boxes) {
      const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(...b.pos));
      const col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2).setFriction(0.8), body);
      if (b.kind === "platform" || b.kind === "bridge") this.collapsibles.push(col);
    }
    let idx = 0;
    for (const p of this.players.values()) this.spawn(p, idx++);
    this.state = "playing";
    this.broadcast({ t: "start", mode: this.mode, target: this.target, durationSec: this.durationSec, seedCommit: this.seedCommit, mapId: this.map.id });
    this.spawnCoinWave();
    this.nextCoinWave = ECON.coinWaveEverySec;
    // Test nhanh: DEBUG_AUGS=M04,M13,S10 → bật sẵn các lõi này cho mọi đội từ đầu trận
    const dbg = (process.env.DEBUG_AUGS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
    for (const id of dbg) {
      const a = AUGMENTS.find((x) => x.id === id);
      if (!a) continue;
      if (a.scope === "map") this.mapMods.push(...a.modifiers);
      else for (let t = 0; t < TEAM_COUNT; t++) this.teamMods[t].push(...a.modifiers);
      this.usedAug.add(id);
    }
    if (dbg.length) { this.recomputeStats(); console.log("[debug] bật sẵn lõi:", dbg.join(",")); }
    let last = performance.now();
    this.loop = setInterval(() => {
      const now = performance.now();
      // chạy bù tick nếu event loop trễ, tối đa 4 tick
      let steps = Math.min(4, Math.round((now - last) / (1000 / TICK_HZ)));
      last = now;
      while (steps-- > 0) this.tick(1 / TICK_HZ);
    }, 1000 / TICK_HZ);
  }

  destroy() {
    if (this.loop) clearInterval(this.loop);
    this.loop = undefined;
    this.state = "ended";
    this.onEmpty();
  }

  private spawn(p: Player, slot = 0) {
    const [sx, sy, sz] = this.map.spawns[p.team];
    const off = (slot % 2) * 1.5;
    if (!p.body) {
      p.body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(sx + off, sy, sz + off).lockRotations().setLinearDamping(0).setAngularDamping(1).setCcdEnabled(true),
      );
      this.rebuildCollider(p);
    } else {
      p.body.setTranslation({ x: sx + off, y: sy, z: sz + off }, true);
      p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      p.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      p.body.lockRotations(true, true);
      p.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    }
    p.stamina = this.staminaMax(p);
    p.dazedUntil = 0;
    p.shieldUsed = false;
    p.dmgLog = [];
  }

  staminaMax(p: Player) { return derive(ANIMALS[p.animal]).staminaMax * this.teamStats[p.team].staminaMul; }

  private rebuildCollider(p: Player) {
    const st = this.teamStats[p.team];
    const s = st.scale;
    if (p.collider) this.world.removeCollider(p.collider, true);
    const mass = derive(ANIMALS[p.animal]).massKg * st.massMul;
    // ma sát 0: vận tốc do code điều khiển (khớp công thức dự đoán ở client); khi choáng dùng damping để dừng trượt
    p.collider = this.world.createCollider(
      RAPIER.ColliderDesc.capsule(HH * s, R * s).setMass(mass).setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min),
      p.body!,
    );
    p.colliderScale = s;
  }

  // ---------- Vòng lặp ----------
  private tick(dt: number) {
    if (this.state !== "playing") return;
    this.time += dt;
    const g = this.time < this.flipUntil ? 5 : PHYS.gravity * this.mapStats.gravityMul * (this.activeEvents.has("low_grav") ? 0.5 : 1);
    this.world.gravity = { x: 0, y: g, z: 0 };

    for (const p of this.players.values()) {
      if (p.bot) p.input = botThink(this, p);
      this.updatePlayer(p, dt);
      p.prev = { ...p.input };
    }
    this.updateGrabs(dt);
    this.updateEvents(dt);
    this.updateAugmentMechanics(dt);
    this.world.step();
    this.updateEconomy(dt);
    this.updateVotes();

    if (this.time >= this.nextCoinWave) {
      this.spawnCoinWave();
      this.nextCoinWave += ECON.coinWaveEverySec;
    }
    if (this.time >= this.durationSec) this.timeUp();

    this.snapAcc += dt;
    if (this.snapAcc >= 1 / SNAPSHOT_HZ) {
      this.snapAcc = 0;
      this.sendSnapshot();
    }
  }

  isDazed(p: Player) { return this.time < p.dazedUntil; }
  isDead(p: Player) { return this.time < p.deadUntil; }
  pos(p: Player) { return p.body!.translation(); }

  private grounded(p: Player) {
    const t = p.body!.translation();
    const ray = new RAPIER.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
    const hit = this.world.castRay(ray, (HH + R) * p.colliderScale + 0.15, true, undefined, undefined, undefined, p.body);
    return !!hit;
  }

  private updatePlayer(p: Player, dt: number) {
    const body = p.body!;
    const a = ANIMALS[p.animal];
    const d = derive(a);
    const st = this.teamStats[p.team];
    const t = body.translation();
    const inp = p.input;

    // Đã rơi khỏi map và đang chờ hồi sinh
    if (p.deadUntil > 0) {
      if (this.time >= p.deadUntil) {
        p.deadUntil = 0;
        body.setEnabled(true);
        this.spawn(p);
      }
      return;
    }
    // Ring-out
    if (t.y < PHYS.ringOutY) {
      this.stats.ringOuts++;
      this.emit("ringout", t, p.id, p.carry);
      if (p.carry > 0) this.toastAll(`💦 ${p.name} rơi xuống biển, mất ${p.carry} xu!`);
      p.carry = 0;
      this.releaseGrab(p, false);
      p.deadUntil = this.time + PHYS.ringOutRespawn * st.respawnMul;
      body.setEnabled(false);
      return;
    }
    // Hồi từ daze
    if (p.dazedUntil > 0 && this.time >= p.dazedUntil) {
      p.dazedUntil = 0;
      body.lockRotations(true, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      body.setTranslation({ x: t.x, y: t.y + 0.4, z: t.z }, true);
    }
    if (this.time < p.floatUntil) {
      const fv = body.linvel();
      body.setLinvel({ x: fv.x, y: Math.max(fv.y, 2.5), z: fv.z }, true);
    }
    body.setLinearDamping(this.isDazed(p) ? 1.5 : 0);
    if (this.isDazed(p) || p.grabbedBy) {
      p.stamina = Math.min(this.staminaMax(p), p.stamina + STAMINA.regen * dt);
      return;
    }

    // ---- Di chuyển ----
    const grounded = this.grounded(p);
    if (grounded) p.jumpsUsed = 0;
    const running = inp.run && p.stamina > 5 && (inp.mx || inp.mz);
    if (running) p.stamina -= STAMINA.run * dt;
    else if (!p.grabTarget) p.stamina = Math.min(this.staminaMax(p), p.stamina + STAMINA.regen * dt);
    const herd = st.herd && [...this.players.values()].some((o) => o !== p && o.team === p.team && o.body && !this.isDead(o) && dist2(this.pos(o), t) < 36) ? 1.15 : 1;
    const speed = moveSpeed(p.animal, st, p.carry, !!running, herd); // công thức dùng chung với client
    const v = body.linvel();
    const k = steerK(grounded, !!this.mapStats.slippery); // trên không / sàn trơn: khó đổi hướng
    let tvx = inp.mx * speed, tvz = inp.mz * speed;
    if (this.time < p.diveUntil) { tvx = v.x; tvz = v.z; }
    body.setLinvel({ x: v.x + (tvx - v.x) * k, y: v.y, z: v.z + (tvz - v.z) * k }, true);
    body.setRotation({ x: 0, y: Math.sin(inp.yaw / 2), z: 0, w: Math.cos(inp.yaw / 2) }, true);
    const fwd = { x: Math.sin(inp.yaw), z: Math.cos(inp.yaw) };

    // ---- Nhảy (Thỏ nhảy đôi) ----
    if (inp.jump && !p.prev.jump) {
      const maxJumps = p.animal === "rabbit" ? 2 : 1;
      if (grounded || p.jumpsUsed < maxJumps) {
        if (!grounded && p.jumpsUsed === 0) p.jumpsUsed = 1;
        p.jumpsUsed++;
        const jv = jumpVelocity(p.animal, st.jumpMul);
        body.setLinvel({ x: body.linvel().x, y: jv, z: body.linvel().z }, true);
        this.emit("jump", t, p.id);
      }
    }

    // ---- Đấm ----
    p.punchCd -= dt;
    if (inp.punch && !p.prev.punch && p.punchCd <= 0) {
      p.punchCd = PHYS.punchCooldown;
      p.punchAnimUntil = this.time + 0.2;
      const still = Math.abs(inp.mx) + Math.abs(inp.mz) < 0.1;
      let mul = st.knockbackMul * (p.animal === "bear" && still ? 1.1 : 1);
      if (p.weaponHits > 0) { mul *= 1.6; p.weaponHits--; } // cá khô từ Thùng Gỗ Rơi
      p.invisUntil = 0; // đấm thì lộ (Bóng Đêm)
      const target = this.findInFront(p, fwd, PHYS.punchRange * p.colliderScale);
      this.stats.punches++;
      if (target) this.hit(p, target, fwd, PHYS.punchImpulse * mul, 1);
    }

    // ---- Lặn (dive) ----
    p.diveCd -= dt;
    if (inp.dive && !p.prev.dive && p.diveCd <= 0 && p.stamina > 10) {
      p.diveCd = PHYS.diveCooldown;
      p.diveUntil = this.time + 0.5;
      p.diveHit.clear();
      p.stamina -= 10;
      const sp = 10 * PHYS.diveImpulseMul * st.diveMul * (p.animal === "pig" ? 1.3 : 1);
      body.setLinvel({ x: fwd.x * sp, y: 3, z: fwd.z * sp }, true);
    }
    if (this.time < p.diveUntil) {
      for (const o of this.players.values()) {
        if (o === p || o.team === p.team || p.diveHit.has(o.id) || !o.body?.isEnabled()) continue;
        if (dist2(this.pos(o), t) < (1.3 * p.colliderScale) ** 2 && Math.abs(this.pos(o).y - t.y) < 1.5) {
          p.diveHit.add(o.id);
          this.hit(p, o, fwd, PHYS.punchImpulse * 0.9 * st.knockbackMul, 0.8);
          if (p.animal === "goat") this.daze(o, p, 0.8);
        }
      }
    }

    // ---- Tóm / ném ----
    if (inp.grab && !p.prev.grab && !p.grabTarget) {
      const target = this.findInFront(p, fwd, PHYS.grabRange * p.colliderScale);
      if (target && !target.grabbedBy && !target.grabTarget) {
        p.grabTarget = target.id;
        p.grabStart = this.time;
        target.grabbedBy = p.id;
        this.stats.grabs++;
        target.stealProgress = 0;
      }
    }
    if (!inp.grab && p.prev.grab && p.grabTarget) this.releaseGrab(p, true);

    // ---- Tương tác két ----
    this.updateVaultInteraction(p, dt);
  }

  private findInFront(p: Player, fwd: { x: number; z: number }, range: number): Player | null {
    const t = this.pos(p);
    let best: Player | null = null;
    let bestD = range * range;
    for (const o of this.players.values()) {
      if (o === p || this.isDead(o) || !o.body) continue;
      const ot = this.pos(o);
      const dx = ot.x - t.x, dz = ot.z - t.z;
      const dd = dx * dx + dz * dz;
      if (dd > bestD || Math.abs(ot.y - t.y) > 1.8) continue;
      const len = Math.sqrt(dd) || 1;
      if ((dx * fwd.x + dz * fwd.z) / len < 0.35) continue; // phải ở phía trước
      best = o;
      bestD = dd;
    }
    return best;
  }

  private hit(from: Player, to: Player, dir: { x: number; z: number }, force: number, up: number) {
    if (this.isDead(to)) return;
    const b = to.body!;
    const m = b.mass();
    const dv = force / m;
    const v = b.linvel();
    b.setLinvel({ x: v.x + dir.x * dv, y: Math.max(v.y, 0) + 2.5 * up, z: v.z + dir.z * dv }, true);
    this.emit("hit", b.translation(), to.id, Math.round(force));
    if (from.team === to.team) return; // đồng đội: đẩy được nhưng không gây daze
    if (this.teamStats[to.team].clone && to.carry > 0 && this.time >= to.cloneCd) {
      to.cloneCd = this.time + 30;
      const tp = this.pos(to);
      this.decoys.push({ id: `decoy-${to.id}-${Math.floor(this.time)}`, src: to, x: tp.x + 0.8, y: tp.y, z: tp.z + 0.8, until: this.time + 6 });
    }
    to.dmgLog.push({ t: this.time, f: force });
    to.dmgLog = to.dmgLog.filter((e) => this.time - e.t < 2);
    const sum = to.dmgLog.reduce((s, e) => s + e.f, 0);
    if (sum > PHYS.dazeThreshold || to.stamina <= 0) this.daze(to, from);
  }

  daze(p: Player, by?: Player, duration?: number) {
    if (this.isDazed(p)) return;
    const st = this.teamStats[p.team];
    if (st.dazeShield && !p.shieldUsed) {
      p.shieldUsed = true;
      p.dmgLog = [];
      this.emit("shield", p.body!.translation(), p.id);
      if (!p.bot) p.send({ t: "toast", msg: "🛡️ Khiên Bất Khuất đã chặn 1 lần choáng!", kind: "good" });
      return;
    }
    // Vịt: đồng đội trong 8m hồi choáng nhanh 30%
    const duckNear = [...this.players.values()].some((d) => d !== p && d.animal === "duck" && d.team === p.team && d.body && !this.isDead(d) && dist2(this.pos(d), this.pos(p)) < 64);
    p.dazedUntil = this.time + (duration ?? PHYS.dazeTime) * st.dazeTimeMul * (duckNear ? 0.7 : 1);
    this.stats.dazes++;
    this.emit("daze", p.body!.translation(), p.id);
    p.dmgLog = [];
    p.stealProgress = 0;
    this.releaseGrab(p, false);
    const b = p.body!;
    b.lockRotations(false, true);
    b.applyTorqueImpulse({ x: (this.rand() - 0.5) * 30, y: 0, z: (this.rand() - 0.5) * 30 }, true);
    if (p.carry > 0) {
      const drop = Math.ceil(p.carry * ECON.dropOnDaze);
      p.carry -= drop;
      const t = b.translation();
      this.coins.push({ id: this.coinSeq++, p: [t.x, Math.max(t.y - 0.6, 0.3), t.z], v: drop });
    }
    if (by && !by.bot) by.send({ t: "toast", msg: `💥 Hạ gục ${p.name}!`, kind: "good" });
  }

  private releaseGrab(p: Player, throwIt: boolean) {
    // p có thể là người tóm hoặc người bị tóm
    if (p.grabbedBy) {
      const g = this.players.get(p.grabbedBy);
      if (g) g.grabTarget = null;
      p.grabbedBy = null;
    }
    if (!p.grabTarget) return;
    const o = this.players.get(p.grabTarget);
    p.grabTarget = null;
    if (!o) return;
    o.grabbedBy = null;
    if (throwIt && o.body) {
      this.stats.throws++;
      this.emit("throw", o.body.translation(), o.id);
      const yaw = p.input.yaw;
      const grip = ANIMALS[p.animal].grip;
      const sp = PHYS.throwSpeed * (grip / 6) * (p.animal === "croc" ? 1.2 : 1) * this.teamStats[p.team].throwMul;
      o.body.setLinvel({ x: Math.sin(yaw) * sp, y: 5, z: Math.cos(yaw) * sp }, true);
    }
  }

  private updateGrabs(dt: number) {
    for (const p of this.players.values()) {
      if (!p.grabTarget) continue;
      const o = this.players.get(p.grabTarget);
      const maxT = PHYS.grabMaxTime * (p.animal === "croc" ? 1.5 : 1) * this.teamStats[p.team].gripTimeMul;
      if (!o || this.isDead(o) || this.isDead(p) || this.time - p.grabStart > maxT || p.stamina <= 0) {
        this.releaseGrab(p, false);
        continue;
      }
      p.stamina -= STAMINA.grab * dt;
      const t = this.pos(p);
      const yaw = p.input.yaw;
      const want = { x: t.x + Math.sin(yaw) * 1.2 * p.colliderScale, y: t.y + 0.9 * p.colliderScale, z: t.z + Math.cos(yaw) * 1.2 * p.colliderScale };
      const ot = this.pos(o);
      o.body!.setLinvel({ x: (want.x - ot.x) * 12, y: (want.y - ot.y) * 12, z: (want.z - ot.z) * 12 }, true);
    }
  }

  // ---------- Kinh tế: xu, két, cướp ----------
  private spawnCoinWave() {
    const v = Math.round(15 * this.mapStats.coinRainMul);
    for (const sp of this.map.coinSpawns) this.coins.push({ id: this.coinSeq++, p: [...sp], v });
  }

  private carryCap(p: Player) { return ECON.carryCap + this.teamStats[p.team].carryCap; }

  private updateEconomy(dt: number) {
    for (const p of this.players.values()) {
      if (this.isDead(p) || this.isDazed(p) || p.grabbedBy || !p.body) continue;
      const t = this.pos(p);
      const cap = this.carryCap(p);
      // nhặt xu (+ Nam Châm Xu)
      const r = Math.max(ECON.pickupRadius * p.colliderScale, this.teamStats[p.team].magnetRadius);
      for (const c of this.coins) {
        if (c.v <= 0 || p.carry >= cap) continue;
        if (dist2(t, { x: c.p[0], z: c.p[2] }) < r * r && Math.abs(c.p[1] - t.y) < 2.5) {
          const take = Math.min(c.v, cap - p.carry);
          c.v -= take;
          p.carry += take;
          if (take > 0 && p.animal !== "fox") this.emit("pickup", c.p, p.id, take);
        }
      }
      // gửi két đội mình
      const [vx, , vz] = this.map.vaults[p.team];
      if (p.carry > 0 && dist2(t, { x: vx, z: vz }) < ECON.depositRadius ** 2) {
        this.vaults[p.team].bank += p.carry;
        this.stats.deposits++;
        this.emit("deposit", t, p.id, p.carry);
        if (!p.bot) p.send({ t: "toast", msg: `🏦 Gửi ${p.carry} xu vào két!`, kind: "good" });
        p.carry = 0;
        this.checkWin();
      }
    }
    this.coins = this.coins.filter((c) => c.v > 0);

    // Ngân Hàng Trung Ương (lõi M12)
    if (this.mapStats.centralBank) {
      const teams = new Set<number>();
      for (const p of this.players.values()) {
        if (!this.isDead(p) && !this.isDazed(p) && p.body && dist2(this.pos(p), { x: 0, z: 0 }) < 25 && this.pos(p).y > 1) teams.add(p.team);
      }
      if (teams.size === 1) {
        const team = [...teams][0];
        this.vaults[team].bank += 5 * dt;
        this.checkWin();
      }
    }
  }

  private updateVaultInteraction(p: Player, dt: number) {
    const t = this.pos(p);
    let near = -1;
    for (let team = 0; team < TEAM_COUNT; team++) {
      if (team === p.team) continue;
      const [vx, , vz] = this.map.vaults[team];
      if (dist2(t, { x: vx, z: vz }) < ECON.stealRadius ** 2) near = team;
    }
    if (!p.input.interact || near < 0 || p.carry >= this.carryCap(p)) {
      p.stealProgress = 0;
      p.stealWarned = false;
      return;
    }
    const vault = this.vaults[near];
    if (this.time < vault.crackedUntil || vault.bank < 1) {
      p.stealProgress = 0;
      return;
    }
    if (!p.stealWarned) {
      p.stealWarned = true;
      if (this.time - ((p.botMem.warnAt as number) ?? -99) > 10) { // không spam cảnh báo
        p.botMem.warnAt = this.time;
        this.toastTeam(near, `🚨 ${p.name} đang đột nhập két đội bạn!`, "warn");
      }
    }
    const lastPlace = this.vaults.every((v) => v.bank >= this.vaults[p.team].bank);
    const speed = (p.animal === "cat" ? 1.2 : 1) * (lastPlace ? 1 + ECON.catchupStealSpeed : 1);
    p.stealProgress += (dt * speed) / (ECON.stealHoldSec * this.teamStats[near].vaultDefenseMul);
    p.stealVault = near;
    if (p.stealProgress >= 1) {
      const pct = this.teamStats[p.team].vaultStealPct * (this.suddenDeath ? 2 : 1);
      const maxTake = ECON.stealMax * (pct / ECON.stealPct);
      let amount = Math.floor(Math.min(vault.bank * pct, maxTake));
      amount = Math.min(amount, this.carryCap(p) - p.carry);
      vault.bank -= amount;
      p.carry += amount;
      this.stats.steals++;
      this.emit("steal", t, p.id, amount);
      vault.crackedUntil = this.time + ECON.vaultCrackCooldown;
      if (p.animal !== "fox") p.markedUntil = this.time + ECON.thiefMarkSec;
      if (this.teamStats[p.team].stealth) p.invisUntil = this.time + 3;
      p.stealProgress = 0;
      this.toastTeam(near, `💸 ${p.name} (đội ${TEAM_NAMES[p.team]}) cướp ${amount} xu! Đuổi theo!`, "warn");
      if (!p.bot) p.send({ t: "toast", msg: `💰 Cướp được ${amount} xu! Chạy về két!`, kind: "good" });
    }
  }

  private checkWin() {
    const w = this.vaults.findIndex((v) => v.bank >= this.target);
    if (w >= 0) this.end(w);
  }

  private timeUp() {
    const banks = this.vaults.map((v) => Math.floor(v.bank));
    const max = Math.max(...banks);
    const leaders = banks.filter((b) => b === max).length;
    if (leaders > 1 && !this.suddenDeath) {
      this.suddenDeath = true;
      this.durationSec += 60;
      for (const v of this.vaults) v.crackedUntil = 0;
      this.toastAll("⚡ HÒA! Sudden Death 60s: két mở, cướp ×2!");
      return;
    }
    this.end(banks.indexOf(max));
  }

  private end(winner: number) {
    if (this.state !== "playing") return;
    this.state = "ended";
    this.sendSnapshot();
    this.broadcast({ t: "end", winner, banks: this.vaults.map((v) => Math.floor(v.bank)), seedReveal: `${this.salt}:${this.seed}` });
    if (this.loop) clearInterval(this.loop);
    this.loop = undefined;
    // Huy hiệu vô địch (cNFT/Core soulbound) cho người thắng đã liên kết ví — chỉ khi profile cho phép
    if (this.profile.solana.enabled && nftEnabled()) {
      for (const p of this.players.values()) {
        if (p.bot || p.team !== winner || !p.wallet) continue;
        void mintBadge(p.wallet, { matchId: this.id, code: this.code, mode: this.mode, map: this.map.name, team: TEAM_NAMES[winner] }).then((r) => {
          if (r) p.send({ t: "nftMinted", kind: "badge", ...r, cluster: process.env.SOLANA_CLUSTER ?? "devnet" });
        });
      }
    }
  }

  toastAll(msg: string, kind: "info" | "warn" | "good" = "info") { this.broadcast({ t: "toast", msg, kind }); }

  // ---------- Lõi (augment) ----------
  // DEMO_FAST=1: dồn timeline cho buổi demo 3 phút (lõi ở 5s/25s/45s, sự kiện ở 12s/35s/55s)
  private phaseTimes = process.env.DEMO_FAST ? [5, 25, 45] : PHASE_TIMES_SEC;
  private eventTimes = process.env.DEMO_FAST ? [12, 35, 55] : EVENT_TIMES_SEC;

  private updateVotes() {
    if (!this.aug && this.phaseIdx < 3 && this.time >= this.phaseTimes[this.phaseIdx]) this.openAugVote((this.phaseIdx + 1) as 1 | 2 | 3);
    if (this.aug && this.time >= this.aug.endsAt) this.closeAugVote();
    if (!this.ev && this.evIdx < this.eventTimes.length && this.time >= this.eventTimes[this.evIdx]) this.openEventVote();
    if (this.ev && !this.ev.closing && this.time >= this.ev.endsAt) void this.closeEventVote();
  }

  private rollTier(phase: 1 | 2 | 3): Tier {
    const odds = PHASE_TIER_ODDS[phase];
    let r = this.rand();
    for (const tier of ["silver", "gold", "diamond"] as Tier[]) {
      if ((r -= odds[tier]) < 0) return tier;
    }
    return "gold";
  }

  private pick<T>(arr: T[], n: number): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, n);
  }

  private openAugVote(phase: 1 | 2 | 3) {
    this.phaseIdx++;
    const tier = this.rollTier(phase);
    const avail = AUGMENTS.filter((a) => !this.usedAug.has(a.id));
    const order = (a: AugmentDef) => (a.tier === tier ? 0 : 1); // ưu tiên đúng bậc, thiếu thì lấy bậc khác
    const S = this.pick(avail.filter((a) => a.scope === "team"), 99).sort((x, y) => order(x) - order(y)).slice(0, 3);
    const M = this.pick(avail.filter((a) => a.scope === "map"), 99).sort((x, y) => order(x) - order(y)).slice(0, 2);
    const cards = [...S, ...M];
    if (!cards.length) return;
    this.aug = { phase, cards, endsAt: this.time + AUGMENT_VOTE_SEC, votes: new Map() };
    const view: CardView[] = cards.map(({ id, name, tier, scope, desc }) => ({ id, name, tier, scope, desc }));
    this.broadcast({ t: "augVote", phase, tier, cards: view, endsAt: AUGMENT_VOTE_SEC });
    // bot vote ngẫu nhiên
    for (const p of this.players.values()) if (p.bot) {
      this.voteAug(p.id, this.pick(S, 1)[0]?.id);
      if (M.length) this.voteAug(p.id, this.pick(M, 1)[0].id);
    }
  }

  voteAug(pid: string, cardId?: string) {
    if (!this.aug || !cardId) return;
    const card = this.aug.cards.find((c) => c.id === cardId);
    if (!card) return;
    const v = this.aug.votes.get(pid) ?? {};
    if (card.scope === "team") v.s = cardId; else v.m = cardId;
    this.aug.votes.set(pid, v);
  }

  private lowestTeam() {
    const banks = this.vaults.map((v) => v.bank);
    return banks.indexOf(Math.min(...banks));
  }

  private closeAugVote() {
    const a = this.aug!;
    this.aug = null;
    const tally: Record<string, number> = {};
    const teamPicks: (string | null)[] = [null, null, null, null];
    const S = a.cards.filter((c) => c.scope === "team");
    const M = a.cards.filter((c) => c.scope === "map");
    // Thẻ S: quyết định trong nội bộ từng đội
    for (let team = 0; team < TEAM_COUNT; team++) {
      const count = new Map<string, number>();
      for (const [pid, v] of a.votes) if (v.s && this.players.get(pid)?.team === team) count.set(v.s, (count.get(v.s) ?? 0) + 1);
      const max = Math.max(0, ...count.values());
      const top = max ? [...count].filter(([, n]) => n === max).map(([id]) => id) : S.map((c) => c.id);
      teamPicks[team] = top.length ? this.pick(top, 1)[0] : null;
    }
    // Thẻ M: toàn lobby; hòa → ưu tiên ý đội đang thấp điểm nhất
    const mCount = new Map<string, number>();
    const lowVotes = new Set<string>();
    const low = this.lowestTeam();
    for (const [pid, v] of a.votes) if (v.m) {
      mCount.set(v.m, (mCount.get(v.m) ?? 0) + 1);
      if (this.players.get(pid)?.team === low) lowVotes.add(v.m);
    }
    const mMax = Math.max(0, ...mCount.values());
    let mTop = mMax ? [...mCount].filter(([, n]) => n === mMax).map(([id]) => id) : M.map((c) => c.id);
    if (mTop.length > 1 && mTop.some((id) => lowVotes.has(id))) mTop = mTop.filter((id) => lowVotes.has(id));
    const mapPick = mTop.length ? this.pick(mTop, 1)[0] : null;
    for (const [id, n] of [...mCount]) tally[id] = n;

    for (let team = 0; team < TEAM_COUNT; team++) {
      const def = AUGMENTS.find((x) => x.id === teamPicks[team]);
      if (def) this.teamMods[team].push(...def.modifiers);
    }
    const mdef = AUGMENTS.find((x) => x.id === mapPick);
    if (mdef) this.mapMods.push(...mdef.modifiers);
    for (const c of a.cards) this.usedAug.add(c.id);
    this.recomputeStats();
    this.broadcast({ t: "augResult", phase: a.phase, teamPicks, mapPick, tally });
  }

  private recomputeStats() {
    this.teamStats = this.teamMods.map((m) => resolveStats(m));
    this.mapStats = resolveStats(this.mapMods);
    for (const p of this.players.values()) if (p.body && p.colliderScale !== this.teamStats[p.team].scale) this.rebuildCollider(p);
  }

  // ---------- Sự kiện Hỗn loạn ----------
  private openEventVote() {
    this.evIdx++;
    const options = this.pick(this.map.allowedEvents.filter((e) => !this.activeEvents.has(e)), 3);
    this.ev = { window: this.evIdx, options, endsAt: this.time + EVENT_VOTE_SEC, free: new Map(), paid: new Map() };
    // On-chain: dùng program bb_vote nếu đã cấu hình, không thì dùng giao dịch chuyển SOL + memo
    const onchain = this.profile.chaosVote.onchain;
    const useProgram = onchain && chain.enabled;
    if (useProgram) void chain.openRound(this.id, this.evIdx, options.length, Math.floor(Date.now() / 1000) + EVENT_VOTE_SEC + 5);
    this.broadcast({
      t: "eventVote", window: this.evIdx, options, endsAt: EVENT_VOTE_SEC, matchId: this.id,
      treasury: onchain && !useProgram ? process.env.TREASURY_PUBKEY ?? null : null,
      program: useProgram ? chain.programId!.toBase58() : null,
      round: useProgram ? chain.round(this.id, this.evIdx).toBase58() : null,
    });
    for (const p of this.players.values()) if (p.bot) this.voteEvent(p.id, this.pick(options, 1)[0]);
  }

  voteEvent(pid: string, option: EventId) {
    if (this.ev?.options.includes(option)) this.ev.free.set(pid, option);
  }

  /** Phiếu trả phí on-chain (chỉ profile hackathon_full, devnet). Server tự kiểm tra giao dịch trên chain. */
  async paidVote(pid: string, signature: string, option: EventId, qty: number) {
    const p = this.players.get(pid);
    const reply = p?.send ?? this.spectators.get(pid);
    if (!this.profile.chaosVote.paid || !this.profile.chaosVote.onchain) {
      reply?.({ t: "error", code: "FEATURE_RESTRICTED_REGION", msg: "Vote trả phí không khả dụng ở chế độ này" });
      return;
    }
    // Luật chống P2W số 3: người đang chơi trong trận không được trả tiền vote trong chính trận đó
    if (p && !process.env.ALLOW_PLAYER_PAID_VOTE) {
      p.send({ t: "error", code: "NO_P2W", msg: "Người đang chơi chỉ có phiếu miễn phí (chống pay-to-win)" });
      return;
    }
    const ev = this.ev;
    if (!ev || !ev.options.includes(option) || this.usedSigs.has(signature)) return;
    this.usedSigs.add(signature);
    if (chain.enabled) {
      // phiếu đã nằm trong VoteRound on-chain → server đọc lúc chốt, ở đây chỉ báo cho mọi người
      this.toastAll(`🗳️ Khán giả mua ${qty} phiếu cho "${EVENTS[option].name}" (on-chain)`);
      return;
    }
    const ok = await verifyPaidVote({ signature, memo: `bb:${this.id}:${ev.window}:${option}:${qty}`, qty });
    if (ok && this.ev === ev) {
      ev.paid.set(option, (ev.paid.get(option) ?? 0) + qty);
      this.toastAll(`🗳️ Khán giả mua ${qty} phiếu cho "${EVENTS[option].name}"`);
    }
  }

  private async closeEventVote() {
    const ev = this.ev!;
    ev.closing = true;
    // Phiếu trả phí đọc thẳng từ VoteRound trên chain (trận vẫn chạy trong lúc chờ, tối đa 2s)
    const onchainPaid = chain.enabled && this.profile.chaosVote.onchain ? await chain.readPaid(this.id, ev.window) : null;
    if (this.state !== "playing" || this.ev !== ev) return;
    this.ev = null;
    const tally: Record<string, number> = {};
    for (const o of ev.options) tally[o] = 0;
    for (const o of ev.free.values()) tally[o]++;
    for (const [o, n] of ev.paid) tally[o] += n;
    if (onchainPaid) ev.options.forEach((o, i) => (tally[o] += onchainPaid[i] ?? 0));
    const max = Math.max(...Object.values(tally));
    const top = ev.options.filter((o) => tally[o] === max);
    const option = this.pick(top, 1)[0];
    this.broadcast({ t: "eventResult", window: ev.window, option, tally });
    if (chain.enabled && this.profile.chaosVote.onchain) {
      const free = ev.options.map((o) => [...ev.free.values()].filter((x) => x === o).length);
      void chain.finalize(this.id, ev.window, free, [...ev.free].map(([pid, o]) => `${pid}:${o}`), ev.options.indexOf(option));
    }
    this.activateEvent(option);
  }

  private activateEvent(id: EventId) {
    const def = EVENTS[id];
    this.activeEvents.set(id, this.time + def.durationSec);
    if (id === "coin_rain") {
      for (const dp of this.map.dropPoints) this.coins.push({ id: this.coinSeq++, p: [...dp], v: 40 });
    }
    if (id === "wind") this.nextWind = this.time;
  }

  private updateEvents(dt: number) {
    for (const [id, until] of this.activeEvents) {
      if (this.time >= until) {
        this.activeEvents.delete(id);
        this.broadcast({ t: "eventEnd", option: id });
      }
    }
    const live = [...this.players.values()].filter((p) => p.body && !this.isDead(p));
    // Gió Lốc
    const evWind = this.activeEvents.has("wind");
    if (evWind || this.mapStats.wind) {
      if (!this.nextWind) this.nextWind = this.time + 3;
      if (this.time >= this.nextWind) {
        const a = this.rand() * Math.PI * 2;
        this.windDir = { x: Math.cos(a), z: Math.sin(a) };
        this.windUntil = this.time + (evWind ? 2.5 : 4);
        this.nextWind = this.time + (evWind ? 8 : 25);
        this.toastAll("🌪️ Gió nổi!");
      }
      if (this.time < this.windUntil) for (const p of live) {
        const v = p.body!.linvel();
        p.body!.setLinvel({ x: v.x + this.windDir.x * 9 * dt, y: v.y, z: v.z + this.windDir.z * 9 * dt }, true);
      }
    }
    // Động Đất
    if (this.activeEvents.has("quake") && Math.floor(this.time * 2) !== Math.floor((this.time - dt) * 2)) {
      for (const p of live) {
        const v = p.body!.linvel();
        p.body!.setLinvel({ x: v.x + (this.rand() - 0.5) * 3, y: v.y + 3 + this.rand() * 2, z: v.z + (this.rand() - 0.5) * 3 }, true);
      }
    }
    // Sét Đánh Kẻ Giàu (lõi M09)
    if (this.mapStats.lightningRich) {
      if (!this.nextLightning) this.nextLightning = this.time + 10;
      if (!this.lightningAt && this.time >= this.nextLightning) {
        const rich = live.filter((p) => p.carry > 100);
        if (rich.length) {
          this.toastAll(`⚡ Sét sắp đánh: ${rich.map((p) => p.name).join(", ")}!`, "warn");
          this.lightningAt = this.time + 1.5;
        }
        this.nextLightning = this.time + 12;
      }
      if (this.lightningAt && this.time >= this.lightningAt) {
        this.lightningAt = 0;
        for (const p of live.filter((p) => p.carry > 100)) {
          this.emit("lightning", this.pos(p), p.id);
          const sh = p.shieldUsed;
          p.shieldUsed = true; // sét bỏ qua khiên
          this.daze(p);
          p.shieldUsed = sh;
        }
      }
    }
  }

  // ---------- Cơ chế của lõi Môi trường + lõi đặc biệt ----------
  private updateAugmentMechanics(dt: number) {
    const ms = this.mapStats;
    const live = [...this.players.values()].filter((p) => p.body && !this.isDead(p));
    const near = (p: Player, h: { p: [number, number, number] }, r: number) => {
      const t = this.pos(p);
      return dist2(t, { x: h.p[0], z: h.p[2] }) < r * r && Math.abs(t.y - h.p[1]) < 2.2;
    };
    // M04 Bóng bay
    if (ms.balloons && this.time >= this.nextBalloon) {
      this.nextBalloon = this.time + 30;
      for (const dp of this.map.dropPoints) this.hazards.push({ id: this.hazardSeq++, k: "balloon", p: [dp[0], 1.8, dp[2]], born: this.time });
    }
    // M05 Thùng gỗ
    if (ms.crates && this.time >= this.nextCrate) {
      this.nextCrate = this.time + 40;
      for (const sp of this.map.coinSpawns.slice(4, 8)) this.hazards.push({ id: this.hazardSeq++, k: "crate", p: [sp[0], sp[1] + 0.2, sp[2]], born: this.time });
    }
    // M13 Lốc xoáy kép
    if (ms.tornado && !this.hazards.some((h) => h.k === "tornado")) {
      for (const s of [-1, 1]) this.hazards.push({ id: this.hazardSeq++, k: "tornado", p: [12 * s, 0, 12 * s], heading: this.rand() * Math.PI * 2, born: this.time });
    }
    for (const h of this.hazards) {
      if (h.k === "balloon") {
        h.p[1] = 1.8 + Math.sin((this.time - h.born) * 2) * 0.3;
        const p = live.find((p) => !this.isDazed(p) && near(p, h, 1.4));
        if (p) { p.floatUntil = this.time + 3; this.emit("pop", h.p, p.id); h.born = -1; }
      } else if (h.k === "crate") {
        const p = live.find((p) => !this.isDazed(p) && near(p, h, 1.4));
        if (p) { p.weaponHits = 3; this.emit("crate", h.p, p.id); h.born = -1; if (!p.bot) p.send({ t: "toast", msg: "🐟 Cầm cá khô: 3 cú đấm cực mạnh!", kind: "good" }); }
      } else if (h.k === "tornado") {
        if (this.rand() < dt * 0.5) h.heading! += (this.rand() - 0.5) * 2;
        h.p[0] += Math.cos(h.heading!) * 3 * dt;
        h.p[2] += Math.sin(h.heading!) * 3 * dt;
        const lim = this.map.half - 6;
        if (Math.abs(h.p[0]) > lim || Math.abs(h.p[2]) > lim) { h.heading! += Math.PI; h.p[0] = Math.max(-lim, Math.min(lim, h.p[0])); h.p[2] = Math.max(-lim, Math.min(lim, h.p[2])); }
        for (const p of live) {
          if (!near(p, { p: [h.p[0], this.pos(p).y, h.p[2]] }, 2.5)) continue;
          const t = this.pos(p);
          const a = Math.atan2(t.z - h.p[2], t.x - h.p[0]) + 1.2;
          p.body!.setLinvel({ x: Math.cos(a) * 9, y: 11, z: Math.sin(a) * 9 }, true);
        }
      }
    }
    this.hazards = this.hazards.filter((h) => h.born >= 0 && (h.k === "tornado" || this.time - h.born < 25));

    // M08 Cầu sập
    if (ms.bridgeCollapse && this.collapsibles.length) {
      if (!this.nextCollapse) this.nextCollapse = this.time + 15;
      if (!this.collapseWarned && this.time >= this.nextCollapse - 3) { this.collapseWarned = true; this.toastAll("⚠️ Bục giữa sắp sập!", "warn"); }
      if (this.time >= this.nextCollapse) {
        this.nextCollapse = this.time + 40;
        this.collapseUntil = this.time + 6;
        this.collapseWarned = false;
        for (const c of this.collapsibles) c.setEnabled(false);
      }
      if (this.collapseUntil && this.time >= this.collapseUntil) {
        this.collapseUntil = 0;
        for (const c of this.collapsibles) c.setEnabled(true);
      }
    }
    // M10 Đảo ngược trọng lực
    if (ms.gravityFlip) {
      if (!this.nextFlip) this.nextFlip = this.time + 20;
      if (!this.flipWarned && this.time >= this.nextFlip - 3) { this.flipWarned = true; this.toastAll("🙃 Trọng lực sắp đảo ngược!", "warn"); }
      if (this.time >= this.nextFlip) { this.nextFlip = this.time + 60; this.flipUntil = this.time + 2.5; this.flipWarned = false; }
    }
    // M11 Thủy triều dâng: vùng an toàn thu hẹp 3 bậc (không nhỏ hơn két)
    if (ms.tideRise) {
      if (!this.tideStart) { this.tideStart = this.time; this.toastAll("🌊 Thủy triều đang dâng, tránh xa mép cảng!", "warn"); }
      const step = Math.min(3, 1 + Math.floor((this.time - this.tideStart) / 30));
      this.zone = this.map.half - 2 * step;
      for (const p of live) {
        const t = this.pos(p);
        if ((Math.abs(t.x) > this.zone || Math.abs(t.z) > this.zone) && !this.isDazed(p) && t.y < 3) {
          this.daze(p, undefined, 1.2);
          const l = Math.hypot(t.x, t.z) || 1;
          p.body!.setLinvel({ x: (-t.x / l) * 6, y: 4, z: (-t.z / l) * 6 }, true);
        }
      }
    }
    // S17 Bản sao giả chạy về két
    for (const d of this.decoys) {
      const [vx, , vz] = this.map.vaults[d.src.team];
      const dx = vx - d.x, dz = vz - d.z;
      const l = Math.hypot(dx, dz);
      if (l > 1) { const sp = derive(ANIMALS[d.src.animal]).runSpeed * dt; d.x += (dx / l) * sp; d.z += (dz / l) * sp; }
    }
    this.decoys = this.decoys.filter((d) => this.time < d.until);
  }

  // ---------- Input & snapshot ----------
  setInput(pid: string, i: InputState) {
    const p = this.players.get(pid);
    if (!p || p.bot) return;
    // Validate input (chống gian lận): clamp vector di chuyển
    const mx = Number.isFinite(i.mx) ? i.mx : 0, mz = Number.isFinite(i.mz) ? i.mz : 0;
    const len = Math.hypot(mx, mz);
    const s = len > 1 ? 1 / len : 1;
    p.input = { seq: i.seq | 0, mx: mx * s, mz: mz * s, yaw: Number.isFinite(i.yaw) ? i.yaw : 0, jump: !!i.jump, run: !!i.run, punch: !!i.punch, grab: !!i.grab, dive: !!i.dive, interact: !!i.interact };
    p.lastInputAt = this.time;
  }

  private sendSnapshot() {
    const players = [...this.players.values()].map((p) => {
      const t = p.body?.translation() ?? { x: 0, y: -50, z: 0 };
      const q = p.body?.rotation() ?? { x: 0, y: 0, z: 0, w: 1 };
      return {
        id: p.id, name: p.name, team: p.team, animal: p.animal, skin: p.skin,
        p: [+t.x.toFixed(3), +t.y.toFixed(3), +t.z.toFixed(3)] as [number, number, number],
        q: [+q.x.toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4), +q.w.toFixed(4)] as [number, number, number, number],
        carry: Math.floor(p.carry), dazed: this.isDazed(p), dead: this.isDead(p), grabbing: p.grabTarget,
        punching: this.time < p.punchAnimUntil, stealing: +p.stealProgress.toFixed(2), marked: this.time < p.markedUntil,
        scale: p.colliderScale, bot: p.bot, invis: this.time < p.invisUntil, weapon: p.weaponHits > 0,
      };
    });
    for (const d of this.decoys) {
      const src = players.find((x) => x.id === d.src.id);
      if (!src) continue;
      const [vx, , vz] = this.map.vaults[d.src.team];
      const yaw = Math.atan2(vx - d.x, vz - d.z);
      players.push({ ...src, id: d.id, p: [+d.x.toFixed(3), +d.y.toFixed(3), +d.z.toFixed(3)], q: [0, +Math.sin(yaw / 2).toFixed(4), 0, +Math.cos(yaw / 2).toFixed(4)], dazed: false, dead: false, grabbing: null, punching: false, stealing: 0, marked: false, invis: false });
    }
    const coins = this.coins.map((c) => ({ id: c.id, p: c.p, v: c.v }));
    const vaults = this.vaults.map((v) => ({ team: v.team, bank: Math.floor(v.bank), cracked: this.time < v.crackedUntil }));
    const fx = this.fx;
    this.fx = [];
    const hazards: Hazard[] = this.hazards.map((h) => ({ id: h.id, k: h.k, p: [+h.p[0].toFixed(2), +h.p[1].toFixed(2), +h.p[2].toFixed(2)] }));
    const snap: Snapshot = { t: "snap", time: +this.time.toFixed(2), players, coins, vaults, fx, hazards, zone: this.zone, collapsed: this.collapseUntil > 0, ackSeq: 0 };
    // Gói nhị phân (mặc định) — NET_JSON=1 để quay về JSON khi debug
    const roster: RosterEntry[] = players.map((p) => ({ id: p.id, name: p.name, team: p.team, animal: p.animal, bot: p.bot, skin: p.skin }));
    const key = roster.map((r) => `${r.id}:${r.name}:${r.skin ?? ""}`).join("|");
    const bin = process.env.NET_JSON ? null : encodeSnapshot(snap, roster);
    const deliver = (id: string, send: (m: S2C) => void, sendBin: ((b: Uint8Array) => void) | undefined, ack: number) => {
      if (bin && sendBin) {
        if (this.rosterSent.get(id) !== key) { this.rosterSent.set(id, key); send({ t: "roster", entries: roster }); }
        sendBin(withAck(bin, ack));
        this.netBytes.bin += bin.length;
      } else {
        const m = { ...snap, ackSeq: ack };
        this.netBytes.json += JSON.stringify(m).length;
        send(m);
      }
    };
    for (const p of this.players.values()) if (!p.bot) deliver(p.id, p.send, p.sendBin, p.input.seq);
    for (const [id, send] of this.spectators) deliver(id, send, this.spectatorBin.get(id), 0);
  }
}
