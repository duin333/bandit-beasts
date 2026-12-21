import RAPIER from "@dimforge/rapier3d-compat";
import {
  BOWLING, FUN_AWARD_IDS, LAST_STAND_RULES, MIMIC, POWER_PAD_RADIUS, POWER_WEAPONS, buildPowerPads, chaosFloor,
  type FunAward, type MimicState, type PowerPadDef, type PowerPadSnap, type PowerWeaponSnap,
  type ProjectileSnap, type TreasureSnap, type V3,
} from "@bb/shared";
import type { Match, Player } from "./match.js";
import type { Vec3 } from "./match-types.js";

type Pad = PowerPadDef & { readyAt: number };
type Projectile = { id: number; kind: ProjectileSnap["kind"]; p: Vec3; v: Vec3; owner: string; until: number };
type Bomb = { owner: string; until: number; nextPass: number; last: Vec3 };
type Thrown = { owner: string; until: number; last: Vec3; hit: Set<string>; lastHitAt: number; highlighted: boolean };
type Mimic = { id: number; p: V3; state: MimicState; until: number; yaw: number; floor: number; biteCd: Map<string, number> };
type ChaosStat = FunAward["id"] | "rocketHits";

const zero = { x: 0, y: 0, z: 0 };
const rotation = { ...zero, w: 1 };
const projectileShapes = { rocket: new RAPIER.Ball(0.16), hot_potato: new RAPIER.Ball(0.23) };
const vec = ([x, y, z]: V3): Vec3 => ({ x, y, z });
const tuple = (v: Vec3): V3 => [v.x, v.y, v.z];
const difference = (to: Vec3, from: Vec3): Vec3 => ({ x: to.x - from.x, y: to.y - from.y, z: to.z - from.z });
const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const advance = (p: Vec3, d: Vec3, t: number): Vec3 => ({ x: p.x + d.x * t, y: p.y + d.y * t, z: p.z + d.z * t });
const horizontal = (v: Vec3) => {
  const len = Math.hypot(v.x, v.z) || 1;
  return { x: v.x / len, z: v.z / len };
};
const round = (n: number) => Math.round(n * 100) / 100;

export class ChaosGameplay {
  pads: Pad[] = [];
  private held = new Map<string, PowerWeaponSnap>();
  private bombs = new Map<string, Bomb>();
  private flying = new Map<number, Projectile>();
  private thrown = new Map<string, Thrown>();
  private mimics = new Map<number, Mimic>();
  private projectileId = 0;
  private dropId = 0;
  private nextWeaponDrop = 0;
  private mimicId = 0xf000;
  private nextMimicsAt: number = MIMIC.interval;
  private stats = new Map<string, { name: string; counts: Partial<Record<ChaosStat, number>> }>();

  constructor(private match: Match) {}

  start() {
    this.buildRoundPads();
    this.stats.clear();
  }

  resetRound() {
    this.held.clear();
    this.bombs.clear();
    this.flying.clear();
    this.thrown.clear();
    this.mimics.clear();
    this.nextMimicsAt = this.match.time + MIMIC.interval;
    this.buildRoundPads();
  }

  private buildRoundPads() {
    const { map, time } = this.match;
    if (this.match.practice) { this.pads = []; return; }
    if (this.match.gameMode === "last_stand") {
      this.pads = [];
      this.nextWeaponDrop = time + LAST_STAND_RULES.weaponFirstSec;
      return;
    }
    this.pads = buildPowerPads(map).map(pad => ({ ...pad, readyAt: time }));
    if (!this.match.hasMutator("weapon_rain")) return;
    const kinds = ["rocket", "blower", "hot_potato"] as const;
    let added = 0;
    for (const [x, , z] of map.dropPoints) {
      if (added === 4) break;
      if (this.pads.some(pad => Math.hypot(pad.pos[0] - x, pad.pos[2] - z) < 4)) continue;
      const y = chaosFloor(map, x, z, POWER_PAD_RADIUS);
      if (y === null) continue;
      this.pads.push({ id: this.pads.length + 1, pos: [x, y, z], weapon: kinds[added % kinds.length], respawnSec: 3, readyAt: time });
      added++;
    }
  }

