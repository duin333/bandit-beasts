export interface DampedValue { x: number; v: number }

// Exact solution of the critically damped spring for a constant target over dt.
export function smoothDamp(state: DampedValue, target: number, smoothTime: number, dt: number) {
  const omega = 2 / smoothTime;
  const offset = state.x - target;
  const slope = state.v + omega * offset;
  const decay = Math.exp(-omega * dt);
  state.x = target + (offset + slope * dt) * decay;
  state.v = (state.v - omega * slope * dt) * decay;
}

export const HIT_STOP_MS = 45;

export const SLOW_MOTION_MS = 400;
const SLOW_RATE = 0.35;
const RECOVERY_MS = 800;

// Presentation time stays monotonic through both the slowdown and the return to live interpolation.
export class SlowMotionClock {
  private startedAt = -Infinity;
  private initialLag = 0;

  reset() { this.startedAt = -Infinity; this.initialLag = 0; }

  trigger(now: number, photoFinish = false) {
    const lag = now - this.at(now);
    if (this.remaining(now) > 0 || (lag > 0 && !photoFinish)) return;
    this.startedAt = now;
    this.initialLag = lag;
  }

  remaining(now: number) { return Math.max(0, this.startedAt + SLOW_MOTION_MS - now); }

  at(now: number) {
    const elapsed = now - this.startedAt;
    if (elapsed <= 0) return now - this.initialLag;
    const lag = this.initialLag + SLOW_MOTION_MS * (1 - SLOW_RATE);
    if (elapsed <= SLOW_MOTION_MS) return now - this.initialLag - elapsed * (1 - SLOW_RATE);
    const progress = Math.min(1, (elapsed - SLOW_MOTION_MS) / RECOVERY_MS);
    // Match the slowdown velocity at the start of recovery and live velocity at the end.
    const recoveryLag = (lag * (1 + 2 * progress) + (1 - SLOW_RATE) * RECOVERY_MS * progress) * (1 - progress) ** 2;
    return now - recoveryLag;
  }
}
