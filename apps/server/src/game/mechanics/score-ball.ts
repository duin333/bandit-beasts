import RAPIER from '@dimforge/rapier3d-compat';
import { PHYS, zoneEffect, type ArenaMechanicDef, type MechanicSnapshot } from '@bb/shared';
import type { Match, Player } from '../match.js';
import { rayVsExpandedAABB } from '../swept-sphere.js';

type Def = Extract<ArenaMechanicDef, { kind: 'score_ball' }>;
type State = Extract<MechanicSnapshot, { kind: 'score_ball' }>;
type Point = [number, number, number];
const point = (v: RAPIER.Vector): Point => [v.x, v.y, v.z];

export class ScoreBall {
  readonly body: RAPIER.RigidBody;
  private readonly collider: RAPIER.Collider;
  private carrier: string | null = null;
  private carrierWasBot = false;
  private previous: RAPIER.Vector;
  private respawnAt = 0;
  private cycle = 0;
  private hitAt = 0;

  constructor(private readonly match: Match, readonly def: Def) {
    const [x, y, z] = def.spawn;
    this.body = match.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setCcdEnabled(true).setLinearDamping(0.15));
    this.collider = match.world.createCollider(RAPIER.ColliderDesc.ball(def.radius).setRestitution(0.45).setFriction(0.6), this.body);
    this.previous = this.body.translation();
  }

  reset() {
    const [x, y, z] = this.def.spawn;
    this.carrier = null;
    this.respawnAt = this.hitAt = 0;
    this.body.setTranslation({ x, y, z }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setEnabled(true);
    this.previous = this.body.translation();
  }

  private canCarry(p: Player) {
    return p.body?.isEnabled() && !this.match.isDead(p) && !this.match.isDazed(p) && !p.grabbedBy && !p.grabTarget && p.treasure == null;
  }

  private aim(p: Player) {
    const yaw = Number.isFinite(p.input.yaw) ? p.input.yaw : 0;
    const pitch = Number.isFinite(p.input.pitch) ? Math.max(-1, Math.min(1, p.input.pitch!)) : 0;
    return { x: Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
  }

  private clearPath(p: Player, target: RAPIER.Vector) {
    const pos = this.match.pos(p);
    const delta = { x: target.x - pos.x, y: target.y - pos.y, z: target.z - pos.z };
    return !this.match.world.castRay(new RAPIER.Ray(pos, delta), 1, true, undefined, undefined, this.collider, p.body);
  }

  handleInput(p: Player) {
    if (this.respawnAt) return false;
    if (this.carrier === p.id) {
      if (!this.canCarry(p) || (p.bot && !this.carrierWasBot)) { this.release(); return false; }
      if (p.edge.punch && p.punchCd <= 0) {
        p.punchCd = 0.33;
        this.release(p, 20);
      } else if (!p.input.grab) this.release(p, 15);
      p.edge.grab = p.edge.punch = false;
      return true;
    }
    if (this.carrier || !this.canCarry(p)) return false;
    const pos = this.match.pos(p), ball = this.body.translation(), aim = this.aim(p);
    const dx = ball.x - pos.x, dy = ball.y - pos.y, dz = ball.z - pos.z;
    if (!(p.edge.grab || p.edge.punch || p.edge.dive) || Math.hypot(dx, dy, dz) > 1.9 + this.def.radius ||
        aim.x * dx + aim.z * dz < 0 || !this.clearPath(p, ball)) return false;
    if (p.edge.grab) {
      this.carrier = p.id;
      this.carrierWasBot = p.bot;
      this.body.setEnabled(false);
      p.edge.grab = p.edge.punch = false;
    } else if (this.match.time >= this.hitAt && p.punchCd <= 0) {
      this.hitAt = this.match.time + 0.15;
      p.punchCd = 0.33;
      this.body.setLinvel({ x: aim.x * 19, y: Math.max(2.5, aim.y * 19), z: aim.z * 19 }, true);
      p.edge.punch = p.edge.dive = false;
    }
    return true;
  }

  isCarriedBy(p: Player) { return this.carrier === p.id; }

  dropInPlace(p: Player) {
    if (this.carrier !== p.id) return false;
    const pos = this.match.pos(p);
    this.carrier = null;
    this.body.setTranslation({ x: pos.x, y: pos.y + 0.35, z: pos.z }, true);
    this.body.setEnabled(true);
    this.body.setLinvel({ x: 0, y: 1.2, z: 0 }, true);
    this.previous = this.body.translation();
    return true;
  }

  private release(p?: Player, speed = 0) {
    this.carrier = null;
    this.body.setEnabled(true);
    const aim = p ? this.aim(p) : { x: 0, y: 0, z: 0 };
    this.body.setLinvel({ x: aim.x * speed, y: speed ? aim.y * speed + 2 : 0, z: aim.z * speed }, true);
  }

  beforePhysics(dt: number) {
    if (this.respawnAt) {
      if (this.match.time >= this.respawnAt) this.reset();
      return;
    }
    if (this.carrier) {
      const p = this.match.players.get(this.carrier);
      if (!p || (p.bot && !this.carrierWasBot) || !this.canCarry(p)) this.release();
      else {
        const pos = this.match.pos(p), aim = this.aim(p);
        const target = { x: pos.x + aim.x * (0.85 + this.def.radius), y: pos.y + 0.25, z: pos.z + aim.z * (0.85 + this.def.radius) };
        if (this.clearPath(p, target)) this.body.setTranslation(target, true);
        else this.release();
      }
    }
    const p = this.body.translation();
    if (!this.carrier && p.y < PHYS.ringOutY) { this.reset(); return; }
    const zone = zoneEffect(this.match.map.zones, p.x, p.y - this.def.radius, p.z);
    if (zone && !this.carrier) {
      const v = this.body.linvel(), gain = Math.min(1, dt * 5);
      this.body.setLinvel({ x: v.x + (zone.px - v.x) * (zone.px ? gain : 0), y: v.y, z: v.z + (zone.pz - v.z) * (zone.pz ? gain : 0) }, true);
    }
  }

  afterPhysics(round: number) {
    if (this.respawnAt) return;
    const p = this.body.translation();
    const from = this.carrier ? p : this.previous;
    const delta = { x: p.x - from.x, y: p.y - from.y, z: p.z - from.z };
    let best = Infinity;
    let team: number | undefined;
    for (const goal of this.def.goals) {
      const hit = rayVsExpandedAABB(from, delta, { x: goal.pos[0], y: goal.pos[1], z: goal.pos[2] },
        { x: goal.size[0] / 2, y: goal.size[1] / 2, z: goal.size[2] / 2 }, this.def.radius);
      if (hit !== null && hit < best) { best = hit; team = goal.team; }
    }
    this.previous = p;
    if (team !== undefined && this.match.onObjectiveEvent({ kind: 'goal', id: this.def.id + ':' + this.cycle, round, team, points: this.def.points })) {
      this.cycle++;
      this.carrier = null;
      this.respawnAt = this.match.time + 2;
      this.body.setEnabled(false);
    }
  }

  snapshot(round: number, tick: number): State {
    return { id: this.def.id, kind: 'score_ball', round, tick, phase: this.respawnAt ? 'idle' : 'active',
      phaseLeft: this.respawnAt ? Math.max(0, this.respawnAt - this.match.time) : 0,
      p: point(this.body.translation()), v: point(this.body.linvel()), carrier: this.carrier };
  }
}
