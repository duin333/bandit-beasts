import {
  DIRECTOR_LIMITS, EVENTS, normalizeStreamerPolicy, sanitizeStreamText,
  type ChaosQueueView, type StreamerPolicy, type StreamTriggerEvent,
} from "@bb/shared";

interface Pending { event: StreamTriggerEvent; count: number; readyAt: number }
interface DonationSlot { expiresAt: number; wallet?: string; publicQuote: boolean }
interface Context { now: number; playing: boolean; remainingSec: number; activeEvents: readonly string[] }
interface Hooks {
  execute: (event: StreamTriggerEvent) => void;
  onQueue?: (view: ChaosQueueView) => void;
  onError?: (error: unknown) => void;
}

/** One instance per room. No socket I/O or async work is performed in the physics tick. */
export class ChaosDirector {
  private pending: Pending[] = [];
  private donationSlots = new Map<string, DonationSlot>();
  private seen = new Map<string, number>();
  private lastMajorAt = -Infinity;
  private lastQueue = "";
  private policyValue = normalizeStreamerPolicy({});
  constructor(private hooks: Hooks) {}

  get policy(): StreamerPolicy { return { ...this.policyValue, disabledEvents: [...this.policyValue.disabledEvents] }; }
  isFull(now = Date.now()) {
    for (const [nonce, slot] of this.donationSlots) if (slot.expiresAt <= now) this.donationSlots.delete(nonce);
    return this.pending.length + this.donationSlots.size >= DIRECTOR_LIMITS.maxQueueLen;
  }
  reserveDonation(nonce: string, expiresAt: number, now = Date.now(), wallet?: string, publicQuote = false) {
    if (this.isFull(now) || expiresAt <= now || this.donationSlots.has(nonce)) return false;
    const slots = [...this.donationSlots.values()];
    if (wallet && slots.some(slot => slot.wallet === wallet)) return false;
    if (publicQuote && slots.filter(slot => slot.publicQuote).length >= 3) return false;
    this.donationSlots.set(nonce, { expiresAt, wallet, publicQuote });
    return true;
  }
  releaseDonation(nonce: string) { this.donationSlots.delete(nonce); }
  setPolicy(patch: Partial<StreamerPolicy>) { this.policyValue = normalizeStreamerPolicy({ ...this.policyValue, ...patch }); }

  enqueue(input: StreamTriggerEvent, now = Date.now(), donationNonce?: string): boolean {
    if (!Number.isFinite(now) || !input.eventId || input.eventId.length > 160
      || !["tiktok", "twitch", "solana"].includes(input.platform)
      || !["cheer_burst", "spawn_crate", "trigger_event", "bounty_leader", "combo_roulette", "stream_drop"].includes(input.action)
      || !Number.isFinite(input.valueUsdEst) || input.valueUsdEst < 0
      || (input.preferredEvent && !Object.hasOwn(EVENTS, input.preferredEvent))
      || (input.preferredEvent && this.policyValue.disabledEvents.includes(input.preferredEvent))) return false;
    for (const [key, at] of this.seen) {
      if (now - at <= DIRECTOR_LIMITS.dedupeWindowMs) break;
      this.seen.delete(key);
    }
    const id = `${input.platform}:${input.eventId}`;
    if (this.seen.has(id)) return false;
    const e: StreamTriggerEvent = {
      ...input, senderName: sanitizeStreamText(input.senderName, 32) || "Khán giả",
      message: sanitizeStreamText(input.message ?? ""), rawLabel: sanitizeStreamText(input.rawLabel, 80),
      valueUsdEst: Math.min(input.valueUsdEst, 100_000), count: 1,
      hype: typeof input.hype === "number" && Number.isFinite(input.hype) ? Math.max(0, Math.min(100, input.hype)) : undefined,
    };
    const batch = e.action === "cheer_burst" && !e.donatePack ? this.pending.find(p => p.event.action === e.action && !p.event.donatePack
      && p.event.platform === e.platform && p.event.senderName === e.senderName && p.event.rawLabel === e.rawLabel && p.readyAt >= now) : undefined;
    const full = this.isFull(now);
    const reserved = e.platform === "solana" && e.donatePack && donationNonce && this.donationSlots.has(donationNonce);
    if (!batch && full && !reserved) return false;
    if (reserved) this.releaseDonation(donationNonce);
    this.seen.set(id, now);
    if (this.seen.size > DIRECTOR_LIMITS.maxSeenIds) this.seen.delete(this.seen.keys().next().value!);
    if (batch) {
      batch.count++; batch.event.valueUsdEst += e.valueUsdEst;
      if (e.hype !== undefined) batch.event.hype = Math.min(100, (batch.event.hype ?? 0) + e.hype);
    }
    else this.pending.push({ event: e, count: 1, readyAt: now + (e.action === "cheer_burst" ? DIRECTOR_LIMITS.giftBatchMs : 0) });
    if (!batch) this.notify(now); // Batch counters are sent once on the next room scheduler tick.
    return true;
  }

