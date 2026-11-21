// "Hợp đồng" giữa client và server. Hai bạn chốt file này trước rồi làm song song.
import type { AnimalId } from "./animals";
import type { ModeId } from "./constants";
import type { EventId } from "./events";
import type { FeatureProfile } from "./profiles";
import type { MapId } from "./map";
import type { RosterEntry } from "./codec";
import type { SkinId } from "./skins";

export interface EquipSkin { id: SkinId; asset: string }

export interface InputState {
  seq: number;
  mx: number; // -1..1 trục ngang (đã xoay theo camera ở client)
  mz: number;
  yaw: number; // hướng nhìn
  jump: boolean;
  run: boolean;
  punch: boolean;
  grab: boolean; // giữ để tóm, thả để ném
  dive: boolean;
  interact: boolean; // E: gửi/đột nhập két
}

// ===== Client → Server =====
export type C2S =
  | { t: "create"; name: string; animal: AnimalId; mode: ModeId; bots: boolean; map?: MapId; skin?: EquipSkin }
  | { t: "join"; code: string; name: string; animal: AnimalId; skin?: EquipSkin }
  | { t: "buySkin"; skin: SkinId; nonce: string; signature: string }
  | { t: "spectate"; code: string }
  | { t: "start" }
  | { t: "input"; i: InputState }
  | { t: "voteAug"; cardId: string }
  | { t: "voteEvent"; option: EventId }
  | { t: "paidVote"; signature: string; option: EventId; qty: number }
  | { t: "siwsNonce" }
  | { t: "siwsVerify"; pubkey: string; message: string; signature: string };

// ===== Server → Client =====
export interface PlayerSnap {
  id: string;
  name: string;
  team: number;
  animal: AnimalId;
  skin?: SkinId;
  p: [number, number, number];
  q: [number, number, number, number];
  carry: number;
  dazed: boolean;
  dead: boolean;
  grabbing: string | null;
  punching: boolean;
  stealing: number; // 0..1 tiến độ đột nhập
  marked: boolean; // bị đánh dấu là kẻ trộm
  scale: number;
  bot: boolean;
  invis?: boolean; // S10 Bóng Đêm
  weapon?: boolean; // M05 cầm cá khô
  decoy?: boolean; // S17 bản sao giả (chỉ server biết là giả, client hiển thị như thường)
}

export interface Hazard { id: number; k: "balloon" | "crate" | "tornado"; p: [number, number, number] }

export type FxKind = "hit" | "daze" | "pickup" | "deposit" | "steal" | "ringout" | "throw" | "jump" | "shield" | "pop" | "lightning" | "crate";
/** Sự kiện hình ảnh/âm thanh một lần (client phát hiệu ứng) */
export interface Fx { k: FxKind; p: [number, number, number]; id?: string; v?: number }

export interface Snapshot {
  t: "snap";
  time: number; // giây trận đã trôi
  players: PlayerSnap[];
  coins: { id: number; p: [number, number, number]; v: number }[];
  vaults: { team: number; bank: number; cracked: boolean }[];
  fx: Fx[];
  hazards: Hazard[];
  zone: number | null; // M11: nửa cạnh vùng an toàn
  collapsed: boolean; // M08: bục/cầu đang sập
  ackSeq: number;
}

export interface CardView {
  id: string;
  name: string;
  tier: string;
  scope: "team" | "map";
  desc: string;
}

export type S2C =
  | { t: "welcome"; id: string; profile: FeatureProfile; treasury: string | null; explorerCluster: string }
  | { t: "lobby"; code: string; mode: ModeId; map: MapId; host: string; players: { id: string; name: string; team: number; animal: AnimalId; bot: boolean; skin?: SkinId }[] }
  | { t: "start"; mode: ModeId; target: number; durationSec: number; seedCommit: string; mapId: MapId }
  | Snapshot
  | { t: "roster"; entries: RosterEntry[] }
  | { t: "augVote"; phase: 1 | 2 | 3; tier: string; cards: CardView[]; endsAt: number }
  | { t: "augResult"; phase: number; teamPicks: (string | null)[]; mapPick: string | null; tally: Record<string, number> }
  | { t: "eventVote"; window: number; options: EventId[]; endsAt: number; matchId: string; treasury: string | null; program: string | null; round: string | null }
  | { t: "eventResult"; window: number; option: EventId; tally: Record<string, number> }
  | { t: "eventEnd"; option: EventId }
  | { t: "toast"; msg: string; kind?: "info" | "warn" | "good" }
  | { t: "end"; winner: number; banks: number[]; seedReveal: string }
  | { t: "siwsNonce"; nonce: string; message: string }
  | { t: "siwsOk"; pubkey: string; token: string }
  | { t: "nftMinted"; kind: "badge" | "skin"; asset: string; signature: string; skin?: SkinId; cluster: string }
  | { t: "error"; code: string; msg: string };
