import { randomUUID } from "node:crypto";
import { DIRECTOR_LIMITS, DONATE_EVENTS, EVENT_VOTE_SEC, type S2C, type StreamStatusSnap, type StreamVoteView } from "@bb/shared";
import type { Match } from "../game/match.js";
import { TikTokAdapter } from "./tiktok.js";
import { TwitchAdapter } from "./twitch.js";
import type { StreamAdapter, StreamCallbacks } from "./types.js";

type Platform = "tiktok" | "twitch";
const sessions = new Map<Match, RoomStreams>();

/** A provider connection belongs to a specific host and match instance, not just its room code. */
export class RoomStreams {
  readonly hostId: string;
  private adapters = new Map<Platform, StreamAdapter>();
  private statuses = new Map<Platform, StreamStatusSnap>();
  private epochs = new Map<Platform, number>();
  private disposed = false;
  private lastChatAt = -Infinity;
  private ballot?: { view: StreamVoteView; voters: Map<string, number>; platform: Platform; outcomeId: string; changed: boolean };
  constructor(private match: Match) {
    this.hostId = match.hostId;
    for (const platform of ["tiktok", "twitch"] as const) this.statuses.set(platform, { platform, state: "disconnected", handle: "" });
  }
  snapshot() { return [...this.statuses.values()].map(s => ({ ...s })); }
  replay(send: (message: S2C) => void) {
    for (const s of this.snapshot()) send({ t: "streamStatus", ...s });
    send({ t: "streamVote", vote: this.ballot?.view ?? null });
  }

  openVote(now = Date.now()): boolean {
    const platform = this.snapshot().find(s => s.state === "connected")?.platform;
    if (this.disposed || this.ballot || this.match.state !== "playing" || !platform) return false;
    const policy = this.match.crowd.director.policy;
    if (policy.paused || (policy.safeLast30s && this.match.durationSec - this.match.time <= EVENT_VOTE_SEC + DIRECTOR_LIMITS.lastSecSafeMode)) return false;
    const options = this.match.map.allowedEvents.filter(id => DONATE_EVENTS.includes(id) && !policy.disabledEvents.includes(id) && !this.match.activeEvents.has(id)).slice(0, 3);
    if (!options.length) return false;
    this.ballot = { view: { options, counts: options.map(() => 0), endsAt: now + EVENT_VOTE_SEC * 1000 },
      voters: new Map(), platform, outcomeId: `vote:${randomUUID()}`, changed: false };
    this.match.broadcast({ t: "streamVote", vote: this.ballot.view });
    return true;
  }

  tickVote(now = Date.now()) {
    const ballot = this.ballot;
    if (!ballot) return;
    if (this.match.state === "playing" && now < ballot.view.endsAt) {
      if (ballot.changed) { ballot.changed = false; this.match.broadcast({ t: "streamVote", vote: ballot.view }); }
      return;
    }
    if (this.match.state === "playing" && this.snapshot().some(s => s.state === "connected")) {
      const { options, counts } = ballot.view;
      const disabled = this.match.crowd.director.policy.disabledEvents;
      let winner = -1;
      for (let i = 0; i < options.length; i++) {
        if (!disabled.includes(options[i]) && counts[i] > (counts[winner] ?? 0)) winner = i;
      }
      if (winner >= 0 && !this.match.crowd.director.enqueue({
        platform: ballot.platform, eventId: ballot.outcomeId, senderName: "Chat", action: "trigger_event",
        preferredEvent: options[winner], valueUsdEst: 0, rawLabel: "Chat vote",
      }, now)) return;
    }
    this.ballot = undefined;
    this.match.broadcast({ t: "streamVote", vote: null });
  }

