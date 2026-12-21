// Client prediction cho nhân vật của mình: chạy bộ mô phỏng nhẹ (shared/sim.ts) ngay khi bấm phím,
// rồi so với server: lệch nhỏ thì kéo dần về, lệch lớn (> 2.5m) thì nhảy thẳng về vị trí server.
// Khi bị choáng / bị tóm / đã chết → tắt dự đoán, dùng vị trí server (vì va chạm giữa người chơi do server quyết).
import { BOMB_SPEED_MUL, MAPS, OBJECTIVE, PHYS, TICK_HZ, arenaSupport, boatOffset, dynamicBoxes, moverPos, predictStep, resolveStats, type AnimalId, type BoxDef, type InputState, type MapId, type MechanicSnapshot, type Modifier, type PlayerSnap, type PredState, type Snapshot } from "@bb/shared";

export class Predictor {
  enabled = typeof localStorage === "undefined" || localStorage.getItem("bb.predict") !== "0";
  active = false;
  state: PredState | null = null;
  private sentAt = new Map<number, number>();
  private acc = 0;
  private prevJump = false;
  rtt = 0;
  lastError = 0;
  /** độ lệch hiển thị, giảm dần về 0 để không thấy giật khi sửa */
  offset = { x: 0, y: 0, z: 0 };
  private prev = { x: 0, y: 0, z: 0 };
  teamMods: Modifier[] = [];
  mapMods: Modifier[] = [];
  lowGrav = false;
  iceFloor = false;
  turboRush = false;
  private modeGravity = 1;
  private modeSpeed = 1;
  private modeSlippery = false;
  mapId: MapId = "harbor_sunset";
  animal: AnimalId = "bear";
  carry = 0;
  scale = 1;
  collapsed = false;
  burden: boolean | "heavy" = false; // đang ôm Kho Báu: chậm −25%, nhảy −30%, không chạy nhanh
  others: [number, number, number][] = [];
  leverMask = 0;
  /** ước lượng giờ trận của server: mốc snapshot gần nhất + thời gian trôi + nửa RTT */
  private arenaStates: readonly MechanicSnapshot[] = [];
  private arena: ReturnType<typeof arenaSupport> | undefined;
  private boatDrift = false;
  private arenaRound: number | undefined;
  private t0 = 0;
  private t0wall = 0;
  matchTime() { return this.t0 + (performance.now() - this.t0wall) / 1000 + this.rtt / 2000; }

  /** Quay lại từ tab ẩn: bỏ trạng thái dự đoán cũ, snapshot kế tiếp sẽ đặt lại (giữ lõi/sự kiện đang có) */
  resync() { this.active = false; this.state = null; this.hs = []; this.sentAt.clear(); this.acc = 0; this.prevJump = false; this.offset = { x: 0, y: 0, z: 0 }; }

  reset() {
    this.resync();
    this.arenaRound = undefined;
    this.sbCache = null;
    this.active = false;
    this.state = null;
    this.hs = [];
    this.sentAt.clear();
    this.teamMods = [];
    this.mapMods = [];
    this.lowGrav = false;
    this.iceFloor = false;
    this.turboRush = false;
    this.modeGravity = 1;
    this.modeSpeed = 1;
    this.modeSlippery = false;
    this.arenaStates = [];
    this.arena = undefined;
    this.offset = { x: 0, y: 0, z: 0 };
  }

  markSent(seq: number) {
    this.sentAt.set(seq, performance.now());
    if (this.sentAt.size > 200) this.sentAt.delete(this.sentAt.keys().next().value!);
  }

  seq = 0;
  /** lịch sử các bước đã mô phỏng (chưa được server xác nhận): input + trạng thái SAU bước đó */
  private hs: { seq: number; inp: InputState; st: PredState | null; pj: boolean }[] = [];