  private dropWeaponCluster() {
    const match = this.match;
    const map = match.mechanics?.supportMap() ?? match.map;
    const anchors = [...map.dropPoints, ...map.coinSpawns];
    const start = Math.floor(match.rand() * anchors.length);
    const limit = Math.min(map.half - 2, match.zone ?? Infinity);
    const tide = match.mechanics?.snapshot().find(state => state.kind === 'survival' || state.kind === 'tide_submerge' && state.phase === 'active');
    let cluster: V3[] = [];
    for (let attempt = 0; attempt < anchors.length && cluster.length < 3; attempt++) {
      const [x, , z] = anchors[(start + attempt) % anchors.length];
      const angle = match.rand() * Math.PI * 2;
      const points: V3[] = [];
      for (let offset = 0; offset < 7 && points.length < 3; offset++) {
        const heading = angle + (offset - 1) * Math.PI / 3;
        const px = x + (offset ? Math.cos(heading) * 3 : 0);
        const pz = z + (offset ? Math.sin(heading) * 3 : 0);
        if (Math.max(Math.abs(px), Math.abs(pz)) + POWER_PAD_RADIUS > limit ||
            points.some(p => Math.hypot(p[0] - px, p[2] - pz) < POWER_PAD_RADIUS * 2)) continue;
        const y = chaosFloor(map, px, pz, POWER_PAD_RADIUS);
        if (y !== null && tide?.kind === 'survival' && (tide.hazard === 'snow'
          ? Math.hypot(px - tide.center[0], pz - tide.center[1]) + POWER_PAD_RADIUS > tide.radius
          : y + 1.55 < tide.height)) continue;
        if (y === null || (tide?.kind === 'tide_submerge' && y < tide.waterY) || points.some(p => Math.abs(p[1] - y) > 0.5)) continue;
        points.push([px, y, pz]);
      }
      if (points.length > cluster.length) cluster = points;
    }
    const weapons = ["rocket", "blower", "hot_potato"] as const;
    this.pads = cluster.map(pos => ({ id: ++this.dropId, pos,
      weapon: weapons[Math.floor(match.rand() * weapons.length)], respawnSec: Infinity, readyAt: match.time }));
  }

  count(player: Player, stat: ChaosStat) {
    let entry = this.stats.get(player.id);
    if (!entry) this.stats.set(player.id, entry = { name: player.name, counts: {} });
    entry.name = player.name;
    entry.counts[stat] = (entry.counts[stat] ?? 0) + 1;
  }

  awards(): FunAward[] {
    const awards: FunAward[] = [];
    for (const id of FUN_AWARD_IDS) {
      let best: FunAward | undefined;
      let bestPlayer = "";
      for (const [playerId, { name, counts }] of this.stats) {
        const count = counts[id] ?? 0;
        if (count > 0 && (!best || count > best.count || (count === best.count && playerId < bestPlayer))) {
          best = { id, count, playerName: this.match.players.get(playerId)?.name ?? name };
          bestPlayer = playerId;
        }
      }
      if (best) awards.push(best);
    }
    return awards.sort((a, b) => b.count - a.count).slice(0, 3);
  }

  weapon(p: Player) {
    const held = this.held.get(p.id);
    return held && { ...held };
  }
  bombTime(p: Player) {
    const bomb = this.bombs.get(p.id);
    return bomb ? round(Math.max(0, bomb.until - this.match.time)) : undefined;
  }
  practiceWeapon(p: Player, kind: PowerWeaponSnap["kind"]) {
    if (this.match.practice) this.held.set(p.id, {kind, ammo: POWER_WEAPONS[kind].ammo});
  }
  disarm(p: Player) { this.held.delete(p.id); }
  isCannonball(p: Player) { return this.thrown.has(p.id); }