  snapshot(now = Date.now()): ChaosQueueView {
    const cd = Math.max(0, Math.ceil((this.lastMajorAt + DIRECTOR_LIMITS.eventCooldownSec * 1000 - now) / 1000));
    return {
      items: this.pending.map(p => ({ ...p.event, count: p.count,
        readyInSec: Math.max(p.event.action === "cheer_burst" ? 0 : cd, Math.ceil(Math.max(0, p.readyAt - now) / 1000)) })),
      paused: this.policyValue.paused, cooldownLeftSec: cd,
    };
  }

  /** A full Hype meter is already a backlog of one. Give queued viewer effects priority. */
  runFullHype(ctx: Context, effect: () => void): boolean {
    if (this.pending.some(p => p.event.action !== "cheer_burst") || !this.majorReady(ctx)) return false;
    this.lastMajorAt = ctx.now;
    try { effect(); } catch (error) { this.error(error); }
    this.notify(ctx.now);
    return true;
  }

  private majorReady(ctx: Context) {
    return ctx.playing && !this.policyValue.paused
      && !(this.policyValue.safeLast30s && ctx.remainingSec <= DIRECTOR_LIMITS.lastSecSafeMode)
      && ctx.now - this.lastMajorAt >= DIRECTOR_LIMITS.eventCooldownSec * 1000;
  }

  tick(ctx: Context) {
    // Cosmetics never block a heavy gift, even while destructive effects are paused.
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      if (p.event.action === "cheer_burst" && p.readyAt <= ctx.now) {
        this.pending.splice(i, 1); this.execute(p);
      }
    }
    if (this.majorReady(ctx)) {
      const index = this.pending.findIndex(item => item.event.action !== "cheer_burst");
      const p = this.pending[index];
      if (p && p.readyAt <= ctx.now) {
        const ev = p.event.preferredEvent;
        if (ev && this.policyValue.disabledEvents.includes(ev) && !p.event.donatePack) this.pending.splice(index, 1);
        else if (!ev || (!ctx.activeEvents.includes(ev)
          && !(ev === "quake" && ctx.activeEvents.includes("wind"))
          && !(ev === "wind" && ctx.activeEvents.includes("quake")))) {
          this.pending.splice(index, 1); this.lastMajorAt = ctx.now; this.execute(p);
        }
      }
    }
    this.notify(ctx.now);
  }

  /** Move, rather than replay, paid gifts into a fresh match owned by the same host. */
  carryTo(next: ChaosDirector, now = Date.now()) {
    if (next === this) return;
    if (next.pending.length || next.seen.size) throw new Error("Stream handoff requires a fresh director");
    next.pending = this.pending; next.seen = this.seen; next.lastMajorAt = this.lastMajorAt;
    next.setPolicy(this.policy); next.lastQueue = "";
    this.pending = []; this.seen = new Map(); this.lastMajorAt = -Infinity; this.lastQueue = "";
    next.notify(now);
  }
  clear() { this.pending = []; this.donationSlots.clear(); this.seen.clear(); this.lastMajorAt = -Infinity; this.lastQueue = ""; }
  private execute(p: Pending) {
    try { this.hooks.execute({ ...p.event, count: p.count }); } catch (e) { this.error(e); }
  }
  private error(e: unknown) { try { this.hooks.onError?.(e); } catch { /* An error reporter cannot stop a match. */ } }
  private notify(now: number) {
    const view = this.snapshot(now), key = JSON.stringify(view);
    if (key === this.lastQueue) return;
    this.lastQueue = key;
    try { this.hooks.onQueue?.(view); } catch (e) { this.error(e); }
  }
}
