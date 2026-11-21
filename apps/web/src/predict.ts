// Client prediction cho nhân vật của mình: chạy bộ mô phỏng nhẹ (shared/sim.ts) ngay khi bấm phím,
// rồi so với server: lệch nhỏ thì kéo dần về, lệch lớn (> 2.5m) thì nhảy thẳng về vị trí server.
// Khi bị choáng / bị tóm / đã chết → tắt dự đoán, dùng vị trí server (vì va chạm giữa người chơi do server quyết).
import { MAPS, PHYS, predictStep, resolveStats, type AnimalId, type InputState, type MapId, type Modifier, type PlayerSnap, type PredState, type Snapshot } from "@bb/shared";

interface Hist { t: number; x: number; y: number; z: number }

export class Predictor {
  enabled = typeof localStorage === "undefined" || localStorage.getItem("bb.predict") !== "0";
  active = false;
  state: PredState | null = null;
  private hist: Hist[] = [];
  private sentAt = new Map<number, number>();
  private acc = 0;
  private prevJump = false;
  rtt = 0;
  lastError = 0;
  /** độ lệch hiển thị, giảm dần về 0 để không thấy giật khi sửa */
  offset = { x: 0, y: 0, z: 0 };
  teamMods: Modifier[] = [];
  mapMods: Modifier[] = [];
  lowGrav = false;
  mapId: MapId = "harbor_sunset";
  animal: AnimalId = "bear";
  carry = 0;
  scale = 1;
  collapsed = false;
  others: [number, number, number][] = [];

  reset() {
    this.active = false;
    this.state = null;
    this.hist = [];
    this.sentAt.clear();
    this.teamMods = [];
    this.mapMods = [];
    this.lowGrav = false;
    this.offset = { x: 0, y: 0, z: 0 };
  }

  markSent(seq: number) {
    this.sentAt.set(seq, performance.now());
    if (this.sentAt.size > 200) this.sentAt.delete(this.sentAt.keys().next().value!);
  }

  /** chạy mô phỏng với input hiện tại, bước cố định 1/60s */
  step(dt: number, inp: InputState) {
    if (!this.active || !this.state) return;
    const team = resolveStats(this.teamMods);
    const map = resolveStats(this.mapMods);
    const boxes = MAPS[this.mapId].boxes.filter((b) => !(this.collapsed && (b.kind === "platform" || b.kind === "bridge")));
    this.acc += dt;
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      predictStep(this.state, 1 / 60, inp, this.prevJump, {
        animal: this.animal, stats: team, carry: this.carry, scale: this.scale, slippery: !!map.slippery, boxes, others: this.others,
        gravity: PHYS.gravity * map.gravityMul * (this.lowGrav ? 0.5 : 1),
      });
      this.prevJump = inp.jump;
    }
    const now = performance.now();
    this.hist.push({ t: now, x: this.state.x, y: this.state.y, z: this.state.z });
    while (this.hist.length && now - this.hist[0].t > 1500) this.hist.shift();
    const k = Math.min(1, dt * 10);
    this.offset.x -= this.offset.x * k;
    this.offset.y -= this.offset.y * k;
    this.offset.z -= this.offset.z * k;
  }

  private histAt(t: number): Hist | null {
    const h = this.hist;
    if (!h.length) return null;
    for (let i = h.length - 1; i > 0; i--) {
      if (h[i - 1].t <= t && t <= h[i].t) {
        const a = h[i - 1], b = h[i], k = (t - a.t) / Math.max(1, b.t - a.t);
        return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
      }
    }
    return t < h[0].t ? h[0] : h[h.length - 1];
  }

  onSnapshot(s: Snapshot, myId: string) {
    const me = s.players.find((p) => p.id === myId);
    if (!me) return;
    this.carry = me.carry;
    this.scale = me.scale;
    this.collapsed = s.collapsed;
    this.others = s.players.filter((p) => p.id !== myId && !p.dead).map((p) => p.p);
    const sent = this.sentAt.get(s.ackSeq);
    if (sent) this.rtt = this.rtt ? this.rtt * 0.9 + (performance.now() - sent) * 0.1 : performance.now() - sent;
    const grabbed = s.players.some((p) => p.grabbing === myId);
    const canPredict = this.enabled && !me.dazed && !me.dead && !grabbed;
    if (!canPredict) {
      this.active = false;
      this.state = null;
      return;
    }
    if (!this.active || !this.state) return this.snapTo(me);
    // So với trạng thái dự đoán ở thời điểm (now − RTT): server đã xử lý input đến đó
    const h = this.histAt(performance.now() - this.rtt);
    if (!h) return;
    const ex = me.p[0] - h.x, ey = me.p[1] - h.y, ez = me.p[2] - h.z;
    const err = Math.hypot(ex, ey, ez);
    this.lastError = err;
    if (err > 2.5) return this.snapTo(me);
    const k = 0.25;
    const st = this.state;
    st.x += ex * k; st.y += ey * k; st.z += ez * k;
    for (const e of this.hist) { e.x += ex * k; e.y += ey * k; e.z += ez * k; }
    this.offset.x -= ex * k; this.offset.y -= ey * k; this.offset.z -= ez * k;
  }

  private snapTo(me: PlayerSnap) {
    this.state = { x: me.p[0], y: me.p[1], z: me.p[2], vx: 0, vy: 0, vz: 0, grounded: false, jumps: 0 };
    this.hist = [];
    this.offset = { x: 0, y: 0, z: 0 };
    this.active = true;
  }

  /** vị trí hiển thị (đã làm mượt) */
  renderPos(): [number, number, number] | null {
    if (!this.active || !this.state) return null;
    return [this.state.x + this.offset.x, this.state.y + this.offset.y, this.state.z + this.offset.z];
  }
}
