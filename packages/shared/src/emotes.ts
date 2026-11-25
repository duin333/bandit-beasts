/** Emote nhanh: id trùng tên file /assets/emotes/<id>.png (Kenney Emotes Pack) */
export const EMOTES = ["faceHappy", "laugh", "faceAngry", "faceSad", "heart", "exclamation", "question", "cash", "idea", "star"] as const;
import type { ExtraEmoteId } from "./cosmetics";
export type EmoteId = (typeof EMOTES)[number] | ExtraEmoteId;
export const CHAT_MAX = 80;
