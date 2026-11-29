import { EVENTS, type EventId } from "./events";
import type { DonatePack } from "./constants";

export type StreamPlatform = "tiktok" | "twitch" | "solana";
export type ChaosAction = "cheer_burst" | "spawn_crate" | "trigger_event" | "bounty_leader" | "combo_roulette" | "stream_drop";
export interface StreamTriggerEvent {
  platform: StreamPlatform;
  eventId: string;
  senderName: string;
  senderAvatar?: string;
  action: ChaosAction;
  preferredEvent?: EventId;
  message?: string;
  valueUsdEst: number;
  rawLabel: string;
  count?: number;
  simulated?: boolean;
  hype?: number;
  /** Verified SOL payment whose receipt was already broadcast. Set only by the server. */
  donatePack?: DonatePack;
}
export interface StreamStatusSnap {
  platform: "tiktok" | "twitch";
  state: "connecting" | "connected" | "disconnected" | "error";
  handle: string;
  message?: string;
}
export interface StreamerPolicy {
  paused: boolean;
  safeLast30s: boolean;
  disabledEvents: EventId[];
  minAlertUsd: number;
  dropHypeThreshold: number;
  ttsEnabled: boolean;
}
export const DIRECTOR_LIMITS = {
  maxQueueLen: 12, eventCooldownSec: 18, lastSecSafeMode: 30,
  likeBatchThreshold: 100, chatVoteCooldownSec: 5, giftBatchMs: 500,
  dedupeWindowMs: 600_000, maxSeenIds: 8192,
} as const;
export const DEFAULT_STREAMER_POLICY: Readonly<StreamerPolicy> = {
  paused: false, safeLast30s: true, disabledEvents: [], minAlertUsd: 0.5, dropHypeThreshold: 100, ttsEnabled: true,
};
export interface ChaosQueueItem extends StreamTriggerEvent { count: number; readyInSec: number }
export interface ChaosQueueView { items: ChaosQueueItem[]; paused: boolean; cooldownLeftSec: number }
export interface StreamVoteView { options: EventId[]; counts: number[]; endsAt: number }
export interface CreatorDashboardSnap {
  code: string; shareUrl: string; overlayUrl: string;
  balanceLamports: number; totalDonateLamports: number; totalAffiliateLamports: number; activeReferrals: number;
  topDonors: { name: string; platform: StreamPlatform; totalUsd: number }[];
  policy: StreamerPolicy;
}
/** Plain text only. Consumers still use textContent/escaping at the HTML boundary. */
export function sanitizeStreamText(raw: string, max = 80): string {
  return String(raw ?? "").replace(/<[^>]*>/g, "").replace(/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/(?<![\p{L}\p{N}_])(fuck|shit|địt|đụ|lồn|cặc)(?![\p{L}\p{N}_])/giu, "***")
    .trim().slice(0, max);
}
export function normalizeStreamerPolicy(value: Partial<StreamerPolicy>): StreamerPolicy {
  const bounded = (n: unknown, fallback: number, min: number, max: number) =>
    typeof n === "number" && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  return {
    paused: value.paused === true,
    safeLast30s: value.safeLast30s !== false,
    disabledEvents: Array.isArray(value.disabledEvents) ? [...new Set(value.disabledEvents.filter(e => Object.hasOwn(EVENTS, e)))] : [],
    minAlertUsd: bounded(value.minAlertUsd, 0.5, 0, 10000),
    dropHypeThreshold: bounded(value.dropHypeThreshold, 100, 10, 100),
    ttsEnabled: value.ttsEnabled !== false,
  };
}