  /** Một bước mô phỏng 1/60s (dùng chung cho dự đoán thường và phát lại sau khi đối chiếu server) */
  private runStep(st: PredState, inp: InputState, pj: boolean, mt: number): boolean {
    const team = resolveStats(this.teamMods);
    const map = resolveStats(this.mapMods);
    const md = MAPS[this.mapId];
    const staticBoxes = this.staticBoxes(md);
    const extra = md.movers.length || md.levers.length ? dynamicBoxes(md, mt + 1 / 60, this.leverMask) : undefined;
    const ride = md.movers.map((m, i) => {
      const mechanic = md.mechanics?.find(d => d.kind === "floating_boats" && d.moverIndices.includes(i));
      const state = this.arenaStates.find(s => s.id === mechanic?.id);
      if (mechanic?.kind !== "floating_boats" || state?.kind !== "floating_boats") {
        return { p0: moverPos(m, mt), p1: moverPos(m, mt + 1 / TICK_HZ), size: m.size };
      }
      const tick = Math.max(0, state.tick + Math.min(6, (mt - this.t0) * TICK_HZ));
      const drift = this.boatDrift ? mechanic.driftOutPerSec : 0;
      const p0 = boatOffset(moverPos(m, tick / TICK_HZ), tick, mechanic.bobAmp, drift);
      const p1 = boatOffset(moverPos(m, (tick + 1) / TICK_HZ), tick + 1, mechanic.bobAmp, drift);
      extra![i].pos = p1;
      return { p0, p1, size: m.size };
    });
    const pressed = inp.jump || !!inp.jp; // jp = cú nhấn ngắn bị nhả trước lúc gửi
    if (!st.hang) st.stam = this.stamSnap; // thể lực: lấy từ snapshot, chỉ tự trừ khi đang treo
    const speedMul = this.modeSpeed * (this.turboRush ? 1.65 : 1) * (this.bombBoost ? BOMB_SPEED_MUL : 1);
    const effTeam = speedMul === 1 ? team : { ...team, speedMul: team.speedMul * speedMul };
    predictStep(st, 1 / 60, { mx: inp.mx, mz: inp.mz, run: inp.run, jump: pressed, grab: inp.grab, yaw: inp.yaw }, pj, {
      animal: this.animal, stats: effTeam, carry: this.carry, scale: this.scale, burden: this.burden, grabbing: this.grabbingNow, slippery: !!map.slippery || this.iceFloor || this.modeSlippery, boxes: staticBoxes, extra, others: this.others,
      traction: this.arena?.traction({ x: st.x, y: st.y - 0.95 * this.scale, z: st.z }),
      gravity: PHYS.gravity * map.gravityMul * (md.gravityMul ?? 1) * (this.lowGrav ? 0.45 : 1) * this.modeGravity, zones: md.zones, ride,
    });
    return pressed;
  }
  private stamSnap: number | undefined; private grabbingNow = false; private bombBoost = false;
  private sbCache: { key: string; boxes: BoxDef[] } | null = null;
  private staticBoxes(md: (typeof MAPS)[MapId]): BoxDef[] {
    const key = this.mapId + (this.collapsed ? "c" : "") + this.arenaStates.map(s => s.kind === "break_floor" ? s.brokenMask : "").join("|");
    if (this.sbCache?.key !== key) this.sbCache = { key, boxes: (this.arena?.boxes ?? md.boxes).filter((b) => !b.ghost && !(this.collapsed && (b.kind === "platform" || b.kind === "bridge"))) };
    return this.sbCache.boxes;
  }