  attack(p: Player): boolean {
    const m = this.match;
    const weapon = this.held.get(p.id);
    if (!weapon) return false;
    if (--weapon.ammo === 0) this.disarm(p);
    const pos = m.pos(p);
    const yaw = p.input.yaw;
    const aim = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    if (weapon.kind === "blower") {
      this.blow(p, pos, aim);
      return true;
    }
    const kind = weapon.kind;
    const speed = POWER_WEAPONS[kind].speed;
    const rawPitch = Math.max(-0.85, Math.min(1.25, p.input.pitch ?? 0));
    const jump = kind === "rocket" && (p.input.jump || p.edge.jump);
    if (kind === "rocket") {
      const pitch = jump ? 1.25 : rawPitch;
      const cp = Math.cos(pitch);
      aim.x = Math.sin(yaw) * cp;
      aim.y = -Math.sin(pitch);
      aim.z = Math.cos(yaw) * cp;
    } else if (kind === "hot_potato") {
      // Quỹ đạo ném xiên parabol chuẩn toán học: p(t) = p0 + v0*t + 0.5*g*t^2 (g = -22 m/s^2)
      const elev = Math.max(0.25, Math.min(0.95, 0.52 - rawPitch * 0.45));
      const ce = Math.cos(elev);
      aim.x = Math.sin(yaw) * ce;
      aim.y = Math.sin(elev);
      aim.z = Math.cos(yaw) * ce;
    }
    const start = { ...pos, y: pos.y + (jump ? 0.1 : 0.42) };
    const id = ++this.projectileId;
    this.flying.set(id, {
      id, kind, p: start, owner: p.id, v: { x: aim.x * speed, y: aim.y * speed, z: aim.z * speed },
      until: m.time + (kind === "rocket" ? POWER_WEAPONS.rocket.life : 2.6),
    });
    m.emit("power_fire", start, p.id, kind === "rocket" ? 1 : 0, undefined, undefined, yaw);
    return true;
  }

  private blow(owner: Player, origin: Vec3, forward: Vec3) {
    const m = this.match;
    const { range, coneCos, impulse, up } = POWER_WEAPONS.blower;
    const inCone = (p: Vec3) => {
      const delta = difference(p, origin);
      const len = Math.hypot(delta.x, delta.z);
      return len > 0.02 && len <= range && Math.abs(delta.y) <= 2.5 &&
        (delta.x * forward.x + delta.z * forward.z) / len >= coneCos &&
        m.projectileWallTime(origin, delta, 0, false) > 1;
    };
    for (const p of this.match.players.values()) {
      if (!m.allied(p, owner) && p.body && !m.isDead(p) && inCone(m.pos(p))) this.knock(p, forward, impulse, up, owner);
    }
    for (const chest of m.tr.list) {
      if (chest.state === "incoming") continue;
      const carrier = chest.carrier ? m.players.get(chest.carrier) : undefined;
      const pos = carrier?.body ? m.pos(carrier) : vec(chest.p);
      if (!inCone(pos)) continue;
      if (carrier) m.tr.drop(carrier, origin);
      chest.state = "ground";
      chest.flight = undefined;
      chest.vel = [forward.x * impulse, up, forward.z * impulse];
    }
    this.knock(owner, { x: -forward.x, z: -forward.z }, 2.8, 1.1);
    m.emit("blower", origin, owner.id, range, owner.id, undefined, Math.atan2(forward.x, forward.z));
  }

  private knock(p: Player, dir: { x: number; z: number }, speed: number, up: number, by?: Player) {
    if (!p.body) return;
    const body = p.body, mass = body.mass(), v = body.linvel();
    body.applyImpulse({ x: dir.x * speed * mass, y: (up + Math.max(0, -v.y)) * mass, z: dir.z * speed * mass }, true);
    p.launchUntil = this.match.time + 0.36;
    if (by && !this.match.allied(by, p)) p.lastHit = { id: by.id, t: this.match.time };
  }

  private explode(at: Vec3, kind: ProjectileSnap["kind"] | "mimic", ownerId?: string) {
    const m = this.match;
    const config = kind === "mimic" ? { radius: MIMIC.radius, impulse: 16, up: 7.5, daze: MIMIC.daze } : POWER_WEAPONS[kind];
    const owner = ownerId ? m.players.get(ownerId) : undefined;
    let victims = 0;
    for (const p of m.players.values()) {
      if (!p.body || m.isDead(p) || distance(m.pos(p), at) > config.radius) continue;
      const dir = horizontal(difference(m.pos(p), at));
      this.knock(p, dir, config.impulse, config.up, owner);
      if (kind === "hot_potato" || p.id !== ownerId) victims++;
      if (p.id !== ownerId) {
        if (owner?.team === p.team) this.count(owner, "friendlyHits");
        if (owner && kind === "rocket") this.count(owner, "rocketHits");
      }
      if (kind === "rocket" && p === owner) continue;
      if (kind === "rocket" && p.treasure != null) m.tr.drop(p, at);
      if (config.daze > 0) m.daze(p, owner, config.daze);
    }
    m.emit("explosion", at, undefined, config.radius, ownerId, undefined, undefined, kind !== "mimic" && victims >= 2);
  }

