import { randomUUID } from "node:crypto";
import WebSocket from "ws";
import { DIRECTOR_LIMITS, sanitizeStreamText, type StreamStatusSnap, type StreamTriggerEvent } from "@bb/shared";
import { finite, parseStreamVoteCommand, record, text, type StreamAdapter, type StreamCallbacks } from "./types.js";

export function parseTwitchChatCommand(_user: string, message: string) {
  const optionIndex = parseStreamVoteCommand(message);
  if (optionIndex !== null) return { kind: "vote" as const, optionIndex };
  if (/^!chaos\s*$/i.test(message.trim())) return { kind: "chaos" as const };
  if (/^!drop\s*$/i.test(message.trim())) return { kind: "drop" as const };
  return null;
}
export function mapTwitchEventSub(kind: string, raw: Record<string, unknown>): StreamTriggerEvent | null {
  let action: StreamTriggerEvent["action"], amount = 0, label: string;
  let preferredEvent: StreamTriggerEvent["preferredEvent"];
  if (kind === "channel.cheer") {
    const bits = Math.max(0, Math.floor(finite(raw.bits)));
    if (!bits) return null;
    action = bits >= 500 ? "combo_roulette" : bits >= 200 ? "trigger_event" : "cheer_burst";
    amount = bits / 100; label = `${bits} Bits`;
  } else if (kind === "channel.subscribe" || kind === "channel.subscription.gift" || kind === "channel.subscription.message") {
    if (kind === "channel.subscribe" && raw.is_gift === true) return null; // The gift event accounts for these subscriptions.
    const count = kind === "channel.subscription.gift" ? Math.max(1, Math.floor(finite(raw.total, 1))) : 1;
    const price = raw.tier === "3000" ? 25 : raw.tier === "2000" ? 10 : 5;
    amount = count * price; action = amount >= 5 ? "combo_roulette" : "cheer_burst"; label = `${count}x Sub`;
  } else if (kind === "channel.channel_points_custom_reward_redemption.add") {
    const title = sanitizeStreamText(text(record(raw.reward).title), 40);
    preferredEvent = /foam|xốp/i.test(title) ? "foam_drop" : undefined;
    action = preferredEvent ? "trigger_event" : "spawn_crate"; label = `Points · ${title}`;
  } else return null;
  return {
    platform: "twitch", eventId: text(raw.id) || randomUUID(), senderName: sanitizeStreamText(text(raw.user_name ?? raw.user_login), 32) || "Ẩn danh",
    action, preferredEvent, message: sanitizeStreamText(text(record(raw.message).text ?? raw.message ?? raw.user_input)),
    valueUsdEst: amount, rawLabel: `Twitch · ${label}`,
  };
}

interface Options extends StreamCallbacks {
  handle?: string; clientId?: string; oauthToken?: string; wsUrl?: string; apiBaseUrl?: string; validateUrl?: string;
}
const SUBSCRIPTIONS = [
  "channel.cheer", "channel.subscribe", "channel.subscription.gift", "channel.subscription.message",
  "channel.channel_points_custom_reward_redemption.add", "channel.chat.message",
] as const;
const SCOPES = ["bits:read", "channel:read:subscriptions", "channel:read:redemptions", "user:read:chat"];

// Loopback overrides support local protocol tests. OAuth is never sent to arbitrary hosts.
function checkedUrl(raw: string, hostname: string, socket = false): string {
  const u = new URL(raw);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if (u.username || u.password || (!local && (u.hostname !== hostname || u.protocol !== (socket ? "wss:" : "https:")))
    || (local && ![socket ? "ws:" : "http:", socket ? "wss:" : "https:"].includes(u.protocol))) throw new Error("Invalid provider endpoint");
  return u.href.replace(/\/$/, "");
}