  /**
   * Cộng thời gian; mỗi 1/60s đọc input bằng `read()`, gắn seq, mô phỏng và trả về danh sách bước để gửi lên server
   * (kể cả khi đang không dự đoán: server vẫn cần chuỗi input liên tục theo tick).
   */
  step(dt: number, read: () => InputState): InputState[] {
    const out: InputState[] = [];
    this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      const inp = read();
      inp.seq = ++this.seq;
      this.markSent(inp.seq);
      out.push(inp);
      if (this.active && this.state) {
        this.prev.x = this.state.x; this.prev.y = this.state.y; this.prev.z = this.state.z;
        this.prevJump = this.runStep(this.state, inp, this.prevJump, this.matchTime());
        this.hs.push({ seq: inp.seq, inp, st: { ...this.state }, pj: this.prevJump });
      } else this.hs.push({ seq: inp.seq, inp, st: null, pj: false }); // chưa dự đoán: vẫn nhớ input để phát lại khi bắt đầu
      if (this.hs.length > 240) this.hs.shift();
    }
    const k = 1 - Math.exp(-dt * 18);
    this.offset.x -= this.offset.x * k;
    this.offset.y -= this.offset.y * k;
    this.offset.z -= this.offset.z * k;
    if (Math.abs(this.offset.x) < 1e-3) this.offset.x = 0;
    if (Math.abs(this.offset.y) < 1e-3) this.offset.y = 0;
    if (Math.abs(this.offset.z) < 1e-3) this.offset.z = 0;
    return out;
  }

  onSnapshot(s: Snapshot, myId: string) {
    const round = s.modeState?.round ?? s.mechanics?.[0]?.round;
    if (round !== undefined) {
      if (this.arenaRound !== undefined && round < this.arenaRound) return;
      if (round !== this.arenaRound) { this.resync(); this.sbCache = null; }
      this.arenaRound = round;
    }
    const me = s.players.find((p) => p.id === myId);
    if (!me) { this.resync(); return; }
    this.carry = me.carry;
    this.bombBoost = me.bombT !== undefined;
    this.stamSnap = me.stam; this.grabbingNow = !!me.grabbing;
    this.scale = me.scale;
    // Match's mode multipliers are separate from legacy events and stack with them.
    const mutators = s.modeState?.mutators ?? [];
    this.modeGravity = mutators.includes('low_gravity') ? 0.55 : 1;
    this.modeSpeed = mutators.includes('turbo_speed') ? 1.3 : 1;
    this.modeSlippery = mutators.includes('slippery_floor');
    this.collapsed = s.collapsed;
    this.arenaStates = s.mechanics ?? [];
    this.arena = this.arenaStates.length ? arenaSupport(MAPS[this.mapId], this.arenaStates) : undefined;
    this.boatDrift = s.modeState?.mode === "last_stand";
    this.t0 = s.time; this.t0wall = performance.now();
    this.burden = false;
    if (me.treasure) { // rương nặng + không có đồng đội ≤ heavyHelpRange → chậm thêm (suy từ snapshot, khớp server)
      const tr = s.treasures?.find((t) => t.carrier === myId);
      this.burden = true;
      if (tr?.kind === "heavy") {
        const r2 = OBJECTIVE.heavyHelpRange ** 2;
        const helped = s.players.some((o) => o.id !== myId && o.team === me.team && !o.dead && !o.dazed && (o.p[0] - me.p[0]) ** 2 + (o.p[2] - me.p[2]) ** 2 < r2);
        if (!helped) this.burden = "heavy";
      }
    }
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
    if (!this.active || !this.state) return this.snapTo(me, s.ackSeq);
    // Đối chiếu theo seq: server đã xử lý input đến `ackSeq` → so với trạng thái ta dự đoán SAU bước đó
    const idx = this.hs.findIndex((h) => h.seq === s.ackSeq);
    if (idx < 0) {
      // Gói ack cũ hơn hoặc mới hơn cửa sổ lịch sử (jitter mạng): bỏ qua thay vì hard-snap giật lùi!
      if (this.hs.length && (s.ackSeq < this.hs[0].seq || s.ackSeq > this.hs[this.hs.length - 1].seq)) return;
      return this.snapTo(me, s.ackSeq);
    }
    const ref = this.hs[idx].st;
    if (!ref) return this.snapTo(me, s.ackSeq);
    const err = Math.hypot(me.p[0] - ref.x, me.p[1] - ref.y, me.p[2] - ref.z);
    this.lastError = err;
    if (err > 2.8) return this.snapTo(me, s.ackSeq);
    this.hs = this.hs.slice(idx);
    // Trong 2s đầu mới vào trận (RTT & ackSeq đang ổn định) tăng deadzone tránh giật spawn
    const deadzone = s.time < 2.0 ? 0.45 : this.state.grounded ? 0.22 : 0.14;
    if (err < deadzone) return; // vùng chết chống giật vi mô do lượng tử hóa snapshot & mép collider sàn
    // Rewind & replay: đặt trạng thái server tại ack rồi chạy lại các input chưa được xác nhận
    const before = { x: this.state.x, y: this.state.y, z: this.state.z };
    const v = me.v ?? [ref.vx, ref.vy, ref.vz];
    this.replayFrom({ ...ref, x: me.p[0], y: me.p[1], z: me.p[2], vx: v[0], vy: v[1], vz: v[2] }, this.hs[0].pj);
    this.offset.x += before.x - this.state!.x; this.offset.y += before.y - this.state!.y; this.offset.z += before.z - this.state!.z; // hiển thị trượt dần về vị trí đúng
    if (Math.hypot(this.offset.x, this.offset.y, this.offset.z) > 2.5) this.offset.x = this.offset.y = this.offset.z = 0;
  }

  /** Đặt `st` làm trạng thái tại hs[0] (đã được server xác nhận) rồi mô phỏng lại mọi bước phía sau */
  private replayFrom(st: PredState, pj: boolean) {
    this.hs[0] = { ...this.hs[0], st: { ...st }, pj };
    const mt1 = this.matchTime(), n = this.hs.length - 1;
    let px = st.x, py = st.y, pz = st.z;
    for (let i = 1; i <= n; i++) {
      px = st.x; py = st.y; pz = st.z;
      pj = this.runStep(st, this.hs[i].inp, pj, mt1 - (n - i + 1) / 60);
      this.hs[i].st = { ...st }; this.hs[i].pj = pj;
    }
    this.prevJump = pj;
    this.state = st;
    this.prev.x = n ? px : st.x; this.prev.y = n ? py : st.y; this.prev.z = n ? pz : st.z;
    this.active = true;
  }

  private snapTo(me: PlayerSnap, ack = -1) {
    const v = me.v ?? [0, 0, 0];
    const st: PredState = { x: me.p[0], y: me.p[1], z: me.p[2], vx: v[0], vy: v[1], vz: v[2], grounded: Math.abs(v[1]) < 0.05, jumps: 0, coy: 9, jb: 0 };
    this.offset = { x: 0, y: 0, z: 0 };
    const k = this.hs.findIndex((h) => h.seq === ack);
    if (k >= 0) { this.hs = this.hs.slice(k); this.replayFrom(st, false); } // phát lại input chưa xác nhận để không bị lùi ~RTT
    else { this.hs = []; this.state = st; this.prev = { x: st.x, y: st.y, z: st.z }; this.prevJump = false; this.active = true; }
  }

  /** vị trí hiển thị (đã làm mượt) */
  renderPos(): [number, number, number] | null {
    if (!this.active || !this.state) return null;
    // nội suy giữa 2 bước mô phỏng 60Hz theo phần dư thời gian → chuyển động mượt trên màn hình 90/120/144Hz, không còn nhịp "bước"
    const a = Math.min(1, Math.max(0, this.acc * 60)), s = this.state, q = this.prev;
    return [q.x + (s.x - q.x) * a + this.offset.x, q.y + (s.y - q.y) * a + this.offset.y, q.z + (s.z - q.z) * a + this.offset.z];
  }
}
