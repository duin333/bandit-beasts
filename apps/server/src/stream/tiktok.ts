import { randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { DIRECTOR_LIMITS, sanitizeStreamText, type StreamTriggerEvent, type StreamStatusSnap } from "@bb/shared";
import { finite, parseStreamVoteCommand, record, text, type StreamAdapter, type StreamCallbacks } from "./types.js";
export { parseStreamVoteCommand } from "./types.js";

interface Connection extends EventEmitter { connect(): Promise<unknown>; disconnect(): unknown }
interface Options extends StreamCallbacks {
  handle?: string;
  now?: () => number;
  createConnection?: (handle: string) => Connection | Promise<Connection>;
}

export async function createTikTokConnection(handle: string): Promise<Connection> {
  const { TikTokLiveConnection } = await import("tiktok-live-connector");
  // The broadcast packets include gift metadata. The optional startup requests use a separate signing route.
  return new TikTokLiveConnection(handle, { processInitialData: false, fetchRoomInfoOnConnect: false, enableExtendedGiftInfo: false });
}

/** Coins are an estimate for presentation/leaderboards, never a SOL settlement amount. */
export function mapTikTokGift(raw: Record<string, unknown>): StreamTriggerEvent {
  const gift = record(raw.gift), details = record(raw.giftDetails), extended = record(raw.extendedGiftInfo);
  const user = record(raw.user), common = record(raw.common);
  const unitCoins = finite(gift.diamondCount, finite(raw.diamondCount, finite(details.diamondCount, finite(extended.diamondCount ?? extended.diamond_count))));
  const quantity = Math.max(1, Math.floor(finite(raw.repeatCount, 1)));
  const coins = Math.max(0, unitCoins) * quantity;
  const name = sanitizeStreamText(text(gift.name ?? raw.giftName ?? details.giftName ?? extended.name) || "Gift", 40);
  return {
    eventId: text(raw.msgId ?? common.msgId) || randomUUID(), platform: "tiktok",
    senderName: sanitizeStreamText(text(user.nickname ?? raw.nickname ?? user.displayId ?? user.uniqueId ?? raw.uniqueId), 32) || "Khán giả",
    action: coins >= 500 ? "combo_roulette" : coins >= 100 ? "trigger_event" : "cheer_burst",
    valueUsdEst: Math.round(coins) / 100, rawLabel: `TikTok · ${quantity}x ${name}`,
  };
}

export class TikTokAdapter implements StreamAdapter {
  private connection?: Connection;
  private generation = 0;
  private stopped = false;
  private retry?: ReturnType<typeof setTimeout>;
  private attempt = 0;
  private likes = 0;
  private votes = new Map<string, number>();
  private callback?: StreamCallbacks["onEvent"];
  private readonly now: () => number;
  readonly handle: string;
  constructor(private opts: Options = {}) {
    this.handle = (opts.handle ?? "").trim().replace(/^@/, "").toLowerCase();
    this.now = opts.now ?? Date.now; this.callback = opts.onEvent;
  }
  onEvent(callback: NonNullable<StreamCallbacks["onEvent"]>) { this.callback = callback; }
  private status(state: StreamStatusSnap["state"], message?: string) {
    try { this.opts.onStatus?.({ platform: "tiktok", state, handle: this.handle, message }); } catch { /* UI callbacks are isolated. */ }
  }
  private emit(event: StreamTriggerEvent) { try { this.callback?.(event); } catch { this.status("error", "Không xử lý được tương tác TikTok"); } }
  async connect(): Promise<void> {
    await this.disconnect(false);
    if (!/^[a-z0-9_.]{2,24}$/.test(this.handle)) { this.status("error", "Tên TikTok không hợp lệ"); return; }
    this.stopped = false;
    await this.open(++this.generation);
  }
  private async open(generation: number): Promise<void> {
    this.status("connecting");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const c = await (this.opts.createConnection ?? createTikTokConnection)(this.handle);
      if (this.stopped || generation !== this.generation) { await c.disconnect(); return; }
      this.connection = c;
      const guarded = (fn: (raw: Record<string, unknown>) => void) => (raw: unknown) => {
        if (this.stopped || generation !== this.generation) return;
        try { fn(record(raw)); } catch { this.status("error", "Không xử lý được tương tác TikTok"); }
      };
      c.on("gift", guarded(raw => {
        const type = finite(record(raw.gift).type, finite(raw.giftType, finite(record(raw.giftDetails).giftType)));
        if (type === 1 && raw.repeatEnd !== true && raw.repeatEnd !== 1) return;
        this.emit(mapTikTokGift(raw));
      }));
      c.on("like", guarded(raw => this.handleLike(finite(raw.count, finite(raw.likeCount)), text(record(raw.user).nickname))));
      c.on("chat", guarded(raw => {
        const user = record(raw.user), id = text(user.id ?? user.userId ?? user.displayId ?? user.uniqueId ?? raw.uniqueId);
        const optionIndex = parseStreamVoteCommand(text(raw.comment));
        if (!id || optionIndex === null || this.now() - (this.votes.get(id) ?? -Infinity) < DIRECTOR_LIMITS.chatVoteCooldownSec * 1000) return;
        this.votes.set(id, this.now());
        if (this.votes.size > DIRECTOR_LIMITS.maxSeenIds) this.votes.delete(this.votes.keys().next().value!);
        this.opts.onVote?.({ viewerId: id.slice(0, 128), senderName: sanitizeStreamText(text(user.nickname ?? raw.nickname), 32), optionIndex });
      }));
      const follow = guarded(raw => this.emit({ ...mapTikTokGift(raw), eventId: `follow:${text(raw.msgId ?? record(raw.common).msgId) || randomUUID()}`, action: "cheer_burst", valueUsdEst: 0, rawLabel: "TikTok · Follow" }));
      c.on("follow", follow);
      c.on("social", guarded(raw => { if (text(raw.displayType).toLowerCase().includes("follow")) follow(raw); }));
      c.on("error", error => { if (!this.stopped && generation === this.generation) this.failed(generation, error); });
      c.on("disconnected", () => { if (!this.stopped && generation === this.generation) this.failed(generation); });
      const connecting = c.connect().then(async result => {
        if (this.stopped || generation !== this.generation) await c.disconnect();
        return result;
      });
      await Promise.race([connecting, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), 8000); })]);
      if (!this.stopped && generation === this.generation) { this.attempt = 0; this.status("connected"); }
    } catch (error) { if (!this.stopped && generation === this.generation) this.failed(generation, error); }
    finally { clearTimeout(timer); }
  }
  private failed(generation: number, error?: unknown) {
    if (this.retry) return;
    // Provider exceptions can include signed URLs or headers. Publish only fixed diagnostic text.
    const exception = error instanceof Error ? error : record(error).exception;
    const kind = exception instanceof Error ? exception.constructor.name : "";
    const message = kind === "UserOfflineError" ? "Kênh TikTok hiện chưa phát trực tiếp"
      : ["SignAPIError", "SignatureRateLimitError", "SignatureMissingTokensError", "PremiumFeatureError"].includes(kind)
        ? "Dịch vụ kết nối TikTok không cấp được phiên LIVE"
        : "Không kết nối được TikTok; đang thử lại";
    this.status("error", message);
    this.retry = setTimeout(async () => {
      this.retry = undefined;
      if (!this.stopped && generation === this.generation) {
        const next = ++this.generation; await this.detach();
        if (!this.stopped && next === this.generation) await this.open(next);
      }
    }, Math.min(30_000, 1000 * 2 ** Math.min(this.attempt++, 5)));
    this.retry.unref();
  }
  handleLike(count: number, who = "Khán giả") {
    if (this.stopped || !Number.isFinite(count) || count <= 0) return;
    this.likes += Math.min(10000, Math.floor(count));
    while (this.likes >= DIRECTOR_LIMITS.likeBatchThreshold) {
      this.likes -= DIRECTOR_LIMITS.likeBatchThreshold;
      this.emit({ platform: "tiktok", eventId: `likes:${randomUUID()}`, senderName: sanitizeStreamText(who, 32),
        action: "cheer_burst", valueUsdEst: 0, hype: 5, rawLabel: "TikTok · 100 Likes" });
    }
  }
  private async detach() {
    const c = this.connection; this.connection = undefined;
    if (!c) return;
    try { await c.disconnect(); } catch { /* already disconnected */ }
    c.removeAllListeners(); c.on("error", () => {});
  }
  async disconnect(notify = true) {
    this.stopped = true; ++this.generation; clearTimeout(this.retry); this.retry = undefined;
    await this.detach(); this.likes = 0; this.votes.clear();
    if (notify) this.status("disconnected");
  }
}