export class TwitchAdapter implements StreamAdapter {
  readonly handle: string;
  private readonly token: string;
  private readonly clientId: string;
  private sockets = new Set<WebSocket>();
  private socket?: WebSocket;
  private stopped = true;
  private generation = 0;
  private attempt = 0;
  private retry?: ReturnType<typeof setTimeout>;
  private keepalive?: ReturnType<typeof setTimeout>;
  private validation?: ReturnType<typeof setInterval>;
  private controller?: AbortController;
  private votes = new Map<string, number>();
  private callback?: StreamCallbacks["onEvent"];
  private pendingWelcomes = new Set<() => void>();
  constructor(private opts: Options = {}) {
    this.handle = (opts.handle ?? "").trim().replace(/^#/, "").toLowerCase();
    this.token = (opts.oauthToken ?? process.env.TWITCH_OAUTH_TOKEN ?? "").replace(/^oauth:/i, "");
    this.clientId = opts.clientId ?? process.env.TWITCH_CLIENT_ID ?? ""; this.callback = opts.onEvent;
  }
  onEvent(callback: NonNullable<StreamCallbacks["onEvent"]>) { this.callback = callback; }
  private status(state: StreamStatusSnap["state"], message?: string) {
    try { this.opts.onStatus?.({ platform: "twitch", state, handle: this.handle, message }); } catch { /* isolate UI callback */ }
  }
  private async api(url: string, body?: unknown) {
    const res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Client-Id": this.clientId, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.any([this.controller!.signal, AbortSignal.timeout(8000)]),
    });
    if (!res.ok) throw new Error("Twitch authorization or subscription failed");
    return record(await res.json());
  }
  private async validateToken() {
    const url = checkedUrl(this.opts.validateUrl ?? process.env.TWITCH_VALIDATE_URL ?? "https://id.twitch.tv/oauth2/validate", "id.twitch.tv");
    const auth = await this.api(url);
    if (auth.client_id !== this.clientId || !auth.user_id || auth.login !== this.handle
      || !Array.isArray(auth.scopes) || !SCOPES.every(s => (auth.scopes as unknown[]).includes(s))) throw new Error("Missing Twitch authorization");
    return text(auth.user_id);
  }
  async connect(): Promise<void> {
    await this.disconnect(false);
    if (!/^[a-z0-9_]{2,25}$/.test(this.handle) || !this.token || !this.clientId) {
      this.status("error", "Thiếu cấu hình OAuth Twitch hoặc tên kênh không hợp lệ"); return;
    }
    this.stopped = false;
    await this.open(++this.generation);
  }
  private async open(generation: number) {
    this.status("connecting"); this.controller = new AbortController();
    try {
      const owner = await this.validateToken();
      const base = checkedUrl(this.opts.apiBaseUrl ?? process.env.TWITCH_API_BASE_URL ?? "https://api.twitch.tv/helix", "api.twitch.tv");
      const users = await this.api(`${base}/users?login=${encodeURIComponent(this.handle)}`);
      const user = record(Array.isArray(users.data) ? users.data[0] : null);
      if (user.id !== owner) throw new Error("Wrong broadcaster");
      if (this.stopped || generation !== this.generation) return;
      const wsUrl = checkedUrl(this.opts.wsUrl ?? process.env.TWITCH_EVENTSUB_WS_URL ?? "wss://eventsub.wss.twitch.tv/ws", "eventsub.wss.twitch.tv", true);
      await this.openSocket(wsUrl, generation, owner, base, false);
      if (!this.stopped && generation === this.generation) {
        this.validation = setInterval(() => { void this.validateToken().catch(() => this.failed(generation)); }, 3600_000);
        this.validation.unref();
      }
    } catch { if (!this.stopped && generation === this.generation) this.failed(generation); }
  }
  private openSocket(url: string, generation: number, owner: string, base: string, carry: boolean): Promise<void> {
    const old = this.socket, socket = new WebSocket(url); this.socket = socket; this.sockets.add(socket);
    return new Promise((resolve, reject) => {
      let welcomed = false;
      let deadline: ReturnType<typeof setTimeout>;
      const finish = () => { clearTimeout(deadline); this.pendingWelcomes.delete(cancel); };
      const cancel = () => { finish(); reject(new Error("Twitch connection closed")); };
      this.pendingWelcomes.add(cancel);
      deadline = setTimeout(() => { cancel(); this.failed(generation); }, 8000);
      const current = () => !this.stopped && generation === this.generation;
      socket.on("error", () => { cancel(); if (this.socket === socket) this.failed(generation); });
      socket.on("close", () => { cancel(); this.sockets.delete(socket); if (current() && this.socket === socket) this.failed(generation); });
      socket.on("message", raw => {
        if (!current()) return;
        try {
          const data = record(JSON.parse(String(raw))), metadata = record(data.metadata), payload = record(data.payload);
          const type = text(metadata.message_type);
          if (type === "session_welcome") {
            if (welcomed) return; welcomed = true;
            const session = record(payload.session), id = text(session.id);
            if (!id) throw new Error("Invalid session");
            const subscribe = carry ? Promise.resolve() : Promise.all(SUBSCRIPTIONS.map(kind => this.api(`${base}/eventsub/subscriptions`, {
              type: kind, version: "1", condition: { broadcaster_user_id: owner, ...(kind === "channel.chat.message" ? { user_id: owner } : {}) },
              transport: { method: "websocket", session_id: id },
            })));
            void subscribe.then(() => {
              if (!current()) return;
              finish(); this.attempt = 0; this.status("connected");
              if (old && old !== socket) old.close();
              this.resetKeepalive(generation, finite(session.keepalive_timeout_seconds, 10)); resolve();
            }).catch(() => { cancel(); this.failed(generation); });
          } else if (type === "session_reconnect") {
            const next = checkedUrl(text(record(payload.session).reconnect_url), "eventsub.wss.twitch.tv", true);
            void this.openSocket(next, generation, owner, base, true).catch(() => this.failed(generation));
          } else if (type === "revocation") this.failed(generation);
          else if (type === "session_keepalive" || type === "notification") {
            this.resetKeepalive(generation);
            if (type === "notification") this.notification(text(record(payload.subscription).type), record(payload.event), text(metadata.message_id));
          }
        } catch { cancel(); this.failed(generation); }
      });
    });
  }
  private keepaliveSec = 10;
  private resetKeepalive(generation: number, seconds = this.keepaliveSec) {
    this.keepaliveSec = Math.max(10, Math.min(600, seconds)); clearTimeout(this.keepalive);
    this.keepalive = setTimeout(() => this.failed(generation), (this.keepaliveSec + 5) * 1000); this.keepalive.unref();
  }
  private notification(kind: string, raw: Record<string, unknown>, eventId: string) {
    if (kind === "channel.chat.message") {
      const id = text(raw.chatter_user_id), command = parseTwitchChatCommand(id, text(record(raw.message).text));
      if (!id || !command || Date.now() - (this.votes.get(id) ?? -Infinity) < DIRECTOR_LIMITS.chatVoteCooldownSec * 1000) return;
      this.votes.set(id, Date.now()); if (this.votes.size > DIRECTOR_LIMITS.maxSeenIds) this.votes.delete(this.votes.keys().next().value!);
      const viewer = { viewerId: id, senderName: sanitizeStreamText(text(raw.chatter_user_name), 32) };
      if (command.kind === "vote") this.opts.onVote?.({ ...viewer, optionIndex: command.optionIndex });
      else this.opts.onCommand?.({ ...viewer, ...command });
      return;
    }
    const event = mapTwitchEventSub(kind, raw);
    if (event) { event.eventId = eventId || event.eventId; this.callback?.(event); }
  }
  private failed(generation: number) {
    if (this.stopped || generation !== this.generation || this.retry) return;
    this.status("error", "Không kết nối được Twitch; kiểm tra OAuth và quyền truy cập");
    this.closeSockets(); this.controller?.abort(); clearInterval(this.validation); clearTimeout(this.keepalive);
    const next = ++this.generation;
    this.retry = setTimeout(() => { this.retry = undefined; if (!this.stopped && this.generation === next) void this.open(next); }, Math.min(30_000, 1000 * 2 ** Math.min(this.attempt++, 5)));
    this.retry.unref();
  }
  private closeSockets() {
    for (const cancel of this.pendingWelcomes) cancel();
    this.pendingWelcomes.clear();
    for (const socket of this.sockets) { socket.removeAllListeners(); socket.on("error", () => {}); socket.terminate(); }
    this.sockets.clear(); this.socket = undefined;
  }
  async disconnect(notify = true) {
    this.stopped = true; ++this.generation; clearTimeout(this.retry); this.retry = undefined;
    clearInterval(this.validation); clearTimeout(this.keepalive); this.controller?.abort(); this.closeSockets(); this.votes.clear();
    if (notify) this.status("disconnected");
  }
}