  private updateProjectiles(dt: number, live: Player[]) {
    const m = this.match;
    const SKIN_EPS = 0.004;
    for (const shot of this.flying.values()) {
      if (m.time >= shot.until) {
        this.flying.delete(shot.id);
        this.explode(shot.p, shot.kind, shot.owner);
        continue;
      }
      const shape = projectileShapes[shot.kind];
      if (shot.kind === "rocket") {
        const delta = { x: shot.v.x * dt, y: shot.v.y * dt, z: shot.v.z * dt };
        let fraction = m.projectileWallTime(shot.p, delta, shape.radius, true);
        for (const p of live) {
          if (p.id === shot.owner || !p.collider?.isEnabled()) continue;
          const hit = p.collider.castShape(zero, shape, shot.p, rotation, delta, 0, Math.min(fraction, 1), true);
          if (hit && hit.time_of_impact < fraction) fraction = hit.time_of_impact;
        }
        shot.p = advance(shot.p, delta, Math.min(1, fraction));
        if (fraction <= 1) {
          this.flying.delete(shot.id);
          this.explode(shot.p, "rocket", shot.owner);
        }
        continue;
      }

      // Lựu đạn (hot_potato): trọng lực liên tục + nảy theo pháp tuyến bề mặt (tường, vật thể, sàn) + lăn có ma sát
      shot.v.y -= 22 * dt;
      let rem = dt;
      for (let bounce = 0; bounce < 3 && rem > 1e-4; bounce++) {
        const delta = { x: shot.v.x * rem, y: shot.v.y * rem, z: shot.v.z * rem };
        const wall = m.projectileWallHit(shot.p, delta, shape.radius, true);
        let fraction = wall ? wall.t : Infinity;
        let target: Player | undefined;
        for (const p of live) {
          if (p.id === shot.owner || !p.collider?.isEnabled()) continue;
          const hit = p.collider.castShape(zero, shape, shot.p, rotation, delta, 0, Math.min(fraction, 1), true);
          if (hit && hit.time_of_impact < fraction) { fraction = hit.time_of_impact; target = p; }
        }
        if (fraction > 1) {
          shot.p = advance(shot.p, delta, 1);
          break;
        }
        shot.p = advance(shot.p, delta, fraction);
        if (target && !this.bombs.has(target.id)) {
          this.flying.delete(shot.id);
          this.bombs.set(target.id, {
            owner: shot.owner, until: m.time + POWER_WEAPONS.hot_potato.fuse,
            nextPass: m.time + POWER_WEAPONS.hot_potato.passCd, last: m.pos(target),
          });
          m.emit("bomb_pass", m.pos(target), target.id, undefined, shot.owner);
          break;
        }
        if (!wall) break;
        const n = wall.normal;
        // Đẩy ra ngoài bề mặt một khoảng SKIN_EPS để không bao giờ kẹt/dính vào tường hoặc prop
        shot.p = { x: shot.p.x + n.x * SKIN_EPS, y: shot.p.y + n.y * SKIN_EPS, z: shot.p.z + n.z * SKIN_EPS };
        const vn = shot.v.x * n.x + shot.v.y * n.y + shot.v.z * n.z;
        if (vn < 0) {
          const isFloor = n.y >= 0.5;
          const isWall = Math.abs(n.y) < 0.5;
          const speedInto = -vn;
          // Nảy lại theo pháp tuyến: tường nảy bật rõ (0.52), sàn nảy mềm (0.45) rồi lăn khi vận tốc nhỏ
          const restitution = isFloor ? (speedInto > 1.6 ? 0.45 : 0) : isWall ? 0.52 : 0.42;
          // Tách vận tốc tiếp tuyến để bảo toàn hướng trượt/rơi trên tường và ma sát lăn trên sàn
          const vtx = shot.v.x - vn * n.x;
          const vty = shot.v.y - vn * n.y;
          const vtz = shot.v.z - vn * n.z;
          const tangMul = isFloor
            ? (restitution === 0 ? Math.exp(-3.2 * rem) : 0.78)
            : isWall ? 0.86 : 0.9;
          shot.v = {
            x: vtx * tangMul + n.x * speedInto * restitution,
            y: vty * tangMul + n.y * speedInto * restitution,
            z: vtz * tangMul + n.z * speedInto * restitution,
          };
          if (isFloor && restitution === 0 && Math.hypot(shot.v.x, shot.v.z) < 0.12) {
            shot.v.x = 0;
            shot.v.z = 0;
          }
        }
        rem *= (1 - fraction);
      }
    }
  }

