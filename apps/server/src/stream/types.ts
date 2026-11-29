import type { StreamStatusSnap, StreamTriggerEvent } from "@bb/shared";

export interface StreamVote { viewerId: string; senderName: string; optionIndex: number }
export interface StreamChatCommand { viewerId: string; senderName: string; kind: "vote" | "chaos" | "drop"; optionIndex?: number }
export interface StreamCallbacks {
  onEvent?: (event: StreamTriggerEvent) => void;
  onVote?: (vote: StreamVote) => void;
  onCommand?: (command: StreamChatCommand) => void;
  onStatus?: (status: StreamStatusSnap) => void;
}
export interface StreamAdapter { connect(): Promise<void>; disconnect(): Promise<void> }
export const record = (value: unknown): Record<string, unknown> => value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
export const finite = (value: unknown, fallback = 0) => typeof value === "number" && Number.isFinite(value) ? value : fallback;
export const text = (value: unknown) => typeof value === "string" || typeof value === "number" || typeof value === "bigint" ? String(value) : "";
export function parseStreamVoteCommand(message: string): number | null {
  const match = /^!vote\s+([1-3])\s*$/i.exec(message.trim());
  return match ? Number(match[1]) - 1 : null;
}