  async connect(platform: Platform, handle: string) {
    if (this.disposed || this.match.state === "ended" || this.match.byteMode) return;
    const epoch = this.nextEpoch(platform);
    await this.stopAdapter(platform);
    if (this.disposed || this.epochs.get(platform) !== epoch) return;
    let adapter: StreamAdapter;
    const current = () => !this.disposed && this.epochs.get(platform) === epoch && this.adapters.get(platform) === adapter
      && this.match.hostId === this.hostId;
    const callbacks: StreamCallbacks = {
      onStatus: state => {
        if (!current()) return;
        this.statuses.set(platform, { ...state }); this.match.broadcast({ t: "streamStatus", ...state });
      },
      onEvent: e => { if (current()) this.match.crowd.director.enqueue(e); },
      onVote: v => {
        if (!current()) return;
        const ballot = this.ballot;
        if (ballot) {
          if (this.match.state !== "playing" || Date.now() >= ballot.view.endsAt || !ballot.view.options[v.optionIndex]) return;
          const voter = `${platform}:${v.viewerId}`, previous = ballot.voters.get(voter);
          if (previous === v.optionIndex || (previous === undefined && ballot.voters.size >= DIRECTOR_LIMITS.maxSeenIds)) return;
          if (previous !== undefined) ballot.view.counts[previous]--;
          ballot.voters.set(voter, v.optionIndex);
          ballot.view.counts[v.optionIndex]++;
          ballot.changed = true;
          return;
        }
        const option = this.match.eventOptions()[v.optionIndex];
        if (option) this.match.voteEvent(`stream:${platform}:${v.viewerId}`, option);
      },
      onCommand: command => {
        if (!current() || Date.now() - this.lastChatAt < 5000 || this.match.crowd.director.snapshot().items.length >= 2) return;
        this.lastChatAt = Date.now();
        this.match.crowd.director.enqueue({ platform, eventId: `chat:${randomUUID()}`, senderName: command.senderName,
          action: command.kind === "drop" ? "spawn_crate" : "trigger_event", valueUsdEst: 0, rawLabel: `${platform} · !${command.kind}` });
      },
    };
    adapter = platform === "tiktok" ? new TikTokAdapter({ handle, ...callbacks }) : new TwitchAdapter({ handle, ...callbacks });
    this.adapters.set(platform, adapter);
    await adapter.connect();
    if (!current()) await adapter.disconnect();
  }
  private nextEpoch(platform: Platform) {
    const epoch = (this.epochs.get(platform) ?? 0) + 1; this.epochs.set(platform, epoch); return epoch;
  }
  private async stopAdapter(platform: Platform) {
    const adapter = this.adapters.get(platform); this.adapters.delete(platform);
    if (adapter) await adapter.disconnect();
  }
  async disconnect(platform: Platform, notify = true) {
    const epoch = this.nextEpoch(platform);
    await this.stopAdapter(platform);
    if (this.epochs.get(platform) !== epoch) return;
    const state: StreamStatusSnap = { platform, state: "disconnected", handle: this.statuses.get(platform)?.handle ?? "" };
    this.statuses.set(platform, state);
    if (notify) this.match.broadcast({ t: "streamStatus", ...state });
  }
  async dispose() {
    this.disposed = true;
    this.match.crowd.director.clear();
    await Promise.allSettled((["tiktok", "twitch"] as const).map(p => this.disconnect(p)));
  }
  handoff(next: Match) {
    if (this.disposed || next.byteMode || next.hostId !== this.hostId) return false;
    this.ballot = undefined;
    this.match = next;
    this.replay(message => next.broadcast(message));
    return true;
  }
}

export function roomStreams(match: Match): RoomStreams {
  let session = sessions.get(match);
  if (!session) { session = new RoomStreams(match); sessions.set(match, session); }
  return session;
}
export function sweepRoomStreams(matches: ReadonlyMap<string, Match>) {
  for (const [match, session] of sessions) {
    if (match.byteMode || matches.get(match.code) !== match || session.hostId !== match.hostId) {
      sessions.delete(match); void session.dispose();
    } else session.tickVote();
  }
}
export function handoffRoomStreams(previous: Match, next: Match) {
  const session = sessions.get(previous); sessions.delete(previous);
  if (previous.hostId === next.hostId && !next.byteMode) {
    previous.crowd.director.carryTo(next.crowd.director);
    next.broadcast({ t: "streamPolicy", policy: next.crowd.director.policy });
    if (session?.handoff(next)) sessions.set(next, session);
    else if (session) void session.dispose();
  } else {
    previous.crowd.director.clear(); if (session) void session.dispose();
  }
}
export async function closeRoomStreams() {
  const all = [...sessions.values()]; sessions.clear();
  await Promise.allSettled(all.map(s => s.dispose()));
}