  passBomb(from: Player, to: Player) {
    const m = this.match;
    const bomb = this.bombs.get(from.id);
    if (!bomb || m.time < bomb.nextPass || m.time >= bomb.until || !to.body || m.isDead(to) || this.bombs.has(to.id)) return false;
    const toPos = m.pos(to), origin = m.pos(from);
    if (m.projectileWallTime(origin, difference(toPos, origin), 0, false) <= 1) return false;
    this.bombs.delete(from.id);
    bomb.nextPass = m.time + POWER_WEAPONS.hot_potato.passCd;
    bomb.last = toPos;
    this.bombs.set(to.id, bomb);
    this.count(from, "bombsPassed");
    m.emit("bomb_pass", toPos, to.id, undefined, from.id);
    return true;
  }

  launchPlayer(owner: Player, player: Player) {
    const m = this.match;
    if (!player.body || (owner.team !== player.team && !m.isDazed(player))) return false;
    const yaw = owner.input.yaw;
    player.body.setLinvel({ x: Math.sin(yaw) * BOWLING.speed, y: BOWLING.up, z: Math.cos(yaw) * BOWLING.speed }, true);
    this.thrown.set(player.id, { owner: owner.id, last: m.pos(player), until: m.time + 2, hit: new Set(), lastHitAt: -Infinity, highlighted: false });
    return true;
  }

  private updateBowling(live: Player[]) {
    const m = this.match;
    for (const [id, shot] of this.thrown) {
      const from = m.players.get(shot.owner), player = m.players.get(id);
      if (!from || !player?.body || m.isDead(player) || m.time >= shot.until) { this.thrown.delete(id); continue; }
      const pos = m.pos(player);
      const delta = difference(pos, shot.last);
      const heading = horizontal(Math.hypot(delta.x, delta.z) > 0.001 ? delta : player.body.linvel());
      const horizontalStep = delta.x ** 2 + delta.z ** 2;
      for (const other of live) {
        if (other === player || m.allied(other, from) || shot.hit.has(other.id)) continue;
        const at = m.pos(other);
        const offset = difference(at, shot.last);
        const t = horizontalStep > 0 ? Math.max(0, Math.min(1, (offset.x * delta.x + offset.z * delta.z) / horizontalStep)) : 1;
        const impact = advance(shot.last, delta, t);
        const to = difference(at, impact);
        const vertical = Math.max(0, Math.abs(to.y) - other.colliderScale * 0.45);
        if (Math.hypot(to.x, vertical, to.z) > BOWLING.radius || m.projectileWallTime(impact, to, 0, false) <= 1) continue;
        shot.hit.add(other.id);
        this.count(from, "bowlingHits");
        this.knock(other, heading, 12, 4.8, from);
        m.daze(other, from, BOWLING.daze);
        const strike = !shot.highlighted && m.time - shot.lastHitAt <= 0.15;
        shot.lastHitAt = m.time;
        if (strike) shot.highlighted = true;
        m.emit("bowling", at, other.id, undefined, from.id, undefined, Math.atan2(heading.x, heading.z), strike);
      }
      shot.last = pos;
      if (player.body.linvel().y <= 0.1 && m.grounded(player)) this.thrown.delete(id);
    }
  }

  private spawnMimics() {
    const m = this.match;
    // Không spam: tối đa 1 Rương Mimic đang tồn tại trên sân, thả rơi ngẫu nhiên từ trên cao như rương thật
    if (this.mimics.size >= 1) return;
    const locations = [...m.map.dropPoints, ...m.map.coinSpawns];
    const start = Math.floor(m.rand() * locations.length);
    for (let i = 0; i < locations.length; i++) {
      const [x, , z] = locations[(i + start) % locations.length];
      if (this.pads.some(p => Math.hypot(p.pos[0] - x, p.pos[2] - z) < 2.5) ||
          m.tr.list.some(t => Math.hypot(t.p[0] - x, t.p[2] - z) < 3.5)) continue;
      const floor = chaosFloor(m.map, x, z, 0.65);
      if (floor === null) continue;
      const id = this.mimicId++;
      this.mimics.set(id, { id, p: [x, floor + 11, z], state: "idle", until: m.time + MIMIC.interval, yaw: 0, floor, biteCd: new Map() });
      return;
    }
  }

  private biteByMimic(chest: Mimic, victim: Player) {
    const m = this.match;
    if (!victim.body || m.isDead(victim) || m.time < (chest.biteCd.get(victim.id) ?? 0)) return false;
    chest.biteCd.set(victim.id, m.time + MIMIC.biteCd);
    const vPos = m.pos(victim);
    const dir = horizontal(difference(vPos, vec(chest.p)));
    this.knock(victim, dir, 9.5, 4.2);
    if (victim.treasure != null) m.tr.drop(victim, vec(chest.p));
    m.daze(victim, undefined, MIMIC.biteDaze);
    m.emit("hit", vPos, victim.id, 650);
    return true;
  }

  private updateMimics(dt: number, live: Player[]) {
    const m = this.match;
    for (const chest of this.mimics.values()) {
      if (m.time >= chest.until) {
        this.mimics.delete(chest.id);
        if (chest.state === "arming") this.explode(vec(chest.p), "mimic");
        else if (chest.state === "fleeing") m.emit("mimic_pop", chest.p, undefined, 2);
        continue;
      }
      if (chest.state === "idle") {
        // Rơi dù êm từ trên cao xuống sàn giống rương kho báu thật
        if (chest.p[1] > chest.floor + 0.42) {
          chest.p[1] = Math.max(chest.floor + 0.4, chest.p[1] - 4.2 * dt);
          continue;
        }
        const trigger = live.find(p => {
          if (p.treasure != null || p.grabbedBy || m.isDazed(p)) return false;
          const at = m.pos(p);
          return Math.hypot(at.x - chest.p[0], at.z - chest.p[2]) < 1.4 && Math.abs(at.y - chest.p[1]) < 1.6;
        });
        if (!trigger) continue;
        const flee = m.rand() >= 0.5;
        const pos = m.pos(trigger);
        chest.state = flee ? "fleeing" : "arming";
        chest.until = m.time + (flee ? MIMIC.flee : MIMIC.fuse);
        chest.yaw = Math.atan2(pos.x - chest.p[0], pos.z - chest.p[2]);
        this.count(trigger, "mimicsOpened");
        m.emit("mimic_pop", chest.p, trigger.id, flee ? 1 : 0);
        // Cắn ngay người chơi vừa mở rương giả
        this.biteByMimic(chest, trigger);
      }
      if (chest.state === "fleeing") {
        // Đuổi theo người chơi gần nhất trong tầm để cắn; nếu không có mục tiêu thì chạy loanh quanh
        let prey: Player | undefined;
        let bestD: number = MIMIC.chaseRange;
        for (const p of live) {
          if (m.isDazed(p) || m.time < (chest.biteCd.get(p.id) ?? 0)) continue;
          const at = m.pos(p);
          if (Math.abs(at.y - chest.p[1]) > 2.2) continue;
          const d = Math.hypot(at.x - chest.p[0], at.z - chest.p[2]);
          if (d < bestD) { bestD = d; prey = p; }
        }
        if (prey) {
          const at = m.pos(prey);
          chest.yaw = Math.atan2(at.x - chest.p[0], at.z - chest.p[2]);
        }
        for (const turn of [0, Math.PI / 3, -Math.PI / 3, Math.PI / 2, -Math.PI / 2, Math.PI]) {
          const yaw = chest.yaw + turn;
          const x = chest.p[0] + Math.sin(yaw) * 5.8 * dt, z = chest.p[2] + Math.cos(yaw) * 5.8 * dt;
          const floor = chaosFloor(m.map, x, z, 0.48);
          if (floor === null || Math.abs(floor - chest.floor) > 0.55) continue;
          chest.floor = floor; chest.yaw = yaw;
          chest.p = [x, floor + 0.4 + Math.abs(Math.sin((MIMIC.flee - chest.until + m.time) * 8)) * 0.27, z];
          break;
        }
        for (const p of live) {
          const at = m.pos(p);
          if (Math.hypot(at.x - chest.p[0], at.z - chest.p[2]) < MIMIC.biteRadius && Math.abs(at.y - chest.p[1]) < 1.6) {
            this.biteByMimic(chest, p);
          }
        }
      }
    }
    if (!m.practice && m.time >= this.nextMimicsAt) {
      this.nextMimicsAt = m.time + MIMIC.interval;
      this.spawnMimics();
    }
  }

  update(dt: number) {
    const m = this.match;
    if (m.gameMode === "last_stand" && m.time >= this.nextWeaponDrop) {
      this.nextWeaponDrop = m.time + LAST_STAND_RULES.weaponIntervalSec;
      this.dropWeaponCluster();
    }
    const live = [...m.players.values()].filter(p => p.body && !m.isDead(p));
    for (const id of this.held.keys()) {
      const p = m.players.get(id);
      if (!p || m.isDead(p) || m.isDazed(p) || p.treasure != null) this.held.delete(id);
    }
    for (const pad of this.pads) {
      if (m.time < pad.readyAt) continue;
      const [x, y, z] = pad.pos;
      const p = live.find(p => {
        if (p.grabbedBy || p.treasure != null || m.isDazed(p) || this.held.has(p.id)) return false;
        const at = m.pos(p);
        return Math.hypot(at.x - x, at.z - z) < POWER_PAD_RADIUS && Math.abs(at.y - y - 0.9 * p.colliderScale) < 1.1;
      });
      if (!p) continue;
      m.dropFoam(p);
      this.held.set(p.id, { kind: pad.weapon, ammo: POWER_WEAPONS[pad.weapon].ammo });
      pad.readyAt = m.time + pad.respawnSec;
      m.emit("pickup", m.pos(p), p.id, 1);
    }
    this.updateProjectiles(dt, live);
    this.updateBowling(live);
    for (const [id, bomb] of [...this.bombs]) {
      const p = m.players.get(id);
      if (p?.body && !m.isDead(p)) bomb.last = m.pos(p);
      if (m.time >= bomb.until || !p || m.isDead(p)) {
        this.bombs.delete(id);
        this.explode(bomb.last, "hot_potato", bomb.owner);
        continue;
      }
      if (m.time < bomb.nextPass) continue;
      for (const to of live) {
        if (to !== p && distance(bomb.last, m.pos(to)) < 1.18 && this.passBomb(p, to)) break;
      }
    }
    this.updateMimics(dt, live);
  }

  padSnapshot(): PowerPadSnap[] {
    return this.pads.filter(pad => Number.isFinite(pad.readyAt)).map(pad =>
      ({ id: pad.id, p: pad.pos, kind: pad.weapon, readyIn: round(Math.max(0, pad.readyAt - this.match.time)) }));
  }
  projectileSnapshot(): ProjectileSnap[] {
    return [...this.flying.values()].map(shot => ({ id: shot.id, kind: shot.kind, p: tuple(shot.p).map(round) as V3, v: tuple(shot.v).map(round) as V3 }));
  }
  mimicSnapshot(): TreasureSnap[] {
    return [...this.mimics.values()].map(t => ({
      id: t.id, p: t.p.map(round) as V3, state: "ground", carrier: null, sellTeam: -1, sellProgress: 0, value: 1,
      landAt: 0, stolenFrom: -1, kind: "normal", isMimic: true, mimicState: t.state, mimicYaw: round(t.yaw),
    }));
  }
}
